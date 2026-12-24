// SCRATCH: /work in a WKWebView, flicked through its own UIScrollView with a finger's decay; simctl records the screen.
import UIKit
import WebKit
@main
final class App: UIResponder, UIApplicationDelegate, WKNavigationDelegate {
  var window: UIWindow?; var web: WKWebView!; var link: CADisplayLink?; var v = 0.0; var last = 0.0; var i = 0; var due = 0.0
  let acts: [(Double, Double)] = [(1500, 1.3), (2600, 2.0), (-2200, 1.6), (3200, 1.2), (4200, 3.0), (-1200, 1.4), (-4500, 3.0), (700, 2.5), (5200, 3.0), (-900, 2.0)]
  func application(_ a: UIApplication, didFinishLaunchingWithOptions o: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
    let w = UIWindow(frame: UIScreen.main.bounds); w.rootViewController = UIViewController(); w.backgroundColor = .white; w.makeKeyAndVisible(); window = w
    web = WKWebView(frame: w.rootViewController!.view.bounds.inset(by: UIEdgeInsets(top: 59, left: 0, bottom: 80, right: 0))); web.navigationDelegate = self
    w.rootViewController!.view.addSubview(web)
    web.load(URLRequest(url: URL(string: UserDefaults.standard.string(forKey: "url")!)!)); return true
  }
  func webView(_ w: WKWebView, didFinish n: WKNavigation!) {
    DispatchQueue.main.asyncAfter(deadline: .now() + 2) { self.link = CADisplayLink(target: self, selector: #selector(self.tick)); self.link!.add(to: .main, forMode: .common) }
  }
  @objc func tick(_ l: CADisplayLink) {
    let t = l.timestamp, dt = last > 0 ? min(t - last, 0.05) : 0; last = t
    if t >= due { if i >= acts.count { l.invalidate(); web.evaluateJavaScript("[navigator.userAgent, innerWidth, innerHeight, CSS.supports('animation-timeline: scroll()'), document.querySelector('.rest').getAnimations().length, scrollY].join(' ')") { r, _ in try? (r as? String ?? "none").write(to: FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0].appendingPathComponent("done"), atomically: true, encoding: .utf8) }; return }; v = acts[i].0; due = t + acts[i].1; i += 1 }
    let s = web.scrollView, m = max(0, s.contentSize.height - s.bounds.height)
    if abs(v) > 8 { let y = min(m, max(0, s.contentOffset.y + v * dt)); s.setContentOffset(CGPoint(x: 0, y: y), animated: false); v *= pow(0.998, dt * 1000) }
  }
}
