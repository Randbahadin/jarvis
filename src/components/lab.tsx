"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { SettingsIcon } from "lucide-react"
import { toast } from "sonner"
import { askMind, type ModelTurn } from "@/lib/ask-model"
import { hear, spokenAddress } from "@/lib/brain"
import { formatClock, formatLong, formatWhen, zoneCity } from "@/lib/clock"
import { applyMindPatches } from "@/lib/patches"
import { withTurns, type Memory, type Turn } from "@/lib/memory"
import {
  createRecognition,
  primeVoices,
  recognitionSupported,
  stopSpeaking,
  speakText,
  type BrowserRecognition,
} from "@/lib/speech"
import { readMemory, updateMemory, useCanHear, useClock, useLabMemory } from "@/lib/use-lab-memory"
import { Reactor, type ReactorPhase } from "@/components/reactor"
import { Record } from "@/components/record"
import { SettingsDialog } from "@/components/settings-dialog"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export function Lab() {
  const memory = useLabMemory()
  const clock = useClock()
  const supported = useCanHear(recognitionSupported)
  const [micBlocked, setMicBlocked] = useState(false)
  const [phase, setPhase] = useState<ReactorPhase>("idle")
  const [draft, setDraft] = useState("")
  const [interim, setInterim] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [deskOpen, setDeskOpen] = useState(false)

  const recRef = useRef<BrowserRecognition | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const lastCheck = useRef(0)
  const busy = useRef(false)
  const canHear = supported && !micBlocked
  const now = clock === 0 ? null : new Date(clock)

  const voiceReply = useCallback((text: string) => {
    if (!readMemory().profile.speak) {
      setPhase("idle")
      return
    }
    speakText(text, {
      onStart: () => setPhase("speaking"),
      onEnd: () => setPhase((current) => (current === "speaking" || current === "thinking" ? "idle" : current)),
    })
  }, [])

  const submit = useCallback(
    (raw: string) => {
      const text = raw.trim()
      if (!text || busy.current) return
      busy.current = true
      setDraft("")
      setInterim("")
      setError(null)
      setPhase("idle")
      recRef.current?.stop()

      const current = readMemory()
      const preview = hear(text, current, new Date())
      if (preview.handled) {
        updateMemory((latest) => {
          const result = hear(text, latest, new Date())
          if (!result.handled) return withTurns(latest, text, preview.say)
          return withTurns(result.memory, text, result.say)
        })
        voiceReply(preview.say)
        busy.current = false
        return
      }

      setPhase("thinking")
      const now = new Date()
      void askMind({
        key: current.profile.apiKey.trim(),
        context: mindContext(current, now),
        messages: historyFrom(current, text),
      })
        .then(({ say, patches }) => {
          const spoken = say || applyMindPatches(current, patches, now).line || "I didn't catch that."
          updateMemory((latest) =>
            withTurns(applyMindPatches(latest, patches, new Date()).memory, text, spoken),
          )
          voiceReply(spoken)
        })
        .catch((caught: unknown) => {
          const say = caught instanceof Error ? caught.message : "The model didn't answer."
          updateMemory((latest) => withTurns(latest, text, say))
          voiceReply(say)
        })
        .finally(() => {
          busy.current = false
        })
    },
    [voiceReply],
  )

  const startListening = useCallback(() => {
    stopSpeaking()
    const recognition = createRecognition()
    if (!recognition) {
      setMicBlocked(true)
      inputRef.current?.focus()
      return
    }
    recognition.onresult = (event) => {
      let finalText = ""
      let interimText = ""
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const piece = event.results[index]?.[0]?.transcript ?? ""
        if (event.results[index]?.isFinal) finalText += piece
        else interimText += piece
      }
      if (interimText) setInterim(interimText)
      if (finalText.trim()) submit(finalText)
    }
    recognition.onerror = (event) => {
      if (event.error === "aborted") return
      if (event.error === "no-speech") {
        setError("I didn't hear anything.")
        return
      }
      if (event.error === "not-allowed") {
        setError("The microphone is blocked. Allow it for this page, or type.")
        setMicBlocked(true)
      } else {
        setError("The microphone stopped. Try again, or type.")
      }
      setPhase("idle")
    }
    recognition.onend = () => {
      setPhase((current) => (current === "listening" ? "idle" : current))
    }
    recRef.current = recognition
    setError(null)
    setInterim("")
    setPhase("listening")
    try {
      recognition.start()
    } catch {
      setError("The microphone didn't start. Try again, or type.")
      setPhase("idle")
    }
  }, [submit])

  const onCore = useCallback(() => {
    if (phase === "thinking") return
    if (!canHear) {
      inputRef.current?.focus()
      return
    }
    if (phase === "speaking") {
      stopSpeaking()
      setPhase("idle")
      return
    }
    if (phase === "listening") {
      recRef.current?.stop()
      setPhase("idle")
      return
    }
    startListening()
  }, [canHear, phase, startListening])

  useEffect(() => {
    primeVoices()
    const synth = window.speechSynthesis
    const onVoices = () => synth?.getVoices()
    synth?.addEventListener("voiceschanged", onVoices)
    return () => {
      synth?.removeEventListener("voiceschanged", onVoices)
      recRef.current?.abort()
      stopSpeaking()
    }
  }, [])

  useEffect(() => {
    lastCheck.current = Date.now()
    const id = window.setInterval(() => {
      const nowMs = Date.now()
      const prev = lastCheck.current
      lastCheck.current = nowMs
      let line: string | null = null
      updateMemory((current) => {
        const due = current.reminders.filter((reminder) => {
          if (reminder.status !== "open" || reminder.announced) return false
          const at = new Date(reminder.dueAt).getTime()
          return at > prev && at <= nowMs
        })
        if (due.length === 0) return current
        line =
          due.length === 1
            ? `It's time. ${due[0].text}.`
            : `It's time. ${due.map((reminder) => reminder.text).join(". ")}.`
        const ids = new Set(due.map((reminder) => reminder.id))
        return withTurns(
          {
            ...current,
            reminders: current.reminders.map((reminder) =>
              ids.has(reminder.id) ? { ...reminder, announced: true } : reminder,
            ),
          },
          null,
          line,
        )
      })
      if (line) {
        toast(line)
        voiceReply(line)
      }
    }, 4000)
    return () => window.clearInterval(id)
  }, [voiceReply])

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.code !== "Space" || event.repeat) return
      if (isTypingTarget(event.target)) return
      event.preventDefault()
      onCore()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [onCore])

  const exchange = splitExchange(memory.turns)
  const youLabel = memory.profile.name.trim() || "You"
  const answer = exchange.currentJarvis ?? emptyLine(memory, canHear)
  const status = statusLine(phase, canHear)
  const record = (
    <Record
      facts={memory.facts}
      notes={memory.notes}
      reminders={memory.reminders}
      earlier={exchange.earlier}
      youLabel={youLabel}
      now={now}
      onRemoveFact={(id) => {
        updateMemory((current) => ({
          ...current,
          facts: current.facts.filter((fact) => fact.id !== id),
        }))
        toast("Forgotten.")
      }}
      onDone={(id) => {
        updateMemory((current) => ({
          ...current,
          reminders: current.reminders.map((reminder) =>
            reminder.id === id ? { ...reminder, status: "done" } : reminder,
          ),
        }))
        toast("Marked done.")
      }}
      onRemoveNote={(id) => {
        updateMemory((current) => ({
          ...current,
          notes: current.notes.filter((note) => note.id !== id),
        }))
        toast("Removed.")
      }}
    />
  )

  return (
    <div className="flex min-h-dvh flex-col md:h-dvh md:overflow-hidden">
      <header className="flex items-center justify-between gap-4 border-b border-border px-5 py-4 md:px-8">
        <h1 className="text-lg font-medium leading-none">Jarvis</h1>
        <div className="flex items-center gap-2">
          {now ? (
            <p className="text-sm text-muted-foreground tabular-nums">
              {formatClock(now)}, {zoneCity()}
            </p>
          ) : (
            <span className="h-5" />
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Settings"
            onClick={() => setSettingsOpen(true)}
          >
            <SettingsIcon />
          </Button>
        </div>
      </header>

      <div className="grid min-h-0 flex-1 md:grid-cols-[minmax(0,1.15fr)_minmax(22rem,0.85fr)]">
        <section
          aria-busy={phase === "thinking"}
          className="flex flex-col items-center overflow-y-auto px-5 pt-10 pb-10 md:pt-16"
        >
          <div className="flex w-full max-w-md flex-col items-center gap-5">
            <Reactor
              phase={phase}
              disabled={phase === "thinking"}
              label={phase === "listening" ? "Stop listening" : canHear ? "Speak to Jarvis" : "Type a message"}
              onPress={onCore}
            />
            <div className="flex min-h-16 w-full flex-col items-center gap-1 text-center">
              <p className="text-sm" aria-live="polite">
                {status}
              </p>
              {interim ? <p className="line-clamp-2 text-sm text-muted-foreground">{interim}</p> : null}
              {error ? (
                <p className="text-sm text-destructive" role="alert">
                  {error}
                </p>
              ) : null}
            </div>
            <div className="flex w-full flex-col gap-2 text-left">
              {exchange.currentYou ? (
                <p className="text-sm leading-relaxed text-pretty text-muted-foreground">
                  {exchange.currentYou}
                </p>
              ) : null}
              <p className="text-xl leading-snug text-pretty" aria-live="polite">
                {answer}
              </p>
            </div>
            <form
              className="flex w-full gap-2"
              onSubmit={(event) => {
                event.preventDefault()
                submit(draft)
              }}
            >
              <Label htmlFor="jarvis-line" className="sr-only">
                Message
              </Label>
              <Input
                id="jarvis-line"
                ref={inputRef}
                value={draft}
                placeholder="Or type to Jarvis"
                disabled={phase === "thinking"}
                className="h-10"
                onChange={(event) => setDraft(event.target.value)}
              />
              <Button type="submit" className="h-10 px-3" disabled={phase === "thinking" || !draft.trim()}>
                Send
              </Button>
            </form>
            <Button type="button" variant="outline" className="md:hidden" onClick={() => setDeskOpen(true)}>
              Desk
            </Button>
          </div>
        </section>

        <aside className="hidden min-h-0 overflow-y-auto border-l border-border px-6 py-6 md:block">
          {record}
        </aside>
      </div>

      <Dialog open={deskOpen} onOpenChange={setDeskOpen}>
        <DialogContent className="max-h-[min(40rem,calc(100dvh-2rem))] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Desk</DialogTitle>
            <DialogDescription>Notes, reminders, and earlier lines.</DialogDescription>
          </DialogHeader>
          {record}
        </DialogContent>
      </Dialog>

      <SettingsDialog
        open={settingsOpen}
        profile={memory.profile}
        onOpenChange={setSettingsOpen}
        onSave={(profile) => updateMemory((current) => ({ ...current, profile }))}
        onEraseConversation={() => {
          updateMemory((current) => ({ ...current, turns: [] }))
          toast("Erased conversation.")
        }}
        onEraseDesk={() => {
          updateMemory((current) => ({ ...current, facts: [], notes: [], reminders: [], turns: [] }))
          toast("Erased the desk.")
        }}
      />
    </div>
  )
}

function mindContext(memory: Memory, now: Date) {
  const open = memory.reminders
    .filter((reminder) => reminder.status === "open")
    .sort((a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime())
    .slice(0, 6)
  return {
    address: spokenAddress(memory.profile),
    clock: formatLong(now),
    facts: memory.facts.slice(0, 12).map((fact) => fact.text),
    notes: memory.notes.slice(0, 6).map((note) => note.text),
    reminders: open.map((reminder) => `${reminder.text}, ${formatWhen(new Date(reminder.dueAt), now)}`),
  }
}

function historyFrom(memory: Memory, text: string): ModelTurn[] {
  const prior = memory.turns.slice(-8).map((turn) => ({
    role: turn.role === "you" ? ("user" as const) : ("assistant" as const),
    content: turn.text,
  }))
  return [...prior, { role: "user", content: text }]
}

function splitExchange(turns: Turn[]) {
  const last = turns[turns.length - 1]
  if (!last || last.role !== "jarvis") {
    return { currentYou: null, currentJarvis: null, earlier: turns }
  }
  const previous = turns[turns.length - 2]
  if (previous?.role === "you") {
    return {
      currentYou: previous.text,
      currentJarvis: last.text,
      earlier: turns.slice(0, -2),
    }
  }
  return { currentYou: null, currentJarvis: last.text, earlier: turns.slice(0, -1) }
}

function emptyLine(memory: Memory, canHear: boolean) {
  const who = spokenAddress(memory.profile)
  if (who) return `The lab is quiet, ${who}. Ask for the time, or tell me what to remember.`
  if (!canHear) return "Type your name below."
  return "Tap the core and tell me your name."
}

function statusLine(phase: ReactorPhase, canHear: boolean) {
  if (phase === "listening") return "Listening"
  if (phase === "thinking") return "Thinking"
  if (phase === "speaking") return "Speaking"
  if (!canHear) return "This browser can't hear you."
  return "Tap to speak"
}

function isTypingTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false
  const tag = target.tagName
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable
}
