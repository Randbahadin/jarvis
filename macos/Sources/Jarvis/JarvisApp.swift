#if os(macOS)
import SwiftUI

@main
struct JarvisApp: App {
    var body: some Scene {
        WindowGroup {
            LabView()
        }
        .defaultSize(width: 980, height: 680)
        .commands {
            CommandGroup(replacing: .newItem) {}
        }
    }
}
#else
@main
enum JarvisMain {
    static func main() {
        print("Jarvis is a Mac app. On your Mac, run macos/build-app.sh.")
    }
}
#endif
