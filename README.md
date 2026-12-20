# Icarus Sky

Icarus Sky helps you answer “Which devices has my Windows PC detected on my home Wi-Fi?” and “What’s changed since my last check?” Try adding a tablet to the fictional network in the browser demo. No installation or account is needed for the demo.

**[Get free Icarus Sky for Windows](https://c4industries26.com/#download)** · [Try the browser demo](https://c4industries26.com/demo/) · [Already bought Icarus Pro?](https://c4industries26.com/guides/windows/#pro-setup)

On a **Windows 11 x64** PC, use the free download button, then [check the file in your browser](https://c4industries26.com/guides/windows/#verify). You only need one download. There are no commands to type. Sky is free and needs no activation code.

**Signed Preview 12 is available for Sky and Pro.** C4 Industries 26 LLC signed the Windows installers and uninstallers for both editions. This release replaces the earlier unsigned Sky Preview 12 download. Existing Pro customers can use their original Payhip receipt and activation code.

**Check the publisher before installing.** Extract the ZIP first if you chose that option. Right-click the installer and open **Properties → Digital Signatures**. Select **C4 Industries 26 LLC**, choose **Details**, and look for “This digital signature is OK.” Stop if the signature is missing or invalid, the publisher differs, or Windows blocks setup. Leave Windows protections on.

Setup includes the components the app needs. You can keep Chrome as your default browser. [Windows requirements and setup help](https://c4industries26.com/guides/windows/)

[![Icarus Sky Preview 10 dashboard with fictional Wi-Fi devices and network changes](docs/assets/dashboard-preview10.jpg)](https://jasonlugo85.github.io/icarus-sky/demo/)

## Try Activity Lab

The free Windows app includes Activity Lab, introduced in Preview 11. [Run the fictional browser experiment](https://jasonlugo85.github.io/icarus-sky/demo/#activity-lab) to compare a laptop before, during and after a video. Turn off DNS estimates and repeat the experiment. Switch to the TV to see how little an online status can tell you.

In the free Windows desktop monitor, open **Activity Lab → This PC** to check Wi-Fi rates and app connection counts. **Pin reading** holds one sample on screen. In **Run a comparison**, start with **Replay example**, then repeat one task on your own PC.

The Wi-Fi meter covers this PC, including local traffic. An open app connection and a simultaneous lookup alone cannot identify which app requested a domain. Review reports only for your own devices or with permission. [Read the Activity Lab guide](https://jasonlugo85.github.io/icarus-sky/guides/windows/#activity-lab)

## Verify the Windows download

1. Open [Check your download](https://c4industries26.com/guides/windows/#verify) in Chrome or Edge. Select the file you just saved in **Downloads**. Skip the separate `.sha256` files.
2. Look for a match for your edition and version. The check runs on your device. It compares your file with the published copy and cannot confirm who published it or scan it for malware.
3. If the check fails or shows the wrong edition, leave the file closed. Get a fresh copy from the free download page or your original Payhip receipt for Pro. [Get help](https://c4industries26.com/about/#orders)

[Preview 12 release notes](https://github.com/jasonlugo85/icarus-sky/releases/tag/v0.1.0-preview.12.signed) · [Repository tags](https://github.com/jasonlugo85/icarus-sky/tags)

## Try Demo mode

[Open the browser demo](https://jasonlugo85.github.io/icarus-sky/demo/) in Google Chrome or Microsoft Edge. Use **Monitor** to add fictional devices and generate DNS requests, **Respond** to investigate a router change, and **Learn** to practice recording your findings. Follow these steps to try the Windows app’s Demo mode.

1. After [checking the download](#verify-the-windows-download), find your file in **Downloads**. For **Icarus-Sky-Setup.exe**, double-click the file. For the **Sky ZIP**, right-click it, choose **Extract All**, and open **Install Icarus Sky.exe** in the new folder.
2. Choose a setup language and follow the prompts.
3. Leave **Open the demo when I finish** selected and click **Finish**. Open **Learn → DNS recovery** to practice comparing a tablet’s DNS lookups before and after a simulated router change.
4. Select **Monitor** to return to the dashboard, then open **Network** to check devices or Live DNS.

## Monitor your home Wi‑Fi

Close Demo and open **Icarus Sky (Setup Preview)** from the Windows Start menu. Choose **Set home Wi-Fi** to review and approve the baseline for the network you manage. **Network → Live DNS → Set up Live DNS** offers a PC-only trial, setup for home devices, and a connection to an existing local AdGuard Home resolver. Live DNS shows domain lookups from clients using the resolver. [Windows setup guide](https://jasonlugo85.github.io/icarus-sky/guides/windows/)

Open **Network → Live DNS → Device coverage** to verify a second device. First run the generated lookup with the listed resolver specified. Then run the new lookup using the device's normal DNS settings. The coverage table records the result and the time of the test. Follow the [Windows and Linux computer steps](https://jasonlugo85.github.io/icarus-sky/guides/windows/#second-computer) or the [Android steps](https://jasonlugo85.github.io/icarus-sky/guides/android/).

In Icarus Pro, select a row in **Device coverage** to view its **Coverage receipt**. Copy or save the receipt to share the status, scope, and any recorded observation or expiry times. The export leaves out device identifiers, DNS history, and raw logs. [Try a fictional sample receipt](https://jasonlugo85.github.io/icarus-sky/coverage/#receipt)

Preview 4 passed both lookups on a physical Android phone connected to Xfinity Wi-Fi. The isolated Windows test profile showed **Normal DNS verified** for the phone. See the release guide for the full test procedure and coverage limits. [Preview 4 setup and test results](https://github.com/jasonlugo85/icarus-sky/releases/tag/v0.1.0-preview.4)

## Free Icarus Sky and Icarus Pro

**Free Icarus Sky** includes Windows monitoring, Activity Lab, Demo mode, Learning Lab reports, and device-level Live DNS verification.

**Both editions** include Packet Viewer. Open a saved capture to inspect the headers of individual packets, the small pieces of data that devices exchange. [Inspect sample packets in the demo](https://jasonlugo85.github.io/icarus-sky/demo/#sample-packets)

**Icarus Pro Monthly** includes 90 days free (about three months) from signup, then renews automatically at **$4.99 USD per month until canceled**. Payhip requires payment details at signup. Cancel anytime under **Settings → Subscriptions** in Payhip. Cancel before the trial ends to avoid the first charge. Free Sky never starts a subscription. [Check enrollment status and membership details](https://c4industries26.com/#pro)

The monthly app adds Checkups to repeat a task after one day and one week. Members use the separate installer from their Payhip member area and enter a private code in **License** for the trial and each paid month.

**What can I do with Pro?**

- **DNS Receipt Comparison.** Compare two text receipts saved in Pro for the same device to see what changed between DNS checks.
- **Investigation Reports.** Review locally recorded findings from the last 24 hours, 7 days, or 30 days and export a redacted summary to share.
- **Review a network change.** Compare DNS evidence from the same device before and after a change. See what the later test confirmed, what to check again, and save a report with optional packet totals.
- **Capture Comparison.** Compare two saved captures to see which groups of connections appeared or disappeared and how their packet and byte counts changed.

**Already own a lifetime copy?** Keep your original activation code. You don’t need a subscription. Open the link in your Payhip receipt. Download only **Icarus-Pro-Preview-12-Signed.zip** and keep the page open for your activation code. [Check the ZIP](#verify-the-windows-download), right-click it and choose **Extract All**. Open **Install Icarus Pro.exe** in the new folder. After setup, open **License** in Pro, paste your code, choose **Activate** and look for **Activated**. [Step-by-step Pro setup](https://c4industries26.com/guides/windows/#pro-setup) · [Lifetime purchase refunds](https://c4industries26.com/about/#refunds)

## Help test the preview

Check your download, open Demo, and try **Learn → DNS recovery**. Share which step you reached. If you already use Live DNS, you can also check a second device you manage under **Network → Live DNS → Device coverage**. [Share Windows test results](https://github.com/jasonlugo85/icarus-sky/issues/new?template=windows-preview.yml)

Keep public feedback free of Wi-Fi and device names, addresses, browsing history, credentials, personal paths, and full logs. [Report a vulnerability privately](https://github.com/jasonlugo85/icarus-sky/security/advisories/new)
