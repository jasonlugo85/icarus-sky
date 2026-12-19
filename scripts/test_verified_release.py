"""Offline tests for release requests and the handoff to both websites."""
from contextlib import chdir, redirect_stdout
from hashlib import sha256
import io
import json
from pathlib import Path
import shutil
import sys
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import call, patch
from urllib.error import HTTPError
from zipfile import ZipFile

sys.path.insert(0, str(Path(__file__).resolve().parent))
import verified_release as release
import prepare_site
import check_live


class ReleaseRequests(unittest.TestCase):
    def setUp(self):
        self.enterContext(patch.dict(release.os.environ, RELEASE_METADATA_TOKEN="test-only"))
        self.enterContext(redirect_stdout(io.StringIO()))
        self.sleep = self.enterContext(patch.object(release.time, "sleep"))
        self.opener = self.enterContext(patch.object(release, "build_opener"))
        self.fetch = self.opener.return_value.open
        self.response = io.BytesIO(b"[]")
        self.response.status = 200
        self.fetch.return_value = self.response

    def test_metadata_retries_a_403_with_authentication(self):
        self.fetch.side_effect = [HTTPError(release.API, 403, "Forbidden", {}, None), self.response]
        self.assertEqual(release._get(release.API, 2), b"[]")
        self.sleep.assert_called_once_with(5)
        self.assertEqual(self.fetch.call_count, 2)
        for request in self.fetch.call_args_list:
            self.assertEqual(request.args[0].get_header("Authorization"), "Bearer test-only")

    def test_persistent_403_stops_after_three_attempts(self):
        self.fetch.side_effect = HTTPError(release.API, 403, "Forbidden", {}, None)
        with self.assertRaisesRegex(RuntimeError, r"release metadata failed \(HTTP 403\)"):
            release._get(release.API, 2)
        self.assertEqual(self.fetch.call_count, 3)
        self.assertEqual(self.sleep.call_args_list, [call(5), call(10)])

    def test_asset_404_fails_without_retry_or_credentials(self):
        url = f"{release.DOWNLOAD}{release.FLOOR}/{release.ZIP}"
        self.fetch.side_effect = HTTPError(url, 404, "Not Found", {}, None)
        with self.assertRaisesRegex(RuntimeError, r"public installer asset failed \(HTTP 404\)"):
            release._get(url, 2)
        self.sleep.assert_not_called()
        self.assertFalse(self.fetch.call_args.args[0].has_header("Authorization"))

    def test_redirect_never_forwards_the_metadata_token(self):
        release._get(release.API, 2)
        request = self.fetch.call_args.args[0]
        handler = self.opener.call_args.args[0]
        redirected = handler.redirect_request(
            request, None, 302, "Found", {}, "https://release-assets.githubusercontent.com/fixture"
        )
        self.assertFalse(redirected.has_header("Authorization"))
        with self.assertRaises(ValueError):
            handler.redirect_request(request, None, 302, "Found", {}, "https://example.org/fixture")


