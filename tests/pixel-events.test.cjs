const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = (name) => fs.readFileSync(path.join(__dirname, "../Shared (Extension)/Resources", name), "utf8");
const plain = (value) => JSON.parse(JSON.stringify(value)); // values from a vm context have foreign prototypes
const settle = () => new Promise((resolve) => setTimeout(resolve, 5));

let clockTick = 0;
const entries = (...urls) => urls.map((name) => ({ name, startTime: ++clockTick * 1000 }));

function page(initial = []) {
    const messages = [];
    const handlers = {};
    let observe;
    let listener;
    vm.runInNewContext(source("content.js"), {
        URL,
        performance: { timeOrigin: 0, getEntriesByType: () => initial },
        browser: { runtime: { onMessage: { addListener: (value) => { listener = value; } }, sendMessage: (value) => { messages.push(value.count); return Promise.resolve(); } } },
        PerformanceObserver: class {
            constructor(callback) { observe = (list) => callback({ getEntries: () => list }); }
            observe() {}
        },
        addEventListener: (type, value) => { handlers[type] = value; },
    });
    return { messages, handlers, observe, events: async () => plain(await listener({ type: "getEvents" })) };
}

async function parse(url) {
    return (await page(entries(url)).events())[0];
}

async function testParsing() {
    const table = [
        // url, provider, id, name, kind, details
        ["https://region1.google-analytics.com/g/collect?v=2&tid=G-7X2KQ4M9PD&cid=1.2&en=purchase&ep.coupon=A&epn.tax=10.32&cu=USD&epn.value=129&ep.transaction_id=10482&epn.shipping=0", "Google tag", "G-7X2KQ4M9PD", "purchase", "event",
            [["value", "129"], ["currency", "USD"], ["transaction_id", "10482"], ["shipping", "0"], ["tax", "10.32"], ["coupon", "A"]]],
        ["https://metrics.shop.example/Deep/g/collect?v=2&tid=G-ServerSide&en=page_view", "Google tag", "G-ServerSide", "page_view", "event", []],
        ["https://www.google-analytics.com/g/collect?v=2&tid=G-BATCH", "Google tag", "G-BATCH", "Batch of events", "event", []],
        ["https://www.google-analytics.com/j/collect?tid=UA-1-2&t=pageview", "Google tag", "UA-1-2", "pageview", "event", []],
        ["https://analytics.google.com/collect?tid=UA-1-2&t=event", "Google tag", "UA-1-2", "event", "event", []],
        ["https://www.google.com/ccm/collect?tid=AW-10345678901&en=add_to_cart", "Google tag", "AW-10345678901", "add_to_cart", "event", []],
        ["https://pagead2.googlesyndication.com/ccm/collect?tid=AW-1&en=page_view", "Google tag", "AW-1", "page_view", "event", []],
        ["https://www.googleadservices.com/pagead/conversion/10345678901/?label=AbC-d&oid=77&currency_code=EUR&value=5", "Google tag", "AW-10345678901", "Conversion", "event",
            [["value", "5"], ["currency", "EUR"], ["transaction_id", "77"], ["label", "AbC-d"]]],
        ["https://www.google.com/ccm/conversion/123/?value=1", "Google tag", "AW-123", "Conversion", "event", [["value", "1"]]],
        ["https://googleads.g.doubleclick.net/pagead/viewthroughconversion/123/?random=9", "Google tag", "AW-123", "Remarketing", "event", []],
        ["https://www.facebook.com/tr/?id=481920573664210&ev=Purchase&cd[content_ids]=%5B1%5D&cd[currency]=USD&cd[value]=129.00", "Meta Pixel", "481920573664210", "Purchase", "event",
            [["value", "129.00"], ["currency", "USD"], ["content_ids", "[1]"]]],
        ["https://www.facebook.com/tr?id=1&ev=PageView", "Meta Pixel", "1", "PageView", "event", []],
        ["https://analytics.twitter.com/1/i/adsct?txn_id=tw-oq8tz-oq8u1&event=%7B%22currency%22%3A%22USD%22%2C%22value%22%3A129%2C%22contents%22%3A%5B%7B%22id%22%3A1%7D%5D%7D", "X Pixel", "oq8tz", "Event oq8u1", "event",
            [["value", "129"], ["currency", "USD"], ["contents", '[{"id":1}]']]],
        ["https://analytics.x.com/i/adsct?txn_id=oq8tz&event=%7B%7D", "X Pixel", "oq8tz", "Page view", "event", []],
        ["https://analytics.x.com/1/i/adsct?txn_id=oq8tz&event=%7Bbroken", "X Pixel", "oq8tz", "Page view", "event", []],
        ["https://analytics.twitter.com/1/i/adsctp", "X Pixel", null, null, "event", []],
        ["https://alb.reddit.com/rp.gif?id=a2_AbC&event=Purchase&m.currency=USD&m.valueDecimal=12.5&m.itemCount=2", "Reddit Pixel", "a2_AbC", "Purchase", "event",
            [["value", "12.5"], ["currency", "USD"], ["itemCount", "2"]]],
        ["https://alb.reddit.com/rp?id=a2_AbC&event=PageVisit", "Reddit Pixel", "a2_AbC", "PageVisit", "event", []],
        ["https://pixel-config.reddit.com/pixels/a2_J1933bXzy/config", "Reddit Pixel", "a2_J1933bXzy", null, "configuration", []],
        ["https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=C9K2V5JC77&lib=ttq", "TikTok Pixel", "C9K2V5JC77", null, "configuration", []],
        ["https://analytics.tiktok.com/api/v2/pixel", "TikTok Pixel", null, null, "event", []],
    ];
    for (const [url, provider, id, name, kind, details] of table) {
        const event = await parse(url);
        assert.ok(event, url);
        assert.deepEqual([event.provider, event.id, event.name, event.kind, event.details], [provider, id, name, kind, details], url);
    }

    const meta = await parse(table[10][0]);
    assert.deepEqual([meta.value, meta.currency], ["129.00", "USD"]);
    assert.deepEqual(meta.parameters, [["id", "481920573664210"], ["ev", "Purchase"]]);
    assert.equal(meta.endpoint, "https://www.facebook.com/tr/");
    const broken = await parse(table[14][0]);
    assert.deepEqual(broken.parameters.at(-1), ["event", "{broken"]);
    assert.equal(broken.value, null);

    for (const url of [
        "https://t.co/1/i/adsct?txn_id=oq8tz",
        "https://www.google.com/pagead/1p-conversion/123/",
        "https://www.google.com/ccm/s/collect?tid=AW-1",
        "https://stats.g.doubleclick.net/g/collect?v=2&tid=G-1",
        "https://shop.example/g/collect?v=1&tid=G-1",
        "https://shop.example/g/collect?v=2&tid=AW-1",
        "https://shop.example/tr/?id=1",
        "https://analytics.tiktok.com/api/v2/pixel/act",
        "https://www.redditstatic.com/ads/pixel.js",
    ]) assert.equal(await parse(url), undefined, url);
}

