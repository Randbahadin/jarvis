# Jarvis

A voice in a lab. Tap the core and talk, or type. He keeps the time, your notes, your reminders, what he knows about you, and a short briefing. That memory stays in this browser.

On a Mac he can run offline: the British system voice speaks, and a local model thinks, using that memory.

The film voice is an actor's performance. This app does not copy it. On a Mac it uses the best British voice you have installed, Daniel Premium when it is there.

## Talk to him

- Tap the core, or press Space, and speak. Tap again to stop.
- Type a line and press Send if the browser cannot hear you. Typing works with no network.
- Say "my name is Ali", "note that the spare key is in the drawer", "remember that I take coffee black", "remind me at 3 to call the shop", "what do you know", or "brief me".
- The desk lists what he knows, your notes, and your reminders. On a phone, use Desk.
- Settings holds your name, how he addresses you, spoken replies, and which mind and voice this machine is using.

Reminders are spoken only if they come due while the tab is open. Overdue ones stay on the desk until you mark them done.

## On your Mac

```bash
npm install
npm run mac
npm run dev
```

`npm run mac` checks two things and installs neither:

- A British system voice. Download Daniel (Premium) in System Settings → Accessibility → Spoken Content → System voice → English (UK). He then speaks offline.
- [Ollama](https://ollama.com). After it is installed, `ollama pull llama3.2` gives him a local mind. He prefers a stronger model if you already have one, such as Qwen 2.5.

The local mind reads what he knows, your notes, your reminders, and the recent conversation, and he can save a fact, a note, or a reminder from ordinary speech. Clear commands, such as "note that" and "remind me at 3", work with no model at all.

The browser's microphone may still need a network. When it does not, type. Speaking and the local mind do not.

## Another mind

An OpenAI key in Settings is used only when no local model is running. The key stays in this browser. A short memory brief and the recent transcript go to that provider for lines the lab does not already handle.

## Run it

```bash
npm install
npm run dev
```

The dev server listens on port 38471. `npm test` checks his hearing and how the sources combine, and `npm run lint` checks the code.
