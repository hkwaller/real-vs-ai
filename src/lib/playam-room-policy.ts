// Canonical source: playam/Integration/playam-room-policy.ts. Run playam/scripts/sync-adapter.py.
// Server only. The Playam platform calls POST /api/playam/room-policy right before it shows the host
// an interstitial, to learn whether this exact room generation finished and which Playam account hosted it.
import { timingSafeEqual } from 'node:crypto'

/** What the game's server knows about one room generation. Never trust anything the client sent. */
export type RoomPolicy = { completed: boolean; hostUserId: string | null }
/** Return null (or throw) when the room or generation is unknown or expired. */
export type RoomPolicyLookup = (room: string, gameSession: string) => Promise<RoomPolicy | null>

const headers = { 'Cache-Control': 'no-store' }

function authorised(supplied: string | null): boolean {
  const key = process.env.PLAYAM_GAME_SECRET
  if (!key || key.length < 32 || !supplied) return false
  const a = Buffer.from(key), b = Buffer.from(supplied)
  return a.length === b.length && timingSafeEqual(a, b)
}

/**
 * `export const POST = roomPolicyRoute('<game-id>', lookup)` in app/api/playam/room-policy/route.ts.
 * `room` must match `roomPattern`; `gameSession` is the server's stable room-generation ID (max 200 chars).
 */
export function roomPolicyRoute(gameId: string, lookup: RoomPolicyLookup, roomPattern: RegExp = /^[A-Za-z0-9_-]{1,64}$/) {
  return async function POST(request: Request): Promise<Response> {
    if (!authorised(request.headers.get('x-playam-service'))) return Response.json({ error: 'forbidden' }, { status: 403, headers })
    try {
      const { room, gameSession } = await request.json()
      if (typeof room !== 'string' || !roomPattern.test(room)) throw new Error('room')
      if (typeof gameSession !== 'string' || !gameSession || gameSession.length > 200) throw new Error('session')
      const policy = await lookup(room, gameSession)
      if (!policy) throw new Error('missing')
      return Response.json({ protocol: 2, gameId, gameSession, completed: policy.completed === true,
        userId: typeof policy.hostUserId === 'string' && policy.hostUserId ? policy.hostUserId : null }, { headers })
    } catch { return Response.json({ error: 'missing' }, { status: 404, headers }) }
  }
}

// ── Game history ────────────────────────────────────────────────────────────────────────────────
// The Playam platform calls POST /api/playam/game-summary after the host's app reports
// session-completed, and stores a small, game-agnostic summary in the players' Playam history.

/** One participant. `userId` is the verified Playam account from your server (never a client claim), else null. */
export type GameResultPlayer = {
  name: string                // ≤40
  userId: string | null
  rank: number                // 1 = winner; ties allowed. You decide the order (lowest-score-wins modes too)
  score: number | null
  display: string | null      // ≤24, how the score reads in your game: "7/10", "Line in 23"
  team?: string               // ≤40
  guestKey?: string | null    // the evening guest id from playam-guest.ts (cleanGuestKey), guests only; never shown
}
/** What the game's server knows about one finished room generation. */
export type GameSummary = {
  completed: boolean
  hostUserId: string | null
  mode: { id: string; label: string }     // id ≤40, label ≤60 in the game's language
  language: 'en' | 'no'
  startedAt: number                       // ms
  endedAt: number                         // ms
  highlight?: string                      // ≤120, optional one-liner: "Category: 90s hits"
  players: GameResultPlayer[]             // 1..32
}
/** Return null (or throw) when the room or generation is unknown or expired. */
export type GameSummaryLookup = (room: string, gameSession: string) => Promise<GameSummary | null>

/**
 * `export const POST = gameSummaryRoute('<game-id>', lookup)` in app/api/playam/game-summary/route.ts.
 * Same key, room pattern and body as roomPolicyRoute. The platform validates the shape strictly.
 */
export function gameSummaryRoute(gameId: string, lookup: GameSummaryLookup, roomPattern: RegExp = /^[A-Za-z0-9_-]{1,64}$/) {
  return async function POST(request: Request): Promise<Response> {
    if (!authorised(request.headers.get('x-playam-service'))) return Response.json({ error: 'forbidden' }, { status: 403, headers })
    try {
      const { room, gameSession } = await request.json()
      if (typeof room !== 'string' || !roomPattern.test(room)) throw new Error('room')
      if (typeof gameSession !== 'string' || !gameSession || gameSession.length > 200) throw new Error('session')
      const summary = await lookup(room, gameSession)
      if (!summary) throw new Error('missing')
      return Response.json({ ...summary, protocol: 2, gameId, gameSession, completed: summary.completed === true }, { headers })
    } catch { return Response.json({ error: 'missing' }, { status: 404, headers }) }
  }
}
