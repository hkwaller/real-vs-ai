'use client'
// Future monetization boundary: only after the entire session has completed and final results are visible.
// Consult playam-monetization.monetizationBreakReached; no ad SDK or event is invoked here.
import React, { useEffect, useState } from 'react'
import { useParams, useNavigate } from '@/lib/router'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { Button } from '@/components/ui/button'
import PairPrompt from '@/components/PairPrompt'
import Seo from '@/components/Seo'
import { Check, Loader2, ZoomIn, X } from 'lucide-react'
import { ArrowRight, PhotoCreditLine, Wordmark } from '@/components/Brand'
import type { PhotoCredit } from '@/lib/photoCredit'
import { pairDraftId } from '@/lib/pairPrompt'
import { trackGame } from '@/lib/playam-analytics'
import {
  getTodayDate,
  fetchSchedule,
  buildRounds,
  getDailyScores,
  saveDailyScore,
  msUntilMidnight,
  formatCountdown,
  loadPhotoCredits,
  type DailyRound,
  type DailyScore,
  type RoundDetail,
} from '@/lib/dailyChallenge'

type Phase = 'loading' | 'no_challenge' | 'already_done' | 'playing' | 'reveal' | 'finished'

type RoundResult = {
  correct: boolean
  correctChoice: 'A' | 'B'
  points: number
}

// Consecutive completed days ending today (or yesterday if today isn't done).
function computeStreak(): number {
  const scores = getDailyScores()
  let streak = 0
  const d = new Date()
  if (!scores[getTodayDate()]) d.setDate(d.getDate() - 1)
  for (;;) {
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    if (!scores[key]) break
    streak++
    d.setDate(d.getDate() - 1)
  }
  return streak
}

function prettyDate(date: string): string {
  const d = new Date(date + 'T00:00:00')
  if (isNaN(d.getTime())) return date
  return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })
}

