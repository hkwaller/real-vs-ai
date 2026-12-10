import { expect, it } from 'vitest'
import { applyAction, correctChoiceOf, initialRoom, parseAction, type GameState } from '../lib/partyRoom'
import { openImage, sharedView, viewFor } from '../lib/roomView'

const secret = 'party-secret'
const round = (id: string) => ({ id, realImageUrl: `https://p.supabase.co/storage/v1/object/public/real-vs-ai/real/${id}.jpg`, aiImageUrl: `https://p.supabase.co/storage/v1/object/public/real-vs-ai/ai/${id}.jpg` })

function playing(revealMode: 'instant' | 'after_round' = 'instant'): GameState {
  return {
    ...initialRoom(),
    hostId: 'g_host',
    status: 'playing',
    settings: { rounds: 3, timeLimit: 15, revealMode, category: 'all' },
    players: [{ id: 'g_a', name: 'A' }, { id: 'g_b', name: 'B' }],
    rounds: [round('a1'), round('b2'), round('c3')],
    votes: { g_a: { choice: 'A', remaining: 10 } },
    roundStartedAt: 1,
  }
}

it('sends no image URL, round id or future round that gives the answer away', async () => {
  const g = playing()
  const view = viewFor(await sharedView(g, secret), g, null)
  const wire = JSON.stringify(view)
  expect(wire).not.toMatch(/\/real\/|\/ai\/|supabase/)
  for (const r of g.rounds) expect(wire).not.toContain(`"${r.id}"`)
  expect(view.rounds).toHaveLength(3)
  expect(view.rounds[1]).toMatchObject({ a: '', b: '' })
  expect(view.rounds[0].a).toMatch(/^\/api\/pair-image\//)
  // `/real/` is longer than `/ai/`: the tokens must not show it.
  expect(view.rounds[0].a.length).toBe(view.rounds[0].b.length)
})

it('seals each side so only the server can tell which picture is real', async () => {
  const g = playing()
  const view = viewFor(await sharedView(g, secret), g, null)
  const realIsA = correctChoiceOf(g.rounds[0]) === 'A'
  const a = await openImage(secret, view.rounds[0].a.split('/').pop()!)
  expect(a).toBe(realIsA ? g.rounds[0].realImageUrl : g.rounds[0].aiImageUrl)
  expect(await openImage('other-secret', view.rounds[0].a.split('/').pop()!)).toBeNull()
  // Stable across pushes, so the picture doesn't reload.
  expect((await sharedView(g, secret)).rounds[0].a).toBe(view.rounds[0].a)
})

it('hides other votes until the reveal in "after the round" mode, but never your own', async () => {
  const g = playing('after_round')
  const shared = await sharedView(g, secret)
  expect(viewFor(shared, g, null).votes.g_a.choice).toBeNull()
  expect(viewFor(shared, g, 'g_b').votes.g_a.choice).toBeNull()
  expect(viewFor(shared, g, 'g_a').votes.g_a.choice).toBe('A')
  const revealed = applyAction(g, 'g_host', new Set(), { type: 'reveal', round: 0 }, 2)
  expect(viewFor(await sharedView(revealed, secret), revealed, null).votes.g_a.choice).toBe('A')
})

it('lets the Playam host take a seat, and stamps start and end times', () => {
  let g: GameState = { ...initialRoom(), hostId: 'g_host' }
  g = applyAction(g, 'g_host', new Set(['g_host']), { type: 'join', name: 'Hannah' }, 0)
  expect(g.players).toEqual([{ id: 'g_host', name: 'Hannah' }])
  g = applyAction(g, 'g_host', new Set(['g_host']), { type: 'start' }, 5000)
  expect(g.startedAt).toBe(5000)
  g = applyAction(g, 'g_host', new Set(['g_host']), { type: 'setRounds', rounds: [round('x1')] }, 5100)
  g = applyAction(g, 'g_host', new Set(['g_host']), { type: 'reveal', round: 0 }, 6000)
  g = applyAction(g, 'g_host', new Set(['g_host']), { type: 'next', round: 0 }, 7000)
  expect(g).toMatchObject({ status: 'finished', endedAt: 7000 })
})

it("shows an Unsplash photographer's credit only after the reveal", async () => {
  const credit = { name: 'Ada Lens', url: 'https://unsplash.com/@ada?utm_source=real_vs_ai&utm_medium=referral' }
  const g = playing()
  g.rounds[0] = { ...g.rounds[0], credit }
  expect(JSON.stringify(viewFor(await sharedView(g, secret), g, null))).not.toContain('Ada Lens')
  const revealed = applyAction(g, 'g_host', new Set(), { type: 'reveal', round: 0 }, 2)
  expect(viewFor(await sharedView(revealed, secret), revealed, null).result?.credit).toEqual(credit)
  const next = applyAction(revealed, 'g_host', new Set(), { type: 'next', round: 0 }, 3)
  expect(next.result).toBeNull()
})

it('sends the prompt lookup only to players who voted and only after the reveal', async () => {
  const draftId = '1984663b-63ab-462a-909d-1166d5ad71bd'
  const g = playing()
  g.rounds[0] = { ...round(`pair_${draftId}`), id: 'round-a' }
  const before = await sharedView(g, secret)
  expect(JSON.stringify(viewFor(before, g, 'g_a'))).not.toContain(draftId)

  const revealed = applyAction(g, 'g_host', new Set(), { type: 'reveal', round: 0 }, 2)
  const after = await sharedView(revealed, secret)
  expect(viewFor(after, revealed, 'g_a').result?.promptDraftId).toBe(draftId)
  expect(viewFor(after, revealed, 'g_b').result?.promptDraftId).toBeUndefined()
  expect(viewFor(after, revealed, null).result?.promptDraftId).toBeUndefined()
  expect(after.result?.correctChoice).toBe(correctChoiceOf(g.rounds[0]))
})

it('keeps a credit only when it links to Unsplash', () => {
  const base = round('a1')
  const parse = (credit: unknown) => parseAction({ type: 'swap', round: 0, data: { ...base, credit } })
  expect(parse({ name: 'Ada', url: 'https://unsplash.com/@ada' })).toMatchObject({ data: { credit: { name: 'Ada' } } })
  expect(parse({ name: 'Ada', url: 'https://evil.example/@ada' })).toEqual({ type: 'swap', round: 0, data: base })
  expect(parse({ name: '  ', url: 'https://unsplash.com/@ada' })).toEqual({ type: 'swap', round: 0, data: base })
})
