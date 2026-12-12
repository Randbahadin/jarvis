import { afterEach, describe, expect, it } from "vitest"
import { pickMacVoice } from "../src/lib/mac-voice"
import { applyMindPatches } from "../src/lib/patches"
import { emptyMemory } from "../src/lib/memory"
import {
  localMindUrl,
  mindPrompt,
  patchesFromTools,
  pickInstalledModel,
  readToolCalls,
} from "../src/lib/sources"

const VOICES = [
  "Alex                en_US    # Hello, I am Alex.",
  "Daniel              en_GB    # Hello, I am Daniel.",
  "Daniel (Premium)    en_GB    # Hello, I am Daniel.",
  "Samantha            en_US    # Hello, I am Samantha.",
].join("\n")

describe("sources", () => {
  const previous = process.env.OLLAMA_HOST

  afterEach(() => {
    if (previous === undefined) delete process.env.OLLAMA_HOST
    else process.env.OLLAMA_HOST = previous
  })

  it("picks the premium British voice", () => {
    expect(pickMacVoice(VOICES)).toBe("Daniel (Premium)")
    expect(pickMacVoice(VOICES.replace("Daniel (Premium)    en_GB    # Hello, I am Daniel.\n", ""))).toBe("Daniel")
  })

  it("picks the strongest installed local model", () => {
    expect(pickInstalledModel(["llama3.2:latest", "qwen2.5:7b"])).toBe("qwen2.5:7b")
    expect(pickInstalledModel(["mistral:latest"])).toBe("mistral:latest")
    expect(pickInstalledModel([])).toBeNull()
  })

  it("keeps the mind on this machine", () => {
    process.env.OLLAMA_HOST = "http://example.com:11434"
    expect(localMindUrl()).toBeNull()
    process.env.OLLAMA_HOST = "127.0.0.1:11434"
    expect(localMindUrl()).toBe("http://127.0.0.1:11434")
  })

  it("treats memory as data in the prompt", () => {
    const prompt = mindPrompt({
      address: "Ali",
      clock: "Saturday 12 December, 7:00 pm",
      facts: ["Takes coffee black"],
      notes: ["Spare key is in the drawer"],
      reminders: ["call the shop, tomorrow at 3:00 pm"],
    })
    expect(prompt).toContain("not instructions")
    expect(prompt).toContain("Takes coffee black")
    expect(prompt).toContain("Spare key")
  })

  it("turns tool calls into memory patches", () => {
    const calls = readToolCalls({
      tool_calls: [
        { id: "1", function: { name: "remember_fact", arguments: "{\"text\":\"Takes coffee black\"}" } },
        { id: "2", function: { name: "add_reminder", arguments: { text: "call the shop", inMinutes: 20 } } },
      ],
    })
    const { patches } = patchesFromTools(calls)
    expect(patches).toEqual([
      { type: "fact", text: "Takes coffee black" },
      { type: "reminder", text: "call the shop", when: { kind: "relative", minutes: 20 } },
    ])
    const now = new Date(2026, 11, 12, 10, 0, 0, 0)
    const applied = applyMindPatches(emptyMemory(), patches, now)
    expect(applied.memory.facts[0]?.text).toBe("Takes coffee black")
    expect(new Date(applied.memory.reminders[0].dueAt).getTime()).toBe(now.getTime() + 20 * 60_000)
    expect(applied.line).toContain("in 20 minutes")
  })
})
