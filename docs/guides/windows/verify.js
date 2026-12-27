(() => {
    "use strict";

    const byId = id => document.getElementById(id);
    const panel = byId("zip-check");
    const input = byId("zip-file");
    const status = byId("zip-status");
    const next = byId("zip-next");
    // The manual instructions and the checker share the same release fingerprints.
    const proOnly = panel.dataset.proOnly === "yes";
    const hasInstaller = !proOnly && Boolean(byId("exe-sha256"));
    const kinds = proOnly ? ["pro"] : ["sky", "pro", ...(hasInstaller ? ["exe"] : [])];
    const releases = kinds.map(kind => ({
        name: byId((kind === "pro" ? "pro" : "sky") + "-release").textContent.trim(),
        hash: byId(kind + "-sha256").textContent.trim(),
        extension: kind === "exe" ? ".exe" : ".zip",
        target: kind === "pro" ? "#pro-setup" : kind === "sky" && hasInstaller ? "#sky-zip" : "#start-demo",
        step: kind === "exe" ? "Open the installer in Downloads." :
            "Right-click this ZIP in Downloads and choose Extract All."
    }));
    // These rows are only present when the build includes the reviewed hashes.
    if (!proOnly && byId("previous-release")) {
        if (!hasInstaller || !byId("previous-zip-sha256") || !byId("previous-exe-sha256")) return;
        for (const type of ["zip", "exe"]) {
            releases.push({
                name: byId("previous-release").textContent.trim(),
                hash: byId("previous-" + type + "-sha256").textContent.trim(),
                extension: "." + type,
                target: type === "exe" ? "#start-demo" : "#sky-zip",
                step: "This is an earlier signed copy. Get the latest Sky update from the download button above."
            });
        }
    }
    if (byId("monthly-release")) {
        if (!byId("monthly-sha256")) return;
        releases.push({
            name: byId("monthly-release").textContent.trim(),
            hash: byId("monthly-sha256").textContent.trim(),
            extension: ".zip", target: "#pro-monthly-setup",
            step: "Right-click the ZIP, choose Extract All and check the C4 Industries 26 LLC signature before setup. Checking a ZIP doesn’t start a trial."
        });
    }
    if (!window.crypto?.subtle || !window.File?.prototype.arrayBuffer ||
        releases.some(r => !/^[a-f0-9]{64}$/.test(r.hash)) ||
        new Set(releases.map(r => r.hash)).size !== releases.length) return;

    let generation = 0;
    function reset() {
        generation++;
        input.value = "";
        next.hidden = true;
        next.removeAttribute("href");
        next.textContent = "";
        status.textContent = "";
        delete panel.dataset.result;
    }

    function show(kind, title, message) {
        panel.dataset.result = kind;
        const heading = document.createElement("strong");
        heading.textContent = title;
        status.replaceChildren(heading, document.createTextNode(message));
    }

    async function check(file) {
        reset();
        if (!file) return;
        const run = generation;
        const name = file.name.toLowerCase();
        if (proOnly && !name.endsWith(".zip")) {
            show("stop", "Leave this file closed.", "Sky downloads are paused for a security review. Choose your original Pro ZIP only.");
            return;
        }
        const candidates = releases.filter(r => name.endsWith(r.extension));
        if (!candidates.length) {
            show("stop", "Choose your download", hasInstaller ?
                "Select the Sky installer or the original ZIP. You can skip the .sha256 file." :
                "Select the original ZIP. You can skip the .sha256 file.");
            return;
        }
        // Web Crypto reads a complete buffer. Apply the same size ceiling as the site build.
        if (!file.size || file.size > 128 * 1024 * 1024) {
            show("stop", "Check the file size", "This file is empty or too large for this check. Leave it closed and choose the original download.");
            return;
        }
        show("busy", "Checking your download…", file.name);
        try {
            const bytes = await file.arrayBuffer();
            if (run !== generation) return;
            const hash = await window.crypto.subtle.digest("SHA-256", bytes);
            if (run !== generation) return;
            const value = Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, "0")).join("");
            const match = candidates.find(r => r.hash === value);
            if (!match) {
                if (proOnly) {
                    show("stop", "No Pro match. Keep this file closed.", "Sky downloads are paused. For Pro Monthly, get the current ZIP from Start here in your Payhip member area. For lifetime Pro, use your original receipt.");
                    return;
                }
                show("stop", "No match. Keep the file closed.", file.name + " doesn’t match a reviewed download. Get Sky from GitHub, lifetime Pro from your Payhip receipt or Pro Monthly from your member area.")
                return;
            }
            show("match", "Matches " + match.name, file.name + " matches this release. " + match.step);
            next.textContent = "View setup steps for " + match.name;
            next.href = match.target;
            next.hidden = false;
        } catch {
            if (run === generation) {
                show("stop", "Couldn’t check this file", "Wait for the download to finish and choose the file again. Leave it closed until you see a match.");
            }
        }
    }

    input.addEventListener("click", reset);
    input.addEventListener("change", () => check(input.files[0]));
    input.addEventListener("cancel", reset);
    next.addEventListener("click", () => {
        if (next.hash === "#sky-zip") byId("sky-zip").closest("details").open = true;
    });
    window.addEventListener("pagehide", reset);
    byId("zip-fallback").hidden = true;
    panel.hidden = false;
})();
