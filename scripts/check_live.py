"""Validate the public Icarus Sky release, allowing for CDN propagation."""
import hashlib
import json
import re
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser
from pathlib import Path
from urllib.request import HTTPRedirectHandler, Request, build_opener
from xml.etree import ElementTree

sys.path.insert(0, str(Path(__file__).resolve().parent))
from sky_hold import check_page
from render_release import check_membership
from verified_release import approved_release


IO = "https://jasonlugo85.github.io/icarus-sky/"
COM = "https://c4industries26.com/"
WWW = "https://www.c4industries26.com/"
ROOTS = (IO, COM, WWW)
PAGES = ("", "about/", "demo/", "coverage/", "families/", "guides/android/",
         "guides/windows/", "guides/dns-logs/", "guides/unknown-device/")
MAPS = ("sitemap.xml", "sitemap.txt")
ASSETS = ("about/publisher.css", "guides/windows/verify.js", "guides/windows/verify.css",
          "demo/demo.js", "demo/practice-lab.js", "demo/activity-lab.js",
          "demo/network-lab.js", "families/tour.js", "assets/sky-tour/sky-tour-01.jpg")
MANIFEST = "sky-release.json"
PATHS = PAGES + MAPS + ASSETS


class PublicRedirects(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if req.full_url.startswith(WWW) and newurl == COM + req.full_url[len(WWW):]:
            return super().redirect_request(req, fp, code, msg, headers, newurl)
        raise ValueError("unexpected redirect")


def fetch(url, deadline):
    remaining = deadline - time.monotonic()
    if remaining < 1:
        raise TimeoutError("propagation deadline reached")
    request = Request(url, headers={"Cache-Control": "no-cache", "User-Agent": "Icarus-Sky-release-check"})
    with build_opener(PublicRedirects()).open(request, timeout=min(10, remaining)) as response:
        if response.status != 200:
            raise ValueError(f"HTTP {response.status}")
        data = response.read(8_000_001)
        if len(data) > 8_000_000:
            raise ValueError("response exceeds 8 MB")
        return data


class Page(HTMLParser):
    def __init__(self, data):
        super().__init__()
        self.canonical = []
        self.releases = []
        self.main = self.in_heading = self.heading = False
        self.feed(data.decode("utf-8-sig"))
        self.close()

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "link" and attrs.get("rel") == "canonical":
            self.canonical.append(attrs.get("href"))
        if tag == "meta" and attrs.get("name") == "icarus-release":
            self.releases.append(attrs.get("content"))
        if tag == "main":
            self.main = True
        if tag == "h1":
            self.in_heading = True

    def handle_endtag(self, tag):
        if tag == "h1":
            self.in_heading = False

    def handle_data(self, data):
        if self.in_heading and data.strip():
            self.heading = True


def manifest(data, commit, expected=None):
    release = json.loads(data)
    if release.get("commit") != commit:
        raise ValueError("expected release commit not yet live")
    if expected and hashlib.sha256(data).hexdigest() != expected:
        raise ValueError("new website or Windows release not yet live")
    if approved_release() is None and release.get("windows") != {"status": "paused"}:
        raise ValueError("Expected the download hold on this site")
    files = release["files"]
    for path in PATHS:
        key = path + "index.html" if path in PAGES else path
        if not re.fullmatch("[0-9a-f]{64}", files.get(key, "")):
            raise ValueError(f"missing or invalid digest for {key}")
    return files, release.get("windows", {})


def check(root, path, data, commit, files, windows):
    canonical = IO if root == IO else COM
    if path in PAGES:
        page = Page(data)
        if page.releases != [commit]:
            raise ValueError("missing or stale release tag")
        if page.canonical != [canonical + path]:
            raise ValueError(f"expected canonical {canonical + path}")
        if not page.main or not page.heading:
            raise ValueError("main content or heading missing")
        check_membership(path + "index.html", data.decode("utf-8-sig"))
        if windows.get("status") == "paused":
            check_page(path + "index.html", data.decode("utf-8"))
        elif windows and path in ("", "guides/windows/"):
            for ext in ("zip","sha256"):
                url = f'https://github.com/jasonlugo85/icarus-sky/releases/download/{windows["tag"]}/Icarus-Sky-Windows-Setup.{ext}'
                if url.encode() not in data:
                    raise ValueError("installer links do not match the verified release")
            if path and windows["sha256"].encode() not in data:
                raise ValueError("published Windows checksum differs from the verified release")
            if "direct_sha256" in windows:
                setup = f'https://github.com/jasonlugo85/icarus-sky/releases/download/{windows["tag"]}/Icarus-Sky-Setup.exe'
                if f'href="{setup}" data-sky-download'.encode() not in data:
                    raise ValueError("direct Windows download is missing or stale")
                if path and f'id="exe-sha256">{windows["direct_sha256"]}</code>'.encode() not in data:
                    raise ValueError("direct Windows checksum differs from the verified installer")
    elif path in MAPS:
        if path.endswith(".xml"):
            urls = {e.text for e in ElementTree.fromstring(data).iterfind(".//{*}loc")}
        else:
            urls = set(data.decode("utf-8-sig").splitlines())
        for page in PAGES:
            if canonical + page not in urls:
                raise ValueError(f"missing sitemap entry {canonical + page}")
    elif hashlib.sha256(data).hexdigest() != files[path]:
        raise ValueError("SHA-256 differs from published manifest")


def verify(commit, expected=None, budget=170):
    deadline = time.monotonic() + budget
    pending = {(root, path) for root in ROOTS for path in PATHS}
    attempt = 0
    with ThreadPoolExecutor(max_workers=9) as pool:
        while True:
            attempt += 1
            errors = {}
            manifests = {}
            requests = {root: pool.submit(fetch, root + MANIFEST, deadline) for root in ROOTS}
            for root, request in requests.items():
                try:
                    manifests[root] = manifest(request.result(), commit, expected)
                except Exception as error:
                    errors[root + MANIFEST] = error
            if IO in manifests:
                for root, files in manifests.items():
                    if files != manifests[IO]:
                        errors[root + MANIFEST] = "file digests differ from GitHub Pages"
                jobs = {(r, p): pool.submit(fetch, r + p, deadline) for r, p in sorted(pending)
                        if r in manifests and r + MANIFEST not in errors}
                for (root, path), job in jobs.items():
                    try:
                        check(root, path, job.result(), commit, *manifests[IO])
                        pending.remove((root, path))
                    except Exception as error:
                        errors[root + path] = error
            if not errors and not pending:
                for root in ROOTS:
                    print(f"PASS {root} {commit} ({len(PAGES)} pages, 2 sitemaps, {len(ASSETS)} assets)")
                return 0
            remaining = deadline - time.monotonic()
            print(f"Check {attempt}: {len(errors)} errors, {len(pending)} resources pending", flush=True)
            for url, error in list(errors.items())[:10]:
                print(f"  {url} - {str(error).splitlines()[0][:160] if str(error) else type(error).__name__}", flush=True)
            if remaining < 3:
                print(f"Could not verify release {commit} on all hosts.", file=sys.stderr)
                return 1
            time.sleep(min(12, remaining - 2))


if __name__ == "__main__":
    if (len(sys.argv) not in (2, 3) or not re.fullmatch("[0-9a-fA-F]{40}", sys.argv[1])
            or len(sys.argv) == 3 and not re.fullmatch("[0-9a-f]{64}", sys.argv[2])):
        sys.exit("Usage: python3 scripts/check_live.py <40-hex-GITHUB_SHA> [manifest-sha256]")
    sys.exit(verify(sys.argv[1].lower(), sys.argv[2] if len(sys.argv)==3 else None))
