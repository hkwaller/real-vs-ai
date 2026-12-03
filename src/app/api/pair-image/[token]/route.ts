import { openImage } from '@/lib/roomView'

/**
 * The pictures of the current round, behind sealed tokens (src/lib/roomView.ts), so neither the
 * TV, the phones nor the network log can read from a URL which picture is the real one.
 * Only the game's own Supabase bucket (and the dev fallback) is ever fetched.
 */
function allowed(url: URL): boolean {
  if (url.protocol !== 'https:') return false
  const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL
  if (supabase && url.origin === new URL(supabase).origin && url.pathname.startsWith('/storage/v1/object/public/real-vs-ai/')) return true
  return url.hostname === 'picsum.photos'
}

export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const secret = process.env.PARTY_SECRET
  if (!secret) return new Response('Unavailable', { status: 503 })
  const raw = await openImage(secret, (await params).token)
  let url: URL
  try {
    url = new URL(raw ?? '')
  } catch {
    return new Response('Not found', { status: 404 })
  }
  if (!allowed(url)) return new Response('Not found', { status: 404 })
  const upstream = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(10_000) }).catch(() => null)
  if (!upstream?.ok || !upstream.body) return new Response('Not found', { status: 404 })
  const type = upstream.headers.get('content-type') ?? 'image/jpeg'
  if (!type.startsWith('image/')) return new Response('Not found', { status: 404 })
  return new Response(upstream.body, {
    headers: {
      'Content-Type': type,
      // A token always names the same picture; let browsers and the edge keep it.
      'Cache-Control': 'public, max-age=86400, immutable',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
