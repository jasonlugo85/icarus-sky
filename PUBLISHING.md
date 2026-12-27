# Publishing Icarus Sky

## Temporary Windows security hold

The committed `scripts/windows-release.txt` contains `paused`. The shared build emits
the demo and Pro support pages without fetching a Windows release. The verification
job reports the hold. The separate published-archive security scan is unchanged.
Test the hold offline with
`python -I -B scripts/test_hold.py -v` and `node scripts/test_checker.cjs`.

If a release needs investigation, handle the GitHub release, Payhip download and
other distribution channels separately. This policy only controls the website
build and release workflows on the updated branch. Never publish the raw docs
templates, which still contain historical release placeholders.

To reopen after a security review, verify a replacement release newer than
`v0.1.0-preview.12.signed.2`, check signing and reviewed hashes, update the
publisher notice and README, then replace `paused` with that exact supported tag
in the reviewed commit. Review the security scan results for that specific build
before distribution. A missing, invalid or older tag blocks the
build. The verifier refuses a different latest version even if the requested
release disappears. Approve future releases by updating the file. To pause again
restore `paused` and the README notice. Never roll back to a known blocked file.

Edit the shared site in `docs/` and publish the signed change to `main`.
Keep internal links relative to the page. Use the GitHub Pages project URL in
canonical links, social metadata and both sitemaps. Include new pages in both
sitemaps. GitHub Actions checks links and builds a single release for
[GitHub Pages](https://jasonlugo85.github.io/icarus-sky/) and
[C4 Industries](https://c4industries26.com/).

The existing C4 Sites Worker reads the public Pages manifest and verifies file
hashes. It serves the shared design with the C4 domain in page metadata and
sitemaps. The domain verification file stays on C4. There is no publishing key
for C4 in this repository. Use the hosted Sites editor only for changes to
the reader itself. Caches can take a little time to refresh. A Pages outage can
also affect C4.

## Pro Monthly enrollment

The free Sky download hold, existing lifetime licenses and new monthly
enrollment are independent. Keep the raw HTML templates closed. The shared
build updates the home, Windows, About and family pages together. Only the
homepage plan card links to checkout. The other pages direct users there
to read the terms. Members can sign in and check their ZIP in either state.

1. Leave `scripts/windows-release.txt` set to `paused` during the Sky hold.
   Keep `PRO_MONTHLY_OPEN = False` while preparing membership. Verify the
   Family home build, signatures, installation and activation on Windows.
   Check that the member area delivers the same signed
   `Icarus-Pro-Preview-12-Trial-Signed.zip` and the setup instructions agree.
2. Set `PARENT_MONTHLY_SHA256` in `scripts/verified_release.py` to the reviewed
   lowercase SHA-256 string for that member ZIP. Preserve the historical
   `REFRESH_PINS` and `LIFETIME_SHA256`. An open build rejects the previous
   monthly ZIP. The customer checker uses this same pin for its match.
3. Verify the Payhip plan, member login, private trial and renewal emails,
   monthly activation, cancellation and order support before opening enrollment.
   Confirm the trial starts at signup with payment details and renews automatically
   at $4.99 USD each month after 90 days. A discounted test order alone cannot
   demonstrate successful paid renewal or license delivery. Check the returning
   customer notice on Payhip as well as both websites before accepting orders.
   A second trial with the same email requires support. A new trial cannot
   replace saved access and monthly codes cannot replace a lifetime license.
   Confirm activation opens Family home and License shows an end date.
4. Set `PRO_MONTHLY_OPEN = True` in `scripts/render_release.py` when ready.
   Run all three offline suites and build in a clean checkout. These tests use
   synthetic files and do not contact Payhip or test real customer billing.

```sh
python -I -B scripts/test_verified_release.py -v
python -I -B scripts/test_hold.py -v
node scripts/test_checker.cjs
python -I -B scripts/prepare_site.py "$(git rev-parse HEAD)"
```

Publish only through the shared Pages workflow. Check the terms at `#pro`,
the monthly and lifetime ZIP results at `guides/windows/#verify`, and the
absence of any Sky download while paused. Check both domains and www.
To pause new memberships, close enrollment on Payhip and republish with
`PRO_MONTHLY_OPEN = False`. Retain the current monthly pin for existing
members. This switch only controls the websites. It does not affect existing
subscriptions, app activation or Payhip product settings.

## Free Windows downloads

Run `python -I -B scripts/test_verified_release.py -v` and
`node scripts/test_checker.cjs` locally. The checker tests use synthetic data.
Preview 12 accepts exactly two signed tags. The original
`v0.1.0-preview.12.signed` follows unsigned Preview 12. The update
`v0.1.0-preview.12.signed.2` follows the first signed build and precedes
Preview 13. Preserve the original tag, files and digests. Before publishing
the update, confirm all three reviewed SHA-256 values in `REFRESH_PINS`
in `scripts/verified_release.py`. They cover the Sky ZIP, its standalone
installer and the separate Pro Monthly member ZIP. The publisher and
timestamps of both installers and both embedded uninstallers are verified
on the Windows build PC before these digests are recorded.

For each Pro edition, only publish the ZIP fingerprint and member instructions.
Never upload a Pro archive or an activation code to GitHub. When the Sky
download hold ends, review the replacement release and confirm the guide
still distinguishes the free and paid editions.
Include `Windows-Easy-Setup.txt` for Preview 12. It supersedes the original
command-line guide on the website. Review both the printed version names and the Payhip checksum when
either edition changes. Never include a paid package in the public site.

1. Prepare a draft GitHub release using `vX.Y.Z-preview.N` or `vX.Y.Z`.
   Use a tag that includes the release workflow. Choose an increasing version.
2. Attach `Icarus-Sky-Windows-Setup.zip` containing `Install Icarus Sky.exe`
   at the archive root. Add `Icarus-Sky-Windows-Setup.sha256` with the 64-digit
   ZIP SHA-256, two spaces and the exact ZIP filename on a single line.
3. To enable direct downloads, attach a byte-for-byte copy of that installer
   named `Icarus-Sky-Setup.exe` and `Icarus-Sky-Setup.exe.sha256` with its own
   lowercase SHA-256, two spaces and the exact standalone filename. Keep the ZIP
   and ZIP checksum attached. The site uses the ZIP if both extra files are absent.
   Missing, incomplete or mismatched pairs stop publication. Never attach Pro files.
4. Publish the verified draft. **Verify public Sky release** checks the highest
   supported public version, including previews. Its successful completion
   triggers **Deploy Icarus Sky to GitHub Pages** on the protected main branch.
   The build verifies the download again and updates the free download links,
   version, size, checksum and release notes. Payhip remains independent.
   For a previously published release, run the verification workflow again after
   both uploads finish. Confirm the download button and browser check for each
   edition before updating the release text. Keep signing notices current.

The verifier checks integrity and packaging. It does not sign or run installers.
Keep the Preview 11 source placeholders and its reviewed checksum in sync with
`scripts/render_release.py` when redesigning the download sections. The current
limits are a 128 MiB ZIP and 256 MiB unpacked. Recheck the limits before a large
release. Changes to application source, local drafts or private builds do not
publish Windows software.

## Check or recover a deployment

Open [Actions](https://github.com/jasonlugo85/icarus-sky/actions). A failed build
leaves the last deployment in place. Correct a rejected release or broken page
and run **Verify public Sky release** on `main` to retry. Use that same trigger
if assets were added late or a release was published by a workflow using
`GITHUB_TOKEN`, which can suppress the release event.

The release request tests run offline with `python3 -I -B scripts/test_verified_release.py`
on Python 3.11 or newer. GitHub Actions runs them before packaging, without a token.
If GitHub returns HTTP 403, check which request failed. The release metadata step
uses the job’s read-only token. The installer and checksum must be publicly
downloadable. Avoid rerunning deployments from old commits, which use old workflow
code and can replace the current site.

The live check compares `sky-release.json`, nine pages, the public download,
two sitemaps and sample asset hashes across both domains and www. A failed
live check happens after deployment. Check its log and retry after propagation.
For a bad website change, revert the affected change on main with a signed
commit. For a bad installer, withdraw it from public releases and rerun verification
after a reviewed replacement is available. C4 can temporarily return to its
saved static version 7 via Sites if the reader fails. Restore the reader to
resume shared publishing.
