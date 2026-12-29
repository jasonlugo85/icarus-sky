"""Render the verified free Windows release into the shared static site."""

import re

import verified_release as release_checks
from verified_release import DIRECT, DIRECT_SUM, REFRESH_TAG, SIGNED_REVISIONS, check_signed_pair


BASE_TAG = "v0.1.0-preview.11"
BASE_SHA256 = "046067854e2a73751665b72fbc47f930c22e19e284b3babc042366bda33fb130"
RELEASES = "https://github.com/jasonlugo85/icarus-sky/releases/"
DOWNLOAD = RELEASES + "download/"
SETUP = "Icarus-Sky-Windows-Setup"
HOME = "index.html"
WINDOWS = "guides/windows/index.html"

# Both domains use this build-time switch. Keep the source page safe on its own.
PRO_MONTHLY_OPEN = True
PRO_MONTHLY_URL = "https://shop.c4industries26.com/b/2kTuZ"
PLAN_PAGES = (WINDOWS, "families/index.html", "about/index.html")
CLOSED_NOTICE = '<strong data-pro-enrollment>New enrollment is closed.</strong>'
OPEN_NOTICE = '<strong data-pro-enrollment>Enrollment is open.</strong>'


def _monthly_plan(home):
    status = '<strong id="pro-status">New enrollments aren’t open yet.</strong>'
    trial = '<a class="btn green" id="pro-action" href="#checkups">See how Pro helps parents</a>'
    if home.count(status) != 1 or home.count(trial) != 1 or PRO_MONTHLY_URL in home:
        raise ValueError("Review the Pro Monthly status and action before publishing")
    if PRO_MONTHLY_OPEN is False:
        if release_checks.PARENT_MONTHLY_SHA256 == release_checks.REFRESH_PINS["monthly"]:
            home = home.replace("Inside Pro Monthly · Family home", "Inside Pro Monthly · In development")
        return home
    if PRO_MONTHLY_OPEN is not True:
        raise ValueError("PRO_MONTHLY_OPEN must be a boolean")
    release_checks.check_monthly_pin(True)
    return home.replace(status, '<strong id="pro-status">Enrollment is open.</strong>').replace(
        trial, f'<a class="btn green" id="pro-action" href="{PRO_MONTHLY_URL}" '
               'aria-describedby="pro-eligibility pro-cancel">Review the 90-day trial on Payhip</a>')


