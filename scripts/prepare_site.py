"""Validate the shared Pages source and build one checksummed static release."""

import argparse
import hashlib
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import sys
from urllib.parse import unquote, urljoin, urlsplit
import xml.etree.ElementTree as ET

sys.path.insert(0, str(Path(__file__).resolve().parent))
from verified_release import approved_release, latest
from render_release import finish_membership, render
from sky_hold import render_hold


BASE = "https://jasonlugo85.github.io/icarus-sky/"
RELEASES = "https://github.com/jasonlugo85/icarus-sky/releases/download/"
REQUIRED = {
    "", "about/", "demo/", "families/", "coverage/", "guides/android/", "guides/windows/",
    "guides/unknown-device/", "guides/dns-logs/",
}
ALLOWED = set("html css js json xml txt svg png jpeg jpg webp ico woff woff2 avif gif pdf webmanifest".split())
NAME = re.compile(r"[A-Za-z0-9_-][A-Za-z0-9_.-]*")
MAX_SIZE = 12 * 1024 * 1024
MANIFEST = "sky-release.json"


def read_source(root):
    if not root.is_dir() or root.is_symlink():
        raise ValueError("docs must be a real directory")
    files = {}
    for path in sorted(root.rglob("*")):
        name = path.relative_to(root).as_posix()
        if path.is_symlink():
            raise ValueError(f"Symlink in docs: {name!r}")
        if name == ".nojekyll" and path.is_file():
            continue
        if not NAME.fullmatch(path.name) or len(name) > 768:
            raise ValueError(f"Invalid path in docs: {name!r}")
        if path.is_dir():
            continue
        if (not path.is_file() or name == MANIFEST or path.suffix[1:] not in ALLOWED
                or not 0 < path.stat().st_size <= MAX_SIZE):
            raise ValueError(f"Unsupported, reserved, empty or oversized file: {name}")
        files[name] = path.read_bytes()
    required = {route + "index.html" for route in REQUIRED}
    missing = (required | {"sitemap.txt", "sitemap.xml", "robots.txt"}) - files.keys()
    if missing:
        raise ValueError(f"Missing required files: {sorted(missing)}")
    return files


class Page(HTMLParser):
    def __init__(self, name, data):
        super().__init__()
        self.ids, self.refs, self.links, self.canonical = set(), [], [], []
        self.name = name
        self.url = BASE + name.removesuffix("index.html") if name.split("/")[-1] == "index.html" else BASE + name
        self.feed(data.decode("utf-8"))
        self.close()
        if self.canonical != [self.url]:
            raise ValueError(f"{name}: expected a single canonical URL of {self.url}")

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "base":
            raise ValueError(f"{self.name}: use page-relative URLs instead of a base tag")
        if a.get("id"):
            self.ids.add(a["id"])
        if tag == "a" and a.get("href"):
            self.links.append(a["href"])
        if tag == "link" and "canonical" in a.get("rel", "").lower().split():
            self.canonical.append(a.get("href"))
        if tag == "meta":
            key = a.get("property") or a.get("name")
            if key == "icarus-release":
                raise ValueError(f"{self.name}: release marker must be generated")
            if key == "og:url" and a.get("content") != self.url:
                raise ValueError(f"{self.name}: og:url differs from canonical")
            if key in {"og:image", "twitter:image"}:
                self.refs.append(a.get("content"))
        for attr in ("href", "src", "poster"):
            if attr in a:
                self.refs.append(a[attr])
        if a.get("srcset"):
            self.refs.extend(item.split()[0] for item in a["srcset"].split(",") if item.strip())
        if tag == "details" and a.get("data-image"):
            self.refs.append("assets/" + a["data-image"])  # landing.js tour


def check_reference(name, ref, files, pages):
    if not ref or not ref.strip() or "\\" in ref:
        raise ValueError(f"{name}: empty or invalid link")
    link = urlsplit(ref)
    url = urljoin(BASE + name, ref)
    if not url.startswith(BASE):
        if link.scheme or link.netloc:
            return  # External links are not fetched during a build.
        raise ValueError(f"{name}: relative link leaves this site: {ref!r}")
    parsed = urlsplit(url)
    target = unquote(parsed.path[len(urlsplit(BASE).path):])
    if not target or target.endswith("/"):
        target += "index.html"
    if target not in files:
        raise ValueError(f"{name}: missing local file for {ref!r}")
    # A few old deep links use anchors created by JavaScript.
    if target in pages and parsed.fragment and unquote(parsed.fragment) not in pages[target].ids:
        print(f"Check dynamic anchor in {name}: {ref!r}", file=sys.stderr)


