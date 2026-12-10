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
            "PC-only trial passed",
            "The test reached the loopback resolver on this PC. To view requests from home devices, enable home-device access on the enrolled Private Wi-Fi and verify each device you manage."
        ],
        unverified: [
            "Device path unverified",
            "A running resolver makes a lookup possible. In Device coverage, run a direct test to check reachability and a normal DNS test to check which path the selected device’s lookup used."
        ],
        direct: [
            "Direct reachability confirmed",
            "The selected device’s test reached the resolver when you explicitly supplied its address. Run the normal DNS test to see whether the device’s lookup tool uses the resolver on its default path."
        ],
        normal: [
            "Normal DNS verified",
            "The matching request confirmed the selected device’s normal DNS test reached AdGuard Home at that time. Live DNS can show requests that arrive with that client address. Recheck after its connection or DNS settings change."
        ],
        gateway: [
            "Gateway attribution only",
            "The query log shows the router as the client. Treat those requests as gateway traffic. If the device can send DNS directly to the local resolver, run both tests again to see whether the log can identify it."
        ]
    };

    const dockerReadings = {
        desktop: [
            "Local engine checks available",
            "With the compatibility kit and a ready Linux-container engine, Icarus Sky can inspect its managed workloads and report their isolation test results."
        ],
        dedicated: [
            "Dedicated engine checks available",
            "With a ready WSL 2 engine, Icarus Sky can read the managed workloads’ isolation settings and verify its monitor. Open Containment to run or review the isolation check."
        ]
    };

    const sampleModes = {
        demo: {
            title: "Windows 11 desktop Demo",
            monitor: ["Fictional Windows readings", "The desktop Demo shows sample Wi-Fi, devices, and TCP peers. It runs without enrolling or changing the network."],
            dns: ["Sample DNS only", "Explore fictional domain requests and client information. To verify a home device, open the desktop app in live mode with AdGuard Home."],
            docker: ["Sample isolation state", "Use Demo to see how managed workload status is displayed. Live isolation checks require a configured local engine."],
            next: ["../guides/windows/", "Start the Windows Demo"]
        },
        browser: {
            title: "Browser product tour",
            monitor: ["Website samples", "Explore the Icarus Sky interface using fictional records. Monitoring Wi-Fi and this PC’s connections requires the Windows desktop app."],
            dns: ["Sample DNS only", "Try the DNS filter in the product tour. Live DNS uses the query log from a configured local resolver in the Windows app."],
            docker: ["Screenshot and explanation", "The Docker view shows the Windows interface with sample data. The desktop app runs the actual workload checks."],
            next: ["../#product", "Open the interactive product tour"]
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
            scope: "One device’s direct test to the configured resolver",
            observed: "2030-04-12 18:04",
            expires: "2030-04-12 18:19",
            limitation: "This confirms reachability for one direct lookup. Run a normal DNS test to check the device’s default path."
        },
        normal_verified: {
            status: "Normal DNS verified",
            scope: "One device’s normal DNS test",
            observed: "2030-04-12 18:05",
            expires: "2030-04-12 18:20",
            limitation: "This confirms one test lookup. Apps and browsers can use a different resolver."
        },
        expired: {
            status: "Retest required",
            scope: "An earlier normal DNS test",
            observed: "2030-04-12 17:25",
            expires: "2030-04-12 17:40 (passed)",
            limitation: "The evidence has expired. Run a new direct test, then a normal DNS test."
        },
        gateway_only: {
            status: "Gateway attribution only",
            scope: "Requests reported under the gateway",
            observed: "Not recorded",
            limitation: "The resolver saw the gateway as the client. The originating device is unknown."
        },
        no_evidence: {
            status: "No verification evidence",
            scope: "No verified device DNS path",
            observed: "Not recorded",
            limitation: "Run a direct test to check resolver reachability. Follow it with a normal DNS test."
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
