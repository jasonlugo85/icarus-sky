// Closed, fictional fixtures. This module never sends probes or uses real device data.
const workspace = document.querySelector("[data-lab]");

if (workspace) {
    const root = workspace.closest(".lab");
    const get = (name) => root.querySelector("[data-lab-" + name + "]");
    const panel = (view) => root.querySelector('[data-lab-panel="' + view + '"]');
    const panels = [...root.querySelectorAll("[data-lab-panel]")];
    const rail = [...root.querySelectorAll("[data-lab-nav]")];
    const tools = get("tools");
    const picker = get("case");
    const steps = ["Identify device", "Verify DNS path", "Save receipt", "Export report"];
    const labels = {overview:"Overview",devices:"Devices",network:"Network",evidence:"Evidence"};
    const scenarios = [
        {
            id:"router-change", name:"01 · Living-room router change",
            brief:"After a router replacement, the living-room streamer could still play video. The replacement router’s DNS behavior is unknown.",
            clue:"Setup note · 18:41: the living-room streamer was powered on after the router swap. No other device was set up.",
            network:"Example Home · router replacement", target:"living",
            devices:[
                {id:"office",name:"Office laptop",kind:"Windows laptop",status:"Known",time:"17:58"},
                {id:"speaker",name:"Kitchen speaker",kind:"Smart speaker",status:"Known",time:"18:02"},
                {id:"living",name:"Living-room streamer",kind:"Media device",status:"New",time:"18:42"},
                {id:"guest",name:"Guest tablet",kind:"Tablet",status:"New",time:"18:05"},
            ], direct:"Observed", normal:"Not observed", answer:"direct",
            outcome:"The resolver replied to the direct probe, but the normal lookup was not seen there.",
            next:"Review the device’s usual DNS settings and repeat the normal check.",
        },
        {
            id:"resolver-recheck", name:"02 · Resolver recheck after setup",
            brief:"A study laptop has joined after the family changed its DNS settings. Verify whether its usual lookup now reaches the test resolver.",
            clue:"Setup note · 09:14: the study laptop joined the Wi-Fi after the change. A tablet had joined much earlier.",
            network:"Example Home · resolver recheck", target:"study",
            devices:[
                {id:"old",name:"Hallway tablet",kind:"Tablet",status:"New",time:"08:40"},
                {id:"speaker",name:"Kitchen speaker",kind:"Smart speaker",status:"Known",time:"08:52"},
                {id:"study",name:"Study laptop",kind:"Windows laptop",status:"New",time:"09:15"},
                {id:"printer",name:"Office printer",kind:"Printer",status:"Known",time:"08:56"},
            ], direct:"Observed", normal:"Observed", answer:"normal",
            outcome:"Both probes were observed, including one lookup using the device’s normal DNS settings.",
            next:"Repeat after a device or network change; this proves only the sampled lookup.",
        },
    ];
    const fresh = () => ({
        stage:0, selectedDevice:"", selectedProbe:"", answer:"", direct:false, normal:false,
        safe:true, includeRaw:false, events:[],
    });
    const session = new Map(scenarios.map((s) => [s.id, fresh()]));
    let scenario = scenarios[0];
    let view = "overview";
    const state = () => session.get(scenario.id);
    const neededView = () => ["devices","network","evidence","evidence","evidence"][state().stage];
    const device = () => scenario.devices.find((record) => record.id === state().selectedDevice);
    const text = (tag, value, className) => {
        const el = document.createElement(tag);
        if (value) el.textContent = value;
        if (className) el.className = className;
        return el;
    };
    const action = (label, handle, primary = false, disabled = false) => {
        const el = text("button", label, primary ? "lab-primary" : "");
        el.type = "button";
        el.disabled = disabled;
        el.addEventListener("click", handle);
        return el;
    };
    function select(label, options, selected) {
        const el = text("select");
        el.setAttribute("aria-label", label);
        for (const [key, value] of options) {
            const opt = text("option", value);
            opt.value = key;
            el.append(opt);
        }
        el.value = selected;
        return el;
    }
    function field(label, control) {
        const el = text("label");
        el.append(text("span", label), control);
        return el;
    }
    function toolbar(...items) {
        const el = text("div", "", "lab-fields");
        el.append(...items);
        return el;
    }
    function subtitle(title, description) {
        const el = text("header", "", "lab-view-heading");
        const heading = text("h2", title);
        heading.tabIndex = -1;
        el.append(heading, text("p", description));
        return el;
    }
    function grid(columns, label) {
        const holder = text("div", "", "lab-grid");
        const table = text("table");
        table.setAttribute("aria-label", label);
        const head = text("thead");
        const row = text("tr");
        for (const column of columns) {
            const cell = text("th", column);
            cell.scope = "col";
            row.append(cell);
        }
        head.append(row);
        const body = text("tbody");
        table.append(head, body);
        holder.append(table);
        return {holder, body};
    }
    function addRow(body, cells) {
        const row = text("tr");
        for (const content of cells) {
            const td = text("td");
            td.append(content);
            row.append(td);
        }
        body.append(row);
        return row;
    }
    function indicator(value, style = "") {
        return text("span", value, "lab-indicator " + style);
    }
    function radio(name, value, label, checked, handler, disabled = false) {
        const input = text("input");
        input.type = "radio";
        input.name = name;
        input.value = value;
        input.checked = checked;
        input.disabled = disabled;
        input.setAttribute("aria-label", label);
        input.addEventListener("change", handler);
        return input;
    }
    function feedback(message, style = "") {
        const el = get("feedback");
        el.textContent = message;
        el.dataset.tone = style;
    }
    function note(message, style = "") {
        const entries = state().events;
        entries.push({message, style});
        if (entries.length > 30) entries.shift();
        feedback(message, style);
    }
    function complete(message, destination) {
        state().stage += 1;
        note(message, "ok");
        if (destination) open(destination, true);
        else render();
    }
    function save(filename, content) {
        const link = text("a");
        const url = URL.createObjectURL(new Blob([content], {type:"text/plain;charset=utf-8"}));
        link.href = url;
        link.download = filename;
        root.append(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
    function receipt() {
        return [
            "ICARUS SKY | SIMULATED COVERAGE RECEIPT", "Case: " + scenario.name,
            "Source: fictional browser exercise", "Direct test: " + scenario.direct,
            "Normal DNS test: " + scenario.normal, "Finding: " + scenario.outcome,
            "Scope: the sampled lookup only", "",
        ].join("\n");
    }
    function report() {
        return [
            "ICARUS SKY | REDACTED INVESTIGATION REPORT", "Case: " + scenario.name,
            "Source: fictional browser exercise", "Device: matched the setup note",
            "Finding: " + scenario.outcome, "Recommended follow-up: " + scenario.next,
            "Excluded: device identifiers, IP addresses, and raw query history", "",
        ].join("\n");
    }
    function overview() {
        const target = panel("overview");
        const s = state();
        const readout = text("dl", "", "lab-readouts");
        const items = [
            ["Scenario", scenario.network], ["Devices", scenario.devices.length + " in inventory"],
            ["Resolver", s.direct ? "Direct probe observed" : "Not tested"],
            ["Normal DNS", s.normal ? scenario.normal : "Not tested"],
        ];
        for (const [name, value] of items) {
            const cell = text("div");
            cell.append(text("dt", name), text("dd", value));
            readout.append(cell);
        }
        const launch = text("div", "", "lab-overview-case");
        const art = text("img");
        art.src = "../assets/paper-plane-wordmark.png";
        art.alt = "";
        art.width = 192;
        art.height = 64;
        launch.append(art, text("h3", "Case brief"), text("p", scenario.brief), text("p", scenario.clue, "lab-evidence-note"), action(s.stage === 0 ? "Open device inventory" : "Open current checkpoint", () => open(neededView(), true), true));
        target.replaceChildren(subtitle("Home network", "Read the scenario, then use the workspace to verify evidence."), readout, launch);
    }
    function devices() {
        const target = panel("devices");
        const s = state();
        const search = text("input");
        search.type = "search";
        search.placeholder = "Search inventory";
        search.setAttribute("aria-label", "Search inventory");
        const filter = select("Device status", [["all","All statuses"],["new","New"],["known","Known"]], "all");
        const {holder,body} = grid(["Select","Device","Type","First seen","Status"], "Fictional device inventory");
        const line = text("p", "", "lab-data-count");
        const validate = action(s.stage > 0 ? "Open Network" : "Verify selected device", () => {
            if (s.stage > 0) { open("network", true); return; }
            if (s.selectedDevice !== scenario.target) {
                note("That device does not match the setup note. Compare the room and first-seen time, then retry.", "warning");
                return;
            }
            complete("Device verified against the setup note. Network is ready.", "network");
        }, true, !s.selectedDevice);
        const fill = () => {
            body.replaceChildren();
            const name = search.value.trim().toLowerCase();
            const records = scenario.devices.filter((record) => (
                (filter.value === "all" || filter.value === record.status.toLowerCase())
                && (record.name + " " + record.kind).toLowerCase().includes(name)
            ));
            for (const record of records) {
                const chosen = radio("lab-device", record.id, record.name, s.selectedDevice === record.id, () => {
                    s.selectedDevice = record.id;
                    validate.disabled = false;
                    feedback("Selected " + record.name + ". Compare it with the setup note.");
                }, s.stage > 0);
                addRow(body, [chosen, record.name, record.kind, record.time, indicator(record.status, record.status === "New" ? "is-new" : "")]);
            }
            line.textContent = records.length + " of " + scenario.devices.length + " devices";
            if (!records.length) line.textContent += ". Clear the search or change the filter.";
        };
        search.addEventListener("input", fill);
        filter.addEventListener("change", fill);
        fill();
        target.replaceChildren(
            subtitle("Home Wi-Fi devices", "Filter the inventory and select one device. More than one row may be marked new."),
            text("p", scenario.clue, "lab-evidence-note"), toolbar(field("Filter", search),field("Status", filter)),
            holder, line, toolbar(validate),
        );
    }
    function network() {
        const target = panel("network");
        const s = state();
        if (s.stage === 0) {
            target.replaceChildren(subtitle("Live DNS", "Verify a device before collecting DNS evidence."), toolbar(action("Open Devices", () => open("devices", true), true)));
            return;
        }
        const filter = select("Filter DNS evidence", [["all","All checks"],["direct","Direct resolver"],["normal","Normal DNS"]], "all");
        const {holder,body} = grid(["Select","Probe","Route","Device","Resolver record"], "Simulated DNS probe results");
        const count = text("p", "", "lab-data-count");
        const inspect = text("p", "Select a row to inspect the observed evidence.", "lab-evidence-note");
        const choices = select("Coverage conclusion", [["","Choose a conclusion"],["normal","Normal DNS verified for one lookup"],["direct","Resolver reachable; normal DNS not verified"],["none","No resolver reachability established"]], s.answer);
        choices.disabled = s.stage > 1;
        const validate = action(s.stage > 1 ? "Open Evidence" : "Verify DNS conclusion", () => {
            if (s.stage > 1) { open("evidence", true); return; }
            if (s.selectedProbe !== "normal") {
                note("The direct row only establishes reachability. Select the normal DNS row as the evidence for your conclusion.", "warning");
                return;
            }
            if (s.answer !== scenario.answer) {
                note("That conclusion does not match the selected normal DNS result. Check the resolver record, then retry.", "warning");
                return;
            }
            complete("DNS evidence verified. The case is ready for a coverage receipt.", "evidence");
        }, true);
        const gated = () => { validate.disabled = s.stage < 2 && !(s.direct && s.normal && s.answer && s.selectedProbe); };
        const updateInspector = () => {
            if (s.selectedProbe === "direct") inspect.textContent = "Direct test · the simulation addressed the selected resolver explicitly. This measures reachability, not the usual DNS route.";
            else if (s.selectedProbe === "normal") inspect.textContent = scenario.normal === "Observed"
                ? "Normal DNS · the same device’s lookup matched a resolver record. This confirms that one sampled lookup."
                : "Normal DNS · the lookup completed, but no matching record appeared for this device at the resolver.";
            else inspect.textContent = "Select a row to inspect the observed evidence.";
        };
        const fill = () => {
            body.replaceChildren();
            const probes = [
                ["direct","D-01","Direct resolver",scenario.direct,s.direct],
                ["normal","N-01","Normal DNS",scenario.normal,s.normal],
            ].filter(([type, , , , ran]) => ran && (filter.value === "all" || type === filter.value));
            for (const [type, id, route, outcome] of probes) {
                const chosen = radio("lab-probe", type, route + " evidence", s.selectedProbe === type, () => {
                    s.selectedProbe = type;
                    updateInspector();
                    gated();
                    feedback(inspect.textContent);
                }, s.stage > 1);
                addRow(body, [chosen,id,route,device().name,indicator(outcome,outcome === "Observed" ? "is-ok" : "is-warning")]);
            }
            count.textContent = probes.length ? probes.length + " matching evidence row(s)" : "No matching evidence. Run a check or change the filter.";
            gated();
        };
        const run = (type) => {
            s[type] = true;
            if (filter.value !== "all" && filter.value !== type) filter.value = type;
            const outcome = type === "direct" ? scenario.direct : scenario.normal;
            note((type === "direct" ? "Direct resolver" : "Normal DNS") + " test complete: " + outcome.toLowerCase() + ".");
            fill();
        };
        filter.addEventListener("change", fill);
        choices.addEventListener("change", () => { s.answer = choices.value; gated(); });
        fill();
        updateInspector();
        target.replaceChildren(
            subtitle("Live DNS", "Run both checks against the verified device, then inspect the normal DNS row."),
            text("p", "Client: " + device().name + " · Demo resolver", "lab-evidence-note"),
            toolbar(action("Run direct resolver test", () => run("direct"), true, s.stage > 1),
                action("Run normal DNS test", () => run("normal"), false, s.stage > 1), field("Show", filter)),
            holder, count, inspect, toolbar(field("Coverage verdict",choices), validate),
        );
    }
    function checkbox(label, value, handler, disabled) {
        const el = text("input");
        el.type = "checkbox";
        el.checked = value;
        el.disabled = disabled;
        el.addEventListener("change", () => handler(el.checked));
        const wrap = text("label", "", "lab-check-field");
        wrap.append(el, text("span", label));
        return wrap;
    }
    function evidence() {
        const target = panel("evidence");
        const s = state();
        const {holder,body} = grid(["Status","Checkpoint","Observed"],"Investigation checkpoint results");
        const readings = [
            s.stage > 0 ? "Device verified against the setup note." : "No verified device.",
            s.stage > 1 ? scenario.outcome : "DNS conclusion not verified.",
            s.stage > 2 ? "Coverage receipt generated." : "No coverage receipt generated.",
            s.stage > 3 ? "Redacted report generated." : "No report generated.",
        ];
        steps.forEach((label, i) => addRow(body,[indicator(i < s.stage ? "Verified" : "Pending",i < s.stage ? "is-ok" : ""),label,readings[i]]));
        const actions = toolbar();
        const heading = subtitle("Evidence", "Review verified checks and export shareable fictional results.");
        const audit = text("details", "", "lab-audit");
        const log = text("ol");
        for (const entry of s.events) log.append(text("li",entry.message,entry.style));
        audit.append(text("summary","View session activity (" + s.events.length + ")"),log);
        target.replaceChildren(heading, holder);
        if (s.stage < 2) {
            actions.append(action("Open " + labels[neededView()], () => open(neededView(), true), true));
        } else {
            const receiptButton = action(s.stage > 2 ? "Download receipt again" : "Save coverage receipt", () => {
                save("icarus-" + scenario.id + "-coverage.txt",receipt());
                if (s.stage === 2) complete("Coverage receipt generated; the report is now available.");
                else note("Coverage receipt download requested.");
            }, s.stage === 2);
            actions.append(receiptButton);
            if (s.stage > 2) {
                const content = text("fieldset", "", "lab-report-fields");
                content.append(text("legend", "Redacted report"),
                    checkbox("Include the verified finding and next step",s.safe,x => {s.safe=x;},s.stage > 3),
                    checkbox("Include raw device or query history",s.includeRaw,x => {s.includeRaw=x;},s.stage > 3));
                const preview = text("details");
                preview.append(text("summary","Preview the redacted report"),text("pre",report()));
                content.append(preview);
                target.append(content);
                actions.append(action(s.stage > 3 ? "Download report again" : "Export redacted report", () => {
                    if (!s.safe || s.includeRaw) {
                        note("Keep the verified finding and next step, and leave raw history unchecked. No file was downloaded.", "warning");
                        return;
                    }
                    save("icarus-" + scenario.id + "-report.txt",report());
                    if (s.stage === 3) complete("Redacted report generated. All four checkpoints are verified.");
                    else note("Report download requested.");
                }, true));
            }
        }
        target.append(actions, audit);
    }
    function render() {
        const s = state();
        get("progress").value = s.stage;
        get("progress-text").textContent = s.stage + " of " + steps.length + " verified";
        const checkpoints = get("checkpoints");
        const stepViews = ["devices","network","evidence","evidence"];
        checkpoints.replaceChildren(...steps.map((label,i) => {
            const li = text("li");
            if (i === s.stage) li.setAttribute("aria-current","step");
            if (i < s.stage) li.dataset.completed = "true";
            const btn = action((i < s.stage ? "✓ " : (i + 1) + " ") + label,() => open(stepViews[i], true));
            li.append(btn);
            return li;
        }));
        get("view-title").textContent = labels[view];
        for (const el of panels) el.hidden = el.dataset.labPanel !== view;
        for (const link of rail) {
            if (link.dataset.labNav === view) link.setAttribute("aria-current","location");
            else link.removeAttribute("aria-current");
        }
        ({overview,devices,network,evidence})[view]();
    }
    function open(next, focus = false) {
        view = next;
        tools.hidden = true;
        render();
        if (focus) panel(view).querySelector("h2").focus();
    }
    function route(hash, scroll = false) {
        const id = hash.replace(/^#/,"");
        const target = id && document.getElementById(id);
        if (target && !root.contains(target) && id !== "practice-lab") return;
        const routes = {"lab-overview":"overview","lab-devices":"devices","lab-network":"network","lab-results":"evidence","lab-exercise":neededView()};
        if (target && tools.contains(target)) {
            if (id === "demo-dns") document.getElementById("demo-tab-dns")?.click();
            tools.hidden = false;
            tools.open = true;
            if (scroll) target.scrollIntoView({block:"start"});
        } else if (routes[id]) open(routes[id], scroll);
        else if (!id || id === "practice-lab") open("overview");
    }
    for (const item of scenarios) {
        const option = text("option", item.name);
        option.value = item.id;
        picker.append(option);
    }
    picker.addEventListener("change", () => {
        scenario = scenarios.find((item) => item.id === picker.value) ?? scenarios[0];
        feedback("Opened " + scenario.name + ".");
        open("overview");
    });
    get("reset").addEventListener("click", () => {
        session.set(scenario.id, fresh());
        root.querySelector("[data-demo-reset]")?.click();
        feedback("Current case reset. Other case progress was retained.");
        open("overview", true);
    });
    root.addEventListener("click", (event) => {
        const link = event.target.closest("a[href^='#']");
        if (!link) return;
        const next = link.dataset.labNav;
        if (next) {
            event.preventDefault();
            open(next === "practice" ? neededView() : next,true);
        } else route(link.hash);
    });
    window.addEventListener("hashchange",() => route(window.location.hash,true));
    workspace.hidden = false;
    get("reset").hidden = false;
    render();
    route(window.location.hash,true);
}
