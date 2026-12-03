import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { ClientOnly } from '@/app/ClientOnly'
import { parseRoomCode } from '@/lib/playam-room-code'
import AudienceRoom from '@/views/AudienceRoom'

export const metadata: Metadata = { title: 'Real or AI TV', robots: { index: false, follow: false } }

/** Exactly /playam/tv/<CODE> with no query: Playam (Catalogue.swift) and the platform accept nothing else. */
export default async function Page({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<Record<string, string | string[]>> }) {
  const [{ code: raw }, query] = await Promise.all([params, searchParams])
  const code = parseRoomCode(raw)
  if (!code || Object.keys(query).length) notFound()
  if (code !== raw) redirect(`/playam/tv/${code}`)
  return (
    <ClientOnly>
      <AudienceRoom code={code} />
    </ClientOnly>
  )
}
