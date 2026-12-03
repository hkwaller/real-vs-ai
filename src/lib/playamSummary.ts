import type { GameState } from './partyRoom'

// Same shape as GameSummary in playam-room-policy.ts, declared here because the Worker cannot load
// that Node-only helper. The game-summary route type-checks the two against each other.
export type GameResultPlayer = { name: string; userId: string | null; rank: number; score: number | null; display: string | null; team?: string }
export type GameSummary = {
  completed: boolean
  hostUserId: string | null
  mode: { id: string; label: string }
  language: 'en' | 'no'
  startedAt: number
  endedAt: number
  highlight?: string
  players: GameResultPlayer[]
}

/**
 * Playam game history for one finished room generation. Server only: `accounts` is the Worker's
 * room identity → Playam account map from signed tickets, never anything a client sent.
 * Highest score wins, as on the final standings (GameHost); equal scores share a rank.
 */
export function gameSummary(g: GameState, accounts: Record<string, string>): GameSummary {
  const score = (id: string) => g.scores[id] ?? 0
  const ordered = [...g.players].sort((a, b) => score(b.id) - score(a.id))
  const claimed = new Set<string>()
  const players: GameResultPlayer[] = ordered.slice(0, 32).map((p) => {
    const account = accounts[p.id]
    const userId = account && !claimed.has(account) ? account : null
    if (userId) claimed.add(userId)
    const s = score(p.id)
    return {
      name: (p.name || 'Player').trim().slice(0, 40) || 'Player',
      userId,
      rank: 1 + ordered.filter((o) => score(o.id) > s).length,
      score: s,
      display: `${s} ${s === 1 ? 'pt' : 'pts'}`,
    }
  })
  const rounds = g.rounds.length || g.settings.rounds
  const { totalVotes, wrongVotes } = g.stats
  const fooled = totalVotes > 0 ? Math.round((wrongVotes / totalVotes) * 100) : null
  const endedAt = g.endedAt || Date.now()
  return {
    completed: g.status === 'finished',
    hostUserId: (g.hostId && accounts[g.hostId]) || null,
    mode: { id: 'multiplayer', label: 'Party' },
    language: 'en',
    startedAt: Math.min(g.startedAt || endedAt, endedAt),
    endedAt,
    highlight: [`${rounds} round${rounds === 1 ? '' : 's'}`, fooled === null ? '' : `${fooled}% fooled by the AI`].filter(Boolean).join(' · '),
    players,
  }
}