def check_metadata(files, pages, paused=False):
    text = files["sitemap.txt"].decode("utf-8-sig").splitlines()
    xml = ET.fromstring(files["sitemap.xml"])
    ns = "{http://www.sitemaps.org/schemas/sitemap/0.9}"
    locations = [loc.text for loc in xml.findall(f"{ns}url/{ns}loc")]
    expected = {page.url for page in pages.values()}
    for urls in (text, locations):
        if len(urls) != len(expected) or set(urls) != expected:
            raise ValueError("Both sitemaps must list every canonical page exactly once")
    if "Sitemap: " + BASE + "sitemap.xml" not in files["robots.txt"].decode("utf-8-sig").splitlines():
        raise ValueError("robots.txt must link to the Pages sitemap")
    pattern = re.compile(re.escape(RELEASES) + r"([A-Za-z0-9_-][A-Za-z0-9_.-]*)/Icarus-Sky-Windows-Setup\.(zip|sha256)")
    assets = {(m[1], m[2]) for link in pages["index.html"].links if (m := pattern.fullmatch(link))}
    if paused:
        if assets:
            raise ValueError("Windows assets present during security hold")
        return
    if len({tag for tag, _ in assets}) != 1 or {ext for _, ext in assets} != {"zip", "sha256"}:
        raise ValueError("Homepage must link to the Windows ZIP and checksum from one release")


def render_windows(files):
    if approved_release() is None:
        render_hold(files)
        return {"status": "paused"}
    release = latest()
    render(files, release)
    tag = release["tag"]
    digest = release["sha256"]
    for path in ("index.html", "guides/windows/index.html"):
        for ext in ("zip","sha256"):
            url = f"{RELEASES}{tag}/Icarus-Sky-Windows-Setup.{ext}"
            if url.encode() not in files[path]:
                raise ValueError(f"{path}: missing verified installer link")
    if digest.encode() not in files["guides/windows/index.html"]:
        raise ValueError("The public guide must include the verified checksum")
    print(f"Verified {tag}, SHA-256 {digest}")
    return {key: release[key] for key in ("tag", "sha256", "direct_sha256") if key in release}


def build(commit):
    if not re.fullmatch("[0-9a-f]{40}", commit):
        raise ValueError("Expected a 40-character lowercase Git commit SHA")
    files = read_source(Path("docs"))
    windows = render_windows(files)
    finish_membership(files)
    pages = {name: Page(name, data) for name, data in files.items() if name.endswith(".html")}
    check_metadata(files, pages, windows.get("status") == "paused")
    marker = f'<meta name="icarus-release" content="{commit}">\n'.encode("ascii")
    for name, page in pages.items():
        for ref in page.refs:
            check_reference(name, ref, files, pages)
        html, count = re.subn(rb"(?i)</head\s*>", lambda m: marker + m[0], files[name])
        if count != 1 or len(html) > MAX_SIZE:
            raise ValueError(f"{name}: invalid head or oversized page")
        files[name] = html
    for name, data in files.items():
        if name.endswith(".css"):
            css = re.sub(r"/\*.*?\*/", "", data.decode("utf-8"), flags=re.S)
            for ref in re.findall(r"""(?:url\(\s*['"]?|@import\s+['"])([^'")\s]+)""", css, re.I):
                if not ref.startswith("#"):
                    check_reference(name, ref, files, pages)

    hashes = {name: hashlib.sha256(data).hexdigest() for name, data in files.items()}
    # The custom domain needs a single, coherent read while CDN caches switch.
    # Include the exact tagged HTML so a fresh manifest never requires older pages.
    html = {name: files[name].decode("utf-8") for name in pages}
    manifest = json.dumps({"commit":commit, "files":hashes, "html":html,
                           "windows":windows},
                          ensure_ascii=False, sort_keys=True, indent=2) + "\n"
    if len(manifest) > 512 * 1024:
        raise ValueError("Release manifest exceeds the .com reader's 512 KiB limit")
    out = Path("_site")
    out.mkdir()  # Never merge in stale files or overwrite an existing build.
    for name, data in files.items():
        path = out / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
    (out / MANIFEST).write_bytes(manifest.encode("utf-8"))
    print(f"Prepared {len(files)} files and {len(pages)} pages for {commit}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("commit")
    try:
        build(parser.parse_args().commit)
    except (ValueError, RuntimeError, OSError, ET.ParseError) as exc:
        sys.exit(f"Site build failed: {exc}")