const DailyChallenge: React.FC = () => {
  const { date: dateParam } = useParams<{ date?: string }>()
  const navigate = useNavigate()
  const reduceMotion = useReducedMotion()

  const date = dateParam ?? getTodayDate()
  const isToday = date === getTodayDate()

  const seoPath = isToday ? '/daily' : `/daily/${date}`
  const seoTitle = isToday
    ? 'Daily Challenge - Real vs AI'
    : `Daily Challenge · ${date} - Real vs AI`
  const seoDescription =
    'A fresh Real vs AI puzzle every day. Two photos, one is AI-generated - spot the fake in 15 seconds and keep your streak alive.'
  const seo = <Seo title={seoTitle} description={seoDescription} path={seoPath} noindex />

  const [phase, setPhase] = useState<Phase>('loading')
  const [rounds, setRounds] = useState<DailyRound[]>([])
  const [roundIndex, setRoundIndex] = useState(0)
  const [score, setScore] = useState(0)
  const [roundResult, setRoundResult] = useState<RoundResult | null>(null)
  const [roundDetails, setRoundDetails] = useState<RoundDetail[]>([])
  const [existingScore, setExistingScore] = useState<DailyScore | null>(null)
  const [countdown, setCountdown] = useState('')
  const [zoomedImage, setZoomedImage] = useState<string | null>(null)
  const [showReview, setShowReview] = useState(false)

  const currentRound = rounds[roundIndex] ?? null
  const promptDraftId = currentRound && pairDraftId(currentRound.filename)
  const [credits, setCredits] = useState<Record<string, PhotoCredit>>({})
  useEffect(() => {
    let live = true
    loadPhotoCredits().then((c) => live && setCredits(c))
    return () => {
      live = false
    }
  }, [])

  useEffect(() => {
    async function load() {
      const scores = getDailyScores()
      if (scores[date]) {
        setExistingScore(scores[date])
        setPhase('already_done')
        return
      }
      const schedule = await fetchSchedule(isToday ? date : undefined)
      if (!schedule || !schedule[date]) {
        setPhase('no_challenge')
        return
      }
      setRounds(buildRounds(date, schedule[date].images))
      setPhase('playing')
    }
    load()
  }, [date, isToday])

  // Daily play has its own events, never game_*. Past days played from the archive count as `archive`.
  const dailyMode = isToday ? 'daily' : 'archive'
  useEffect(() => {
    if (phase === 'playing' && roundIndex === 0) trackGame('daily_started', { mode: dailyMode, players: 1 }, `daily:${date}`)
  }, [phase, roundIndex, date, dailyMode])

  useEffect(() => {
    if ((phase !== 'already_done' && phase !== 'finished') || !isToday) return
    const tick = () => setCountdown(formatCountdown(msUntilMidnight()))
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [phase, isToday])

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setZoomedImage(null)
    }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [])

  const handleVote = (choice: 'A' | 'B') => {
    if (phase !== 'playing' || !currentRound) return
    const isRealLeft = currentRound.id.charCodeAt(0) % 2 === 0
    const correctChoice: 'A' | 'B' = isRealLeft ? 'A' : 'B'
    const correct = choice === correctChoice
    const points = correct ? 100 : 0

    setRoundResult({ correct, correctChoice, points })
    setScore((s) => s + points)
    setRoundDetails((prev) => [
      ...prev,
      {
        roundId: currentRound.id,
        realImageUrl: currentRound.realImageUrl,
        aiImageUrl: currentRound.aiImageUrl,
        isRealLeft,
        correctChoice,
        playerChoice: choice,
        correct,
        points,
        ...(credits[currentRound.filename] ? { credit: credits[currentRound.filename] } : {}),
      },
    ])
    setPhase('reveal')
  }

  const handleNext = () => {
    const nextIndex = roundIndex + 1
    if (nextIndex >= rounds.length) {
      const result: DailyScore = {
        score,
        maxScore: rounds.length * 100,
        rounds: rounds.length,
        completedAt: new Date().toISOString(),
        roundDetails,
      }
      saveDailyScore(date, result)
      trackGame('daily_completed', { mode: dailyMode, players: 1, rounds: rounds.length }, `daily:${date}`)
      setExistingScore(result)
      setPhase('finished')
    } else {
      setRoundIndex(nextIndex)
      setRoundResult(null)
      setPhase('playing')
    }
  }

  const handleShare = () => {
    const details = existingScore?.roundDetails ?? []
    const correct = details.filter((r) => r.correct).length
    const grid = details.map((r) => (r.correct ? '🟩' : '🟥')).join('')
    const text = `Real vs AI - Daily challenge\n${correct}/${details.length} ${grid}\nCan you beat me? 🤖`
    trackGame('daily_shared', { mode: dailyMode }, `daily-share:${date}`)
    if (navigator.share) navigator.share({ text }).catch(() => {})
    else navigator.clipboard.writeText(text)
  }

  // A full-screen message on the blue field (loading, nothing scheduled).
  const message = (title: string, body?: React.ReactNode, actions?: React.ReactNode) => (
    <main className="min-h-dvh bg-side-b text-paper on-dark flex flex-col">
      {seo}
      <div className="playam-top px-5 md:px-14 pt-6 flex justify-between type-label text-[15px]">
        <a href="/" className="playam-lane hover:underline underline-offset-4">
          <Wordmark className="text-lg" />
        </a>
        <span>Daily · {prettyDate(date)}</span>
      </div>
      <div className="flex-1 flex flex-col justify-center gap-6 px-5 md:px-14 py-12">
        <h1 className="type-display text-[clamp(48px,9vw,120px)] leading-[0.88] tracking-[-0.03em]">{title}</h1>
        {body}
      </div>
      {actions}
    </main>
  )

  // --- Loading ---
  if (phase === 'loading') {
    return message(
      'Loading.',
      <Loader2 className="w-10 h-10 animate-spin motion-reduce:animate-none" strokeWidth={3} aria-label="Loading the daily challenge" />,
    )
  }

  // --- No challenge ---
  if (phase === 'no_challenge') {
    return message(
      'No challenge today.',
      <p className="font-semibold text-xl leading-snug text-on-blue-muted max-w-[34ch]">
        {isToday ? 'Check back soon for a new pair.' : `Nothing was scheduled for ${prettyDate(date)}.`}
      </p>,
      <div className="grid grid-cols-2 shrink-0">
        <Button variant="ink" size="bar" className="text-xl md:text-[26px]" onClick={() => navigate('/daily/archive')}>
          Past challenges <ArrowRight />
        </Button>
        <Button variant="default" size="bar" className="text-xl md:text-[26px]" onClick={() => navigate('/')}>
          Home <ArrowRight />
        </Button>
      </div>,
    )
  }

  // --- Results (already done or just finished) ---
  if ((phase === 'already_done' || phase === 'finished') && existingScore) {
    const details = existingScore.roundDetails ?? []
    const correctCount = details.filter((r) => r.correct).length
    const totalRounds = details.length || existingScore.rounds
    const streak = computeStreak()
    const won = correctCount >= totalRounds / 2
    const verdict =
      correctCount === totalRounds
        ? totalRounds === 1 ? 'You spotted the real photo.' : 'A perfect score. Incredible eye.'
        : won
          ? 'Nice eye. The AI didn’t fool you much today.'
          : 'The AI got you today. Come back tomorrow.'

    return (
      <main className="min-h-dvh bg-ink text-paper on-dark flex flex-col">
        {seo}
        <motion.section
          initial={reduceMotion ? false : { opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.2, 0, 0, 1] }}
          className={`${won ? 'bg-side-a text-ink' : 'bg-side-b text-paper'} playam-top px-5 md:px-14 pt-6 pb-10 md:pb-14`}
        >
          <div className="max-w-[1280px] mx-auto flex flex-col gap-8">
            <div className="flex justify-between gap-4 type-label text-[15px]">
              <a href="/" className="playam-lane hover:underline underline-offset-4">
                <Wordmark className="text-lg" />
              </a>
              <span>Daily · {prettyDate(date)}</span>
            </div>
            <h1 className="type-display text-[clamp(64px,13vw,200px)] leading-[0.82] tracking-[-0.04em]">
              {correctCount} of {totalRounds}.
            </h1>
            <p className="font-semibold text-[clamp(19px,2vw,26px)] leading-snug max-w-[30ch]">{verdict}</p>
            <ol className="flex flex-wrap gap-2" aria-label="Your rounds">
              {details.map((rd, i) => (
                <li
                  key={i}
                  aria-label={rd.correct ? `Round ${i + 1}: right` : `Round ${i + 1}: fooled`}
                  className={`size-14 md:size-16 flex items-center justify-center ${
                    rd.correct ? 'bg-ink text-paper' : won ? 'bg-paper text-ink' : 'bg-side-b-deep text-paper'
                  }`}
                >
                  {rd.correct ? <Check className="size-7" strokeWidth={3.5} /> : <X className="size-7" strokeWidth={3.5} />}
                </li>
              ))}
            </ol>
          </div>
        </motion.section>

        {/* Streak and the next challenge, on ink */}
        <section className="px-5 md:px-14 py-8 md:py-10">
          <div className="max-w-[1280px] mx-auto flex flex-wrap gap-x-14 gap-y-6">
            <div className="flex flex-col gap-1">
              <span className="type-label text-[15px] text-on-ink-muted">Streak</span>
              <span className="type-display text-[clamp(40px,5vw,72px)] leading-[0.9] text-side-a tabular-nums">
                {streak} {streak === 1 ? 'day' : 'days'}
              </span>
            </div>
            {isToday && (
              <div className="flex flex-col gap-1">
                <span className="type-label text-[15px] text-on-ink-muted">Next challenge in</span>
                <span className="type-display text-[clamp(40px,5vw,72px)] leading-[0.9] tabular-nums">{countdown}</span>
              </div>
            )}
          </div>
        </section>

        <div className="grid grid-cols-1 sm:grid-cols-[2fr_1fr_1fr] mt-auto">
          <Button size="bar" className="text-2xl md:text-[30px]" onClick={handleShare}>
            Challenge a friend <ArrowRight />
          </Button>
          <Button variant="secondary" size="bar" className="h-20 sm:h-[112px] text-lg md:text-xl" onClick={() => setShowReview((v) => !v)} aria-expanded={showReview}>
            {showReview ? 'Hide' : totalRounds === 1 ? 'Review the pair' : 'Review rounds'}
          </Button>
          <Button variant="paper" size="bar" className="h-20 sm:h-[112px] text-lg md:text-xl" onClick={() => navigate('/')}>
            Home <ArrowRight />
          </Button>
        </div>

        {/* Review rounds (toggle) */}
        <AnimatePresence>
          {showReview && details.length > 0 && (
            <motion.section
              initial={reduceMotion ? false : { opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
              className="overflow-hidden pad-bottom-safe"
            >
              <div className="max-w-[1280px] mx-auto px-5 md:px-14 pt-8 flex flex-col gap-10">
                {details.map((rd, i) => {
                  const imgA = rd.isRealLeft ? rd.realImageUrl : rd.aiImageUrl
                  const imgB = rd.isRealLeft ? rd.aiImageUrl : rd.realImageUrl
                  return (
                    <article key={rd.roundId} className="flex flex-col gap-3">
                      <div className="flex items-center justify-between type-label text-[15px] border-b-2 border-paper pb-2">
                        <span>{totalRounds === 1 ? 'The pair' : `Round ${i + 1}`}</span>
                        <span className={rd.correct ? 'text-side-a' : 'text-on-ink-muted'}>{rd.correct ? 'Right' : 'Fooled'}</span>
                      </div>
                      <div className="grid grid-cols-2">
                        {(['A', 'B'] as const).map((opt) => (
                          <ResultPhoto
                            key={opt}
                            side={opt}
                            src={opt === 'A' ? imgA : imgB}
                            real={opt === rd.correctChoice}
                            small
                          />
                        ))}
                      </div>
                      <PhotoCreditLine credit={rd.credit} />
                    </article>
                  )
                })}
              </div>
            </motion.section>
          )}
        </AnimatePresence>
      </main>
    )
  }

  if (!currentRound) return null

  const isRealLeft = currentRound.id.charCodeAt(0) % 2 === 0
  const imageA = isRealLeft ? currentRound.realImageUrl : currentRound.aiImageUrl
  const imageB = isRealLeft ? currentRound.aiImageUrl : currentRound.realImageUrl
  const streak = computeStreak()
  const revealed = phase === 'reveal' && !!roundResult
  const aWins = roundResult?.correctChoice === 'A'

  // progress squares state
  const squares = rounds.map((_, i) => {
    if (i < roundDetails.length) return roundDetails[i].correct ? 'correct' : 'wrong'
    if (i === roundIndex) return 'current'
    return 'upcoming'
  })

  // One side of the split: its field, the question or verdict, the photo and the vote bar.
  const field = (side: 'A' | 'B') => {
    const isA = side === 'A'
    const url = isA ? imageA : imageB
    const wins = revealed && (isA ? aWins : !aWins)
    const loses = revealed && !wins
    const ground = isA
      ? `${loses ? 'bg-side-a-tint' : 'bg-side-a'} text-ink`
      : `${loses ? 'bg-side-b-deep' : 'bg-side-b'} text-paper on-dark`
    const heading = revealed
      ? wins ? `${side} was real.` : 'AI-made.'
      : isA ? 'Which one’s' : 'real?'
    return (
      <section
        className={`split-field ${ground} flex flex-col min-h-0 min-w-0 overflow-hidden`}
        style={{ flexGrow: revealed ? (wins ? 7 : 3) : 1, flexBasis: 0 }}
      >
        <div
          className={`flex-1 min-h-0 flex flex-col gap-3 md:gap-5 px-5 md:px-[clamp(20px,3.5vw,56px)] pt-4 md:pt-8 pb-4 ${
            isA ? 'md:items-end' : 'md:items-start'
          }`}
        >
          <div className={`flex items-end justify-between gap-4 w-full ${isA ? 'md:flex-row-reverse' : ''}`}>
            <h2
              className={`type-display leading-[0.9] tracking-[-0.02em] ${isA ? 'md:text-right' : ''} ${
                revealed
                  ? wins
                    ? 'text-[clamp(30px,8vw,48px)] md:text-[clamp(44px,5.5vw,96px)]'
                    : 'whitespace-nowrap text-[clamp(22px,6vw,32px)] md:text-[clamp(26px,2.4vw,44px)]'
                  : 'text-[clamp(24px,6.5vw,36px)] md:text-[clamp(36px,4vw,64px)]'
              }`}
            >
              {heading}
            </h2>
            <span className="type-display text-[clamp(44px,12vw,64px)] md:text-[clamp(72px,7vw,120px)] leading-[0.75] shrink-0" aria-hidden="true">
              {side}
            </span>
          </div>
          <div className={`relative flex-1 min-h-0 w-full flex items-start ${isA ? 'md:justify-end' : ''}`}>
            {/* eslint-disable-next-line @next/next/no-img-element -- storage URLs, sized by the field */}
            <img
              src={url}
              alt={`Photo ${side}`}
              onClick={() => setZoomedImage(url)}
              className={`max-h-full max-w-full object-contain cursor-zoom-in ${
                revealed ? (wins ? 'reveal-real' : `reveal-fake ${isA ? 'origin-top-right' : 'origin-top-left'}`) : ''
              }`}
            />
            {!revealed && (
              <button
                type="button"
                onClick={() => setZoomedImage(url)}
                aria-label={`Zoom photo ${side}`}
                className={`absolute top-0 left-0 ${isA ? 'md:left-auto md:right-0' : ''} size-11 flex items-center justify-center bg-ink text-paper hover:brightness-[1.3] transition-[filter] cursor-zoom-in`}
              >
                <ZoomIn className="size-5" strokeWidth={3} />
              </button>
            )}
          </div>
        </div>
        {!revealed && (
          <button
            type="button"
            onClick={() => handleVote(side)}
            className={`vote-bar group shrink-0 h-16 md:h-[96px] px-5 md:px-[clamp(20px,3.5vw,56px)] flex items-center justify-between gap-4 type-display text-xl md:text-[clamp(22px,2vw,32px)] cursor-pointer ${
              isA ? 'bg-ink text-paper' : 'bg-paper text-side-b'
            }`}
          >
            {side} is real
            <ArrowRight className="transition-transform duration-200 ease-out group-hover:translate-x-1.5 motion-reduce:transition-none" />
          </button>
        )}
      </section>
    )
  }

  return (
    <main className="h-dvh flex flex-col overflow-hidden bg-ink">
      {seo}
      {/* Ink bar: where you are in today's challenge */}
      <div className="round-bar playam-top shrink-0 flex items-center justify-between gap-3 px-5 md:px-14 bg-ink text-paper on-dark type-label text-[13px] md:text-[15px]">
        <span className="playam-lane">Daily · {prettyDate(date)}</span>
        {rounds.length > 1 && (
          <ol className="flex items-center gap-1.5" aria-label={`Round ${roundIndex + 1} of ${rounds.length}`}>
            {squares.map((s, i) => (
              <li
                key={i}
                className={`size-3.5 md:size-4 ${
                  s === 'correct'
                    ? 'bg-side-a'
                    : s === 'wrong'
                      ? 'bg-paper/30'
                      : s === 'current'
                        ? 'border-[3px] border-paper'
                        : 'border-2 border-paper/30'
                }`}
              />
            ))}
          </ol>
        )}
        <span className="text-right">
          {streak > 0 ? `${streak}-day streak` : rounds.length > 1 ? `Round ${roundIndex + 1}/${rounds.length}` : 'Spot the fake'}
        </span>
      </div>

      {/* The split: stacked on phones, side by side from md up */}
      <div className="flex-1 min-h-0 flex flex-col md:flex-row">
        {field('A')}
        {field('B')}
      </div>

      {/* The verdict band */}
      {revealed && roundResult && (
        <motion.div
          initial={reduceMotion ? false : { y: '100%' }}
          animate={{ y: 0 }}
          transition={{ duration: 0.3, ease: [0.2, 0, 0, 1] }}
          className="shrink-0 bg-ink text-paper on-dark"
        >
          <div className="flex flex-col md:flex-row md:items-stretch">
            <div className="flex-1 flex flex-col gap-2 px-5 md:px-14 py-4 md:py-5 min-w-0">
              <div className="flex items-baseline gap-4">
                <span className="type-display text-[clamp(32px,6vw,56px)] leading-[0.9]">
                  {roundResult.correct ? 'Nailed it.' : 'Fooled.'}
                </span>
                <span className={`type-display text-[clamp(24px,4vw,40px)] leading-[0.9] ${roundResult.correct ? 'text-side-a' : 'text-on-ink-muted'}`}>
                  +{roundResult.points}
                </span>
              </div>
              <PhotoCreditLine credit={credits[currentRound.filename]} />
              {promptDraftId && <PairPrompt key={promptDraftId} draftId={promptDraftId} />}
            </div>
            <Button size="bar" className="md:w-auto md:min-w-[380px] h-20 md:h-auto md:min-h-[112px] text-2xl md:text-[30px] pad-bottom-safe md:pb-0" onClick={handleNext}>
              {roundIndex + 1 < rounds.length ? 'Next round' : 'See results'}
              <ArrowRight />
            </Button>
          </div>
        </motion.div>
      )}

      {/* Lightbox */}
      <AnimatePresence>
        {zoomedImage && (
          <motion.div
            key="lightbox"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-ink p-4"
            onClick={() => setZoomedImage(null)}
          >
            <motion.div
              initial={reduceMotion ? false : { scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className="relative max-w-5xl w-full"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                onClick={() => setZoomedImage(null)}
                aria-label="Close"
                className="absolute -top-3 -right-3 z-10 w-11 h-11 flex items-center justify-center bg-paper text-ink hover:brightness-[0.92] transition-[filter] cursor-pointer"
              >
                <X className="w-5 h-5" strokeWidth={3} />
              </button>
              {/* eslint-disable-next-line @next/next/no-img-element -- storage URL */}
              <img src={zoomedImage} alt="Zoomed photo" className="w-full max-h-[88vh] object-contain" />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  )
}

/** A photo in the review list: on its side's field, framed or drained like the live reveal. */
function ResultPhoto({ side, src, real, small }: { side: 'A' | 'B'; src: string; real: boolean; small?: boolean }) {
  const field = side === 'A' ? (real ? 'bg-side-a' : 'bg-side-a-tint') : real ? 'bg-side-b' : 'bg-side-b-deep'
  return (
    <div className={`${field} relative ${small ? 'p-3 md:p-5' : 'p-5'} flex items-center justify-center`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- storage URLs */}
      <img src={src} alt={`Photo ${side}`} className={`w-full aspect-[4/3] object-cover ${real ? 'reveal-real' : 'reveal-fake'}`} />
    </div>
  )
}

export default DailyChallenge
