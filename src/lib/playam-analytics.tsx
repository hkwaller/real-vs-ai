'use client'
/**
 * Playam analytics: Umami pageviews plus four game events and three daily events, the same in every game.
 *
 * Canonical in playam/Integration/playam-analytics.tsx. `python3 scripts/sync-adapter.py` copies it
 * into each game's lib/ (src/lib/ for Football Bingo); do not edit the copies. See docs/ADDING_A_GAME.md.
 *
 * Dashboard: https://analytics.playam.app, one website per game (UMAMI_SITES below).
 *
 * - Mount <PlayamAnalytics game="<id>" /> once in the root layout. It loads the tracker in production
 *   builds only, and the tracker only sends from the game's production hostname (data-domains).
 * - Call trackGame() for the four events. Events go from one client each: `game_created`, `game_started` and
 *   `game_completed` from the host, `player_joined` from the player who joined.
 * - `tv_connected` / `computer_connected` are sent by <PlayamAnalytics> itself, from the host phone in the
 *   Playam app, when a TV (AirPlay or cable) or a computer screen is connected and ready: once per kind per game opened.
 * - Every pageview and event is tagged `app` (hosting from the Playam app, window.PlayamHost) or `web`.
 * - Privacy: no names, room codes, account IDs or free text. Room codes in URLs and titles become
 *   `ROOM`, and query strings and hashes are dropped. TV, audience and framed (computer screen) views
 *   send nothing, so a connected screen never counts as a visitor.
 * - Test and team traffic sends nothing (excluded()): automated browsers (`navigator.webdriver`: Playwright,
 *   the playtest, preview recordings), a Playam app that says `analytics: false` (team accounts, TestFlight,
 *   debug builds), and browsers opted out with the `playam_analytics=off` cookie on .playam.app (set by
 *   platform /admin/analytics, or by opening any game with `?playam-analytics=off`; `=on` undoes it).
 */
import Script from 'next/script'
import { useEffect } from 'react'
import { displayRole, displayState, isPlayam, isPlayamAudience, onDisplayChange, type DisplayStatus } from './playam-host'
import { ROOM_CODE_SOURCE } from './playam-room-code'

export const UMAMI_SCRIPT = 'https://analytics.playam.app/script.js'

/** Umami website per Playam game ID (analytics.playam.app → Settings → Websites). Website IDs are public. */
export const UMAMI_SITES = {
  anno: { websiteId: 'b7cdf164-ec7b-435a-9c85-dee4913fd0e7', domain: 'anno.playam.app' },
  'animal-game': { websiteId: 'f6370270-dac6-4ddf-b8a8-3509e07f7af3', domain: 'wildguess.playam.app' },
  'daves-90s-quiz': { websiteId: '0a6cefa5-5dc2-4197-9f3d-5d0a56c34216', domain: '90s.playam.app' },
  'football-bingo': { websiteId: '06db195b-898b-4f23-a271-694df16b9535', domain: 'bingo.playam.app' },
  hitparade: { websiteId: 'faaa632f-1f0f-41d1-9bc0-a9e357ed433d', domain: 'hitparade.playam.app' },
  ish: { websiteId: '64f0b68b-5288-4288-95cf-4c8c886ee201', domain: 'ish.playam.app' },
  'museum-of-nonsense': { websiteId: '12d9de88-f7d5-4d79-ad92-9bf45e3a3360', domain: 'museumofnonsense.playam.app' },
  niche: { websiteId: '7b3b3f84-fb82-4fa4-8ae8-cf08f2f1603f', domain: 'niche.playam.app' },
  nvwls: { websiteId: 'b7a7e05b-0333-433d-8183-16064f973f1d', domain: 'nvwls.playam.app' },
  population: { websiteId: 'b637db64-5b76-40c0-a9f2-5f4afedd7a53', domain: 'population.playam.app' },
  'real-vs-ai': { websiteId: 'fa9864a3-2eab-4808-9f81-0c8c7d420d95', domain: 'realvsai.playam.app' },
  'toms-00s-quiz': { websiteId: 'c499c790-126a-4848-ae5e-e44b25bccb8c', domain: '00s.playam.app' },
} as const satisfies Record<string, { websiteId: string; domain: string }>
export type AnalyticsGame = keyof typeof UMAMI_SITES

