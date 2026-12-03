import { platformSession } from '@/lib/playamServer'
import { GUEST_KEY, guestIdFromKey, signRoomTicket } from '@/lib/roomTicket'
import { parseRoomCode } from '@/lib/playam-room-code'
import { roomClaimed } from '@/lib/partyState'

const NO_STORE = { 'Cache-Control': 'no-store' }

/**
 * A short-lived ticket for one room. Every device (big screen, Playam host phone or player)
 * proves its id with a secret key it keeps in localStorage; nobody needs an account to play.
 * Inside Playam the verified account rides along, so the room knows who hosted.
 */
export async function POST(req: Request) {
  const secret = process.env.PARTY_SECRET
  if (!secret) return Response.json({ error: 'Room service is not configured' }, { status: 503, headers: NO_STORE })
  const body = await req.json().catch(() => null)
  // Durable Object names are case-sensitive: fold once here, sign only the canonical code.
  const room = typeof body?.room === 'string' ? parseRoomCode(body.room) : null
  const key = body?.key
  if (!room) return Response.json({ error: 'Invalid room' }, { status: 400, headers: NO_STORE })
  if (typeof key !== 'string' || !GUEST_KEY.test(key)) return Response.json({ error: 'Invalid key' }, { status: 400, headers: NO_STORE })
  // No ticket for a code nobody claimed: a mistyped code must not open an empty room.
  try {
    if (!(await roomClaimed(room))) return Response.json({ error: 'Room not found' }, { status: 404, headers: NO_STORE })
  } catch (err) {
    console.error('room check failed', err)
    return Response.json({ error: 'Room service unavailable' }, { status: 503, headers: NO_STORE })
  }
  const platform = await platformSession()
  const ticket = await signRoomTicket({ room, id: await guestIdFromKey(key), ...(platform ? { account: platform.userId } : {}) }, secret)
  return Response.json({ ticket }, { headers: NO_STORE })
}
