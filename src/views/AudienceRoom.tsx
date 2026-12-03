'use client'
import { Loader2 } from 'lucide-react'
import { DisplayRoomProvider, usePartyRoom } from '@/hooks/usePartyRoom'
import { DEFAULT_SETTINGS } from '@/lib/partyRoom'
import { GameHostContent } from '@/views/GameHost'
import { LobbyContent } from '@/views/Lobby'

function AudienceScreen({ code }: { code: string }) {
  const { state, status } = usePartyRoom()
  if (status === 'missing') {
    return (
      <main className="h-dvh bg-side-a text-ink flex flex-col justify-center gap-6 px-14">
        <span className="type-label text-[clamp(14px,1.3vw,20px)]">Party code {code}</span>
        <h1 className="type-display text-[clamp(44px,6vw,96px)] leading-[0.9]">This party has ended.</h1>
      </main>
    )
  }
  if (!state) {
    return (
      <main className="h-dvh grid grid-cols-2">
        <div className="bg-side-a text-ink flex items-center justify-end px-14">
          <span className="type-display text-[clamp(40px,5vw,76px)] leading-none">Real</span>
        </div>
        <div className="bg-side-b text-paper flex items-center gap-6 px-14">
          <span className="type-display text-[clamp(40px,5vw,76px)] leading-none">or AI?</span>
          <Loader2 className="size-12 animate-spin" strokeWidth={3} aria-label="Loading" />
        </div>
      </main>
    )
  }
  if (state.status === 'waiting') return <LobbyContent code={code} settings={state.settings ?? DEFAULT_SETTINGS} readOnly />
  return <GameHostContent code={code} readOnly />
}

/** The Playam TV (and a paired computer): the big screen, read-only, from a display socket. */
export default function AudienceRoom({ code }: { code: string }) {
  return (
    <DisplayRoomProvider code={code}>
      <AudienceScreen code={code} />
    </DisplayRoomProvider>
  )
}
