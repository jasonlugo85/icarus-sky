# Icarus Sky

Icarus Sky is a Windows desktop app for monitoring your PC and the home Wi-Fi you manage. This public preview includes on-device network telemetry, device discovery, offline evidence tools, and a Learning Lab with PDF export.

## Try the Windows preview

Download the tested Windows ZIP and its SHA-256 checksum from [the preview release](https://github.com/jasonlugo85/icarus-sky/releases/tag/v0.1.0-preview.1). The release includes verification commands, setup instructions, and optional integration requirements.

1. On Windows 11 x64, verify the checksum and extract the full ZIP to a local folder. The app needs Windows PowerShell 5.1, 64-bit Python 3.11 or later with Tkinter, and the Microsoft Edge WebView2 Runtime.
2. Open `IcarusSky` and run `Start-Demo.cmd` to try the app with fictional data.
3. To monitor your home network, connect to the Wi-Fi you manage, run `Start-IcarusSky.cmd`, and select **Set home Wi-Fi** to review and approve its baseline.

See the README inside the ZIP for operating details. Optional DNS and Docker integrations require separate local setup.

## Report a problem

Include your Windows version, whether you used demo or live mode, and the steps to reproduce the problem. Remove network names, addresses, browsing history, credentials, and personal paths before sharing screenshots or logs. [GitHub Issues](https://github.com/jasonlugo85/icarus-sky/issues)
