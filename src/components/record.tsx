import { dueLabel } from "@/lib/clock"
import type { Memory, Turn } from "@/lib/memory"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"

export function Record({
  facts,
  notes,
  reminders,
  earlier,
  youLabel,
  now,
  onDone,
  onRemoveNote,
  onRemoveFact,
}: {
  facts: Memory["facts"]
  notes: Memory["notes"]
  reminders: Memory["reminders"]
  earlier: Turn[]
  youLabel: string
  now: Date | null
  onDone: (id: string) => void
  onRemoveNote: (id: string) => void
  onRemoveFact: (id: string) => void
}) {
  const open = reminders
    .filter((reminder) => reminder.status === "open")
    .sort((a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime())
  const history = [...earlier].reverse()

  return (
    <div className="flex flex-col gap-6">
      {facts.length > 0 ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-base font-medium">Knows</h2>
          <ul className="flex flex-col">
            {facts.map((fact) => (
              <li key={fact.id} className="flex items-start justify-between gap-3 border-b border-border py-3">
                <p className="text-sm leading-relaxed text-pretty">{fact.text}</p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="shrink-0"
                  aria-label={`Forget ${fact.text}`}
                  onClick={() => onRemoveFact(fact.id)}
                >
                  Forget
                </Button>
              </li>
            ))}
          </ul>
          <Separator />
        </section>
      ) : null}
      <section className="flex flex-col gap-3">
        <h2 className="text-base font-medium">Notes</h2>
        {notes.length === 0 ? (
          <p className="text-sm leading-relaxed text-muted-foreground">
            Nothing written down. Try: note that the spare key is in the drawer.
          </p>
        ) : (
          <ul className="flex flex-col">
            {notes.map((note) => (
              <li key={note.id} className="flex items-start justify-between gap-3 border-b border-border py-3">
                <p className="text-sm leading-relaxed text-pretty">{note.text}</p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="shrink-0"
                  aria-label={`Remove note: ${note.text}`}
                  onClick={() => onRemoveNote(note.id)}
                >
                  Remove
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Separator />

      <section className="flex flex-col gap-3">
        <h2 className="text-base font-medium">Reminders</h2>
        {open.length === 0 ? (
          <p className="text-sm leading-relaxed text-muted-foreground">
            Nothing due. Try: remind me at 3 to call the shop.
          </p>
        ) : (
          <ul className="flex flex-col">
            {open.map((reminder) => {
              const due = new Date(reminder.dueAt)
              const overdue = now ? due.getTime() <= now.getTime() : false
              return (
                <li
                  key={reminder.id}
                  className="flex items-start justify-between gap-3 border-b border-border py-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm leading-relaxed text-pretty">{reminder.text}</p>
                    <p className={overdue ? "text-sm text-filament" : "text-sm text-muted-foreground"}>
                      {now ? dueLabel(due, now) : "Set"}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="shrink-0"
                    aria-label={`Done with ${reminder.text}`}
                    onClick={() => onDone(reminder.id)}
                  >
                    Done
                  </Button>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {history.length > 0 ? (
        <>
          <Separator />
          <section className="flex flex-col gap-3">
            <h2 className="text-base font-medium">Earlier</h2>
            <ul className="flex flex-col gap-3">
              {history.map((turn) => (
                <li key={turn.id} className="text-sm leading-relaxed">
                  <span className="text-muted-foreground">
                    {turn.role === "you" ? youLabel : "Jarvis"}.{" "}
                  </span>
                  {turn.text}
                </li>
              ))}
            </ul>
          </section>
        </>
      ) : null}
    </div>
  )
}
