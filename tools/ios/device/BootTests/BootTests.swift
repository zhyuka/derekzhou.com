// BootTests: the page's boot on an iPhone, by stage (tools/android's observe.js, injected at document start). One test:
// a cold visit (a fresh, empty website data store), then a return visit (the same store), each SECS long, in a
// WKWebView filling the host app's window. Every second the readout (window.__dz) is printed as
// "DZLAB <visit> <ms> dz <json string>", which the workflow lifts from the test's log into wv-<visit>.txt for
// tools/android/summary.mjs. The URL is LAB_URL (Config.swift, written by the workflow).
import UIKit
import WebKit
import XCTest

/* (the first Simulator run: the cold visit read null for 41 s while the return visit read its stages) the page's own
   state and any failed navigation are logged too, so a visit that never reaches the page says why */
final class Nav: NSObject, WKNavigationDelegate {
  let say: (String) -> Void
  init(_ say: @escaping (String) -> Void) { self.say = say }
  func webView(_ w: WKWebView, didStartProvisionalNavigation n: WKNavigation!) { say("nav started") }
  func webView(_ w: WKWebView, didCommit n: WKNavigation!) { say("nav committed") }
  func webView(_ w: WKWebView, didFinish n: WKNavigation!) { say("nav finished") }
  func webView(_ w: WKWebView, didFail n: WKNavigation!, withError e: Error) { say("nav failed: \(e.localizedDescription)") }
  func webView(_ w: WKWebView, didFailProvisionalNavigation n: WKNavigation!, withError e: Error) { say("nav failed early: \(e.localizedDescription)") }
  func webViewWebContentProcessDidTerminate(_ w: WKWebView) { say("web content process ended") }
}

final class BootTests: XCTestCase {
  func testBoot() throws {
    let observe = try String(contentsOf: Bundle(for: BootTests.self).url(forResource: "observe", withExtension: "js")!, encoding: .utf8)
    warmUp()
    let store = WKWebsiteDataStore.nonPersistent()
    if LAB_BENCH { run("bench", store: store, observe: ""); return }   // (bench=yes: the compile bench page alone, bench/make.mjs)
    for visit in ["cold", "return"] { run(visit, store: store, observe: observe) }
  }

  /* (the second Simulator run) WebKit's own processes started cold took 11 s to begin the cold visit's navigation and
     26 s more to commit it: the OS's process start, not the page. A phone with a browser in use has them running, so
     a throwaway view (its own empty store) loads about:blank first; the cold visit's store is still a fresh one */
  func warmUp() {
    let done = expectation(description: "warm-up")
    let c = WKWebViewConfiguration(); c.websiteDataStore = .nonPersistent()
    let w = WKWebView(frame: CGRect(x: 0, y: 0, width: 10, height: 10), configuration: c)
    let root = UIApplication.shared.connectedScenes.compactMap { ($0 as? UIWindowScene)?.windows.first(where: { $0.isKeyWindow }) }.first?.rootViewController?.view
    root?.addSubview(w)   // (in the window: a view outside one may never start its web process; the first Simulator try never answered)
    let t0 = Date()
    var over = false
    func finish(_ why: String) { if over { return }; over = true; print(String(format: "DZLAB warm %.0f %@", Date().timeIntervalSince(t0) * 1000, why)); w.removeFromSuperview(); done.fulfill() }
    w.loadHTMLString("<p>.</p>", baseURL: nil)
    func check() {
      if over { return }
      w.evaluateJavaScript("document.readyState") { r, _ in if (r as? String) == "complete" { finish("ready") } }
      DispatchQueue.main.asyncAfter(deadline: .now() + 0.25, execute: check)
    }
    check()
    DispatchQueue.main.asyncAfter(deadline: .now() + 60) { finish("gave up waiting") }
    wait(for: [done], timeout: 90)
  }

