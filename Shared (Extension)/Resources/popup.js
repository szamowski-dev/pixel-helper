const providers = ["Google tag", "Meta Pixel", "TikTok Pixel", "Reddit Pixel", "X Pixel"];
const header = document.querySelector("header");
const summary = document.querySelector("#summary");
const list = document.querySelector("#list");
const footer = document.querySelector("footer");
const status = document.querySelector("#status");
const copyAll = document.querySelector("#copy-all");

const vendor = (provider) => provider.split(" ")[0];
const clock = (time) => new Date(time).toLocaleTimeString("en-GB");
const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;
const title = (block) => `${block.provider} ${block.id || "(ID not in the URL)"}`;

// Strings are appended as text nodes, so nothing from the page is ever parsed as HTML.
function el(tag, className, ...children) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    node.append(...children);
    return node;
}

function chevron(d) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "chevron");
    svg.setAttribute("viewBox", "0 0 16 16");
    svg.setAttribute("aria-hidden", "true");
    const line = document.createElementNS("http://www.w3.org/2000/svg", "path");
    line.setAttribute("d", d);
    svg.append(line);
    return svg;
}

function amount(value, currency) {
    if (value == null) return "";
    let text = value;
    // Anything that is not a plain number stays as sent: that is the bug the user is looking for.
    if (/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(value)) {
        let digits = currency ? 2 : 0;
        try {
            digits = new Intl.NumberFormat("en-US", { style: "currency", currency }).resolvedOptions().minimumFractionDigits;
        } catch {}
        text = new Intl.NumberFormat("en-US", { minimumFractionDigits: digits, maximumFractionDigits: 6 }).format(Number(value));
    }
    return currency ? `${text} ${currency}` : text;
}

// One block per provider and ID; its rows are newest first.
function toBlocks(events) {
    const blocks = new Map();
    for (const event of events) {
        const key = JSON.stringify([event.provider, event.id]);
        if (!blocks.has(key)) blocks.set(key, { provider: event.provider, id: event.id, events: [] });
        if (event.kind === "event") blocks.get(key).events.push(event);
    }
    return [...blocks.values()]
        .sort((a, b) => providers.indexOf(a.provider) - providers.indexOf(b.provider))
        .map((block) => {
            const rows = [];
            const silent = []; // nothing readable in the URL: counted together
            for (const event of block.events) {
                if (!event.name && !event.details.length && !event.parameters.length) silent.push(event.time);
                else rows.push({ time: event.time, name: event.name || "Event without a name", amount: amount(event.value, event.currency), event });
            }
            if (silent.length) rows.push({ time: Math.max(...silent), name: `${plural(silent.length, "event")} sent`, amount: "" });
            rows.sort((a, b) => b.time - a.time);
            return { ...block, rows };
        });
}

// Same rule as the badge: events without an ID are a pixel of their own only when no ID is known.
function countPixels(blocks) {
    return providers.reduce((sum, provider) => {
        const own = blocks.filter((block) => block.provider === provider);
        return sum + (own.length && Math.max(1, own.filter((block) => block.id).length));
    }, 0);
}

function allText(host, blocks) {
    return [`Pixels on ${host}`, ...blocks.map((block) => [
        title(block),
        ...(block.rows.length ? block.rows.map((row) => [clock(row.time), row.name, row.amount].filter(Boolean).join(" ")) : ["No events yet."]),
    ].join("\n"))].join("\n\n");
}

function eventText(block, row) {
    return [
        title(block),
        `${row.name}, ${new Date(row.time).toLocaleString("sv-SE")}`,
        row.event.endpoint,
        "",
        ...[...row.event.details, ...row.event.parameters].map(([key, value]) => `${key}: ${value}`),
    ].join("\n");
}

async function copy(button, text, show) {
    let label = "Copied";
    try {
        await navigator.clipboard.writeText(text);
    } catch {
        label = "Can’t copy";
    }
    status.textContent = label;
    show(label);
    clearTimeout(button.timer);
    button.timer = setTimeout(() => {
        status.textContent = "";
        show();
    }, 1500);
}

function definitions(pairs) {
    return el("dl", "", ...pairs.flatMap(([key, value]) => [el("dt", "", key), el("dd", "", value)]));
}

