"""Select and verify a public Icarus Sky release without running its contents."""
import hashlib
import io
import json
import os
import re
import sys
import time
from urllib.error import HTTPError
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener
from zipfile import ZipFile


REPO = "jasonlugo85/icarus-sky"
API = f"https://api.github.com/repos/{REPO}/releases?per_page=100"
DOWNLOAD = f"https://github.com/{REPO}/releases/download/"
ZIP = "Icarus-Sky-Windows-Setup.zip"
CHECKSUM = "Icarus-Sky-Windows-Setup.sha256"
INSTALLER = "Install Icarus Sky.exe"
DIRECT = "Icarus-Sky-Setup.exe"
DIRECT_SUM = DIRECT + ".sha256"
FLOOR = "v0.1.0-preview.11"
# Only these reviewed reissues have signed suffixes. Never infer the publisher
# from an arbitrary release name or an uploader-supplied checksum.
SIGNED_TAG = "v0.1.0-preview.12.signed"
SIGNED_ZIP_SHA256 = "25696e0d6633253d671a3bce1ff5a15c2cd66e366b962dc1c4720f7202d8a00d"
SIGNED_EXE_SHA256 = "2a385565742d967187c5c5dcfe14bd7d07587cf897c0e5d4c22fb11782bbfc33"
REFRESH_TAG = "v0.1.0-preview.12.signed.2"
SIGNED_REVISIONS = {SIGNED_TAG: 1, REFRESH_TAG: 2}
# Reviewed Windows build 2026.12.20. Only the monthly ZIP's digest is public.
REFRESH_PINS = {
    "zip": "f74977422fb5f0cc8ff06ed1b91da5dd99190fd93488422eeb184bc07fe46e60",
    "exe": "225a6cdfc720a7d6b2e8ff1dd4d33947910321151655ae33e0626d0e00cd6632",
    "monthly": "e220138b00a7739e862e8131361f88db4e00c1d53e65a162a44d0d315e26ef67",
}
# Signed Family home member ZIP. Preserve the historical pins above.
PARENT_MONTHLY_SHA256 = "7dd886b752ce71dbb3ea80eeebeb78a6aa916042f9bf6498cecf7d3b2cafe4da"
LIFETIME_SHA256 = "56b79fa4967a1dcc5468e34ce55e7ce49772924efac3c45698e08452d050ede1"
NUMBER = r"(0|[1-9][0-9]*)"
TAG = re.compile(rf"v{NUMBER}\.{NUMBER}\.{NUMBER}(?:-preview\.{NUMBER})?")
HASH_LINE = re.compile(rb"([0-9a-fA-F]{64})  " + re.escape(ZIP.encode()) + rb"(?:\r?\n)?")


