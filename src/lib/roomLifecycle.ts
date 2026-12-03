/**
 * Room code claim and release (playam docs/ROOM_CODES.md). Bundled into the room Worker, so no
 * Node APIs. Kept apart from party/server.ts so it can be tested without the Durable Object runtime.
 */
import { ROOM_CODE, ROOM_FINISHED_MS, ROOM_IDLE_MS } from './playam-room-code'

export type RoomClaim = { at: number }

/** The slice of Durable Object storage a claim needs. */
export type ClaimStorage = {
  get<T>(key: string): Promise<T | undefined>
  put<T>(key: string, value: T): Promise<void>
  setAlarm(scheduledTime: number): Promise<void>
}

/**
 * Claims `code` for a new room: 201 when it was free, 409 while a claim is live, 404 for a
 * name that isn't a room code. Get, put and alarm run back to back with no other I/O in
 * between, so the Durable Object's input gate makes the check-and-claim atomic.
 */
export async function claimRoom(storage: ClaimStorage, code: string, now: number): Promise<Response> {
  if (!ROOM_CODE.test(code)) return new Response('Not found', { status: 404 })
  if (await storage.get<RoomClaim>('claim')) return new Response('Code already taken', { status: 409 })
  await storage.put<RoomClaim>('claim', { at: now })
  await storage.setAlarm(now + ROOM_IDLE_MS)
  return Response.json({ code }, { status: 201 })
}

/** A WebSocket upgrade for a room nobody claimed: 404, so a mistyped code never opens an empty room. */
export async function refuseUnclaimed(storage: Pick<ClaimStorage, 'get'>, request: Request): Promise<Response | null> {
  if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return null
  return (await storage.get<RoomClaim>('claim')) ? null : new Response('Room not found', { status: 404 })
}

/**
 * When the room's single alarm should fire after a state change: ROOM_FINISHED_MS after the
 * game finished, otherwise the idle deadline. Back in the lobby or playing again moves it back
 * to the idle deadline, which cancels the pending release.
 */
export function releaseAt(game: { status: string; endedAt: number }, now: number): number {
  const idle = now + ROOM_IDLE_MS
  if (game.status !== 'finished') return idle
  return Math.min(idle, (game.endedAt || now) + ROOM_FINISHED_MS)
}
