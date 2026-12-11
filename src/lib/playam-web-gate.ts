// Canonical source: playam/Integration/playam-web-gate.ts. Run playam/scripts/sync-adapter.py.
// Web hosting gate (docs/plans/2026-11-30-web-play-gate.md): hosting moves to the Playam app, joining stays on the web.
// Gate only host entry points (front-page Host buttons, host routes). Never guest, TV, remote-display or /api/playam/* routes.
// A soft gate: it decides what the page shows, it does not authenticate anyone.
// No React here: server components import the App Store constants. Read it in a client hook, e.g.
//   useSyncExternalStore(() => () => {}, webHostGate, () => 'pending')
import { isPlayam } from './playam-host'

export const PLAYAM_APP_STORE_ID = '6837286586'
/** The bare App Store page. No storefront in the path: Apple sends each visitor to their own country's store. Link
 *  to `PLAYAM_APP_STORE_URL` instead, so App Store Connect can tell which game and spot an install came from. */
export const PLAYAM_APP_STORE_PAGE = `https://apps.apple.com/app/playam-party-games/id${PLAYAM_APP_STORE_ID}`

/**
 * App Store campaign links (docs/APP_LINKS.md). Every link goes through the platform's `/app` redirect, which adds the
 * provider token and the campaign token `<surface>-<game>` (`strip-niche`, `qr-anno`), so the token scheme and the
 * provider token live in one place and change without a game deploy.
 * - A link on a game's own page passes only the surface: the platform reads the game from the Referer.
 * - A QR code has no Referer, so it carries the game: `playamAppLink('qr', 'anno')`.
 * Surfaces: `web` (a game's own App Store buttons and links), `strip`, `banner`, `qr` (the promo cards), `recap` (TV
 * recap QR), `press` and `site` (playam.app). Lowercase letters, digits and dashes; Apple allows 30 characters in all.
 */
export const PLAYAM_APP_LINK = 'https://tv.playam.app/app'
export const playamAppLink = (surface: string, game?: string | null) => `${PLAYAM_APP_LINK}?c=${game ? `${surface}-${game}` : surface}`
/** What every game's own "Get Playam" buttons link to. */
export const PLAYAM_APP_STORE_URL = playamAppLink('web')

/** Playam catalogue ids by production hostname (as in playam-analytics.tsx), for the per-game promo QR codes. */
export const PLAYAM_GAME_HOSTS: Record<string, string> = {
  'anno.playam.app': 'anno',
  'wildguess.playam.app': 'animal-game',
  '90s.playam.app': 'daves-90s-quiz',
  'bingo.playam.app': 'football-bingo',
  'hitparade.playam.app': 'hitparade',
  'ish.playam.app': 'ish',
  'museumofnonsense.playam.app': 'museum-of-nonsense',
  'niche.playam.app': 'niche',
  'nvwls.playam.app': 'nvwls',
  'population.playam.app': 'population',
  'realvsai.playam.app': 'real-vs-ai',
  '00s.playam.app': 'toms-00s-quiz',
}
/** This page's catalogue id, or null off the production hostnames (local dev, previews). Client only. */
export const playamGameId = (): string | null => PLAYAM_GAME_HOSTS[window.location.hostname] ?? null

/**
 * `NEXT_PUBLIC_PLAYAM_WEB_GATE`, per game:
 * - `ios` (default): iPhone/iPad visitors must host in the app; Android and desktop can still host here, with an App Store nudge.
 * - `all`: nobody hosts on the web.
 * - `open`: everyone can host on the web (nudge only). The switch for when web ads (AdSense) go live.
 */
export type WebGateMode = 'ios' | 'all' | 'open'
export type WebPlatform = 'ios' | 'android' | 'desktop'
/** `pending`: server render / before hydration (the hook's server snapshot). `app`: inside Playam or a native shell, host freely, no nudge. */
export type WebHostGate = 'pending' | 'app' | 'gated' | 'open'

export function webGateMode(): WebGateMode {
  const mode = process.env.NEXT_PUBLIC_PLAYAM_WEB_GATE
  return mode === 'all' || mode === 'open' ? mode : 'ios'
}

export function webPlatform(): WebPlatform {
  const ua = navigator.userAgent
  // iPadOS Safari reports itself as a Mac; touch points give it away.
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 0)) return 'ios'
  return /Android/.test(ua) ? 'android' : 'desktop'
}

const BYPASS_KEY = 'playam:web-gate'
/** Browser-driven test scripts: open any page once with `?webgate=off` (`?webgate=on` undoes it). Kept in localStorage. */
function bypassed(): boolean {
  try {
    const flag = new URLSearchParams(window.location.search).get('webgate')
    if (flag === 'off') localStorage.setItem(BYPASS_KEY, 'off')
    if (flag === 'on') localStorage.removeItem(BYPASS_KEY)
    return localStorage.getItem(BYPASS_KEY) === 'off'
  } catch {
    return false
  }
}

/** A native shell that is not Playam, e.g. the standalone NVWLS Capacitor app. Never gated. */
const nativeShell = () => !!(window as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.()

export function webHostGate(): Exclude<WebHostGate, 'pending'> {
  if (isPlayam() || nativeShell()) return 'app'
  if (bypassed()) return 'open'
  const mode = webGateMode()
  if (mode === 'open') return 'open'
  return mode === 'all' || webPlatform() === 'ios' ? 'gated' : 'open'
}
