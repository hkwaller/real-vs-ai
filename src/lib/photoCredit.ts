/**
 * Credit for a real photo that came from Unsplash. Their API guidelines ask for the
 * photographer's name and links back, shown wherever the photo is shown. We show it once a
 * round is revealed, never before. Shared with the room Worker: relative imports, no DOM.
 */
export type PhotoCredit = { name: string; url: string }

const UTM = 'utm_source=real_vs_ai&utm_medium=referral'
export const UNSPLASH_HOME = `https://unsplash.com/?${UTM}`

/** A credit from untrusted input, or undefined. Links only ever point at unsplash.com. */
export function cleanCredit(v: unknown): PhotoCredit | undefined {
  const o = (v && typeof v === 'object' ? v : {}) as Partial<PhotoCredit>
  if (typeof o.name !== 'string' || typeof o.url !== 'string') return undefined
  const name = o.name.trim().slice(0, 80)
  if (!name || o.url.length > 512 || !o.url.startsWith('https://unsplash.com/')) return undefined
  return { name, url: o.url }
}
