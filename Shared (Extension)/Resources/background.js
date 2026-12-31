browser.runtime.onMessage.addListener((message, sender) => {
    if (message.type !== "pixelCount" || sender.tab?.id == null) return;
    const tabId = sender.tab.id;
    const icon = message.count ? "toolbar-pixel" : "toolbar";
    return Promise.all([
        browser.action.setBadgeText({ tabId, text: message.count ? String(message.count) : "" }),
        browser.action.setBadgeBackgroundColor({ tabId, color: "#FA4E43" }),
        browser.action.setIcon({ tabId, path: Object.fromEntries([16, 19, 32, 38].map((size) => [size, `images/${icon}-${size}.png`])) }),
    ]);
});
