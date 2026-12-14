// Fixed examples only. Each device has one run and one repeat with the same controls.
const lab = document.getElementById("activity-lab");
const byId = id => lab.querySelector("#act-" + id);
const device = byId("device");
const dns = byId("dns");
const repeat = byId("repeat");
const phases = ["Before", "During", "After"];
const scenarios = {
    laptop: {
        question: "What changed when the video started?",
        activity: ["Idle", "Play video", "Stop video"],
        source: "Wi-Fi received · whole laptop",
        unit: "MB",
        runs: [[1.2, 26.4, 1.8], [1.5, 24.6, 1.7]],
        connections: [[2, 9, 3], [3, 8, 2]],
        tabs: ["start.example", "watch.stream.example", "start.example"],
        estimates: [["sync.cloud.example", "video.stream.example", "updates.apps.example"],
                    ["sync.cloud.example", null, "sync.cloud.example"]],
        note: "The change compares the middle window with the first. Other apps can transfer data at the same time. A focused tab reveals only its hostname here."
    },
    tablet: {
        question: "Does a weather refresh always leave a DNS trace?",
        activity: ["Idle", "Refresh weather", "Close app"],
        source: "Resolver only · no app or traffic counters",
        unit: "queries",
        runs: [[1, 4, 1], [1, 1, 1]],
        estimates: [["sync.cloud.example", "forecast.weather.example", "sync.cloud.example"],
                    ["sync.cloud.example", "sync.cloud.example", "sync.cloud.example"]],
        note: "Each number counts requests received by the resolver. DNS can run in the background. An app can reuse a saved address and skip a new lookup."
    },
    tv: {
        question: "Can the gateway tell when the TV starts playing?",
        activity: ["Idle", "Play video", "Stop video"],
        source: "Gateway device list only",
        unit: "",
        runs: [["Online", "Online", "Online"], ["Online", "Online", "Online"]],
        note: "Only the connection state is available. An online TV may be idle. Its data usage, apps and sites are unknown."
    }
};
let run = 0;
function element(tag, text) {
    const el = document.createElement(tag);
    if (text !== undefined) el.textContent = text;
    return el;
}
function change(trial, scenario) {
    if (!scenario.unit) return "Unchanged";
    const delta = trial[1] - trial[0];
    return (delta > 0 ? "+" : "") + delta.toFixed(scenario.unit === "MB" ? 1 : 0) + " " + scenario.unit;
}
function render() {
    const key = device.value;
    const sample = scenarios[key];
    const trial = sample.runs[run];
    dns.disabled = !sample.estimates;
    const estimate = dns.checked && sample.estimates;
    const label = "Run " + (run + 1);
    byId("title").textContent = sample.question;
    byId("context").textContent = label + " / 2   ·   " + sample.source;
    repeat.textContent = run ? "Replay first run" : "Repeat experiment";
    byId("phases").replaceChildren(...phases.map((phase, index) => {
        const card = element("div");
        const value = trial[index];
        card.append(element("b", phase + " · " + sample.activity[index]),
            element("strong", value + (sample.unit ? " " + sample.unit : "")));
        if (sample.unit) {
            const bar = element("meter");
            bar.max = Math.max(...sample.runs.flat());
            bar.value = value;
            bar.setAttribute("aria-hidden", "true");
            card.append(bar);
        }
        if (sample.tabs) {
            card.append(element("p", "Focused tab"), element("code", sample.tabs[index]),
                element("p", "Edge connections · " + sample.connections[run][index]));
        }
        if (estimate) {
            const host = estimate[run][index];
            card.append(element("p", "DNS estimate"), element("code", host || "No host match"));
        }
        return card;
    }));
    byId("runs").replaceChildren(...sample.runs.slice(0, run + 1).map((values, i) => {
        const row = element("tr");
        const header = element("th", String(i + 1));
        header.scope = "row";
        row.append(header, ...values.map(v => element("td", v + (sample.unit ? " " + sample.unit : ""))),
            element("td", change(values, sample)));
        return row;
    }));
    let finding;
    if (key === "laptop") {
        finding = "The laptop received " + change(trial, sample).slice(1) + " more during playback. " +
            (run ? "Traffic rose in both runs. " : "") + "The counter cannot assign those bytes to Edge or a site.";
    } else if (key === "tablet") {
        finding = run ? "The second refresh produced no increase. The first spike did not repeat." :
            "The resolver saw three extra requests during the refresh. A lookup alone cannot identify the app.";
    } else {
        finding = "The TV stayed online in every window. The gateway list gives no evidence of playback.";
    }
    const hint = !sample.estimates ? " This source has no DNS data." : !estimate ?
        " DNS estimates are hidden. Measured totals stay the same." :
        " DNS estimates suggest possible domains. They cannot confirm a visit or reveal search terms.";
    byId("summary").textContent = label + ". " + finding + hint;
    byId("note").textContent = sample.note;
}
device.addEventListener("change", () => { run = 0; render(); });
dns.addEventListener("change", render);
repeat.addEventListener("click", () => { run = 1 - run; render(); });
lab.addEventListener("activity-reset", () => {
    device.value = "laptop";
    dns.checked = true;
    run = 0;
    render();
    byId("title").focus();
});
render();