const meta = (id, event = "PageView") => `https://www.facebook.com/tr/?id=${id}&ev=${event}`;
const tiktok = "https://analytics.tiktok.com/api/v2/pixel";
const sdk = (id) => `https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=${id}`;

async function testCountsAndTrimming() {
    const oneId = page(entries(tiktok, sdk("T1")));
    assert.equal(oneId.messages.at(-1), 1);
    assert.deepEqual((await oneId.events()).map((event) => event.id), ["T1", "T1"]);

    const twoIds = page(entries(sdk("T1"), sdk("T2"), tiktok));
    assert.equal(twoIds.messages.at(-1), 2);
    assert.equal((await twoIds.events()).at(-1).id, null);

    assert.equal(page(entries(tiktok, tiktok)).messages.at(-1), 1);
    assert.deepEqual(page().messages, [0]);

    const buffered = entries(sdk("T1"), sdk("T1"), meta("old"), ...Array.from({ length: 150 }, () => meta("busy")));
    const full = page(buffered);
    full.observe(buffered); // Safari replays buffered entries.
    const events = await full.events();
    assert.equal(events.filter((event) => event.kind === "event").length, 100);
    assert.equal(events.filter((event) => event.kind === "configuration").length, 1);
    assert.ok(events.some((event) => event.id === "old"), "the last event of a pixel survives trimming");
    assert.deepEqual(full.messages, [3]);

    full.handlers.pageshow({ persisted: false });
    assert.deepEqual(full.messages, [3]);
    full.handlers.pageshow({ persisted: true });
    assert.deepEqual(full.messages, [3, 3]);
    full.observe(entries(meta("new")));
    assert.equal(full.messages.at(-1), 4);
}

