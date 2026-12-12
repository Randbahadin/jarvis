export type SpeechHandlers = {
  onStart: () => void
  onEnd: () => void
}

type BrowserRecognition = {
  lang: string
  continuous: boolean
  interimResults: boolean
  start: () => void
  stop: () => void
  abort: () => void
  onresult: ((event: RecognitionEvent) => void) | null
  onerror: ((event: RecognitionError) => void) | null
  onend: (() => void) | null
}

type RecognitionEvent = Event & {
  resultIndex: number
  results: ArrayLike<{
    isFinal: boolean
    0: { transcript: string }
  }>
}

type RecognitionError = Event & { error: string }

declare global {
  interface Window {
    SpeechRecognition?: new () => BrowserRecognition
    webkitSpeechRecognition?: new () => BrowserRecognition
  }
}

let generation = 0
let pendingSpeak = 0
let macAudio: HTMLAudioElement | null = null
let macVoice: boolean | null = null

export function recognitionSupported() {
  return typeof window !== "undefined" && Boolean(window.SpeechRecognition || window.webkitSpeechRecognition)
}

export function createRecognition() {
  const Ctor = window.SpeechRecognition || window.webkitSpeechRecognition
  if (!Ctor) return null
  const recognition = new Ctor()
  recognition.lang = "en-GB"
  recognition.interimResults = true
  recognition.continuous = false
  return recognition
}

export function primeVoices() {
  window.speechSynthesis?.getVoices()
}

export function stopSpeaking() {
  generation += 1
  window.clearTimeout(pendingSpeak)
  window.speechSynthesis?.cancel()
  if (macAudio) {
    macAudio.pause()
    macAudio.src = ""
    macAudio = null
  }
}

export function speakText(text: string, handlers: SpeechHandlers) {
  const token = ++generation
  window.clearTimeout(pendingSpeak)
  window.speechSynthesis?.cancel()
  let started = false
  let startCap = 0
  let endCap = 0
  const done = () => {
    window.clearTimeout(startCap)
    window.clearTimeout(endCap)
    if (token === generation) handlers.onEnd()
  }
  endCap = window.setTimeout(() => {
    if (token === generation) done()
  }, Math.min(45_000, 8_000 + text.length * 90))
  const finish: SpeechHandlers = {
    onStart: () => {
      started = true
      window.clearTimeout(startCap)
      if (token === generation) handlers.onStart()
    },
    onEnd: done,
  }
  void speakOut(text, token, finish).then((played) => {
    if (played || token !== generation) return
    startCap = window.setTimeout(() => {
      if (!started && token === generation) done()
    }, 2_000)
  })
}

async function speakOut(text: string, token: number, handlers: SpeechHandlers) {
  if (macVoice !== false && (await speakWithMac(text, token, handlers))) return true
  if (token !== generation) return true
  speakWithBrowser(text, token, handlers)
  return false
}

async function speakWithMac(text: string, token: number, handlers: SpeechHandlers) {
  try {
    const response = await fetch("/api/speak", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text: text.slice(0, 500) }),
    })
    const type = response.headers.get("content-type") ?? ""
    if (!response.ok || !type.includes("audio")) {
      macVoice = false
      return false
    }
    if (token !== generation) return true
    const url = URL.createObjectURL(await response.blob())
    const audio = new Audio(url)
    macAudio = audio
    macVoice = true
    audio.onended = () => {
      URL.revokeObjectURL(url)
      if (macAudio === audio) macAudio = null
      if (token === generation) handlers.onEnd()
    }
    audio.onerror = () => {
      URL.revokeObjectURL(url)
      if (token === generation) handlers.onEnd()
    }
    await audio.play()
    if (token === generation) handlers.onStart()
    return true
  } catch {
    macVoice = false
    return false
  }
}

function speakWithBrowser(text: string, token: number, handlers: SpeechHandlers) {
  const synth = window.speechSynthesis
  if (!synth) {
    handlers.onEnd()
    return
  }
  pendingSpeak = window.setTimeout(() => {
    if (token !== generation) return
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = "en-GB"
    utterance.rate = 0.98
    utterance.pitch = 0.92
    const voice = chooseVoice(synth.getVoices())
    if (voice) utterance.voice = voice
    utterance.onstart = () => {
      if (token === generation) handlers.onStart()
    }
    utterance.onend = () => {
      if (token === generation) handlers.onEnd()
    }
    utterance.onerror = () => {
      if (token === generation) handlers.onEnd()
    }
    synth.resume()
    synth.speak(utterance)
  }, 40)
}

function chooseVoice(voices: SpeechSynthesisVoice[]) {
  const british = voices.filter((voice) => voice.lang.toLowerCase().startsWith("en-gb"))
  return (
    british.find((voice) => /daniel|brian|male/i.test(voice.name)) ??
    british[0] ??
    voices.find((voice) => voice.lang.toLowerCase().startsWith("en")) ??
    null
  )
}

export type { BrowserRecognition, RecognitionError, RecognitionEvent }
