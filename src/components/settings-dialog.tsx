"use client"

import { useEffect, useState } from "react"
import { acceptName } from "@/lib/brain"
import type { Honorific, Profile } from "@/lib/memory"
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
import { Switch } from "@/components/ui/switch"

const HONORIFICS: Array<{ id: Honorific; label: string }> = [
  { id: "none", label: "By name" },
  { id: "sir", label: "Sir" },
  { id: "maam", label: "Ma'am" },
]

export function SettingsDialog({
  open,
  profile,
  onOpenChange,
  onSave,
  onEraseConversation,
  onEraseDesk,
}: {
  open: boolean
  profile: Profile
  onOpenChange: (open: boolean) => void
  onSave: (profile: Profile) => void
  onEraseConversation: () => void
  onEraseDesk: () => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Settings</DialogTitle>
          <DialogDescription>
            Your name, how he speaks, and where his mind comes from. Notes and what he knows stay
            in this browser.
          </DialogDescription>
        </DialogHeader>
        {open ? (
          <SettingsForm
            profile={profile}
            onSave={(next) => {
              onSave(next)
              onOpenChange(false)
            }}
            onEraseConversation={onEraseConversation}
            onEraseDesk={onEraseDesk}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}

function SettingsForm({
  profile,
  onSave,
  onEraseConversation,
  onEraseDesk,
}: {
  profile: Profile
  onSave: (profile: Profile) => void
  onEraseConversation: () => void
  onEraseDesk: () => void
}) {
  const [draft, setDraft] = useState(profile)
  const [nameError, setNameError] = useState("")
  const [machine, setMachine] = useState<{ model: string | null; voice: string | null } | null>(null)

  useEffect(() => {
    let cancel = false
    void fetch("/api/mind")
      .then((response) => response.json())
      .then((data: { model?: string | null; voice?: string | null }) => {
        if (cancel) return
        setMachine({
          model: typeof data.model === "string" ? data.model : null,
          voice: typeof data.voice === "string" ? data.voice : null,
        })
      })
      .catch(() => {
        if (!cancel) setMachine({ model: null, voice: null })
      })
    return () => {
      cancel = true
    }
  }, [])

  function save() {
    const name = draft.name.trim()
    if (name && !acceptName(name)) {
      setNameError("Use a short name, letters only.")
      return
    }
    onSave({ ...draft, name, apiKey: draft.apiKey.trim() })
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        save()
      }}
    >
      <div className="flex flex-col gap-2">
        <Label htmlFor="jarvis-name">Name</Label>
        <Input
          id="jarvis-name"
          autoComplete="name"
          value={draft.name}
          onChange={(event) => setDraft({ ...draft, name: event.target.value })}
        />
        {nameError ? (
          <p className="text-sm text-destructive" role="alert">
            {nameError}
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-2">
        <Label>Address you as</Label>
        <div className="flex flex-wrap gap-2">
          {HONORIFICS.map((option) => (
            <Button
              key={option.id}
              type="button"
              variant={draft.honorific === option.id ? "default" : "outline"}
              aria-pressed={draft.honorific === option.id}
              onClick={() => setDraft({ ...draft, honorific: option.id })}
            >
              {option.label}
            </Button>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between gap-4">
        <Label htmlFor="jarvis-speak">Speak replies</Label>
        <Switch
          id="jarvis-speak"
          checked={draft.speak}
          onCheckedChange={(checked) => setDraft({ ...draft, speak: checked })}
        />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="jarvis-key">Model key</Label>
        <Input
          id="jarvis-key"
          type="password"
          autoComplete="off"
          spellCheck={false}
          placeholder="sk-..."
          value={draft.apiKey}
          onChange={(event) => setDraft({ ...draft, apiKey: event.target.value })}
        />
        <p className="text-sm leading-relaxed text-muted-foreground">
          Optional, and only used when a local model is not running. The key stays in this browser.
        </p>
      </div>

      <div className="flex flex-col gap-2 text-sm leading-relaxed text-muted-foreground">
        <p>{machine ? mindLine(machine.model) : "Checking this machine."}</p>
        <p>{machine ? voiceLine(machine.voice) : ""}</p>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <Button type="submit">Save</Button>
        <Button type="button" variant="outline" onClick={onEraseConversation}>
          Erase conversation
        </Button>
      </div>
      <Button type="button" variant="destructive" onClick={onEraseDesk}>
        Erase the desk
      </Button>
      <p className="text-sm leading-relaxed text-muted-foreground">
        Erase the desk removes what he knows, notes, reminders, and the conversation. Your name and key stay.
      </p>
    </form>
  )
}

function mindLine(model: string | null) {
  if (model) return `Mind: ${model} on this machine, using what he knows, your notes, and your reminders.`
  return "Mind: the lab for now. On a Mac, install Ollama and run ollama pull llama3.2 for offline conversation."
}

function voiceLine(voice: string | null) {
  if (voice) {
    return `Voice: ${voice}. This is the British voice on this Mac, and it speaks offline.`
  }
  return "Voice: this browser. On a Mac he uses the British system voice, offline. The film performance is not part of this."
}
