/**
 * HMAC-SHA256 room tickets, signed by the site (/api/party-auth, /api/playam/display) and checked
 * by the room Worker before a socket joins. Web Crypto only, so both runtimes import it as is.
 */

/** A device's secret guest key: 32 random bytes, base64url. */
export const GUEST_KEY = /^[A-Za-z0-9_-]{43}$/

/**
 * `id` is the room identity. `role: 'display'` is a read-only TV. `account` is the Playam
 * account from the verified handoff, so the room can tell the platform who hosted; displays
 * never carry one.
 */
export type RoomTicket = { room: string; id: string; role?: 'display'; account?: string }
export type TicketHolder = { id: string; role?: 'display'; account?: string }

const enc = new TextEncoder()
const toB64u = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const fromB64u = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))

const hmacKey = (secret: string) =>
  crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify'])

/**
 * Room ids are public (every snapshot lists them), so a guest's id is a hash of a key only
 * its device holds, and the device proves the id by sending the key.
 */
export async function guestIdFromKey(key: string): Promise<string> {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(`rvai-guest:${key}`)))
  return `g_${[...h.slice(0, 12)].map((b) => b.toString(16).padStart(2, '0')).join('')}`
}

export async function signRoomTicket(ticket: RoomTicket, secret: string, ttlSeconds = 60 * 60, now = Date.now()): Promise<string> {
  const clean: RoomTicket = { room: ticket.room, id: ticket.id, ...(ticket.role === 'display' ? { role: 'display' as const } : ticket.account ? { account: ticket.account } : {}) }
  const body = toB64u(enc.encode(JSON.stringify({ ...clean, exp: Math.floor(now / 1000) + ttlSeconds })))
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', await hmacKey(secret), enc.encode(body)))
  return `${body}.${toB64u(sig)}`
}

/** The ticket's holder, or null when it is forged, expired or for another room. */
export async function verifyRoomTicket(token: string, room: string, secret: string, now = Date.now()): Promise<TicketHolder | null> {
  if (typeof token !== 'string' || token.length > 4096 || token.split('.').length !== 2) return null
  const [body, sig] = token.split('.')
  if (!body || !sig) return null
  try {
    if (!(await crypto.subtle.verify('HMAC', await hmacKey(secret), fromB64u(sig), enc.encode(body)))) return null
    const t = JSON.parse(new TextDecoder().decode(fromB64u(body))) as RoomTicket & { exp: number }
    if (t.room !== room || typeof t.id !== 'string' || !t.id || typeof t.exp !== 'number' || !(t.exp * 1000 > now)) return null
    if (t.role !== undefined && t.role !== 'display') return null
    if (t.role === 'display') return { id: t.id, role: 'display' }
    const account = typeof t.account === 'string' && t.account && t.account.length <= 150 ? { account: t.account } : {}
    return { id: t.id, ...account }
  } catch {
    return null
  }
}