function eventData(block, row) {
    const { details, parameters, endpoint, name } = row.event;
    const data = el("div", "data");
    if (name === "Batch of events") data.append(el("p", "note", "Google sent these events together in the request body, which Pixel Helper can’t read."));
    if (details.length) data.append(definitions(details));
    const technical = el("details", "tech",
        el("summary", "", chevron("M6 12L10 8L6 4"), plural(parameters.length, "technical parameter")),
        definitions([["request", endpoint], ...parameters]));
    technical.open = !details.length;
    const button = el("button", "copy", "Copy event");
    button.type = "button";
    button.addEventListener("click", () => copy(button, eventText(block, row), (label) => { button.textContent = label || "Copy event"; }));
    data.append(el("div", "last", technical, button));
    return data;
}

function eventRow(block, row, newest) {
    const marker = el("span", newest - row.time <= 5000 ? "marker lit" : "marker");
    marker.setAttribute("aria-hidden", "true");
    const label = el("span", "", row.name);
    label.title = row.name;
    const name = el("span", "name", label);
    const sum = el("span", "amount", row.amount);
    sum.title = row.amount;
    const time = el("time", "", clock(row.time));
    time.title = new Date(row.time).toLocaleString();
    const cells = [marker, name, sum, time];

    if (!row.event) {
        return el("div", "", el("div", "row", ...cells),
            el("p", "note", `${vendor(block.provider)} keeps event names and values in the request body, which Pixel Helper can’t read.`));
    }
    name.append(chevron("M4 6L8 10L12 6"));
    return el("details", "event", el("summary", "row", ...cells), eventData(block, row));
}

function blockElement(block, newest) {
    const logo = el("img", "");
    logo.src = `images/provider-${vendor(block.provider).toLowerCase()}.svg`;
    logo.alt = "";
    const section = el("section", "block",
        el("div", "head", el("span", "logo", logo), el("h2", "", block.provider), el("span", "id", block.id || "ID not in the URL")));
    if (!block.rows.length) section.append(el("p", "note", "No events yet."));
    const rows = block.rows.map((row) => eventRow(block, row, newest));
    section.append(...rows);
    if (rows.length > 4) {
        const rest = rows.slice(3);
        for (const row of rest) row.hidden = true;
        const more = el("button", "more", `Show ${rest.length} more`);
        more.type = "button";
        more.addEventListener("click", () => {
            for (const row of rest) row.hidden = false;
            more.hidden = true;
            // A row with details is focused on its summary; the "events sent" row needs a tabindex.
            const target = rest[0].className === "event" ? rest[0].children[0] : rest[0];
            if (target === rest[0]) target.tabIndex = -1;
            target.focus();
        });
        section.append(more);
    }
    return section;
}

function showState(name, host) {
    if (host) {
        document.querySelector("#host").textContent = host;
        summary.hidden = true;
        header.hidden = false;
    }
    document.querySelector(`#state-${name}`).hidden = false;
}

function showPixels(host, events) {
    const blocks = toBlocks(events);
    const times = events.filter((event) => event.kind === "event").map((event) => event.time);
    const newest = Math.max(...times);
    const total = !times.length ? "no events yet" : times.length >= 100 ? "latest 100 events" : plural(times.length, "event");

    document.querySelector("#host").textContent = host;
    summary.textContent = `${plural(countPixels(blocks), "pixel")}, ${total}`;
    header.hidden = false;

    copyAll.hidden = false;
    copyAll.addEventListener("click", () => copy(copyAll, allText(host, blocks), (label) => {
        copyAll.setAttribute("aria-label", label || "Copy all events");
        copyAll.title = label || "Copy all events";
        copyAll.className = label === "Copied" ? "done" : "";
    }));

    list.append(...blocks.map((block) => blockElement(block, newest)));
    list.hidden = false;

    const missing = providers.filter((provider) => !blocks.some((block) => block.provider === provider));
    footer.textContent = `Not on this page: ${missing.map(vendor).join(", ")}`;
    footer.hidden = !missing.length;
}

async function load() {
    const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id || !/^https?:/.test(tab.url || "")) return showState("web");

    for (const button of document.querySelectorAll(".reload")) {
        button.addEventListener("click", async () => {
            await browser.tabs.reload(tab.id);
            window.close();
        });
    }

    const host = new URL(tab.url).hostname;
    let events;
    try {
        events = await Promise.race([
            browser.tabs.sendMessage(tab.id, { type: "getEvents" }),
            new Promise((resolve) => setTimeout(resolve, 1500)),
        ]);
    } catch {}
    if (!Array.isArray(events)) return showState("blocked", host);
    if (!events.length) return showState("empty", host);
    showPixels(host, events);
}

load();
