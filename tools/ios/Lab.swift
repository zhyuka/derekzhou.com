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
  var fault = ""
  var nomms = false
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
    fault = d.string(forKey: "fault") ?? ""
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
    if clip { c.allowsInlineMediaPlayback = true; c.mediaTypesRequiringUserActionForPlayback = .audio }
    if clip {
      c.userContentController.addUserScript(WKUserScript(source: "window.__errs=[];addEventListener('error',function(e){__errs.push(String(e.message))});addEventListener('unhandledrejection',function(e){__errs.push('rejection: '+e.reason)});", injectionTime: .atDocumentStart, forMainFrameOnly: true))
    }
    let faults = [
      "404": "var F0=window.fetch;window.fetch=function(u){return /\\.mp4/.test(String(u))?Promise.resolve(new Response('',{status:404})):F0.apply(this,arguments)};",
      "codec": "if(window.ManagedMediaSource)ManagedMediaSource.isTypeSupported=function(){return false};",
      "append": "if(window.SourceBuffer)SourceBuffer.prototype.appendBuffer=function(){throw new DOMException('forced','QuotaExceededError')};",
      "slow": "var F0=window.fetch;window.fetch=function(u){if(!/\\.mp4/.test(String(u)))return F0.apply(this,arguments);return F0.apply(this,arguments).then(function(r){var rd=r.body.getReader(),buf=new Uint8Array(0);return new Response(new ReadableStream({pull:function(c){return new Promise(function(ok){setTimeout(function(){(buf.length?Promise.resolve({value:buf}):rd.read()).then(function(x){if(x.done&&!buf.length){c.close();ok();return}var v=x.value||new Uint8Array(0);c.enqueue(v.slice(0,8192));buf=v.slice(8192);ok()})},300)})},cancel:function(){window.__cancelled=1;return rd.cancel()}}),{status:200,headers:r.headers})})};"
    ]
    if let f = faults[fault] { c.userContentController.addUserScript(WKUserScript(source: f, injectionTime: .atDocumentStart, forMainFrameOnly: true)) }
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
      if polls % 4 == 0 {
        web?.evaluateJavaScript("JSON.stringify([window.__errs||[],window.__cancelled||0,(function(){var v=document.querySelector('video.clip');return v&&v.buffered.length?[v.buffered.end(v.buffered.length-1),v.duration]:null})()])") { [weak self] r, _ in self?.log("errs " + ((r as? String) ?? "null")) }
      }
      if polls % 4 == 0 {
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
