import type { MindContext } from "@/lib/sources"
import { sanitizePatches, type MindPatch } from "@/lib/patches"

export type ModelTurn = {
  role: "user" | "assistant"
  content: string
}

export async function askMind(input: {
  key: string
  context: MindContext
  messages: ModelTurn[]
}): Promise<{ say: string; patches: MindPatch[] }> {
  const response = await fetch("/api/say", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      key: input.key,
      context: input.context,
      messages: input.messages,
    }),
  })
  const data = (await response.json().catch(() => null)) as {
    say?: string
    patches?: unknown
    error?: string
  } | null
  if (!response.ok) throw new Error(safeError(data))
  const say = data?.say?.trim() ?? ""
  const patches = sanitizePatches(data?.patches)
  if (!say && patches.length === 0) throw new Error("The model didn't answer.")
  return { say, patches }
}

function safeError(data: { error?: string } | null) {
  const message = data?.error
  if (!message || message.length > 220 || /sk-/i.test(message)) return "The model didn't answer."
  return message
}
