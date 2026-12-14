import { catalog, routes, dockerExamples } from "./household.js";

const find = (name) => document.querySelector(`[data-demo-${name}]`);
const tabs = [...find("tabs").querySelectorAll("[role='tab']")];
const panels = tabs.map((tab) => document.getElementById(tab.getAttribute("aria-controls")));
const narrow = window.matchMedia("(max-width: 47rem)");
const announcement = find("announcement");
const deviceType = find("device-type");
const deviceList = find("devices");
const source = find("source");
const activity = find("activity");
const route = find("dns-route");
const deviceFilter = find("dns-device");
const resultFilter = find("dns-result");
const search = find("dns-search");
const dockerScenario = find("docker-scenario");
const walkthroughNext = find("walkthrough-next");
const stepItems = [...find("steps").children];

const sampleStart = Date.UTC(2030, 0, 1, 10, 15);
const maxDevices = 18;
const maxRequests = 40;
const starterTypes = ["laptop", "android", "speaker"];
const router = { id: "home-router", name: "Home router", address: "192.0.2.1" };
let devices;
let requests;
let dockerChecks;
let lastFinding;
let lastDocker;
let sampleSecond;
let lastDirect;
let compared;
let routesByActivity;
let recentRuns;

function make(tag, value, className) {
    const element = document.createElement(tag);
    if (value) element.textContent = value;
    if (className) element.className = className;
    return element;
}

function pill(label, positive) {
    const badge = make("span", label, "demo-pill");
    badge.classList.toggle("is-positive", positive);
    return badge;
}

function row(cells) {
    const item = make("tr");
    for (const content of cells) {
        const cell = make("td");
        cell.append(content);
        item.append(cell);
    }
    return item;
}

function options(select, entries, selected) {
    select.replaceChildren(...entries.map(([value, label]) => new Option(label, value)));
    if (entries.some(([value]) => value === selected)) select.value = selected;
}

function newDevice(type, starter = false) {
    const { name, type: category } = catalog[type];
    const count = devices.filter((device) => device.type === type).length + 1;
    const index = devices.length + 1;
    return {
        id: `${type}-${index}`,
        type,
        category,
        name: count === 1 ? name : `${name} ${count}`,
        address: `192.0.2.${index + 10}`,
        starter,
        reviewed: starter,
    };
}

function renderDevices() {
    const rows = [...devices].reverse().map((device) => {
        const item = make("li", "", "demo-device");
        const name = make("div", "", "demo-device-name");
        name.append(make("strong", device.name, "demo-device-title"));
        const info = make("span", `${device.category} · `, "demo-device-meta");
        info.append(make("code", device.address));
        name.append(info);
        const actions = make("div", "", "demo-device-actions");
        if (!device.reviewed) {
            const review = make("button", "Mark reviewed", "demo-action");
            review.type = "button";
            review.dataset.demoReview = device.id;
            review.setAttribute("aria-label", `Mark reviewed: ${device.name}`);
            actions.append(review);
        }
        const use = make("button", "Use in Live DNS", "demo-action");
        use.type = "button";
        use.dataset.demoUseDevice = device.id;
        use.setAttribute("aria-label", `Use in Live DNS: ${device.name}`);
        actions.append(use);
        item.append(name, pill(device.reviewed ? "Reviewed" : "New device", device.reviewed), actions);
        return item;
    });
    deviceList.replaceChildren(...rows);
    find("simulate").disabled = devices.length >= maxDevices;
}

function renderActivities() {
    const device = devices.find(({ id }) => id === source.value);
    const choices = catalog[device.type].activities;
    options(activity, choices.map(({ name }, index) => [String(index), name]));
}

function renderDeviceChoices(preferred = source.value) {
    const entries = devices.map(({ id, name }) => [id, name]);
    options(source, entries, preferred);
    options(deviceFilter, [["all", "All devices"], ...entries, [router.id, router.name]], deviceFilter.value);
    renderActivities();
}

