import { execFile } from "node:child_process"
import { randomUUID } from "node:crypto"
import { mkdtemp, readFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { promisify } from "node:util"
import { pickMacVoice } from "@/lib/mac-voice"
import { clientIp, rejectCrossSite, tooMany } from "@/lib/request-guard"

const exec = promisify(execFile)

export async function POST(request: Request) {
  const blocked = rejectCrossSite(request)
  if (blocked) return blocked
  if (process.platform !== "darwin") {
    return Response.json({ available: false })
  }
  if (tooMany(clientIp(request))) {
    return Response.json({ error: "Too many requests. Wait a few minutes." }, { status: 429 })
  }

  let text = ""
  try {
    const body = (await request.json()) as { text?: unknown }
    text = typeof body.text === "string" ? body.text.replace(/\s+/g, " ").trim() : ""
  } catch {
    return Response.json({ error: "The line didn't come through." }, { status: 400 })
  }
  if (!text || text.length > 500) {
    return Response.json({ error: "That line can't be spoken." }, { status: 400 })
  }

  const voice = await chosenVoice()
  if (!voice) return Response.json({ available: false })

  const directory = await mkdtemp(join(tmpdir(), "jarvis-"))
  const file = join(directory, `${randomUUID()}.wav`)
  try {
    await exec("say", ["-v", voice, "-r", "168", "-o", file, "--file-format=WAVE", "--", text], {
      timeout: 20_000,
    })
    const audio = await readFile(file)
    if (audio.byteLength === 0 || audio.byteLength > 2_000_000) {
      return Response.json({ available: false })
    }
    return new Response(new Uint8Array(audio), {
      headers: { "content-type": "audio/wav", "cache-control": "no-store" },
    })
  } catch {
    return Response.json({ available: false })
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
}

async function chosenVoice() {
  try {
    const { stdout } = await exec("say", ["-v", "?"], { timeout: 4_000 })
    return pickMacVoice(stdout)
  } catch {
    return null
  }
}
