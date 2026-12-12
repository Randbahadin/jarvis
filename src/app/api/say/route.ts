import { isModelKey } from "@/lib/model-key"
import { clientIp, rejectCrossSite, tooMany } from "@/lib/request-guard"
import {
  MIND_TOOLS,
  localMindUrl,
  mindPrompt,
  offlineMindLine,
  patchesFromTools,
  pickInstalledModel,
  readContext,
  readToolCalls,
} from "@/lib/sources"

const CLOUD_URL = "https://api.openai.com/v1/chat/completions"
const CLOUD_MODEL = "gpt-4o-mini"

type ChatMessage = {
  role: string
  content?: string | null
  tool_calls?: unknown
  tool_call_id?: string
}

export async function POST(request: Request) {
  const blocked = rejectCrossSite(request)
  if (blocked) return blocked
  if (tooMany(clientIp(request))) {
    return Response.json({ error: "Too many requests. Wait a few minutes." }, { status: 429 })
  }

  const body = await readBody(request)
  if (body instanceof Response) return body
  const record = body as { key?: unknown; messages?: unknown; context?: unknown }
  const key = typeof record.key === "string" ? record.key.trim() : ""
  const messages = normalizeMessages(record.messages)
  if (!messages) return Response.json({ error: "The message didn't come through." }, { status: 400 })

  const prompt = mindPrompt(readContext(record.context))
  const seed: ChatMessage[] = [{ role: "system", content: prompt }, ...messages]
  const local = await localModel()

  if (local) {
    const answered = await answerFrom(local.url, local.model, {}, seed, 90_000)
    if (answered) return Response.json({ ...answered, source: "local" })
  }

  if (isModelKey(key)) {
    const answered = await answerFrom(
      CLOUD_URL,
      CLOUD_MODEL,
      { authorization: `Bearer ${key}` },
      seed,
      20_000,
    )
    if (answered) return Response.json({ ...answered, source: "cloud" })
    return Response.json({ error: "The model didn't answer." }, { status: 502 })
  }

  return Response.json({ say: offlineMindLine(), patches: [], source: "lab" })
}

async function answerFrom(
  url: string,
  model: string,
  headers: Record<string, string>,
  messages: ChatMessage[],
  timeoutMs: number,
) {
  const first = await complete(url, model, headers, messages, true, timeoutMs)
  if (!first) {
    const plain = await complete(url, model, headers, messages, false, timeoutMs)
    const say = shorten(plain?.content ?? "")
    return say ? { say, patches: [] } : null
  }

  const calls = readToolCalls(first)
  if (calls.length === 0) {
    const say = shorten(first.content ?? "")
    return say ? { say, patches: [] } : null
  }

  const { patches, results } = patchesFromTools(calls)
  const follow = await complete(
    url,
    model,
    headers,
    [
      ...messages,
      { role: "assistant", content: first.content ?? "", tool_calls: first.tool_calls },
      ...calls.map((call, index) => ({
        role: "tool",
        tool_call_id: call.id,
        content: results[index] ?? "Done.",
      })),
      {
        role: "user",
        content: "Tell them what you just did, in one or two short spoken sentences. Use only the tool results.",
      },
    ],
    false,
    timeoutMs,
  )
  return { say: shorten(follow?.content ?? ""), patches }
}

async function complete(
  url: string,
  model: string,
  headers: Record<string, string>,
  messages: ChatMessage[],
  tools: boolean,
  timeoutMs: number,
) {
  try {
    const response = await fetch(url, {
      method: "POST",
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
      headers: { "content-type": "application/json", ...headers },
      body: JSON.stringify({
        model,
        temperature: 0.4,
        max_tokens: 300,
        messages,
        ...(tools ? { tools: MIND_TOOLS } : {}),
      }),
    })
    if (!response.ok) return null
    const payload = (await response.json()) as {
      choices?: Array<{ message?: ChatMessage }>
    }
    return payload.choices?.[0]?.message ?? null
  } catch {
    return null
  }
}

let modelCache: { at: number; value: { url: string; model: string } | null } | null = null

async function localModel() {
  const now = Date.now()
  if (modelCache && now - modelCache.at < (modelCache.value ? 30_000 : 2_000)) return modelCache.value
  const value = await lookupLocalModel()
  modelCache = { at: now, value }
  return value
}

async function lookupLocalModel() {
  const base = localMindUrl()
  if (!base) return null
  try {
    const response = await fetch(`${base}/api/tags`, {
      cache: "no-store",
      signal: AbortSignal.timeout(800),
    })
    if (!response.ok) return null
    const payload = (await response.json()) as { models?: Array<{ name?: string }> }
    const names = (payload.models ?? []).map((model) => model.name ?? "").filter(Boolean)
    const model = pickInstalledModel(names)
    if (!model) return null
    return { url: `${base}/v1/chat/completions`, model }
  } catch {
    return null
  }
}

async function readBody(request: Request) {
  let raw = ""
  try {
    raw = await request.text()
  } catch {
    return Response.json({ error: "The message didn't come through." }, { status: 400 })
  }
  if (raw.length > 32_000) return Response.json({ error: "That was too long." }, { status: 413 })
  try {
    const body = JSON.parse(raw) as unknown
    if (!body || typeof body !== "object") {
      return Response.json({ error: "The message didn't come through." }, { status: 400 })
    }
    return body
  } catch {
    return Response.json({ error: "The message didn't come through." }, { status: 400 })
  }
}

function normalizeMessages(value: unknown) {
  if (!Array.isArray(value) || value.length < 1 || value.length > 12) return null
  const messages: ChatMessage[] = []
  for (const item of value) {
    if (!item || typeof item !== "object") return null
    const turn = item as { role?: unknown; content?: unknown }
    if (turn.role !== "user" && turn.role !== "assistant") return null
    if (typeof turn.content !== "string") return null
    const content = turn.content.replace(/\s+/g, " ").trim()
    if (!content || content.length > 2000) return null
    messages.push({ role: turn.role, content })
  }
  if (messages[messages.length - 1]?.role !== "user") return null
  return messages
}

function shorten(text: string) {
  const clean = text.replace(/[*_`#]/g, "").replace(/\s+/g, " ").trim()
  if (!clean) return ""
  if (clean.length <= 500) return clean
  const cut = clean.slice(0, 500)
  const stop = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("? "), cut.lastIndexOf("! "))
  if (stop > 80) return cut.slice(0, stop + 1).trim()
  return `${cut.trim()}…`
}
