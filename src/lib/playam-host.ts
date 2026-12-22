// Canonical source: playam/Integration/playam-host.ts. Run playam/scripts/sync-adapter.py.
/** `remote`: the display is a computer in a video call, not a TV in the room. It plays the game's sound itself, so the phone should stay quiet. */
export type DisplayStatus = { connected: boolean; phase: 'disconnected' | 'connected' | 'loading' | 'ready' | 'failed'; active: boolean; ready: boolean; remote?: boolean }
export type PlayamContext = { version: 1 | 2; gameId: string; sessionId: string; language: 'en' | 'no' }
type Host = PlayamContext & { request<T = unknown>(type: string, payload?: Record<string, unknown>): Promise<T> }
type Audience = Omit<PlayamContext, 'language'> & { ready(): void; fail(): void; receive(fn: (state: unknown) => void): void }
declare global { interface Window { PlayamHost?: Host; PlayamAudience?: Audience } }
export const playamHost = () => typeof window !== 'undefined' && [1, 2].includes(window.PlayamHost?.version ?? 0) ? window.PlayamHost : undefined
export const isPlayam = () => !!playamHost()
export const isPlayamAudience = () => typeof window !== 'undefined' && window.PlayamAudience?.version === 1
export const displayState = () => playamHost()?.request<DisplayStatus>('status') ?? Promise.resolve({ connected: false, phase: 'disconnected' as const, active: false, ready: false })
export function onDisplayChange(fn: (state: DisplayStatus) => void): () => void {
  if (typeof window === 'undefined') return () => {}
  const handler = (event: Event) => fn((event as CustomEvent<DisplayStatus>).detail)
  window.addEventListener('playam:display', handler)
  return () => window.removeEventListener('playam:display', handler)
}
export const presentAudience = (url: string | null) => playamHost()?.request(url ? 'present' : 'clear', url ? { url } : {}) ?? Promise.resolve()
export const sendSnapshot = (state: unknown) => playamHost()?.request('snapshot', { state }) ?? Promise.resolve()
export function audienceStatus(ready: boolean) { if (isPlayamAudience()) { if (ready) window.PlayamAudience?.ready(); else window.PlayamAudience?.fail() } }
export const displayRole = () => typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('view') === 'tv'

/** Version 2 only: identity is the server's stable room generation, not a round. */
export type GameSessionEvent = { room: string; gameSession: string }
export function reportGameSession(type: 'session-started' | 'session-completed', payload: GameSessionEvent): Promise<unknown> {
  const host = playamHost()
  if (host?.version !== 2) return Promise.resolve()
  const sent = host.request(type, payload)
  if (type === 'session-completed') holdRematch(sent)
  return sent
}

// The end-of-game ad needs the finished room for a moment: Playam asks the game's server about it, and a rematch
// started before the answer loses the ad and the game's history entry. The host's rematch buttons stay disabled
// while `rematchHeld()`: useSyncExternalStore(onRematchHold, rematchHeld, () => false).
/** App builds that answer at once cannot say when the ad is settled: hold this long instead. */
export const REMATCH_HOLD_MS = 4000
/** Never hold longer than this, whatever the app does. */
export const REMATCH_HOLD_MAX_MS = 8000
let held = false
let holdNo = 0
const holdListeners = new Set<() => void>()
const setHeld = (value: boolean) => { if (held !== value) { held = value; holdListeners.forEach((fn) => fn()) } }
export const rematchHeld = () => held
export function onRematchHold(fn: () => void): () => void {
  holdListeners.add(fn)
  return () => { holdListeners.delete(fn) }
}
function holdRematch(sent: Promise<unknown>) {
  const no = ++holdNo, since = Date.now()
  const release = () => { if (no === holdNo) setHeld(false) }
  setHeld(true)
  const cap = setTimeout(release, REMATCH_HOLD_MAX_MS)
  const answered = (value?: unknown) => {
    clearTimeout(cap)
    // `ads: 'settled'`: the ad is on screen, or there is none for this game.
    if ((value as { ads?: string } | undefined)?.ads === 'settled') release()
    else setTimeout(release, Math.max(0, REMATCH_HOLD_MS - (Date.now() - since)))
  }
  sent.then(answered, () => answered())
}

/** Version 2 only. Local / pass-and-play results with no server room; stored unverified, visible to the host only. */
export type LocalGameResult = {
  mode: { id: string; label: string }
  language: 'en' | 'no'
  startedAt: number
  endedAt: number
  highlight?: string
  players: Array<{ name: string; rank: number; score: number | null; display: string | null; team?: string; isHost?: boolean }>
}
export function reportGameResult(gameSession: string, result: LocalGameResult): Promise<unknown> {
  const host = playamHost()
  return host?.version === 2 ? host.request('game-result', { gameSession, result }) : Promise.resolve()
}
