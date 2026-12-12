import { isModelKey } from "@/lib/model-key"
import { clientIp, rejectCrossSite, tooMany } from "@/lib/request-guard"

const ENDPOINT = "https://api.openai.com/v1/chat/completions"
const MODEL = "gpt-4o-mini"

type Incoming = {
  role?: unknown
  content?: unknown
}

export async function POST(request: Request) {
  const blocked = rejectCrossSite(request)
  if (blocked) return blocked
  if (tooMany(clientIp(request))) {
    return Response.json({ error: "Too many requests. Wait a few minutes." }, { status: 429 })
  }

  let raw = ""
  try {
    raw = await request.text()
  } catch {
    return Response.json({ error: "The message didn't come through." }, { status: 400 })
  }
  if (raw.length > 24_000) {
    return Response.json({ error: "That was too long." }, { status: 413 })
  }

  let body: unknown
  try {
    body = JSON.parse(raw)
  } catch {
    return Response.json({ error: "The message didn't come through." }, { status: 400 })
  }
  if (!body || typeof body !== "object") {
    return Response.json({ error: "The message didn't come through." }, { status: 400 })
  }

  const record = body as { key?: unknown; address?: unknown; clock?: unknown; messages?: unknown }
  const key = typeof record.key === "string" ? record.key.trim() : ""
  if (!isModelKey(key)) {
    return Response.json({ error: "That key doesn't look like an OpenAI key." }, { status: 400 })
  }

  const messages = normalizeMessages(record.messages)
  if (!messages) {
    return Response.json({ error: "The message didn't come through." }, { status: 400 })
  }

  const address = oneLine(record.address, 40)
  const clock = oneLine(record.clock, 80)

  try {
    const response = await fetch(ENDPOINT, {
      method: "POST",
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
      headers: {
        authorization: `Bearer ${key}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: MODEL,
        temperature: 0.4,
        max_tokens: 300,
        messages: [
          { role: "system", content: systemPrompt(address, clock) },
          ...messages,
        ],
      }),
    })

    if (response.status === 401) {
      return Response.json({ error: "That model key was refused." }, { status: 401 })
    }
    if (response.status === 429) {
      return Response.json({ error: "The model is busy. Try again in a moment." }, { status: 429 })
    }
    if (!response.ok) {
      return Response.json({ error: "The model didn't answer." }, { status: 502 })
    }

    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: string | null } }>
    }
    const say = shorten(payload.choices?.[0]?.message?.content ?? "")
    if (!say) return Response.json({ error: "The model didn't answer." }, { status: 502 })
    return Response.json({ say })
  } catch {
    return Response.json({ error: "The model didn't answer." }, { status: 502 })
  }
}

function normalizeMessages(value: unknown) {
  if (!Array.isArray(value) || value.length < 1 || value.length > 12) return null
  const messages: Array<{ role: "user" | "assistant"; content: string }> = []
  for (const item of value) {
    const turn = item as Incoming
    if (turn.role !== "user" && turn.role !== "assistant") return null
    if (typeof turn.content !== "string") return null
    const content = turn.content.replace(/\s+/g, " ").trim()
    if (!content || content.length > 2000) return null
    messages.push({ role: turn.role, content })
  }
  if (messages[messages.length - 1]?.role !== "user") return null
  return messages
}

function systemPrompt(address: string, clock: string) {
  const who = address
    ? `Address the person as ${address} only when it fits, not in every sentence.`
    : "You do not know their name yet."
  const time = clock ? `The local time is ${clock}.` : ""
  return [
    "You are Jarvis, speaking in a private lab.",
    "Be precise, dry, and brief. Two sentences at most.",
    "No markdown, no lists, and no emoji.",
    who,
    time,
    "You cannot control machines, browse the web, or see the room.",
    "Notes, reminders, the clock, and briefings are handled before you are asked.",
    "If the person seems to want one of those, tell them the phrase to use, such as: note that the filter is due, or remind me at 3 to call the shop.",
  ]
    .filter(Boolean)
    .join(" ")
}

function oneLine(value: unknown, max: number) {
  if (typeof value !== "string") return ""
  return value.replace(/[\r\n]+/g, " ").trim().slice(0, max)
}

function shorten(text: string) {
  const clean = text.replace(/[*_`#]/g, "").replace(/\s+/g, " ").trim()
  if (clean.length <= 500) return clean
  const cut = clean.slice(0, 500)
  const stop = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("? "), cut.lastIndexOf("! "))
  if (stop > 80) return cut.slice(0, stop + 1).trim()
  return `${cut.trim()}…`
}
