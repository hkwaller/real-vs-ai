/**
 * What a socket is allowed to see of a room. Bundled into the room Worker and used by the
 * site's image route, so Web Crypto only and relative imports only.
 *
 * The full GameState carries every round's Supabase URLs, whose paths say `/real/` and `/ai/`,
 * and round ids whose parity decides which side is real. None of that leaves the Worker:
 * - each round's id becomes an HMAC, so it still changes on a swap but tells nothing;
 * - only the current round has pictures, as sealed `/api/pair-image/<token>` URLs placed on
 *   their A and B sides (no future rounds, nothing about which side is real);
 * - which side was real arrives with the reveal (`result.correctChoice`), as before;
 * - in "votes after the round" mode, other people's choices stay hidden until the reveal.
 */
import { correctChoiceOf, type GameState, type Side, type Vote } from './partyRoom'

export type PublicRound = { id: string; a: string; b: string }
export type PublicVote = { choice: Side | null; remaining: number }
export type RoomView = Omit<GameState, 'rounds' | 'votes' | 'tally'> & { rounds: PublicRound[]; votes: Record<string, PublicVote> }

/** Player/host sockets. `serverNow` lets a screen draw the countdown from the server clock. */
export type RoomMessage = { type: 'state'; state: RoomView; online: string[]; me: string; serverNow: number }
/** TV sockets (signed display tickets): read-only, never a seat. */
export const DISPLAY_PROTOCOL = 'rvai-display-v1'
export type DisplayMessage = { type: 'display'; protocol: typeof DISPLAY_PROTOCOL; readOnly: true; state: RoomView; online: string[]; serverNow: number }

export const PAIR_IMAGE_PATH = '/api/pair-image/'

const enc = new TextEncoder()
const toB64u = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const fromB64u = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))

const hmacKeys = new Map<string, Promise<CryptoKey>>()
const aesKeys = new Map<string, Promise<CryptoKey>>()

function hmacKey(secret: string) {
  let key = hmacKeys.get(secret)
  if (!key) {
    key = crypto.subtle.importKey('raw', enc.encode(`rvai-view:${secret}`), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
    hmacKeys.set(secret, key)
  }
  return key
}

function aesKey(secret: string) {
  let key = aesKeys.get(secret)
  if (!key) {
    key = crypto.subtle
      .digest('SHA-256', enc.encode(`rvai-pair-image:${secret}`))
      .then((raw) => crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']))
    aesKeys.set(secret, key)
  }
  return key
}

async function mac(secret: string, value: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.sign('HMAC', await hmacKey(secret), enc.encode(value)))
}

const hex = (bytes: Uint8Array) => [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('')

/** A round id nobody can read the answer from. Stable per round, new after a swap. */
export async function opaqueRoundId(secret: string, roundId: string): Promise<string> {
  return hex((await mac(secret, `round:${roundId}`)).slice(0, 12))
}

/** Ends the URL inside a padded plaintext. */
const PAD = '\u0000'

/**
 * Seals one picture URL. The IV comes from the round and side, so the same picture keeps the
 * same URL across pushes (no reloads) while two pictures never share a token. `padTo` pads the
 * plaintext: both sides of a pair get the same length, or the longer `/real/` path would
 * show in the token's length.
 */
export async function sealImage(secret: string, roundId: string, side: Side, url: string, padTo = 0): Promise<string> {
  const iv = (await mac(secret, `iv:${roundId}:${side}`)).slice(0, 12)
  const plain = url + PAD + PAD.repeat(Math.max(0, padTo - url.length - 1))
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aesKey(secret), enc.encode(plain)))
  const token = new Uint8Array(iv.length + sealed.length)
  token.set(iv)
  token.set(sealed, iv.length)
  return PAIR_IMAGE_PATH + toB64u(token)
}

/** The picture URL inside a token, or null when it was forged or sealed with another secret. */
export async function openImage(secret: string, token: string): Promise<string | null> {
  if (!/^[A-Za-z0-9_-]{30,4000}$/.test(token)) return null
  try {
    const bytes = fromB64u(token)
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(0, 12) }, await aesKey(secret), bytes.slice(12))
    const text = new TextDecoder().decode(plain)
    const end = text.indexOf(PAD)
    return end === -1 ? text : text.slice(0, end)
  } catch {
    return null
  }
}

/** The parts of a view that are the same for every socket. Compute once per broadcast. */
export async function sharedView(g: GameState, secret: string): Promise<Omit<RoomView, 'votes'>> {
  const current = g.rounds[g.roundIndex]
  let pair: { a: string; b: string } = { a: '', b: '' }
  if (current && g.status === 'playing') {
    const realIsA = correctChoiceOf(current) === 'A'
    // One length for both sides (rounded up, so lengths don't vary much between pairs either).
    const padTo = Math.ceil((Math.max(current.realImageUrl.length, current.aiImageUrl.length) + 1) / 64) * 64
    const [a, b] = await Promise.all([
      sealImage(secret, current.id, 'A', realIsA ? current.realImageUrl : current.aiImageUrl, padTo),
      sealImage(secret, current.id, 'B', realIsA ? current.aiImageUrl : current.realImageUrl, padTo),
    ])
    pair = { a, b }
  }
  const rounds = await Promise.all(
    g.rounds.map(async (r, i) => ({ id: await opaqueRoundId(secret, r.id), ...(i === g.roundIndex ? pair : { a: '', b: '' }) })),
  )
  // `tally` holds raw pair ids and URLs, which give the answer away: server only.
  const { votes: _votes, rounds: _rounds, tally: _tally, ...rest } = g
  return { ...rest, rounds }
}

/** Votes as `viewer` may see them. `viewer` null is a TV. */
export function visibleVotes(g: GameState, viewer: string | null): Record<string, PublicVote> {
  const hidden = g.settings.revealMode === 'after_round' && !g.revealed
  const out: Record<string, PublicVote> = {}
  for (const [id, v] of Object.entries(g.votes) as [string, Vote][]) {
    out[id] = hidden && id !== viewer ? { choice: null, remaining: 0 } : { choice: v.choice, remaining: v.remaining }
  }
  return out
}

export function viewFor(shared: Omit<RoomView, 'votes'>, g: GameState, viewer: string | null): RoomView {
  const votes = visibleVotes(g, viewer)
  if (shared.result?.promptDraftId && (!viewer || !votes[viewer]?.choice)) {
    const { promptDraftId: _promptDraftId, ...result } = shared.result
    return { ...shared, result, votes }
  }
  return { ...shared, votes }
}
