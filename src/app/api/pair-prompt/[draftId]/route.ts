import { createClient } from '@supabase/supabase-js'
import { pairDraftId } from '@/lib/pairPrompt'

export async function GET(_request: Request, { params }: { params: Promise<{ draftId: string }> }) {
  const { draftId } = await params
  if (!pairDraftId(`pair_${draftId}.jpg`)) return Response.json({ prompt: null }, { status: 404 })

  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) return Response.json({ prompt: null }, { status: 503 })

  const db = createClient(url, key, { auth: { persistSession: false } })
  const { data: draft, error } = await db.from('real_vs_ai_image_drafts')
    .select('attempt_id').eq('id', draftId).eq('status', 'published').maybeSingle()
  if (error) return Response.json({ prompt: null }, { status: 503 })
  if (!draft?.attempt_id) return Response.json({ prompt: null }, { status: 404 })

  // A library replacement keeps the original pair's filename and photographer credit.
  const { data: replacement, error: replacementError } = await db.from('real_vs_ai_image_drafts')
    .select('id, attempt_id').eq('source', 'upload').eq('status', 'published')
    .like('source_id', `library:pair\\_${draftId}.jpg:%`).order('updated_at', { ascending: false }).limit(1).maybeSingle()
  if (replacementError) return Response.json({ prompt: null }, { status: 503 })
  const current = replacement ?? { id: draftId, attempt_id: draft.attempt_id }
  if (!current.attempt_id) return Response.json({ prompt: null }, { status: 404 })

  const { data: brief } = await db.storage.from('real-vs-ai-drafts').download(`${current.id}/brief-${current.attempt_id}.json`)
  const analysis: { prompt?: unknown } | null = brief ? await brief.text().then(JSON.parse).catch(() => null) : null
  const prompt = typeof analysis?.prompt === 'string' ? analysis.prompt : null
  return Response.json({ prompt }, { status: prompt ? 200 : 404 })
}
