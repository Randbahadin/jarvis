# Continue

The user opened a new session on their Mac and said "continue". Finish the native Jarvis app yourself. Do not ask them to hunt for folders or paste the same commands again.

## Where things are

- Mac: Randas-M1-Pro, user `rand`, home `/Users/rand`
- Repository: https://github.com/Randbahadin/jarvis (public), cloned to `/Users/rand/Jarvis`
- Terminal was last in `/Users/rand/Jarvis/macos`
- `swift` and Xcode are installed. The SDK in the failed build was macOS 27.2, arm64.
- `macos/dist/Jarvis.app` does not exist. `open` failed for that reason.
- The last `./build-app.sh` ended with `error: Build failed`. The real Swift diagnostic is above the long `swift-frontend` command in that terminal. The visible tail is only the failing command, then `error: Build failed`.
- A type error in `macos/Sources/Jarvis/LabModel.swift` (`memory.turns.reversed()` returned a view instead of an array) was fixed and pushed after that failure. The Mac copy may not have that commit yet.

## What to do

1. Confirm `uname -s` is Darwin. If it is not, stop.
2. `cd /Users/rand/Jarvis` and `git pull`.
3. `cd macos` and run `./build-app.sh`.
4. If the build fails, run `swift build -c release 2>&1 | tee /tmp/jarvis-build.log`, read the diagnostic above `error: Build failed`, fix it in the source, commit, push to `github` main, and build again.
5. When the build succeeds, run `open dist/Jarvis.app` from `/Users/rand/Jarvis/macos`.
6. If macOS blocks the first launch, tell them to right-click `/Users/rand/Jarvis/macos/dist/Jarvis.app` and choose Open.

Do not run `cd macos` or `open dist/Jarvis.app` from `/Users/rand`. Those paths are wrong. The app is `/Users/rand/Jarvis/macos/dist/Jarvis.app`.

## What Jarvis is

A native SwiftUI Mac app. Tap the core and speak, or type. It keeps the time, notes, reminders, and facts on this Mac. It speaks with the British system voice. The Iron Man film performance is not in the app. Ollama is optional (`ollama pull llama3.2`). An OpenAI key in Settings is used only when no local model is running, and it stays in the Keychain.

Launch `macos/dist/Jarvis.app`. Do not launch the browser lab.
