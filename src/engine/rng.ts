import type { Rng } from './types'

/** Small seeded PRNG (mulberry32) so tests are repeatable. */
export function seeded(seed: number): Rng {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const defaultRng: Rng = Math.random

/** Integer in [min, max] inclusive. */
export function int(rng: Rng, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1))
}

export function pick<T>(rng: Rng, items: readonly T[]): T {
  return items[Math.floor(rng() * items.length)]
}

export function shuffle<T>(rng: Rng, items: readonly T[]): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/** Builds a multiple-choice answer with the correct option shuffled in. */
export function choices(rng: Rng, correct: string, wrong: string[]): { options: string[]; correctIndex: number } {
  const unique = [...new Set(wrong.filter((w) => w !== correct))].slice(0, 3)
  const options = shuffle(rng, [correct, ...unique])
  return { options, correctIndex: options.indexOf(correct) }
}

export function fmt(n: number): string {
  // Australian style: thin space groups only from 5 digits, e.g. 4500 and 12 500.
  const abs = Math.abs(n)
  const s = Number.isInteger(n) ? String(abs) : String(abs)
  const [whole, dec] = s.split('.')
  const grouped = whole.length > 4 ? whole.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') : whole
  return (n < 0 ? '−' : '') + grouped + (dec ? '.' + dec : '')
}

export function money(cents: number): string {
  return '$' + (cents / 100).toFixed(2)
}
