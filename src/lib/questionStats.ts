// Question quality counts for Playam (playam/docs/ANALYTICS.md "Question quality"). Bundled into the room Worker:
// pure, relative imports only. Each photo pair is one "question": right means the player picked the real photo.
import { PAIR_CATEGORIES } from './pairCategory'
import type { GameState } from './partyRoom'
import type { QuestionReport, QuestionStat } from './playam-questions'

const LABEL = new Map<string, string>(PAIR_CATEGORIES.map((c) => [c.id, c.label]))

/** Every pair of a finished game from the room's tally, or null before the game has finished. */
export function questionReport(g: GameState, accounts: Record<string, string>): QuestionReport | null {
  if (g.status !== 'finished' || !g.tally?.length) return null
  const category = g.settings.category !== 'all' ? (LABEL.get(g.settings.category) ?? null) : null
  const byFile = new Map<string, QuestionStat & { shares: number }>()
  for (const t of g.tally) {
    if (!t.file) continue
    const q = byFile.get(t.file)
    // A pair can come back after a swap: a shown round wins over a skipped one.
    if (q && !q.skipped) continue
    byFile.set(t.file, {
      id: t.file.slice(0, 120), text: `Photo pair ${t.file}`.slice(0, 200), answer: null, category,
      players: Math.min(32, t.players), answered: Math.min(32, t.answered), correct: Math.min(32, t.correct),
      ...(t.skipped ? { skipped: true } : {}), shares: t.pointShare,
    })
  }
  const questions = [...byFile.values()].slice(0, 100).map(({ shares, ...q }) =>
    q.answered && !q.skipped ? { ...q, score: Math.min(1, Math.max(0, shares / q.answered)) } : q)
  return questions.length ? { hostUserId: (g.hostId && accounts[g.hostId]) || null, questions } : null
}
