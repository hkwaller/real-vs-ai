// Server only. Reads a room's state from the PartyServer Worker with PARTY_SECRET.
import { bindingFetch } from './workerBinding'
import type { RoomClaimResult } from './playam-room-code'

/** The room's Worker URL, from NEXT_PUBLIC_PARTY_HOST. */
function roomURL(room: string): URL | null {
  const host = process.env.NEXT_PUBLIC_PARTY_HOST
  if (!host) return null
  const local = /^(?:localhost|127\.0\.0\.1)(?::\d+)?$/.test(host)
  return new URL(`/parties/room/${encodeURIComponent(room)}`, `${local ? 'http' : 'https'}://${host}`)
}

/** The room's server-side state, or null when unconfigured, unknown or unreachable. */
export async function readRoomState<T>(room: string): Promise<T | null> {
  const url = roomURL(room), secret = process.env.PARTY_SECRET
  if (!url || !secret) return null
  try {
    const res = await bindingFetch('PARTY')(url, { headers: { 'x-party-secret': secret }, cache: 'no-store', redirect: 'manual', signal: AbortSignal.timeout(4000) })
    // `manual`, not `error`: a service binding rejects `error`. A redirect is a failure either way.
    if (!res.ok) {
      console.error('room state read failed', res.status, (await res.text()).slice(0, 200))
      return null
    }
    return (await res.json()) as T
  } catch (err) {
    console.error('room state read failed', err)
    throw err
  }
}

/** Asks the room Worker to claim `code` (atomic in its Durable Object). Throws on anything but 201/409. */
export async function claimRoom(code: string): Promise<RoomClaimResult> {
  const url = roomURL(code), secret = process.env.PARTY_SECRET
  if (!url || !secret) throw new Error('Room service is not configured')
  const res = await bindingFetch('PARTY')(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${secret}` },
    cache: 'no-store',
    redirect: 'manual',
    signal: AbortSignal.timeout(4000),
  })
  if (res.status === 201) return 'claimed'
  if (res.status === 409) return 'taken'
  throw new Error(`Room claim failed (${res.status})`)
}

/** Whether a room holds a live claim. Throws when the Worker can't say (unconfigured or unreachable). */
export async function roomClaimed(code: string): Promise<boolean> {
  const url = roomURL(code), secret = process.env.PARTY_SECRET
  if (!url || !secret) throw new Error('Room service is not configured')
  const res = await bindingFetch('PARTY')(url, { headers: { 'x-party-secret': secret }, cache: 'no-store', redirect: 'manual', signal: AbortSignal.timeout(4000) })
  if (res.status === 404) return false
  if (!res.ok) throw new Error(`Room check failed (${res.status})`)
  return true
}
