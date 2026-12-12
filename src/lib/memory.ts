export type Honorific = "none" | "sir" | "maam"

export type Profile = {
  name: string
  honorific: Honorific
  speak: boolean
  apiKey: string
}

export type Note = {
  id: string
  text: string
  at: string
}

export type Fact = {
  id: string
  text: string
  at: string
}

export type Reminder = {
  id: string
  text: string
  dueAt: string
  status: "open" | "done"
  announced: boolean
}

export type Turn = {
  id: string
  role: "you" | "jarvis"
  text: string
  at: string
}

export type Memory = {
  profile: Profile
  facts: Fact[]
  notes: Note[]
  reminders: Reminder[]
  turns: Turn[]
}

export const MEMORY_KEY = "jarvis.lab.v1"
const TURN_CAP = 30

export const EMPTY_MEMORY_RAW = JSON.stringify(emptyMemory())

export function emptyMemory(): Memory {
  return {
    profile: { name: "", honorific: "none", speak: true, apiKey: "" },
    facts: [],
    notes: [],
    reminders: [],
    turns: [],
  }
}

export function rememberFact(memory: Memory, text: string, now: Date) {
  const body = text.trim().replace(/\s+/g, " ").slice(0, 180)
  if (!body) return memory
  const known = memory.facts.some((fact) => fact.text.toLowerCase() === body.toLowerCase())
  if (known) return memory
  const fact: Fact = { id: crypto.randomUUID(), text: body, at: now.toISOString() }
  return { ...memory, facts: [fact, ...memory.facts].slice(0, 40) }
}

export function withTurns(memory: Memory, userText: string | null, say: string, at = new Date()) {
  const stamp = at.toISOString()
  const turns = [...memory.turns]
  if (userText) {
    turns.push({ id: crypto.randomUUID(), role: "you", text: userText, at: stamp })
  }
  turns.push({ id: crypto.randomUUID(), role: "jarvis", text: say, at: stamp })
  return { ...memory, turns: turns.slice(-TURN_CAP) }
}

export function memoryFrom(raw: string): Memory {
  try {
    return normalize(JSON.parse(raw) as Partial<Memory>)
  } catch {
    return emptyMemory()
  }
}

export function storedRaw() {
  if (typeof window === "undefined") return EMPTY_MEMORY_RAW
  try {
    return window.localStorage.getItem(MEMORY_KEY) ?? EMPTY_MEMORY_RAW
  } catch {
    return EMPTY_MEMORY_RAW
  }
}

export function loadMemory(): Memory | null {
  if (typeof window === "undefined") return null
  try {
    const raw = window.localStorage.getItem(MEMORY_KEY)
    if (!raw) return null
    return memoryFrom(raw)
  } catch {
    return null
  }
}

export function saveMemory(memory: Memory) {
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(MEMORY_KEY, JSON.stringify(memory))
  } catch {
    // The lab still works for this visit if the browser refuses storage.
  }
}

function normalize(data: Partial<Memory>): Memory {
  const profile = data.profile
  return {
    profile: {
      name: clip(profile?.name, 40),
      honorific:
        profile?.honorific === "sir" || profile?.honorific === "maam" ? profile.honorific : "none",
      speak: profile?.speak !== false,
      apiKey: clip(profile?.apiKey, 220),
    },
    facts: asArray(data.facts).filter(isFact).slice(0, 40),
    notes: asArray(data.notes).filter(isNote).slice(0, 80),
    reminders: asArray(data.reminders).filter(isReminder).slice(-40),
    turns: asArray(data.turns).filter(isTurn).slice(-TURN_CAP),
  }
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}

function clip(value: unknown, max: number) {
  return typeof value === "string" ? value.slice(0, max) : ""
}

function isFact(value: unknown): value is Fact {
  if (!value || typeof value !== "object") return false
  const fact = value as Fact
  return typeof fact.id === "string" && typeof fact.text === "string" && typeof fact.at === "string"
}

function isNote(value: unknown): value is Note {
  if (!value || typeof value !== "object") return false
  const note = value as Note
  return typeof note.id === "string" && typeof note.text === "string" && typeof note.at === "string"
}

function isReminder(value: unknown): value is Reminder {
  if (!value || typeof value !== "object") return false
  const reminder = value as Reminder
  return (
    typeof reminder.id === "string" &&
    typeof reminder.text === "string" &&
    typeof reminder.dueAt === "string" &&
    (reminder.status === "open" || reminder.status === "done") &&
    typeof reminder.announced === "boolean"
  )
}

function isTurn(value: unknown): value is Turn {
  if (!value || typeof value !== "object") return false
  const turn = value as Turn
  return (
    typeof turn.id === "string" &&
    (turn.role === "you" || turn.role === "jarvis") &&
    typeof turn.text === "string" &&
    typeof turn.at === "string"
  )
}
