(() => {
const events = [];
const seen = new Set();
const pixels = new Map(); // provider → IDs seen on the page; trimming events never removes them
const detailOrder = ["value", "currency", "transaction_id", "order_id", "shipping", "tax"];
const adsLabels = new Map([["value", "value"], ["currency_code", "currency"], ["oid", "transaction_id"], ["label", "label"]]);
const googleLabel = (key) => key === "cu" ? "currency" : /^epn?\.(.+)$/.exec(key)?.[1];
let lastPixelCount = -1;

// X sends the event data as one JSON object in a single parameter.
function jsonPairs(json) {
    try {
        const data = JSON.parse(json);
        if (!data || typeof data !== "object" || Array.isArray(data)) return [];
        return Object.entries(data).map(([key, value]) => [key, typeof value === "object" ? JSON.stringify(value) : String(value)]);
    } catch {
        return [];
    }
}

function parsePixelRequest(resource) {
    let url;
    try {
        url = new URL(resource.name);
    } catch {
        return null;
    }

    const host = url.hostname;
    const path = url.pathname.toLowerCase(); // only for matching: IDs are case-sensitive
    const query = url.searchParams;
    const analyticsHost = /(^|\.)(google-analytics\.com|analytics\.google\.com)$/.test(host);
    // Server-side tagging serves /g/collect from the site's own domain.
    const ga4 = path.endsWith("/g/collect") && (analyticsHost || (!/(^|\.)doubleclick\.net$/.test(host) && query.get("v") === "2" && query.get("tid")?.startsWith("G-")));
    const conversion = /^\/(?:pagead|ccm)\/conversion\/(\d+)\/?$/.exec(path)?.[1];
    const remarketing = /^\/pagead\/viewthroughconversion\/(\d+)\/?$/.exec(path)?.[1];
    let provider;
    let id;
    let name;
    let kind = "event";
    let label = () => undefined; // query key → label in `details`

    if (ga4 || (analyticsHost && (path === "/collect" || path === "/j/collect"))) {
        provider = "Google tag";
        id = query.get("tid");
        name = query.get("en") || (ga4 ? "Batch of events" : query.get("t"));
        label = googleLabel;
    } else if ((host === "www.google.com" || host === "pagead2.googlesyndication.com") && path === "/ccm/collect") {
        provider = "Google tag";
        id = query.get("tid");
        name = query.get("en");
        label = googleLabel;
    } else if (conversion && ["www.googleadservices.com", "googleads.g.doubleclick.net", "pagead2.googlesyndication.com", "www.google.com"].includes(host)) {
        provider = "Google tag";
        id = `AW-${conversion}`;
        name = "Conversion";
        label = (key) => adsLabels.get(key);
    } else if (remarketing && host === "googleads.g.doubleclick.net") {
        provider = "Google tag";
        id = `AW-${remarketing}`;
        name = "Remarketing";
        label = (key) => adsLabels.get(key);
    } else if (host === "www.facebook.com" && (path === "/tr" || path === "/tr/")) {
        provider = "Meta Pixel";
        id = query.get("id");
        name = query.get("ev");
        label = (key) => /^cd\[(.+)\]$/.exec(key)?.[1];
    } else if ((host === "analytics.twitter.com" || host === "analytics.x.com") && /^\/(?:1\/)?i\/adsctp?$/.test(path)) {
        provider = "X Pixel";
        const transaction = query.get("txn_id");
        const event = /^tw-([^-]+)-(.+)$/.exec(transaction);
        id = event ? event[1] : transaction;
        name = event ? `Event ${event[2]}` : transaction && "Page view";
    } else if (host === "alb.reddit.com" && (path === "/rp" || path === "/rp.gif")) {
        provider = "Reddit Pixel";
        id = query.get("id");
        name = query.get("event");
        label = (key) => key === "m.valueDecimal" ? "value" : /^m\.(.+)$/.exec(key)?.[1];
    } else if (host === "pixel-config.reddit.com" && /^\/pixels\/[^/]+\/config$/.test(path)) {
        provider = "Reddit Pixel";
        id = url.pathname.split("/")[2];
        kind = "configuration";
    } else if (host === "analytics.tiktok.com" && path === "/i18n/pixel/events.js" && query.get("sdkid")) {
        provider = "TikTok Pixel";
        id = query.get("sdkid");
        kind = "configuration";
    } else if (host === "analytics.tiktok.com" && path === "/api/v2/pixel") {
        provider = "TikTok Pixel";
        id = query.get("pixel_code");
        name = query.get("event");
    } else {
        return null;
    }

    const details = [];
    const parameters = [];
    for (const [key, value] of query) {
        const pairs = provider === "X Pixel" && key === "event" ? jsonPairs(value) : label(key) ? [[label(key), value]] : [];
        if (pairs.length) details.push(...pairs);
        else parameters.push([key, value]);
    }
    const rank = ([key]) => (detailOrder.indexOf(key) + 1) || detailOrder.length + 1;
    details.sort((a, b) => rank(a) - rank(b));
    const detail = (wanted) => details.find(([key]) => key === wanted)?.[1] || null;

    return {
        provider,
        id: id || null,
        name: name || null,
        kind,
        time: Math.round(performance.timeOrigin + resource.startTime),
        value: detail("value"),
        currency: detail("currency"),
        details,
        endpoint: `${url.origin}${url.pathname}`,
        parameters,
    };
}

// Keeps the newest 100 events, but never the last one of a pixel: the popup would lose a pixel the badge counts.
function trim() {
    const key = (event) => JSON.stringify([event.provider, event.id]);
    const sizes = new Map();
    let excess = -100;
    for (const event of events) {
        if (event.kind !== "event") continue;
        sizes.set(key(event), (sizes.get(key(event)) || 0) + 1);
        excess++;
    }
    for (let index = 0; excess > 0 && index < events.length; index++) {
        const event = events[index];
        if (event.kind !== "event" || sizes.get(key(event)) < 2) continue;
        sizes.set(key(event), sizes.get(key(event)) - 1);
        events.splice(index--, 1);
        excess--;
    }
}

function sendCount() {
    browser.runtime.sendMessage({ type: "pixelCount", count: lastPixelCount }).catch(() => {});
}

function record(resources) {
    for (const resource of resources) {
        const event = parsePixelRequest(resource);
        if (!event) continue;
        const key = `${resource.startTime}:${resource.name}`;
        if (seen.has(key)) continue;
        seen.add(key);
        // Only the observer's replay of buffered entries repeats itself; the newest 1000 keys cover it.
        if (seen.size > 1000) seen.delete(seen.values().next().value);
        if (!pixels.has(event.provider)) pixels.set(event.provider, new Set());
        if (event.id) pixels.get(event.provider).add(event.id);
        if (event.kind === "configuration" && events.some((other) => other.kind === "configuration" && other.provider === event.provider && other.id === event.id)) continue;
        events.push(event);
    }
    events.sort((a, b) => a.time - b.time);
    trim();
    let count = 0;
    for (const ids of pixels.values()) count += Math.max(1, ids.size);
    if (count !== lastPixelCount) {
        lastPixelCount = count;
        sendCount();
    }
}

record(performance.getEntriesByType("resource"));
new PerformanceObserver((list) => record(list.getEntries())).observe({ type: "resource", buffered: true });

// A page restored from the back/forward cache does not run this script again, but its badge is gone.
addEventListener("pageshow", (event) => {
    if (event.persisted) sendCount();
});

browser.runtime.onMessage.addListener((message) => {
    if (message.type !== "getEvents") return;
    return Promise.resolve(events.map((event) => {
        const ids = pixels.get(event.provider);
        return !event.id && ids.size === 1 ? { ...event, id: [...ids][0] } : event;
    }));
});
})();