def check_membership(page, text):
    """Apply the same enrollment and edition checks before and after deployment."""
    active = PRO_MONTHLY_OPEN
    if type(active) is not bool:
        raise ValueError("PRO_MONTHLY_OPEN must be a boolean")
    if text.count("2kTuZ") != int(active and page == HOME) or "ZkY5D" in text:
        raise ValueError(f"{page}: unexpected checkout link")
    if page not in (HOME, *PLAN_PAGES):
        return
    required = ["Settings → Subscriptions", "$4.99 USD per month", "renews automatically",
                "requires payment details", "before the trial ends"]
    # All four plan pages must describe the same benefits, even when Sky is paused.
    required.extend(["Family extras", "Checkup history", "Prepare a call",
                     "Family agreement", "Device reminders"])
    if page in (HOME, WINDOWS):
        required.extend(["Only versions older than 2026.12.29.1 need a one-time upgrade from Payhip.",
                         "<strong>2026.12.29.2</strong>"])
    warning = text.partition('<p id="pro-eligibility">')[2].partition("</p>")[0]
    if (text.count('id="pro-eligibility"') != 1 or any(item not in warning for item in (
            "lifetime license", "Pro code saved on this Windows account",
            "email address used for a previous trial", "second trial code to the same email address",
            'href="https://shop.c4industries26.com/contact">contact C4 before signing up</a>'))):
        raise ValueError(f"{page}: missing returning customer warning or support link")
    if page in (HOME, WINDOWS) and any(item not in warning for item in (
            "A new trial can’t replace saved access", "Monthly codes can’t replace a lifetime key")):
        raise ValueError(f"{page}: missing license restrictions")
    if page == HOME:
        target = PRO_MONTHLY_URL if active else "#checkups"
        label = "Enrollment is open." if active else "New enrollments aren’t open yet."
        required.extend([f'<strong id="pro-status">{label}</strong>',
                         f'id="pro-action" href="{target}"', "90 days free",
                         "Help me choose", "Home routine", 'href="guides/windows/#pro-updates"',
                         'href="guides/windows/#family-extras"',
                         "Icarus-Pro-Preview-12-Signed.zip"])
        if active:
            required.append('aria-describedby="pro-eligibility pro-cancel"')
        card = text.partition('<article id="pro">')[2].partition('</article>')[0]
        terms, action, _ = card.partition('id="pro-action"')
        if (not action or any(value not in terms for value in (
                "90 days free", "$4.99 USD/month", "requires payment details",
                "renews automatically", "$4.99 USD per month until canceled",
                "Cancel anytime", "Settings → Subscriptions", "before the trial ends",
                "renews your access automatically after each successful monthly payment", 'id="pro-eligibility"'))):
            raise ValueError("Missing or inconsistent terms before Pro checkout")
        if (text.count('id="pro-action"') != 1 or text.count('id="pro-status"') != 1
                or not 0 < text.find('id="pro-cancel"') < text.find('id="pro-action"')):
            raise ValueError("Review the Pro terms and action")
    else:
        required.append(OPEN_NOTICE if active else CLOSED_NOTICE)
        if text.count("data-pro-enrollment") != 1:
            raise ValueError(f"{page}: ambiguous enrollment notice")
        link = 'href="../../#pro"' if page == WINDOWS else 'href="../#pro"'
        if not 0 < text.find('id="pro-eligibility"') < text.find(link):
            raise ValueError(f"{page}: show eligibility before the plan link")
    if page == "about/index.html":
        required.extend(['id="update-privacy"', "separate ID derived from your activation code",
                         "Cloudflare sees your IP address", 'href="../guides/windows/#pro-updates"',
                         'id="family-privacy"', "Windows may save or sync your clipboard"])
    if page == "families/index.html":
        required.extend(["Help me choose", "Home routine", 'href="../guides/windows/#pro-updates"',
                         'href="../guides/windows/#family-extras"'])
    if page == WINDOWS:
        release_checks.check_monthly_pin(active)
        for kind, digest in (("monthly", release_checks.PARENT_MONTHLY_SHA256),
                             ("pro", release_checks.LIFETIME_SHA256)):
            if (text.count(f'id="{kind}-sha256"') != 1
                    or f'id="{kind}-sha256">{digest}</code>' not in text):
                raise ValueError(f"{page}: missing or stale {kind} checksum")
        required.extend(['id="pro-setup"', 'id="pro-monthly-setup"', "Paste key → Activate",
                         "How does automatic renewal work?", "latest backup code",
                         'id="pro-updates"', "Install signed Pro updates when I close the app",
                         "once a day", "C4’s signature", 'href="../../about/#update-privacy"',
                         "Family home → Home routine", "Help me choose", "More tools +",
                         'id="family-extras"', 'href="../../about/#family-privacy"',
                         "Repeat this task", "Copy preview", "Save printable card", "Remove reminder",
                         "guidance more than 30 days old", "Updates may continue after the listed date",
                         "You don’t need to reinstall. That version introduced automatic updates.",
                         'href="https://payhip.com/C4Industries/users/login"',
                         "Icarus-Pro-Preview-12-Trial-Signed.zip", "Icarus-Pro-Preview-12-Signed.zip"])
        confirmation = text.partition('<li id="pro-access">')[2].partition("</li>")[0]
        if any(item not in confirmation for item in (
                "Family home", "License", "Trial active", "Activated</strong> with an end date",
                "one-time license or no end date", "contact C4")):
            raise ValueError("Missing instructions to confirm Pro Monthly access")
    if any(term not in text for term in required):
        raise ValueError(f"{page}: missing Pro Monthly terms, setup or status")
    if active and re.search(r"new enrollment(s)? (is closed|aren’t open)|in development|"
                            r"being built|when enrollment opens|coming in family home|"
                            r"we’re building|planned subscription", text, re.I):
        raise ValueError(f"{page}: stale Pro Monthly launch language")
    if not active and "Enrollment is open." in text:
        raise ValueError(f"{page}: enrollment must be closed")


