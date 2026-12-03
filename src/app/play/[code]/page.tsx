import { Suspense } from 'react'
import { notFound, redirect } from 'next/navigation'
import { ClientOnly } from '@/app/ClientOnly'
import { parseRoomCode } from '@/lib/playam-room-code'
import PlayerGame from '@/views/PlayerGame'

export const metadata = { robots: { index: false, follow: false } }

export default async function Page({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<Record<string, string | string[]>> }) {
  const [{ code: raw }, query] = await Promise.all([params, searchParams])
  // Room codes are uppercase everywhere (Durable Object names are case-sensitive): fold typed links.
  const code = parseRoomCode(raw)
  if (!code) notFound()
  if (code !== raw) {
    const qs = new URLSearchParams(Object.entries(query).flatMap(([k, v]) => [v].flat().map((x) => [k, x] as [string, string]))).toString()
    redirect(`/play/${code}${qs ? `?${qs}` : ''}`)
  }
  return <ClientOnly><Suspense><PlayerGame /></Suspense></ClientOnly>
}
