import {
  formatClock,
  formatLong,
  formatWhen,
  greetingWord,
  partOfDay,
  resolveWhen,
  type When,
} from "@/lib/clock"
import { emptyMemory, rememberFact, type Memory, type Note, type Profile, type Reminder } from "@/lib/memory"

const NOT_NAMES = new Set([
  "a",
  "back",
  "busy",
  "done",
  "fine",
  "good",
  "happy",
  "here",
  "home",
  "jarvis",
  "just",
  "later",
  "listening",
  "maam",
  "ma'am",
  "nah",
  "no",
  "not",
  "now",
  "ok",
  "okay",
  "please",
  "ready",
  "sir",
  "sorry",
  "sure",
  "thank",
  "thanks",
  "the",
  "there",
  "tired",
  "today",
  "tomorrow",
  "tonight",
  "well",
  "yeah",
  "yep",
  "yes",
])

export type HearResult =
  | { handled: true; say: string; memory: Memory }
  | { handled: false; memory: Memory }

export function spokenAddress(profile: Profile) {
  if (profile.honorific === "sir") return "sir"
  if (profile.honorific === "maam") return "ma'am"
  return profile.name.trim()
}

export function acceptName(raw: string) {
  const name = raw.trim().replace(/[.]+$/g, "")
  if (!/^[\p{L}][\p{L}\s'.-]{0,31}$/u.test(name)) return null
  const words = name.toLowerCase().split(/\s+/)
  if (words.length > 3) return null
  if (words.some((word) => NOT_NAMES.has(word))) return null
  return name
}

export function unhandledLine() {
  return "I can keep the time, notes, reminders, and a briefing. Add a model key in settings if you want a freer conversation."
}

export function hear(input: string, memory: Memory = emptyMemory(), now = new Date()): HearResult {
  if (input.trim().length > 2000) {
    return { handled: true, say: "That was too long. Try a shorter line.", memory }
  }
  const { clean, lower } = prepare(input)
  if (!lower) return { handled: true, ...say(greet(memory, now, "hello"), memory) }

  const handlers = [
    () => tryHonorific(lower, memory),
    () => tryName(clean, lower, memory),
    () => tryForgetName(lower, memory),
    () => tryBriefing(lower, memory, now),
    () => tryTime(lower, memory, now),
    () => tryHelp(lower, memory),
    () => tryWho(lower, memory),
    () => tryKnow(lower, memory),
    () => tryHow(lower, memory, now),
    () => tryThanks(lower, memory),
    () => tryBye(lower, memory),
    () => tryGreeting(lower, memory, now),
    () => tryClearConversation(lower, memory),
    () => tryNotes(clean, lower, memory, now),
    () => tryReminders(clean, lower, memory, now),
  ]

  for (const handle of handlers) {
    const result = handle()
    if (result) return { handled: true, ...result }
  }
  return { handled: false, memory }
}

type Handled = { say: string; memory: Memory }

function say(line: string, memory: Memory): Handled {
  return { say: line, memory }
}

function prepare(input: string) {
  let clean = input.trim().replace(/\s+/g, " ").replace(/[.?!]+$/g, "")
  clean = clean.replace(/[’]/g, "'")
  clean = clean
    .replace(/^(?:hey\s+)?jarvis[,:]?\s+/i, "")
    .replace(/\s*,?\s*jarvis$/i, "")
    .replace(/^please\s+/i, "")
    .replace(/\s*,?\s*please$/i, "")
  return { clean, lower: clean.toLowerCase() }
}

function take(clean: string, lower: string, pattern: RegExp) {
  const match = pattern.exec(lower)
  if (!match?.[1]) return null
  const start = match.index + match[0].length - match[1].length
  if (lower.slice(start) !== match[1]) return null
  return clean.slice(start).trim()
}

function tryHonorific(lower: string, memory: Memory): Handled | null {
  if (lower === "address me by name") {
    if (!memory.profile.name.trim()) return say("Tell me your name first.", memory)
    return say("I'll use your name.", {
      ...memory,
      profile: { ...memory.profile, honorific: "none" },
    })
  }
  const match = /^(?:address me as|call me) (sir|ma'am|maam)$/.exec(lower)
  if (!match) return null
  const honorific = match[1] === "sir" ? "sir" : "maam"
  const spoken = honorific === "sir" ? "sir" : "ma'am"
  return say(`Very well, ${spoken}.`, {
    ...memory,
    profile: { ...memory.profile, honorific },
  })
}

function tryName(clean: string, lower: string, memory: Memory): Handled | null {
  const explicit = take(clean, lower, /^(?:my name is|call me) (.+)$/)
  if (explicit !== null) {
    const name = acceptName(explicit)
    if (!name) return null
    return named(memory, name)
  }
  const casual = take(clean, lower, /^(?:i'm|i am) (.+)$/)
  if (casual === null || casual.split(/\s+/).length !== 1) return null
  const name = acceptName(casual)
  if (!name) return null
  return named(memory, name)
}

function named(memory: Memory, name: string): Handled {
  return say(`I'll call you ${name}.`, {
    ...memory,
    profile: { ...memory.profile, name },
  })
}

function tryForgetName(lower: string, memory: Memory): Handled | null {
  if (lower !== "forget my name") return null
  return say("Name cleared.", {
    ...memory,
    profile: { ...memory.profile, name: "" },
  })
}

function tryBriefing(lower: string, memory: Memory, now: Date): Handled | null {
  if (!/^(?:brief me|give me a briefing|what's my briefing|what is my briefing|briefing|status)$/.test(lower)) {
    return null
  }
  return say(briefing(memory, now), memory)
}

function tryTime(lower: string, memory: Memory, now: Date): Handled | null {
  if (
    !/^(?:what(?:'s| is) the time|what time is it|tell me the time|what(?:'s| is) the date|what day is it|what's today|what is today)$/.test(
      lower,
    )
  ) {
    return null
  }
  return say(`It's ${formatLong(now)}.`, memory)
}

function tryHelp(lower: string, memory: Memory): Handled | null {
  if (!/^(?:what can you do|help|what do you do)$/.test(lower)) return null
  return say(
    "I keep the time, your notes, your reminders, and a briefing. Say note that, or remind me at 3 to.",
    memory,
  )
}

function tryWho(lower: string, memory: Memory): Handled | null {
  if (!/^(?:who are you|what's your name|what is your name)$/.test(lower)) return null
  return say("Jarvis. I keep the time, your notes, your reminders, and a briefing.", memory)
}

function tryKnow(lower: string, memory: Memory): Handled | null {
  if (!/^(?:what do you know(?: about me)?|who am i)$/.test(lower)) return null
  const who = spokenAddress(memory.profile)
  const facts = memory.facts.slice(0, 3).map((fact) => fact.text)
  if (!who && facts.length === 0) {
    return say("I don't know much yet. Tell me something to remember.", memory)
  }
  const name = who ? `You're ${who}.` : ""
  const known = facts.length ? `I know this: ${facts.join(". ")}.` : "I don't have standing facts yet."
  return say(`${name} ${known}`.trim(), memory)
}

function tryHow(lower: string, memory: Memory, now: Date): Handled | null {
  if (!/^(?:how are you|how are you doing|how's the lab|how is the lab)$/.test(lower)) return null
  const overdue = openReminders(memory).filter((reminder) => new Date(reminder.dueAt) <= now)
  if (overdue.length) return say("Nominal. Something is already due.", memory)
  if (openReminders(memory).length) return say("Nominal. You have a reminder on the desk.", memory)
  return say("Nominal.", memory)
}

function tryThanks(lower: string, memory: Memory): Handled | null {
  if (!/^(?:thanks|thank you|cheers)$/.test(lower)) return null
  return say("Of course.", memory)
}

function tryBye(lower: string, memory: Memory): Handled | null {
  if (!/^(?:goodbye|good bye|bye)$/.test(lower)) return null
  return say("I'll be here.", memory)
}

function tryGreeting(lower: string, memory: Memory, now: Date): Handled | null {
  if (!/^(?:hi|hello|hey|good morning|good afternoon|good evening|good night)$/.test(lower)) return null
  return say(greet(memory, now, lower), memory)
}

function tryClearConversation(lower: string, memory: Memory): Handled | null {
  if (!/^(?:clear|forget)(?: the| our| this)? conversation$/.test(lower)) return null
  return say("Conversation cleared.", { ...memory, turns: [] })
}

function tryNotes(clean: string, lower: string, memory: Memory, now: Date): Handled | null {
  if (/^(?:delete|erase|remove) all(?: of)?(?: my)? notes$/.test(lower)) {
    return say("Notes erased.", { ...memory, notes: [] })
  }
  if (/^(?:read|show|list)(?: me)?(?: my)? notes$/.test(lower)) {
    return say(readNotes(memory.notes), memory)
  }
  const search = take(clean, lower, /^(?:what did i note about|find(?: the)? note about|search notes for) (.+)$/)
  if (search) return say(searchNotes(memory.notes, search), memory)
  const remove = take(clean, lower, /^(?:delete|forget|remove)(?: the)? note about (.+)$/)
  if (remove) return removeNote(memory, remove)
  if (/^(?:note|take a note|write this down|write down|jot down|note that)$/.test(lower)) {
    return say("What should I write down?", memory)
  }
  const forgotten = take(clean, lower, /^forget that (.+)$/)
  if (forgotten) return forgetFact(memory, forgotten)
  const remembered = take(clean, lower, /^remember that (.+)$/)
  if (remembered) return rememberNote(memory, remembered, now)
  const noted = take(clean, lower, /^(?:take a note|write this down|write down|jot down|note)(?::\s*|\s+that\s+|\s+)(.+)$/)
  if (noted) return addNote(memory, noted, now)
  return null
}

function tryReminders(clean: string, lower: string, memory: Memory, now: Date): Handled | null {
  if (/^(?:delete|erase|remove|cancel) all(?: of)?(?: my)? reminders$/.test(lower)) {
    return say("Reminders erased.", {
      ...memory,
      reminders: memory.reminders.map((reminder) =>
        reminder.status === "open" ? { ...reminder, status: "done" } : reminder,
      ),
    })
  }
  if (/^(?:what(?:'s| is) due|what are my reminders|list(?: my)? reminders|show(?: my)? reminders|read(?: my)? reminders)$/.test(lower)) {
    return say(readReminders(memory, now), memory)
  }
  const done = take(
    clean,
    lower,
    /^(?:done with|finished|complete|mark done)(?: the)? reminder(?: about| to)? (.+)$/,
  )
  if (done) return finishReminder(memory, done, now)
  const marked = take(clean, lower, /^mark (.+) done$/)
  if (marked) return finishReminder(memory, marked, now)
  const cancelled = take(clean, lower, /^(?:cancel|delete|remove)(?: the)? reminder(?: about| to)? (.+)$/)
  if (cancelled) return finishReminder(memory, cancelled, now, true)
  const relative = /^(?:remind me in (\d+) (minute|minutes|hour|hours))(?: to)? (.+)$/.exec(lower)
  if (relative) {
    const amount = Number(relative[1])
    const minutes = relative[2].startsWith("hour") ? amount * 60 : amount
    const body = take(clean, lower, /^(?:remind me in \d+ (?:minute|minutes|hour|hours))(?: to)? (.+)$/)
    return addReminder(memory, body ?? relative[3], { kind: "relative", minutes }, now, "relative")
  }
  if (/^remind me tonight$/.test(lower) || /^remind me this evening$/.test(lower)) {
    return say("What should I remind you about?", memory)
  }
  const tonight = take(clean, lower, /^remind me (?:tonight|this evening) to (.+)$/)
  if (tonight) return addReminder(memory, tonight, { kind: "tonight" }, now)
  const tomorrowBare = take(clean, lower, /^remind me tomorrow to (.+)$/)
  if (tomorrowBare) return addReminder(memory, tomorrowBare, { kind: "tomorrow-default" }, now)
  const clock = take(
    clean,
    lower,
    /^remind me (?:tomorrow )?(?:at )?\d{1,2}(?::\d{2})?\s*(?:am|pm)? to (.+)$/,
  )
  if (clock) {
    const when = parseClock(lower)
    if (when) return addReminder(memory, clock, when, now)
  }
  if (/^remind me (?:tomorrow )?(?:at )?\d{1,2}(?::\d{2})?\s*(?:am|pm)?$/.test(lower)) {
    return say("What should I remind you about?", memory)
  }
  const bare = take(clean, lower, /^remind me to (.+)$/)
  if (bare) {
    return say(`When should I remind you to ${tidyReminder(bare)}? Try at 3, or in 20 minutes.`, memory)
  }
  if (lower === "remind me") {
    return say("When? Try: remind me at 3 to call the shop.", memory)
  }
  return null
}

function parseClock(lower: string): When | null {
  const match = /^remind me (tomorrow )?(?:at )?(\d{1,2})(?::(\d{2}))?\s*(am|pm)? to .+/.exec(lower)
  if (!match) return null
  return {
    kind: "clock",
    tomorrow: Boolean(match[1]),
    hour: Number(match[2]),
    minute: match[3] ? Number(match[3]) : 0,
    ampm: match[4] === "am" || match[4] === "pm" ? match[4] : undefined,
  }
}

function rememberNote(memory: Memory, text: string, now: Date): Handled {
  const noted = addNote(memory, text, now)
  if (!noted.say.startsWith("Noted")) return noted
  const stored = noted.memory.notes[0]?.text
  if (!stored) return noted
  return { say: noted.say, memory: rememberFact(noted.memory, stored, now) }
}

function forgetFact(memory: Memory, query: string): Handled {
  const needle = query.toLowerCase()
  const facts = memory.facts.filter((fact) => !fact.text.toLowerCase().includes(needle))
  if (facts.length === memory.facts.length) return say("I don't have that.", memory)
  return say("Forgotten.", { ...memory, facts })
}

function addNote(memory: Memory, text: string, now: Date): Handled {
  const body = tidyNote(text)
  if (!body) return say("What should I write down?", memory)
  if (body.length > 240) return say("That's too long for a note. Keep it to a sentence.", memory)
  if (memory.notes.length >= 80) return say("The desk is full. Remove a note first.", memory)
  const note: Note = { id: crypto.randomUUID(), text: body, at: now.toISOString() }
  return say(`Noted. ${body}.`, { ...memory, notes: [note, ...memory.notes] })
}

function removeNote(memory: Memory, query: string): Handled {
  const needle = query.toLowerCase()
  const hit = memory.notes.find((note) => note.text.toLowerCase().includes(needle))
  if (!hit) return say(`I don't have a note about ${query}.`, memory)
  const remaining = memory.notes.filter((note) => note.id !== hit.id)
  const another = remaining.some((note) => note.text.toLowerCase().includes(needle))
  const line = another ? `Removed the latest. Another note still mentions ${query}.` : `Removed. ${hit.text}.`
  return say(line, { ...memory, notes: remaining })
}

function readNotes(notes: Note[]) {
  if (notes.length === 0) return "Nothing written down."
  const top = notes.slice(0, 3)
  const extra = notes.length - top.length
  const spoken = `${top.map((note) => note.text).join(". ")}.`
  return extra > 0 ? `${spoken} ${extra} more on the desk.` : spoken
}

function searchNotes(notes: Note[], query: string) {
  const needle = query.toLowerCase()
  const hits = notes.filter((note) => note.text.toLowerCase().includes(needle))
  if (hits.length === 0) return `I don't have a note about ${query}.`
  return `${hits.slice(0, 3).map((note) => note.text).join(". ")}.`
}

function addReminder(
  memory: Memory,
  text: string,
  when: When,
  now: Date,
  phrase?: "relative",
): Handled {
  const body = tidyReminder(text)
  if (!body) return say("What should I remind you about?", memory)
  if (body.length > 180) return say("Keep the reminder to one sentence.", memory)
  if (memory.reminders.filter((reminder) => reminder.status === "open").length >= 40) {
    return say("The desk is full of reminders. Clear one first.", memory)
  }
  const resolved = resolveWhen(now, when)
  if ("ask" in resolved) return say(resolved.ask, memory)
  const reminder: Reminder = {
    id: crypto.randomUUID(),
    text: body,
    dueAt: resolved.due.toISOString(),
    status: "open",
    announced: false,
  }
  const whenLine =
    phrase === "relative" && when.kind === "relative"
      ? inPhrase(when.minutes)
      : formatWhen(resolved.due, now)
  return say(`I'll remind you ${whenLine} to ${body}.`, {
    ...memory,
    reminders: [...memory.reminders, reminder],
  })
}

function finishReminder(memory: Memory, query: string, now: Date, cancel = false): Handled {
  const needle = query.toLowerCase()
  const matches = openReminders(memory).filter((reminder) => reminder.text.toLowerCase().includes(needle))
  if (matches.length === 0) return say(`I don't have an open reminder about ${query}.`, memory)
  const hit = matches[0]
  const reminders = memory.reminders.map((reminder) =>
    reminder.id === hit.id ? { ...reminder, status: "done" as const } : reminder,
  )
  const extra = matches.length > 1 ? " I took the soonest one." : ""
  const line = cancel ? `Cancelled. ${hit.text}.${extra}` : `Marked done. ${hit.text}.${extra}`
  return say(line, { ...memory, reminders })
}

function readReminders(memory: Memory, now: Date) {
  const open = openReminders(memory)
  if (open.length === 0) return "Nothing due."
  const [next, ...rest] = open
  const line = `Next is ${next.text}, ${formatWhen(new Date(next.dueAt), now)}.`
  if (rest.length === 0) return line
  return `${line} ${rest.length} more after that.`
}

function briefing(memory: Memory, now: Date) {
  const who = spokenAddress(memory.profile)
  const hello = `${greetingWord(partOfDay(now))}${who ? `, ${who}` : ""}.`
  const clock = `It's ${formatLong(now)}.`
  const open = openReminders(memory)
  const overdue = open.filter((reminder) => new Date(reminder.dueAt) <= now)
  let duty = "Nothing is due."
  if (overdue.length === 1) duty = `Already due: ${overdue[0].text}.`
  else if (overdue.length > 1) {
    duty = `${overdue.length} reminders are already due. The first is ${overdue[0].text}.`
  } else if (open.length > 0) {
    duty = `Next is ${open[0].text}, ${formatWhen(new Date(open[0].dueAt), now)}.`
    if (open.length > 1) duty += ` ${open.length - 1} more after that.`
  }
  const notes =
    memory.notes.length === 0
      ? "The desk has no notes."
      : memory.notes.length === 1
        ? `Latest note: ${memory.notes[0].text}.`
        : `Latest note: ${memory.notes[0].text}. ${memory.notes.length} notes in all.`
  if (open.length === 0 && memory.notes.length === 0) {
    return `${hello} ${clock} Nothing is due, and the desk is clear.`
  }
  return `${hello} ${clock} ${duty} ${notes}`
}

function greet(memory: Memory, now: Date, said: string) {
  const who = spokenAddress(memory.profile)
  const part = partOfDay(now)
  const named = who ? `, ${who}` : ""
  let line: string
  const wished = /^good (morning|afternoon|evening|night)$/.exec(said)
  if (wished) {
    const wanted = wished[1]
    line = `${wanted === "night" ? "Good night" : `Good ${wanted}`}${named}.`
    const actual = part === "night" ? "night" : part
    if (wanted !== actual) line += ` It's ${actual} here, ${formatClock(now)}.`
  } else {
    line = `${greetingWord(part)}${named}.`
  }
  const overdue = openReminders(memory).filter((reminder) => new Date(reminder.dueAt) <= now)
  if (overdue.length === 1) line += " One reminder is already due."
  if (overdue.length > 1) line += ` ${overdue.length} reminders are already due.`
  return line
}

function openReminders(memory: Memory) {
  return memory.reminders
    .filter((reminder) => reminder.status === "open")
    .sort((a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime())
}

function tidyNote(text: string) {
  const tidy = text.trim().replace(/[.?!]+$/g, "").replace(/\s+/g, " ")
  if (!tidy) return ""
  return tidy.charAt(0).toUpperCase() + tidy.slice(1)
}

function tidyReminder(text: string) {
  return text.trim().replace(/[.?!]+$/g, "").replace(/\s+/g, " ")
}

function inPhrase(minutes: number) {
  if (minutes % 60 === 0) {
    const hours = minutes / 60
    return hours === 1 ? "in 1 hour" : `in ${hours} hours`
  }
  return minutes === 1 ? "in 1 minute" : `in ${minutes} minutes`
}
