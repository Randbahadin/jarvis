import { execFile } from "node:child_process"
import { promisify } from "node:util"
import { pickMacVoice } from "@/lib/mac-voice"
import { localMindUrl, pickInstalledModel } from "@/lib/sources"

const exec = promisify(execFile)

export async function GET() {
  const [model, voice] = await Promise.all([installedModel(), macVoice()])
  return Response.json({ model, voice })
}

async function installedModel() {
  const base = localMindUrl()
  if (!base) return null
  try {
    const response = await fetch(`${base}/api/tags`, {
      cache: "no-store",
      signal: AbortSignal.timeout(800),
    })
    if (!response.ok) return null
    const payload = (await response.json()) as { models?: Array<{ name?: string }> }
    const names = (payload.models ?? []).map((model) => model.name ?? "")
    return pickInstalledModel(names)
  } catch {
    return null
  }
}

async function macVoice() {
  if (process.platform !== "darwin") return null
  try {
    const { stdout } = await exec("say", ["-v", "?"], { timeout: 4_000 })
    return pickMacVoice(stdout)
  } catch {
    return null
  }
}
