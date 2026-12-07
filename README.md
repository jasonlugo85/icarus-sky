# Icarus Sky

Icarus Sky is a Windows 11 desktop app for monitoring your PC and the home Wi‑Fi you manage. Use Demo mode to explore the dashboard, network views, and Learning Lab with fictional data.

**[Download the Windows preview and checksum](https://github.com/jasonlugo85/icarus-sky/releases/tag/v0.1.0-preview.3)** · [Project website](https://jasonlugo85.github.io/icarus-sky/)

**Requirements**  
Windows 11 x64, Windows PowerShell 5.1, 64-bit Python 3.11 or later with Tkinter, and the Microsoft Edge WebView2 Runtime.

[![Icarus Sky Demo dashboard showing sample Wi-Fi status, traffic, and findings](screenshots/v0.1.0-preview.1/Icarus-Sky-Dashboard.jpg)](https://github.com/jasonlugo85/icarus-sky/releases/tag/v0.1.0-preview.2#screenshots)

## Verify the Windows download

1. Download `Icarus-Sky-Windows.zip` and `Icarus-Sky-Windows.sha256` from [Preview 3](https://github.com/jasonlugo85/icarus-sky/releases/tag/v0.1.0-preview.3).
2. Open the signed Preview 3 tag and check its **Verified** badge. The tag message contains the expected `Windows ZIP SHA-256` value. [Signed Preview 3 tag](https://github.com/jasonlugo85/icarus-sky/releases/tag/v0.1.0-preview.3-signed)
3. Open PowerShell in the download folder and run the following command. Compare the result with the value in both the checksum file and the signed tag message. Letter case does not affect the comparison.

   ```powershell
   (Get-FileHash -LiteralPath .\Icarus-Sky-Windows.zip -Algorithm SHA256).Hash
   ```

Extract the ZIP once all three values match.

## Try Demo mode

1. [Verify the download](#verify-the-windows-download) and extract the entire ZIP to a local folder.
2. Open the extracted `IcarusSky` folder and run `Start-Demo.cmd`.
3. Open **Network** to explore the sample views, or try a **Learning Lab** exercise and export the results to PDF.

## Monitor your home Wi‑Fi

Run `Start-IcarusSky.cmd`, then choose **Set home Wi-Fi** to review and approve the baseline for the network you manage. **Network → Live DNS → Set up Live DNS** offers a PC-only trial, setup for home devices, and a connection to an existing local AdGuard Home resolver. Live DNS shows domain lookups from clients using the resolver. The ZIP includes the operating guide and the optional Docker setup.

## Help test the preview

Start with Demo mode and report what opened, which setup step was unclear, and your Windows version. If you already run AdGuard Home, use **Network → Live DNS → Verify a device** to check a second device you manage. Remove Wi‑Fi names, device addresses, browsing activity, credentials, and personal paths from anything you share. [Report a bug](https://github.com/jasonlugo85/icarus-sky/issues/new)
