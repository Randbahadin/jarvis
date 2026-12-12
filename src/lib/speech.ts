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
}

export function speakText(text: string, handlers: SpeechHandlers) {
  const synth = window.speechSynthesis
  const token = ++generation
  window.clearTimeout(pendingSpeak)
  if (!synth) {
    handlers.onEnd()
    return
  }
  synth.cancel()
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
