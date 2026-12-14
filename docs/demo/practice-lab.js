const lab = document.querySelector("[data-lab]");

if (lab) {
    const root = lab.closest(".lab");
    const get = (name) => root.querySelector("[data-lab-" + name + "]");
    const task = get("task");
    const instruction = get("instruction");
    const actions = get("actions");
    const output = get("output");
    const feedback = get("feedback");
    const checks = [...root.querySelectorAll("[data-lab-step]")];
    const results = [...root.querySelectorAll("[data-lab-result]")];
    const observed = [...root.querySelectorAll("[data-lab-observed]")];
    const tools = get("tools");
    const expand = get("expand");
    const headings = [
        ["01 / Inventory", "Inspect the simulated inventory and compare the new entry with the setup note."],
        ["02 / DNS route", "Run both simulated checks. Decide what they show about the device’s usual DNS path."],
        ["03 / Evidence", "Save a receipt that captures the result without exposing device details."],
        ["04 / Handoff", "Select the useful finding to include, then download the redacted report."],
        ["Mission complete", "All four checkpoints are complete. Download another copy or reset the lab to practice again."],
    ];
    const receipt = "ICARUS SKY · SIMULATED COVERAGE RECEIPT\nDirect resolver test: reachable\nNormal DNS test: not observed at the resolver\nCoverage: normal DNS not verified\nScope: this simulated lookup only";
    const report = "ICARUS SKY · PRACTICE LAB REPORT\nData source: fictional browser scenario\nInventory: new entry matched the setup note; identity inferred for this exercise.\nFinding: resolver reachable; normal DNS path not verified.\nNext step: check the device’s usual DNS settings and repeat the normal lookup.\nPrivacy: no device addresses, network names, or raw query history included.\n";
    let stage = 0;
    let activeView = "overview";
    let inventory = false;
    let direct = false;
    let normal = false;
    let selected = false;
    let lines = ["Lab session ready. No checks run."];

    function write(line) {
        lines.push(line);
        output.textContent = lines.join("\n");
    }

    function button(title, handle, disabled = false) {
        const el = document.createElement("button");
        el.type = "button";
        el.textContent = title;
        el.disabled = disabled;
        el.addEventListener("click", handle);
        actions.append(el);
        return el;
    }

    function save(filename, content) {
        const link = document.createElement("a");
        const url = URL.createObjectURL(new Blob([content], {type:"text/plain;charset=utf-8"}));
        link.href = url;
        link.download = filename;
        root.append(link);
        link.click();
        link.remove();
        // Give the browser time to begin reading the local Blob.
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    function advance(message) {
        stage += 1;
        render();
        showStage();
        task.focus();
        feedback.textContent = message;
    }

    function reject(message) {
        feedback.textContent = message;
    }

    function showResults() {
        const values = [
            stage > 0 ? "Matched the streaming stick" : inventory ? "Inventory displayed" : "Not checked",
            direct && normal ? "Reachable; normal not observed" : direct ? "Direct reachable" : normal ? "Normal not observed" : "Not checked",
            stage > 2 ? "Receipt generated" : "Not generated",
            stage > 3 ? "Redacted report generated" : selected ? "Redacted preview ready" : "Not generated",
        ];
        results.forEach((result, index) => {
            const pass = index < stage;
            result.textContent = pass ? "Pass" : "Pending";
            result.toggleAttribute("data-pass", pass);
            observed[index].textContent = values[index];
        });
    }

    function render() {
        showResults();
        [task.textContent, instruction.textContent] = headings[stage];
        get("progress").value = stage;
        get("progress-text").textContent = stage + " of 4 checkpoints complete";
        for (const li of checks) {
            const id = Number(li.dataset.labStep);
            if (id === stage) li.setAttribute("aria-current", "step");
            else li.removeAttribute("aria-current");
            li.toggleAttribute("data-complete", id < stage);
            li.textContent = (id < stage ? "✓ " : "") + [
                "Identify the new device", "Compare two DNS paths", "Save a coverage receipt", "Export a redacted report",
            ][id];
        }
        actions.replaceChildren();
        if (stage === 0) {
            const open = button("Read device inventory", () => {
                if (inventory) return;
                inventory = true;
                write("Inventory snapshot\n  Office laptop  •  seen before\n  Kitchen speaker  •  seen before\n  Living-room streamer  •  first seen 18:42\nSetup note: streaming stick powered on in the living room at 18:41.");
                choices.forEach((choice) => { choice.disabled = false; });
                showResults();
                feedback.textContent = "Inventory loaded. The laptop and speaker were seen before; one living-room device first appeared just after TV setup. Pick the new entry.";
                choices[0].focus();
                open.disabled = true;
            }, inventory);
            const choices = [
                button("Office laptop", () => reject("The laptop was already in the inventory."), !inventory),
                button("Kitchen speaker", () => reject("The speaker was already in the inventory."), !inventory),
                button("Living-room streamer", () => {
                    write("Checkpoint 1: inventory matches the setup note.");
                    advance("Correct. The timing supports that identification; it is not proof on a real network.");
                }, !inventory),
            ];
        } else if (stage === 1) {
            const update = () => choices.forEach((choice) => { choice.disabled = !(direct && normal); });
            const directCheck = button("Run direct resolver test", () => {
                if (direct) return;
                direct = true;
                write("Direct resolver test → reply received from local resolver.");
                showResults();
                feedback.textContent = "The local resolver replied to the direct test." + (normal ? " Both results are ready to compare." : " Run the normal test next.");
                update();
                (normal ? choices[0] : normalCheck).focus();
                directCheck.disabled = true;
            }, direct);
            const normalCheck = button("Run normal DNS test", () => {
                if (normal) return;
                normal = true;
                write("Normal DNS test → lookup completed; no matching entry at local resolver.");
                showResults();
                feedback.textContent = "The normal lookup completed but did not appear in the local resolver log." + (direct ? " Both results are ready to compare." : " Run the direct test next.");
                update();
                (direct ? choices[0] : directCheck).focus();
                normalCheck.disabled = true;
            }, normal);
            const choices = [
                button("All DNS is verified", () => reject("A direct reply only shows that the local resolver is reachable."), !(direct && normal)),
                button("Normal path is not verified", () => {
                    write("Checkpoint 2: local resolver reachable; normal DNS not verified.");
                    advance("Correct. The resolver was reachable, but the normal lookup wasn’t observed there.");
                }, !(direct && normal)),
            ];
        } else if (stage === 2) {
            button("Save coverage receipt", () => {
                write("\n" + receipt);
                save("icarus-sample-coverage.txt", receipt + "\n");
                advance("Coverage receipt generated and download requested.");
            });
        } else if (stage === 3) {
            const note = button("Include finding and next step", () => {
                selected = true;
                showResults();
                write("\nReport preview\n" + report.trim());
                exportButton.disabled = false;
                exportButton.focus();
                note.disabled = true;
                feedback.textContent = "Report ready. Only the fictional finding and next step are included.";
            }, selected);
            button("Include raw device history", () => reject("Leave raw device history out of a shareable report."));
            const exportButton = button("Export redacted report", () => {
                save("icarus-sample-investigation.txt", report);
                advancesReport();
            }, !selected);
            exportButton.classList.add("lab-primary");
        } else {
            button("Download report again", () => save("icarus-sample-investigation.txt", report));
        }
    }

    function advancesReport() {
        advance("Report generated and download requested. Lab complete.");
    }

    get("reset").addEventListener("click", () => {
        if (activeView === "activity") {
            activityLab.dispatchEvent(new Event("activity-reset"));
            return;
        }
        if (activeView === "overview" || activeView === "network" || activeView === "security") {
            const selected = tools.querySelector('[role="tab"][aria-selected="true"]');
            const current = activeView === "overview" ? "#demo-console"
                : activeView === "security" ? "#sample-packets"
                : "#" + (selected?.getAttribute("aria-controls") || "demo-dns");
            root.querySelector("[data-demo-reset]")?.click();
            showView(current);
            get("display-status").textContent = "Sample network reset.";
            return;
        }
        stage = 0;
        inventory = direct = normal = selected = false;
        lines = ["Lab session ready. No checks run."];
        output.textContent = lines[0];
        render();
        navigate("#lab-exercise", false);
        feedback.textContent = "Lab reset.";
        task.focus();
    });
    const rail = [...root.querySelectorAll("[data-lab-nav]")];
    const learningLinks = root.querySelectorAll(".lab-tabs a");
    const groupLinks = root.querySelectorAll("[data-lab-group-link]");
    const groups = root.querySelectorAll("[data-lab-group]");
    const guidedLab = root.querySelector("#guided-lab");
    const activityLab = root.querySelector("#activity-lab");
    const destinations = {
        activity: "Activity Lab",
        guided: "DNS recovery",
        overview: "Overview",
        network: "Network",
        security: "Security tools",
        practice: "Learning Lab",
        evidence: "Exercise results",
    };
    const hint = get("view-hint");

    function setView(view, panel = null) {
        if (view !== activeView) get("display-status").textContent = "";
        activeView = view;
        const workspace = view === "activity" || view === "overview" || view === "network" || view === "security";
        const guided = view === "guided";
        const group = workspace ? "workspace" : guided ? "respond" : "exercises";
        root.dataset.view = view;
        const readyForEvidence = stage >= 2;
        get("view-title").textContent = view === "network" && panel && panel.id !== "demo-dns"
            ? panel.querySelector("h2").textContent : destinations[view];
        actions.hidden = view !== "practice" && !(view === "evidence" && readyForEvidence);
        hint.hidden = view !== "evidence" || readyForEvidence;
        hint.replaceChildren();
        if (!hint.hidden) {
            hint.append("Complete the remaining checkpoints in the Learning lab. ");
            const jump = document.createElement("button");
            jump.type = "button";
            jump.textContent = "Continue Learning lab";
            jump.addEventListener("click", () => navigate("#lab-exercise"));
            hint.append(jump);
        }
        for (const link of rail) {
            if (link.dataset.labNav === view) link.setAttribute("aria-current", "location");
            else link.removeAttribute("aria-current");
        }
        for (const link of learningLinks) {
            const page = link.hash === "#lab-results" ? "evidence" : "practice";
            if (page === view) link.setAttribute("aria-current", "location");
            else link.removeAttribute("aria-current");
        }
        for (const link of groupLinks) {
            link.toggleAttribute("data-group-active", link.dataset.labGroupLink === group);
        }
        for (const links of groups) links.hidden = links.dataset.labGroup !== group;
        guidedLab.hidden = !guided;
        get("summary").hidden = guided || workspace;
        get("reset").hidden = guided;
        lab.hidden = guided || workspace;
        tools.hidden = !workspace || view === "activity";
        activityLab.hidden = view !== "activity";
    }

    function showStage() {
        setView(activeView === "evidence" ? "evidence" : "practice");
    }

    function showView(hash, { scroll = false, focus = false } = {}) {
        const id = hash.slice(1);
        const target = document.getElementById(id);
        if (target && !root.contains(target)) return;
        const legacyTarget = Boolean(target && tools.contains(target));
        const panel = legacyTarget ? target.closest("[role='tabpanel']") : null;
        const isOverview = !id || id === "practice-lab" || id === "demo-console" || panel?.id === "demo-overview";
        const view = isOverview ? "overview"
            : target?.closest("[data-sim]") ? "guided"
            : target?.closest("#activity-lab") ? "activity"
            : id === "sample-packets" ? "security"
            : legacyTarget ? "network"
            : id === "lab-results" ? "evidence" : "practice";
        setView(view, panel);
        if (isOverview || legacyTarget) {
            const tabId = panel?.getAttribute("aria-labelledby")
                || (view === "overview" ? "demo-tab-overview" : "demo-tab-dns");
            document.getElementById(tabId)?.dispatchEvent(new Event("demo-activate"));
        }
        if (focus) {
            const heading = view === "guided" ? guidedLab.querySelector("#sim-title")
                : view === "overview" ? tools.querySelector("#demo-overview h2")
                : view === "network" ? (panel?.querySelector("h2") || tools.querySelector("#demo-dns h2"))
                : view === "activity" ? activityLab.querySelector("#act-title")
                : view === "security" ? target
                : view === "evidence" ? root.querySelector("#lab-results-title") : task;
            heading?.focus();
        } else if (scroll && target) {
            target.scrollIntoView({ block: "start" });
        }
    }

    function navigate(hash, focus = true) {
        if (window.location.hash !== hash) window.history.pushState(null, "", hash);
        showView(hash, { focus });
    }

    // Tab keys and walkthrough actions change the panel without leaving Monitor.
    tools.addEventListener("demo-panel-change", ({target}) => {
        const overview = target.id === "demo-overview";
        const hash = overview ? "#demo-console" : "#" + target.id;
        if (window.location.hash !== hash) window.history.replaceState(null, "", hash);
        setView(overview ? "overview" : "network", target);
    });

    root.addEventListener("click", (event) => {
        const link = event.target.closest("a[href^='#']");
        if (!link || event.defaultPrevented || event.button !== 0
            || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        if (link.matches("[data-lab-nav], [data-lab-group-link], .lab-tabs a")) {
            event.preventDefault();
            navigate(link.hash);
        } else showView(link.hash);
    });
    window.addEventListener("hashchange", () => showView(window.location.hash, { scroll: true }));
    if (document.fullscreenEnabled && root.requestFullscreen) {
        expand.hidden = false;
        expand.addEventListener("click", async () => {
            const status = get("display-status");
            try {
                if (document.fullscreenElement === root) await document.exitFullscreen();
                else await root.requestFullscreen();
                status.textContent = "";
            } catch {
                status.textContent = "This browser could not open full screen. You can continue here.";
            }
        });
        document.addEventListener("fullscreenchange", () => {
            expand.textContent = document.fullscreenElement === root ? "Exit full screen" : "Full screen";
        });
    }
    render();
    showView(window.location.hash, { scroll: true });
}
