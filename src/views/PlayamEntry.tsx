'use client'
import { useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ArrowRight } from '@/components/Brand'
import { trackGame } from '@/lib/playam-analytics'

/**
 * Playam's host entry: straight into a new room, no marketing, account or purchase screens.
 * The server mints and claims the code; the phone then hosts it at /host/<CODE>.
 */
// One claim per page load, even when React runs the effect twice (development).
let claiming: Promise<string | undefined> | null = null
const claimRoom = () =>
  (claiming ??= fetch('/api/rooms', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })
    .then(async (res) => (res.ok ? ((await res.json()) as { code?: string }).code : undefined))
    .catch(() => undefined)
    .then((code) => {
      if (!code) claiming = null
      return code
    }))

export default function PlayamEntry() {
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let cancelled = false
    claimRoom().then((code) => {
        if (cancelled) return
        if (!code) {
          // No `ready` is sent, so Playam's loader keeps its own retry too.
          setFailed(true)
          return
        }
        trackGame('game_created', { mode: 'multiplayer' }, code)
        window.location.replace(`/host/${code}`)
      })
    return () => {
      cancelled = true
    }
  }, [attempt])

  if (failed) {
    return (
      <main className="min-h-dvh bg-side-a text-ink flex flex-col justify-center gap-6 px-6">
        <h1 className="type-display text-[48px] leading-[0.9]">The room server is busy.</h1>
        <Button variant="ink" size="lg" onClick={() => {
          setFailed(false)
          setAttempt((n) => n + 1)
        }}>
          Try again <ArrowRight />
        </Button>
      </main>
    )
  }
  return (
    <main className="h-dvh grid grid-rows-2">
      <div className="bg-side-a text-ink flex items-end px-6 pb-4">
        <span className="type-display text-[52px] leading-none">Real</span>
      </div>
      <div className="bg-side-b text-paper flex items-start gap-4 px-6 pt-4">
        <span className="type-display text-[52px] leading-none">or AI?</span>
        <Loader2 className="size-10 animate-spin" aria-label="Opening a room" />
      </div>
    </main>
  )
}
