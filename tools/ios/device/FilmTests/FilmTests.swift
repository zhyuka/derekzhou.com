// FilmTests: the page in Safari itself, filmed by XCTest (the hub, 2026-12-26: "Film the real screen"). A UI test opens
// LAB_URL in Safari and waits LAB_SECS; the workflow sets PreferredScreenCaptureFormat = screenRecording and
// SystemAttachmentLifetime = keepAlways in the .xctestrun, so XCTest keeps the screen's recording in the xcresult, which
// the workflow exports and reads with the hub's smooth.py (presented-frame gaps on the real screen, not a page's report).
import XCTest

final class FilmTests: XCTestCase {
  func testFilm() throws {
    let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
    safari.launch()
    // (a fresh device's Safari may open with a first-run sheet) one tap on its usual buttons, if any
    for b in ["Continue", "Not Now", "Close", "OK"] where safari.buttons[b].waitForExistence(timeout: 1) { safari.buttons[b].tap() }
    let t0 = Date()
    print(String(format: "DZFILM open %.3f %@", t0.timeIntervalSince1970, LAB_URL))
    guard #available(iOS 16.4, *) else { throw XCTSkip("opening a URL in Safari from a test needs iOS 16.4") }
    XCUIDevice.shared.system.open(URL(string: LAB_URL)!)
    let done = expectation(description: "film")
    DispatchQueue.main.asyncAfter(deadline: .now() + LAB_SECS) { done.fulfill() }
    wait(for: [done], timeout: LAB_SECS + 30)
    print(String(format: "DZFILM done %.3f", Date().timeIntervalSince1970))
  }
}
