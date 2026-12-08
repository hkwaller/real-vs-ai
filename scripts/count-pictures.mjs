// Counts the image pairs in the game at build time, for the landing page's brag line.
// A pair counts when its filename is in both real/ and ai/ of the public `real-vs-ai` bucket, the
// same rule the game uses when it picks rounds (src/lib/dailyChallenge.ts listPairedFilenames).
// Writes src/generated/picture-count.json. If Supabase can't be reached, the committed file stays
// as it is and the build goes on: the number is a brag, never a reason to fail a deploy.
// Run by scripts/cf-build.mjs; by hand: `node scripts/count-pictures.mjs` with the NEXT_PUBLIC_
// Supabase values in the environment.
import { readFileSync, writeFileSync } from 'node:fs'

const out = new URL('../src/generated/picture-count.json', import.meta.url)
const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
const BUCKET = 'real-vs-ai'
const PAGE = 1000

async function listFolder(folder) {
  const names = []
  for (let offset = 0; ; offset += PAGE) {
    const res = await fetch(`${url}/storage/v1/object/list/${BUCKET}`, {
      method: 'POST',
      headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ prefix: folder, limit: PAGE, offset, sortBy: { column: 'name', order: 'asc' } }),
      signal: AbortSignal.timeout(15_000),
    })
    if (!res.ok) throw new Error(`${folder}/: HTTP ${res.status}`)
    const page = await res.json()
    for (const f of page) if (f.id && !f.name.startsWith('.')) names.push(f.name)
    if (page.length < PAGE) break
  }
  return names
}

function previous() {
  try {
    return JSON.parse(readFileSync(out, 'utf8'))
  } catch {
    return null
  }
}

try {
  if (!url || !key) throw new Error('NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY not set')
  const [real, ai] = await Promise.all([listFolder('real'), listFolder('ai')])
  const aiSet = new Set(ai)
  const pairs = real.filter((name) => aiSet.has(name)).length
  if (pairs === 0) throw new Error('found no pairs')
  writeFileSync(out, JSON.stringify({ pairs, countedAt: new Date().toISOString().slice(0, 10) }, null, 2) + '\n')
  console.log(`Picture count: ${pairs} pairs (${pairs * 2} pictures)`)
} catch (err) {
  const kept = previous()
  console.warn(`Picture count: could not count (${err.message}); keeping ${kept ? `${kept.pairs} pairs from ${kept.countedAt}` : 'nothing'}`)
}