class WindowsRelease(unittest.TestCase):
    """Run the real release checks and site builder against offline responses."""

    tag = "v0.1.0-preview.12"
    commit = "a" * 40

    def setUp(self):
        root = Path(__file__).resolve().parents[1]
        work = Path(self.enterContext(TemporaryDirectory()))
        shutil.copytree(root / "docs", work / "docs")
        self.enterContext(chdir(work))
        self.enterContext(redirect_stdout(io.StringIO()))
        # No installer runs or leaves memory. Only the verifier's format is needed.
        payload = io.BytesIO()
        with ZipFile(payload, "w") as archive:
            archive.writestr(release.INSTALLER, b"MZ - inert release test fixture")
        self.archive = payload.getvalue()
        self.digest = sha256(self.archive).hexdigest()
        self.responses = {}
        self.enterContext(patch.object(release, "_get", side_effect=lambda url, limit: self.responses[url]))

    def publish_fixture(self, digest):
        assets = {release.ZIP: self.archive,
                  release.CHECKSUM: f"{digest}  {release.ZIP}\n".encode()}
        record = {"tag_name": self.tag, "draft": False, "prerelease": True, "assets": []}
        for name, data in assets.items():
            record["assets"].append({"name": name, "state": "uploaded", "size": len(data),
                                     "digest": "sha256:" + sha256(data).hexdigest()})
            self.responses[release.DOWNLOAD + self.tag + "/" + name] = data
        self.responses[release.API] = json.dumps([
            {"tag_name": "v1.0.0", "draft": True}, record,
            {"tag_name": release.FLOOR, "draft": False}
        ]).encode()

    def test_new_public_version_updates_both_downloads(self):
        self.publish_fixture(self.digest)
        self.assertEqual(release.latest(self.tag)["tag"], self.tag)
        prepare_site.build(self.commit)
        site = Path("_site")
        data = (site / check_live.MANIFEST).read_bytes()
        files, windows = check_live.manifest(data, self.commit, sha256(data).hexdigest())
        snapshot = json.loads(data)["html"]
        self.assertEqual(set(snapshot), {p for p in files if p.endswith(".html")})
        for name, markup in snapshot.items():
            self.assertEqual(markup.encode(), (site / name).read_bytes())
            self.assertEqual(sha256(markup.encode()).hexdigest(), files[name])
        self.assertEqual(windows, {"tag": self.tag, "sha256": self.digest})
        for route in check_live.PAGES:
            html = (site / route / "index.html").read_bytes()
            self.assertNotIn(release.FLOOR.encode(), html)
            if route in ("", "guides/windows/"):
                self.assertIn(("releases/tag/" + self.tag).encode(), html)
                self.assertIn(b"Icarus Sky Preview 12 is unsigned", html)
                self.assertIn(b"Unknown publisher", html)
                if route:
                    self.assertLess(html.index(b'Check the ZIP before you open it'), html.index(b'Extract All'))
            for origin in check_live.ROOTS:
                page = html if origin == check_live.IO else html.replace(
                    check_live.IO.encode(), check_live.COM.encode())
                check_live.check(origin, route, page, self.commit, files, windows)

    def test_bad_checksum_cannot_create_an_artifact(self):
        self.publish_fixture("0" * 64)
        with self.assertRaisesRegex(ValueError, "does not match"):
            prepare_site.build(self.commit)
        self.assertFalse(Path("_site").exists())

    def add_direct(self, payload, *, checksum=True):
        metadata = json.loads(self.responses[release.API])
        self.direct_hash = sha256(payload).hexdigest()
        additions = {release.DIRECT: payload}
        if checksum:
            additions[release.DIRECT_SUM] = f"{self.direct_hash}  {release.DIRECT}\n".encode()
        for name, data in additions.items():
            metadata[1]["assets"].append({"name": name, "state": "uploaded", "size": len(data)})
            self.responses[release.DOWNLOAD + self.tag + "/" + name] = data
        self.responses[release.API] = json.dumps(metadata).encode()

    def test_direct_installer_and_fallback_zip(self):
        self.publish_fixture(self.digest)
        with ZipFile(io.BytesIO(self.archive)) as archive:
            self.add_direct(archive.read(release.INSTALLER))
        prepare_site.build(self.commit)
        manifest = json.loads(Path("_site/sky-release.json").read_bytes())
        self.assertEqual(manifest["windows"]["direct_sha256"], self.direct_hash)
        for route in ("", "guides/windows/"):
            page = manifest["html"][route + "index.html"]
            self.assertIn('Icarus-Sky-Setup.exe" data-sky-download', page)
            self.assertIn("Icarus-Sky-Windows-Setup.zip", page)
            self.assertNotIn("Get-FileHash", page)
            self.assertNotIn("Sky Preview 11", page)
            check_live.check(check_live.IO, route, page.encode(), self.commit,
                             manifest["files"], manifest["windows"])
        guide = manifest["html"]["guides/windows/index.html"]
        self.assertIn(f'id="sky-sha256">{self.digest}</code>', guide)
        self.assertIn(f'id="exe-sha256">{self.direct_hash}</code>', guide)
        self.assertIn("Icarus Pro Preview 10 is unsigned", guide)
        self.assertIn('accept=".exe,.zip"', guide)
        self.assertLess(guide.index('id="verify"'), guide.index('id="start-demo"'))

    def test_reject_different_exe_even_with_matching_sidecar(self):
        self.publish_fixture(self.digest)
        self.add_direct(b"MZ different")
        with self.assertRaisesRegex(ValueError, "standalone setup differs"):
            prepare_site.build(self.commit)
        self.assertFalse(Path("_site").exists())

    def test_reject_exe_missing_checksum(self):
        self.publish_fixture(self.digest)
        self.add_direct(b"MZ", checksum=False)
        with self.assertRaisesRegex(ValueError, "missing published"):
            release.latest()

    def test_reject_corrupt_exe_checksum(self):
        self.publish_fixture(self.digest)
        with ZipFile(io.BytesIO(self.archive)) as archive:
            self.add_direct(archive.read(release.INSTALLER))
        self.responses[release.DOWNLOAD + self.tag + "/" + release.DIRECT_SUM] = (
            "0" * 64 + "  " + release.DIRECT + "\n").encode()
        with self.assertRaisesRegex(ValueError, "standalone setup differs"):
            release.latest()

    def test_unpublished_event_tag_is_rejected(self):
        self.publish_fixture(self.digest)
        with self.assertRaisesRegex(ValueError, "requested tag missing"):
            release.latest("v1.0.0")


if __name__ == "__main__":
    unittest.main()
