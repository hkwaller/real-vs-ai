import { HostRoute } from '@/components/HostGate'
import type { Metadata } from 'next'
import { ClientOnly } from '@/app/ClientOnly'
import PlayamEntry from '@/views/PlayamEntry'

export const metadata: Metadata = { title: 'Play Real vs AI', robots: { index: false, follow: false } }

/** Playam's host entry (`?mode=multiplayer`, the only mode). Unindexed; straight into hosting. */
export default function Page() {
  return (
    <ClientOnly>
      <HostRoute><PlayamEntry /></HostRoute>
    </ClientOnly>
  )
}
