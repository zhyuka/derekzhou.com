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
