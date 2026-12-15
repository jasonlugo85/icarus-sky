"""Render the verified free Windows release into the shared static site."""

import re


BASE_TAG = "v0.1.0-preview.11"
BASE_SHA256 = "046067854e2a73751665b72fbc47f930c22e19e284b3babc042366bda33fb130"
RELEASES = "https://github.com/jasonlugo85/icarus-sky/releases/"
DOWNLOAD = RELEASES + "download/"
SETUP = "Icarus-Sky-Windows-Setup"
HOME = "index.html"
WINDOWS = "guides/windows/index.html"


def _extras(tag, version, preview, assets):
    # Never interpolate arbitrary GitHub asset names or release descriptions into HTML.
    guides = [f"Windows-{version}-Guide.txt", "Windows-Guide.txt", "Windows-Setup-Guide.txt"]
    if preview is not None:
        guides.insert(0, f"Windows-Preview-{preview}-Guide.txt")
    guide = next((name for name in guides if name in assets), None)
    options = [(guide, "Windows setup guide"), ("WebView2-LICENSE.txt", "WebView2 license"),
               ("WebView2-NOTICE.txt", "Third-party notices")]
    return " · ".join(f'<a href="{DOWNLOAD}{tag}/{name}">{label}</a>'
                      for name, label in options if name and name in assets)


def render(files, release):
    """Update the dict in memory after verified_release.latest() has checked the ZIP."""
    tag, digest, size = release["tag"], release["sha256"], release["size"]
    version, preview = release["version"], release["preview"]
    if (not re.fullmatch(r"[0-9]+\.[0-9]+\.[0-9]+", version)
            or (preview is not None and (type(preview) is not int or preview < 0))
            or tag != "v" + version + (f"-preview.{preview}" if preview is not None else "")
            or not re.fullmatch(r"[0-9a-f]{64}", digest)
            or type(size) is not int or size <= 0):
        raise ValueError("Invalid verified Windows release metadata")
    if tag == BASE_TAG:
        if digest != BASE_SHA256 or BASE_SHA256.encode() not in files[WINDOWS]:
            raise ValueError("Preview 11 checksum differs from the reviewed release")
        return

    label = version if preview is None else f"Preview {preview}"
    software_version = version if preview is None else f"{version} {label}"
    notes = RELEASES + "tag/" + tag
    downloads = DOWNLOAD + tag + "/"
    extras = _extras(tag, version, preview, release["assets"])
    notes_link = f'<a href="{notes}">release notes</a>'
    unsigned_setup = tag == "v0.1.0-preview.12"
    unsigned_notice = f"Icarus Sky {label} is unsigned. Windows may show “Unknown publisher.”"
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
                pattern = r"<br>\s*" + group
                new = "<br>" + extras if extras else ""
                text = text.replace("Both installers are unsigned. Windows may show “Unknown publisher.”",
                                    unsigned_notice + " Icarus Pro is also unsigned." if unsigned_setup else
                                    f"Check the {notes_link} for the latest Sky setup instructions.")
                text = text.replace('"softwareVersion": "0.1.0 Preview 11"',
                                    f'"softwareVersion": "{software_version}"')
            else:
                pattern = r"<p>For the installed app, see the additional release files\.\s*" + group + "</p>"
                new = "<p>" + extras + "</p>" if extras else ""
                text = text.replace(BASE_SHA256, digest)
                if unsigned_setup:
                    text = text.replace("download the free Preview 11 ZIP, extract it and open the installer.",
                                        f"download the free Sky {label} ZIP. {unsigned_notice} "
                                        '<a href="#verify">Check the ZIP before you open it</a>.')
                else:
                    text = text.replace("The setup file is unsigned, so Windows may show a publisher warning.",
                                        f"If Windows shows a warning, check the {notes_link} before continuing.")
            text, count = re.subn(pattern, new, text)
            if count != 1:
                raise ValueError(f"{path}: review the optional Windows download links")
            text = text.replace(RELEASES + "tag/" + BASE_TAG, notes)
            text = text.replace(DOWNLOAD + BASE_TAG + "/" + SETUP, downloads + SETUP)
            text = text.replace("22.7 MB", f"{size / 1_000_000:.1f} MB")
            text = text.replace("Preview 11 release notes", f"{label} release notes")
            text = text.replace("free Preview 11", f"free Sky {label}")
            required = [notes, downloads + SETUP + ".zip", downloads + SETUP + ".sha256"]
            if unsigned_setup:
                required.append(unsigned_notice)
            required.append(f'"softwareVersion": "{software_version}"' if path == HOME else digest)
            if BASE_TAG in text or any(value not in text for value in required):
                raise ValueError(f"{path}: incomplete Windows release update")

        # Keep the independent Payhip edition, screenshots and historical test results unchanged.
        text = text.replace("Sky Preview 11", f"Sky {label}")
        if preview is None:
            text = text.replace("Windows preview</a>", "Windows download</a>")
            text = text.replace("Icarus Sky (Setup Preview)</strong>", "Icarus Sky</strong>")
        changes[path] = text.encode("utf-8")
    files.update(changes)
