import { afterEach, expect, it, vi } from 'vitest'
import { createClient } from '@supabase/supabase-js'
import { GET } from '../app/api/pair-prompt/[draftId]/route'

vi.mock('@supabase/supabase-js', () => ({ createClient: vi.fn() }))

const draftId = '1984663b-63ab-462a-909d-1166d5ad71bd'
const endpoint = `https://example.test/api/pair-prompt/${draftId}`

function useDrafts(published: boolean, replacement?: { id: string; attempt_id: string }) {
  vi.stubEnv('SUPABASE_URL', 'https://example.test')
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'service-key')
  const query = {
    select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(),
    like: vi.fn().mockReturnThis(), order: vi.fn().mockReturnThis(), limit: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn()
      .mockResolvedValueOnce({ data: published ? { attempt_id: 'original' } : null })
      .mockResolvedValueOnce({ data: replacement ?? null }),
  }
  const download = vi.fn()
  vi.mocked(createClient).mockReturnValue({
    from: () => query,
    storage: { from: () => ({ download }) },
  } as unknown as ReturnType<typeof createClient>)
  return { query, download }
}

afterEach(() => vi.unstubAllEnvs())

it('does not open prompt storage for an unpublished draft', async () => {
  const { query, download } = useDrafts(false)
  const response = await GET(new Request(endpoint), { params: Promise.resolve({ draftId }) })
  expect(response.status).toBe(404)
  expect(query.eq).toHaveBeenCalledWith('status', 'published')
  expect(download).not.toHaveBeenCalled()
})

it('returns the exact prompt of the current published candidate', async () => {
  const { download } = useDrafts(true, { id: 'replacement', attempt_id: 'current' })
  const prompt = 'Photograph the lake.\n\nKeep the horizon low.'
  download.mockResolvedValue({ data: new Blob([JSON.stringify({ prompt })]) })
  const response = await GET(new Request(endpoint), { params: Promise.resolve({ draftId }) })
  expect(response.status).toBe(200)
  expect(await response.json()).toEqual({ prompt })
  expect(download).toHaveBeenCalledWith('replacement/brief-current.json')
})
