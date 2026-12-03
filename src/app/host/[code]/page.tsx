import { HostRoute } from '@/components/HostGate'
import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { ClientOnly } from '@/app/ClientOnly'
import { parseRoomCode } from '@/lib/playam-room-code'
import HostController from '@/views/HostController'

export const metadata: Metadata = { title: 'Host Real or AI', robots: { index: false, follow: false } }

/** The host's phone for one room (Playam app, under HostModel's generic `/host/…` paths). */
export default async function Page({ params }: { params: Promise<{ code: string }> }) {
  const { code: raw } = await params
  const code = parseRoomCode(raw)
  if (!code) notFound()
  if (code !== raw) redirect(`/host/${code}`)
  return (
    <ClientOnly>
      <HostRoute><HostController code={code} /></HostRoute>
    </ClientOnly>
  )
}
