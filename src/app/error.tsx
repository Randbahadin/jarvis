"use client"

import { Button } from "@/components/ui/button"

export default function Error({
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <main className="flex min-h-dvh flex-col items-start justify-center gap-4 px-6">
      <h1 className="text-xl font-medium">The lab hit a problem.</h1>
      <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
        Your notes are still in this browser. Reload the lab and try again.
      </p>
      <Button type="button" onClick={() => reset()}>
        Reload the lab
      </Button>
    </main>
  )
}
