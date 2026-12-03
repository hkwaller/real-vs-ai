'use client'
import { useEffect, useState } from 'react'
import { playamHost } from '@/lib/playam-host'

type SessionView = { signedIn: boolean; user: { id: string; fullName: string | null; firstName?: string; nickname?: string } | null }
export type PlayamAccount = { loaded: boolean; signedIn: boolean; name: string }

const RENEW_MS = 120_000

function nameOf(v: SessionView | null): string {
  const u = v?.signedIn ? v.user : null
  return (u?.nickname || u?.firstName || u?.fullName || '').trim()
}

/**
 * Inside Playam (host protocol v2): asks the app for a one-time `identity` handoff and swaps it
 * for a short signed cookie (/api/playam/session), which /api/party-auth turns into the ticket's
 * `account`. `{}` from the app is a guest. Renewed every two minutes and when the app comes
 * back, so signing in or out in Playam follows through. Tokens never go in a URL.
 */
export function usePlayamAccount(): PlayamAccount {
  const [value, setValue] = useState<PlayamAccount>({ loaded: false, signedIn: false, name: '' })
  useEffect(() => {
    let cancelled = false
    let pending = false
    const apply = (v: SessionView | null) => {
      if (!cancelled) setValue({ loaded: true, signedIn: !!v?.signedIn, name: nameOf(v) })
    }
    const read = async (): Promise<SessionView | null> => {
      const res = await fetch('/api/playam/session', { cache: 'no-store' })
      return res.ok ? ((await res.json()) as SessionView) : null
    }
    const renew = async () => {
      if (cancelled || pending || document.visibilityState !== 'visible') return
      pending = true
      try {
        const host = playamHost()
        if (host?.version !== 2) {
          apply(null)
          return
        }
        const handoff = await host.request<{ token?: string; clerkToken?: string }>('identity')
        const res = await fetch('/api/playam/session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: handoff?.token ?? null, clerkToken: handoff?.clerkToken ?? null }),
        })
        apply(res.ok ? ((await res.json()) as SessionView) : await read())
      } catch {
        apply(await read().catch(() => null))
      } finally {
        pending = false
      }
    }
    void renew()
    const timer = setInterval(() => void renew(), RENEW_MS)
    const resume = () => void renew()
    document.addEventListener('visibilitychange', resume)
    return () => {
      cancelled = true
      clearInterval(timer)
      document.removeEventListener('visibilitychange', resume)
    }
  }, [])
  return value
}
