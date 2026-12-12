export type ListedVoice = {
  name: string
  locale: string
  premium: boolean
}

const BRITISH_MALE = ["daniel", "arthur", "gordon", "rocko", "reed", "grandpa", "albert"]

export function parseVoiceList(listing: string): ListedVoice[] {
  const voices: ListedVoice[] = []
  for (const line of listing.split("\n")) {
    const match = /^(.+?)\s{2,}([a-z]{2}_[A-Za-z]{2})\b/.exec(line.trim())
    if (!match) continue
    const name = match[1].trim()
    voices.push({
      name,
      locale: match[2].replace("_", "-"),
      premium: /premium/i.test(name),
    })
  }
  return voices
}

export function pickMacVoice(listing: string) {
  const voices = parseVoiceList(listing)
  let best: { name: string; score: number } | null = null
  for (const voice of voices) {
    const score = scoreVoice(voice)
    if (score === 0) continue
    if (!best || score > best.score) best = { name: voice.name, score }
  }
  return best?.name ?? null
}

function scoreVoice(voice: ListedVoice) {
  const locale = voice.locale.toLowerCase()
  const name = voice.name.toLowerCase()
  const british = locale.startsWith("en-gb")
  const male = BRITISH_MALE.some((candidate) => name.includes(candidate))
  if (british && name.includes("daniel") && voice.premium) return 100
  if (british && name.includes("daniel")) return 90
  if (british && voice.premium && male) return 80
  if (british && male) return 75
  if (british && voice.premium) return 70
  if (british) return 60
  if (locale.startsWith("en-us") && name.includes("alex")) return 30
  return 0
}
