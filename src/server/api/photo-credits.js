import { createClient } from '@supabase/supabase-js'
import { categoryOf } from '../../lib/pairCategory'

// Public: filename -> photographer for every published Unsplash pair, and filename -> category
// for the pairs that have one. A pair's real and AI images share one filename, so this says
// nothing about which side is real.
let supabase
function init() {
  if (supabase !== undefined) return
  const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  supabase = supabaseUrl && serviceKey ? createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } }) : null
}

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' })
  init()
  if (!supabase) return res.status(500).json({ error: 'Photo credits are unavailable' })
  const credits = {}
  const categories = {}
  const PAGE = 1000
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from('real_vs_ai_image_drafts')
      .select('id, source, photographer, photographer_url, category')
      .eq('status', 'published')
      .order('id')
      .range(from, from + PAGE - 1)
    if (error) {
      console.error('photo-credits:', error.message)
      return res.status(500).json({ error: 'Could not load photo credits' })
    }
    for (const row of data) {
      const category = categoryOf(row.category)
      if (category) categories[`pair_${row.id}.jpg`] = category
      if (row.source === 'unsplash' && row.photographer && row.photographer_url) {
        credits[`pair_${row.id}.jpg`] = { name: row.photographer, url: row.photographer_url }
      }
    }
    if (data.length < PAGE) break
  }
  res.setHeader('Cache-Control', 'public, max-age=300')
  return res.json({ credits, categories })
}
