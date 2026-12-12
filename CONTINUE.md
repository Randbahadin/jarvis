# Continue

The user will open a new session on their Mac and say "continue". That word means: finish putting Jarvis on this Mac and open it. Do the work yourself. Do not ask them to find a folder or retype a build.

## What to do

1. Run `uname -s`. This step is for a Mac. If the result is not Darwin, say the session is not on the Mac and stop.
2. If this workspace is already the Jarvis repository (`macos/build-app.sh` exists), stay here.
3. If it is not, clone the private repository and work there:
   `git clone https://github.com/Randbahadin/jarvis.git ~/Jarvis`
   Then use `~/Jarvis`.
4. From the `macos` directory, run `./build-app.sh`.
5. Open the app: `open dist/Jarvis.app` from that `macos` directory. The app path is `macos/dist/Jarvis.app`, not `/Users/rand/dist/Jarvis.app`.
6. If `swift` is missing, run `xcode-select --install`, tell them the installer is on screen, and build after it finishes.
7. If macOS blocks the first launch, run `open dist/Jarvis.app` again after `xattr` is not required; tell them to right-click `macos/dist/Jarvis.app` and choose Open.

Do not run these commands from the home directory. `cd macos` fails there because the repository is not in the home folder.

## What Jarvis is

Jarvis is a native SwiftUI Mac app. Tap the core and speak, or type. He keeps the time, notes, reminders, and facts on this Mac. He speaks with the British system voice (Daniel Premium when it is installed). The Iron Man film performance is not in the app. A local model through Ollama is optional (`ollama pull llama3.2`). An OpenAI key in Settings is used only when no local model is running, and it stays in the Keychain.

The browser lab in this repository is not the thing to launch. The thing to launch is `macos/dist/Jarvis.app`.

## Why this handoff exists

The previous session ran in the cloud. The source was not on the Mac. The user ran `cd macos`, `./build-app.sh`, and `open dist/Jarvis.app` from `/Users/rand`, and each one failed because that folder does not exist there. The repository is private at https://github.com/Randbahadin/jarvis on the GitHub account Randbahadin. Cloning may ask them to sign in as that account.
