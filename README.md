# Jarvis

A voice in a lab. Tap the core and talk, or type. Jarvis keeps the time, your notes, your reminders, and a short briefing. Everything stays in this browser.

## Talk to him

- Tap the core, or press Space, and speak. Tap again to stop.
- Type a line and press Send if the browser cannot hear you.
- Say “my name is Ali”, “note that the spare key is in the drawer”, “remind me at 3 to call the shop”, or “brief me”.
- Open the desk for notes and reminders. On a phone, use Desk.
- Settings holds your name, how he addresses you, spoken replies, and an optional model key.

Reminders are spoken only if they come due while the tab is open. Overdue ones stay on the desk until you mark them done.

## Model key

The lab works with no key. Notes, reminders, the clock, and briefings never need one.

An OpenAI key in Settings lets him answer ordinary conversation as well. The key stays in this browser. A short recent transcript is sent to OpenAI only for lines the lab does not already handle. He still cannot browse, control machines, or see the room.

## Run it

```bash
npm install
npm run dev
```

The dev server listens on port 38471. `npm test` checks the lab’s hearing, and `npm run lint` checks the code.
