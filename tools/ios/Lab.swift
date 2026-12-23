// tools/ios/Lab.swift: a bare WKWebView standing in for the iPhone's browser, on the iOS Simulator (the hub,
// 2026-12-23: "The iPhone matters most"). It loads the URL it is given twice: a cold visit (a fresh, empty website data
// store) and a return visit (the same store, so the cache is warm). Each visit injects tools/android's observe.js at
// document start and reads window.__dz every second; the readings go, as "dz" lines in tools/android/summary.mjs's
// format, to Documents/wv-cold.txt and wv-return.txt, then Documents/done. Launch arguments: -url URL -secs N.
// Built with swiftc alone (tools/ios/run.sh): no Xcode project, no signing beyond ad hoc.
import UIKit
import WebKit

@main
final class App: UIResponder, UIApplicationDelegate, WKNavigationDelegate {
  var window: UIWindow?
  var web: WKWebView?
  var store = WKWebsiteDataStore.nonPersistent()
  var observe = ""
  var url = URL(string: "https://derekzhou.com/")!
  var secs = 30.0
  var tag = "cold"
  var t0 = Date()
  var out: FileHandle?
  let docs = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]

  func application(_ app: UIApplication, didFinishLaunchingWithOptions o: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
    let d = UserDefaults.standard
    if let u = d.string(forKey: "url"), let v = URL(string: u) { url = v }
    if d.double(forKey: "secs") > 0 { secs = d.double(forKey: "secs") }
    if let p = Bundle.main.path(forResource: "observe", ofType: "js") { observe = (try? String(contentsOfFile: p, encoding: .utf8)) ?? "" }
    try? FileManager.default.removeItem(at: docs.appendingPathComponent("done"))
    let w = UIWindow(frame: UIScreen.main.bounds)
    w.rootViewController = UIViewController()
    w.makeKeyAndVisible()
    window = w
    visit("cold")
    return true
  }

  func log(_ s: String) {
    let line = String(format: "%.0f %@\n", Date().timeIntervalSince(t0) * 1000, s)
    print(line, terminator: "")
    out?.write(line.data(using: .utf8)!)
  }

  func visit(_ t: String) {
    tag = t
    web?.removeFromSuperview()
    let f = docs.appendingPathComponent("wv-\(t).txt")
    FileManager.default.createFile(atPath: f.path, contents: nil)
    out = try? FileHandle(forWritingTo: f)
    let c = WKWebViewConfiguration()
    c.websiteDataStore = store
    c.userContentController.addUserScript(WKUserScript(source: observe, injectionTime: .atDocumentStart, forMainFrameOnly: true))
    let v = WKWebView(frame: window!.rootViewController!.view.bounds, configuration: c)
    v.autoresizingMask = [.flexibleWidth, .flexibleHeight]
    v.navigationDelegate = self
    window!.rootViewController!.view.addSubview(v)
    web = v
    t0 = Date()
    log("visit \(t), \(url.absoluteString), \(UIDevice.current.systemName) \(UIDevice.current.systemVersion)")
    v.load(URLRequest(url: url))
    poll()
  }

  func poll() {
    web?.evaluateJavaScript("JSON.stringify(window.__dz||null)") { [weak self] r, _ in
      guard let self = self else { return }
      let s = (r as? String) ?? "null"
      if let j = try? JSONEncoder().encode(s), let q = String(data: j, encoding: .utf8) { self.log("dz " + q) }
    }
    if Date().timeIntervalSince(t0) < secs {
      DispatchQueue.main.asyncAfter(deadline: .now() + 1) { [weak self] in self?.poll() }
    } else {
      DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { [weak self] in self?.next() }
    }
  }

  func next() {
    try? out?.close()
    if tag == "cold" { visit("return"); return }
    FileManager.default.createFile(atPath: docs.appendingPathComponent("done").path, contents: Data())
  }

  func webView(_ w: WKWebView, didFail n: WKNavigation!, withError e: Error) { log("error \(e.localizedDescription)") }
  func webView(_ w: WKWebView, didFailProvisionalNavigation n: WKNavigation!, withError e: Error) { log("error \(e.localizedDescription)") }
}
