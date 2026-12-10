# Icarus Sky

Icarus Sky is a Windows 11 app that shows devices your PC has seen on home Wi‑Fi and flags changes worth checking. Start with the interactive browser demo to see how it works on a fictional home network.

**[Try the demo in your browser](https://jasonlugo85.github.io/icarus-sky/demo/)** · [Download free Preview 6 for Windows](https://github.com/jasonlugo85/icarus-sky/releases/tag/v0.1.0-preview.6) · [Project website](https://jasonlugo85.github.io/icarus-sky/)

**Requirements**  
Windows 11 x64 and 64-bit Python 3.11 or later with Tkinter. Live monitoring uses Windows PowerShell 5.1. Microsoft’s WebView2 Runtime displays the dashboard inside the Windows app. You can keep Google Chrome as your default browser. The built-in Windows dashboard is available when WebView2 cannot load.

[![Icarus Sky Demo dashboard showing sample Wi-Fi status, traffic, and findings](screenshots/v0.1.0-preview.1/Icarus-Sky-Dashboard.jpg)](https://github.com/jasonlugo85/icarus-sky/releases/tag/v0.1.0-preview.2#screenshots)

## Verify the Windows download

1. Download `Icarus-Sky-Preview6-Windows.zip` (3.4 MB) and `Icarus-Sky-Preview6-Windows.sha256` from [Preview 6](https://github.com/jasonlugo85/icarus-sky/releases/tag/v0.1.0-preview.6).
2. Open the Preview 6 entry under **Tags** and check its **Verified** badge. The signed tag message contains the expected `Windows ZIP SHA-256` value. [Repository tags](https://github.com/jasonlugo85/icarus-sky/tags)
3. Open PowerShell in the download folder and run the following command. Compare the result with the value in both the checksum file and the signed tag message. Letter case does not affect the comparison.

   ```powershell
   (Get-FileHash -LiteralPath .\Icarus-Sky-Preview6-Windows.zip -Algorithm SHA256).Hash
   ```

Extract the ZIP once all three values match.

## Try Demo mode

[Open the browser demo](https://jasonlugo85.github.io/icarus-sky/demo/) in Google Chrome or Microsoft Edge to add fictional household devices, simulate everyday activities, and see what their DNS requests would look like. You can try an optional Docker check in the same browser. Follow these steps to try the Windows app’s Demo mode.

1. [Verify the download](#verify-the-windows-download) and extract the entire ZIP to a local folder.
2. Open the extracted `IcarusSky` folder and run `Start-Demo.cmd`.
3. Open **Network** to explore the sample views, or try a **Learning Lab** exercise and export the results to PDF.

Run `Start-Demo.cmd --preflight` from a terminal in the extracted folder to diagnose startup. For live-mode requirements, run `Start-IcarusSky.cmd --preflight`.

## Monitor your home Wi‑Fi

Run `Start-IcarusSky.cmd`, then choose **Set home Wi-Fi** to review and approve the baseline for the network you manage. **Network → Live DNS → Set up Live DNS** offers a PC-only trial, setup for home devices, and a connection to an existing local AdGuard Home resolver. Live DNS shows domain lookups from clients using the resolver. The ZIP includes the operating guide and the optional Docker setup.

Open **Network → Live DNS → Device coverage** to verify a second device. First run the generated lookup with the listed resolver specified. Then run the new lookup using the device's normal DNS settings. The coverage table records the result and the time of the test. Follow the [Windows and Linux computer steps](https://jasonlugo85.github.io/icarus-sky/guides/windows/#second-computer) or the [Android steps](https://jasonlugo85.github.io/icarus-sky/guides/android/).

In Preview 6, select a row in **Device coverage** to view its **Coverage receipt**. Copy or save the receipt to share the status, scope, and any recorded observation or expiry times. The export leaves out device identifiers, DNS history, and raw logs. [Try a fictional sample receipt](https://jasonlugo85.github.io/icarus-sky/coverage/#receipt)

Preview 4 passed both lookups on a physical Android phone connected to Xfinity Wi-Fi. The isolated Windows test profile showed **Normal DNS verified** for the phone. See the release guide for the full test procedure and coverage limits. [Preview 4 setup and test results](https://github.com/jasonlugo85/icarus-sky/releases/tag/v0.1.0-preview.4)

Physical second-device testing for Preview 6 is pending.

## Guided Setup and Icarus Pro

**Guided Setup** costs **$39 USD one time** for a 60-minute session on one Windows 11 PC. If you already use a local AdGuard Home resolver, the session can include a DNS check for one additional device you own. You can check out after the seller approves your request. [Request Guided Setup on Payhip](https://payhip.com/b/1E5kx)

**Free Icarus Sky** includes Windows monitoring, Demo mode, Learning Lab PDF reports, and individual Live DNS coverage receipts.

**Icarus Pro for Windows** is available from C4 Industries for **$19.99 USD one time**. [Buy Icarus Pro on Payhip](https://payhip.com/b/ZkY5D)

- **DNS Receipt Comparison.** Compare two saved Preview 6 receipt text files to see what changed between DNS checks.
- **Investigation Reports.** Review locally recorded findings from the last 24 hours, 7 days, or 30 days and export a redacted summary to share.

After checkout, use the Pro setup guide to verify the Windows ZIP, activate with your Payhip code, and switch from Demo to live monitoring. [Set up Icarus Pro on Windows](https://jasonlugo85.github.io/icarus-sky/guides/windows/#pro-setup)

## Help test the preview

Verify the ZIP and try to reach the Demo dashboard. Please share whether you got there or where you got stuck. If you already use Live DNS, you can also check a second device you manage under **Network → Live DNS → Device coverage**. [Share Windows test results](https://github.com/jasonlugo85/icarus-sky/issues/new?template=windows-preview.yml)

Keep public feedback free of Wi-Fi and device names, addresses, browsing history, credentials, personal paths, and full logs. [Report a vulnerability privately](https://github.com/jasonlugo85/icarus-sky/security/advisories/new)