async function testBackground() {
    let listener;
    const calls = [];
    const action = Object.fromEntries(["setBadgeText", "setBadgeBackgroundColor", "setIcon"].map((name) => [name, (value) => { calls.push([name, plain(value)]); return Promise.resolve(); }]));
    vm.runInNewContext(source("background.js"), { browser: { runtime: { onMessage: { addListener: (value) => { listener = value; } } }, action } });
    await listener({ type: "pixelCount", count: 5 }, { tab: { id: 42 } });
    await listener({ type: "pixelCount", count: 0 }, { tab: { id: 42 } });
    assert.deepEqual(calls[0], ["setBadgeText", { tabId: 42, text: "5" }]);
    assert.deepEqual(calls[1], ["setBadgeBackgroundColor", { tabId: 42, color: "#FA4E43" }]);
    assert.deepEqual(calls[2], ["setIcon", { tabId: 42, path: { 16: "images/toolbar-pixel-16.png", 19: "images/toolbar-pixel-19.png", 32: "images/toolbar-pixel-32.png", 38: "images/toolbar-pixel-38.png" } }]);
    assert.equal(calls[3][1].text, "");
    assert.equal(calls[5][1].path[16], "images/toolbar-16.png");
}

class Element {
    constructor(tag) { Object.assign(this, { tag, className: "", hidden: false, children: [], attributes: {}, listeners: {} }); }
    append(...children) { this.children.push(...children); }
    setAttribute(name, value) { this.attributes[name] = value; if (name === "class") this.className = value; }
    addEventListener(name, value) { this.listeners[name] = value; }
    focus() { this.focused = true; }
    get textContent() { return this.children.map((child) => typeof child === "string" ? child : child.textContent).join(""); }
    set textContent(value) { this.children = [value]; }
    all(match) {
        const found = [];
        for (const child of this.children) {
            if (typeof child === "string") continue;
            if (match(child)) found.push(child);
            found.push(...child.all(match));
        }
        return found;
    }
    byClass(name) { return this.all((node) => node.className.split(" ").includes(name)); }
}

async function popup(events, { url = "https://shop.example.com/x", send } = {}) {
    const nodes = {};
    const reload = new Element("button");
    const copied = [];
    const calls = [];
    vm.runInNewContext(source("popup.js"), {
        URL, Intl,
        setTimeout: (callback) => setImmediate(callback),
        clearTimeout: () => {},
        window: { close: () => calls.push("close") },
        navigator: { clipboard: { writeText: async (text) => { copied.push(text); } } },
        document: {
            querySelector: (selector) => nodes[selector] ||= Object.assign(new Element(selector), { hidden: true }),
            querySelectorAll: () => [reload],
            createElement: (tag) => new Element(tag),
            createElementNS: (namespace, tag) => new Element(tag),
        },
        browser: { tabs: {
            query: async () => [{ id: 42, url }],
            sendMessage: send || (async () => events),
            reload: async (id) => calls.push(`reload ${id}`),
        } },
    });
    await settle();
    const shown = (selector) => !!nodes[selector] && !nodes[selector].hidden;
    return { nodes, reload, copied, calls, shown, state: ["web", "blocked", "empty"].find((name) => shown(`#state-${name}`)) };
}

async function testPopupStates() {
    const web = await popup([], { url: "favorites://" });
    assert.equal(web.state, "web");
    assert.equal(web.shown("header"), false);

    for (const send of [async () => undefined, async () => { throw new Error("no receiver"); }, () => new Promise(() => {})]) {
        const blocked = await popup(null, { send });
        assert.equal(blocked.state, "blocked");
        assert.equal(blocked.nodes["#host"].textContent, "shop.example.com");
        await blocked.reload.listeners.click();
        assert.deepEqual(blocked.calls, ["reload 42", "close"]);
    }

    const empty = await popup([]);
    assert.equal(empty.state, "empty");
    assert.equal(empty.shown("#copy-all"), false);
    assert.equal(empty.shown("footer"), false);
}

