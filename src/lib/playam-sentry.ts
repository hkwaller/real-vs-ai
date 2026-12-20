/**
 * Shared Sentry options for every Playam web game: the site in the browser, the site's Worker and
 * the room Worker. Canonical in playam/Integration/playam-sentry.ts; `python3 scripts/sync-adapter.py`
 * copies it into each game's lib/ (src/lib/ for some). Do not edit the copies. See docs/SENTRY.md.
 *
 * Sentry's free plan allows 5,000 errors a month for the whole account (the iOS app and the
 * platform included), so this sends errors only and keeps the count down:
 * - No tracing, no replays, no logs. Off entirely without a DSN.
 * - Known noise is dropped (network drops, stale chunks after a deploy, extensions, ResizeObserver).
 * - At most PAGE_LIMIT events per page load and WORKER_LIMIT per Worker isolate per hour, so a
 *   loop in one game can't use up the month.
 * - No personal data: no IP addresses or cookies, no request bodies or headers, no console
 *   breadcrumbs (they can hold player names and answers), query strings dropped and room codes
 *   masked in every URL.
 * - In the browser it also guards React against browser translation (guardTranslatedDom below).
 *
 * No imports, so it bundles into the browser, Next on Workers and the room Worker alike.
 */

export type PlayamSentryRuntime = 'browser' | 'server' | 'room'

/** The few event fields these options touch. Structural, so no Sentry package import is needed. */
type Frame = { filename?: string; abs_path?: string }
type SentryEvent = {
  request?: { url?: string }
  user?: { [key: string]: unknown }
  breadcrumbs?: Crumb[]
  tags?: Record<string, unknown>
  exception?: { values?: { stacktrace?: { frames?: Frame[] } }[] }
}
type Crumb = { category?: string; message?: string; data?: { [key: string]: unknown } }

const PAGE_LIMIT = 10
const WORKER_LIMIT = 30
const HOUR = 60 * 60 * 1000

/** Errors that are the network, the browser or an old tab, not a bug in the game. */
export const PLAYAM_SENTRY_IGNORE: (string | RegExp)[] = [
  'ResizeObserver loop',
  /^(TypeError: )?(Failed to fetch|Load failed|NetworkError when attempting to fetch resource|Network request failed)/i,
  /^(TypeError: )?cancelled$/i,
  /AbortError|The (user|operation) (aborted|was aborted)/i,
  /ChunkLoadError|Loading (CSS )?chunk \d+ failed|Failed to load chunk|error loading dynamically imported module|Importing a module script failed/i,
  /WebSocket (is (already )?(closed|in CLOSING)|connection to .* failed)/i,
  'Non-Error promise rejection captured',
  // WKWebView and Safari quirks with no stack and nothing to act on.
  /^Script error\.?$/,
  'webkit.messageHandlers',
  'NotAllowedError: The request is not allowed by the user agent',
]

/** Browser extensions and injected scripts. */
export const PLAYAM_SENTRY_DENY_URLS: RegExp[] = [
  /^(chrome|moz|safari|safari-web)-extension:\/\//i,
  /^webkit-masked-url:/i,
  /googletagmanager\.com|google-analytics\.com|pagead2\.googlesyndication\.com/i,
]

const ROOM_SEGMENT = /\/[BCDFGHJKLMNPQRSTVWXZ]{4}(?=\/|$)/gi

