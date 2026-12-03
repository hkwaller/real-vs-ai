/**
 * Playam room codes: four consonants, the same in every game.
 *
 * Canonical in playam/Integration/playam-room-code.ts. `python3 scripts/sync-adapter.py` copies it
 * into each game's lib/ (src/lib/ for Football Bingo); do not edit the copies. See docs/ROOM_CODES.md.
 *
 * No imports: it runs in the browser, in Next route handlers and in the room Worker.
 *
 * - 20 consonants, no vowels or Y, so a code never spells a word. 20^4 = 160,000 codes per game.
 * - Uppercase everywhere: in URLs, Durable Object names, storage and on screen.
 * - Codes are only unique within one game. Each game claims its own codes in its room Worker.
 * - A code is free again once its room has been idle for ROOM_IDLE_MS, so anything stored per
 *   room must be keyed by code plus a session or creation time, never by the code alone.
 */

export const ROOM_CODE_ALPHABET = 'BCDFGHJKLMNPQRSTVWXZ'
export const ROOM_CODE_LENGTH = 4
export const ROOM_CODE = /^[BCDFGHJKLMNPQRSTVWXZ]{4}$/
/** For route matchers and path regexes that embed the code. */
export const ROOM_CODE_SOURCE = '[BCDFGHJKLMNPQRSTVWXZ]{4}'
/** A claimed room that nobody has touched for this long is released and its code can be reused. */
export const ROOM_IDLE_MS = 24 * 60 * 60 * 1000
/**
 * Once a game has finished, the room is released this long afterwards (unless someone starts
 * another round, which cancels it). Long enough for end screens, "play again" and the Playam
 * room-policy / game-summary reads that follow completion.
 */
export const ROOM_FINISHED_MS = 60 * 60 * 1000

export function isRoomCode(value: unknown): value is string {
  return typeof value === 'string' && ROOM_CODE.test(value)
}

/** A uniformly random code from Web Crypto. Callers must still claim it (claimRoomCode). */
export function makeRoomCode(randomBytes: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n))): string {
  const size = ROOM_CODE_ALPHABET.length
  const limit = 256 - (256 % size) // reject the top bytes so every letter is equally likely
  let code = ''
  while (code.length < ROOM_CODE_LENGTH) {
    for (const byte of randomBytes(ROOM_CODE_LENGTH * 2)) {
      if (byte < limit && code.length < ROOM_CODE_LENGTH) code += ROOM_CODE_ALPHABET[byte % size]
    }
  }
  return code
}

/** What a code field shows while someone types: uppercase letters only, at most four. */
export function cleanRoomCodeInput(input: string): string {
  return input.toUpperCase().replace(/[^A-Z]/g, '').slice(0, ROOM_CODE_LENGTH)
}

/**
 * A room code from anything a person or scanner hands us: `bcdf`, ` B-C D F `, or a join link
 * such as `https://game.playam.app/play/BCDF`. Returns null when there is no valid code.
 * For a URL, the last path segment that is a code wins.
 */
export function parseRoomCode(input: string): string | null {
  const text = input.trim()
  if (!text) return null
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(text) || text.startsWith('/')) {
    let path: string
    try { path = new URL(text, 'https://x.invalid').pathname } catch { return null }
    const segments = path.split('/').filter(Boolean).reverse()
    for (const segment of segments) {
      const code = segment.toUpperCase()
      if (ROOM_CODE.test(code)) return code
    }
    return null
  }
  const code = text.toUpperCase().replace(/[\s-]/g, '')
  return ROOM_CODE.test(code) ? code : null
}

export type RoomClaimResult = 'claimed' | 'taken'

/**
 * Finds a free code by asking the room Worker to claim candidates until one succeeds.
 * `claim` must be atomic on the server (see docs/ROOM_CODES.md) and should throw on any
 * other failure, which this passes on. `preferred` is tried first, for a code the host
 * was already shown (for example on the Playam TV setup screen). Returns null when every
 * attempt was taken; answer 503 then.
 */
export async function claimRoomCode(
  claim: (code: string) => Promise<RoomClaimResult>,
  options: { attempts?: number; preferred?: string | null; generate?: () => string } = {},
): Promise<string | null> {
  const attempts = options.attempts ?? 20
  const generate = options.generate ?? (() => makeRoomCode())
  for (let attempt = 0; attempt < attempts; attempt++) {
    const candidate = attempt === 0 && options.preferred && isRoomCode(options.preferred) ? options.preferred : generate()
    if ((await claim(candidate)) === 'claimed') return candidate
  }
  return null
}
