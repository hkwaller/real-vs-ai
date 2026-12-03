import { createHmac, timingSafeEqual } from 'node:crypto'
import { cookies, headers } from 'next/headers'
import { auth, clerkClient } from '@clerk/nextjs/server'
export const PLAYAM_GAME_ID = 'real-vs-ai'
import { bindingFetch } from './workerBinding'

/**
 * SERVER ONLY. The Playam account handoff (same pattern as Anno and Museum).
 * Inside the Playam app the game has no Clerk session of its own: the native app signs
 * in with the shared Playam Clerk app and hands over a one-time token, which the
 * Playam platform service swaps for the account id. We keep it in a short signed
 * cookie and renew it while the native account stays signed in.
 */
export const PLAYAM_GAME = PLAYAM_GAME_ID
const COOKIE = 'rvai_playam'

export type PlatformSession = { userId: string; sessionId: string; expiresAt: number; name: string; firstName?: string; /** '' once looked up and none is set. */ nickname?: string; hasImage?: boolean; imageUrl?: string }

export async function platformRequest<T>(path: string, body: unknown): Promise<T> {
  const raw = process.env.PLAYAM_PLATFORM_URL
  const secret = process.env.PLAYAM_GAME_SECRET
  if (!raw || !secret || secret.length < 32) throw new Error('Platform is not configured')
  const origin = new URL(raw)
  const localDev = process.env.NODE_ENV !== 'production' && origin.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(origin.hostname)
  if (origin.protocol !== 'https:' && !localDev) throw new Error('Invalid platform origin')
  // Through the PLATFORM binding on Cloudflare; 'manual' because a binding rejects 'error'.
  const response = await bindingFetch('PLATFORM')(new URL(path, origin), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-playam-service': secret },
    body: JSON.stringify(body),
    cache: 'no-store',
    signal: AbortSignal.timeout(8000),
    redirect: 'manual',
  })
  if (!response.ok) {
    console.error('platform request failed', path, response.status)
    throw new Error('Platform verification unavailable')
  }
  return response.json() as Promise<T>
}

function key(): string {
  const secret = process.env.PARTY_SECRET || process.env.CLERK_SECRET_KEY
  if (!secret) throw new Error('No signing secret')
  return secret
}
const sign = (value: string) => createHmac('sha256', key()).update(`playam:${value}`).digest('base64url')
const seal = (value: string) => `${Buffer.from(value).toString('base64url')}.${sign(value)}`
function unseal(token: string | undefined): string | null {
  if (!token) return null
  const [encoded, sig] = token.split('.')
  if (!encoded || !sig) return null
  try {
    const value = Buffer.from(encoded, 'base64url').toString()
    const expected = sign(value)
    return sig.length === expected.length && timingSafeEqual(Buffer.from(sig), Buffer.from(expected)) ? value : null
  } catch {
    return null
  }
}

/** The signed-in Playam account, or null (signed out, expired or not in Playam). */
export async function platformSession(): Promise<PlatformSession | null> {
  const raw = unseal((await cookies()).get(COOKIE)?.value)
  if (!raw) return null
  try {
    const v = JSON.parse(raw) as PlatformSession
    if (typeof v.userId !== 'string' || typeof v.sessionId !== 'string' || typeof v.name !== 'string') return null
    if (!Number.isFinite(v.expiresAt) || v.expiresAt <= Date.now()) return null
    return v
  } catch {
    return null
  }
}

export async function setPlatformSession(value: PlatformSession | null): Promise<void> {
  const jar = await cookies()
  if (!value) {
    jar.delete(COOKIE)
    return
  }
  jar.set(COOKIE, seal(JSON.stringify(value)), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: Math.max(0, Math.floor((value.expiresAt - Date.now()) / 1000)),
  })
}

/** Display name and avatar facts from the shared Clerk app. Empty when this deployment's Clerk is a different app. */
export async function accountProfile(userId: string): Promise<Pick<PlatformSession, 'name' | 'firstName' | 'nickname' | 'hasImage' | 'imageUrl'>> {
  try {
    const user = await (await clerkClient()).users.getUser(userId)
    return {
      name: user.fullName ?? user.firstName ?? user.username ?? '',
      firstName: user.firstName ?? user.username ?? undefined,
      // Playam's profile sheet keeps the nickname in Clerk's unsafeMetadata.
      nickname: typeof user.unsafeMetadata?.nickname === 'string' ? user.unsafeMetadata.nickname.trim() : '',
      hasImage: user.hasImage,
      imageUrl: user.imageUrl,
    }
  } catch {
    return { name: '' }
  }
}

export const inPlayam = async () => (await headers()).get('user-agent')?.includes('PlayamPilot/1') === true

/**
 * Who is signed in: the Playam handoff inside the Playam app, else the browser's
 * Clerk session. Playam's web view never runs the Clerk handshake, so there it is
 * the handoff or nobody.
 */
export async function accountUserId(): Promise<string | null> {
  const platform = await platformSession()
  if (platform) return platform.userId
  if (await inPlayam()) return null
  return (await auth()).userId
}
