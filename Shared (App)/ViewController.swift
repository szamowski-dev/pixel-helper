//
//  ViewController.swift
//  Shared (App)
//
//  Created by Maciej Szamowski on 24/09/2026.
//

import WebKit

#if os(iOS)
import UIKit
typealias PlatformViewController = UIViewController
#elseif os(macOS)
import Cocoa
import SafariServices
typealias PlatformViewController = NSViewController
#endif

let extensionBundleIdentifier = "com.szamowski.Pixel-Helper.Extension"

class ViewController: PlatformViewController, WKNavigationDelegate, WKScriptMessageHandler {

    @IBOutlet var webView: WKWebView!

    override func viewDidLoad() {
        super.viewDidLoad()

        self.webView.navigationDelegate = self

#if os(iOS)
        self.webView.scrollView.isScrollEnabled = false
#elseif os(macOS)
        // Hidden until the page is ready, so a dark window never flashes white.
        webView.isHidden = true

        let titleBarHeight: CGFloat = 40
        view.addSubview(TitleBarDragView(frame: NSRect(x: 0, y: view.bounds.height - titleBarHeight, width: view.bounds.width, height: titleBarHeight)))

        NotificationCenter.default.addObserver(self, selector: #selector(refreshState), name: NSApplication.didBecomeActiveNotification, object: nil)
#endif

        self.webView.configuration.userContentController.add(self, name: "controller")

        self.webView.loadFileURL(Bundle.main.url(forResource: "Main", withExtension: "html")!, allowingReadAccessTo: Bundle.main.resourceURL!)
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
#if os(iOS)
        webView.evaluateJavaScript("show('ios')")
#elseif os(macOS)
        show(enabled: nil)
        refreshState()
#endif
    }

    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction) async -> WKNavigationActionPolicy {
        guard let url = navigationAction.request.url else { return .cancel }

        if url.isFileURL {
            return .allow
        }

#if os(macOS)
        if navigationAction.navigationType == .linkActivated, ["https", "macappstore"].contains(url.scheme) {
            NSWorkspace.shared.open(url)
        }
#endif
        return .cancel
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
#if os(macOS)
        switch message.body as? String {
        case "open-preferences":
            SFSafariApplication.showPreferencesForExtension(withIdentifier: extensionBundleIdentifier) { error in
                guard error != nil else { return }

                DispatchQueue.main.async {
                    self.openSafari()
                }
            }
        case "open-safari":
            openSafari()
        default:
            break
        }
#endif
    }

#if os(macOS)
    override func viewWillAppear() {
        super.viewWillAppear()

        // Same as the page background in Style.css.
        view.window?.backgroundColor = NSColor(name: nil) { appearance in
            appearance.bestMatch(from: [.aqua, .darkAqua]) == .darkAqua
                ? NSColor(srgbRed: 28 / 255, green: 28 / 255, blue: 30 / 255, alpha: 1)
                : .white
        }
    }

    @objc private func refreshState() {
        SFSafariExtensionManager.getStateOfSafariExtension(withIdentifier: extensionBundleIdentifier) { state, error in
            let enabled = error == nil ? state?.isEnabled : nil

            DispatchQueue.main.async {
                self.show(enabled: enabled)
            }
        }
    }

    /// `nil` means Safari did not tell us whether the extension is on.
    private func show(enabled: Bool?) {
        var useSettings = false
        if #available(macOS 13, *) {
            useSettings = true
        }

        webView.evaluateJavaScript("show('mac', \(enabled.map { "\($0)" } ?? "null"), \(useSettings))") { _, _ in
            self.webView.isHidden = false
        }
    }

    private func openSafari() {
        guard let safari = NSWorkspace.shared.urlForApplication(withBundleIdentifier: "com.apple.Safari") else { return }

        NSWorkspace.shared.openApplication(at: safari, configuration: NSWorkspace.OpenConfiguration())
    }
#endif

}

#if os(macOS)
/// The web view reaches under the title bar, so this strip keeps the window draggable there.
private final class TitleBarDragView: NSView {
    override func acceptsFirstMouse(for event: NSEvent?) -> Bool {
        true
    }

    override func mouseDown(with event: NSEvent) {
        window?.performDrag(with: event)
    }
}
#endif
