(() => {
    "use strict";

    const form = document.querySelector("[data-coverage-form]");
    const result = document.querySelector("[data-coverage-result]");
    const mode = document.getElementById("coverage-mode");
    const dns = document.getElementById("coverage-dns");
    const docker = document.getElementById("coverage-docker");
    const liveInputs = form.querySelector("[data-coverage-live-inputs]");
    const summary = result.querySelector("[data-coverage-summary]");
    const status = result.querySelector("[data-coverage-status]");
    const next = result.querySelector("[data-coverage-next]");
    const nextText = next.querySelector("[data-coverage-next-text]");
    const readings = Object.fromEntries(["monitor", "dns", "docker"].map(key => {
        const heading = result.querySelector(`[data-coverage-title="${key}"]`);
        const description = result.querySelector(`[data-coverage-detail="${key}"]`);
        return [key, { heading, description, defaultReading: [heading.textContent, description.textContent] }];
    }));

    const dnsReadings = {
        trial: [
            "The test worked on this PC",
            "AdGuard Home received the test request from this PC. To see requests from other devices, enable home-device access for your saved home Wi-Fi in Icarus Sky, then test each device you want to add."
        ],
        unverified: [
            "This device still needs a test",
            "Open Device coverage. First, test with the AdGuard Home address entered in your lookup tool. Then use the device’s usual DNS settings to see whether AdGuard Home receives that request too."
        ],
        direct: [
            "The device can reach AdGuard Home",
            "AdGuard Home received the test when you entered its address. Run the second test with the device’s usual DNS settings to see whether it sends requests there on its own."
        ],
        normal: [
            "Normal DNS verified",
            "AdGuard Home received a test sent using the device’s usual DNS settings. Live DNS can show requests that arrive under that device’s address. Test again if you change Wi-Fi or DNS settings."
        ],
        gateway: [
            "The router appears in the log",
            "AdGuard Home received the request under the router’s address. If you set up the device to send requests straight to AdGuard Home, repeat both tests to see whether the device appears by itself."
        ]
    };

    const dockerReadings = {
        desktop: [
            "Docker Desktop checks",
            "With the Icarus Sky compatibility kit and Docker Desktop set to run Linux containers, the Windows app can check the network and file settings of the containers it manages."
        ],
        dedicated: [
            "Checks in Icarus Sky’s dedicated engine",
            "When the dedicated engine is running in Windows Subsystem for Linux (WSL 2), open Containment to run the test and see how the managed container is separated from the network."
        ]
    };

    const sampleModes = {
        demo: {
            title: "Windows 11 desktop Demo",
            monitor: ["A sample home network", "The Windows Demo shows a fictional Wi-Fi network, device list, and open connections. It leaves your Wi-Fi settings alone."],
            dns: ["Sample DNS only", "Explore fictional domain requests and client information. To verify a home device, open the desktop app in live mode with AdGuard Home."],
            docker: ["Sample Docker results", "In Demo mode, you can see what a container check looks like. Start Docker and set it up in Icarus Sky to run the check on your PC."],
            next: ["../guides/windows/", "Start the Windows Demo"]
        },
        browser: {
            title: "Browser demo",
            monitor: ["A sample home network", "Add an iPad, Fire TV Stick, or another household device and mark it reviewed right in your browser. To see your own devices, use the Windows app."],
            dns: ["Sample address requests", "Choose a device and activity to generate sample DNS requests. Try the same activity with a different DNS route to see when a request appears in the log."],
            docker: ["Sample Docker checks", "Try the check with two fictional containers and compare the results. The Windows app runs the check on your PC once Docker is set up."],
            next: ["../demo/", "Try the browser demo"]
        }
    };

    function render(announce) {
        const selected = sampleModes[mode.value];
        liveInputs.disabled = Boolean(selected);
        summary.textContent = selected?.title ?? "Windows 11 live monitoring";

        const current = {
            monitor: selected?.monitor ?? readings.monitor.defaultReading,
            dns: selected?.dns ?? dnsReadings[dns.value] ?? readings.dns.defaultReading,
            docker: selected?.docker ?? dockerReadings[docker.value] ?? readings.docker.defaultReading
        };
        for (const [key, [title, detail]] of Object.entries(current)) {
            readings[key].heading.textContent = title;
            readings[key].description.textContent = detail;
        }

        const [nextUrl, nextLabel] = selected?.next ?? ["../guides/windows/", "Open the Windows setup guide"];
        next.setAttribute("href", nextUrl);
        nextText.textContent = nextLabel;
        if (announce) {
            status.textContent = `${summary.textContent}. ${current.dns[0]}. ${current.docker[0]}.`;
        }
    }

    form.addEventListener("change", () => render(true));
    form.addEventListener("reset", () => window.requestAnimationFrame(() => render(true)));
    form.addEventListener("submit", event => event.preventDefault());
    render(false);
    form.hidden = false;

    const receipt = document.querySelector("[data-coverage-receipt]");
    const scenario = receipt.querySelector("#receipt-scenario");
    const download = receipt.querySelector("[data-receipt-download]");
    const expiryRow = receipt.querySelector("[data-receipt-expiry-row]");
    const announcement = receipt.querySelector("[data-receipt-announcement]");
    const receiptFields = Object.fromEntries(["status", "scope", "observed", "expires", "limitation"]
        .map(key => [key, receipt.querySelector(`[data-receipt-${key}]`)]));
    const samples = {
        direct_only: {
            status: "Direct lookup verified",
            scope: "One test sent straight to AdGuard Home",
            observed: "2030-04-12 18:04",
            expires: "2030-04-12 18:19",
            limitation: "AdGuard Home received one request when you entered its address. Repeat the test with the device’s usual DNS settings."
        },
        normal_verified: {
            status: "Normal DNS verified",
            scope: "One device’s normal DNS test",
            observed: "2030-04-12 18:05",
            expires: "2030-04-12 18:20",
            limitation: "This confirms one test lookup. Other apps and browsers may send requests to a different DNS service."
        },
        expired: {
            status: "Retest required",
            scope: "An earlier normal DNS test",
            observed: "2030-04-12 17:25",
            expires: "2030-04-12 17:40 (passed)",
            limitation: "The test result has expired. Run a new test with the AdGuard Home address, then another with the device’s usual DNS settings."
        },
        gateway_only: {
            status: "The router appears in the log",
            scope: "Requests recorded under the router’s address",
            observed: "Not recorded",
            limitation: "AdGuard Home recorded the router’s address. The log cannot tell you which device sent the request."
        },
        no_evidence: {
            status: "No matching request recorded",
            scope: "No successful test for this device",
            observed: "Not recorded",
            limitation: "Run a test with the AdGuard Home address, then another with the device’s usual DNS settings."
        }
    };

    function renderReceipt(announce) {
        const sample = Object.hasOwn(samples, scenario.value) ? samples[scenario.value] : samples.no_evidence;
        for (const [key, element] of Object.entries(receiptFields)) {
            element.textContent = sample[key] ?? "";
        }
        expiryRow.hidden = !sample.expires;

        const lines = [
            "Icarus Sky · DNS coverage receipt",
            "Mode: Fictional sample",
            `Status: ${sample.status}`,
            `Scope: ${sample.scope}`,
            `Observed (UTC): ${sample.observed}`
        ];
        if (sample.expires) lines.push(`Expires (UTC): ${sample.expires}`);
        lines.push(`Limitation / next check: ${sample.limitation}`);
        download.href = "data:text/plain;charset=utf-8," + encodeURIComponent(lines.join("\r\n") + "\r\n");
        if (announce) announcement.textContent = `${sample.status}. ${sample.limitation}`;
    }

    scenario.addEventListener("change", () => renderReceipt(true));
    renderReceipt(false);
    receipt.querySelector("[data-receipt-controls]").hidden = false;
})();
