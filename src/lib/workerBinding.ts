// Server only. Service bindings for server-to-server calls when the site runs on Cloudflare (OpenNext).

type Fetcher = { fetch: typeof fetch }

/**
 * `fetch` through the named service binding on Cloudflare, plain global `fetch` anywhere else
 * (Vercel, `next dev`). A Worker can't reach another Worker on the same account's workers.dev
 * subdomain over the public internet (error 1042), and a binding also skips the TLS hop.
 * Callers must use `redirect: 'manual'`: a binding rejects `'error'`.
 */
export function bindingFetch(name: 'PARTY' | 'PLATFORM'): typeof fetch {
  const ctx = (globalThis as Record<symbol, { env?: Record<string, unknown> } | undefined>)[Symbol.for('__cloudflare-context__')]
  const binding = ctx?.env?.[name] as Fetcher | undefined
  return binding && typeof binding.fetch === 'function' ? (input, init) => binding.fetch(input, init) : fetch
}
