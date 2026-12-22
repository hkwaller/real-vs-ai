'use client'
import React, { useEffect, useLayoutEffect, useRef, useState, useMemo } from 'react'
import { useParams, useNavigate } from '@/lib/router'
import { excluded, trackGame } from '@/lib/playam-analytics'
import { reportQuestions } from '@/lib/playam-questions'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { ArrowRight, NameBlock, PhotoCreditLine, ReplayIcon, Wordmark } from '@/components/Brand'
import CountdownRing from '@/components/CountdownRing'
import { GamePhoto } from '@/components/GamePhoto'
import { useHostDriver } from '@/hooks/useHostDriver'
import { useRematchHeld } from '@/hooks/useRematchHeld'
import { Users, UserX, X, Loader2 } from 'lucide-react'
import { PartyRoomProvider, hostGuestKey, usePartyRoom } from '@/hooks/usePartyRoom'
import type { PublicRound } from '@/lib/roomView'

/**
 * The big screen. `readOnly` is the Playam TV (and a paired computer): it draws the same room
 * from a display socket and never acts, times or navigates.
 */
export const GameHostContent: React.FC<{ code: string; readOnly?: boolean }> = ({ code, readOnly = false }) => {
  const held = useRematchHeld()
  const navigate = useNavigate()
  const [showPlayersModal, setShowPlayersModal] = useState(false)
  const [confirmKickId, setConfirmKickId] = useState<string | null>(null)

  const { state, online, me, status, send, clockOffset } = usePartyRoom()
  const isHost = !readOnly && !!state && !!me && state.hostId === me

  const roundsStorage = state?.rounds ?? null
  const currentRoundIndex = state?.roundIndex ?? 0
  const gameStatus = state?.status
  const settings = state?.settings ?? null
  const storedPlayers = state?.players ?? null
  const bossPlayerId = state?.bossId ?? null
  const showResult = state?.revealed ?? false

  const currentRound: PublicRound | null = roundsStorage?.[currentRoundIndex] ?? null

  const votes = useMemo(() => {
    const map: Record<string, 'A' | 'B'> = {}
    for (const [pid, v] of Object.entries(state?.votes ?? {})) if (v.choice) map[pid] = v.choice
    return map
  }, [state?.votes])

  const { timeLeft, revealResult, nextRound, handleSkipPicture, isReplacing } = useHostDriver(isHost)

  const players = state
    ? state.players.map((p) => ({ ...p, score: state.scores[p.id] ?? 0 })).sort((a, b) => b.score - a.score)
    : []

  // Back in the lobby state (a reload after "Play again"): go to the lobby.
  useEffect(() => {
    if (isHost && gameStatus === 'waiting') {
      navigate(`/lobby/${code}`, { state: settings ?? undefined, replace: true })
    }
  }, [isHost, gameStatus])

  const revealResultRef = useRef<() => void>(() => {})
  useEffect(() => {
    if (readOnly) return
    const handler = (e: KeyboardEvent) => {
      if (e.code === 'Space') revealResultRef.current()
    }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [readOnly])

  // Analytics: play began (created → started is the lobby drop-off). Once per game generation.
  useEffect(() => {
    if (readOnly || !isHost || gameStatus !== 'playing' || !state?.gameSession) return
    trackGame('game_started', { mode: 'multiplayer', players: players.length, length: settings?.rounds }, `${code}:${state.gameSession}`)
    if (settings?.revealMode) trackGame('feature_used', { feature: `reveal-${settings.revealMode}` }, `${code}:${state.gameSession}:reveal`)
    // Count the players once, when the game starts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readOnly, isHost, gameStatus, state?.gameSession, code])

  // History save when the game ends.
  useEffect(() => {
    if (readOnly || gameStatus !== 'finished') return
    if (isHost && state?.gameSession) {
      trackGame('game_completed', { mode: 'multiplayer', players: players.length, rounds: state.roundIndex + 1 }, `${code}:${state.gameSession}`)
      // Playam question quality: the room Worker counts each pair of this game; this only names the room.
      if (code) reportQuestions(code, state.gameSession, excluded)
    }
    if (players.length > 0) {
      const history = JSON.parse(localStorage.getItem('real_vs_ai_history') || '[]')
      if (!history.some((h: { gameId: string }) => h.gameId === code)) {
        history.push({ date: new Date().toISOString(), gameId: code, players })
        localStorage.setItem('real_vs_ai_history', JSON.stringify(history))
      }
    }
  }, [gameStatus])

  useLayoutEffect(() => {
    revealResultRef.current = revealResult
  })

  // The TV sizes everything in design pixels of a 1920x1080 screen (`--px`, index.css), so it
  // looks the same at 720p, 1080p and 4K. The host's own big screen keeps its responsive classes.
  const tv = readOnly
  const u = (n: number) => `calc(${n} * var(--px))`
  const S = (style: React.CSSProperties) => (tv ? style : undefined)

  const handleKickPlayer = (id: string) => {
    send({ type: 'kick', playerId: id })
    setConfirmKickId(null)
  }


  if (!readOnly && state && me && state.hostId && !isHost) {
    return (
      <main className="min-h-dvh bg-side-a text-ink px-6 md:px-14 py-10 flex flex-col justify-center gap-8">
        <span className="type-label text-[clamp(14px,1.3vw,20px)]">Party code {code}</span>
        <h1 className="type-display text-[clamp(44px,6vw,96px)] leading-[0.9]">Another screen is hosting this party.</h1>
        <div>
          <Button variant="ink" size="lg" onClick={() => navigate('/')}>
            Back home <ArrowRight />
          </Button>
        </div>
      </main>
    )
  }

  // Loading state
  if (!gameStatus || !currentRound) {
    return (
      <main className="h-dvh grid grid-cols-2">
        <div className="bg-side-a text-ink flex items-center justify-end px-14">
          <span className="type-display text-[clamp(40px,5vw,76px)] leading-none">Setting up</span>
        </div>
        <div className="bg-side-b text-paper flex items-center gap-6 px-14">
          <span className="type-display text-[clamp(40px,5vw,76px)] leading-none">the party</span>
          <Loader2 className="size-12 animate-spin" strokeWidth={3} aria-label="Loading" />
        </div>
      </main>
    )
  }

  // Game over: final standings
  if (gameStatus === 'finished') {
    const winner = players[0]
    const rest = players.slice(1, 9)
    const { totalVotes, wrongVotes } = state?.stats ?? { totalVotes: 0, wrongVotes: 0 }
    const fooledPct = totalVotes > 0 ? Math.round((wrongVotes / totalVotes) * 100) : null
    const winnerName = (winner?.name ?? 'Nobody').toUpperCase()
    // Fit names up to 12 characters across the orange field.
    const winnerSize = tv
      ? u(Math.min(200, (62 / Math.max(winnerName.length, 4)) * 19.2))
      : `clamp(72px, ${Math.min(13, 62 / Math.max(winnerName.length, 4))}vw, 200px)`

    return (
      <main
        className={`min-h-dvh lg:h-dvh grid grid-cols-1 lg:grid-cols-[minmax(0,13fr)_minmax(0,7fr)] grid-rows-[auto_auto_auto] lg:grid-rows-[minmax(0,1fr)_112px] overflow-hidden ${tv ? 'tv' : ''}`}
        style={S({ height: '100dvh', gridTemplateColumns: 'minmax(0,13fr) minmax(0,7fr)', gridTemplateRows: `minmax(0,1fr) ${u(112)}` })}
      >
        <section
          className="bg-side-a text-ink px-6 md:px-14 pt-10 pb-11 flex flex-col justify-between gap-10 min-w-0"
          style={S({ padding: `${u(40)} ${u(56)} ${u(44)}`, gap: u(40) })}
        >
          <div className="flex justify-between type-label text-[clamp(14px,1.3vw,20px)]" style={S({ fontSize: u(22) })}>
            <span>Real vs AI · Final</span>
            <span>Winner</span>
          </div>
          <div className="flex flex-col gap-4 min-w-0">
            <h1 className="type-display leading-[0.8] tracking-[-0.04em] break-words" style={{ fontSize: winnerSize }}>
              {winnerName}
            </h1>
            <span className="type-display text-[clamp(44px,5.5vw,88px)] leading-[0.9]" style={S({ fontSize: u(88) })}>
              {winner ? 'Takes it.' : 'No winner.'}
            </span>
          </div>
          {winner && (
            <div className="flex items-baseline gap-5">
              <span className="type-display text-[clamp(44px,4.5vw,72px)] leading-none tabular-nums" style={S({ fontSize: u(72) })}>
                {winner.score}
              </span>
              <span className="type-label text-[clamp(16px,1.4vw,22px)]" style={S({ fontSize: u(24) })}>Points</span>
            </div>
          )}
        </section>

        <section
          className="bg-side-b text-paper px-6 md:px-12 pt-10 pb-8 flex flex-col gap-3.5 min-h-0 on-dark"
          style={S({ padding: `${u(40)} ${u(48)} ${u(32)}`, gap: u(14) })}
        >
          <span className="type-label text-[clamp(14px,1.3vw,20px)]" style={S({ fontSize: u(22) })}>Standings</span>
          <ol className="flex flex-col overflow-y-auto">
            {rest.map((p, i) => {
              const big = i < 2
              return (
                <li
                  key={p.id}
                  className={`flex items-baseline gap-[18px] border-b-2 border-side-b-line ${big ? 'py-3.5' : 'py-2.5'}`}
                  style={S({ gap: u(18), paddingBlock: u(big ? 14 : 10) })}
                >
                  <span
                    className={`type-display leading-none w-12 ${big ? 'text-[clamp(30px,2.8vw,44px)]' : 'text-[clamp(20px,1.6vw,26px)]'}`}
                    style={S({ fontSize: u(big ? 44 : 30), width: u(56) })}
                  >
                    {i + 2}
                  </span>
                  <span
                    className={`type-name leading-none truncate ${big ? 'text-[clamp(30px,2.8vw,44px)]' : 'text-[clamp(20px,1.6vw,26px)]'}`}
                    style={S({ fontSize: u(big ? 44 : 30) })}
                  >
                    {p.name}
                  </span>
                  <span className="ml-auto type-label text-lg tabular-nums shrink-0" style={S({ fontSize: u(22) })}>{p.score} pts</span>
                </li>
              )
            })}
            {rest.length === 0 && (
              <li className="font-medium text-lg text-on-blue-muted py-3" style={S({ fontSize: u(22) })}>Only one player this time.</li>
            )}
          </ol>
        </section>

        <footer className="lg:col-span-2 bg-ink text-paper flex flex-col sm:flex-row sm:items-center on-dark">
          <span className="flex-1 type-label text-[clamp(16px,1.3vw,20px)] px-6 md:px-14 py-6 sm:py-0" style={S({ fontSize: u(24), paddingInline: u(56) })}>
            {settings?.rounds ?? roundsStorage?.length ?? 0} rounds · {players.length} {players.length === 1 ? 'player' : 'players'}
            {fooledPct !== null && (
              <>
                {' · '}
                <span className="text-side-a">{fooledPct}% fooled by the AI</span>
              </>
            )}
          </span>
          {!readOnly && (<>
          <Button variant="paper" className="h-[112px] px-10 text-[28px] rounded-none" onClick={() => navigate('/')}>
            Back home
          </Button>
          <Button
            className="h-[112px] px-11 text-[28px]"
            disabled={held}
            onClick={() => {
              send({ type: 'rematch' })
              trackGame('game_rematched', { mode: 'multiplayer', players: players.length })
              navigate(`/lobby/${code}`, {
                state: {
                  rounds: settings?.rounds ?? 10,
                  timeLimit: settings?.timeLimit ?? 15,
                  revealMode: settings?.revealMode ?? 'instant',
                },
              })
            }}
          >
            Play again <ReplayIcon />
          </Button>
          </>)}
        </footer>
      </main>
    )
  }

  // Which side was real arrives with the reveal; before it, the screen doesn't know either.
  const correctChoice = state?.revealed && state.result?.round === currentRoundIndex ? state.result.correctChoice : null
  const credit = correctChoice ? state?.result?.credit : undefined
  const leftImage = currentRound.a
  const rightImage = currentRound.b

  const totalPlayers = storedPlayers?.length ?? 0
  // Count every vote, also those whose choice stays hidden until the reveal.
  const votedCount = Object.keys(state?.votes ?? {}).length
  const correctCount = Object.values(votes).filter((v) => v === correctChoice).length
  const totalRounds = roundsStorage?.length ?? settings?.rounds ?? 0

  const playerLookup = new Map(
    (storedPlayers ?? []).map((p) => [p.id, { ...p, score: state?.scores[p.id] ?? 0 }]),
  )

  const liveVotesVisible = settings?.revealMode === 'instant'
  const bossName = bossPlayerId ? (playerLookup.get(bossPlayerId)?.name ?? null) : null
  const votersFor = (side: 'A' | 'B') =>
    Object.entries(votes)
      .filter(([, choice]) => choice === side)
      .map(([pid]) => playerLookup.get(pid))
      .filter((p): p is NonNullable<typeof p> => Boolean(p))

  const ManagePlayers = (
    <Dialog open={showPlayersModal} onOpenChange={setShowPlayersModal}>
      <DialogTrigger asChild>
        <Button variant="outline" size="icon" aria-label="Manage players" className="text-paper">
          <Users strokeWidth={2.5} />
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Players</DialogTitle>
        </DialogHeader>
        <ul className="flex flex-col border-t-4 border-ink">
          {players.length === 0 && (
            <li className="font-medium text-text-muted py-4">No players yet.</li>
          )}
          {players.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-3 border-b-2 border-ink py-2.5">
              <div className="flex flex-col min-w-0">
                <span className="type-name text-xl truncate">{p.name}</span>
                <span className="type-label text-sm text-text-muted">{p.score} pts</span>
              </div>
              {confirmKickId === p.id ? (
                <div className="flex items-center gap-2 shrink-0">
                  <Button variant="ink" size="sm" onClick={() => handleKickPlayer(p.id)}>
                    Remove
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-11 w-11"
                    aria-label="Keep player"
                    onClick={() => setConfirmKickId(null)}
                  >
                    <X strokeWidth={3} />
                  </Button>
                </div>
              ) : (
                <Button
                  variant="outline"
                  size="icon"
                  className="h-11 w-11 shrink-0"
                  aria-label={`Remove ${p.name}`}
                  onClick={() => setConfirmKickId(p.id)}
                >
                  <UserX strokeWidth={2.5} />
                </Button>
              )}
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  )

  // Round and reveal share one tree, so the split can slide from 50/50 to 70/30.
  const revealed = showResult
  const aWins = correctChoice === 'A'
  const growA = revealed ? (aWins ? 7 : 3) : 1
  const growB = revealed ? (aWins ? 3 : 7) : 1
  const fieldA = revealed && !aWins ? 'bg-side-a-tint' : 'bg-side-a'
  const fieldB = revealed && aWins ? 'bg-side-b-deep' : 'bg-side-b'
  const fieldPad = 'px-[clamp(20px,3.5vw,56px)] pt-[clamp(20px,2.5vw,40px)] pb-[clamp(16px,2vw,32px)]'
  const verdictSize = 'text-[clamp(26px,8vw,48px)] md:text-[clamp(48px,6.5vw,104px)] leading-[0.9] tracking-[-0.03em]'
  const loserSize = 'text-[clamp(18px,5vw,32px)] md:text-[clamp(32px,3.5vw,56px)] leading-[0.95]'
  const headlineSize = 'text-[clamp(24px,7vw,40px)] md:text-[clamp(40px,4.75vw,76px)] leading-[0.95] tracking-[-0.02em]'
  const letterSize = 'text-[clamp(48px,14vw,90px)] md:text-[clamp(90px,9.4vw,150px)] leading-[0.78]'

  // TV headline sizes: the question, then the verdict (88) and the loser's label (48).
  const tvHeadline = (wins: boolean) => u(revealed ? (wins ? 88 : 48) : 64)

  const voteMeta = (side: 'A' | 'B') => {
    const n = Object.values(votes).filter((v) => v === side).length
    if (revealed) {
      const real = side === correctChoice
      return real ? `${n} got it` : `${n} fooled`
    }
    return liveVotesVisible ? `${n} ${n === 1 ? 'vote' : 'votes'}` : ''
  }

  const voterRow = (side: 'A' | 'B', onBlue: boolean) => {
    if (!revealed && !liveVotesVisible) return null
    const voters = votersFor(side)
    if (voters.length === 0) return null
    return (
      <ul className={`flex flex-wrap gap-2 ${side === 'A' ? 'justify-end' : 'justify-start'}`}>
        {voters.slice(0, 10).map((p) => (
          <li key={p.id}>
            <NameBlock name={p.name} tone={onBlue ? 'paper' : 'ink'} small style={S({ height: u(44), paddingInline: u(14), fontSize: u(22) })} />
          </li>
        ))}
        {voters.length > 10 && (
          <li className="type-label text-lg self-center" style={S({ fontSize: u(22) })}>+{voters.length - 10}</li>
        )}
      </ul>
    )
  }

  return (
    <main className={`h-dvh flex flex-col overflow-hidden ${tv ? 'tv' : ''}`}>
      <div className="flex-1 flex min-h-0 relative">
        {/* A */}
        <section
          className={`split-field ${fieldA} text-ink ${fieldPad} flex flex-col items-end gap-[clamp(12px,1.6vw,24px)] overflow-hidden`}
          style={{ flexGrow: growA, flexBasis: 0, ...S({ padding: `${u(32)} ${u(80)} ${u(24)} ${u(40)}`, gap: u(16) }) }}
        >
          <div className="w-full flex justify-between type-label text-[clamp(14px,1.3vw,20px)]" style={S({ fontSize: u(22) })}>
            <Wordmark className="max-sm:hidden text-[clamp(14px,1.3vw,20px)] tracking-[0.02em]" style={S({ fontSize: u(22) })} />
            <span className="ml-auto text-right">
              Round {currentRoundIndex + 1}/{totalRounds}
              {revealed ? ' · The verdict' : ''}
            </span>
          </div>
          <h1 className={`type-display text-right ${revealed ? (aWins ? verdictSize : loserSize) : headlineSize}`} style={S({ fontSize: tvHeadline(aWins) })}>
            {revealed ? (aWins ? 'A was real.' : 'AI-made.') : (
              <>
                Which one&apos;s
                <span className="sr-only"> real?</span>
              </>
            )}
          </h1>
          <div className={`flex-1 min-h-0 w-full flex justify-end items-start ${tv ? 'photo-stage' : ''}`}>
            <GamePhoto
              fill={tv}
              src={leftImage}
              alt="Photo A"
              className={`max-h-full max-w-full object-contain ${revealed ? (aWins ? 'reveal-real' : 'reveal-fake origin-top-right') : ''}`}
              placeholderClassName="h-full aspect-square max-w-full"
            />
          </div>
          {revealed && aWins && <PhotoCreditLine credit={credit} className="text-right text-[clamp(13px,1vw,16px)]" style={S({ fontSize: u(18) })} />}
          <div className="w-full flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
            <div className="flex flex-col gap-2 min-w-0">
              <span className="type-label text-[clamp(14px,1.3vw,20px)]" style={S({ fontSize: u(22) })}>{voteMeta('A')}</span>
              {voterRow('A', false)}
            </div>
            <span className={`type-display ${letterSize}`} style={S({ fontSize: u(112) })} aria-hidden="true">
              A
            </span>
          </div>
        </section>

        {/* B */}
        <section
          className={`split-field ${fieldB} text-paper on-dark ${fieldPad} flex flex-col items-start gap-[clamp(12px,1.6vw,24px)] overflow-hidden`}
          style={{ flexGrow: growB, flexBasis: 0, ...S({ padding: `${u(32)} ${u(40)} ${u(24)} ${u(80)}`, gap: u(16) }) }}
        >
          <div className="w-full flex justify-between type-label text-[clamp(14px,1.3vw,20px)]" style={S({ fontSize: u(22) })}>
            <span>
              {revealed ? `${correctCount} of ${totalPlayers} got it` : `${votedCount} of ${totalPlayers} voted`}
            </span>
            <span className="max-sm:hidden">{liveVotesVisible ? 'Live votes' : 'Votes after the round'}</span>
          </div>
          <span
            aria-hidden={!revealed}
            className={`type-display ${revealed ? (aWins ? loserSize : verdictSize) : headlineSize}`}
            style={S({ fontSize: tvHeadline(!aWins) })}
          >
            {revealed ? (aWins ? 'AI-made.' : 'B was real.') : 'Real?'}
          </span>
          <div className={`flex-1 min-h-0 w-full flex justify-start items-start ${tv ? 'photo-stage' : ''}`}>
            <GamePhoto
              fill={tv}
              src={rightImage}
              alt="Photo B"
              className={`max-h-full max-w-full object-contain ${revealed ? (aWins ? 'reveal-fake origin-top-left' : 'reveal-real') : ''}`}
              placeholderClassName="h-full aspect-square max-w-full"
            />
          </div>
          {revealed && !aWins && <PhotoCreditLine credit={credit} className="text-[clamp(13px,1vw,16px)]" style={S({ fontSize: u(18) })} />}
          <div className="w-full flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
            <span className={`type-display ${letterSize}`} style={S({ fontSize: u(112) })} aria-hidden="true">
              B
            </span>
            <div className="flex flex-col items-end gap-2 min-w-0">
              <span className="type-label text-[clamp(14px,1.3vw,20px)]" style={S({ fontSize: u(22) })}>{voteMeta('B')}</span>
              {voterRow('B', true)}
            </div>
          </div>
        </section>

        {!revealed && (
          <CountdownRing
            value={timeLeft}
            total={settings?.timeLimit ?? 15}
            size={tv ? 128 : 156}
            scale={tv ? 'var(--px)' : undefined}
            caption="SEC"
            className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none ${tv ? '' : 'max-lg:scale-75'}`}
          />
        )}
      </div>

      {/* Ink band: host controls during the round, standings on the reveal */}
      <footer className="h-[112px] shrink-0 bg-ink text-paper flex items-center on-dark" style={S({ height: u(96) })}>
        {revealed ? (
          <>
            <ol className="flex-1 grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-4 px-[clamp(16px,3.5vw,56px)] min-w-0" style={S({ gap: u(16), paddingInline: u(40) })}>
              {players.slice(0, 5).map((p, i) => (
                <li key={p.id} className={`flex items-baseline gap-3.5 min-w-0 ${i > 2 ? 'max-lg:hidden' : ''} ${i > 0 ? 'max-sm:hidden' : ''}`}>
                  <span className={`type-display text-[34px] leading-none ${i === 0 ? 'text-side-a' : ''}`} style={S({ fontSize: u(40) })}>{i + 1}</span>
                  <span className="flex flex-col gap-0.5 min-w-0">
                    <span className="type-name text-lg sm:text-2xl leading-none truncate" style={S({ fontSize: u(28) })}>{p.name}</span>
                    <span className="font-semibold text-base text-on-ink-muted tabular-nums" style={S({ fontSize: u(20) })}>{p.score} pts</span>
                  </span>
                </li>
              ))}
            </ol>
            {bossName && (
              <span className="hidden xl:block type-label text-sm text-on-ink-muted px-4 max-w-[220px]" style={S({ display: 'block', fontSize: u(18), maxWidth: u(260) })}>
                {bossName} can move on too
              </span>
            )}
            {!readOnly && (
              <Button className="h-[112px] px-6 sm:px-11 text-[clamp(20px,2vw,30px)]" onClick={nextRound}>
                {currentRoundIndex + 1 >= totalRounds ? 'See results' : 'Next round'} <ArrowRight />
              </Button>
            )}
          </>
        ) : (
          <>
            <div className="flex-1 flex items-center gap-6 px-[clamp(16px,3.5vw,56px)] min-w-0" style={S({ gap: u(24), paddingInline: u(40) })}>
              <div className="max-sm:hidden flex gap-1.5" aria-label={`Round ${currentRoundIndex + 1} of ${totalRounds}`}>
                {Array.from({ length: totalRounds }).map((_, idx) => (
                  <span
                    key={idx}
                    style={S({ width: u(14), height: u(14) })}
                    className={`h-3 w-3 ${
                      idx < currentRoundIndex
                        ? 'bg-paper'
                        : idx === currentRoundIndex
                          ? 'bg-side-a'
                          : 'border-2 border-on-ink-muted'
                    }`}
                  />
                ))}
              </div>
              <span className={`type-label text-[clamp(14px,1.3vw,20px)] truncate ${bossName ? '' : 'max-sm:hidden'}`} style={S({ fontSize: u(24) })}>
                {bossName ? `${bossName} is the boss` : readOnly ? `Party code ${code}` : 'Space reveals early'}
              </span>
            </div>
            {!readOnly && <div className="flex items-center gap-3 shrink-0 pr-[clamp(16px,3.5vw,56px)]">
              {ManagePlayers}
              <Button variant="outline" className="text-paper h-12 text-base px-4" onClick={handleSkipPicture} disabled={isReplacing}>
                {isReplacing ? <Loader2 className="animate-spin" /> : <ReplayIcon />}
                Swap pair
              </Button>
              {settings?.revealMode === 'after_round' && (
                <Button className="h-12 text-base px-5" onClick={() => revealResult()}>
                  Reveal
                </Button>
              )}
            </div>}
          </>
        )}
      </footer>
      {/* No banner on the active round view - never advertise during answering. */}
    </main>
  )
}

const GameHost: React.FC = () => {
  const { code } = useParams<{ code: string }>()
  const [hostKey] = useState(hostGuestKey)

  if (!code) return null

  return (
    <PartyRoomProvider code={code} guestKey={hostKey}>
      <GameHostContent code={code} />
    </PartyRoomProvider>
  )
}

export default GameHost
