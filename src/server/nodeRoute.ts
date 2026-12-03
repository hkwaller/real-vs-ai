/**
 * Runs a Vercel-style Node handler `(req, res)` as a Next.js route handler, so the
 * handlers moved from api/ unchanged. `req` gets method, url, headers (lower-case),
 * a parsed JSON `body` (or none with `raw: true`) and iterates the raw body, which
 * the Stripe webhook reads for its signature check.
 */
type NodeReq = {
  method: string
  url: string
  headers: Record<string, string>
  body: unknown
  [Symbol.asyncIterator](): AsyncIterator<Uint8Array>
}
type NodeRes = {
  status(code: number): NodeRes
  setHeader(key: string, value: string): NodeRes
  json(value: unknown): NodeRes
  send(value: unknown): NodeRes
  end(value?: unknown): NodeRes
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Handler = (req: any, res: any) => unknown

export function nodeRoute(handler: Handler, { raw = false }: { raw?: boolean } = {}) {
  return async (request: Request): Promise<Response> => {
    const bytes = new Uint8Array(await request.arrayBuffer())
    let body: unknown = undefined
    if (!raw && bytes.length > 0) {
      try {
        body = JSON.parse(new TextDecoder().decode(bytes))
      } catch {
        return Response.json({ error: 'Invalid JSON body' }, { status: 400 })
      }
    }
    const url = new URL(request.url)
    const req: NodeReq = {
      method: request.method,
      url: url.pathname + url.search,
      headers: Object.fromEntries([...request.headers].map(([k, v]) => [k.toLowerCase(), v])),
      body,
      async *[Symbol.asyncIterator]() {
        if (bytes.length) yield bytes
      },
    }
    let status = 200
    const headers = new Headers()
    let payload: BodyInit | null = null
    let done = false
    const res: NodeRes = {
      status(code) {
        status = code
        return res
      },
      setHeader(key, value) {
        headers.set(key, value)
        return res
      },
      json(value) {
        headers.set('Content-Type', 'application/json')
        payload = JSON.stringify(value)
        done = true
        return res
      },
      send(value) {
        if (typeof value === 'object' && value !== null && !(value instanceof Uint8Array)) return res.json(value)
        payload = value as BodyInit
        done = true
        return res
      },
      end(value) {
        if (value !== undefined) payload = value as BodyInit
        done = true
        return res
      },
    }
    await handler(req, res)
    if (!done) payload = null
    return new Response(payload, { status, headers })
  }
}
