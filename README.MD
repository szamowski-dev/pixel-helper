<img src="docs/icon.png" width="72" height="72" alt="">

# Pixel Helper for Safari

See which tracking pixels a page fires. Pixel Helper is an open-source Safari extension for Mac that finds Google, Meta, TikTok, Reddit and X pixels and shows their IDs, events, values and times.

**[Get it on the Mac App Store](https://apps.apple.com/app/apple-store/id6815964698?pt=128724444&ct=Github&mt=8)** · [Website](https://pixel.szamowski.dev/) · [Support](https://pixel.szamowski.dev/support.html) · [Privacy](https://pixel.szamowski.dev/privacy.html)

![Pixel Helper popup in Safari with a Google tag and a Meta pixel](docs/og.png)

## What it shows

Click the eye in the toolbar to see one list, grouped by platform and pixel ID. Click an event to see its details or to copy it. The badge counts the pixels on the page: one for each platform and ID.

| Platform | Events | Values and other data |
| --- | --- | --- |
| Google tag: Google Ads and Analytics 4, also when it is served from the site's own domain | Names. Events sent together in one request appear as "Batch of events" | Yes, except in a batch |
| Meta Pixel | Names | Yes |
| TikTok Pixel | Only how many were sent | No |
| Reddit Pixel | Names | Almost never |
| X Pixel | Event IDs | Yes |

Pixel Helper reads the addresses of requests, not their bodies. TikTok, for example, keeps event names and values in the body. It doesn't see events sent from a server, and a sent request doesn't prove that the platform accepted it.

Everything stays in Safari on your Mac. There is no account and no analytics, and nothing is sent or saved.

## Build from source

1. Open `Pixel Helper.xcodeproj` in Xcode 26 or later.
2. Choose your own team for both targets in Signing & Capabilities.
3. Run the `Pixel Helper (macOS)` scheme.
4. Turn on Pixel Helper in Safari → Settings → Extensions and allow the websites you want to check. If a page was already open and the list is empty, reload it.

To try the extension without Xcode, open Safari → Settings → Developer, click **Add Temporary Extension…** and choose `Shared (Extension)/Resources`. Safari removes it after 24 hours or when you quit.

## How it works

| Path | What it does |
| --- | --- |
| `Shared (Extension)/Resources/content.js` | Reads request addresses with the Resource Timing API and recognizes the five platforms |
| `Shared (Extension)/Resources/background.js` | Sets the badge and the toolbar icon of each tab |
| `Shared (Extension)/Resources/popup.*` | Shows the list |
| `Shared (App)`, `macOS (App)` | The start window that explains how to turn the extension on |
| `docs` | The website, published with GitHub Pages. `docs/demo` is the real popup with sample data |

Run both checks before you open a pull request. They need only Node.js:

```sh
node tests/pixel-events.test.cjs  # detection, badge count and popup
node tests/site-demo.test.cjs     # the website demo matches the popup
```

After you change the popup, update the website demo:

```sh
cp "Shared (Extension)/Resources/"popup.{html,css} docs/demo/
cat docs/demo/sample.js "Shared (Extension)/Resources/popup.js" > docs/demo/popup.js
```

## Icons

`AppIcon.icon` opens in Icon Composer. The eye, the pixel and its highlight are separate SVG layers. The asset catalog holds PNG copies for older macOS versions.

The toolbar icons are in `Shared (Extension)/Resources/images`: `toolbar-*.png` is an empty eye and `toolbar-pixel-*.png` is an eye with a pixel, shown when the page has one. They use a single color so Safari can tint them.

## Help and ideas

Does Pixel Helper miss a pixel or show something wrong? [Open an issue](https://github.com/szamowski-dev/pixel-helper/issues). Issues are public, so remove private addresses and values first.

## License

[MIT](LICENSE). Pixel Helper is independent and is not affiliated with Google, Meta, TikTok, Reddit, X or Apple. The platform marks come from [Simple Icons](https://simpleicons.org/) (CC0). Names and logos belong to their owners.
