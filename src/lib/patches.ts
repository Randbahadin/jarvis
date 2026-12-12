import { formatWhen, resolveWhen, type When } from "@/lib/clock"
import { rememberFact, type Memory, type Note, type Reminder } from "@/lib/memory"

export type MindPatch =
  | { type: "fact"; text: string }
  | { type: "note"; text: string }
  | { type: "reminder"; text: string; when: When }

export function sanitizePatches(value: unknown): MindPatch[] {
  if (!Array.isArray(value)) return []
  const patches: MindPatch[] = []
  for (const item of value.slice(0, 3)) {
    const patch = onePatch(item)
    if (patch) patches.push(patch)
  }
  return patches
}

export function applyMindPatches(memory: Memory, patches: MindPatch[], now: Date) {
  let next = memory
  const lines: string[] = []
  for (const patch of patches) {
    if (patch.type === "fact") {
      const stored = rememberFact(next, tidy(patch.text), now)
      if (stored !== next) {
        next = stored
        lines.push(`I'll remember that. ${stored.facts[0]?.text}.`)
      }
      continue
    }
    if (patch.type === "note") {
      const body = tidy(patch.text)
      if (!body) continue
      const note: Note = { id: crypto.randomUUID(), text: capitalize(body), at: now.toISOString() }
      next = { ...next, notes: [note, ...next.notes].slice(0, 80) }
      lines.push(`Noted. ${note.text}.`)
      continue
    }
    const body = tidy(patch.text)
    if (!body) continue
    const resolved = resolveWhen(now, patch.when)
    if ("ask" in resolved) {
      lines.push(resolved.ask)
      continue
    }
    const open = next.reminders.filter((reminder) => reminder.status === "open").length
    if (open >= 40) {
      lines.push("The desk is full of reminders. Clear one first.")
      continue
    }
    const reminder: Reminder = {
      id: crypto.randomUUID(),
      text: body,
      dueAt: resolved.due.toISOString(),
      status: "open",
      announced: false,
    }
    next = { ...next, reminders: [...next.reminders, reminder] }
    const whenLine = patch.when.kind === "relative" ? inPhrase(patch.when.minutes) : formatWhen(resolved.due, now)
    lines.push(`I'll remind you ${whenLine} to ${body}.`)
  }
  return { memory: next, line: lines.join(" ") }
}

function onePatch(value: unknown): MindPatch | null {
  if (!value || typeof value !== "object") return null
  const patch = value as { type?: unknown; text?: unknown; when?: unknown }
  const text = typeof patch.text === "string" ? patch.text.trim().slice(0, 180) : ""
  if (!text) return null
  if (patch.type === "fact" || patch.type === "note") return { type: patch.type, text }
  if (patch.type === "reminder") {
    const when = whenValue(patch.when)
    if (!when) return null
    return { type: "reminder", text, when }
  }
  return null
}

function whenValue(value: unknown): When | null {
  if (!value || typeof value !== "object") return null
  const when = value as When
  if (when.kind === "relative" && typeof when.minutes === "number" && when.minutes > 0 && when.minutes <= 10080) {
    return { kind: "relative", minutes: Math.round(when.minutes) }
  }
  if (when.kind === "tonight" || when.kind === "tomorrow-default") return { kind: when.kind }
  if (when.kind === "clock" && typeof when.hour === "number" && typeof when.minute === "number") {
    return {
      kind: "clock",
      hour: when.hour,
      minute: when.minute,
      ampm: when.ampm === "am" || when.ampm === "pm" ? when.ampm : undefined,
      tomorrow: Boolean(when.tomorrow),
    }
  }
  return null
}

function tidy(text: string) {
  return text.trim().replace(/[.?!]+$/g, "").replace(/\s+/g, " ")
}

function capitalize(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

function inPhrase(minutes: number) {
  if (minutes % 60 === 0) {
    const hours = minutes / 60
    return hours === 1 ? "in 1 hour" : `in ${hours} hours`
  }
  return minutes === 1 ? "in 1 minute" : `in ${minutes} minutes`
}
