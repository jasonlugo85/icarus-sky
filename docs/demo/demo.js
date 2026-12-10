(() => {
    "use strict";

    const demo = document.querySelector(".demo-console");
    const find = (name) => demo.querySelector(`[data-demo-${name}]`);
    const tabList = find("tabs");
    const tabs = [...tabList.querySelectorAll("[role='tab']")];
    const tabPanels = tabs.map((tab) => document.getElementById(tab.getAttribute("aria-controls")));
    const narrow = window.matchMedia("(max-width: 47rem)");
    const announcement = find("announcement");
    const reset = find("reset");
    const walkthroughControls = document.querySelector("[data-demo-walkthrough-controls]");
    const walkthroughNext = walkthroughControls.querySelector("[data-demo-walkthrough-next]");
    const walkthroughProgress = walkthroughControls.querySelector("[data-demo-walkthrough-progress]");

    const baseDevices = [
        { id: "laptop", name: "Demo laptop", kind: "Computer", requests: ["news.example", "updates.example"] },
        { id: "phone", name: "Demo phone", kind: "Phone", requests: ["weather.example", "sync.example"] },
        { id: "tablet", name: "Guest tablet", kind: "Tablet", requests: [] },
        { id: "speaker", name: "Living room speaker", kind: "Speaker", requests: [] },
    ];
    const guest = { id: "guest", name: "Guest phone", kind: "Phone", requests: [] };
    const scenarios = {
        limited: {
            label: "Passed",
            detail: "Passed. This sample container shares no port with the PC.",
            port: "No port shared with the PC.",
        },
        exposed: {
            label: "Needs review",
            detail: "Needs review. This sample shares a port with the PC. Check whether other devices should be able to connect.",
            port: "Other devices can connect if the firewall allows it.",
        },
    };
    const dnsExamplesViewed = new Set();
    const dockerExamplesChecked = new Set();
    let guestReview = null;
    let dockerResult = null;

    const simulate = find("simulate");
    const review = find("review");
    const deviceFeedback = find("device-feedback");
    const dnsFilter = find("dns-device");
    const dockerScenario = find("docker-scenario");

    function make(tag, text, className = "") {
        const item = document.createElement(tag);
        item.textContent = text;
        item.className = className;
        return item;
    }

    function row(values) {
        const entry = document.createElement("tr");
        entry.append(...values.map((value) => make("td", value)));
        return entry;
    }

    function getDevices() {
        return guestReview ? [...baseDevices, guest] : baseDevices;
    }

    function renderOverview() {
        const devices = getDevices();
        find("device-count").textContent = devices.length;
        find("dns-count").textContent = `${devices.filter((device) => device.requests.length).length} of ${devices.length}`;
        find("docker-status").textContent = dockerResult?.label ?? "Check ready";
        const label = find("finding-label");
        label.classList.toggle("is-positive", guestReview === "Reviewed");
        if (guestReview) {
            label.textContent = guestReview;
            find("finding").textContent = `Guest phone appeared on the sample network. Its status is ${guestReview.toLowerCase()}.`;
        } else {
            label.textContent = "Coverage gap";
            find("finding").textContent = "Guest tablet has no sample requests in AdGuard Home.";
        }
    }

    function renderDevices() {
        const rows = getDevices().map((device) => {
            const status = device.id === guest.id ? guestReview : "Reviewed";
            const entry = row([device.name, device.kind, status]);
            entry.classList.toggle("is-needs-review", status === "Needs review");
            return entry;
        });
        find("devices").replaceChildren(...rows);
        simulate.disabled = Boolean(guestReview);
        review.hidden = guestReview !== "Needs review";
        if (guestReview === "Needs review") {
            deviceFeedback.textContent = "Guest phone appeared on the sample network and needs review.";
        } else if (guestReview === "Reviewed") {
            deviceFeedback.textContent = "Guest phone is marked reviewed.";
        } else {
            deviceFeedback.textContent = "Four devices have already been reviewed.";
        }
    }

    function renderRequests() {
        const devices = getDevices();
        const shown = devices.find((device) => device.id === dnsFilter.value);
        const requests = (shown ? [shown] : devices).flatMap((device) => device.requests.map((domain) => {
            const entry = row([device.name, ""]);
            entry.cells[1].append(make("code", domain));
            return entry;
        }));
        find("requests").replaceChildren(...requests);
        const empty = find("empty-dns");
        empty.textContent = shown ? `No sample DNS requests for ${shown.name}.` : "No sample DNS requests.";
        empty.hidden = requests.length !== 0;
        find("dns-results").hidden = !requests.length;
        return empty.hidden ? `${requests.length} sample DNS requests shown.` : empty.textContent;
    }

    function renderCoverage() {
        const devices = getDevices();
        const current = dnsFilter.value;
        find("coverage").replaceChildren(...devices.map((device) => {
            const entry = document.createElement("li");
            const reporting = device.requests.length > 0;
            const badge = make("span", reporting ? "Requests recorded" : "No sample requests", "demo-pill");
            badge.classList.toggle("is-positive", reporting);
            entry.append(make("span", device.name), badge);
            return entry;
        }));
        dnsFilter.replaceChildren(new Option("All devices", "all"), ...devices.map((device) => new Option(device.name, device.id)));
        dnsFilter.value = devices.some((device) => device.id === current) ? current : "all";
        renderRequests();
    }

    function renderDocker() {
        find("docker-feedback").textContent = dockerResult?.detail ?? "Choose a container and run the sample check.";
        find("docker-details").hidden = !dockerResult;
        find("docker-rows").replaceChildren(...(dockerResult ? [
            row(["Shared port", dockerResult.port]),
            row(["Program account", "The program runs without administrator rights inside the container."]),
            row(["File changes", "The program can read the container’s files. It can’t change them."]),
        ] : []));
    }

    function showTab(index, moveFocus = false) {
        tabs.forEach((tab, position) => {
            const active = position === index;
            tab.tabIndex = active ? 0 : -1;
            tab.setAttribute("aria-selected", String(active));
            tabPanels[position].hidden = !active;
        });
        if (moveFocus) tabs[index].focus();
    }

    function walkthroughSteps() {
        return [
            guestReview === "Reviewed",
            dnsExamplesViewed.has("laptop") && dnsExamplesViewed.has("tablet"),
            dockerExamplesChecked.has("limited") && dockerExamplesChecked.has("exposed"),
        ];
    }

    function renderWalkthrough() {
        const steps = walkthroughSteps();
        const nextStep = steps.indexOf(false);
        const labels = ["Start walkthrough", "Next: DNS coverage", "Next: Docker isolation"];
        walkthroughProgress.textContent = `${steps.filter(Boolean).length} of ${steps.length} tasks complete`;
        walkthroughNext.textContent = labels[nextStep] ?? "Review the sample network";
    }

    walkthroughNext.addEventListener("click", () => {
        const step = walkthroughSteps().indexOf(false);
        showTab(step + 1, true);
    });

    function updateOrientation() {
        tabList.setAttribute("aria-orientation", narrow.matches ? "horizontal" : "vertical");
    }

    tabs.forEach((tab, index) => {
        tab.addEventListener("click", () => showTab(index));
        tab.addEventListener("keydown", (event) => {
            const next = narrow.matches ? "ArrowRight" : "ArrowDown";
            const previous = narrow.matches ? "ArrowLeft" : "ArrowUp";
            const nextIndex = {
                [next]: (index + 1) % tabs.length,
                [previous]: (index + tabs.length - 1) % tabs.length,
                Home: 0,
                End: tabs.length - 1,
            }[event.key];
            if (!Number.isInteger(nextIndex)) return;
            event.preventDefault();
            showTab(nextIndex, true);
        });
    });
    narrow.addEventListener("change", updateOrientation);

    simulate.addEventListener("click", () => {
        if (guestReview) return;
        guestReview = "Needs review";
        renderDevices();
        renderCoverage();
        renderOverview();
        review.focus();
        announcement.textContent = deviceFeedback.textContent;
    });
    review.addEventListener("click", () => {
        if (guestReview !== "Needs review") return;
        guestReview = "Reviewed";
        renderDevices();
        renderOverview();
        renderWalkthrough();
        deviceFeedback.tabIndex = -1;
        deviceFeedback.focus();
        announcement.textContent = `${deviceFeedback.textContent} ${walkthroughProgress.textContent}.`;
    });
    dnsFilter.addEventListener("change", () => {
        dnsExamplesViewed.add(dnsFilter.value);
        const feedback = renderRequests();
        renderWalkthrough();
        announcement.textContent = `${feedback} ${walkthroughProgress.textContent}.`;
    });

    dockerScenario.addEventListener("change", () => {
        dockerResult = null;
        renderDocker();
        renderOverview();
    });
    find("docker-check").addEventListener("click", () => {
        const scenario = dockerScenario.value;
        dockerResult = scenarios[scenario];
        dockerExamplesChecked.add(scenario);
        renderDocker();
        renderOverview();
        renderWalkthrough();
        announcement.textContent = `${dockerResult.detail} ${walkthroughProgress.textContent}.`;
    });

    function resetDemo() {
        guestReview = null;
        dockerResult = null;
        dnsExamplesViewed.clear();
        dockerExamplesChecked.clear();
        dnsFilter.value = "all";
        dockerScenario.value = "limited";
        renderDevices();
        renderCoverage();
        renderDocker();
        renderOverview();
        renderWalkthrough();
        showTab(0);
    }

    reset.addEventListener("click", () => {
        resetDemo();
        announcement.textContent = "Demo reset to the original sample network.";
    });
    resetDemo();
    updateOrientation();
    walkthroughControls.hidden = false;
    tabList.hidden = false;
    reset.hidden = false;
})();
