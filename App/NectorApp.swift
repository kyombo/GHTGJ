import SwiftUI
import WebKit
import UserNotifications

@main struct NectorApp: App {
    var body: some Scene { WindowGroup { Shell().ignoresSafeArea(.keyboard) } }
}

struct Shell: UIViewRepresentable {
    func makeCoordinator() -> Bridge { Bridge() }
    func makeUIView(context: Context) -> WKWebView {
        let c = WKWebViewConfiguration()
        c.userContentController.add(context.coordinator, name: "alert")
        c.userContentController.addScriptMessageHandler(context.coordinator, contentWorld: .page, name: "chat")
        let w = WKWebView(frame: .zero, configuration: c)
        w.uiDelegate = context.coordinator
        w.navigationDelegate = context.coordinator
        UNUserNotificationCenter.current().delegate = context.coordinator
        UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound]) { _, _ in }
        UIApplication.shared.isIdleTimerDisabled = true   // scanning stops if the phone sleeps
        let dir = Bundle.main.bundleURL.appendingPathComponent("Web")
        w.loadFileURL(dir.appendingPathComponent("index.html"), allowingReadAccessTo: dir)
        return w
    }
    func updateUIView(_ v: WKWebView, context: Context) {}
}

final class Bridge: NSObject, WKScriptMessageHandler, WKScriptMessageHandlerWithReply, WKUIDelegate, WKNavigationDelegate, UNUserNotificationCenterDelegate {
    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) {
        let n = UNMutableNotificationContent()
        n.title = "Nector signal"
        n.body = "\(m.body)"
        n.sound = .default
        UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: UUID().uuidString, content: n, trigger: nil))
    }
    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage,
                               replyHandler reply: @escaping (Any?, String?) -> Void) {
        guard let d = m.body as? [String: String], let base = d["url"], let u = URL(string: base + "/chat"),
              u.scheme == "https" else { return reply(nil, "Enter your https Worker URL.") }
        var r = URLRequest(url: u)
        r.httpMethod = "POST"
        r.setValue("application/json", forHTTPHeaderField: "Content-Type")
        r.setValue(d["key"], forHTTPHeaderField: "x-nector-key")
        r.httpBody = d["body"]?.data(using: .utf8)
        URLSession.shared.dataTask(with: r) { data, _, error in
            DispatchQueue.main.async {
                if let data = data { reply(String(data: data, encoding: .utf8), nil) }
                else { reply(nil, error?.localizedDescription ?? "No answer") }
            }
        }.resume()
    }
    func webView(_ w: WKWebView, runJavaScriptAlertPanelWithMessage message: String,
                 initiatedByFrame f: WKFrameInfo, completionHandler done: @escaping () -> Void) {
        let a = UIAlertController(title: "Nector", message: message, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "OK", style: .default) { _ in done() })
        if let t = top(w) { t.present(a, animated: true) } else { done() }
    }
    func userNotificationCenter(_ c: UNUserNotificationCenter, willPresent n: UNNotification,
                                withCompletionHandler done: @escaping (UNNotificationPresentationOptions) -> Void) {
        done([.banner, .sound])
    }
    // trading sites open full screen inside Nector; each keeps its page and login while the app runs
    private var sites: [String: UIViewController] = [:]

    private func top(_ w: WKWebView) -> UIViewController? {
        var t = w.window?.rootViewController
        while let p = t?.presentedViewController { t = p }
        return t
    }

    private func sitePage(_ u: URL) -> UIViewController {
        let key = u.host ?? u.absoluteString
        if let page = sites[key] { return page }
        let page = UIViewController()
        page.view.backgroundColor = .black
        page.modalPresentationStyle = .overFullScreen   // keeps the scanner on screen underneath
        let back = UIButton(type: .system)
        back.setTitle("\u{2039} Back to Nector", for: .normal)
        back.addAction(UIAction { [weak page] _ in page?.dismiss(animated: true) }, for: .touchUpInside)
        let site = WKWebView(frame: .zero, configuration: WKWebViewConfiguration())
        site.uiDelegate = self
        site.load(URLRequest(url: u))
        for v in [back, site] as [UIView] {
            v.translatesAutoresizingMaskIntoConstraints = false
            page.view.addSubview(v)
        }
        let safe = page.view.safeAreaLayoutGuide
        NSLayoutConstraint.activate([
            back.topAnchor.constraint(equalTo: safe.topAnchor),
            back.leadingAnchor.constraint(equalTo: safe.leadingAnchor, constant: 12),
            back.heightAnchor.constraint(equalToConstant: 40),
            site.topAnchor.constraint(equalTo: back.bottomAnchor),
            site.leadingAnchor.constraint(equalTo: safe.leadingAnchor),
            site.trailingAnchor.constraint(equalTo: safe.trailingAnchor),
            site.bottomAnchor.constraint(equalTo: safe.bottomAnchor)
        ])
        sites[key] = page
        return page
    }

    // links that ask for a new window load in the same one
    func webView(_ w: WKWebView, createWebViewWith c: WKWebViewConfiguration,
                 for a: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        w.load(a.request)
        return nil
    }

    func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler d: @escaping (WKNavigationActionPolicy) -> Void) {
        if a.navigationType == .linkActivated, let u = a.request.url, u.scheme == "https" {
            top(w)?.present(sitePage(u), animated: true)
            d(.cancel)
        } else { d(.allow) }
    }
}
