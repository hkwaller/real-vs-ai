import { describe, expect, it } from 'vitest'
import { categoryOf, cleanCategory, pickPairs } from '../lib/pairCategory'

const names = Array.from({ length: 30 }, (_, i) => `pair_${i}.jpg`)
// The first ten are wildlife, the next five food, the rest have no category.
const categories = Object.fromEntries([
  ...names.slice(0, 10).map((n) => [n, 'wildlife'] as const),
  ...names.slice(10, 15).map((n) => [n, 'food'] as const),
])

describe('pair categories', () => {
  it('cleans input and maps stored search phrases', () => {
    expect(cleanCategory('wildlife')).toBe('wildlife')
    expect(cleanCategory('jellyfish blue')).toBe('all')
    expect(cleanCategory(undefined)).toBe('all')
    expect(categoryOf(' Food & Drink ')).toBe('food')
    expect(categoryOf('food')).toBe('food')
    expect(categoryOf('rainy bus')).toBeUndefined()
    expect(categoryOf(null)).toBeUndefined()
  })
})

describe('pickPairs', () => {
  it('stays inside the category when it is big enough', () => {
    const picked = pickPairs(names, 8, { category: 'wildlife', categories })
    expect(new Set(picked).size).toBe(8)
    expect(picked.every((n) => categories[n] === 'wildlife')).toBe(true)
  })

  it('shows unseen pictures of the category before seen ones', () => {
    const seen = names.slice(0, 6)
    const picked = pickPairs(names, 6, { category: 'wildlife', categories, seen })
    expect(picked.slice(0, 4).sort()).toEqual(names.slice(6, 10).sort())
    expect(picked.slice(4).every((n) => seen.includes(n))).toBe(true)
  })

  it('tops a small category up from the rest without repeating', () => {
    const picked = pickPairs(names, 8, { category: 'food', categories })
    expect(new Set(picked).size).toBe(8)
    expect(picked.slice(0, 5).every((n) => categories[n] === 'food')).toBe(true)
  })

  it('picks from everything for "all" or when no categories loaded', () => {
    expect(new Set(pickPairs(names, 30)).size).toBe(30)
    expect(new Set(pickPairs(names, 12, { category: 'wildlife', categories: {} })).size).toBe(12)
  })

  it('repeats only when the library is smaller than the game', () => {
    expect(pickPairs(['a', 'b'], 5)).toHaveLength(5)
    expect(pickPairs([], 5)).toEqual([])
  })
})
