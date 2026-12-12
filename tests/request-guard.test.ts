import { describe, expect, it } from "vitest"
import { isModelKey } from "../src/lib/model-key"
import { rejectCrossSite, tooMany } from "../src/lib/request-guard"

function request(headers: Record<string, string>) {
  return new Request("https://jarvis.local/api/say", { method: "POST", headers })
}

describe("request guard", () => {
  it("allows same-origin and same-site navigation writes", () => {
    expect(rejectCrossSite(request({ "sec-fetch-site": "same-origin" }))).toBeNull()
    expect(rejectCrossSite(request({ "sec-fetch-site": "none" }))).toBeNull()
  })

  it("blocks other sites", () => {
    expect(rejectCrossSite(request({ "sec-fetch-site": "cross-site" }))?.status).toBe(403)
  })

  it("blocks a write with no site header and no origin", () => {
    expect(rejectCrossSite(request({}))?.status).toBe(403)
    expect(rejectCrossSite(request({ origin: "null" }))?.status).toBe(403)
  })

  it("allows a write that only lacks the site header", () => {
    expect(rejectCrossSite(request({ origin: "https://jarvis.local" }))).toBeNull()
  })

  it("limits repeated calls", () => {
    const start = 1_700_000_000_000
    for (let count = 0; count < 30; count += 1) {
      expect(tooMany("lab-test", start)).toBe(false)
    }
    expect(tooMany("lab-test", start)).toBe(true)
    expect(tooMany("lab-test", start + 10 * 60 * 1000 + 1)).toBe(false)
  })

  it("checks the shape of a model key", () => {
    expect(isModelKey("sk-")).toBe(false)
    expect(isModelKey(`sk-${"a".repeat(24)}`)).toBe(true)
    expect(isModelKey("not-a-key")).toBe(false)
  })
})
