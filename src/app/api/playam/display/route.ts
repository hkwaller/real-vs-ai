import { signRoomTicket } from '@/lib/roomTicket'
import { parseRoomCode } from '@/lib/playam-room-code'

/** A read-only TV ticket. Plain same-origin request, so the route works in Playam and in a browser frame. */
export async function POST(req: Request) {
  const origin = req.headers.get('origin')
  if (origin && origin !== new URL(req.url).origin) return new Response('Forbidden', { status: 403 })
  const body = await req.json().catch(() => null)
  const room = typeof body?.room === 'string' ? parseRoomCode(body.room) : null
  if (!room) return new Response('Bad room', { status: 400 })
  const secret = process.env.PARTY_SECRET
  if (!secret) return new Response('Display service unavailable', { status: 503 })
  const ticket = await signRoomTicket({ room, id: `display_${crypto.randomUUID()}`, role: 'display' }, secret)
  return Response.json({ ticket }, { headers: { 'Cache-Control': 'no-store' } })
}
