# Icarus Sky

Icarus Sky is a Windows 11 desktop app for monitoring your PC and the home Wi‑Fi you manage. Use Demo mode to explore the dashboard, network views, and Learning Lab with fictional data.

**[Download the Windows preview and checksum](https://github.com/jasonlugo85/icarus-sky/releases/tag/v0.1.0-preview.2)** · [Join the tester thread](https://github.com/jasonlugo85/icarus-sky/issues/1)

**Requirements**  
Windows 11 x64, Windows PowerShell 5.1, 64-bit Python 3.11 or later with Tkinter, and the Microsoft Edge WebView2 Runtime.

[![Icarus Sky Demo dashboard showing sample Wi-Fi status, traffic, and findings](screenshots/v0.1.0-preview.1/Icarus-Sky-Dashboard.jpg)](https://github.com/jasonlugo85/icarus-sky/releases/tag/v0.1.0-preview.2#screenshots)

## Try Demo mode

1. Download `Icarus-Sky-Windows.zip` and `Icarus-Sky-Windows.sha256`. Follow the release guide to verify the checksum, then extract the whole ZIP to a local folder. [Download and verification guide](https://github.com/jasonlugo85/icarus-sky/releases/tag/v0.1.0-preview.2#download-and-verify)
2. Open the extracted `IcarusSky` folder and run `Start-Demo.cmd`.
3. Open **Network** to explore the sample views, or try a **Learning Lab** exercise and export the results to PDF.

## Monitor your home Wi‑Fi

Run `Start-IcarusSky.cmd`, then choose **Set home Wi-Fi** to review and approve the baseline for the network you manage. **Network → Live DNS → Set up Live DNS** offers a PC-only trial, setup for home devices, and a connection to an existing local AdGuard Home resolver. Live DNS shows domain lookups from clients using the resolver. The ZIP includes the operating guide and the optional Docker setup.

## Help test the preview

Start with Demo mode and tell me what opened, which setup step was unclear, and your Windows version. If you already run AdGuard Home, the tester thread also has a second-device Live DNS check. Remove Wi‑Fi names, device addresses, browsing activity, credentials, and personal paths from anything you share. [Tester thread](https://github.com/jasonlugo85/icarus-sky/issues/1) · [Report a bug](https://github.com/jasonlugo85/icarus-sky/issues/new)
