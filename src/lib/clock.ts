export type PartOfDay = "morning" | "afternoon" | "evening" | "night"

export type When =
  | { kind: "relative"; minutes: number }
  | { kind: "tonight" }
  | { kind: "tomorrow-default" }
  | {
      kind: "clock"
      hour: number
      minute: number
      ampm?: "am" | "pm"
      tomorrow: boolean
    }

export function partOfDay(now: Date): PartOfDay {
  const hour = now.getHours()
  if (hour < 5 || hour >= 21) return "night"
  if (hour < 12) return "morning"
  if (hour < 17) return "afternoon"
  return "evening"
}

export function greetingWord(part: PartOfDay) {
  return part === "night" ? "Good night" : `Good ${part}`
}

export function formatClock(now: Date) {
  return new Intl.DateTimeFormat("en-GB", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(now)
}

export function formatLong(now: Date) {
  const day = new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(now)
  return `${day}, ${formatClock(now)}`
}

export function zoneCity(timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone) {
  const city = timeZone.split("/").pop() ?? timeZone
  return city.replace(/_/g, " ")
}

export function formatWhen(date: Date, now: Date) {
  const time = formatClock(date)
  if (sameDay(date, now)) return `at ${time}`
  if (sameDay(date, addDays(now, 1))) return `tomorrow at ${time}`
  const weekday = new Intl.DateTimeFormat("en-GB", { weekday: "long" }).format(date)
  return `${weekday} at ${time}`
}

export function dueLabel(date: Date, now: Date) {
  if (date.getTime() <= now.getTime()) {
    if (sameDay(date, now)) return `Due, ${formatClock(date)}`
    const day = new Intl.DateTimeFormat("en-GB", {
      weekday: "short",
      day: "numeric",
      month: "short",
    }).format(date)
    return `Due, ${day}`
  }
  if (sameDay(date, now)) return formatClock(date)
  if (sameDay(date, addDays(now, 1))) return `Tomorrow, ${formatClock(date)}`
  const weekday = new Intl.DateTimeFormat("en-GB", { weekday: "long" }).format(date)
  return `${weekday}, ${formatClock(date)}`
}

export function resolveWhen(now: Date, when: When): { due: Date } | { ask: string } {
  if (when.kind === "relative") {
    if (when.minutes < 1 || when.minutes > 7 * 24 * 60) {
      return { ask: "I hold reminders up to a week out. Try a closer time." }
    }
    return { due: new Date(now.getTime() + when.minutes * 60_000) }
  }
  if (when.kind === "tonight") {
    const due = at(now, 20, 0, 0)
    if (due.getTime() <= now.getTime()) {
      return { ask: "It's already past eight. Name a time, like at 10." }
    }
    return { due }
  }
  if (when.kind === "tomorrow-default") {
    return { due: at(now, 9, 0, 1) }
  }

  const { hour, minute, ampm, tomorrow } = when
  if (hour < 1 || hour > 12 || minute < 0 || minute > 59) {
    return { ask: "Use a time like 3 pm, or 8:15 am." }
  }
  return { due: clockTime(now, hour, minute, ampm, tomorrow) }
}

function clockTime(
  now: Date,
  hour: number,
  minute: number,
  ampm: "am" | "pm" | undefined,
  tomorrow: boolean,
) {
  if (!ampm && hour >= 8 && hour <= 11) {
    if (tomorrow) return at(now, hour, minute, 1)
    const morning = at(now, hour, minute, 0)
    if (morning.getTime() > now.getTime()) return morning
    const evening = at(now, hour + 12, minute, 0)
    if (evening.getTime() > now.getTime()) return evening
    return at(now, hour, minute, 1)
  }

  let hour24: number
  if (ampm === "am") hour24 = hour === 12 ? 0 : hour
  else if (ampm === "pm") hour24 = hour === 12 ? 12 : hour + 12
  else if (hour === 12) hour24 = 12
  else hour24 = hour + 12

  const due = at(now, hour24, minute, tomorrow ? 1 : 0)
  if (!tomorrow && due.getTime() <= now.getTime()) return at(now, hour24, minute, 1)
  return due
}

function at(now: Date, hour24: number, minute: number, dayOffset: number) {
  const next = new Date(now)
  next.setDate(next.getDate() + dayOffset)
  next.setHours(hour24, minute, 0, 0)
  return next
}

function sameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  )
}

function addDays(date: Date, days: number) {
  const next = new Date(date)
  next.setDate(next.getDate() + days)
  return next
}
