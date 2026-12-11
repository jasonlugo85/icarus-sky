(() => {
    "use strict";

    const lab = document.querySelector("[data-sim]");
    if (!lab) return;

    const field = (name) => lab.querySelector(`[data-sim-${name}]`);
    const display = new Map(
        ["status", "clock", "packets", "loss", "route", "goal", "goal-step", "inspection", "baseline", "incident-result", "verification"]
            .map((name) => [name, field(name)])
    );
    const buttons = new Map(
        [...lab.querySelectorAll("[data-sim-action]")]
            .map((button) => [button.dataset.simAction, button])
    );
    const nodes = new Map(
        [...lab.querySelectorAll("[data-sim-node]")]
            .map((node) => [node.dataset.simNode, node])
    );
    const workspaceTabs = [...lab.querySelectorAll("[data-sim-tab]")];
    const workspaceViews = [...lab.querySelectorAll("[data-sim-view]")];
    const log = field("event-log");
    const eventDetail = field("event-detail");
    const chart = field("chart");
    const guideLabel = field("guide-label");
    const progress = field("progress");
    const checkpoints = [...field("checkpoints").children];
    const filter = field("finding-filter");
    const noFindings = field("no-findings");
    const routeCaption = field("route-caption");
    const sampleLimit = 30;
    const logLimit = 8;
    const homeTraffic = [7, 10, 9, 12, 8, 11, 9, 8, 13, 10];
    const reconnectLoss = [3, 4, 2, 5, 3, 2, 4];
    let timer = null;

    const phases = [
        { action: "device", view: "devices", goal: "Connect a guest tablet. Its entry will appear under Home Wi-Fi devices." },
        { action: "dns", view: "dns", goal: "Run a lookup before the router change to see what working DNS looks like." },
        { action: "incident", view: "overview", goal: "Simulate a router change and watch the packet loss reading while it reconnects." },
        { action: "dns", view: "dns", goal: "Compare two lookups. One goes straight to AdGuard Home. The other uses the tablet’s usual settings." },
        { action: "restore", view: "dns", goal: "Put the tablet back on its original DNS route to AdGuard Home." },
        { action: "dns", view: "dns", goal: "Test again to confirm the tablet’s usual lookup reaches AdGuard Home." },
    ];
    const startLabels = {
        idle: "Start lab",
        running: "Pause lab",
        paused: "Resume lab",
        complete: "Lab complete",
    };
    const stateLabels = {
        idle: "Ready",
        running: "Lab running",
        paused: "Lab paused",
        complete: "Route verified",
    };

    const initialState = () => ({
        mode: "idle",
        seconds: 0,
        phase: 0,
        tabletJoined: false,
        reconnectUntil: 0,
        usesBackup: false,
        delivered: 0,
        loss: 0,
        samples: Array(sampleLimit).fill(0),
        inspection: "Run a DNS check to see the result here.",
        baseline: "Not tested",
        incidentResult: "Waiting for router change",
        verification: "Waiting for the fix",
    });
    let state = initialState();

    function timestamp(seconds) {
        const minutes = String(Math.floor(seconds / 60)).padStart(2, "0");
        return `${minutes}:${String(seconds % 60).padStart(2, "0")}`;
    }

    function write(element, value) {
        if (element && element.textContent !== value) element.textContent = value;
    }

    function record(kind, description, evidence) {
        if (!log) return;
        const item = document.createElement("li");
        item.dataset.simEventKind = kind;
        const time = document.createElement("time");
        time.dateTime = `PT${state.seconds}S`;
        time.textContent = timestamp(state.seconds);
        const text = document.createElement(evidence ? "button" : "span");
        text.textContent = description;
        if (evidence) {
            text.type = "button";
            text.setAttribute("aria-pressed", "false");
            text.addEventListener("click", () => {
                log.querySelector('button[aria-pressed="true"]')?.setAttribute("aria-pressed", "false");
                text.setAttribute("aria-pressed", "true");
                write(eventDetail, evidence);
            });
        }
        item.append(time, text);
        log.prepend(item);
        if (log.children.length > logLimit) {
            const oldest = log.lastElementChild;
            if (oldest.querySelector('[aria-pressed="true"]')) {
                write(eventDetail, "Select a timeline entry to inspect its evidence.");
            }
            oldest.remove();
        }
        filterFindings();
    }

    function filterFindings() {
        const selection = filter.value;
        let matches = 0;
        for (const item of log.children) {
            const kind = item.dataset.simEventKind;
            item.hidden = selection !== "all" && (selection === "changes"
                ? !["device", "route", "incident"].includes(kind)
                : kind !== selection);
            if (!item.hidden) matches += 1;
            const selected = item.querySelector('[aria-pressed="true"]');
            if (item.hidden && selected) {
                selected.setAttribute("aria-pressed", "false");
                write(eventDetail, "Select a timeline entry to inspect its evidence.");
            }
        }
        noFindings.hidden = matches > 0;
    }

    function currentGoal() {
        if (state.mode === "idle") return "Start the lab to inspect the Windows PC, router, and AdGuard Home.";
        if (state.mode === "paused") return "Resume the lab when you’re ready to continue.";
        if (state.mode === "complete") return "Lab complete. You verified the tablet’s usual DNS route after a change. Open Findings to review what you observed.";
        return phases[state.phase].goal;
    }

    function reconnecting() {
        return state.seconds < state.reconnectUntil;
    }

    function render() {
        lab.dataset.simState = state.mode;
        lab.dataset.simRouteState = state.usesBackup ? "fallback" : "normal";
        lab.dataset.simGuest = state.tabletJoined ? "connected" : "offline";
        write(routeCaption, !state.tabletJoined ? "Guest tablet is offline. Connect it to see its DNS route."
            : state.usesBackup ? "The tablet’s usual lookups go through the Wi-Fi router to backup DNS."
                : "The tablet’s usual lookups go through the Wi-Fi router to AdGuard Home.");
        write(display.get("status"), stateLabels[state.mode]);
        write(display.get("clock"), timestamp(state.seconds));
        write(display.get("packets"), String(state.delivered));
        write(display.get("loss"), `${state.loss}%`);
        write(display.get("route"), state.usesBackup ? "Backup DNS" : "AdGuard Home");
        write(display.get("goal"), currentGoal());
        write(display.get("goal-step"), `${state.phase} / ${phases.length}`);
        progress.value = state.phase;
        checkpoints.forEach((item, index) => {
            item.toggleAttribute("data-complete", index < state.phase);
            if (state.mode !== "idle" && index === state.phase) item.setAttribute("aria-current", "step");
            else item.removeAttribute("aria-current");
        });
        write(display.get("inspection"), state.inspection);
        write(display.get("baseline"), state.baseline);
        write(display.get("incident-result"), state.incidentResult);
        write(display.get("verification"), state.verification);
        write(guideLabel, state.mode === "complete" ? "Exercise complete" : "Your next step");
        write(nodes.get("windows"), state.mode === "idle" ? "Ready to monitor" : "Watching simulated activity");
        write(nodes.get("router"), reconnecting() ? "Reconnecting" : "Wi-Fi online");
        write(nodes.get("adguard"), state.usesBackup ? "Tablet’s normal lookups absent" : "DNS log available");
        write(nodes.get("device"), state.tabletJoined
            ? (state.usesBackup ? "Using backup DNS" : "Using AdGuard Home")
            : "Guest tablet offline");

        const start = buttons.get("start");
        for (const [action, button] of buttons) {
            if (action === "reset") {
                button.disabled = state.mode === "idle";
                continue;
            }
            const complete = state.mode === "complete";
            const step = state.mode === "running" && action === phases[state.phase]?.action;
            button.hidden = action === "review" ? !complete : action === "start" ? complete : !step;
            button.disabled = button.hidden;
        }
        write(start, startLabels[state.mode]);
        const dnsLabels = { 1: "Run a baseline lookup", 3: "Compare both lookups", 5: "Verify the fix" };
        write(buttons.get("dns"), dnsLabels[state.phase] || "Run DNS check");

        if (chart) {
            const points = state.samples.map((value, index) => {
                const x = (100 * index / (sampleLimit - 1)).toFixed(1);
                const y = (38 - (34 * value / 18)).toFixed(1);
                return `${x},${y}`;
            }).join(" ");
            chart.setAttribute("points", points);
        }
    }

    function updateTraffic(advanceChart = false) {
        const offered = homeTraffic[state.seconds % homeTraffic.length] + (state.tabletJoined ? 3 : 0);
        const lost = reconnecting() ? reconnectLoss[state.seconds % reconnectLoss.length] : 0;
        state.delivered = offered - lost;
        state.loss = Math.round(100 * lost / offered);
        if (advanceChart) {
            state.samples.shift();
            state.samples.push(state.delivered);
        } else {
            state.samples[sampleLimit - 1] = state.delivered;
        }
    }

    function tick() {
        if (state.mode !== "running") return;
        state.seconds += 1;
        updateTraffic(true);
        if (state.seconds % 10 === 0) {
            record("telemetry", reconnecting()
                ? `Router reconnecting · ${state.loss}% packet loss in the latest sample`
                : `Network check-in · ${state.delivered} packets delivered in the latest sample`);
        }
        render();
    }

    function stopClock() {
        window.clearInterval(timer);
        timer = null;
    }

    function toggleLab() {
        if (state.mode === "running") {
            stopClock();
            state.mode = "paused";
            record("lab", "Simulation paused");
        } else if (state.mode === "idle" || state.mode === "paused") {
            record("lab", state.mode === "idle" ? "Lab started · Windows PC monitoring" : "Simulation resumed");
            state.mode = "running";
            timer = window.setInterval(tick, 1000);
            updateTraffic();
        }
    }

    function resetLab() {
        stopClock();
        state = initialState();
        if (log) log.replaceChildren();
        filter.value = "all";
        write(eventDetail, "Select a timeline entry to inspect its evidence.");
        record("lab", "Standing by · simulated home network ready");
    }

    function simulate(action) {
        if (action === "device") {
            state.tabletJoined = true;
            record("device", "New device observed · guest tablet", "Device inventory · Guest tablet was first seen on the fictional Wi-Fi network in this session.");
            state.inspection = "The guest tablet appeared in the device list and added traffic. Review unfamiliar devices before deciding whether they belong.";
        } else if (action === "incident") {
            state.reconnectUntil = state.seconds + 5;
            state.usesBackup = true;
            record("incident", "Router restarted · some packets were lost during reconnect", "Traffic monitor · The router stopped delivering some packets for five simulated seconds. The packet loss ended when it reconnected.");
            record("route", "Tablet switched to backup DNS · normal queries no longer reach AdGuard Home", "Route observation · The sample router applied backup DNS after the change. The tablet could still look up names.");
            state.inspection = "This scenario restarts the router with backup DNS settings. Names still resolve on the tablet even when its usual lookups stop appearing in AdGuard Home.";
        } else if (action === "restore") {
            state.reconnectUntil = 0;
            state.usesBackup = false;
            record("route", "Usual DNS configured for the tablet · AdGuard Home selected", "Configuration · AdGuard Home was selected for normal tablet lookups. A fresh request is still needed to verify the change.");
            state.inspection = "The tablet is set to use AdGuard Home again. Run a fresh test to confirm where its usual lookup goes.";
        } else if (state.phase === 1) {
            record("lookup", "Baseline lookup · AdGuard Home received the tablet’s usual request", "Live DNS · Guest tablet looked up status.example using its usual settings. AdGuard Home logged the simulated request.");
            state.baseline = "Usual lookup reached AdGuard Home";
            state.inspection = "This is your before record. AdGuard Home saw a lookup from the tablet using its usual settings.";
        } else if (state.usesBackup) {
            record("lookup", "Direct lookup · AdGuard Home received the test", "Direct test · Guest tablet sent status.example to AdGuard Home because that resolver was selected for the test.");
            record("lookup", "Normal lookup · backup DNS answered", "Usual test · Guest tablet resolved status.example using the backup DNS service. AdGuard Home recorded no matching request.");
            state.incidentResult = "Direct reached AdGuard Home · usual used backup DNS";
            state.inspection = "A direct test reached AdGuard Home because it was selected explicitly. The tablet’s usual lookup used backup DNS, so normal DNS coverage is still unverified.";
        } else {
            record("lookup", "Normal lookup · AdGuard Home received the test", "Verification · After the fix, AdGuard Home logged a fresh status.example lookup made using the tablet’s normal DNS settings.");
            state.verification = "Fresh usual lookup reached AdGuard Home";
            state.inspection = "AdGuard Home recorded a fresh lookup from the tablet using its usual DNS settings. That confirms this lookup and gives you a before-and-after record.";
            state.mode = "complete";
            stopClock();
        }
        state.phase += 1;
        updateTraffic();
    }

    function selectWorkspace(tab, moveFocus = false) {
        for (const candidate of workspaceTabs) {
            const selected = candidate === tab;
            candidate.setAttribute("aria-selected", String(selected));
            candidate.tabIndex = selected ? 0 : -1;
        }
        for (const view of workspaceViews) {
            view.hidden = view.dataset.simView !== tab.dataset.simTab;
        }
        if (moveFocus) tab.focus();
    }

    workspaceTabs.forEach((tab, index) => {
        tab.addEventListener("click", () => selectWorkspace(tab));
        tab.addEventListener("keydown", (event) => {
            const last = workspaceTabs.length - 1;
            const next = {
                ArrowLeft: index === 0 ? last : index - 1,
                ArrowUp: index === 0 ? last : index - 1,
                ArrowRight: index === last ? 0 : index + 1,
                ArrowDown: index === last ? 0 : index + 1,
                Home: 0,
                End: last,
            }[event.key];
            if (next === undefined) return;
            event.preventDefault();
            selectWorkspace(workspaceTabs[next], true);
        });
    });
    filter.addEventListener("change", filterFindings);

    lab.addEventListener("click", (event) => {
        const button = event.target.closest("button[data-sim-action]");
        if (!button || button.disabled) return;

        const action = button.dataset.simAction;
        const phase = phases[state.phase];
        let view;
        if (action === "start") toggleLab();
        else if (action === "reset") {
            resetLab();
            view = "overview";
        } else if (action === "review") {
            const findings = workspaceTabs.find(tab => tab.dataset.simTab === "findings");
            if (findings) selectWorkspace(findings, true);
        } else if (state.mode === "running" && action === phase?.action) {
            simulate(action);
            view = phase.view;
        } else return;

        const workspace = workspaceTabs.find(tab => tab.dataset.simTab === view);
        if (workspace) selectWorkspace(workspace);
        render();
        if (!button.disabled) return;
        const destination = state.mode === "idle" ? "start" : state.mode === "complete" ? "review" : phases[state.phase].action;
        buttons.get(destination)?.focus({ preventScroll: true });
    });

    if (workspaceTabs.length) {
        selectWorkspace(workspaceTabs.find((tab) => tab.getAttribute("aria-selected") === "true") || workspaceTabs[0]);
    }
    resetLab();
    render();
})();
