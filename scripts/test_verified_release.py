"""Offline tests for release requests and the handoff to both websites."""
from contextlib import chdir, redirect_stdout
from hashlib import sha256
import io
import json
from pathlib import Path
import re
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
import render_release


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
        self.enterContext(patch.object(render_release, "PRO_MONTHLY_OPEN", False))
        for target in (release, prepare_site, check_live):
            self.enterContext(patch.object(target, "approved_release", side_effect=lambda: self.tag))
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
        self.assertIn("Icarus Pro Preview 12", guide)
        self.assertNotIn("Icarus Pro Preview 12 is unsigned", guide)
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

    def test_signed_reissue_order_and_exact_spelling(self):
        self.assertEqual(release.SIGNED_TAG, "v0.1.0-preview.12.signed")
        self.assertEqual(release.REFRESH_TAG, "v0.1.0-preview.12.signed.2")
        ordered = [release.FLOOR, self.tag, release.SIGNED_TAG, release.REFRESH_TAG, "v0.1.0-preview.13", "v0.1.0"]
        self.assertEqual(sorted(reversed(ordered), key=release._key), ordered)
        for tag in ("v0.1.0-preview.12-signed", "v0.1.0-preview.13.signed", "v0.1.0.signed",
                    self.tag + ".signed.1", self.tag + ".signed.3", self.tag + ".signed.2.0"):
            with self.assertRaisesRegex(ValueError, "unsupported"):
                release.latest(tag)

    def test_signed_reissue_requires_both_reviewed_hashes(self):
        self.tag = release.SIGNED_TAG
        self.publish_fixture(self.digest)
        with patch.object(release, "SIGNED_ZIP_SHA256", self.digest):
            with self.assertRaisesRegex(ValueError, "reviewed signed"):
                release.latest()  # No direct installer.
            with ZipFile(io.BytesIO(self.archive)) as archive:
                self.add_direct(archive.read(release.INSTALLER))
            with self.assertRaisesRegex(ValueError, "reviewed signed"):
                release.latest()  # Correct ZIP only.
        with patch.object(release, "SIGNED_EXE_SHA256", self.direct_hash):
            with self.assertRaisesRegex(ValueError, "reviewed signed"):
                prepare_site.build(self.commit)  # Correct installer only.
        self.assertFalse(Path("_site").exists())

    def test_signed_reissue_updates_both_sites_and_preserves_payhip(self):
        original_tag, self.tag = self.tag, release.SIGNED_TAG
        self.publish_fixture(self.digest)
        with ZipFile(io.BytesIO(self.archive)) as archive:
            self.add_direct(archive.read(release.INSTALLER))
        records = json.loads(self.responses[release.API])
        records.insert(0, {"tag_name": original_tag, "draft": False})
        self.responses[release.API] = json.dumps(records).encode()
        with patch.object(release, "SIGNED_ZIP_SHA256", self.digest), \
                patch.object(release, "SIGNED_EXE_SHA256", self.direct_hash):
            self.assertEqual(release.latest(self.tag)["tag"], self.tag)
            prepare_site.build(self.commit)
        manifest = json.loads(Path("_site/sky-release.json").read_bytes())
        self.assertEqual(manifest["windows"], {"tag": self.tag, "sha256": self.digest,
                                               "direct_sha256": self.direct_hash})
        for route in ("", "guides/windows/"):
            page = manifest["html"][route + "index.html"]
            self.assertIn("C4 Industries 26 LLC", page)
            self.assertIn("Icarus-Pro-Preview-12-Signed.zip", page)
            self.assertNotIn("unsigned", page.lower())
            self.assertNotIn("Unknown publisher", page)
            self.assertNotIn(original_tag + "/", page)
            for origin in check_live.ROOTS:
                markup = page if origin == check_live.IO else page.replace(check_live.IO, check_live.COM)
                check_live.check(origin, route, markup.encode(), self.commit,
                                 manifest["files"], manifest["windows"])
        home = manifest["html"]["index.html"]
        self.assertIn('"softwareVersion": "0.1.0 Preview 12"', home)
        self.assertIn(f'"downloadUrl": "{release.DOWNLOAD}{self.tag}/{release.DIRECT}"', home)
        guide = manifest["html"]["guides/windows/index.html"]
        self.assertIn('id="pro-sha256">56b79fa4967a1dcc5468e34ce55e7ce49772924efac3c45698e08452d050ede1</code>', guide)

    def refresh_fixture(self):
        self.tag = release.REFRESH_TAG
        self.publish_fixture(self.digest)
        with ZipFile(io.BytesIO(self.archive)) as archive:
            self.add_direct(archive.read(release.INSTALLER))
        records = json.loads(self.responses[release.API])
        records.insert(0, {"tag_name": release.SIGNED_TAG, "draft": False})
        self.responses[release.API] = json.dumps(records).encode()
        return {"zip": self.digest, "exe": self.direct_hash, "monthly": sha256(b"test monthly ZIP").hexdigest()}

    def test_signed_refresh_pins_cannot_be_missing_mixed_or_reused(self):
        pins = self.refresh_fixture()
        for bad in ({}, {**pins, "zip": release.SIGNED_ZIP_SHA256}, {**pins, "exe": release.SIGNED_EXE_SHA256},
                    {**pins, "zip": sha256(b"wrong ZIP").hexdigest()},
                    {**pins, "exe": sha256(b"wrong EXE").hexdigest()}, {**pins, "monthly": pins["zip"]}):
            with patch.object(release, "REFRESH_PINS", bad), self.assertRaises(ValueError):
                release.latest(self.tag)

    def test_signed_refresh_keeps_previous_hashes_and_separate_member_instructions(self):
        pins = self.refresh_fixture()
        self.enterContext(patch.object(release, "PARENT_MONTHLY_SHA256", pins["monthly"]))
        with patch.object(release, "REFRESH_PINS", pins), patch.object(render_release, "PRO_MONTHLY_OPEN", False):
            self.assertEqual(release.latest(release.SIGNED_TAG)["tag"], self.tag)
            prepare_site.build(self.commit)
        manifest = json.loads(Path("_site/sky-release.json").read_bytes())
        self.assertEqual(manifest["windows"], {"tag": self.tag, "sha256": pins["zip"],
                                               "direct_sha256": pins["exe"]})
        guide = manifest["html"]["guides/windows/index.html"]
        for name, digest in (("sky", pins["zip"]), ("exe", pins["exe"]), ("monthly", pins["monthly"]),
                             ("previous-zip", release.SIGNED_ZIP_SHA256), ("previous-exe", release.SIGNED_EXE_SHA256),
                             ("pro", "56b79fa4967a1dcc5468e34ce55e7ce49772924efac3c45698e08452d050ede1")):
            self.assertEqual(guide.count(f'id="{name}-sha256">{digest}</code>'), 1)
        self.assertIn('id="pro-monthly-setup"', guide)
        self.assertIn('id="pro-setup"', guide)
        self.assertIn("earlier signed release", guide)
        self.assertNotIn(render_release.PRO_MONTHLY_URL, json.dumps(manifest))
        self.assertIn("New enrollments aren’t open yet.", manifest["html"]["index.html"])
        for origin in check_live.ROOTS:
            for route in ("", "guides/windows/"):
                page = manifest["html"][route + "index.html"]
                markup = page if origin == check_live.IO else page.replace(check_live.IO, check_live.COM)
                check_live.check(origin, route, markup.encode(), self.commit, manifest["files"], manifest["windows"])

    def test_later_preview_does_not_inherit_a_signed_claim(self):
        self.tag = "v0.1.0-preview.13"
        self.publish_fixture(self.digest)
        prepare_site.build(self.commit)
        page = Path("_site/guides/windows/index.html").read_text(encoding="utf-8")
        self.assertIn("Sky Preview 13", page)
        self.assertIn("signing status", page)
        self.assertNotIn("Sky Preview 13 is signed", page)

    def check_monthly(self, active):
        self.enterContext(patch.object(release, "PARENT_MONTHLY_SHA256", sha256(b"family build").hexdigest()))
        self.tag = release.SIGNED_TAG
        self.publish_fixture(self.digest)
        with ZipFile(io.BytesIO(self.archive)) as archive:
            self.add_direct(archive.read(release.INSTALLER))
        with patch.object(release, "SIGNED_ZIP_SHA256", self.digest), \
                patch.object(release, "SIGNED_EXE_SHA256", self.direct_hash), \
                patch.object(render_release, "PRO_MONTHLY_OPEN", active):
            prepare_site.build(self.commit)

        pages = json.loads(Path("_site/sky-release.json").read_bytes())["html"]
        url = "https://shop.c4industries26.com/b/2kTuZ"
        combined = "\n".join(pages.values())
        self.assertNotIn("ZkY5D", combined)
        self.assertNotIn("19.99", combined)
        self.assertEqual(combined.count(url), 1 if active else 0)
        self.assertEqual(combined.count(render_release.OPEN_NOTICE), 3 if active else 0)
        self.assertEqual(combined.count(render_release.CLOSED_NOTICE), 0 if active else 3)
        self.assertNotIn("in development", combined.lower())
        self.assertNotIn("when enrollment opens", combined.lower())
        self.assertNotIn("being built", combined.lower())
        for domain in (check_live.IO, check_live.COM):
            home = pages["index.html"].replace(check_live.IO, domain)
            graph = json.loads(re.search(r'<script type="application/ld\+json">(.*?)</script>',
                                         home, re.S)[1])["@graph"]
            sky = next(item for item in graph if item.get("name") == "Icarus Sky"
                       and item["@type"] == "SoftwareApplication")
            self.assertEqual(sky["offers"]["price"], "0")
            self.assertTrue(sky["isAccessibleForFree"])
            self.assertTrue(sky["downloadUrl"].endswith("/" + release.DIRECT))
            plan = next(item for item in graph if item.get("@id") == domain + "#pro")
            self.assertEqual(plan["name"], "Icarus Pro Monthly")
            self.assertNotIn("offers", plan)
            card = home.split('<article id="pro">', 1)[1].split("</article>", 1)[0]
            for term in ("90 days free", "about three months", "requires payment details",
                         "renews automatically", "$4.99 USD per month until canceled",
                         "Cancel anytime", "Settings → Subscriptions", "before the trial ends",
                         "without a subscription", "Icarus-Pro-Preview-12-Signed.zip"):
                self.assertIn(term, card)
            self.assertLess(card.index("Settings → Subscriptions"), card.index('id="pro-action"'))
            for required in ("Pro code saved on this Windows account", "email address used for a previous trial",
                             "contact C4 before signing up", "Monthly codes can’t replace a lifetime key",
                             "second trial code to the same email address"):
                self.assertLess(card.index(required), card.index('id="pro-action"'))
            self.assertEqual('aria-describedby="pro-eligibility pro-cancel"' in card, active)
            self.assertEqual("New enrollments aren’t open yet." in card, not active)
            self.assertEqual("Enrollment is open." in card, active)
            self.assertIn(f'id="pro-action" href="{url if active else "#checkups"}"', card)
        guide = pages["guides/windows/index.html"]
        self.assertIn("lifetime copy", guide)
        self.assertIn("original Payhip receipt", pages["index.html"])
        self.assertIn("Settings → Subscriptions", pages["about/index.html"])
        self.assertIn("30 days of purchase", pages["about/index.html"])

    def test_monthly_closed_keeps_checkout_out_of_pages(self):
        self.check_monthly(False)

    def test_monthly_open_exposes_one_explicit_checkout_link(self):
        self.check_monthly(True)

    def test_monthly_invalid_switch_or_altered_template_cannot_enable_checkout(self):
        home = Path("docs/index.html").read_text(encoding="utf-8")
        with patch.object(render_release, "PRO_MONTHLY_OPEN", "False"):
            with self.assertRaisesRegex(ValueError, "boolean"):
                render_release._monthly_plan(home)
        with patch.object(render_release, "PRO_MONTHLY_OPEN", True):
            with self.assertRaisesRegex(ValueError, "status and action"):
                render_release._monthly_plan(home.replace('id="pro-status"', 'id="other"'))

    def test_enrollment_needs_a_distinct_reviewed_family_zip(self):
        for digest in (None, "", "a" * 63, "0" * 64, release.SIGNED_ZIP_SHA256,
                       release.SIGNED_EXE_SHA256, *release.REFRESH_PINS.values(), release.LIFETIME_SHA256):
            with self.subTest(digest=digest), patch.object(release, "PARENT_MONTHLY_SHA256", digest):
                with self.assertRaisesRegex(ValueError, "checksum"):
                    release.check_monthly_pin(True)
        with patch.object(release, "PARENT_MONTHLY_SHA256", release.REFRESH_PINS["monthly"]):
            release.check_monthly_pin(False)


if __name__ == "__main__":
    unittest.main()
