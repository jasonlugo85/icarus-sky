# Icarus Sky

Icarus Sky is a Windows 11 desktop app for monitoring your PC and the home Wi‑Fi you manage. Use Demo mode to explore the dashboard, network views, and Learning Lab with fictional data.

**[Download Preview 4 for Windows](https://github.com/jasonlugo85/icarus-sky/releases/tag/v0.1.0-preview.4)** · [Project website](https://jasonlugo85.github.io/icarus-sky/)

**Requirements**  
Windows 11 x64 and 64-bit Python 3.11 or later with Tkinter. Live monitoring uses Windows PowerShell 5.1. Microsoft Edge WebView2 enables the embedded dashboard. The native dashboard is available when WebView2 cannot load.

[![Icarus Sky Demo dashboard showing sample Wi-Fi status, traffic, and findings](screenshots/v0.1.0-preview.1/Icarus-Sky-Dashboard.jpg)](https://github.com/jasonlugo85/icarus-sky/releases/tag/v0.1.0-preview.2#screenshots)

## Verify the Windows download

1. Download `Icarus-Sky-Preview4-Windows.zip` and `Icarus-Sky-Preview4-Windows.sha256` from [Preview 4](https://github.com/jasonlugo85/icarus-sky/releases/tag/v0.1.0-preview.4).
2. Open the Preview 4 entry under **Tags** and check its **Verified** badge. The signed tag message contains the expected `Windows ZIP SHA-256` value. [Repository tags](https://github.com/jasonlugo85/icarus-sky/tags)
3. Open PowerShell in the download folder and run the following command. Compare the result with the value in both the checksum file and the signed tag message. Letter case does not affect the comparison.

   ```powershell
   (Get-FileHash -LiteralPath .\Icarus-Sky-Preview4-Windows.zip -Algorithm SHA256).Hash
   ```

Extract the ZIP once all three values match.

## Try Demo mode

1. [Verify the download](#verify-the-windows-download) and extract the entire ZIP to a local folder.
2. Open the extracted `IcarusSky` folder and run `Start-Demo.cmd`.
3. Open **Network** to explore the sample views, or try a **Learning Lab** exercise and export the results to PDF.

Run `Start-Demo.cmd --preflight` from a terminal in the extracted folder to diagnose startup. For live-mode requirements, run `Start-IcarusSky.cmd --preflight`.

## Monitor your home Wi‑Fi

Run `Start-IcarusSky.cmd`, then choose **Set home Wi-Fi** to review and approve the baseline for the network you manage. **Network → Live DNS → Set up Live DNS** offers a PC-only trial, setup for home devices, and a connection to an existing local AdGuard Home resolver. Live DNS shows domain lookups from clients using the resolver. The ZIP includes the operating guide and the optional Docker setup.

Open **Network → Live DNS → Device coverage** to verify a second device. First run the generated lookup with the listed resolver specified. Then run the new lookup using the device's normal DNS settings. The coverage table records the result and the time of the test.

Preview 4 passed both lookups on a physical Android phone connected to Xfinity Wi-Fi. The isolated Windows test profile showed **Normal DNS verified** for the phone. See the release guide for the full test procedure and coverage limits. [Preview 4 setup and test results](https://github.com/jasonlugo85/icarus-sky/releases/tag/v0.1.0-preview.4)

## Help test the preview

Start with Demo mode and report what opened, which setup step was unclear, and your Windows version. If you already run AdGuard Home, use **Network → Live DNS → Device coverage** to check a second device you manage. Remove Wi‑Fi names, device addresses, browsing activity, credentials, and personal paths from anything you share. [Report a bug](https://github.com/jasonlugo85/icarus-sky/issues/new)
