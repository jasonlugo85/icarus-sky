"""Build a download-free site from the shared templates, without resolving a release."""
import json
import re

from render_release import _monthly_plan, _checker_details


HOME = "index.html"
GUIDE = "guides/windows/index.html"
NOTICE = "The free Icarus Sky Windows download is paused for a security review."


def section(text, start, end, replacement):
    if text.count(start) != 1:
        raise ValueError(f"Review the download hold template near {start!r}")
    index = text.index(start)
    return text[:index] + replacement + text[text.index(end, index + len(start)):]


def home_page(html):
    opening = '<script type="application/ld+json">'
    start = html.index(opening) + len(opening)
    end = html.index('</script>', start)
    data = json.loads(html[start:end])
    data["@graph"] = [entry for entry in data["@graph"] if entry["@type"] != "SoftwareApplication"]
    html = html[:start] + json.dumps(data, indent=2, ensure_ascii=False) + html[end:]
    html = html.replace("Free Windows 11 Wi-Fi Monitor by C4 Industries", "Home Wi-Fi Demo by C4 Industries")
    html = html.replace("Spot a new device on your Wi-Fi? Icarus Sky helps you check what changed and see which apps on your Windows 11 PC stay connected. Try the free demo.",
                        "Try a home Wi-Fi check in your browser with sample devices. " + NOTICE)
    html = html.replace("Get Icarus Sky</span>", "Windows status</span>").replace('class="compact">Download', 'class="compact">Status')
    html = html.replace("Windows 11 x64 · Sky Preview 11 · Pro Preview 12 for existing owners", "Windows 11 · Download status and Pro support")
    html = html.replace('<p class="price">Free</p>', '<p class="price">Free browser demo</p>')
    html = section(html, "<p>Start here if you’ve spotted", "</article>", f"""<p id="sky-download-hold"><strong>{NOTICE}</strong> If you already downloaded the installer or ZIP, leave it closed. Keep Windows protections on.</p>
          <ul>
            <li><strong>Check a device.</strong> <a href="guides/unknown-device/">Compare it with your router’s list</a> before changing the family password.</li>
            <li><strong>Find parental controls.</strong> <a href="#family-controls">Choose your family’s service</a> for screen time, schedules or web filters.</li>
            <li><strong>See what your setup supports.</strong> <a href="coverage/">Check your coverage</a> without installing anything.</li>
          </ul>
          <a class="btn green" href="demo/">Try the free browser demo</a>
          <p class="delivery">Explore a fictional home network, add a tablet and investigate a Wi-Fi change. No account or installation needed.</p>
        """)
    html = section(html, '<p class="install-note">', '</section>', '''<p class="install-note">Have a Pro ZIP? <a href="guides/windows/#verify">Check the file on your PC</a> before installing. <a href="about/#orders">Get order help</a> or <a href="about/#refunds">check lifetime refund terms</a>.</p>
    ''')
    html = html.replace("On your phone? Copy the setup link to open later on your Windows PC.", "Save the Windows status and Pro setup guide for later.")
    html = html.replace("Copy setup link", "Copy guide link").replace("Install Icarus Sky on Windows 11", "Windows download status and Pro setup")
    return _monthly_plan(html)


def windows_guide(html):
    html = html.replace("Install Icarus Sky or Icarus Pro on Windows 11. Check your download in your browser, try Demo mode and set up home Wi-Fi monitoring.",
                        NOTICE + " Try the browser demo or check your existing Pro download.")
    html = html.replace("Install Icarus Sky or Icarus Pro on Windows 11", "Icarus Sky download status and Icarus Pro setup")
    html = html.replace("verify.js?v=12-2", "verify.js?v=pro-check-1")
    html = section(html, "<h1>Set up Icarus Sky", '<figure class="guide-intro-art">', f"""<h1>Windows download status and Pro setup</h1>
                <p id="sky-download-hold"><strong>{NOTICE}</strong> Do not run a previously downloaded Sky installer or extract its ZIP. Keep Windows protections on.</p>
                <p>The free demo runs in your browser with fictional devices. Lifetime Pro customers can still use their original Payhip receipt and activation code.</p>
                <div class="guide-actions">
                    <a class="button button-warm" href="../../demo/">Try the browser demo</a>
                    <a class="utility-link" href="#pro-setup">Lifetime setup</a>
                    <a class="utility-link" href="#pro-monthly-setup">Monthly setup</a>
                </div>
            </div>
            """)
    html = html.replace("Check requirements", "Check Pro requirements").replace("Check your download", "Check your Pro ZIP")
    html = html.replace("Install Icarus Sky and open Demo", "Try the browser demo")
    html = html.replace("Select the ZIP you downloaded.", "Choose your original Icarus Pro ZIP. Leave all Icarus Sky downloads closed.")
    html = html.replace('id="zip-check" hidden', 'id="zip-check" data-pro-only="yes" hidden')
    html = html.replace("Sky Preview 11 · Pro Preview 12 · Lifetime and monthly", "Pro Preview 12 · Lifetime and monthly")
    html = html.replace("Check the publisher before opening setup", "Check the Pro publisher before opening setup")
    html = section(html, '<h3 id="sky-release">', '<h3 id="pro-release">', "")
    html = html.replace("<!-- additional-fingerprints -->", _checker_details(None))
    html = section(html, '<h2 id="demo-heading">', '</section>', '''<h2 id="demo-heading">Try the browser demo</h2>
                    <p id="sky-start"><span id="sky-zip">Windows downloads for Sky are paused.</span> <a href="../../demo/">Open the free demo</a> to explore a sample network without installing anything.</p>
                ''')
    html = html.replace("Can’t find the file?", "Can’t find your Pro ZIP?")
    html = html.replace("If you downloaded a ZIP, right-click it", "For a verified Pro ZIP, right-click it")
    html = html.replace("return to this page on your PC to install.", "return to this page on your PC for Pro setup.")
    return html


