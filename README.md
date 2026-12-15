# Icarus Sky

Icarus Sky is a Windows 11 app that shows devices your PC has seen on home Wi‑Fi and flags changes worth checking. Start with the interactive browser demo to see how it works on a fictional home network.

**[Download free Windows Setup Preview 12](https://github.com/jasonlugo85/icarus-sky/releases/download/v0.1.0-preview.12/Icarus-Sky-Windows-Setup.zip)** · [Try the demo in your browser](https://jasonlugo85.github.io/icarus-sky/demo/) · [Project website](https://jasonlugo85.github.io/icarus-sky/)

**What changed in Preview 12?** The free Windows installer now includes corrected setup instructions, the WebView2 loader license and third-party notices. The app and its features are unchanged from Preview 11. If you already use Preview 11, you can keep using it.

**The Windows installer is unsigned.** Windows may show **Unknown publisher**. [Verify the ZIP](#verify-the-windows-download) before opening it.

**Requirements**  
Windows 11 x64. Setup includes the Python components the app needs. Live monitoring uses Windows PowerShell 5.1, included with Windows 11. Microsoft’s WebView2 Runtime displays the dashboard inside the Windows app. You can keep Google Chrome as your default browser. The built-in Windows dashboard is available when WebView2 cannot load.

[![Icarus Sky Demo dashboard showing sample Wi-Fi status, traffic, and findings](screenshots/v0.1.0-preview.1/Icarus-Sky-Dashboard.jpg)](https://github.com/jasonlugo85/icarus-sky/releases/tag/v0.1.0-preview.2#screenshots)

## Try Activity Lab

The free Windows app includes Activity Lab, introduced in Preview 11. [Run the fictional browser experiment](https://jasonlugo85.github.io/icarus-sky/demo/#activity-lab) to compare a laptop before, during and after a video. Turn off DNS estimates and repeat the experiment. Switch to the TV to see how little an online status can tell you.

In the free Windows desktop monitor, open **Activity Lab → This PC** to check Wi-Fi rates and app connection counts. **Pin reading** holds one sample on screen. In **Run a comparison**, start with **Replay example**, then repeat one task on your own PC.

The Wi-Fi meter covers this PC, including local traffic. An open app connection and a simultaneous lookup alone cannot identify which app requested a domain. Review reports only for your own devices or with permission. [Read the Activity Lab guide](https://jasonlugo85.github.io/icarus-sky/guides/windows/#activity-lab)

## Try Demo mode

[Open the browser demo](https://jasonlugo85.github.io/icarus-sky/demo/) in Google Chrome or Microsoft Edge. Use **Monitor** to add fictional devices and generate DNS requests, **Respond** to investigate a router change, and **Learn** to practice recording your findings. Follow these steps to try the Windows app’s Demo mode.

1. Right-click **Icarus-Sky-Windows-Setup.zip** (22.7 MB) in File Explorer and choose **Extract All**.
2. Open the extracted folder and double-click **Install Icarus Sky.exe**. Choose a setup language and follow the prompts. Setup installs the app files and creates Start menu shortcuts.
3. Leave **Open the demo when I finish** selected and click **Finish**. Open **Learn → DNS recovery** to practice comparing a tablet’s DNS lookups before and after a simulated router change.
4. Select **Monitor** to return to the dashboard, then open **Network** to check devices or Live DNS.

## Verify the Windows download

Save the [SHA-256 checksum file](https://github.com/jasonlugo85/icarus-sky/releases/download/v0.1.0-preview.12/Icarus-Sky-Windows-Setup.sha256) next to the setup ZIP. Open PowerShell in that folder and run the following command.

```powershell
(Get-FileHash -LiteralPath .\Icarus-Sky-Windows-Setup.zip -Algorithm SHA256).Hash
```

Compare the result with the checksum file and the Preview 12 **Windows ZIP SHA-256** value `36b1c7cbfe36897b650103aaeb60d57ae6f1d061fa03b8b26d7a2665e789ac96`. Letter case can differ. If the values differ, do not open the ZIP. This check covers file integrity only.

[Preview 12 release notes](https://github.com/jasonlugo85/icarus-sky/releases/tag/v0.1.0-preview.12) · [Repository tags](https://github.com/jasonlugo85/icarus-sky/tags)

## Monitor your home Wi‑Fi

Close Demo and open **Icarus Sky (Setup Preview)** from the Windows Start menu. Choose **Set home Wi-Fi** to review and approve the baseline for the network you manage. **Network → Live DNS → Set up Live DNS** offers a PC-only trial, setup for home devices, and a connection to an existing local AdGuard Home resolver. Live DNS shows domain lookups from clients using the resolver. [Windows setup guide](https://jasonlugo85.github.io/icarus-sky/guides/windows/)

Open **Network → Live DNS → Device coverage** to verify a second device. First run the generated lookup with the listed resolver specified. Then run the new lookup using the device's normal DNS settings. The coverage table records the result and the time of the test. Follow the [Windows and Linux computer steps](https://jasonlugo85.github.io/icarus-sky/guides/windows/#second-computer) or the [Android steps](https://jasonlugo85.github.io/icarus-sky/guides/android/).

In Icarus Pro, select a row in **Device coverage** to view its **Coverage receipt**. Copy or save the receipt to share the status, scope, and any recorded observation or expiry times. The export leaves out device identifiers, DNS history, and raw logs. [Try a fictional sample receipt](https://jasonlugo85.github.io/icarus-sky/coverage/#receipt)

Preview 4 passed both lookups on a physical Android phone connected to Xfinity Wi-Fi. The isolated Windows test profile showed **Normal DNS verified** for the phone. See the release guide for the full test procedure and coverage limits. [Preview 4 setup and test results](https://github.com/jasonlugo85/icarus-sky/releases/tag/v0.1.0-preview.4)

## Free Icarus Sky and Icarus Pro

**Free Icarus Sky** includes Windows monitoring, Activity Lab, Demo mode, Learning Lab reports, and device-level Live DNS verification.

**Icarus Pro for Windows** is available from C4 Industries for **$19.99 USD one time**. [Buy Icarus Pro from C4 Industries](https://shop.c4industries26.com/b/ZkY5D) · [30-day refund policy](https://c4industries26.com/about/#refunds)

- **DNS Receipt Comparison.** Compare two saved Preview 6 receipt text files to see what changed between DNS checks.
- **Investigation Reports.** Review locally recorded findings from the last 24 hours, 7 days, or 30 days and export a redacted summary to share.
- **Review a network change.** Compare DNS evidence from the same device before and after a change. See what the later test confirmed, what to check again, and save a report with optional packet totals.
- **Packet Viewer and Capture Comparison.** Inspect saved packet headers and compare changes in traffic groups, packet counts, and bytes. [See what a packet is in the browser demo](https://jasonlugo85.github.io/icarus-sky/demo/#sample-packets)

After checkout, extract **Icarus-Pro-Windows-Setup-Preview10.zip** from Payhip and open **Install Icarus Pro.exe**. In Demo, open **Learn → DNS recovery** to try the same exercise. Use the activation code from your Payhip receipt for Pro. [Set up Icarus Pro on Windows](https://jasonlugo85.github.io/icarus-sky/guides/windows/#pro-setup)

## Help test the preview

Verify the ZIP, open Demo, and try **Learn → DNS recovery**. Share which step you reached. If you already use Live DNS, you can also check a second device you manage under **Network → Live DNS → Device coverage**. [Share Windows test results](https://github.com/jasonlugo85/icarus-sky/issues/new?template=windows-preview.yml)

Keep public feedback free of Wi-Fi and device names, addresses, browsing history, credentials, personal paths, and full logs. [Report a vulnerability privately](https://github.com/jasonlugo85/icarus-sky/security/advisories/new)
