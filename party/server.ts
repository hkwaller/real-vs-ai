/**
 * PartyServer backend for multiplayer rooms: one hibernating SQLite Durable Object per room
 * code. The server owns the state. Clients send actions, it applies the rules in
 * src/lib/partyRoom.ts, saves, and broadcasts a public view (src/lib/roomView.ts) to every socket.
 *
 * Dev: npm run party:dev. Deploy: npm run party:deploy (see party/README.md).
 */
import { routePartykitRequest, Server, type Connection, type ConnectionContext, type WSMessage } from 'partyserver'
import { applyAction, initialRoom, parseAction, type GameState } from '../src/lib/partyRoom'
import { DISPLAY_PROTOCOL, sharedView, viewFor, type DisplayMessage, type RoomMessage } from '../src/lib/roomView'
import { verifyRoomTicket, type TicketHolder } from '../src/lib/roomTicket'
import { gameSummary } from '../src/lib/playamSummary'
import { questionReport } from '../src/lib/questionStats'
import { ROOM_CODE } from '../src/lib/playam-room-code'
import { claimRoom, refuseUnclaimed, releaseAt } from '../src/lib/roomLifecycle'
import * as Sentry from '@sentry/cloudflare'
import { playamSentryWorker, reportRoomHooks } from '../src/lib/playam-sentry'

type Env = { SENTRY_DSN?: string; Room: DurableObjectNamespace<RoomObject>; PARTY_SECRET: string }