function renderOverview() {
    const loggedDevices = new Set(requests.filter(({ client }) => client.id !== router.id).map(({ client }) => client.id));
    find("device-count").textContent = devices.length;
    find("dns-count").textContent = `${loggedDevices.size} of ${devices.length}`;
    find("docker-status").textContent = lastDocker?.label ?? "Check ready";
    const label = find("finding-label");
    label.textContent = lastFinding ? (lastFinding.reviewed ? "Reviewed" : "New device") : "Ready to explore";
    label.classList.toggle("is-positive", Boolean(lastFinding?.reviewed));
    find("finding").textContent = lastFinding
        ? `${lastFinding.name} appeared on the sample Wi-Fi at ${lastFinding.address}.`
        : "Add a device to see a new-device finding here.";
}

function renderLog() {
    const term = search.value.trim().toLowerCase();
    const rows = requests.filter(({ domain, client, outcome }) =>
        (deviceFilter.value === "all" || deviceFilter.value === client.id)
        && (resultFilter.value === "all" || resultFilter.value === outcome)
        && domain.includes(term));
    find("requests").replaceChildren(...rows.map(({ domain, client, outcome, time }) => {
        const domainCell = make("div", "", "demo-log-domain");
        const domainName = make("code");
        const [first, ...labels] = domain.split(".");
        domainName.append(first);
        for (const label of labels) domainName.append(".", make("wbr"), label);
        domainCell.append(domainName, make("span", `Sample time ${time}`, "demo-log-time"));
        const clientCell = make("div", client.name);
        clientCell.append(make("code", client.address, "demo-log-time"));
        const result = outcome === "blocked" ? "Blocked" : "Allowed";
        return row([domainCell, clientCell, pill(result, outcome === "allowed")]);
    }));
    const empty = find("empty-dns");
    empty.textContent = requests.length
        ? "No requests match these filters. Try All devices, Any result, or a shorter name."
        : "No sample DNS requests yet.";
    empty.hidden = rows.length > 0;
    find("dns-results").hidden = rows.length === 0;
    const count = `Showing ${rows.length} of ${requests.length} recent sample requests.`;
    find("log-count").textContent = count;
    return rows.length ? count : empty.textContent;
}

function focusTab(index, destination = "heading", notify = true) {
    if (panels[index].id === "demo-dns") showDeviceCoverage(false);
    tabs.forEach((tab, position) => {
        const active = position === index;
        tab.tabIndex = active ? 0 : -1;
        tab.setAttribute("aria-selected", String(active));
        panels[position].hidden = !active;
    });
    if (notify) panels[index].dispatchEvent(new Event("demo-panel-change", { bubbles: true }));
    if (destination === "tab") tabs[index].focus();
    if (destination === "heading") panels[index].querySelector("h2").focus();
}

function showDeviceCoverage(visible, moveFocus = false) {
    find("dns-lookups").hidden = visible;
    find("coverage-panel").hidden = !visible;
    if (visible) {
        const sources = new Set(requests.map(({ client }) => client.id));
        find("coverage-rows").replaceChildren(...devices.map(device => row([
            make("code", device.address),
            sources.has(device.id) ? "DNS source seen · not tested" : "Windows neighbor · not tested",
            "—",
        ])));
    }
    if (moveFocus) {
        (visible ? document.getElementById("demo-device-coverage-title") : find("open-coverage")).focus();
    }
}

find("open-coverage").addEventListener("click", () => showDeviceCoverage(true, true));
find("back-lookups").addEventListener("click", () => showDeviceCoverage(false, true));

function nextRoute() {
    focusTab(2, null);
    if (lastDirect) {
        source.value = lastDirect.deviceId;
        renderActivities();
        activity.value = lastDirect.actionId;
    }
    route.value = "router";
    route.focus();
    announcement.textContent = "Try generating the same activity with the router forwarding the request.";
}

