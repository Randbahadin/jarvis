"use client"

import { useState } from "react"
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
            Spoken replies, your name, and an optional model key. Notes and reminders stay in this
            browser.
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
          Optional. An OpenAI key lets Jarvis answer beyond notes, reminders, the time, and a
          briefing. The key stays in this browser, and a short recent transcript is sent only when
          he needs it.
        </p>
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
        Erase the desk removes notes, reminders, and the conversation. Your name and key stay.
      </p>
    </form>
  )
}