def check_page(page, text):
    if re.search(r'(?i)/releases/(download|tag)/|data-sky-download|downloadUrl|/b/XGCua|Icarus-Sky-Setup|Install Icarus Sky|Icarus-Sky-Windows-Setup|Preview 11', text):
        raise ValueError(f"Unexpected Sky release information during hold on {page}")
    if page in (HOME, GUIDE):
        if NOTICE not in text or 'id="sky-download-hold"' not in text or 'href="' + ('../../' if page == GUIDE else '') + 'demo/"' not in text:
            raise ValueError(f"Missing Windows status or demo on {page}")
    if page == GUIDE and ('data-pro-only="yes"' not in text or 'id="pro-setup"' not in text or 'id="sky-sha256"' in text):
        raise ValueError("Expected Pro-only verification and lifetime access")


def render_hold(files):
    coverage = "coverage/coverage.js"
    files[coverage] = files[coverage].replace(b"Start the Windows Demo", b"Check Windows status").replace(
        b"Open the Windows setup guide", b"Windows status and Pro setup")
    for page in [p for p in files if p.endswith(".html")]:
        text = files[page].decode("utf-8")
        if page == HOME:
            text = home_page(text)
        elif page == GUIDE:
            text = windows_guide(text)
        elif page == "guides/android/index.html":
            text = text.replace(' <a href="https://github.com/jasonlugo85/icarus-sky/releases/tag/v0.1.0-preview.4">Read the Preview 4 verification notes</a>', '')
        elif page == "about/index.html":
            text = text.replace("Where to get <em>the apps</em>", "Windows <em>availability</em>")
            text = text.replace("We distribute both apps online. ", "")
            text = text.replace("The plan includes 90 days free", "New enrollment is closed. The planned subscription includes 90 days free")
            text = text.replace("Find Icarus Sky and Icarus Pro downloads", "Check Icarus Sky availability and access Icarus Pro")
            text = text.replace("Find official downloads", "Check Windows availability")
            text = text.replace("Download the free Windows app from our GitHub release. Check for unfamiliar devices your PC can see and find out which apps stay connected after you close a video.",
                                NOTICE + " Try a Wi-Fi check with sample devices in your browser.")
            text = text.replace('href="../#download">Get the free installer', 'href="../demo/">Try the browser demo')
        elif page == "demo/index.html":
            text = text.replace("Ready to try the Windows app?", "Windows download status")
            text = text.replace("The free Windows app is available separately when you’re ready to monitor your own network.", NOTICE + " You can keep exploring this demo.")
            text = text.replace("Read the setup guide", "Get help with Pro")
        text = re.sub(r'(#download">)(Download|Download Icarus Sky|Get Icarus Sky for Windows|Get Sky for Windows 11|Get the Windows preview|Windows preview)</a>', r'\1Windows status</a>', text)
        text = text.replace("For live monitoring on your own network, use the free Windows 11 x64 app.", NOTICE)
        text = text.replace("Open the Windows setup guide", "Windows status and Pro setup")
        text = text.replace(">Windows setup</a>", ">Windows status and Pro setup</a>")
        text = text.replace("Windows setup and Live DNS", "Windows status and Live DNS")
        text = text.replace("Activity Lab is included in free Icarus Sky Preview 11 for Windows.", "Activity Lab compares a PC’s connections and network activity.")
        check_page(page, text)
        files[page] = text.encode("utf-8")