  func run(_ visit: String, store: WKWebsiteDataStore, observe: String) {
    let done = expectation(description: visit)
    let root = UIApplication.shared.connectedScenes.compactMap { ($0 as? UIWindowScene)?.windows.first(where: { $0.isKeyWindow }) }.first?.rootViewController?.view
    XCTAssertNotNil(root, "the host app's window")
    let c = WKWebViewConfiguration()
    c.websiteDataStore = store
    c.allowsInlineMediaPlayback = true; c.mediaTypesRequiringUserActionForPlayback = .audio   // (Safari's own: playsinline honoured, a muted video autoplays; WKWebView's defaults on an iPhone would never start the clip. SPEED, 2026-12-25)
    // (the clip's own timeline, for the lab: the fetch, each append, the source's opening, the video's events, ms from navigation)
    c.userContentController.addUserScript(WKUserScript(source: "(function(){var E=window.__ev=[],P=performance;function m(s){if(E.length<200)E.push(Math.round(P.now())+' '+s)}var F=window.fetch;window.fetch=function(u){var mp=/\\.mp4/.test(String(u));if(mp)m('fetch');var r=F.apply(this,arguments);if(mp)r.then(function(x){m('response '+x.status)});return r};if(window.SourceBuffer){var A=SourceBuffer.prototype.appendBuffer;SourceBuffer.prototype.appendBuffer=function(b){m('append '+(b.byteLength||0));return A.apply(this,arguments)}}var M=window.ManagedMediaSource;if(M){var add=M.prototype.addSourceBuffer;M.prototype.addSourceBuffer=function(t){m('addSourceBuffer '+t);return add.apply(this,arguments)};var eos=M.prototype.endOfStream;M.prototype.endOfStream=function(){m('endOfStream');return eos.apply(this,arguments)}}['loadstart','loadedmetadata','loadeddata','canplay','playing','waiting','stalled','suspend','sourceopen','startstreaming','endstreaming','emptied','error'].forEach(function(n){document.addEventListener(n,function(e){if(e.target&&(e.target.tagName=='VIDEO'||n.indexOf('stream')>=0||n=='sourceopen'))m(n)},true)});})();", injectionTime: .atDocumentStart, forMainFrameOnly: true))
    c.userContentController.addUserScript(WKUserScript(source: "window.__errs=[];addEventListener('error',function(e){__errs.push(String(e.message))});addEventListener('unhandledrejection',function(e){__errs.push('rejection: '+e.reason)});", injectionTime: .atDocumentStart, forMainFrameOnly: true))
    if LAB_FLY > 0 { c.userContentController.addUserScript(WKUserScript(source: "window.__dzFly=\(LAB_FLY);", injectionTime: .atDocumentStart, forMainFrameOnly: true)) }   // (observe.js's compile queue: at most LAB_FLY programs compiling at once; the hub, 2026-12-26)
    c.userContentController.addUserScript(WKUserScript(source: observe, injectionTime: .atDocumentStart, forMainFrameOnly: true))
    let web = WKWebView(frame: root?.bounds ?? UIScreen.main.bounds, configuration: c)
    web.autoresizingMask = [.flexibleWidth, .flexibleHeight]
    root?.addSubview(web)
    let t0 = Date()
    func say(_ s: String) { print(String(format: "DZLAB %@ %.0f %@", visit, Date().timeIntervalSince(t0) * 1000, s)) }
    say("visit \(LAB_URL), \(UIDevice.current.model) \(UIDevice.current.systemName) \(UIDevice.current.systemVersion)")
    let nav = Nav(say); web.navigationDelegate = nav
    if visit == "bench", let u = Bundle(for: BootTests.self).url(forResource: "bench", withExtension: "html"), let h = try? String(contentsOf: u, encoding: .utf8) {
      web.loadHTMLString(h, baseURL: URL(string: "https://derekzhou.com/"))   // (the clip it plays is the site's own, same origin)
    } else { web.load(URLRequest(url: URL(string: LAB_URL)!)) }
    func poll() {
      web.evaluateJavaScript(visit == "bench" ? "JSON.stringify(window.__bench||null)" : "JSON.stringify(window.__dz||null)") { r, _ in
        if let s = r as? String, let j = try? JSONEncoder().encode(s), let q = String(data: j, encoding: .utf8) { say("dz " + q) }
      }
      web.evaluateJavaScript("document.readyState+' '+location.href+' '+document.querySelectorAll('canvas.sky').length") { r, e in say("page " + ((r as? String) ?? "(none: \(e?.localizedDescription ?? "?"))")) }
      web.evaluateJavaScript("(function(){var v=document.querySelector('video');return JSON.stringify(v?[v.classList.contains('on'),+v.currentTime.toFixed(2),v.paused,(v.getAttribute('src')||'').slice(0,24),v.error?v.error.code+' '+v.error.message:0,v.readyState,v.networkState,v.buffered.length?+v.buffered.end(v.buffered.length-1).toFixed(2):0,typeof ManagedMediaSource,window.__errs||[],window.__ev||[],document.documentElement.style.getPropertyValue('--clip'),getComputedStyle(document.documentElement).getPropertyValue('--clip'),matchMedia('(prefers-reduced-motion: reduce)').matches,!!document.querySelector('link.still[data-clips]'),navigator.userAgent]:null)})()") { r, _ in say("video " + ((r as? String) ?? "null")) }   // (the clip's element each second: on, time, paused, src, error, readyState, networkState, buffered end, ManagedMediaSource, the page's errors)
      if Date().timeIntervalSince(t0) < LAB_SECS { DispatchQueue.main.asyncAfter(deadline: .now() + 1, execute: poll) }
      else { DispatchQueue.main.asyncAfter(deadline: .now() + 1) { say("done"); web.removeFromSuperview(); done.fulfill() } }
    }
    DispatchQueue.main.asyncAfter(deadline: .now() + 1, execute: poll)
    wait(for: [done], timeout: LAB_SECS + 60)
    _ = nav
  }
}