/** Constant-time string compare for the web server's PARTY_SECRET header. */
function sameSecret(a: string | null, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

class RoomObject extends Server<Env> {
  // Idle sockets cost nothing while hibernating; onStart reloads the state on wake.
  static options = { hibernate: true }

  game: GameState = initialRoom()
  /** Room identity → Playam account, from signed tickets. Kept out of GameState so it is never broadcast. */
  accounts: Record<string, string> = {}

  /** Sockets only reach a claimed room (POST /api/rooms claims it). */
  async fetch(request: Request): Promise<Response> {
    return (await refuseUnclaimed(this.ctx.storage, request)) ?? super.fetch(request)
  }

  async onStart() {
    const saved = await this.ctx.storage.get<GameState>('game')
    // Rooms saved before gameSession/startedAt existed get the defaults.
    this.game = saved ? { ...initialRoom(), ...saved } : initialRoom()
    this.accounts = (await this.ctx.storage.get<Record<string, string>>('accounts')) ?? {}
  }

  /**
   * Server to server only, with the shared PARTY_SECRET; never reachable from a browser ticket.
   * - POST (`Authorization: Bearer`): claim this code for a new room (201, or 409 while live).
   * - GET (`x-party-secret`): for /api/party-auth, /api/playam/room-policy, /api/playam/game-summary and /api/playam/questions:
   *   is the room claimed, has this generation finished, and which Playam account hosts it.
   */
  async onRequest(req: Request) {
    if (req.method === 'POST') {
      if (!this.env.PARTY_SECRET || !sameSecret(req.headers.get('authorization'), `Bearer ${this.env.PARTY_SECRET}`))
        return new Response('Forbidden', { status: 403 })
      return claimRoom(this.ctx.storage, this.name, Date.now())
    }
    if (!sameSecret(req.headers.get('x-party-secret'), this.env.PARTY_SECRET)) return new Response('Forbidden', { status: 403 })
    const headers = { 'Cache-Control': 'no-store' }
    if (!(await this.ctx.storage.get('claim'))) return new Response('Room not found', { status: 404, headers })
    const finished = this.game.status === 'finished'
    const host = this.game.hostId
    return Response.json(
      {
        gameSession: this.game.gameSession,
        completed: finished,
        hostAccount: (host && this.accounts[host]) || null,
        // Playam game history: players, scores and accounts. Only ever read server-to-server.
        summary: finished ? gameSummary(this.game, this.accounts) : null,
        // Playam question quality: per-pair counts (src/lib/questionStats.ts).
        questions: questionReport(this.game, this.accounts),
      },
      { headers },
    )
  }

  async onConnect(conn: Connection<TicketHolder>, ctx: ConnectionContext) {
    const ticket = new URL(ctx.request.url).searchParams.get('ticket') ?? ''
    const who = this.env.PARTY_SECRET ? await verifyRoomTicket(ticket, this.name, this.env.PARTY_SECRET) : null
    if (!who) return conn.close(4001, 'Unauthorized') // onBeforeConnect already refused it; belt and braces
    conn.setState(who)
    if (who.account && who.role !== 'display' && this.accounts[who.id] !== who.account) {
      this.accounts = { ...this.accounts, [who.id]: who.account }
      await this.ctx.storage.put('accounts', this.accounts)
    }
    await this.push()
  }

  async onClose(conn: Connection<TicketHolder>) {
    await this.push(conn.id)
  }

  async onMessage(conn: Connection<TicketHolder>, raw: WSMessage) {
    const who = conn.state
    if (!who || typeof raw !== 'string' || raw.length > 100_000) return
    // A TV may watch, never act.
    if (who.role === 'display') {
      conn.send(JSON.stringify({ type: 'error', code: 'READ_ONLY' }))
      return
    }
    let action
    try {
      action = parseAction(JSON.parse(raw))
    } catch {
      return
    }
    if (!action) return
    await this.ctx.blockConcurrencyWhile(async () => {
      const now = Date.now()
      const next = applyAction(this.game, who.id, this.online(), action, now)
      if (next === this.game) {
        // Refused: resend the truth so an optimistic client snaps back.
        await this.push(undefined, conn.id)
        return
      }
      // A new generation per game, never per round: Playam's ads and history key on it.
      if (action.type === 'start') next.gameSession = crypto.randomUUID()
      await this.ctx.storage.put('game', next)
      // One alarm: the idle deadline, or ROOM_FINISHED_MS after the game finished.
      await this.ctx.storage.setAlarm(releaseAt(next, now))
      this.game = next
      await this.push()
    })
  }

  /** Release: wipe the state and the claim, so the code can be handed out again. */
  async onAlarm() {
    await this.ctx.storage.deleteAll()
    this.game = initialRoom()
    this.accounts = {}
    for (const c of this.getConnections()) c.close(4000, 'Room expired')
  }

  /** Player identities with an open, authorized socket (TVs never count). `closing` is going away. */
  online(closing?: string): Set<string> {
    const ids = new Set<string>()
    for (const c of this.getConnections<TicketHolder>()) if (c.id !== closing && c.state && c.state.role !== 'display') ids.add(c.state.id)
    return ids
  }

  /** Sends every socket (or only `only`) its view of the room. */
  async push(closing?: string, only?: string) {
    const shared = await sharedView(this.game, this.env.PARTY_SECRET)
    const online = [...this.online(closing)]
    const serverNow = Date.now()
    for (const c of this.getConnections<TicketHolder>()) {
      if (c.id === closing || !c.state || (only && c.id !== only)) continue
      const msg: RoomMessage | DisplayMessage =
        c.state.role === 'display'
          ? { type: 'display', protocol: DISPLAY_PROTOCOL, readOnly: true, state: viewFor(shared, this.game, null), online, serverNow }
          : { type: 'state', state: viewFor(shared, this.game, c.state.id), online, me: c.state.id, serverNow }
      c.send(JSON.stringify(msg))
    }
  }
}

// Errors go to Sentry (errors only, no personal data; src/lib/playam-sentry.ts). Off while SENTRY_DSN is empty.
const sentryOptions = (env: Env) => playamSentryWorker('real-vs-ai', 'room', env)
reportRoomHooks(RoomObject.prototype, error => Sentry.captureException(error))
export const Room = Sentry.instrumentDurableObjectWithSentry(sentryOptions, RoomObject)

export default Sentry.withSentry(sentryOptions, {
  async fetch(req, env) {
    const path = new URL(req.url).pathname
    if (path === '/health') return Response.json({ ok: true, displayProtocol: DISPLAY_PROTOCOL })
    // Only four-consonant codes are rooms; anything else never wakes a Durable Object.
    const room = /^\/parties\/room\/([^/]+)\/?$/.exec(path)?.[1]
    if (!room || !ROOM_CODE.test(room)) return new Response('Not found', { status: 404 })
    const res = await routePartykitRequest(req, env, {
      // Refuse a socket without a valid ticket before it reaches (and wakes) the room.
      onBeforeConnect: async (r, lobby) => {
        const ticket = new URL(r.url).searchParams.get('ticket') ?? ''
        if (!env.PARTY_SECRET || !(await verifyRoomTicket(ticket, lobby.name, env.PARTY_SECRET)))
          return new Response('Unauthorized', { status: 401 })
      },
    })
    return res ?? new Response('Not found', { status: 404 })
  },
} satisfies ExportedHandler<Env>)
