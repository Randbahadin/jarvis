const buckets = new Map<string, { count: number; reset: number }>()
const WINDOW_MS = 10 * 60 * 1000
const LIMIT = 30

export function rejectCrossSite(request: Request) {
  const site = request.headers.get("sec-fetch-site")
  if (site !== null) {
    if (site === "same-origin" || site === "none") return null
    return Response.json({ error: "That request was blocked." }, { status: 403 })
  }
  const origin = request.headers.get("origin")
  if (origin === null || origin === "null") {
    return Response.json({ error: "That request was blocked." }, { status: 403 })
  }
  return null
}

export function tooMany(ip: string, now = Date.now()) {
  const current = buckets.get(ip)
  if (!current || now > current.reset) {
    buckets.set(ip, { count: 1, reset: now + WINDOW_MS })
    if (buckets.size > 1000) {
      for (const [key, bucket] of buckets) {
        if (now > bucket.reset) buckets.delete(key)
      }
    }
    return false
  }
  current.count += 1
  return current.count > LIMIT
}

export function clientIp(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for")
  if (!forwarded) return "local"
  return forwarded.split(",")[0]?.trim() || "local"
}
