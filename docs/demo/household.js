export const catalog = {
    ipad: {
        name: "iPad", type: "Tablet", activities: [
            { name: "Open a weather app", domains: ["forecast.weather.example", "maps.weather.example"] },
            { name: "Check for app updates", domains: ["updates.apps.example"] },
            { name: "Open a website", domains: ["www.news.example", "images.news.example"] },
        ],
    },
    firetv: {
        name: "Fire TV Stick", type: "Streaming device", activities: [
            { name: "Open a streaming app", domains: ["catalog.stream.example", "images.stream.example"] },
            { name: "Start a movie", domains: ["video.stream.example", "captions.stream.example", "ads.stream.example"], blocked: "ads.stream.example" },
            { name: "Check for system updates", domains: ["updates.tv.example"] },
        ],
    },
    iphone: {
        name: "iPhone", type: "Phone", activities: [
            { name: "Sync photos", domains: ["photos.backup.example", "account.backup.example"] },
            { name: "Open a maps app", domains: ["tiles.maps.example", "search.maps.example"] },
        ],
    },
    android: {
        name: "Android phone", type: "Phone", activities: [
            { name: "Check for app updates", domains: ["store.apps.example", "updates.apps.example"] },
            { name: "Open a weather app", domains: ["forecast.weather.example"] },
        ],
    },
    "smart-tv": {
        name: "Smart TV", type: "Television", activities: [
            { name: "Open the TV home screen", domains: ["guide.tv.example", "artwork.tv.example"] },
            { name: "Start a show", domains: ["video.stream.example", "captions.stream.example"] },
        ],
    },
    console: {
        name: "Game console", type: "Gaming", activities: [
            { name: "Check for game updates", domains: ["updates.games.example", "content.games.example"] },
            { name: "Open the game store", domains: ["store.games.example", "images.games.example"] },
        ],
    },
    doorbell: {
        name: "Video doorbell", type: "Smart home", activities: [
            { name: "Open the camera’s live view", domains: ["camera.home.example", "account.home.example"] },
            { name: "Send a motion alert", domains: ["alerts.home.example"] },
        ],
    },
    speaker: {
        name: "Smart speaker", type: "Audio", activities: [
            { name: "Start a playlist", domains: ["library.music.example", "audio.music.example"] },
            { name: "Check for firmware updates", domains: ["updates.audio.example"] },
        ],
    },
    thermostat: {
        name: "Smart thermostat", type: "Smart home", activities: [
            { name: "Refresh outdoor temperature", domains: ["forecast.weather.example"] },
            { name: "Sync a heating schedule", domains: ["schedule.home.example"] },
        ],
    },
    laptop: {
        name: "Windows laptop", type: "Computer", activities: [
            { name: "Open a website", domains: ["www.news.example", "images.news.example"] },
            { name: "Check for system updates", domains: ["updates.computer.example"] },
        ],
    },
    "linux-laptop": {
        name: "Linux laptop", type: "Computer", activities: [
            { name: "Open a website", domains: ["www.news.example", "images.news.example"] },
            { name: "Check for software updates", domains: ["packages.linux.example", "mirrors.linux.example"] },
        ],
    },
    printer: {
        name: "Wi-Fi printer", type: "Printer", activities: [
            { name: "Check for firmware updates", domains: ["updates.printer.example"] },
            { name: "Check ink and supplies", domains: ["supplies.printer.example"] },
        ],
    },
};

export const routes = {
    adguard: {
        label: "Send to AdGuard Home",
        via: "AdGuard Home receives the request.",
        result: "The device appears by name in this sample log.",
    },
    router: {
        label: "Router sends the request",
        via: "The router sends the request under its own address.",
        result: "Home router appears in the log. The original device isn’t identified there.",
    },
    other: {
        label: "Use a different DNS service",
        via: "Another DNS service receives the request.",
        result: "AdGuard Home receives nothing, so its log gets no new entry.",
    },
    cached: {
        label: "Reuse an answer saved on the device",
        via: "The device already has a saved answer. This is called a device cache.",
        result: "The device makes no new lookup, so its log gets no new entry.",
    },
};

export const dockerExamples = {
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
