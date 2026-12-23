// The lab's host app: a window and an empty view, nothing else. BootTests (hosted in this process) adds its WKWebView
// to the window, so the page draws on screen as in a browser.
import UIKit

@main
final class HostApp: UIResponder, UIApplicationDelegate {
  var window: UIWindow?
  func application(_ app: UIApplication, didFinishLaunchingWithOptions o: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
    let w = UIWindow(frame: UIScreen.main.bounds)
    w.rootViewController = UIViewController()
    w.rootViewController?.view.backgroundColor = .white
    w.makeKeyAndVisible()
    window = w
    return true
  }
}