function progress() {
    return [
        devices.some(({ starter, reviewed }) => !starter && reviewed),
        Boolean(lastDirect),
        compared,
        dockerChecks.size === Object.keys(dockerExamples).length,
    ];
}

function renderProgress() {
    const steps = progress();
    const next = steps.indexOf(false);
    find("walkthrough-progress").textContent = `${steps.filter(Boolean).length} of ${steps.length} tasks complete`;
    walkthroughNext.textContent = [
        "Start walkthrough", "Next: Make a DNS request", "Next: Try another DNS route", "Try the optional Docker check",
    ][next] ?? "Review the sample network";
    stepItems.forEach((item, index) => {
        item.classList.toggle("is-complete", steps[index]);
        if (index === next) item.setAttribute("aria-current", "step");
        else item.removeAttribute("aria-current");
    });
    find("device-next").hidden = !steps[0];
    find("route-next").hidden = !steps[1] || steps[2];
    find("docker-next").hidden = !steps[2];
}

walkthroughNext.addEventListener("click", () => {
    const next = progress().indexOf(false);
    if (next === 2) nextRoute();
    else focusTab([1, 2, 2, 3][next] ?? 0);
});
document.querySelectorAll("[data-demo-panel-next]").forEach((button) => {
    button.addEventListener("click", () => {
        const next = button.dataset.demoPanelNext;
        if (next === "route") nextRoute();
        else focusTab(next === "dns" ? 2 : 3);
    });
});

function updateOrientation() {
    find("tabs").setAttribute("aria-orientation", narrow.matches ? "horizontal" : "vertical");
}

tabs.forEach((tab, index) => {
    // The outer navigation has already resolved the URL, including anchors inside a panel.
    tab.addEventListener("demo-activate", () => focusTab(index, null, false));
    tab.addEventListener("click", () => focusTab(index, null));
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
        focusTab(nextIndex, "tab");
    });
});
narrow.addEventListener("change", updateOrientation);

function addDevice(event) {
    event.preventDefault();
    if (!Object.hasOwn(catalog, deviceType.value) || devices.length >= maxDevices) return;
    const device = newDevice(deviceType.value);
    devices.push(device);
    lastFinding = device;
    renderDevices();
    renderDeviceChoices(device.id);
    renderOverview();
    const limit = devices.length === maxDevices ? " The sample list is full. Reset the demo to start over." : "";
    const feedback = `${device.name} appeared at ${device.address}.${limit}`;
    find("device-feedback").textContent = feedback;
    announcement.textContent = feedback;
}

find("device-form").addEventListener("submit", addDevice);
deviceList.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    const id = button.dataset.demoReview ?? button.dataset.demoUseDevice;
    const device = devices.find((entry) => entry.id === id);
    if (!device) return;
    source.value = device.id;
    renderActivities();
    if (button.dataset.demoUseDevice) {
        focusTab(2);
        return;
    }
    device.reviewed = true;
    lastFinding = device;
    renderDevices();
    renderOverview();
    renderProgress();
    const feedback = `${device.name} marked reviewed. You can now try its activity in Live DNS.`;
    find("device-feedback").textContent = feedback;
    announcement.textContent = feedback;
    deviceList.querySelector(`[data-demo-use-device="${device.id}"]`).focus();
});

function filterTo(client) {
    deviceFilter.value = client.id;
    resultFilter.value = "all";
    search.value = "";
}

function recordRun(device, action, routeId, count, client) {
    const key = `${device.id}:${activity.value}`;
    const tried = routesByActivity.get(key) ?? new Set();
    tried.add(routeId);
    routesByActivity.set(key, tried);
    if (routeId === "adguard") lastDirect = { deviceId: device.id, actionId: activity.value };
    if (tried.has("adguard") && tried.size > 1) compared = true;

    const result = count ? `${count} under ${client.name}` : "No new log entries";
    recentRuns.unshift({ title: `${device.name} · ${action.name}`, detail: `${routes[routeId].label} · ${result}` });
    recentRuns.length = Math.min(recentRuns.length, 4);
    find("run-list").replaceChildren(...recentRuns.map(({ title, detail }) => {
        const entry = make("li");
        entry.append(make("strong", title), make("span", detail));
        return entry;
    }));
    find("run-history").hidden = recentRuns.length < 2;
}

