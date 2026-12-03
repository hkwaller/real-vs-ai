import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { POST } from '../app/api/playam/game-summary/route'
import { gameSummary } from '../lib/playamSummary'
import { initialRoom, type GameState } from '../lib/partyRoom'

const secret = 's'.repeat(64)
const fetchMock = vi.fn()
const call = (key = secret, gameSession = 'gen-1') =>
  POST(new Request('https://rvai.example/api/playam/game-summary', {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'x-playam-service': key },
    body: JSON.stringify({ room: 'KXQT', gameSession }),
  }))

function finished(): GameState {
  return {
    ...initialRoom(),
    hostId: 'g_host',
    status: 'finished',
    players: [{ id: 'g_host', name: 'Hannah' }, { id: 'g_a', name: 'Ali' }, { id: 'g_b', name: 'Bo' }, { id: 'g_c', name: 'Cy' }],
    scores: { g_host: 180, g_a: 250, g_b: 180, g_c: 0 },
    rounds: Array.from({ length: 5 }, (_, i) => ({ id: `r${i}`, realImageUrl: 'https://x/real/a.jpg', aiImageUrl: 'https://x/ai/a.jpg' })),
    stats: { totalVotes: 20, wrongVotes: 5 },
    gameSession: 'gen-1',
    startedAt: 1000,
    endedAt: 61_000,
  }
}

beforeEach(() => {
  vi.stubEnv('PLAYAM_GAME_SECRET', secret)
  vi.stubEnv('PARTY_SECRET', 'party')
  vi.stubEnv('NEXT_PUBLIC_PARTY_HOST', 'localhost:2221')
  vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => { vi.clearAllMocks(); vi.unstubAllEnvs(); vi.unstubAllGlobals() })

it('ranks by score with shared ranks for ties, and puts accounts only on their own players', () => {
  const s = gameSummary(finished(), { g_host: 'user_host', g_b: 'user_b' })
  expect(s.players.map((p) => [p.name, p.rank, p.score, p.userId])).toEqual([
    ['Ali', 1, 250, null],
    ['Hannah', 2, 180, 'user_host'],
    ['Bo', 2, 180, 'user_b'],
    ['Cy', 4, 0, null],
  ])
  expect(s).toMatchObject({ completed: true, hostUserId: 'user_host', mode: { id: 'multiplayer', label: 'Party' }, startedAt: 1000, endedAt: 61_000, highlight: '5 rounds · 25% fooled by the AI' })
})

it('requires the service key before reading the room', async () => {
  expect((await call('x'.repeat(64))).status).toBe(403)
  expect(fetchMock).not.toHaveBeenCalled()
})

it('returns the Worker summary for this generation only, and nothing for an unfinished room', async () => {
  const summary = gameSummary(finished(), { g_host: 'user_host' })
  fetchMock.mockImplementation(async () => new Response(JSON.stringify({ gameSession: 'gen-1', summary })))
  const r = await call()
  expect(r.status).toBe(200)
  expect((await r.json()).players[0]).toMatchObject({ name: 'Ali', rank: 1 })
  expect((await call(secret, 'gen-0')).status).toBe(404)
  fetchMock.mockImplementation(async () => new Response(JSON.stringify({ gameSession: 'gen-1', summary: null })))
  expect((await call()).status).toBe(404)
})
