import { describe, expect, it } from 'vitest'
import { applyAction, correctChoiceOf, initialRoom, parseAction, pointsFor, type Action, type GameState } from '../lib/partyRoom'

// A whole game through the room reducer, the way the Worker runs it: a host screen and three phones.
const HOST = 'g_host'
const [ADA, BO, CY] = ['g_ada', 'g_bo', 'g_cy']
const round = (id: string) => ({ id, realImageUrl: `https://x.test/real/${id}.jpg`, aiImageUrl: `https://x.test/ai/${id}.jpg` })
// 'a' (97) is odd, so B is real; 'b' (98) is even, so A is real.
const ROUNDS = [round('a1'), round('b2')]

/** Applies actions in order through parseAction, as the Worker does with socket messages. */
function play(start: GameState, online: Set<string>, steps: [string, unknown, number][]): GameState {
  return steps.reduce((g, [who, raw, now]) => {
    const action = parseAction(raw)
    if (!action) throw new Error(`refused by parseAction: ${JSON.stringify(raw)}`)
    return applyAction(g, who, online, action, now)
  }, start)
}

const everyone = new Set([HOST, ADA, BO, CY])

function lobby(online = everyone): GameState {
  return play(initialRoom(), online, [
    [HOST, { type: 'open', settings: { rounds: 2, timeLimit: 15, revealMode: 'instant', category: 'all' } }, 0],
    [ADA, { type: 'join', name: 'Ada' }, 0],
    [BO, { type: 'join', name: 'Bo' }, 0],
    [CY, { type: 'join', name: 'Cy' }, 0],
  ])
}

function started(online = everyone): GameState {
  return play(lobby(online), online, [
    [HOST, { type: 'start' }, 1_000],
    [HOST, { type: 'setRounds', rounds: ROUNDS }, 1_000],
  ])
}

describe('a full game: host and three phones', () => {
  it('scores by speed, reveals when everyone has voted, and finishes after the last round', () => {
    expect(correctChoiceOf(ROUNDS[0])).toBe('B')
    expect(correctChoiceOf(ROUNDS[1])).toBe('A')
    let g = started()
    expect(g.status).toBe('playing')
    expect(g.players.map((p) => p.name)).toEqual(['Ada', 'Bo', 'Cy'])

    // Round 1: Ada right at once, Bo right late, Cy wrong.
    g = play(g, everyone, [
      [ADA, { type: 'vote', round: 0, choice: 'B' }, 2_000],
      [BO, { type: 'vote', round: 0, choice: 'B' }, 12_000],
    ])
    expect(g.revealed).toBe(false)
    g = play(g, everyone, [[CY, { type: 'vote', round: 0, choice: 'A' }, 13_000]])
    expect(g.revealed).toBe(true)
    expect(g.result?.correctChoice).toBe('B')
    expect(g.result?.points).toEqual({ [ADA]: 100, [BO]: pointsFor(4, 15), [CY]: 0 })
    expect(g.stats).toEqual({ totalVotes: 3, wrongVotes: 1 })

    // Round 2: the host reveals before Cy votes; Cy gets nothing for the round.
    g = play(g, everyone, [
      [HOST, { type: 'next', round: 0 }, 20_000],
      [ADA, { type: 'vote', round: 1, choice: 'B' }, 21_000],
      [BO, { type: 'vote', round: 1, choice: 'A' }, 22_000],
      [HOST, { type: 'reveal', round: 1 }, 30_000],
    ])
    expect(g.result?.points).toEqual({ [ADA]: 0, [BO]: 100 })
    expect(g.scores).toEqual({ [ADA]: 100, [BO]: pointsFor(4, 15) + 100, [CY]: 0 })

    g = play(g, everyone, [[HOST, { type: 'next', round: 1 }, 40_000]])
    expect(g.status).toBe('finished')
    expect(g.endedAt).toBe(40_000)

    // Rematch keeps the players and clears the scores.
    g = play(g, everyone, [[HOST, { type: 'rematch' }, 50_000]])
    expect(g.status).toBe('waiting')
    expect(g.players).toHaveLength(3)
    expect(g.scores).toEqual({ [ADA]: 0, [BO]: 0, [CY]: 0 })
  })

  it('does not wait for a phone that dropped off', () => {
    const online = new Set([HOST, ADA, BO])
    let g = started(online)
    g = play(g, online, [
      [ADA, { type: 'vote', round: 0, choice: 'B' }, 2_000],
      [BO, { type: 'vote', round: 0, choice: 'A' }, 3_000],
    ])
    expect(g.revealed).toBe(true)
  })
})

