/**
 * The picture categories a host can choose in game setup. A pair's category comes from the
 * search it was found with (`real_vs_ai_image_drafts.category`), so only the big, clean ones
 * are offered; everything else is only in "Everything". Shared with the room Worker:
 * relative imports only, no DOM.
 */
export const PAIR_CATEGORIES = [
  { id: 'all', label: 'Everything' },
  { id: 'wildlife', label: 'Wildlife' },
  { id: 'nature', label: 'Nature' },
  { id: 'food', label: 'Food & drink' },
  { id: 'transport', label: 'Transport' },
  { id: 'objects', label: 'Everyday objects' },
  { id: 'sports', label: 'Sports' },
  { id: 'architecture', label: 'Architecture' },
  { id: 'christmas', label: 'Christmas' },
] as const

export type PairCategory = (typeof PAIR_CATEGORIES)[number]['id']

/** How the stored search phrases map to a category. Anything else has none. */
const STORED: Record<string, PairCategory> = {
  wildlife: 'wildlife',
  nature: 'nature',
  landscapes: 'nature',
  'food & drink': 'food',
  food: 'food',
  transport: 'transport',
  'everyday objects': 'objects',
  sports: 'sports',
  architecture: 'architecture',
  christmas: 'christmas',
}

/** A category from untrusted input; "all" when missing or unknown. */
export function cleanCategory(v: unknown): PairCategory {
  return PAIR_CATEGORIES.find((c) => c.id === v)?.id ?? 'all'
}

/** The category for a draft's stored `category` text, or undefined. */
export function categoryOf(stored: unknown): PairCategory | undefined {
  return typeof stored === 'string' ? STORED[stored.trim().toLowerCase()] : undefined
}

export function categoryLabel(v: unknown): string {
  const id = cleanCategory(v)
  return PAIR_CATEGORIES.find((c) => c.id === id)!.label
}

function shuffle<T>(items: T[]): T[] {
  const a = [...items]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/**
 * `count` pictures for a game, in play order. Takes from the chosen category first, pictures
 * not in `seen` before ones that are. A category too small to fill the game is topped up from
 * the rest of the library, and a name repeats only when the whole library is smaller than the
 * game. When no picture is known to be in the category (the list didn't load), it picks from
 * all of them.
 */
export function pickPairs(
  names: string[],
  count: number,
  opts: { category?: unknown; categories?: Record<string, PairCategory>; seen?: Iterable<string> } = {},
): string[] {
  if (names.length === 0) return []
  const category = cleanCategory(opts.category)
  const seen = new Set(opts.seen ?? [])
  const inCategory = (name: string) => category === 'all' || opts.categories?.[name] === category
  const hasAny = names.some(inCategory)
  const rank = (name: string) => (hasAny && !inCategory(name) ? 2 : 0) + (seen.has(name) ? 1 : 0)
  const ordered = shuffle(names).sort((a, b) => rank(a) - rank(b))
  return Array.from({ length: count }, (_, i) => ordered[i % ordered.length])
}