/** Drops the query and hash and masks room codes: `/game/KXQT/abc?ticket=…` → `/game/:room/abc`. */
export function scrubUrl(url: string): string {
  const [path] = url.split(/[?#]/)
  return path.replace(ROOM_SEGMENT, '/:room')
}

function scrubEvent(event: SentryEvent): SentryEvent {
  if (event.request) event.request = event.request.url ? { url: scrubUrl(event.request.url) } : {}
  if (event.user) event.user = { id: event.user.id }
  if (event.breadcrumbs) event.breadcrumbs = event.breadcrumbs.map(scrubCrumb).filter((c): c is Crumb => !!c)
  return event
}

function scrubCrumb(crumb: Crumb): Crumb | null {
  if (crumb.category === 'console') return null
  if (!crumb.data) return crumb
  const data = { ...crumb.data }
  for (const key of ['url', 'from', 'to']) if (typeof data[key] === 'string') data[key] = scrubUrl(data[key] as string)
  return { ...crumb, data }
}

function limiter(max: number, windowMs: number) {
  let start = 0
  let count = 0
  return () => {
    const now = Date.now()
    if (now - start > windowMs) { start = now; count = 0 }
    return ++count <= max
  }
}

function common(game: string, runtime: PlayamSentryRuntime, dsn: string | undefined, environment: string | undefined) {
  return {
    dsn: dsn || undefined,
    enabled: !!dsn,
    environment: environment || 'production',
    initialScope: { tags: { game, runtime } },
    // Nothing about the player or the request beyond what scrubEvent keeps (SDK v11 collects all of it by default).
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
      stackFrameVariables: false,
    },
    // Keep the browser's own message on the error; only the report gets the hostname.
    enhanceFetchErrorMessages: 'report-only' as const,
    sampleRate: 1,
    tracesSampleRate: 0,
    maxBreadcrumbs: 30,
    ignoreErrors: PLAYAM_SENTRY_IGNORE,
  }
}

type DomNode = { parentNode?: unknown }
type NodeProto = {
  removeChild: (this: DomNode, child: DomNode) => DomNode
  insertBefore: (this: DomNode, node: DomNode, ref: DomNode | null) => DomNode
}
let domGuarded = false

/**
 * Browser translation (Chrome's Translate, Safari, Edge) swaps the page's text nodes for its own,
 * so React later fails to remove or insert next to a node that's no longer there. React then throws
 * "Failed to execute 'removeChild' on 'Node'" (Safari: "The object can not be found here") and the
 * player lands on the error screen. Seen in Sentry from es, ko, pt and fr browsers on English pages.
 * This skips those two calls when the node has already moved, so the page keeps working and stays
 * translatable (facebook/react#11538). Runs once, from playamSentryBrowser, before React renders.
 */
function guardTranslatedDom() {
  const proto = (globalThis as { Node?: { prototype: NodeProto } }).Node?.prototype
  if (!proto || domGuarded) return
  domGuarded = true
  const removeChild = proto.removeChild
  proto.removeChild = function (child) {
    return child.parentNode === this ? removeChild.call(this, child) : child
  }
  const insertBefore = proto.insertBefore
  proto.insertBefore = function (node, ref) {
    return ref && ref.parentNode !== this ? node : insertBefore.call(this, node, ref)
  }
}

/**
 * For `Sentry.init` in instrumentation-client.ts. Also installs the translation guard above. `dsn` is the build's NEXT_PUBLIC_SENTRY_DSN;
 * empty or missing means off. Inside the Playam app the event gets `playam: app`.
 */
export function playamSentryBrowser(game: string, dsn: string | undefined, environment?: string) {
  guardTranslatedDom()
  const allowed = limiter(PAGE_LIMIT, Number.POSITIVE_INFINITY)
  // Through globalThis, so the room Worker's tsconfig (no DOM lib) still type-checks this file.
  const g = globalThis as { navigator?: { userAgent?: string }; location?: { origin?: string } }
  const inApp = !!g.navigator?.userAgent?.includes('PlayamPilot/')
  const origin = g.location?.origin ?? ''
  return {
    ...common(game, 'browser', dsn, environment),
    initialScope: { tags: { game, runtime: 'browser', playam: inApp ? 'app' : 'web' } },
    denyUrls: PLAYAM_SENTRY_DENY_URLS,
    beforeBreadcrumb: (crumb: Crumb) => scrubCrumb(crumb),
    beforeSend: <E extends SentryEvent>(event: E): E | null => {
      // Only errors whose top frame is the game's own code (or has no file at all).
      const frames = event.exception?.values?.at(-1)?.stacktrace?.frames
      const top = frames?.at(-1)?.filename ?? frames?.at(-1)?.abs_path
      if (top && origin && /^https?:/.test(top) && !top.startsWith(origin)) return null
      if (!allowed()) return null
      return scrubEvent(event) as E
    },
  }
}

/**
 * For `withSentry` / `instrumentDurableObjectWithSentry` (@sentry/cloudflare or
 * @sentry/nextjs/cloudflare). `runtime` is `server` for the site's Worker, `room` for the room Worker.
 */
export function playamSentryWorker(game: string, runtime: Exclude<PlayamSentryRuntime, 'browser'>, env: { SENTRY_DSN?: string; SENTRY_ENVIRONMENT?: string }) {
  const allowed = limiter(WORKER_LIMIT, HOUR)
  return {
    ...common(game, runtime, env.SENTRY_DSN, env.SENTRY_ENVIRONMENT),
    beforeBreadcrumb: (crumb: Crumb) => scrubCrumb(crumb),
    beforeSend: <E extends SentryEvent>(event: E): E | null => (allowed() ? (scrubEvent(event) as E) : null),
  }
}

/**
 * partyserver catches what a room's hooks throw (onMessage, onConnect, …) and only logs it, so
 * Sentry's Durable Object wrapper never sees those errors. Call once on the room class's prototype
 * with `Sentry.captureException` to report them before partyserver logs them.
 */
export function reportRoomHooks(proto: object, capture: (error: unknown) => void, hooks = ['onStart', 'onConnect', 'onMessage', 'onClose', 'onRequest', 'onAlarm']) {
  const target = proto as Record<string, unknown>
  for (const hook of hooks) {
    const original = target[hook]
    if (typeof original !== 'function') continue
    target[hook] = function (this: unknown, ...args: unknown[]) {
      const fail = (error: unknown) => { capture(error); throw error }
      try {
        const result = original.apply(this, args)
        return result instanceof Promise ? result.catch(fail) : result
      } catch (error) {
        return fail(error)
      }
    }
  }
}
