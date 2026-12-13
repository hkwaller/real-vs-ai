import { describe, expect, it } from 'vitest'
import { applyAction, initialRoom, parseAction, type GameState } from '../lib/partyRoom'
import { questionReport } from '../lib/questionStats'
import { sharedView, viewFor } from '../lib/roomView'

// Playam question quality: each photo pair is one question, right = picked the real photo.
const HOST = 'g_host'
const [ADA, BO] = ['g_ada', 'g_bo']
const round = (id: string, file: string) => ({ id, realImageUrl: `https://x.test/real/${file}`, aiImageUrl: `https://x.test/ai/${file}?v=1` })
// 'a' (97) is odd, so B is real; 'b' (98) is even, so A is real.
const ROUNDS = [round('a1', 'fox.jpg'), round('b2', 'tram.jpg')]
const online = new Set([HOST, ADA, BO])

function play(start: GameState, steps: [string, unknown, number][]): GameState {
  return steps.reduce((g, [who, raw, now]) => applyAction(g, who, online, parseAction(raw)!, now), start)
}

function finishedGame(): GameState {
  return play(initialRoom(), [
    [HOST, { type: 'open', settings: { rounds: 2, timeLimit: 15, revealMode: 'instant', category: 'wildlife' } }, 0],
    [ADA, { type: 'join', name: 'Ada' }, 0],
    [BO, { type: 'join', name: 'Bo' }, 0],
    [HOST, { type: 'start' }, 1_000],
    [HOST, { type: 'setRounds', rounds: ROUNDS }, 1_000],
    [ADA, { type: 'vote', round: 0, choice: 'B' }, 2_000], // right, fast
    [BO, { type: 'vote', round: 0, choice: 'A' }, 2_000], // wrong
    [HOST, { type: 'next', round: 0 }, 3_000],
    // The host swaps the second pair before anyone votes: skipped.
    [HOST, { type: 'swap', round: 1, data: round('b3', 'bridge.jpg') }, 3_500],
    [ADA, { type: 'vote', round: 1, choice: 'A' }, 4_000], // right
    [HOST, { type: 'reveal', round: 1 }, 5_000],
    [HOST, { type: 'next', round: 1 }, 6_000],
  ])
}

describe('questionReport', () => {
  it('counts each pair by filename, with skips and the score share', () => {
    const g = finishedGame()
    expect(g.status).toBe('finished')
    const report = questionReport(g, { [HOST]: 'user_host' })!
    expect(report.hostUserId).toBe('user_host')
    expect(report.questions).toEqual([
      { id: 'fox.jpg', text: 'Photo pair fox.jpg', answer: null, category: 'Wildlife', players: 2, answered: 2, correct: 1, score: 0.5 },
      { id: 'tram.jpg', text: 'Photo pair tram.jpg', answer: null, category: 'Wildlife', players: 0, answered: 0, correct: 0, skipped: true },
      { id: 'bridge.jpg', text: 'Photo pair bridge.jpg', answer: null, category: 'Wildlife', players: 2, answered: 1, correct: 1, score: 1 },
    ])
  })

  it('sends nothing before the game has finished, and starts clean on a rematch', () => {
    const g = finishedGame()
    expect(questionReport({ ...g, status: 'playing' }, {})).toBeNull()
    const again = play(g, [[HOST, { type: 'rematch' }, 7_000]])
    expect(again.tally).toEqual([])
  })

  it('never puts the tally in a socket view, since pair files give the answer away', async () => {
    const view = viewFor(await sharedView(finishedGame(), 'secret-secret-secret-secret-1234'), finishedGame(), ADA)
    expect(view).not.toHaveProperty('tally')
    expect(JSON.stringify(view)).not.toContain('fox.jpg')
  })
})