/**
 * - `game_created`: the host made a room or started a local game. Once per room/game.
 * - `game_started`: play began (the room left its lobby, or a solo/local game dealt its first question or round).
 *   Once per game, from the host; a rematch counts again. Created → started is the lobby drop-off,
 *   started → completed the mid-game drop-off.
 * - `game_completed`: a whole game finished (not a round). Once per game, from the host.
 * - `player_joined`: a player (not the host) joined a room. Once per room, from that player.
 * - `tv_connected` / `computer_connected`: sent by <PlayamAnalytics>, not by games (see above).
 *
 * Daily puzzles report only these (never game_created / game_started / game_completed):
 * - `daily_started`: the day's puzzle began (first question shown or first input). `once` = `daily:<YYYY-MM-DD>`.
 * - `daily_completed`: the day's puzzle finished, results shown. `once` = `daily:<YYYY-MM-DD>`.
 * - `daily_shared`: share or copy tapped on the results. `once` = `daily-share:<YYYY-MM-DD>`.
 *   The date is the game's UTC puzzle key and only builds the `once` key; it is never sent. `mode` is the daily
 *   variant id where a game has several, else `daily`; `players` is 1 or left out.
 */
export type GameEvent =
  | 'game_created'
  | 'game_started'
  | 'game_completed'
  | 'player_joined'
  | 'tv_connected'
  | 'computer_connected'
  | 'daily_started'
  | 'daily_completed'
  | 'daily_shared'
/** Only ids and counts. `mode` is the game's mode id (for example `multiplayer`, `local`, `classic`). */
export type GameEventData = { mode?: string; players?: number }

type UmamiPayload = Record<string, unknown>
declare global {
  interface Window {
    umami?: { track: (name: string, data?: Record<string, string | number>) => void }
    playamUmamiBeforeSend?: (type: string, payload: UmamiPayload) => UmamiPayload | null
  }
}

const ROOM_IN_PATH = new RegExp(`(^|/)${ROOM_CODE_SOURCE}(?=/|$)`, 'gi')
const ROOM_IN_TEXT = new RegExp(`\\b${ROOM_CODE_SOURCE}\\b`, 'g')

/** Cookie (and localStorage fallback) that keeps a browser out of the numbers; shared by every game on .playam.app. */
export const OPT_OUT = 'playam_analytics'
const OPT_OUT_PARAM = 'playam-analytics'
const OPT_OUT_MAX_AGE = 5 * 365 * 86400

function cookieDomain(): string {
  const host = window.location.hostname
  return host === 'playam.app' || host.endsWith('.playam.app') ? '; domain=.playam.app' : ''
}

/** `?playam-analytics=off` opts this browser out of every game's numbers, `=on` opts it back in. */
export function applyOptOutParam(): void {
  try {
    const value = new URLSearchParams(window.location.search).get(OPT_OUT_PARAM)
    if (value !== 'off' && value !== 'on') return
    const secure = window.location.protocol === 'https:' ? '; secure' : ''
    const age = value === 'off' ? OPT_OUT_MAX_AGE : 0
    document.cookie = `${OPT_OUT}=off; path=/; max-age=${age}; samesite=lax${cookieDomain()}${secure}`
    try {
      if (value === 'off') window.localStorage.setItem(OPT_OUT, 'off')
      else window.localStorage.removeItem(OPT_OUT)
    } catch {}
  } catch {}
}

/** Test and team traffic: automated browsers, an app that asks not to be counted, opted-out browsers. */
export function excluded(): boolean {
  try {
    if (window.navigator.webdriver) return true
    if ((window.PlayamHost as { analytics?: unknown } | undefined)?.analytics === false) return true
    if (document.cookie.split(';').some(c => c.trim() === `${OPT_OUT}=off`)) return true
    return window.localStorage.getItem(OPT_OUT) === 'off'
  } catch {
    return false
  }
}

