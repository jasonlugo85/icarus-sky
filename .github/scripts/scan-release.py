"""Scan Python files shipped in the verified public Icarus Sky Windows release."""

import argparse
import base64
import gzip
import hashlib
import hmac
import json
import os
from pathlib import Path
import re
import stat
import subprocess
import sys
from urllib.parse import quote, unquote, urlsplit
from urllib.request import url2pathname
from zipfile import BadZipFile, ZIP_DEFLATED, ZIP_STORED, ZipFile


ARCHIVE_ROOT = "IcarusSky"
REQUIRED_FILES = {"wifi_guard.pyw", "guard_core.py"}
CATEGORY = "published-windows/python"
MAX_ZIP_BYTES = 32 * 1024 * 1024
MAX_ZIP_ENTRIES = 1024
MAX_PYTHON_FILES = 256
MAX_MEMBER_BYTES = 2 * 1024 * 1024
MAX_TOTAL_BYTES = 16 * 1024 * 1024
MAX_SARIF_BYTES = 10 * 1024 * 1024
MAX_RESULTS = 5_000
MAX_ARGUMENT_CHARS = 20_000
BAD_PATH_CHARACTER = re.compile(r'[<>:"|?*\\\x00-\x1f\x7f]')
WINDOWS_DEVICE = re.compile(r"(?:CON|PRN|AUX|NUL|COM[1-9¹²³]|LPT[1-9¹²³])(?:\.|$)", re.IGNORECASE)
UPLOAD_REF = re.compile(r"refs/(?:heads/[A-Za-z0-9._/-]+|pull/[1-9][0-9]*/(?:head|merge))")


class ScanError(Exception):
    """A fixed diagnostic safe to show in public workflow logs."""


def member_path(entry):
    name = entry.orig_filename
    parts = (name[:-1] if entry.is_dir() else name).split("/")
    if (
        len(name) > 240 or len(parts) > 20 or parts[0] != ARCHIVE_ROOT
        or any(not part or part in {".", ".."} or part.endswith((" ", "."))
               or BAD_PATH_CHARACTER.search(part) or WINDOWS_DEVICE.match(part) for part in parts)
        or (len(parts) < 2 and not entry.is_dir())
    ):
        raise ScanError("The release ZIP contains an unsafe member path.")
    mode = stat.S_IFMT(entry.external_attr >> 16)
    if (mode not in {0, stat.S_IFDIR if entry.is_dir() else stat.S_IFREG}
            or entry.external_attr & 0x400 or entry.flag_bits & 1):
        raise ScanError("The release ZIP contains a link, special file, or encrypted member.")
    return parts[1:]


def is_runtime_python(parts):
    filename = Path(parts[-1])
    stem = filename.stem.casefold()
    return (
        filename.suffix.casefold() in {".py", ".pyw"}
        and stem != "conftest"
        and not stem.startswith(("test-", "test_"))
        and not re.match(r"(?:Test|test)[A-Z0-9]", filename.stem)
        and not stem.endswith(("-test", "_test"))
        and stem != "test"
        and not {"test", "tests", "__pycache__"}.intersection(part.casefold() for part in parts[:-1])
    )


def python_members(bundle):
    entries = bundle.infolist()
    if len(entries) > MAX_ZIP_ENTRIES:
        raise ScanError("The release ZIP exceeds the member limit.")
    known = set()
    targets = {}
    for entry in entries:
        parts = member_path(entry)
        key = "/".join(parts).casefold()
        if key in known:
            raise ScanError("The release ZIP contains a duplicate member path.")
        known.add(key)
        if entry.is_dir() or not is_runtime_python(parts):
            continue
        if (entry.compress_type not in {ZIP_STORED, ZIP_DEFLATED}
                or not 0 <= entry.file_size <= MAX_MEMBER_BYTES):
            raise ScanError("A release Python file exceeds the extraction limits.")
        targets["/".join(parts)] = entry
    if not REQUIRED_FILES.issubset(targets):
        raise ScanError("The release ZIP is missing the required Python entry points.")
    if (len(targets) > MAX_PYTHON_FILES or sum(entry.file_size for entry in targets.values()) > MAX_TOTAL_BYTES
            or sum(len(name) + 3 for name in targets) > MAX_ARGUMENT_CHARS):
        raise ScanError("The release ZIP exceeds the Python extraction limits.")
    return targets


