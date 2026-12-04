'use client'
/**
 * What the screen that hosts a room does, apart from drawing it: picks the image pairs once a
 * game starts, reveals when the clock runs out or everyone has voted, and moves on. Used by the
 * web big screen (GameHost) and the Playam host phone (HostController); the TV never runs it.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { usePartyRoom } from '@/hooks/usePartyRoom'
import { getImageUrls, loadPhotoCredits } from '@/lib/dailyChallenge'
import { supabase } from '@/lib/supabase'
import type { RoundData } from '@/lib/partyRoom'
import type { PhotoCredit } from '@/lib/photoCredit'

async function listFolder(folder: 'real' | 'ai'): Promise<string[]> {
  const names: string[] = []
  const PAGE = 1000
  for (let offset = 0; ; offset += PAGE) {
    const { data, error } = await supabase.storage.from('real-vs-ai').list(folder, { limit: PAGE, offset })
    if (error || !data) break
    for (const f of data) {
      if (!f.name.startsWith('.') && f.name !== '.emptyFolderPlaceholder') names.push(f.name)
    }
    if (data.length < PAGE) break
  }
  return names
}

/** Filenames present in both real/ and ai/, so a half-uploaded pair never reaches a game. */
async function listPairedFilenames(): Promise<string[]> {
  const [real, ai] = await Promise.all([listFolder('real'), listFolder('ai')])
  const aiSet = new Set(ai)
  return real.filter((name) => aiSet.has(name))
}

function roundFor(name: string, credits: Record<string, PhotoCredit>): RoundData {
  const { realUrl, aiUrl } = getImageUrls(name)
  const credit = credits[name]
  return { id: crypto.randomUUID(), realImageUrl: realUrl, aiImageUrl: aiUrl, ...(credit ? { credit } : {}) }
}

/** Seconds left in the round on the server's clock (the Worker scores from the same clock). */
function useRoundClock(startedAt: number, limit: number, offset: number, live: boolean): number {
  const compute = () => (startedAt ? Math.max(0, Math.ceil(limit - (Date.now() + offset - startedAt) / 1000)) : limit)
  const [left, setLeft] = useState(compute)
  useEffect(() => {
    setLeft(compute())
    if (!live) return
    const interval = setInterval(() => setLeft(compute()), 250)
    return () => clearInterval(interval)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startedAt, limit, offset, live])
  return left
}

export function useHostDriver(isHost: boolean) {
  const { state, online, status, send, clockOffset } = usePartyRoom()
  const [isReplacing, setIsReplacing] = useState(false)
  const initRunningRef = useRef(false)
  // Pictures this screen picked, so a swap prefers one not shown yet.
  const usedNamesRef = useRef<Set<string>>(new Set())
  const revealResultRef = useRef<() => void>(() => {})

  const roundsStorage = state?.rounds ?? null
  const currentRoundIndex = state?.roundIndex ?? 0
  const gameStatus = state?.status
  const settings = state?.settings ?? null
  const showResult = state?.revealed ?? false
  const currentRound = roundsStorage?.[currentRoundIndex] ?? null

  const fetchReplacementImage = async (): Promise<RoundData | null> => {
    const [validFiles, credits] = await Promise.all([listPairedFilenames(), loadPhotoCredits()])
    if (validFiles.length === 0) return null

    const available = validFiles.filter((name) => !usedNamesRef.current.has(name))
    const pool = available.length > 0 ? available : validFiles

    const name = pool[Math.floor(Math.random() * pool.length)]
    usedNamesRef.current.add(name)
    return roundFor(name, credits)
  }

  const handleSkipPicture = async () => {
    setIsReplacing(true)
    const round = currentRoundIndex
    const newRound = await fetchReplacementImage()
    if (newRound) send({ type: 'swap', round, data: newRound })
    setIsReplacing(false)
  }

  const generateRoundsAsync = async (count: number): Promise<RoundData[]> => {
    const [validFiles, credits] = await Promise.all([listPairedFilenames(), loadPhotoCredits()])

    if (validFiles.length > 0) {
      const today = new Date().toISOString().split('T')[0]
      const history = JSON.parse(
        localStorage.getItem('real_vs_ai_shown_images') || '{"date": "", "images": []}',
      )

      let availableFiles = validFiles
      if (history.date === today) {
        availableFiles = validFiles.filter((name) => !history.images.includes(name))
      }

      if (availableFiles.length < count) {
        availableFiles = validFiles
      }

      const shuffled = availableFiles.sort(() => 0.5 - Math.random())
      const selected = []
      for (let i = 0; i < count; i++) {
        selected.push(shuffled[i % shuffled.length])
      }

      let hist = history
      if (hist.date !== today) hist = { date: today, images: [] }
      hist.images = [...new Set([...hist.images, ...selected])]
      usedNamesRef.current = new Set(selected)
      localStorage.setItem('real_vs_ai_shown_images', JSON.stringify(hist))

      return selected.map((name) => roundFor(name, credits))
    }
    return Array.from({ length: count }).map((_, i) => ({
      id: crypto.randomUUID(),
      realImageUrl: `https://picsum.photos/seed/real${i}/800/600`,
      aiImageUrl: `https://picsum.photos/seed/ai${i}/800/600?blur=2`,
    }))
  }

  // The game has started (here or from the boss's phone) but has no pairs yet:
  // this screen picks them and hands them to the room.
  const needsRounds = isHost && status === 'connected' && gameStatus === 'playing' && roundsStorage?.length === 0
  useEffect(() => {
    if (!needsRounds || !settings || initRunningRef.current) return
    initRunningRef.current = true
    generateRoundsAsync(settings.rounds)
      .then((rounds) => send({ type: 'setRounds', rounds }))
      .finally(() => {
        initRunningRef.current = false
      })
  }, [needsRounds])

  const timeLeft = useRoundClock(state?.roundStartedAt ?? 0, settings?.timeLimit ?? 15, clockOffset, !!currentRound && !showResult)

  // Everyone still connected has voted (the server also checks this on each vote).
  useEffect(() => {
    if (!isHost || !state || showResult || !currentRound) return
    const present = state.players.filter((p) => online.has(p.id) || state.votes[p.id])
    if (present.length > 0 && present.every((p) => state.votes[p.id])) {
      const timeout = setTimeout(() => revealResultRef.current(), 500)
      return () => clearTimeout(timeout)
    }
  }, [state, online, showResult, currentRound])

  useEffect(() => {
    if (!isHost || !currentRound || showResult || timeLeft > 0) return
    // Ask the server clock itself: on a new round's first render `timeLeft` can still be the
    // last round's 0, which would reveal the new pair at once.
    const startedAt = state?.roundStartedAt ?? 0
    const limit = settings?.timeLimit ?? 15
    if (!startedAt || Date.now() + clockOffset - startedAt < limit * 1000) return
    // Re-runs on reconnect, so a reveal sent while the socket was down is retried.
    revealResultRef.current()
  }, [isHost, timeLeft, showResult, currentRound?.id, status])

  // The server scores the round from its own clock; carrying the round index makes
  // a repeat (timer + Space + all-voted) harmless.
  const revealResult = () => {
    if (!isHost || showResult || !currentRound) return
    send({ type: 'reveal', round: currentRoundIndex })
  }
  useLayoutEffect(() => {
    revealResultRef.current = revealResult
  })

  const nextRound = () => {
    if (isHost) send({ type: 'next', round: currentRoundIndex })
  }

  return { timeLeft, revealResult, nextRound, handleSkipPicture, isReplacing }
}