class ReleaseRedirects(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        target = urlsplit(newurl)
        if target.scheme != "https" or target.netloc not in {
            "github.com", "release-assets.githubusercontent.com", "objects.githubusercontent.com"
        }:
            raise ValueError("unapproved release redirect")
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def _get(url, limit):
    what = "release metadata" if url == API else "public installer asset"
    for attempt in range(3):
        req = Request(url, headers={"User-Agent": "Icarus-Sky-public-release-check",
                                    "Cache-Control": "no-cache"})
        # Restrict the job's read-only token to the exact GitHub API endpoint.
        # Release downloads and all redirects must work without authentication.
        if url == API and os.environ.get("RELEASE_METADATA_TOKEN"):
            req.add_unredirected_header("Authorization", "Bearer " + os.environ["RELEASE_METADATA_TOKEN"])
        try:
            with build_opener(ReleaseRedirects()).open(req, timeout=35) as response:
                if response.status != 200:
                    raise ValueError("unexpected status")
                data = response.read(limit + 1)
            break
        except HTTPError as error:
            if error.code not in {403, 408, 429, 500, 502, 503, 504} or attempt == 2:
                raise RuntimeError(f"GitHub {what} failed (HTTP {error.code})") from None
        except ValueError:
            raise RuntimeError(f"Unexpected {what} response or redirect") from None
        except OSError:
            if attempt == 2:
                raise RuntimeError(f"GitHub {what} unavailable") from None
        except Exception:
            raise RuntimeError(f"Could not retrieve {what}") from None
        print(f"Retrying GitHub {what} after a transient failure", flush=True)
        time.sleep(5 * (attempt + 1))
    if len(data) > limit:
        raise ValueError("GitHub release response exceeds its size limit")
    return data


def _match(tag):
    return TAG.fullmatch(tag.partition(".signed")[0] if tag in SIGNED_REVISIONS else tag)


def _key(tag):
    match = _match(tag)
    if not match:
        raise ValueError("unsupported Icarus Sky release tag")
    major, minor, patch, preview = match.groups()
    return int(major), int(minor), int(patch), preview is None, int(preview or 0), SIGNED_REVISIONS.get(tag, 0)


def check_refresh_pins():
    if (set(REFRESH_PINS) != {"zip", "exe", "monthly"}
            or any(not isinstance(value, str) or not re.fullmatch("[0-9a-f]{64}", value)
                   for value in REFRESH_PINS.values())
            or len(set(REFRESH_PINS.values()) | {SIGNED_ZIP_SHA256, SIGNED_EXE_SHA256}) != 5):
        raise ValueError("Reviewed Sky and Pro Monthly release hashes are missing or ambiguous")


def check_monthly_pin(enrollment_open):
    check_refresh_pins()
    blocked = {REFRESH_PINS["zip"], REFRESH_PINS["exe"], SIGNED_ZIP_SHA256,
               SIGNED_EXE_SHA256, LIFETIME_SHA256, "0" * 64}
    if (not isinstance(PARENT_MONTHLY_SHA256, str)
            or not re.fullmatch("[0-9a-f]{64}", PARENT_MONTHLY_SHA256)
            or PARENT_MONTHLY_SHA256 in blocked):
        raise ValueError("Invalid or reused Pro Monthly ZIP checksum")
    if enrollment_open and PARENT_MONTHLY_SHA256 == REFRESH_PINS["monthly"]:
        raise ValueError("Review the Family home ZIP checksum before opening enrollment")


def check_signed_pair(tag, archive_hash, installer_hash):
    if tag == SIGNED_TAG and (archive_hash != SIGNED_ZIP_SHA256 or installer_hash != SIGNED_EXE_SHA256):
        raise ValueError(f"{tag} requires the reviewed signed ZIP and standalone installer")
    if tag == REFRESH_TAG:
        check_refresh_pins()
        if (archive_hash, installer_hash) != (REFRESH_PINS["zip"], REFRESH_PINS["exe"]):
            raise ValueError(f"{tag} requires the reviewed signed ZIP and standalone installer")


def _asset(tag, assets, name, limit):
    info = assets.get(name)
    if not info or info.get("state") != "uploaded":
        raise ValueError(f"{tag} missing published {name}")
    size = info.get("size")
    if type(size) is not int or not 0 < size <= limit:
        raise ValueError(f"{tag} invalid size for {name}")
    data = _get(f"{DOWNLOAD}{tag}/{name}", size)
    if len(data) != size:
        raise ValueError(f"{tag} incomplete {name}")
    digest = hashlib.sha256(data).hexdigest()
    if info.get("digest") is not None and info["digest"] != "sha256:" + digest:
        raise ValueError(f"{tag} GitHub digest mismatch for {name}")
    return data, digest


def _verify_zip(data):
    try:
        with ZipFile(io.BytesIO(data)) as archive:
            entries = archive.infolist()
            if len(entries) > 1024 or sum(e.file_size for e in entries) > 256 * 1024 * 1024:
                raise ValueError()
            if archive.namelist().count(INSTALLER) != 1:
                raise ValueError()
            installer = archive.read(INSTALLER)
            if not installer.startswith(b"MZ"):
                raise ValueError()
            if archive.testzip() is not None:
                raise ValueError()
            return installer
    except Exception:
        raise ValueError(f"Invalid ZIP or missing valid {INSTALLER}") from None


def approved_release():
    # No environment override. The reviewed tag must be committed with the change.
    value = Path(__file__).with_name("windows-release.txt").read_text("utf-8").strip()
    if value == "paused":
        return None
    if not _match(value) or _key(value) <= _key(REFRESH_TAG):
        raise ValueError("A reviewed replacement newer than the held release is required")
    return value


def latest(required_tag=""):
    """Verify the highest eligible version, even when triggered by an older release."""
    approved = approved_release()
    if approved is None:
        raise ValueError("Sky Windows downloads paused for security review")
    if required_tag and not _match(required_tag):
        raise ValueError("unsupported Icarus Sky release tag")
    records = json.loads(_get(API, 8 * 1024 * 1024))
    if not isinstance(records, list):
        raise ValueError("invalid GitHub release list")
    releases = {r["tag_name"]: r for r in records
                if not r["draft"] and _match(r["tag_name"])}
    if required_tag and required_tag not in releases:
        raise ValueError("requested tag missing from supported public GitHub releases")
    tag = max(releases, key=_key, default=None)
    if tag != approved:
        raise ValueError("Latest release differs from the approved replacement")
    if not tag or _key(tag) < _key(FLOOR):
        raise ValueError("no public Icarus Sky release at or above " + FLOOR)
    major, minor, patch, stable, preview, _ = _key(tag)
    assets = {item["name"]: item for item in releases[tag]["assets"]}
    if len(assets) != len(releases[tag]["assets"]):
        raise ValueError(f"{tag} contains duplicate asset names")
    checksum, _ = _asset(tag, assets, CHECKSUM, 256)
    line = HASH_LINE.fullmatch(checksum)
    if not line:
        raise ValueError(f"{tag} invalid checksum file format")
    data, digest = _asset(tag, assets, ZIP, 128 * 1024 * 1024)
    if digest != line.group(1).decode("ascii").lower():
        raise ValueError(f"{tag} ZIP does not match its SHA-256 checksum")
    installer = _verify_zip(data)
    result = {"tag": tag, "sha256": digest, "size": len(data), "assets": set(assets),
              "version": f"{major}.{minor}.{patch}", "preview": None if stable else preview}
    if DIRECT in assets or DIRECT_SUM in assets:
        # Only advertise the standalone download if it is exactly the tested ZIP member.
        direct, direct_hash = _asset(tag, assets, DIRECT, 128 * 1024 * 1024)
        sidecar, _ = _asset(tag, assets, DIRECT_SUM, 256)
        if direct != installer or sidecar.splitlines() != [f"{direct_hash}  {DIRECT}".encode("ascii")]:
            raise ValueError(f"{tag} standalone setup differs from the verified ZIP or checksum")
        result["direct_sha256"] = direct_hash
        result["direct_size"] = len(direct)
    check_signed_pair(tag, digest, result.get("direct_sha256"))
    return result


if __name__ == "__main__":
    if len(sys.argv) > 2:
        sys.exit("Usage: python3 -I -B scripts/verified_release.py [RELEASE_TAG]")
    try:
        if approved_release() is None:
            print("::warning::Windows download paused for security review. No release was fetched or verified.")
            sys.exit(0)
        result = latest(sys.argv[1] if len(sys.argv) == 2 else "")
    except (ValueError, RuntimeError) as error:
        sys.exit(f"Release verification failed: {error}")
    except Exception:
        sys.exit("Release verification failed: malformed GitHub release metadata")
    print(f"Verified {result['tag']} ({result['size']} bytes) SHA-256 {result['sha256']}")