def extract_python(archive, expected, destination):
    with archive.open("rb") as source:
        zip_stat = os.fstat(source.fileno())
        if not stat.S_ISREG(zip_stat.st_mode) or not 0 < zip_stat.st_size <= MAX_ZIP_BYTES:
            raise ScanError("The input ZIP is missing or outside the size limit.")
        actual = hashlib.file_digest(source, "sha256").hexdigest()
        if not hmac.compare_digest(actual, expected):
            raise ScanError("The release ZIP checksum does not match.")
        source.seek(0)
        with ZipFile(source) as bundle:
            targets = python_members(bundle)
            destination.mkdir()
            for name, entry in targets.items():
                path = destination.joinpath(*name.split("/"))
                path.parent.mkdir(parents=True, exist_ok=True)
                with bundle.open(entry) as member, path.open("xb") as output:
                    total = 0
                    while data := member.read(64 * 1024):
                        total += len(data)
                        if total > entry.file_size:
                            raise ScanError("A release Python file exceeded its declared size.")
                        output.write(data)
                    if total != entry.file_size:
                        raise ScanError("A release Python file did not match its declared size.")
    return tuple(sorted(targets))


def relative_uri(uri, source_dir, targets):
    if not isinstance(uri, str) or len(uri) > 4096:
        raise ScanError("Ruff reported an invalid source location.")
    value = urlsplit(uri)
    if value.query or value.fragment or value.netloc or value.scheme not in {"", "file"}:
        raise ScanError("Ruff reported an unsupported source location.")
    path = Path(url2pathname(value.path) if value.scheme else unquote(value.path))
    try:
        candidate = (source_dir / path).resolve(strict=True).relative_to(source_dir).as_posix()
    except (OSError, ValueError):
        raise ScanError("Ruff reported a source location outside the scanned files.") from None
    if candidate not in targets:
        raise ScanError("Ruff reported a source location outside the scanned files.")
    return quote(candidate, safe="/-._~")


def normalize_location(location, source_dir, targets):
    if not isinstance(location, dict) or "uri" not in location:
        raise ScanError("Ruff reported an invalid source location.")
    location["uri"] = relative_uri(location["uri"], source_dir, targets)
    location.pop("uriBaseId", None)


def normalize_artifact_locations(value, source_dir, targets):
    if isinstance(value, dict):
        for key, child in value.items():
            if key == "artifactLocation":
                normalize_location(child, source_dir, targets)
            else:
                normalize_artifact_locations(child, source_dir, targets)
    elif isinstance(value, list):
        for child in value:
            normalize_artifact_locations(child, source_dir, targets)


def prepare_sarif(path, source_dir, targets, returncode):
    with path.open("rb") as report:
        raw = report.read(MAX_SARIF_BYTES + 1)
    if not raw or len(raw) > MAX_SARIF_BYTES:
        raise ScanError("Ruff did not produce a report within the size limit.")
    document = json.loads(raw)
    if not isinstance(document, dict) or document.get("version") != "2.1.0":
        raise ScanError("Ruff did not produce a SARIF 2.1.0 report.")
    runs = document.get("runs")
    if not isinstance(runs, list) or len(runs) != 1 or not isinstance(runs[0], dict):
        raise ScanError("Ruff reported an unexpected scan run count.")
    run = runs[0]
    tool = run.get("tool")
    driver = tool.get("driver") if isinstance(tool, dict) else None
    tool_name = driver.get("name") if isinstance(driver, dict) else None
    if not isinstance(tool_name, str) or tool_name.casefold() != "ruff":
        raise ScanError("The SARIF report did not identify Ruff as its analysis tool.")
    results = run.get("results")
    if (not isinstance(results, list) or len(results) > MAX_RESULTS
            or bool(results) != (returncode == 1)):
        raise ScanError("Ruff reported an invalid or inconsistent findings count.")
    for result in results:
        rule = result.get("ruleId") if isinstance(result, dict) else None
        if not isinstance(rule, str) or not re.fullmatch(r"S[0-9]{3}", rule):
            raise ScanError("Ruff reported a parsing or analysis error.")
        locations = result.get("locations")
        if not isinstance(locations, list) or not locations or not all(
            isinstance(location, dict) and isinstance(location.get("physicalLocation"), dict)
            and "artifactLocation" in location["physicalLocation"] for location in locations
        ):
            raise ScanError("Ruff reported a finding without a tracked source location.")
    allowed_targets = set(targets)
    normalize_artifact_locations(run, source_dir, allowed_targets)
    artifacts = run.get("artifacts", [])
    if not isinstance(artifacts, list):
        raise ScanError("Ruff reported an invalid artifact list.")
    for artifact in artifacts:
        if isinstance(artifact, dict) and "location" in artifact:
            normalize_location(artifact["location"], source_dir, allowed_targets)
    run.pop("originalUriBaseIds", None)
    run["automationDetails"] = {"id": f"{CATEGORY}/"}
    encoded = json.dumps(document, ensure_ascii=True, separators=(",", ":")).encode("utf-8")
    return encoded, len(results), tool_name


