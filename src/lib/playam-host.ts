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
  return host?.version === 2 ? host.request(type, payload) : Promise.resolve()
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
