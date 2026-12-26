// tools/ios/Lab.swift: a bare WKWebView standing in for the iPhone's browser, on the iOS Simulator (the hub,
// 2026-12-23: "The iPhone matters most"). It loads the URL it is given twice: a cold visit (a fresh, empty website data
// store) and a return visit (the same store, so the cache is warm). Each visit injects tools/android's observe.js at
// document start and reads window.__dz every second; the readings go, as "dz" lines in tools/android/summary.mjs's
// format, to Documents/wv-cold.txt and wv-return.txt, then Documents/done. Launch arguments: -url URL -secs N.
// Built with swiftc alone (tools/ios/run.sh): no Xcode project, no signing beyond ad hoc.
// -clip 1 (tools/ios/clip-check.mjs, the hub's check of #714): one cold visit with Safari's own media defaults (inline
// playback; only audio waits for a tap, so a muted video may autoplay), reading the page's video.clip four times a
// second into Documents/wv-clip.txt as "clip [on, currentTime, paused, src set, error, --clip, the canvas's class, readyState]" lines.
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
  var clip = false
  var nomms = false   // (-nomms 1: ManagedMediaSource hidden from the page, so site.js takes the plain address: the A/B of tools/ios/clip-check.mjs CLIP_AB)
  var polls = 0
  var t0 = Date()
  var out: FileHandle?
  let docs = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]

  func application(_ app: UIApplication, didFinishLaunchingWithOptions o: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
    let d = UserDefaults.standard
    if let u = d.string(forKey: "url"), let v = URL(string: u) { url = v }
    if d.double(forKey: "secs") > 0 { secs = d.double(forKey: "secs") }
    clip = d.bool(forKey: "clip")
    nomms = d.bool(forKey: "nomms")
    if let p = Bundle.main.path(forResource: "observe", ofType: "js") { observe = (try? String(contentsOfFile: p, encoding: .utf8)) ?? "" }
    try? FileManager.default.removeItem(at: docs.appendingPathComponent("done"))
    let w = UIWindow(frame: UIScreen.main.bounds)
    w.rootViewController = UIViewController()
    w.makeKeyAndVisible()
    window = w
    visit(clip ? "clip" : "cold")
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
    if clip { c.allowsInlineMediaPlayback = true; c.mediaTypesRequiringUserActionForPlayback = .audio }   // (Safari's own: playsinline honoured, muted video autoplays)
    if nomms { c.userContentController.addUserScript(WKUserScript(source: "try{delete window.ManagedMediaSource;window.ManagedMediaSource=undefined}catch(e){}", injectionTime: .atDocumentStart, forMainFrameOnly: true)) }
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
    if clip {
      web?.evaluateJavaScript("(function(){var v=document.querySelector('video.clip'),c=document.querySelector('canvas.sky'),r=document.documentElement;return JSON.stringify(v?[v.classList.contains('on'),v.currentTime,v.paused,!!v.getAttribute('src'),v.error?v.error.code:0,getComputedStyle(r).getPropertyValue('--clip'),c?c.className:'',document.readyState,r.getAttribute('data-sky'),matchMedia('(prefers-reduced-motion: reduce)').matches,(function(){try{var g=document.createElement('canvas').getContext('webgl2'),e=g&&g.getExtension('WEBGL_debug_renderer_info');return g?String(g.getParameter(e?e.UNMASKED_RENDERER_WEBGL:g.RENDERER)):'no webgl2'}catch(x){return 'error'}})()]:null)})()") { [weak self] r, _ in
        self?.log("clip " + ((r as? String) ?? "null"))
      }
      polls += 1
      if polls % 4 == 0 {   // (once a second, observe.js's readout too: the clip's presented frames, wall and mediaTime)
        web?.evaluateJavaScript("JSON.stringify(window.__dz||null)") { [weak self] r, _ in
          if let s = r as? String, let j = try? JSONEncoder().encode(s), let q = String(data: j, encoding: .utf8) { self?.log("dz " + q) }
        }
      }
      if Date().timeIntervalSince(t0) < secs { DispatchQueue.main.asyncAfter(deadline: .now() + 0.25) { [weak self] in self?.poll() } }
      else { DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { [weak self] in self?.next() } }
      return
    }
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
    if tag == "cold" && !clip { visit("return"); return }
    FileManager.default.createFile(atPath: docs.appendingPathComponent("done").path, contents: Data())
  }

  func webView(_ w: WKWebView, didFail n: WKNavigation!, withError e: Error) { log("error \(e.localizedDescription)") }
  func webView(_ w: WKWebView, didFailProvisionalNavigation n: WKNavigation!, withError e: Error) { log("error \(e.localizedDescription)") }
}