def finish_membership(files):
    """Update support pages once, independently of the free Windows release."""
    for page in PLAN_PAGES:
        text = files[page].decode("utf-8")
        if text.count(CLOSED_NOTICE) != 1:
            raise ValueError(f"{page}: expected one closed Pro Monthly placeholder")
        if PRO_MONTHLY_OPEN:
            text = text.replace(CLOSED_NOTICE, OPEN_NOTICE)
        elif release_checks.PARENT_MONTHLY_SHA256 == release_checks.REFRESH_PINS["monthly"]:
            text = text.replace(CLOSED_NOTICE, CLOSED_NOTICE + " Family home is in development.")
        files[page] = text.encode("utf-8")
    for page, data in files.items():
        if page.endswith(".html"):
            check_membership(page, data.decode("utf-8"))


def _checker_details(tag):
    notes = []
    if tag == REFRESH_TAG:
        notes.append(
            '<h3 id="previous-release">Icarus Sky Preview 12 (earlier signed release)</h3>'
            '<p>These checksums identify the original signed installer and ZIP. The download above is newer.</p>'
            f'<p>Installer</p><pre><code id="previous-exe-sha256">{release_checks.SIGNED_EXE_SHA256}</code></pre>'
            f'<p>ZIP</p><pre><code id="previous-zip-sha256">{release_checks.SIGNED_ZIP_SHA256}</code></pre>')
    release_checks.check_monthly_pin(PRO_MONTHLY_OPEN)
    notes.append(
        '<h3 id="monthly-release">Icarus Pro Monthly Preview 12</h3>'
        '<p><code>Icarus-Pro-Preview-12-Trial-Signed.zip</code> is the member download. A match identifies the file only. It does not start a trial or confirm a subscription.</p>'
        f'<pre><code id="monthly-sha256">{release_checks.PARENT_MONTHLY_SHA256}</code></pre>')
    return "\n".join(notes)


def _extras(tag, version, preview, assets):
    # Never interpolate arbitrary GitHub asset names or release descriptions into HTML.
    guides = [f"Windows-{version}-Guide.txt", "Windows-Guide.txt", "Windows-Setup-Guide.txt"]
    if preview is not None:
        guides.insert(0, f"Windows-Preview-{preview}-Guide.txt")
    # Legacy text guides for Preview 11/12 ask customers to run commands.
    if preview in (11, 12) and version == "0.1.0":
        guides = ["Windows-Easy-Setup.txt"]
    guide = next((name for name in guides if name in assets), None)
    options = [(guide, "Printable setup steps"), ("WebView2-LICENSE.txt", "WebView2 license"),
               ("WebView2-NOTICE.txt", "Third-party notices")]
    return " · ".join(f'<a href="{DOWNLOAD}{tag}/{name}">{label}</a>'
                      for name, label in options if name and name in assets)


