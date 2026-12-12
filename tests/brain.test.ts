import { describe, expect, it } from "vitest"
import { hear, unhandledLine } from "../src/lib/brain"
import { emptyMemory, type Memory } from "../src/lib/memory"

const evening = new Date(2026, 11, 12, 18, 30, 0, 0)
const morning = new Date(2026, 11, 12, 10, 0, 0, 0)

function heard(input: string, memory: Memory = emptyMemory(), now = evening) {
  const result = hear(input, memory, now)
  if (!result.handled) throw new Error(`expected ${input} to be handled`)
  return result
}

describe("jarvis lab", () => {
  it("greets with the time of day", () => {
    expect(heard("hello").say).toBe("Good evening.")
    expect(heard("good morning", emptyMemory(), evening).say).toContain("It's evening here")
  })

  it("remembers a name and uses it", () => {
    const named = heard("my name is Ali")
    expect(named.say).toBe("I'll call you Ali.")
    expect(heard("hello", named.memory).say).toBe("Good evening, Ali.")
  })

  it("does not treat a sentence as a name", () => {
    expect(hear("i am fine", emptyMemory(), evening).handled).toBe(false)
    expect(hear("i am worn out", emptyMemory(), evening).handled).toBe(false)
    expect(hear("call me tomorrow", emptyMemory(), evening).handled).toBe(false)
    expect(heard("i am Ali").say).toBe("I'll call you Ali.")
  })

  it("uses sir when asked", () => {
    const result = heard("call me sir")
    expect(result.say).toBe("Very well, sir.")
    expect(heard("hello", result.memory).say).toBe("Good evening, sir.")
  })

  it("tells the time without forgetting notes", () => {
    const noted = heard("note that the spare key is in the drawer", emptyMemory(), morning)
    const timed = heard("what time is it", noted.memory, morning)
    expect(timed.say).toContain("Saturday")
    expect(timed.say).toContain("December")
    expect(timed.memory.notes).toHaveLength(1)
  })

  it("keeps, finds, and removes notes", () => {
    const noted = heard("Jarvis, remember that the left turbine is loud")
    expect(noted.say).toBe("Noted. The left turbine is loud.")
    expect(noted.memory.facts.map((fact) => fact.text)).toContain("The left turbine is loud")
    expect(heard("what do you know", noted.memory).say).toContain("left turbine")
    expect(heard("forget that turbine", noted.memory).memory.facts).toHaveLength(0)
    expect(heard("read my notes", noted.memory).say).toContain("The left turbine is loud")
    expect(heard("what did I note about turbine", noted.memory).say).toContain("turbine")
    const removed = heard("delete the note about turbine", noted.memory)
    expect(removed.memory.notes).toHaveLength(0)
  })

  it("sets a reminder for the next afternoon", () => {
    const result = heard("remind me at 3 to call the shop", emptyMemory(), morning)
    expect(result.say.toLowerCase()).toContain("call the shop")
    const due = new Date(result.memory.reminders[0].dueAt)
    expect(due.getHours()).toBe(15)
    expect(due.getDate()).toBe(12)
  })

  it("rolls an afternoon reminder to tomorrow once it has passed", () => {
    const later = new Date(2026, 11, 12, 16, 0, 0, 0)
    const result = heard("remind me at 3 to call the shop", emptyMemory(), later)
    const due = new Date(result.memory.reminders[0].dueAt)
    expect(due.getHours()).toBe(15)
    expect(due.getDate()).toBe(13)
  })

  it("understands relative, tonight, and tomorrow", () => {
    const relative = heard("remind me in 20 minutes to check the coolant", emptyMemory(), morning)
    expect(relative.say).toContain("in 20 minutes")
    expect(new Date(relative.memory.reminders[0].dueAt).getTime()).toBe(morning.getTime() + 20 * 60_000)

    const tonight = heard("remind me tonight to lock up", emptyMemory(), evening)
    expect(new Date(tonight.memory.reminders[0].dueAt).getHours()).toBe(20)

    const pastEight = new Date(2026, 11, 12, 22, 0, 0, 0)
    expect(heard("remind me tonight to lock up", emptyMemory(), pastEight).say).toContain("past eight")

    const tomorrow = heard("remind me tomorrow at 8 to open the lab", emptyMemory(), morning)
    const due = new Date(tomorrow.memory.reminders[0].dueAt)
    expect(due.getDate()).toBe(13)
    expect(due.getHours()).toBe(8)
  })

  it("marks a reminder done and briefs the desk", () => {
    const noted = heard("note that the spare key is in the drawer", emptyMemory(), morning)
    const reminded = heard("remind me at 3 to call the shop", noted.memory, morning)
    const briefing = heard("brief me", reminded.memory, morning)
    expect(briefing.say).toContain("Good morning")
    expect(briefing.say).toContain("call the shop")
    expect(briefing.say).toContain("spare key")
    const done = heard("done with the reminder to call the shop", reminded.memory, morning)
    expect(done.memory.reminders[0].status).toBe("done")
    expect(heard("what's due", done.memory, morning).say).toBe("Nothing due.")
  })

  it("leaves freer conversation for a model", () => {
    const result = hear("tell me a joke", emptyMemory(), evening)
    expect(result.handled).toBe(false)
    expect(unhandledLine()).toContain("model key")
  })
})
