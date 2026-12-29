"""Exercise paused publishing with no network and no release files."""
from contextlib import chdir
import json
from pathlib import Path
import re
import sys
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import check_live
import prepare_site
import render_release
import sky_hold
import verified_release


class Hold(unittest.TestCase):
    def setUp(self):
        self.block = self.enterContext(patch.object(verified_release, "_get", side_effect=AssertionError("release fetch during hold")))
        self.enterContext(patch.object(check_live, "fetch", side_effect=AssertionError("live probe during offline test")))

    def test_blocked_before_metadata_or_asset_fetch(self):
        with patch.object(Path, "read_text", return_value="paused\n"):
            for tag in ["", verified_release.SIGNED_TAG, verified_release.REFRESH_TAG, "v0.1.0-preview.13"]:
                with self.assertRaisesRegex(ValueError, "paused"):
                    verified_release.latest(tag)
        self.block.assert_not_called()

    def test_no_legacy_or_implicit_approval(self):
        for value in ("", "open", "Paused", "false", verified_release.FLOOR, verified_release.SIGNED_TAG, verified_release.REFRESH_TAG):
            with patch.object(Path, "read_text", return_value=value), self.assertRaises(ValueError):
                verified_release.approved_release()
        with patch.object(Path, "read_text", return_value="v0.1.0-preview.13"):
            self.assertEqual(verified_release.approved_release(), "v0.1.0-preview.13")
        with patch.object(verified_release, "approved_release", return_value="v0.1.0-preview.13"):
            for wrong in (verified_release.SIGNED_TAG, verified_release.REFRESH_TAG, "v0.1.0-preview.14"):
                data = json.dumps([dict(tag_name=wrong, draft=False)]).encode()
                with patch.object(verified_release, "_get", return_value=data) as metadata:
                    with self.assertRaisesRegex(ValueError, "approved replacement"):
                        verified_release.latest()
                    metadata.assert_called_once_with(verified_release.API, 8 * 1024 * 1024)

    def test_open_build_rejects_the_old_monthly_package(self):
        root = ROOT / "docs"
        with patch.object(render_release, "PRO_MONTHLY_OPEN", True), \
                patch.object(verified_release, "PARENT_MONTHLY_SHA256", verified_release.REFRESH_PINS["monthly"]), \
                patch.object(prepare_site, "approved_release", return_value=None), \
                patch.object(prepare_site, "read_source", return_value=prepare_site.read_source(root)), \
                TemporaryDirectory() as folder, chdir(folder):
            with self.assertRaisesRegex(ValueError, "Family home ZIP checksum"):
                prepare_site.build("a" * 40)
            self.assertFalse(Path("_site").exists())
        self.block.assert_not_called()

    def test_closed_on_legacy_monthly_zip(self):
        self.check_all_routes(False, verified_release.REFRESH_PINS["monthly"])

    def test_open_on_family_zip(self):
        self.check_all_routes(True, "a1" * 32)

    def test_pause_membership_without_withdrawing_family_setup(self):
        self.check_all_routes(False, "a1" * 32)

    def check_all_routes(self, active, monthly_pin):
        self.enterContext(patch.object(render_release, "PRO_MONTHLY_OPEN", active))
        self.enterContext(patch.object(verified_release, "PARENT_MONTHLY_SHA256", monthly_pin))
        legacy = monthly_pin == verified_release.REFRESH_PINS["monthly"]
        commit = "a" * 40
        # Only text is used. Asset names stand in for art and fonts. Never deploy this test fixture.
        root = ROOT / "docs"
        fixture = {p.relative_to(root).as_posix(): p.read_text(encoding="utf-8").encode()
                   if p.suffix in (".html", ".js", ".css", ".txt", ".xml", ".svg") else b"asset test placeholder"
                   for p in root.rglob("*") if p.is_file() and p.name != ".nojekyll"}
        names = ROOT / "asset-names-only.txt"
        if names.is_file():
            for name in names.read_text(encoding="utf-8").splitlines():
                if not re.fullmatch("[a-zA-Z0-9_./-]+", name) or name.startswith("/") or ".." in name:
                    self.fail("Unsafe test asset path")
                fixture[name] = b"asset test placeholder"
        with TemporaryDirectory() as folder, chdir(folder), \
                patch.object(prepare_site, "approved_release", return_value=None), \
                patch.object(check_live, "approved_release", return_value=None), \
                patch.object(prepare_site, "read_source", return_value=fixture):
            prepare_site.build(commit)
            raw = Path("_site/sky-release.json").read_text(encoding="utf-8")
            files, windows = check_live.manifest(raw.encode(), commit)
            pages = json.loads(raw)["html"]
            self.assertEqual(windows, {"status": "paused"})
            self.assertEqual(len(pages), len(check_live.PAGES))
            for route in check_live.PAGES:
                html = pages[route+"index.html"]
                self.assertNotIn("ZkY5D", html)
                self.assertEqual(html.count("2kTuZ"), int(active and route == ""))
                if route + "index.html" in render_release.PLAN_PAGES:
                    self.assertIn(render_release.OPEN_NOTICE if active else render_release.CLOSED_NOTICE, html)
                    self.assertEqual("in development" in html, legacy)
                for script in re.findall(r'<script type="application/ld\+json">(.*?)</script>', html, re.S):
                    self.assertNotIn("downloadUrl", json.dumps(json.loads(script)))
                    self.assertNotIn("2kTuZ", script)
                for host in check_live.ROOTS:
                    content = html if host == check_live.IO else html.replace(check_live.IO, check_live.COM)
                    check_live.check(host, route, content.encode(), commit, files, windows)
                for wrong in ('<a href="/releases/download/old/test.zip">Old</a>', 'data-sky-download', 'downloadUrl'):
                    with self.assertRaises(ValueError):
                        check_live.check(check_live.IO, route, (html+wrong).encode(), commit, files, windows)
            home, guide = pages[sky_hold.HOME], pages[sky_hold.GUIDE]
            self.assertNotIn("SoftwareApplication", home)
            self.assertIn("original Payhip receipt", home)
            self.assertEqual("New enrollments aren’t open yet" in home, not active)
            self.assertEqual("Enrollment is open." in home, active)
            self.assertIn('href="guides/windows/#pro-setup"', home)
            self.assertIn('id="pro-sha256"', guide)
            self.assertIn(f'id="monthly-sha256">{monthly_pin}</code>', guide)
            self.assertIn('id="pro-monthly-setup"', guide)
            family = home.split('<section id="checkups"', 1)[1].split('</section>', 1)[0]
            self.assertEqual(family.count('name="family-task"'), 5)
            for required in ('id="family-controls"', 'Apple Screen Time', 'Google Family Link',
                             'Microsoft screen time', 'Xfinity Family Settings',
                             'href="guides/windows/#pro-monthly-setup"'):
                self.assertIn(required, family)
            self.assertNotIn("fictional tablet", home.lower())
            self.assertEqual("In development" in family, legacy)
            target = render_release.PRO_MONTHLY_URL if active else "#checkups"
            self.assertIn(f'id="pro-action" href="{target}"', home)
            self.assertIn('$4.99 USD per month until canceled', home)
            self.assertIn('Settings → Subscriptions', home)
            self.assertLess(home.index('id="pro-eligibility"'), home.index('id="pro-action"'))
            if active:
                self.assertIn('aria-describedby="pro-eligibility pro-cancel"', home)
            monthly = guide.split('<section id="pro-monthly-setup"', 1)[1].split('</section>', 1)[0]
            for step in ('Extract All', 'Open Icarus Pro when I finish', 'Paste key → Activate',
                         'Set home Wi-Fi', 'Review devices', 'Edit device label', 'Save home Wi-Fi',
                         'Record recheck', 'Start follow-up', 'Replace license', 'Help report',
                         '2026.12.29.1', '2026.12.29.2', 'Help me choose', 'Family home → Home routine',
                         'Family extras', 'Checkup history', 'Prepare a call', 'Repeat this task',
                         'Family agreement', 'Save printable card', 'Ctrl+P', 'one, two or four weeks',
                         'Device reminders', 'Save reminder', 'Remove reminder', 'Open official site',
                         'within 90 days', 'guidance more than 30 days old', 'Copy preview',
                         'Windows may save or sync your clipboard', 'You don’t need to reinstall.',
                         'only in this Windows profile', 'each calendar month',
                         'Install signed Pro updates when I close the app',
                         'Automatic updates are on by default', 'T2</strong> or <strong>M2',
                         'Close Pro normally', 'More tools +', 'Fewer tools −',
                         'Trial active', 'Activated</strong> with an end date',
                         'A failed activation doesn’t cancel Payhip billing'):
                self.assertIn(step, monthly)
            self.assertNotIn("demo", monthly.lower())
            for route, invalid in (
                    ("", home.replace("requires payment details", "is free forever")),
                    ("", home.replace("renews your access automatically", "requires a replacement code")),
                    ("guides/windows/", guide.replace("latest backup code", "monthly code")),
                    ("guides/windows/", guide.replace("Install signed Pro updates when I close the app", "")),
                    ("guides/windows/", guide.replace("C4’s signature", "the filename")),
                    ("guides/windows/", guide.replace("2026.12.29.2", "2026.12.29.1")),
                    ("", home.replace("older than 2026.12.29.1", "older than 2026.12.29.2")),
                    ("", home.replace("Checkup history", "History")),
                    ("guides/windows/", guide.replace("guidance more than 30 days old", "old details")),
                    ("guides/windows/", guide.replace("Copy preview", "Send now")),
                    ("families/", pages["families/index.html"].replace("Family agreement", "Agreement")),
                    ("about/", pages["about/index.html"].replace("Device reminders", "Reminder")),
                    ("about/", pages["about/index.html"].replace("Windows may save or sync your clipboard", "")),
                    ("", home.replace("Home routine", "old checklist")),
                    ("about/", pages["about/index.html"].replace('id="update-privacy"', 'id="other"')),
                    ("families/", pages["families/index.html"].replace("Help me choose", "Help")),
                    ("", home.replace("$4.99 USD/month", "$19.99 USD/month")),
                    ("", home.replace("Settings → Subscriptions", "account", 1)),
                    ("", home.replace("email address used for a previous trial", "email")),
                    ("", home.replace("Monthly codes can’t replace a lifetime key", "")),
                    ("", home.replace("contact C4 before signing up", "contact C4 later")),
                    ("guides/windows/", guide.replace("Activated</strong> with an end date", "Activated</strong>")),
                    ("guides/windows/", guide.replace("Pro code saved on this Windows account", "code")),
                    ("families/", pages["families/index.html"].replace("second trial code", "code")),
                    ("about/", pages["about/index.html"].replace('id="pro-eligibility"', 'id="other"')),
                    ("", home + render_release.PRO_MONTHLY_URL),
                    ("", home.replace(target + '"', 'https://example.org/"')),
                    ("", home.replace("id=\"pro-cancel\"", "id=\"hidden\"")),
                    ("guides/windows/", guide.replace(monthly_pin, "b2" * 32)),
                    ("guides/windows/", guide.replace(verified_release.LIFETIME_SHA256, monthly_pin)),
                    ("families/", pages["families/index.html"].replace("data-pro-enrollment", "missing")),
                    ("about/", pages["about/index.html"].replace("$4.99", "$19.99")),
                    ("demo/", pages["demo/index.html"] + render_release.PRO_MONTHLY_URL)):
                with self.subTest(route=route), self.assertRaises(ValueError):
                    check_live.check(check_live.IO, route, invalid.encode(), commit, files, windows)
            if active:
                with self.assertRaises(ValueError):
                    check_live.check(check_live.IO, "", (home + "When enrollment opens").encode(), commit, files, windows)
            self.assertNotIn("earlier signed release", guide)
            with self.assertRaises(ValueError):
                check_live.manifest(raw.replace('"paused"', '"available"').encode(), commit)
        self.block.assert_not_called()


if __name__ == "__main__":
    unittest.main()
