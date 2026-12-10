'use client'
// Web hosting gate (lib/playam-web-gate.ts): where hosting is app-only (iPhone/iPad by default),
// host routes show "Host in the Playam app" instead. Guests always join in the browser.
import { useSyncExternalStore, type ReactNode, useEffect } from 'react'
import { ArrowRight, Wordmark } from '@/components/Brand'
import { PLAYAM_APP_STORE_URL, webHostGate, type WebHostGate, webPlatform } from '@/lib/playam-web-gate'
import { reportHostGated } from '@/lib/playam-analytics'

const noSubscribe = () => () => {}

/** `pending` on the server and during hydration: show nothing gate-specific yet. */
export function useWebHostGate(): WebHostGate {
  const gate = useSyncExternalStore<WebHostGate>(noSubscribe, webHostGate, () => 'pending')
  useEffect(() => {
    if (gate === 'gated') reportHostGated(webPlatform())
  }, [gate])
  return gate
}

export function HostInApp() {
  return (
    <main className="min-h-dvh flex flex-col">
      <section className="flex-1 bg-side-a text-ink px-6 pt-8 pb-10 flex flex-col justify-between gap-10">
        <Wordmark className="text-xl" />
        <div className="flex flex-col gap-5">
          <h1 className="type-display text-[clamp(48px,14vw,96px)] leading-[0.88]">Host in the Playam app.</h1>
          <p className="font-semibold text-xl leading-snug max-w-[34ch]">
            On iPhone and iPad, parties are hosted in the free Playam app. Your friends still join right here in the browser.
          </p>
        </div>
      </section>
      <section className="bg-side-b text-paper on-dark px-6 py-8 flex flex-col gap-4 pad-bottom-safe">
        <a href={PLAYAM_APP_STORE_URL} className="h-[72px] px-6 bg-paper text-ink type-display text-2xl inline-flex items-center justify-between">
          Get Playam <ArrowRight />
        </a>
        <a href="/join" className="h-[72px] px-6 border-4 border-paper type-display text-2xl inline-flex items-center justify-between">
          I have a code <ArrowRight />
        </a>
      </section>
    </main>
  )
}

/** Wraps a host-only route: the route itself where hosting is open, the app pointer where it is gated. */
export function HostRoute({ children }: { children: ReactNode }) {
  const gate = useWebHostGate()
  if (gate === 'pending') return null
  return gate === 'gated' ? <HostInApp /> : <>{children}</>
}
