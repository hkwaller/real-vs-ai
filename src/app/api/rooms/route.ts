import { claimRoomCode, ROOM_CODE } from '@/lib/playam-room-code'
import { claimRoom } from '@/lib/partyState'

const NO_STORE = { 'Cache-Control': 'no-store' }
const unavailable = () => Response.json({ error: 'The room server is busy. Please try again.' }, { status: 503, headers: NO_STORE })

/**
 * POST /api/rooms { code? } -> { code, path }. The server mints the room code and the room
 * Worker claims it atomically; a taken code is retried with a fresh one (docs/ROOM_CODES.md in
 * playam). `code` is a code the host was already shown; when it's taken they get another.
 */
export async function POST(req: Request) {
  const origin = req.headers.get('origin')
  if (origin && origin !== new URL(req.url).origin) return new Response('Forbidden', { status: 403 })
  const body = await req.json().catch(() => ({}))
  const preferred = typeof body?.code === 'string' && ROOM_CODE.test(body.code) ? body.code : null
  try {
    const code = await claimRoomCode(claimRoom, { preferred })
    if (!code) return unavailable()
    return Response.json({ code, path: `/join?code=${code}` }, { status: 201, headers: NO_STORE })
  } catch (err) {
    console.error('room claim failed', err)
    return unavailable()
  }
}
