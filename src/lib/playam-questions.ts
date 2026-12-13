// Canonical source: playam/Integration/playam-questions.ts. Run playam/scripts/sync-adapter.py.
//
// Question quality for the quiz games (docs/ANALYTICS.md "Question quality"): after a game, the game's own server
// counts each question (players, answered, right, skipped) and sends the counts to the Playam platform, which shows
// on /admin/analytics which questions everyone gets right, nobody gets right, or the host skips.
//
// 1. The room Worker builds a QuestionReport for a finished room generation (pure counts from its own state; this
//    file has no Node or browser imports, so the Worker can import the types).
// 2. The site mounts `questionsRoute(...)` at app/api/playam/questions/route.ts. It reads the room on the server,
//    exactly like the game-summary route, and forwards the counts with the game's PLAYAM_GAME_SECRET.
// 3. The host's client calls `reportQuestions(room, gameSession, excluded)` once when the game ends, in the
//    browser and in the Playam app. Nothing it sends is trusted: it only names the room.
// The platform records each (game, gameSession) once, so a repeat or a second device is harmless.
// Privacy: counts, the question text and its answer only. No names, accounts or room codes are stored; the host's
// account id is passed only so the platform can leave out the team's own games, and is not stored.

/** One question of one finished game. See platform/questions.mjs for the limits the platform enforces. */
export type QuestionStat = {
  id: string               // stable question id in this game (≤120)
  text: string             // the question as players saw it (≤200)
  answer?: string | null   // the right answer, for the admin page (≤120)
  category?: string | null // ≤40
  players: number          // players in the room for this question (0..32)
  answered: number         // how many locked in an answer
  correct: number          // how many got it right (the game decides what right is)
  score?: number | null    // optional 0..1: answerers' average share of the points on offer
  skipped?: boolean        // the host skipped or replaced it
}
export type QuestionReport = { hostUserId: string | null; questions: QuestionStat[] }
/** Return null when the room or generation is unknown, not finished, or had no questions. */
export type QuestionLookup = (room: string, gameSession: string) => Promise<QuestionReport | null>
/** Sends JSON to the Playam platform with the game's secret, e.g. the game's platformRequest(path, body). */
export type PlatformSend = (path: string, body: unknown) => Promise<unknown>

const headers = { 'Cache-Control': 'no-store' }
export const MAX_QUESTIONS = 100
const sent = new Set<string>()

/**
 * `export const POST = questionsRoute('<game-id>', lookup, platformRequest, ROOM_CODE)` in
 * app/api/playam/questions/route.ts. Body `{room, gameSession}`. Answers 202 once the counts are on their way,
 * 204 when there is nothing to send (unknown room, not finished, already sent from this server).
 */
export function questionsRoute(gameId: string, lookup: QuestionLookup, send: PlatformSend, roomPattern: RegExp = /^[A-Za-z0-9_-]{1,64}$/) {
  return async function POST(request: Request): Promise<Response> {
    let room: unknown, gameSession: unknown
    try { ({ room, gameSession } = (await request.json()) as { room?: unknown; gameSession?: unknown }) } catch { return Response.json({ error: 'invalid' }, { status: 400, headers }) }
    if (typeof room !== 'string' || !roomPattern.test(room) || typeof gameSession !== 'string' || !gameSession || gameSession.length > 200)
      return Response.json({ error: 'invalid' }, { status: 400, headers })
    const key = `${room}:${gameSession}`
    if (sent.has(key)) return new Response(null, { status: 204, headers })
    let report: QuestionReport | null
    try { report = await lookup(room, gameSession) } catch { report = null }
    if (!report || !report.questions.length) return new Response(null, { status: 204, headers })
    if (sent.size > 5000) sent.clear()
    sent.add(key)
    try {
      await send(`/v1/games/${gameId}/questions`, { gameSession, hostUserId: report.hostUserId, questions: report.questions.slice(0, MAX_QUESTIONS) })
    } catch {
      sent.delete(key) // let a retry through; the platform still records it once
      return Response.json({ error: 'unavailable' }, { status: 503, headers })
    }
    return new Response(null, { status: 202, headers })
  }
}

/**
 * Host client, once per finished game generation: asks the game's own server to send that game's question counts.
 * Pass the analytics `excluded` from playam-analytics.tsx, so test and team traffic (automated browsers, team
 * accounts in the app, opted-out browsers) sends nothing. Never throws.
 */
export function reportQuestions(room: string, gameSession: string | null | undefined, excluded: () => boolean): void {
  // Typed structurally, so the Workers that import this file's types type-check it without the DOM library.
  const w = globalThis as unknown as { document?: unknown; sessionStorage?: { getItem(k: string): string | null; setItem(k: string, v: string): void } }
  try {
    if (!w.document || !w.sessionStorage || !room || !gameSession || excluded()) return
    const key = `playam.questions:${room}:${gameSession}`
    if (w.sessionStorage.getItem(key)) return
    w.sessionStorage.setItem(key, '1')
    const init = { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ room, gameSession }), keepalive: true }
    void fetch('/api/playam/questions', init as RequestInit).catch(() => {})
  } catch {}
}

/** Counting helper for the Worker: share of answers within 0..1, or null when nobody answered. */
export function averageShare(scores: number[], max: number): number | null {
  if (!scores.length || !(max > 0)) return null
  const total = scores.reduce((sum, s) => sum + Math.min(max, Math.max(0, s)), 0)
  return Math.round((1000 * total) / (scores.length * max)) / 1000
}