/** TV and audience views, anything framed (the computer screen), and test or team traffic never report. */
function silent(): boolean {
  if (typeof window === 'undefined') return true
  if (isPlayamAudience() || displayRole()) return true
  if (excluded()) return true
  try { return window.top !== window.self } catch { return true }
}

const surface = () => (isPlayam() ? 'app' : 'web')

/** Path only for this site, origin + path for others; room codes replaced, no query or hash. */
export function scrubUrl(value: unknown): unknown {
  if (typeof value !== 'string' || !value) return value
  try {
    const url = new URL(value, window.location.origin)
    const path = url.pathname.replace(ROOM_IN_PATH, '$1ROOM')
    return url.origin === window.location.origin ? path : `${url.origin}${path}`
  } catch {
    return value.split(/[?#]/)[0].replace(ROOM_IN_PATH, '$1ROOM')
  }
}
const scrubText = (value: unknown) => (typeof value === 'string' ? value.replace(ROOM_IN_TEXT, 'ROOM') : value)

export function beforeSend(_type: string, payload: UmamiPayload): UmamiPayload | null {
  if (silent()) return null
  return {
    ...payload,
    url: scrubUrl(payload.url),
    referrer: scrubUrl(payload.referrer),
    title: scrubText(payload.title),
    message: scrubText(payload.message),
    tag: surface(),
  }
}
if (typeof window !== 'undefined') {
  applyOptOutParam()
  window.playamUmamiBeforeSend = beforeSend
}

// Events fired before the tracker has loaded wait here and go out from the Script's onLoad.
const pending: Array<[GameEvent, Record<string, string | number>]> = []
const sentOnce = new Set<string>()
function flush() {
  while (pending.length && window.umami) {
    const [name, data] = pending.shift()!
    try { window.umami.track(name, data) } catch {}
  }
}

/**
 * Send one game event. Pass `once` (the room's gameSession, or room + start time) so re-renders,
 * reconnects and reloads in the same tab don't count the same game twice. Never throws.
 */
export function trackGame(event: GameEvent, data: GameEventData = {}, once?: string): void {
  try {
    if (silent()) return
    if (once) {
      const key = `playam.analytics.${event}.${once}`
      if (sentOnce.has(key)) return
      sentOnce.add(key)
      try {
        if (window.sessionStorage.getItem(key)) return
        window.sessionStorage.setItem(key, '1')
      } catch {}
    }
    const payload: Record<string, string | number> = { surface: surface() }
    if (data.mode) payload.mode = String(data.mode).slice(0, 40)
    if (typeof data.players === 'number' && Number.isFinite(data.players)) payload.players = data.players
    pending.push([event, payload])
    flush()
  } catch {}
}

/** The host phone saw a ready TV (AirPlay or cable) or computer screen: once per kind for this game (tab). */
export function reportScreen(state: DisplayStatus | null | undefined): void {
  if (!state?.connected || !(state.ready || state.active)) return
  const screen = state.remote ? 'computer' : 'tv'
  trackGame(`${screen}_connected`, {}, `screen:${screen}`)
}

/** Mount once in the root layout's <body>. Renders nothing outside production builds. */
export function PlayamAnalytics({ game }: { game: AnalyticsGame }) {
  const site = UMAMI_SITES[game]
  // Screens are only known to the host phone inside Playam. Before the early return: hooks run every render.
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !isPlayam()) return
    displayState().then(reportScreen, () => {})
    return onDisplayChange(reportScreen)
  }, [])
  if (process.env.NODE_ENV !== 'production' || !site.websiteId) return null
  return (
    <Script
      src={UMAMI_SCRIPT}
      data-website-id={site.websiteId}
      data-domains={site.domain}
      data-before-send="playamUmamiBeforeSend"
      data-exclude-search="true"
      data-exclude-hash="true"
      // Umami 3.5+: uncaught errors go to the site's Errors tab (also through beforeSend).
      data-errors="true"
      data-release={process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA?.slice(0, 7)}
      strategy="afterInteractive"
      onLoad={flush}
    />
  )
}
