// Website demo only: stands in for Safari's `browser` API, so the real popup below runs on sample data.
(() => {
const now = Date.now();
const page = "https://shop.example.com/products/arc-table-lamp";
const price = [["value", "129.00"], ["currency", "USD"]];

// The same shape content.js returns; `ago` is in seconds.
function event(provider, id, name, ago, endpoint, details = [], parameters = []) {
    const detail = (wanted) => details.find(([key]) => key === wanted)?.[1] || null;
    return { provider, id, name, kind: "event", time: now - ago * 1000, value: detail("value"), currency: detail("currency"), details, endpoint, parameters };
}

const google = (name, ago, details, parameters) => event("Google tag", "G-7X2KQ4M9PD", name, ago, "https://region1.google-analytics.com/g/collect", details,
    parameters || [["v", "2"], ["tid", "G-7X2KQ4M9PD"], ["cid", "1284019376.1767180600"], ["sid", "1767181890"], ["en", name], ["dl", page], ["dt", "Arc table lamp"]]);
const meta = (id, name, ago, details) => event("Meta Pixel", id, name, ago, "https://www.facebook.com/tr/", details,
    [["id", id], ["ev", name], ["dl", page], ["sw", "1512"], ["sh", "982"], ["v", "2.9.179"], ["r", "stable"], ["fbp", "fb.1.1767180600412.583920174"]]);
const tiktok = (ago) => event("TikTok Pixel", "C9K2V5JC77U8T4M1QE0G", null, ago, "https://analytics.tiktok.com/api/v2/pixel");

const purchase = [
    ["v", "2"], ["tid", "G-7X2KQ4M9PD"], ["gtm", "45je6c11v9123456789za200"], ["_p", "1767182175884"], ["gcd", "13l3l3l3l1l1"], ["npa", "0"],
    ["dma", "0"], ["cid", "1284019376.1767180600"], ["ul", "en-us"], ["sr", "1512x982"], ["frm", "0"], ["pscdl", "noapi"], ["_s", "2"],
    ["sid", "1767181890"], ["sct", "1"], ["seg", "1"], ["dl", "https://shop.example.com/checkout/thank-you"],
    ["dr", "https://shop.example.com/checkout"], ["dt", "Order confirmed"], ["en", "purchase"], ["tfd", "2184"],
];

// Oldest first, as content.js sends them.
const events = {
    "?purchase": [
        google("page_view", 12),
        meta("481920573664210", "PageView", 12),
        google("purchase", 3, [...price, ["transaction_id", "10482"], ["shipping", "0.00"], ["tax", "10.32"]], purchase),
        meta("481920573664210", "Purchase", 3, price),
    ],
    "?two": [
        google("page_view", 10),
        meta("481920573664210", "PageView", 10),
        meta("203847561920384", "PageView", 10),
        google("view_item", 3, price),
        meta("481920573664210", "ViewContent", 3, price),
    ],
}[location.search] || [
    google("page_view", 32),
    meta("481920573664210", "PageView", 32),
    tiktok(32),
    google("view_item", 31, price),
    meta("481920573664210", "ViewContent", 31, price),
    tiktok(31),
    google("add_to_cart", 3, price),
    meta("481920573664210", "AddToCart", 3, price),
];

globalThis.browser = {
    tabs: {
        query: async () => [{ id: 1, url: page }],
        sendMessage: async () => events,
        reload: async () => {},
    },
};

// In Safari the popup sizes itself; here it fills the frame and only the list scrolls.
Object.assign(document.body.style, { width: "100%", height: "100vh", maxHeight: "none" });
document.querySelector("main").style.flex = "1";

// popup.js renders in microtasks, so a timer runs after the list exists.
if (location.search === "?purchase") setTimeout(() => { document.querySelector("details.event").open = true; });
})();
