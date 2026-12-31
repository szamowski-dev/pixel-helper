function show(platform, enabled, useSettingsInsteadOfPreferences) {
    const body = document.body;
    body.classList.add(`platform-${platform}`);

    const on = enabled === true;
    body.classList.toggle("eye-opening", on && (body.classList.contains("state-off") || body.classList.contains("eye-opening")));
    body.classList.toggle("state-on", on);
    body.classList.toggle("state-off", enabled === false);

    const settings = useSettingsInsteadOfPreferences ? "Settings" : "Preferences";
    // Unchanged text is left alone, so VoiceOver announces the title only when it changes.
    const setText = (selector, text) => {
        const element = document.querySelector(selector);
        if (element.textContent !== text) {
            element.textContent = text;
        }
    };

    setText("h1", on ? "Pixel Helper is on" : "Turn on Pixel Helper");
    setText("header p", on ? "Open a website and click the eye to see its pixels." : "Safari asks for your permission first.");
    setText(".extensions-tab", `Safari ${settings}, Extensions tab`);
    setText(".status", on ? "On" : enabled === false ? "Off" : "");
    setText("button", on ? "Open Safari" : `Open Safari ${settings}…`);
    setText("a", on ? "Rate Pixel Helper" : "Need help?");
    document.querySelector("a").href = on
        ? "macappstore://apps.apple.com/app/id6815964698?action=write-review"
        : "https://pixel.szamowski.dev/support.html";
}

document.querySelector("button").addEventListener("click", () => {
    const action = document.body.classList.contains("state-on") ? "open-safari" : "open-preferences";
    webkit.messageHandlers.controller.postMessage(action);
});
