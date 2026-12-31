// The website demo runs the real popup: fail when its copies drift from the extension.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const read = (file) => fs.readFileSync(path.join(__dirname, "..", file));
const original = (file) => read(`Shared (Extension)/Resources/${file}`);
const icons = ["google", "meta", "tiktok", "reddit", "x"].map((name) => `images/provider-${name}.svg`);

for (const file of ["popup.html", "popup.css", ...icons]) assert.ok(read(`docs/demo/${file}`).equals(original(file)), file);
assert.ok(read("docs/demo/popup.js").equals(Buffer.concat([read("docs/demo/sample.js"), original("popup.js")])), "popup.js");
console.log("Site demo matches the extension.");
