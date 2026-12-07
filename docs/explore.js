(() => {
    "use strict";

    function enhanceShowcase(showcase) {
        const tablist = showcase.querySelector("[data-feature-tabs]");
        if (!tablist) return;

        const tabs = Array.from(tablist.querySelectorAll('button[role="tab"][aria-controls]'));
        const panels = tabs.map(tab => document.getElementById(tab.getAttribute("aria-controls")));
        if (!tabs.length || panels.some(panel => !panel?.matches("[data-feature-panel]") || !showcase.contains(panel))) return;

        const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
        let selectedIndex = -1;
        let transitionTimeout;

        function setTabStop(index) {
            tabs.forEach((tab, position) => { tab.tabIndex = position === index ? 0 : -1; });
        }

        function activate(index, animate) {
            setTabStop(index);
            if (index === selectedIndex) return;

            window.clearTimeout(transitionTimeout);
            selectedIndex = index;
            tabs.forEach((tab, position) => {
                tab.setAttribute("aria-selected", String(position === index));
                panels[position].hidden = position !== index;
                panels[position].classList.remove("is-entering");
            });

            if (animate && !reducedMotion.matches) {
                const panel = panels[index];
                panel.classList.add("is-entering");
                transitionTimeout = window.setTimeout(() => panel.classList.remove("is-entering"), 350);
            }
        }

        tabs.forEach((tab, index) => {
            const panel = panels[index];
            panel.setAttribute("role", "tabpanel");
            panel.setAttribute("aria-labelledby", tab.id);
            panel.tabIndex = 0;

            // Enter and Space produce the same native button click as pointer and touch input.
            tab.addEventListener("click", () => activate(index, true));
            tab.addEventListener("keydown", event => {
                let nextIndex;
                switch (event.key) {
                    case "ArrowLeft": nextIndex = (index + tabs.length - 1) % tabs.length; break;
                    case "ArrowRight": nextIndex = (index + 1) % tabs.length; break;
                    case "Home": nextIndex = 0; break;
                    case "End": nextIndex = tabs.length - 1; break;
                    default: return;
                }
                event.preventDefault();
                setTabStop(nextIndex);
                tabs[nextIndex].focus();
            });
        });

        tablist.addEventListener("focusout", event => {
            if (!tablist.contains(event.relatedTarget)) setTabStop(selectedIndex);
        });

        const initial = tabs.findIndex(tab => tab.getAttribute("aria-selected") === "true");
        activate(initial < 0 ? 0 : initial, false);
        tablist.hidden = false;
    }

    const sampleDevices = new Map([
        ["laptop", { name: "Studio laptop", address: "192.0.2.31", note: "A laptop listed in the sample Wi-Fi inventory." }],
        ["tablet", { name: "Hallway tablet", address: "192.0.2.45", note: "A tablet listed in the sample Wi-Fi inventory." }],
        ["speaker", { name: "Kitchen speaker", address: "192.0.2.72", note: "A connected speaker listed in the sample Wi-Fi inventory." }]
    ]);

    function enhanceDeviceSample() {
        const picker = document.querySelector("[data-sample-device]");
        const name = document.querySelector("[data-device-name]");
        const address = document.querySelector("[data-device-address]");
        const note = document.querySelector("[data-device-note]");
        if (!picker || !name || !address || !note) return;

        function showDevice() {
            const device = sampleDevices.get(picker.value);
            if (!device) return;
            name.textContent = device.name;
            address.textContent = device.address;
            note.textContent = device.note;
        }

        picker.addEventListener("change", showDevice);
        showDevice();
        const controls = picker.closest("[data-sample-interaction]");
        if (controls) controls.hidden = false;
    }

    function enhanceDnsSample() {
        const picker = document.querySelector("[data-dns-filter]");
        const count = document.querySelector("[data-dns-count]");
        const rows = Array.from(document.querySelectorAll("[data-dns-client]"));
        if (!picker || !count || !rows.length) return;

        function filterRows() {
            let visible = 0;
            for (const row of rows) {
                const show = picker.value === "all" || row.dataset.dnsClient === picker.value;
                row.hidden = !show;
                if (show) visible += 1;
            }
            count.textContent = visible === 1 ? "1 sample lookup shown." : `${visible} sample lookups shown.`;
        }

        picker.addEventListener("change", filterRows);
        filterRows();
        const controls = picker.closest("[data-dns-interaction]");
        if (controls) controls.hidden = false;
    }

    function enhanceScreenshots() {
        const dialog = document.querySelector("[data-screenshot-dialog]");
        if (typeof dialog?.showModal !== "function") return;

        const title = dialog.querySelector("h2");
        const preview = dialog.querySelector("img");
        document.querySelectorAll(".feature-figure .image-link").forEach(link => {
            link.addEventListener("click", event => {
                if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
                const screenshot = link.querySelector("img");
                title.textContent = link.querySelector(".screenshot-caption").firstChild.textContent.trim();
                preview.alt = screenshot.alt;
                preview.src = link.href;
                dialog.showModal();
                event.preventDefault();
            });
        });
    }

    document.querySelectorAll("[data-feature-showcase]").forEach(enhanceShowcase);
    enhanceDeviceSample();
    enhanceDnsSample();
    enhanceScreenshots();
})();
