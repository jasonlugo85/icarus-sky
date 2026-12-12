# Icarus Sky

Icarus Sky is a Windows 11 app that shows devices your PC has seen on home Wi‑Fi and flags changes worth checking. Start with the interactive browser demo to see how it works on a fictional home network.

**[Download free Windows Setup Preview 9](https://github.com/jasonlugo85/icarus-sky/releases/download/v0.1.0-preview.9/Icarus-Sky-Windows-Setup.zip)** · [Try the demo in your browser](https://jasonlugo85.github.io/icarus-sky/demo/) · [Project website](https://jasonlugo85.github.io/icarus-sky/)

**Requirements**  
Windows 11 x64. Setup includes the Python components the app needs. Live monitoring uses Windows PowerShell 5.1, included with Windows 11. Microsoft’s WebView2 Runtime displays the dashboard inside the Windows app. You can keep Google Chrome as your default browser. The built-in Windows dashboard is available when WebView2 cannot load.

[![Icarus Sky Demo dashboard showing sample Wi-Fi status, traffic, and findings](screenshots/v0.1.0-preview.1/Icarus-Sky-Dashboard.jpg)](https://github.com/jasonlugo85/icarus-sky/releases/tag/v0.1.0-preview.2#screenshots)

## Try Demo mode

[Open the browser demo](https://jasonlugo85.github.io/icarus-sky/demo/) in Google Chrome or Microsoft Edge to add fictional household devices, simulate everyday activities, and see what their DNS requests would look like. You can try an optional Docker check in the same browser. Follow these steps to try the Windows app’s Demo mode.

1. Right-click **Icarus-Sky-Windows-Setup.zip** (22.1 MB) in File Explorer and choose **Extract All**.
2. Open the extracted folder and double-click **Install Icarus Sky.exe**. Choose a setup language and follow the prompts. Setup installs the app files and creates Start menu shortcuts.
3. Leave **Open the demo when I finish** selected and click **Finish**. Open **Learning lab → DNS recovery** to practice comparing a tablet’s DNS lookups before and after a simulated router change.
4. From the Dashboard, open **Network**, then choose **Overview** in the desktop sidebar to see the redesigned monitoring screen.

## Verify the Windows download

For an optional integrity check, save the [SHA-256 checksum file](https://github.com/jasonlugo85/icarus-sky/releases/download/v0.1.0-preview.9/Icarus-Sky-Windows-Setup.sha256) next to the setup ZIP. Open PowerShell in that folder and run the following command.

```powershell
(Get-FileHash -LiteralPath .\Icarus-Sky-Windows-Setup.zip -Algorithm SHA256).Hash
```

Compare the result with the checksum file and the **Windows ZIP SHA-256** value in the signed tag message for `v0.1.0-preview.9`. Letter case can differ. The Windows installer is unsigned. [Preview 9 release notes](https://github.com/jasonlugo85/icarus-sky/releases/tag/v0.1.0-preview.9) · [Repository tags](https://github.com/jasonlugo85/icarus-sky/tags)

## Monitor your home Wi‑Fi

Close Demo and open **Icarus Sky (Setup Preview)** from the Windows Start menu. Choose **Set home Wi-Fi** to review and approve the baseline for the network you manage. **Network → Live DNS → Set up Live DNS** offers a PC-only trial, setup for home devices, and a connection to an existing local AdGuard Home resolver. Live DNS shows domain lookups from clients using the resolver. [Windows setup guide](https://jasonlugo85.github.io/icarus-sky/guides/windows/)

Open **Network → Live DNS → Device coverage** to verify a second device. First run the generated lookup with the listed resolver specified. Then run the new lookup using the device's normal DNS settings. The coverage table records the result and the time of the test. Follow the [Windows and Linux computer steps](https://jasonlugo85.github.io/icarus-sky/guides/windows/#second-computer) or the [Android steps](https://jasonlugo85.github.io/icarus-sky/guides/android/).

In Icarus Pro, select a row in **Device coverage** to view its **Coverage receipt**. Copy or save the receipt to share the status, scope, and any recorded observation or expiry times. The export leaves out device identifiers, DNS history, and raw logs. [Try a fictional sample receipt](https://jasonlugo85.github.io/icarus-sky/coverage/#receipt)

Preview 4 passed both lookups on a physical Android phone connected to Xfinity Wi-Fi. The isolated Windows test profile showed **Normal DNS verified** for the phone. See the release guide for the full test procedure and coverage limits. [Preview 4 setup and test results](https://github.com/jasonlugo85/icarus-sky/releases/tag/v0.1.0-preview.4)

## Free Icarus Sky and Icarus Pro

**Free Icarus Sky** includes Windows monitoring, Demo mode, Learning Lab reports, and device-level Live DNS verification.

**Icarus Pro for Windows** is available from C4 Industries for **$19.99 USD one time**. [Buy Icarus Pro on Payhip](https://payhip.com/b/ZkY5D)

- **DNS Receipt Comparison.** Compare two saved Preview 6 receipt text files to see what changed between DNS checks.
- **Investigation Reports.** Review locally recorded findings from the last 24 hours, 7 days, or 30 days and export a redacted summary to share.
- **Review a network change.** Compare DNS evidence from the same device before and after a change. See what the later test confirmed, what to check again, and save a report with optional packet totals.
- **Packet Viewer and Capture Comparison.** Inspect saved packet headers and compare changes in traffic groups, packet counts, and bytes. [See what a packet is in the browser demo](https://jasonlugo85.github.io/icarus-sky/demo/#sample-packets)

After checkout, extract **Icarus-Pro-Windows-Setup.zip** from Payhip and open **Install Icarus Pro.exe**. In Demo, open **Learning lab → DNS recovery** to try the same exercise. Use the activation code from your Payhip receipt for Pro. [Set up Icarus Pro on Windows](https://jasonlugo85.github.io/icarus-sky/guides/windows/#pro-setup)

## Help test the preview

Verify the ZIP, open Demo, and try **Learning lab → DNS recovery**. Share which step you reached. If you already use Live DNS, you can also check a second device you manage under **Network → Live DNS → Device coverage**. [Share Windows test results](https://github.com/jasonlugo85/icarus-sky/issues/new?template=windows-preview.yml)

Keep public feedback free of Wi-Fi and device names, addresses, browsing history, credentials, personal paths, and full logs. [Report a vulnerability privately](https://github.com/jasonlugo85/icarus-sky/security/advisories/new)