describe('who may do what', () => {
  const refused = (g: GameState, who: string, action: Action, now = 5_000) =>
    expect(applyAction(g, who, everyone, action, now)).toBe(g)

  it('only the host or the boss drives the game', () => {
    const g = lobby()
    refused(g, ADA, { type: 'start' })
    const withBoss = applyAction(g, HOST, everyone, { type: 'setBoss', playerId: ADA }, 0)
    expect(applyAction(withBoss, ADA, everyone, { type: 'start' }, 1_000).status).toBe('playing')
    refused(withBoss, ADA, { type: 'setBoss', playerId: BO })
  })

  it('only the host picks the pairs, once', () => {
    const g = applyAction(lobby(), HOST, everyone, { type: 'start' }, 1_000)
    refused(g, ADA, { type: 'setRounds', rounds: ROUNDS })
    const set = applyAction(g, HOST, everyone, { type: 'setRounds', rounds: ROUNDS }, 1_000)
    refused(set, HOST, { type: 'setRounds', rounds: [round('c3')] })
  })

  it('one vote per phone, for the current round, before the reveal', () => {
    const g = applyAction(started(), ADA, everyone, { type: 'vote', round: 0, choice: 'B' }, 2_000)
    refused(g, ADA, { type: 'vote', round: 0, choice: 'A' })
    refused(g, BO, { type: 'vote', round: 1, choice: 'A' })
    refused(g, 'g_stranger', { type: 'vote', round: 0, choice: 'B' })
    const revealed = applyAction(g, HOST, everyone, { type: 'reveal', round: 0 }, 3_000)
    refused(revealed, BO, { type: 'vote', round: 0, choice: 'B' })
  })

  it('never skips a round unscored', () => {
    refused(started(), HOST, { type: 'next', round: 0 })
  })

  it('a kicked phone stays out', () => {
    const g = applyAction(lobby(), HOST, everyone, { type: 'kick', playerId: CY }, 0)
    expect(g.players.map((p) => p.id)).toEqual([ADA, BO])
    refused(g, CY, { type: 'join', name: 'Cy again' })
    refused(lobby(), ADA, { type: 'kick', playerId: BO })
  })

  it('a second screen cannot take over a room whose host is still connected', () => {
    refused(lobby(), 'g_other', { type: 'open', settings: { rounds: 5, timeLimit: 15, revealMode: 'instant', category: 'all' } })
    const taken = applyAction(lobby(), 'g_other', new Set(['g_other']), { type: 'open', settings: { rounds: 5, timeLimit: 15, revealMode: 'instant', category: 'all' } }, 0)
    expect(taken.hostId).toBe('g_other')
    expect(taken.players).toEqual([])
  })
})

describe('parseAction cleans socket input', () => {
  it('refuses garbage and clamps settings', () => {
    expect(parseAction(null)).toBeNull()
    expect(parseAction({ type: 'vote', round: -1, choice: 'A' })).toBeNull()
    expect(parseAction({ type: 'vote', round: 0, choice: 'C' })).toBeNull()
    expect(parseAction({ type: 'setRounds', rounds: [{ id: 'x', realImageUrl: 'javascript:alert(1)', aiImageUrl: 'https://x.test/a.jpg' }] })).toBeNull()
    expect(parseAction({ type: 'open', settings: { rounds: 999, timeLimit: 1 } })).toEqual({
      type: 'open',
      settings: { rounds: 50, timeLimit: 5, revealMode: 'instant', category: 'all' },
      playam: false,
    })
  })
})