function generate(event) {
    event.preventDefault();
    const device = devices.find(({ id }) => id === source.value);
    if (!device || !Object.hasOwn(routes, route.value)) return;
    const action = catalog[device.type].activities[Number(activity.value)];
    if (!activity.value || !action) return;
    const selectedRoute = routes[route.value];
    const reachesAdGuard = route.value === "adguard" || route.value === "router";
    const client = route.value === "router" ? router : device;
    if (reachesAdGuard) {
        for (const domain of action.domains) {
            sampleSecond += 1;
            const time = new Date(sampleStart + sampleSecond * 1000).toISOString().slice(11, 19);
            const outcome = action.blocked === domain ? "blocked" : "allowed";
            requests.unshift({ client, domain, outcome, time });
        }
        requests = requests.slice(0, maxRequests);
    }
    const count = reachesAdGuard ? action.domains.length : 0;
    recordRun(device, action, route.value, count, client);
    const countLabel = count === 1 ? "1 request" : `${count} requests`;
    const feedback = count
        ? `AdGuard Home recorded ${countLabel} under ${client.name}.${action.blocked ? " One matched the sample blocking rule." : ""}`
        : `No new requests appeared for ${device.name}. Earlier entries stay in the log.`;
    find("dns-feedback").textContent = feedback;
    find("path-activity").textContent = `${device.name} · ${action.name}`;
    find("path-route").textContent = selectedRoute.via;
    find("path-result").textContent = selectedRoute.result;
    find("dns-path").hidden = false;
    filterTo(client);
    renderLog();
    renderOverview();
    renderProgress();
    announcement.textContent = `${feedback} ${selectedRoute.result}`;
}

source.addEventListener("change", renderActivities);
find("request-form").addEventListener("submit", generate);
for (const filter of [deviceFilter, resultFilter]) {
    filter.addEventListener("change", () => { announcement.textContent = renderLog(); });
}
search.addEventListener("input", () => { announcement.textContent = renderLog(); });

function renderDocker() {
    find("docker-feedback").textContent = lastDocker?.detail ?? "Choose a container and run the sample check.";
    find("docker-details").hidden = !lastDocker;
    find("docker-rows").replaceChildren(...(lastDocker ? [
        row(["Shared port", lastDocker.port]),
        row(["Program account", "The program runs without administrator rights inside the container."]),
        row(["File changes", "The program can read the container’s files. It can’t change them."]),
    ] : []));
}

dockerScenario.addEventListener("change", () => {
    lastDocker = null;
    renderDocker();
    renderOverview();
});
find("docker-check").addEventListener("click", () => {
    const scenario = dockerScenario.value;
    if (!Object.hasOwn(dockerExamples, scenario)) return;
    lastDocker = dockerExamples[scenario];
    dockerChecks.add(scenario);
    renderDocker();
    renderOverview();
    renderProgress();
    announcement.textContent = `${lastDocker.detail} ${find("walkthrough-progress").textContent}.`;
});

function resetDemo() {
    devices = [];
    starterTypes.forEach((type) => devices.push(newDevice(type, true)));
    requests = [];
    dockerChecks = new Set();
    lastFinding = null;
    lastDocker = null;
    sampleSecond = 0;
    lastDirect = null;
    compared = false;
    routesByActivity = new Map();
    recentRuns = [];
    showDeviceCoverage(false);
    deviceType.value = "ipad";
    route.value = "adguard";
    dockerScenario.value = "limited";
    filterTo({ id: "all" });
    find("device-feedback").textContent = "Add a device or use one already on the sample network.";
    find("dns-feedback").textContent = "Choose a device and activity, then generate sample requests.";
    find("dns-path").hidden = true;
    find("run-history").hidden = true;
    find("run-history").open = false;
    find("run-list").replaceChildren();
    renderDevices();
    renderDeviceChoices(devices[0].id);
    renderLog();
    renderDocker();
    renderOverview();
    renderProgress();
    focusTab(0, null, false);
}

