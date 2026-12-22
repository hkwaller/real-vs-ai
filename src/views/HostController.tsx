'use client'
/**
 * The host's phone in the Playam app. It owns the room (opens it, picks the pairs, reveals, moves
 * on) through the same useHostDriver as the web big screen, and the host can play from it too.
 * The TV, when there is one, is the read-only audience route (/playam/tv/<CODE>); without one,
 * every phone shows the pair (`playam: true` in the room).
 */
import React, { useEffect, useMemo, useRef, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { Loader2, UserX } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ArrowRight, PhotoCreditLine, ReplayIcon, Wordmark } from '@/components/Brand'
import CountdownRing from '@/components/CountdownRing'
import { GamePhoto } from '@/components/GamePhoto'
import { PartyRoomProvider, hostGuestKey, usePartyRoom } from '@/hooks/usePartyRoom'
import { useHostDriver } from '@/hooks/useHostDriver'
import { useRematchHeld } from '@/hooks/useRematchHeld'
import { usePlayamAccount } from '@/hooks/usePlayamAccount'
import { DEFAULT_SETTINGS, type Settings, type Side } from '@/lib/partyRoom'
import { playamHost, presentAudience, reportGameSession } from '@/lib/playam-host'
import { excluded, trackGame, qrJoinUrl } from '@/lib/playam-analytics'
import { reportQuestions } from '@/lib/playam-questions'
import { CategoryPicker, Stepper } from '@/views/CreateGame'
import { cleanCategory } from '@/lib/pairCategory'

const SETTINGS_KEY = 'rvai_playam_settings'
const NAME_KEY = 'rvai_playam_name'

function savedSettings(): Settings {
  try {
    const s = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? 'null') as Partial<Settings> | null
    if (!s) return DEFAULT_SETTINGS
    return {
      rounds: typeof s.rounds === 'number' ? s.rounds : DEFAULT_SETTINGS.rounds,
      timeLimit: typeof s.timeLimit === 'number' ? s.timeLimit : DEFAULT_SETTINGS.timeLimit,
      revealMode: s.revealMode === 'after_round' ? 'after_round' : 'instant',
      category: cleanCategory(s.category),
    }
  } catch {
    return DEFAULT_SETTINGS
  }
}

function store(key: string, value: unknown) {
  try {
    localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value))
  } catch {
    /* Storage blocked: only a convenience. */
  }
}

const reported = new Set<string>()

/** Playam bookkeeping: present the TV, signal ready, report the room generation once per state. */
function usePlayamRoom(code: string) {
  const { state, status } = usePartyRoom()
  const connected = !!state && status === 'connected'
  useEffect(() => {
    const host = playamHost()
    if (!host || !connected) return
    // The first room state proves the realtime connection works.
    void presentAudience(`${window.location.origin}/playam/tv/${code}`).catch(() => {})
    void host.request('ready').catch(() => {})
  }, [code, connected])

  const gameSession = state?.gameSession ?? null
  const finished = state?.status === 'finished'
  useEffect(() => {
    if (!gameSession) return
    const type = finished ? 'session-completed' : 'session-started'
    const key = `${code}:${gameSession}:${type}`
    if (reported.has(key)) return
    reported.add(key)
    // Play began (created → started is the lobby drop-off); gameSession is stamped by `start`.
    if (!finished && state?.status === 'playing') trackGame('game_started', { mode: 'multiplayer', players: state.players.length, length: state.settings?.rounds }, `${code}:${gameSession}`)
    if (finished) {
      trackGame('game_completed', { mode: 'multiplayer', players: state?.players.length ?? 0, rounds: (state?.roundIndex ?? 0) + 1 }, `${code}:${gameSession}`)
      // Playam question quality: the room Worker counts each pair of this game; this only names the room.
      reportQuestions(code, gameSession, excluded)
    }
    if (playamHost()) void reportGameSession(type, { room: code, gameSession }).catch(() => reported.delete(key))
  }, [code, gameSession, finished])
}

const Label: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = '' }) => (
  <span className={`type-label text-[15px] ${className}`}>{children}</span>
)

