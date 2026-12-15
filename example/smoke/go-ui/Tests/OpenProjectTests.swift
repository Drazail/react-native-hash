import XCTest

final class OpenProjectTests: XCTestCase {
    @MainActor
    func testStockExpoGo() throws {
        let go = XCUIApplication(bundleIdentifier: "host.exp.Exponent")
        go.launchArguments = ["-EXDevMenuIsOnboardingFinished", "1", "-EXDevMenuShowsAtLaunch", "0"]
        go.launch()
        // Address the installed binary directly, as a UI test of a universal link would.
        let url = try XCTUnwrap(URL(string: "exp://127.0.0.1:8081/?__expo_disable_onboarding=1&__expo_disable_fab=1&__expo_disable_auto_launch=1"))
        go.open(url)
        let result = go.staticTexts.containing(NSPredicate(format: "label CONTAINS %@", "Package smoke passed")).firstMatch
        XCTAssertTrue(result.waitForExistence(timeout: 120), go.debugDescription)
    }
}