find("reset").addEventListener("click", () => {
    resetDemo();
    proChangeSelect.value = "normal";
    renderProChange();
    document.querySelector(".demo-pro-report").open = false;
    announcement.textContent = "Demo reset to the original sample network.";
});
options(deviceType, Object.entries(catalog).map(([id, { name }]) => [id, name]));
options(route, Object.entries(routes).map(([id, { label }]) => [id, label]));
resetDemo();
updateOrientation();
find("walkthrough-controls").hidden = false;
find("walkthrough-controls").closest(".demo-walkthrough").hidden = false;
find("tabs").hidden = false;
find("reset").hidden = false;

function revealSamplePackets() {
    if (window.location.hash !== "#sample-packets") return;
    const example = document.getElementById("sample-packets");
    focusTab(panels.indexOf(example.closest("[role='tabpanel']")), null, false);
    example.focus({ preventScroll: true });
    example.scrollIntoView();
}

window.addEventListener("hashchange", revealSamplePackets);
document.querySelector('a[href="#sample-packets"]').addEventListener("click", revealSamplePackets);
revealSamplePackets();

const proChangeResults = {
    normal: {
        time: "After · 18:32 UTC",
        reading: "Normal DNS verified",
        title: "One normal lookup was confirmed",
        why: "At 18:32 UTC, AdGuard Home recorded one lookup from the laptop using its usual DNS settings. This covers that test and time.",
        next: "Run the test again if the laptop’s DNS settings or network change.",
        report: "After, 18:32 UTC. Normal DNS verified for one lookup.",
    },
    direct: {
        time: "After · 18:32 UTC",
        reading: "Direct lookup verified",
        title: "The laptop could reach the resolver",
        why: "A lookup reached AdGuard Home when you entered its address. The laptop’s usual DNS path still needs a check.",
        next: "Run the default DNS test on the same laptop and leave the DNS server field blank.",
        report: "After, 18:32 UTC. Direct lookup verified. Default DNS test still needed.",
    },
    gateway: {
        time: "After · 18:32 UTC",
        reading: "Router shown as the source",
        title: "Only the router was identified",
        why: "AdGuard Home recorded the router as the source. The laptop’s usual DNS path is still unverified.",
        next: "Repeat both tests from the laptop. Check whether the resolver records the laptop as the source.",
        report: "After, 18:32 UTC. The router was recorded as the source. Laptop unverified.",
    },
    expired: {
        time: "After · observation time unavailable",
        reading: "Retest required",
        title: "The earlier result is useful as history",
        why: "The receipt calls for another check because the earlier result expired. A new lookup is needed to establish the laptop’s current DNS route.",
        next: "Run fresh direct and default DNS tests on the same laptop, then save the new result.",
        report: "After. Retest required. Observation time unavailable.",
    },
};
const proChangeSelect = document.querySelector("[data-pro-change-select]");
const proChangeFields = Object.fromEntries(
    Object.keys(proChangeResults.normal).map(key => [key, document.querySelector(`[data-pro-change-${key}]`)])
);

function renderProChange() {
    const key = proChangeSelect.value;
    if (!Object.hasOwn(proChangeResults, key)) return;
    for (const [field, value] of Object.entries(proChangeResults[key])) {
        proChangeFields[field].textContent = value;
    }
}

proChangeSelect.addEventListener("change", renderProChange);
renderProChange();
document.querySelector("[data-pro-change-controls]").hidden = false;
