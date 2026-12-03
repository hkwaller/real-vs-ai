import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { POST } from '../app/api/playam/room-policy/route'

const secret = 's'.repeat(64)
const fetchMock = vi.fn()
const call = (key = secret, gameSession = 'gen-1', extra = {}) => POST(new Request('https://rvai.example/api/playam/room-policy', {
  method: 'POST', headers: { 'Content-Type': 'application/json', 'x-playam-service': key },
  body: JSON.stringify({ room: 'KXQT', gameSession, ...extra }),
}))
const worker = (state: object, status = 200) => fetchMock.mockResolvedValue(new Response(JSON.stringify(state), { status }))

beforeEach(() => {
  vi.stubEnv('PLAYAM_GAME_SECRET', secret)
  vi.stubEnv('PARTY_SECRET', 'party')
  vi.stubEnv('NEXT_PUBLIC_PARTY_HOST', 'localhost:2221')
  vi.stubGlobal('fetch', fetchMock)
  worker({ gameSession: 'gen-1', completed: true, hostAccount: 'user_host' })
})
afterEach(() => { vi.clearAllMocks(); vi.unstubAllEnvs(); vi.unstubAllGlobals() })

it('requires the game service key before reading the room', async () => {
  expect((await call('x'.repeat(64))).status).toBe(403)
  expect(fetchMock).not.toHaveBeenCalled()
})

it('reads the Worker with PARTY_SECRET and reports server-side completion and host account, ignoring client claims', async () => {
  const r = await call(secret, 'gen-1', { userId: 'attacker', completed: true })
  expect(r.status).toBe(200)
  expect(await r.json()).toEqual({ protocol: 2, gameId: 'real-vs-ai', gameSession: 'gen-1', completed: true, userId: 'user_host' })
  const [url, init] = fetchMock.mock.calls[0]
  expect(String(url)).toBe('http://localhost:2221/parties/room/KXQT')
  expect(init.headers['x-party-secret']).toBe('party')
  worker({ gameSession: 'gen-1', completed: false, hostAccount: null })
  expect(await (await call()).json()).toMatchObject({ completed: false, userId: null })
})

it('refuses another room generation, a bad room code and an unreachable Worker', async () => {
  expect((await call(secret, 'gen-0')).status).toBe(404)
  const bad = await POST(new Request('https://rvai.example/api/playam/room-policy', {
    method: 'POST', headers: { 'x-playam-service': secret }, body: JSON.stringify({ room: '../x', gameSession: 'gen-1' }) }))
  expect(bad.status).toBe(404)
  worker({}, 403)
  expect((await call()).status).toBe(404)
})