function Lobby({ code, name, setName, settings, setSettings }: {
  code: string
  name: string
  setName: (n: string) => void
  settings: Settings
  setSettings: (s: Settings) => void
}) {
  const { state, online, send, status } = usePartyRoom()
  const [confirmKick, setConfirmKick] = useState<string | null>(null)
  const me = usePartyRoom().me
  const players = (state?.players ?? []).filter((p) => online.has(p.id))
  const joinUrl = `${window.location.origin}/join?code=${code}`
  const ready = status === 'connected' && players.length > 0

  return (
    <main className="min-h-dvh flex flex-col bg-paper text-ink">
      <section className="playam-top bg-side-a text-ink px-5 pb-6 flex flex-col gap-5">
        <div className="playam-lane"><Wordmark className="text-lg" /></div>
        <div className="flex items-end justify-between gap-3">
          <div className="flex flex-col gap-2 min-w-0">
            <Label>Party code</Label>
            <span className="type-display text-[clamp(56px,17vw,96px)] leading-[0.78] tracking-[-0.02em]">{code}</span>
            {/* Two lines, so the address is never cut off next to the QR code. */}
            <Label className="flex flex-col [overflow-wrap:anywhere]">
              <span>Join at</span>
              <span>{window.location.host}</span>
            </Label>
          </div>
          <div className="bg-paper p-2 w-[96px] aspect-square shrink-0" role="img" aria-label={`QR code to join room ${code}`}>
            <QRCodeSVG value={qrJoinUrl(joinUrl)} size={128} className="w-full h-full" bgColor="#FFFFFF" fgColor="#0E0E0E" aria-hidden="true" />
          </div>
        </div>
      </section>

      <section className="bg-side-b text-paper on-dark px-5 py-6 flex flex-col gap-4">
        <div className="flex items-baseline gap-4">
          <h2 className="type-display text-[34px] leading-none">Who&apos;s in</h2>
          <span className="type-display text-[34px] leading-none text-side-a">{players.length}</span>
        </div>
        <ul className="flex flex-wrap gap-2">
          {players.map((p) => (
            <li key={p.id} className="type-name h-12 pl-4 pr-1 bg-paper text-ink inline-flex items-center gap-2 text-xl">
              <span className="max-w-[12ch] truncate">{p.name}</span>
              {p.id === me ? (
                <span className="type-label bg-side-a text-ink px-2 py-1 text-[12px] mr-2">You</span>
              ) : confirmKick === p.id ? (
                <button type="button" className="type-label bg-ink text-paper px-2 h-10 text-[13px]" onClick={() => { send({ type: 'kick', playerId: p.id }); setConfirmKick(null) }}>
                  Remove
                </button>
              ) : (
                <button type="button" aria-label={`Remove ${p.name}`} className="h-10 w-10 inline-flex items-center justify-center" onClick={() => setConfirmKick(p.id)}>
                  <UserX className="size-5" strokeWidth={2.5} />
                </button>
              )}
            </li>
          ))}
          {players.length <= 1 && (
            <li className="h-12 px-4 border-[3px] border-dashed border-slot-line-blue text-on-blue-muted inline-flex items-center font-bold uppercase">
              Waiting for players…
            </li>
          )}
        </ul>
      </section>

      <section className="px-5 py-6 flex flex-col gap-6 pb-40">
        <label className="flex flex-col gap-2">
          <Label>Your name · you play too</Label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value.slice(0, 24))}
            placeholder="HOST"
            autoComplete="off"
            className="h-[64px] w-full border-4 border-ink bg-paper text-ink px-4 type-name text-[26px] placeholder:text-text-placeholder"
          />
        </label>
        <div className="flex flex-col gap-2">
          <span id="host-pictures" className="type-name text-[22px]">Pictures</span>
          <CategoryPicker value={settings.category} onChange={(category) => setSettings({ ...settings, category })} labelId="host-pictures" className="min-h-12 px-3 text-base" />
        </div>
        <div className="flex flex-col gap-2">
          <span id="host-rounds" className="type-name text-[22px]">Rounds</span>
          <Stepper value={settings.rounds} onChange={(rounds) => setSettings({ ...settings, rounds })} min={3} max={30} labelId="host-rounds" less="Fewer rounds" more="More rounds" />
        </div>
        <div className="flex flex-col gap-2">
          <span id="host-time" className="type-name text-[22px]">Seconds per round</span>
          <Stepper value={settings.timeLimit} onChange={(timeLimit) => setSettings({ ...settings, timeLimit })} min={5} max={60} labelId="host-time" less="Less time" more="More time" />
        </div>
        <div className="flex flex-col gap-2">
          <span className="type-name text-[22px]">Votes</span>
          <div className="grid grid-cols-2 border-4 border-ink h-16">
            {([['instant', 'Live'], ['after_round', 'After the round']] as const).map(([mode, label], i) => (
              <button
                key={mode}
                type="button"
                aria-pressed={settings.revealMode === mode}
                onClick={() => setSettings({ ...settings, revealMode: mode })}
                className={`type-name text-lg ${i > 0 ? 'border-l-4 border-ink' : ''} ${settings.revealMode === mode ? 'bg-ink text-paper' : 'bg-paper text-ink'}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </section>

      <div className="fixed inset-x-0 bottom-0 z-10">
        <Button size="bar" onClick={() => send({ type: 'start' })} disabled={!ready} className="pad-bottom-safe h-auto min-h-[112px]">
          {status !== 'connected' ? 'Connecting…' : players.length === 0 ? 'Waiting for players' : 'Start'} <ArrowRight />
        </Button>
      </div>
    </main>
  )
}

function Round({ driver }: { driver: ReturnType<typeof useHostDriver> }) {
  const { state, me, send, status } = usePartyRoom()
  const [pending, setPending] = useState<{ round: string; choice: Side } | null>(null)
  if (!state) return null
  const round = state.rounds[state.roundIndex]
  const total = state.rounds.length || state.settings.rounds
  if (!round || !round.a) {
    return (
      <main className="h-dvh grid grid-rows-2">
        <div className="bg-side-a text-ink flex items-end px-6 pb-4"><span className="type-display text-[48px] leading-none">Picking</span></div>
        <div className="bg-side-b text-paper flex items-start gap-4 px-6 pt-4"><span className="type-display text-[48px] leading-none">the pairs</span><Loader2 className="size-10 animate-spin" /></div>
      </main>
    )
  }
  const seated = !!me && state.players.some((p) => p.id === me)
  const myVote = (me && state.votes[me]?.choice) || (pending?.round === round.id ? pending.choice : null)
  const revealed = state.revealed && state.result?.round === state.roundIndex
  const correct = revealed ? state.result!.correctChoice : null
  const myPoints = revealed && me ? state.result!.points[me] ?? 0 : 0
  const voted = Object.keys(state.votes).length
  const last = state.roundIndex + 1 >= total

  const vote = (choice: Side) => {
    if (!seated || myVote || revealed) return
    navigator.vibrate?.(10)
    setPending({ round: round.id, choice })
    send({ type: 'vote', round: state.roundIndex, choice })
  }

  const pane = (side: Side) => {
    const isA = side === 'A'
    const lost = revealed && correct !== side
    return (
      <button
        type="button"
        onClick={() => vote(side)}
        disabled={!seated || !!myVote || revealed}
        aria-label={`Vote ${side}`}
        aria-pressed={myVote === side}
        // On the reveal the real side takes most of the screen and the fake side's field dims,
        // like the TV's split, so a phone with no TV shows the verdict as clearly.
        className={`split-field relative min-h-0 flex items-center gap-3 px-4 py-3 text-left ${
          isA ? `${lost ? 'bg-side-a-tint' : 'bg-side-a'} text-ink` : `${lost ? 'bg-side-b-deep' : 'bg-side-b'} text-paper on-dark`
        }`}
        style={{ flexGrow: revealed ? (lost ? 3 : 7) : 1, flexBasis: 0 }}
      >
        <GamePhoto src={isA ? round.a : round.b} alt={`Photo ${side}`} className={`h-full max-w-[72%] object-contain ${revealed ? (lost ? 'reveal-fake' : 'reveal-real') : ''}`} placeholderClassName="h-full aspect-square max-w-[72%]" />
        <span className="flex flex-col items-start gap-1 ml-auto">
          <span className={`type-display leading-[0.8] ${lost ? 'text-[48px]' : 'text-[72px]'}`}>{side}</span>
          {revealed && (
            <span className={`type-display leading-[0.9] ${lost ? 'text-lg' : 'text-[28px]'}`}>{lost ? 'AI-made.' : 'Real.'}</span>
          )}
          {myVote === side && <span className="type-label text-[13px]">Your pick</span>}
        </span>
      </button>
    )
  }

  return (
    <main className="h-dvh flex flex-col overflow-hidden bg-ink">
      <div className="round-bar flex justify-between items-center gap-3 px-5 shrink-0 bg-ink text-paper on-dark">
        <Label>Round {state.roundIndex + 1}/{total}</Label>
        <Label>{revealed ? (myVote ? (myPoints > 0 ? `+${myPoints} pts` : 'Fooled') : 'The verdict') : `${voted} of ${state.players.length} voted`}</Label>
      </div>
      <div className="flex-1 min-h-0 flex flex-col relative">
        {pane('A')}
        {pane('B')}
        {!revealed && (
          <CountdownRing
            value={driver.timeLeft}
            total={state.settings.timeLimit}
            size={96}
            caption="SEC"
            className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none"
          />
        )}
      </div>
      {revealed && state.result?.credit && (
        <PhotoCreditLine credit={state.result.credit} className="shrink-0 bg-ink text-paper on-dark px-5 pt-2" />
      )}
      <footer className="shrink-0 flex bg-ink text-paper on-dark pad-bottom-safe">
        {revealed ? (
          <Button size="bar" onClick={driver.nextRound}>
            {last ? 'See results' : 'Next round'} <ArrowRight />
          </Button>
        ) : (
          <>
            <Button variant="outline" className="h-[88px] flex-1 text-paper text-lg" onClick={driver.handleSkipPicture} disabled={driver.isReplacing || status !== 'connected'}>
              {driver.isReplacing ? <Loader2 className="animate-spin" /> : <ReplayIcon />} Swap
            </Button>
            <Button className="h-[88px] flex-[2] text-2xl" onClick={driver.revealResult} disabled={status !== 'connected'}>
              Reveal <ArrowRight />
            </Button>
          </>
        )}
      </footer>
    </main>
  )
}

function Results() {
  const held = useRematchHeld()
  const { state, me, send } = usePartyRoom()
  const players = useMemo(
    () => (state ? [...state.players].map((p) => ({ ...p, score: state.scores[p.id] ?? 0 })).sort((a, b) => b.score - a.score) : []),
    [state],
  )
  if (!state) return null
  const { totalVotes, wrongVotes } = state.stats
  const fooled = totalVotes > 0 ? Math.round((wrongVotes / totalVotes) * 100) : null
  const winner = players[0]
  const rank = (score: number) => 1 + players.filter((o) => o.score > score).length
  return (
    <main className="min-h-dvh flex flex-col">
      <section className="playam-top bg-side-a text-ink px-5 pb-8 flex flex-col gap-4">
        <Label className="playam-lane">Real vs AI · Final</Label>
        <h1 className="type-display text-[clamp(52px,17vw,88px)] leading-[0.85] break-words">{(winner?.name ?? 'Nobody').toUpperCase()}</h1>
        <span className="type-display text-[36px] leading-none">{winner ? `Takes it · ${winner.score}` : 'No winner.'}</span>
        {fooled !== null && <Label>{fooled}% fooled by the AI</Label>}
      </section>
      <ol className="flex-1 bg-side-b text-paper on-dark px-5 py-5 flex flex-col">
        {players.map((p) => (
          <li key={p.id} className="flex items-baseline gap-4 border-b-2 border-side-b-line py-3">
            <span className="type-display text-[26px] w-8">{rank(p.score)}</span>
            <span className="type-name text-[24px] truncate">{p.name}{p.id === me ? ' · you' : ''}</span>
            <span className="ml-auto type-label text-base tabular-nums">{p.score} pts</span>
          </li>
        ))}
      </ol>
      <Button size="bar" className="pad-bottom-safe h-auto min-h-[112px]" disabled={held} onClick={() => { send({ type: 'rematch' }); trackGame('game_rematched', { mode: 'multiplayer', players: state?.players.length }) }}>
        Play again <ReplayIcon />
      </Button>
    </main>
  )
}

function Controller({ code, accountName }: { code: string; accountName: string }) {
  const { state, me, online, status, send } = usePartyRoom()
  const [settings, setSettingsState] = useState<Settings>(savedSettings)
  const [name, setNameState] = useState(() => {
    try {
      return localStorage.getItem(NAME_KEY) || accountName
    } catch {
      return accountName
    }
  })
  const setSettings = (s: Settings) => {
    setSettingsState(s)
    store(SETTINGS_KEY, s)
  }
  const setName = (n: string) => {
    setNameState(n)
    store(NAME_KEY, n)
  }
  const isHost = !!state && !!me && state.hostId === me
  const hostedElsewhere = !!state && !!me && !!state.hostId && state.hostId !== me && online.has(state.hostId)
  const driver = useHostDriver(isHost)
  usePlayamRoom(code)

  // Open (or re-open) the room with this phone's settings while it is in the lobby.
  const waiting = !state || state.status === 'waiting' || !state.hostId
  useEffect(() => {
    if (status !== 'connected' || !state || hostedElsewhere || !waiting) return
    send({ type: 'open', settings, playam: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, !!state, hostedElsewhere, waiting, settings.rounds, settings.timeLimit, settings.revealMode, settings.category])

  // Take the host's own seat, under the name in the field (sent again when it changes).
  const seatName = (name.trim() || 'Host').slice(0, 24)
  const seated = state?.players.find((p) => p.id === me)
  const lastJoin = useRef('')
  useEffect(() => {
    if (status !== 'connected' || !isHost || state?.status !== 'waiting') return
    if (seated?.name === seatName || lastJoin.current === `${state.hostId}:${seatName}`) return
    const timer = setTimeout(() => {
      lastJoin.current = `${state.hostId}:${seatName}`
      send({ type: 'join', name: seatName })
    }, 400)
    return () => clearTimeout(timer)
  }, [status, isHost, state?.status, state?.hostId, seated?.name, seatName])

  if (status === 'missing') {
    return (
      <main className="min-h-dvh bg-side-a text-ink flex flex-col justify-center gap-6 px-6">
        <h1 className="type-display text-[52px] leading-[0.9]">This party has ended.</h1>
        <Button variant="ink" size="lg" onClick={() => window.location.replace('/playam')}>
          New party <ArrowRight />
        </Button>
      </main>
    )
  }
  if (hostedElsewhere) {
    return (
      <main className="min-h-dvh bg-side-a text-ink flex flex-col justify-center gap-6 px-6">
        <Label>Party code {code}</Label>
        <h1 className="type-display text-[48px] leading-[0.9]">Another screen is hosting this party.</h1>
        <Button variant="ink" size="lg" onClick={() => window.location.replace('/playam')}>
          New party <ArrowRight />
        </Button>
      </main>
    )
  }
  if (!state || !isHost) {
    return (
      <main className="h-dvh bg-side-b text-paper on-dark flex items-center justify-center gap-4">
        <span className="type-display text-[40px]">Opening</span>
        <Loader2 className="size-10 animate-spin" />
      </main>
    )
  }
  if (state.status === 'waiting') return <Lobby code={code} name={name} setName={setName} settings={settings} setSettings={setSettings} />
  if (state.status === 'playing') return <Round driver={driver} />
  return <Results />
}

export default function HostController({ code }: { code: string }) {
  const account = usePlayamAccount()
  const [hostKey] = useState(hostGuestKey)
  // The ticket carries the Playam account, so connect once the handoff has settled.
  if (!account.loaded) {
    return (
      <main className="h-dvh bg-side-b text-paper on-dark flex items-center justify-center">
        <Loader2 className="size-10 animate-spin" aria-label="Loading" />
      </main>
    )
  }
  return (
    <PartyRoomProvider code={code} guestKey={hostKey}>
      <Controller code={code} accountName={account.name} />
    </PartyRoomProvider>
  )
}
