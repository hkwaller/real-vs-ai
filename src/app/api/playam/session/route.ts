import { verifyToken } from '@clerk/nextjs/server'
import { NextRequest } from 'next/server'

import { accountProfile, PLAYAM_GAME, platformRequest, platformSession, setPlatformSession, type PlatformSession } from '@/lib/playamServer'

const NO_STORE = { 'Cache-Control': 'no-store' }

/** Same-origin only: a page elsewhere must not swap a token into our cookie. */
function sameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get('origin')
  return !origin || origin === req.nextUrl.origin
}

const view = (s: PlatformSession | null) =>
  s
    ? { signedIn: true, user: { id: s.userId, fullName: s.name, firstName: s.firstName, nickname: s.nickname || undefined, hasImage: s.hasImage, imageUrl: s.imageUrl } }
    : { signedIn: false, user: null }

export async function GET() {
  return Response.json(view(await platformSession()), { headers: NO_STORE })
}

/** How long one handoff counts. The page renews every two minutes while Playam is signed in. */
const CLERK_HANDOFF_MS = 300_000

type PlatformProfile = {
  firstName?: string
  lastName?: string
  username?: string
  nickname?: string
  hasImage: boolean
  imageUrl?: string
}

/** Name and avatar facts from the platform's profile (shared Playam Clerk app). */
function fromProfile(p: PlatformProfile): Pick<PlatformSession, 'name' | 'firstName' | 'nickname' | 'hasImage' | 'imageUrl'> {
  const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : undefined)
  const first = str(p.firstName)
  const full = [first, str(p.lastName)].filter(Boolean).join(' ')
  const hasImage = p.hasImage === true
  return {
    name: full || str(p.username) || str(p.nickname) || '',
    firstName: first ?? str(p.username) ?? str(p.nickname),
    nickname: str(p.nickname) ?? '',
    hasImage,
    imageUrl: hasImage ? str(p.imageUrl) : undefined,
  }
}

async function withName(s: Omit<PlatformSession, 'name'>, profile?: PlatformProfile | null): Promise<PlatformSession> {
  if (profile && typeof profile === 'object') return { ...s, ...fromProfile(profile) }
  const previous = await platformSession()
  // Keep the cached profile unless it predates the avatar fields (older cookies lack hasImage)
  // or nicknames (nickname undefined), or the lookup failed (empty name), so a failed lookup
  // is retried on the next renewal.
  if (previous?.userId === s.userId && previous.hasImage !== undefined && previous.nickname !== undefined && previous.name) {
    return { ...s, name: previous.name, firstName: previous.firstName, nickname: previous.nickname, hasImage: previous.hasImage, imageUrl: previous.imageUrl }
  }
  return { ...s, ...(await accountProfile(s.userId)) }
}

/** The platform's one-time handoff, swapped for the account id by the Playam service. */
async function fromPlatformToken(token: string): Promise<PlatformSession> {
  const { profile, ...s } = await platformRequest<{ userId: string; sessionId: string; expiresAt: number; profile?: PlatformProfile }>(
    `/v1/games/${PLAYAM_GAME}/exchange`,
    { token },
  )
  if (typeof s.userId !== 'string' || typeof s.sessionId !== 'string' || !Number.isFinite(s.expiresAt) || s.expiresAt <= Date.now() || s.expiresAt > Date.now() + 310_000) {
    throw new Error('Invalid platform session')
  }
  return withName({ userId: s.userId, sessionId: s.sessionId, expiresAt: s.expiresAt }, profile)
}

/**
 * A session token from the shared Playam Clerk app. `PLAYAM_CLERK_JWT_KEY` (that app's
 * public key) verifies it when this deployment's own Clerk is a different app, as in
 * local dev; otherwise CLERK_SECRET_KEY does, since production shares the Playam app.
 */
async function fromClerkToken(clerkToken: string): Promise<PlatformSession> {
  const jwtKey = process.env.PLAYAM_CLERK_JWT_KEY?.replace(/\\n/g, '\n')
  const claims = await verifyToken(clerkToken, jwtKey ? { jwtKey } : { secretKey: process.env.CLERK_SECRET_KEY })
  if (typeof claims.sub !== 'string' || !claims.sub) throw new Error('No subject')
  return withName({ userId: claims.sub, sessionId: typeof claims.sid === 'string' ? claims.sid : '', expiresAt: Date.now() + CLERK_HANDOFF_MS })
}

/**
 * Playam's `identity` answer: `{ token, clerkToken }` when the platform service is up,
 * `{ clerkToken }` alone when it isn't, or `{}` when signed out. The platform token is
 * preferred; the Clerk token is the fallback (e.g. a local platform's token sent to a
 * game that can't exchange it).
 */
export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return Response.json({ error: 'forbidden' }, { status: 403, headers: NO_STORE })
  const body = (await req.json().catch(() => null)) as { token?: unknown; clerkToken?: unknown } | null
  const token = typeof body?.token === 'string' && body.token ? body.token : null
  const clerkToken = typeof body?.clerkToken === 'string' && body.clerkToken ? body.clerkToken : null
  if ((token && token.length > 100) || (clerkToken && clerkToken.length > 4096)) {
    return Response.json({ error: 'invalid' }, { status: 400, headers: NO_STORE })
  }
  if (!token && !clerkToken) {
    await setPlatformSession(null)
    return Response.json(view(null), { headers: NO_STORE })
  }
  const attempts = [token && (() => fromPlatformToken(token)), clerkToken && (() => fromClerkToken(clerkToken))].filter(
    (a): a is () => Promise<PlatformSession> => !!a,
  )
  for (const attempt of attempts) {
    try {
      const session = await attempt()
      await setPlatformSession(session)
      return Response.json(view(session), { headers: NO_STORE })
    } catch {
      // Try the next credential.
    }
  }
  return Response.json({ error: 'Playam sign-in could not be verified.' }, { status: 503, headers: NO_STORE })
}