def render(files, release):
    """Update the dict in memory after verified_release.latest() has checked the ZIP."""
    tag, digest, size = release["tag"], release["sha256"], release["size"]
    version, preview = release["version"], release["preview"]
    signed = tag in SIGNED_REVISIONS
    expected_tag = "v" + version + (f"-preview.{preview}" if preview is not None else "")
    if (not re.fullmatch(r"[0-9]+\.[0-9]+\.[0-9]+", version)
            or (preview is not None and (type(preview) is not int or preview < 0))
            or (tag.partition(".signed")[0] if signed else tag) != expected_tag
            or not re.fullmatch(r"[0-9a-f]{64}", digest)
            or type(size) is not int or size <= 0):
        raise ValueError("Invalid verified Windows release metadata")
    if tag == BASE_TAG:
        if digest != BASE_SHA256 or BASE_SHA256.encode() not in files[WINDOWS]:
            raise ValueError("Preview 11 checksum differs from the reviewed release")

    direct = release.get("direct_sha256")
    check_signed_pair(tag, digest, direct)
    if direct is not None and (not re.fullmatch(r"[0-9a-f]{64}", direct)
                               or not 0 < release["direct_size"] <= 128 * 1024 * 1024
                               or not {DIRECT, DIRECT_SUM} <= set(release["assets"])):
        raise ValueError("Invalid standalone installer metadata")

    label = version if preview is None else f"Preview {preview}"
    software_version = version if preview is None else f"{version} {label}"
    notes = RELEASES + "tag/" + tag
    downloads = DOWNLOAD + tag + "/"
    extras = _extras(tag, version, preview, release["assets"])
    notes_link = f'<a href="{notes}">release notes</a>'
    if signed:
        home_notice = ("<strong>C4 Industries 26 LLC</strong> signed the Preview 12 installers for Sky and lifetime Pro. "
                       "If Windows shows a publisher, check that the name matches.")
        sky_notice = ("Icarus Sky Preview 12 is signed by <strong>C4 Industries 26 LLC</strong>. "
                      "To check the publisher, right-click the installer and select "
                      "<strong>Properties → Digital Signatures</strong>.")
    elif tag in {BASE_TAG, "v0.1.0-preview.12"}:
        sky_notice = f"Icarus Sky {label} is unsigned. Windows may show “Unknown publisher.”"
        home_notice = sky_notice + " Icarus Pro Preview 12 is signed by C4 Industries 26 LLC."
    else:
        sky_notice = f"Check the {notes_link} for the Sky installer’s signing status."
        home_notice = sky_notice + " Icarus Pro Preview 12 is signed by C4 Industries 26 LLC."
    changes = {}
    for path in (HOME, WINDOWS, "coverage/index.html", "demo/index.html"):
        text = files[path].decode("utf-8")
        if path in (HOME, WINDOWS):
            # Replace the entire group so missing optional assets leave no broken links.
            old = re.escape(DOWNLOAD + BASE_TAG + "/")
            group = (rf'<a href="{old}Windows-Preview-11-Guide\.txt">[^<]+</a>\s*·\s*'
                     rf'<a href="{old}WebView2-LICENSE\.txt">[^<]+</a>\s*·\s*'
                     rf'<a href="{old}WebView2-NOTICE\.txt">[^<]+</a>')
            if path == HOME:
                text = _monthly_plan(text)
                pattern = r"<br>\s*" + group
                new = "<br>" + extras if extras else ""
                text = text.replace("Both installers are unsigned. Windows may show “Unknown publisher.”",
                                    home_notice)
                text = text.replace('"softwareVersion": "0.1.0 Preview 11"',
                                    f'"softwareVersion": "{software_version}"')
            else:
                pattern = r"<p>For the installed app, see the additional release files\.\s*" + group + "</p>"
                new = ('<details class="guide-note"><summary>Optional release files and notices</summary>'
                       '<p>' + extras + '</p></details>') if extras else ""
                text = text.replace(BASE_SHA256, digest)
                text = text.replace("<!-- additional-fingerprints -->", _checker_details(tag))
                if tag == REFRESH_TAG:
                    text = text.replace('id="sky-release">Icarus Sky Preview 11</h3>',
                                        'id="sky-release">Icarus Sky Preview 12 (signed update 2)</h3>')
                    text = text.replace('<!-- sky-zip-help -->',
                                        '<p>In the latest Sky update, <strong>Learn → Try Pro</strong> '
                                        'explains the optional plan. Viewing it never starts a trial. '
                                        '<a href="#pro-monthly-setup">Check enrollment status</a>.</p><!-- sky-zip-help -->')
                text = text.replace("Icarus Sky Preview 11 is unsigned. Windows may show “Unknown publisher.”",
                                    sky_notice)
            text, count = re.subn(pattern, new, text)
            if count != 1:
                raise ValueError(f"{path}: review the optional Windows download links")
            text = text.replace(RELEASES + "tag/" + BASE_TAG, notes)
            text = text.replace(DOWNLOAD + BASE_TAG + "/" + SETUP, downloads + SETUP)
            text = text.replace("22.7 MB", f"{size / 1_000_000:.1f} MB")
            text = text.replace("Preview 11 release notes", f"{label} release notes")
            text = text.replace("free Preview 11", f"free Sky {label}")
            required = [notes, downloads + SETUP + ".zip", downloads + SETUP + ".sha256"]
            required.append(home_notice if path == HOME else sky_notice)
            required.append(f'"softwareVersion": "{software_version}"' if path == HOME else digest)
            if direct:
                url = downloads + DIRECT
                zip_url = downloads + SETUP + ".zip"
                # Keep the alternate ZIP and its digest even when setup is the main button.
                text = text.replace(f'href="{zip_url}" data-sky-download',
                                    f'href="{url}" data-sky-download')
                text = text.replace(f'"downloadUrl": "{zip_url}"', f'"downloadUrl": "{url}"')
                text = text.replace("Download free Windows ZIP", "Download free Windows installer")
                text = text.replace(f"{size / 1_000_000:.1f} MB", f"{release['direct_size'] / 1_000_000:.1f} MB")
                text = text.replace("Save the ZIP from GitHub", f"Save <strong>{DIRECT}</strong> from GitHub")
                text = text.replace("Download the free setup ZIP", "Download the free Windows installer")
                text = text.replace("Check the ZIP before you open it", "Check the file before you open it")
                text = text.replace('accept=".zip"', 'accept=".exe,.zip"')
                text = text.replace("Select the ZIP you downloaded", "Select the installer or ZIP you downloaded")
                if path == WINDOWS:
                    text = re.sub(r'<li id="sky-start">.*?</li>',
                                  f'<li id="sky-start">In Downloads, double-click <strong>{DIRECT}</strong>.</li>', text)
                    text = text.replace("<!-- sky-zip-help -->",
                                        '<details class="guide-note"><summary>Did you download a Sky ZIP?</summary>'
                                        '<p id="sky-zip">Right-click the ZIP in Downloads and choose <strong>Extract All</strong>. '
                                        'In the new folder, double-click <strong>Install Icarus Sky.exe</strong>. '
                                        'Continue with step 2 above. You don’t need another download.</p></details>')
                    required.extend(['id="sky-zip"', f'double-click <strong>{DIRECT}</strong>'])
                text = text.replace("<!-- direct-fingerprint -->",
                                    f'<p>{DIRECT} · <a href="{url}.sha256">Installer checksum</a></p>'
                                    f'<pre><code id="exe-sha256">{direct}</code></pre>')
                text = text.replace("<!-- zip-alternative -->",
                                    f'<a href="{url}.sha256">Installer checksum</a> · <a href="{zip_url}">ZIP version</a> · ')
                required.append(f'href="{url}" data-sky-download')
                if path == WINDOWS:
                    required.extend([f'id="exe-sha256">{direct}</code>', url + ".sha256"])
            if path == WINDOWS and (tag == REFRESH_TAG or release_checks.REFRESH_PINS):
                required.append(_checker_details(tag))
            if (tag != BASE_TAG and BASE_TAG in text) or any(value not in text for value in required):
                raise ValueError(f"{path}: incomplete Windows release update")

        # Keep the independent Payhip edition, screenshots and historical test results unchanged.
        text = text.replace("Sky Preview 11", f"Sky {label}")
        if preview is None:
            text = text.replace("Windows preview</a>", "Windows download</a>")
            text = text.replace("Icarus Sky (Setup Preview)</strong>", "Icarus Sky</strong>")
        changes[path] = text.encode("utf-8")
    files.update(changes)
