import { isModelKey } from "@/lib/model-key"

export type ModelTurn = {
  role: "user" | "assistant"
  content: string
}

export async function askModel(input: {
  key: string
  address: string
  clock: string
  messages: ModelTurn[]
}) {
  if (!isModelKey(input.key)) {
    throw new Error("That key doesn't look like an OpenAI key.")
  }
  const response = await fetch("/api/say", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  })
  const data = (await response.json().catch(() => null)) as { say?: string; error?: string } | null
  if (!response.ok || !data?.say) {
    throw new Error(safeError(data))
  }
  return data.say
}

function safeError(data: { error?: string } | null) {
  const message = data?.error
  if (!message || message.length > 180 || /sk-/i.test(message)) return "The model didn't answer."
  return message
}