def scan_release(args):
    archive = args.archive.resolve(strict=True)
    source_dir = args.source_dir.resolve()
    ruff = args.ruff.resolve(strict=True)
    if not ruff.is_file() or source_dir.exists() or args.source_dir.is_symlink():
        raise ScanError("Choose an existing Ruff binary and a fresh extraction directory.")
    for output in (args.sarif_out, args.upload_out):
        if output.exists() or output.is_symlink() or not output.parent.is_dir():
            raise ScanError("Choose new report files in an existing output directory.")
    sarif_path, upload_path = args.sarif_out.resolve(), args.upload_out.resolve()
    if sarif_path == upload_path or any(path.is_relative_to(source_dir) for path in (sarif_path, upload_path)):
        raise ScanError("The report paths must be distinct and outside the extraction directory.")
    targets = extract_python(archive, args.sha256, source_dir)
    environment = {name: value for name, value in os.environ.items() if not name.upper().startswith("RUFF_")}
    command = [str(ruff), "check", "--isolated", "--no-cache", "--select", "S", "--extension", "pyw:python",
               "--output-format", "sarif", "--output-file", str(sarif_path), "--", *targets]
    completed = subprocess.run(command, cwd=source_dir, env=environment, stdin=subprocess.DEVNULL,
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=120)
    if completed.returncode not in {0, 1}:
        raise ScanError("Ruff did not complete the security scan.")
    sarif, count, tool_name = prepare_sarif(sarif_path, source_dir, targets, completed.returncode)
    sarif_path.write_bytes(sarif)
    upload = {"commit_sha": args.commit_sha, "ref": args.ref, "tool_name": tool_name,
              "checkout_uri": f"{source_dir.as_uri()}/",
              "sarif": base64.b64encode(gzip.compress(sarif, mtime=0)).decode("ascii")}
    with upload_path.open("x", encoding="utf-8") as output:
        json.dump(upload, output, separators=(",", ":"))
    print(f"Scanned {len(targets)} Python files; {count} results.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--archive", type=Path, required=True)
    parser.add_argument("--sha256", type=str.lower, required=True)
    parser.add_argument("--source-dir", type=Path, required=True, help="A directory that does not exist yet")
    parser.add_argument("--ruff", type=Path, required=True, help="Path to the pinned Ruff executable")
    parser.add_argument("--sarif-out", type=Path, required=True)
    parser.add_argument("--upload-out", type=Path, required=True)
    parser.add_argument("--commit-sha", type=str.lower, required=True)
    parser.add_argument("--ref", required=True, help="The GitHub branch or pull request ref for the upload")
    args = parser.parse_args()
    if not re.fullmatch(r"[0-9a-f]{64}", args.sha256) or not re.fullmatch(r"[0-9a-f]{40}", args.commit_sha):
        parser.error("Provide a SHA-256 for the release ZIP and the commit SHA for the GitHub analysis.")
    if not UPLOAD_REF.fullmatch(args.ref) or ".." in args.ref or "//" in args.ref or args.ref.endswith(("/", ".")):
        parser.error("Provide a valid refs/heads or refs/pull upload ref.")
    try:
        scan_release(args)
    except ScanError as error:
        print(error, file=sys.stderr)
        return 1
    except (OSError, ValueError, RuntimeError, BadZipFile, subprocess.SubprocessError):
        print("The release ZIP could not be scanned or its result could not be prepared.", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
