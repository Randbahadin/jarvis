# Jarvis

A native Mac app. Tap the core and speak, or type. Jarvis keeps the time, your notes, your reminders, and what he knows about you. That memory stays on this Mac.

He speaks with the British system voice, Daniel Premium when you have downloaded it. The Iron Man performance belongs to the film, so it is not in the app.

## Open it

On your Mac, with the Xcode Command Line Tools installed (`xcode-select --install`):

```bash
cd macos
./build-app.sh
open dist/Jarvis.app
```

The first time, if macOS blocks the app, right-click `Jarvis.app` and choose Open.

Download a fuller voice in System Settings → Accessibility → Spoken Content → System voice → English (UK) → Daniel (Premium). Speech stays on the Mac.

For conversation beyond notes and reminders, install [Ollama](https://ollama.com) and run:

```bash
ollama pull llama3.2
```

Jarvis uses a stronger local model if you already have one. An OpenAI key in Settings is used only when no local model is running. The key stays in the Keychain.

## Talk to him

- Tap the core, or press Space, and speak. Tap again to stop.
- Type a line and press Return if the Mac cannot hear you. Typing works with no network.
- Say "my name is Ali", "note that the spare key is in the drawer", "remember that I take coffee black", "remind me at 3 to call the shop", "what do you know", or "brief me".
- The desk lists what he knows, your notes, and your reminders. On a narrow window, use Desk.
- Settings is the gear, or Command-comma.

Reminders are spoken if they come due while Jarvis is open.

Hearing uses the Mac's speech recognition and prefers on-device recognition when this Mac has it. If Dictation is off, type. Speaking and a local model do not need a network.