async function testPopupList() {
    const source = page(entries(
        "https://analytics.x.com/i/adsct?txn_id=oq8tz",
        "https://www.facebook.com/tr/?id=2&ev=Purchase&cd[value]=129%2C00&cd[currency]=USD",
        sdk("T1"), tiktok, tiktok,
        "https://www.google-analytics.com/g/collect?v=2&tid=G-1&en=page_view",
        "https://www.google-analytics.com/g/collect?v=2&tid=G-1&en=purchase&epn.value=129&cu=USD&ep.note=%3Cimg%20src%3Dx%3E",
        "https://www.google-analytics.com/g/collect?v=2&tid=G-1&en=yen&epn.value=5000&cu=JPY",
        "https://www.google-analytics.com/g/collect?v=2&tid=G-1&en=idr&epn.value=12849900&cu=IDR",
        "https://www.google-analytics.com/g/collect?v=2&tid=G-1&en=plain&epn.value=1234.5",
    ));
    const view = await popup(await source.events());
    const list = view.nodes["#list"];
    assert.equal(view.nodes["#summary"].textContent, "4 pixels, 9 events");
    assert.deepEqual(list.all((node) => node.tag === "h2").map((node) => node.textContent), ["Google tag", "Meta Pixel", "TikTok Pixel", "X Pixel"]);
    assert.equal(view.nodes.footer.textContent, "Not on this page: Reddit");
    // IDR decimals come from the engine's ICU: 2 in WebKit, 0 in some Node builds.
    const amounts = list.byClass("amount").map((node) => node.textContent.replace(".00 IDR", " IDR")).filter(Boolean);
    assert.deepEqual(amounts, ["1,234.5", "12,849,900 IDR", "5,000 JPY", "129.00 USD", "129,00 USD"]);
    assert.ok(list.textContent.includes("2 events sent"));
    assert.ok(list.textContent.includes("TikTok keeps event names and values in the request body"));
    assert.ok(list.textContent.includes("<img src=x>")); // shown as text
    assert.equal(list.all((node) => node.tag === "img").length, 4); // only the provider logos

    const [more] = list.byClass("more");
    assert.equal(more.textContent, "Show 2 more");
    const hidden = list.byClass("event").filter((node) => node.hidden);
    assert.equal(hidden.length, 2);
    more.listeners.click();
    assert.equal(hidden.some((node) => node.hidden), false);
    assert.equal(hidden[0].children[0].focused, true);

    await view.nodes["#copy-all"].listeners.click();
    assert.equal(view.nodes["#status"].textContent, "Copied");
    assert.match(view.copied[0], /^Pixels on shop\.example\.com\n\nGoogle tag G-1\n\d\d:\d\d:\d\d plain 1,234\.5\n/);
    assert.match(view.copied[0], /TikTok Pixel T1\n\d\d:\d\d:\d\d 2 events sent\n/);

    const purchase = list.byClass("event").find((node) => node.textContent.startsWith("purchase"));
    const [button] = purchase.byClass("copy");
    await button.listeners.click();
    assert.equal(button.textContent, "Copied");
    assert.match(view.copied[1], /^Google tag G-1\npurchase, \d{4}-\d\d-\d\d \d\d:\d\d:\d\d\nhttps:\/\/www\.google-analytics\.com\/g\/collect\n\nvalue: 129\ncurrency: USD\n/);
    await settle();
    assert.equal(button.textContent, "Copy event");

    const configured = await popup(await page(entries(sdk("T1"))).events());
    assert.equal(configured.nodes["#summary"].textContent, "1 pixel, no events yet");
    assert.ok(configured.nodes["#list"].textContent.includes("No events yet."));

    const single = await popup(await page(entries(meta("1"))).events());
    assert.equal(single.nodes["#summary"].textContent, "1 pixel, 1 event");

    const busy = await popup(await page(entries(...Array.from({ length: 120 }, () => meta("1")))).events());
    assert.equal(busy.nodes["#summary"].textContent, "1 pixel, latest 100 events");
}

(async () => {
    await testParsing();
    await testCountsAndTrimming();
    await testBackground();
    await testPopupStates();
    await testPopupList();
    console.log("Pixel Helper tests passed");
})().catch((error) => { console.error(error); process.exitCode = 1; });
