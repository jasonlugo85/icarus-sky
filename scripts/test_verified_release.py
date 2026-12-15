"""Offline regression tests for the Pages release requests."""
from contextlib import redirect_stdout
import io
from pathlib import Path
import sys
import unittest
from unittest.mock import call, patch
from urllib.error import HTTPError

sys.path.insert(0, str(Path(__file__).resolve().parent))
import verified_release as release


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


if __name__ == "__main__":
    unittest.main()
