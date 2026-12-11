import { addDays, today } from './mastery'
import type { Rng } from './types'

/*
 * Times tables 1–12. Each fact is stored once for both orders (7×8 and 8×7 are the
 * same fact), so there are 78 facts. Facts move through Leitner boxes 0–5: right and
 * quick moves a fact up a box, wrong drops it to box 0. Higher boxes come back less often.
 * A fact is "known" from box 3, which needs three quick right answers across different days.
 */

export const MAX = 12
export const FAST_MS = 4000
/** Days until a fact in each box comes back. */
const BOX_DAYS = [0, 1, 2, 4, 9, 21]
export const KNOWN_BOX = 3

/** The order most Australian schools teach the tables, easiest patterns first. */
export const TEACH_ORDER = [2, 10, 5, 1, 11, 3, 4, 9, 6, 8, 12, 7]

export interface FactState {
  box: number
  right: number
  wrong: number
  /** Day it last moved up, so it can only move up once a day. */
  lastUp?: string
  next: string
  /** Rolling average answer time in ms. */
  ms?: number
  updatedAt: number
}

export type TablesProgress = Record<string, FactState>

export function factKey(a: number, b: number): string {
  return a <= b ? `${a}x${b}` : `${b}x${a}`
}

export function allFacts(): [number, number][] {
  const out: [number, number][] = []
  for (let a = 1; a <= MAX; a++) for (let b = a; b <= MAX; b++) out.push([a, b])
  return out
}

export function factsInTable(t: number): [number, number][] {
  return Array.from({ length: MAX }, (_, i) => [t, i + 1] as [number, number])
}

export function stateOfFact(p: TablesProgress, a: number, b: number): FactState | undefined {
  return p[factKey(a, b)]
}

export function isKnown(s: FactState | undefined): boolean {
  return !!s && s.box >= KNOWN_BOX
}

export function recordFact(p: TablesProgress, a: number, b: number, correct: boolean, ms: number, day = today(), now = Date.now()): TablesProgress {
  const key = factKey(a, b)
  const prev = p[key] ?? { box: 0, right: 0, wrong: 0, next: day, updatedAt: now }
  const avg = prev.ms ? Math.round(prev.ms * 0.7 + ms * 0.3) : Math.round(ms)
  let box = prev.box
  let lastUp = prev.lastUp
  if (!correct) box = 0
  else if (ms <= FAST_MS && prev.lastUp !== day) {
    box = Math.min(5, box + 1)
    lastUp = day
  }
  const next = correct ? addDays(day, BOX_DAYS[box]) : day
  return { ...p, [key]: { box, right: prev.right + (correct ? 1 : 0), wrong: prev.wrong + (correct ? 0 : 1), lastUp, next, ms: avg, updatedAt: now } }
}

export function tableStats(p: TablesProgress, t: number): { known: number; started: number; total: number } {
  const facts = factsInTable(t)
  return {
    known: facts.filter(([a, b]) => isKnown(stateOfFact(p, a, b))).length,
    started: facts.filter(([a, b]) => !!stateOfFact(p, a, b)).length,
    total: facts.length,
  }
}

export function knownCount(p: TablesProgress): number {
  return allFacts().filter(([a, b]) => isKnown(stateOfFact(p, a, b))).length
}

/** The first table in teaching order that isn't mostly known yet. */
export function currentTable(p: TablesProgress): number {
  return TEACH_ORDER.find((t) => tableStats(p, t).known < 10) ?? 7
}

/** Facts that are hardest for her: most wrong, then slowest. */
export function trickyFacts(p: TablesProgress, n = 6): string[] {
  return Object.entries(p)
    .filter(([, s]) => s.wrong > 0 || (s.ms ?? 0) > FAST_MS)
    .filter(([, s]) => s.box < KNOWN_BOX + 1)
    .sort((x, y) => y[1].wrong - x[1].wrong || (y[1].ms ?? 0) - (x[1].ms ?? 0))
    .slice(0, n)
    .map(([k]) => k)
}

export interface FactQ {
  a: number
  b: number
  /** Ask as division sometimes once a fact is known, e.g. 56 ÷ 8. */
  divide: boolean
}

function shuffle<T>(rng: Rng, xs: T[]): T[] {
  const a = [...xs]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

function ask(rng: Rng, a: number, b: number, known: boolean): FactQ {
  const [x, y] = rng() < 0.5 ? [a, b] : [b, a]
  return { a: x, b: y, divide: known && rng() < 0.25 }
}

/**
 * A practice round: facts due for review first, then the facts of the focus table
 * she doesn't know yet, then a few known ones to keep them fresh.
 */
export function buildTablesRound(p: TablesProgress, rng: Rng, focus = currentTable(p), size = 15, day = today()): FactQ[] {
  const seen = new Set<string>()
  const out: FactQ[] = []
  const add = (a: number, b: number) => {
    const k = factKey(a, b)
    if (seen.has(k) || out.length >= size) return
    seen.add(k)
    out.push(ask(rng, a, b, isKnown(p[k])))
  }
  const due = allFacts().filter(([a, b]) => {
    const s = stateOfFact(p, a, b)
    return s && s.next <= day && !isKnown(s)
  })
  for (const [a, b] of shuffle(rng, due).slice(0, 6)) add(a, b)
  for (const [a, b] of shuffle(rng, factsInTable(focus).filter(([a, b]) => !isKnown(stateOfFact(p, a, b))))) add(a, b)
  const knownDue = allFacts().filter(([a, b]) => {
    const s = stateOfFact(p, a, b)
    return isKnown(s) && s!.next <= day
  })
  for (const [a, b] of shuffle(rng, knownDue)) add(a, b)
  for (const [a, b] of shuffle(rng, factsInTable(focus))) add(a, b)
  // Top up with easier tables taught before this one.
  const earlier = TEACH_ORDER.slice(0, Math.max(1, TEACH_ORDER.indexOf(focus)))
  for (const [a, b] of shuffle(rng, earlier.flatMap((t) => factsInTable(t)))) add(a, b)
  return shuffle(rng, out)
}

/** Facts for the speed round: ones she has started, or the focus table if none. */
export function speedPool(p: TablesProgress): [number, number][] {
  const started = allFacts().filter(([a, b]) => !!stateOfFact(p, a, b))
  return started.length >= 6 ? started : factsInTable(currentTable(p))
}

export const TABLE_TIPS: Record<number, { title: string; tip: string; example: string }> = {
  1: { title: 'The 1s', tip: 'Any number times 1 stays exactly the same.', example: '1 × 9 = 9' },
  2: { title: 'The 2s', tip: 'Times 2 is just doubling. Think of a pair of each.', example: '2 × 8 = 8 + 8 = 16' },
  3: { title: 'The 3s', tip: 'Double it, then add one more lot.', example: '3 × 7 = 14 + 7 = 21' },
  4: { title: 'The 4s', tip: 'Double, then double again.', example: '4 × 6: 6 → 12 → 24' },
  5: { title: 'The 5s', tip: 'Answers end in 5 or 0. It’s half of times 10.', example: '5 × 8 = 80 ÷ 2 = 40' },
  6: { title: 'The 6s', tip: 'Do times 5, then add one more lot.', example: '6 × 7 = 35 + 7 = 42' },
  7: { title: 'The 7s', tip: 'Do times 5 and times 2, then add them together.', example: '7 × 8 = 40 + 16 = 56' },
  8: { title: 'The 8s', tip: 'Double, double, double!', example: '8 × 6: 6 → 12 → 24 → 48' },
  9: { title: 'The 9s', tip: 'Do times 10, then take one lot away. The digits always add to 9.', example: '9 × 7 = 70 − 7 = 63' },
  10: { title: 'The 10s', tip: 'Every digit moves one place to the left and a 0 fills the ones place.', example: '10 × 6 = 60' },
  11: { title: 'The 11s', tip: 'Up to 9, the digit repeats. For 10 to 12, do times 10 and add one more lot.', example: '11 × 4 = 44, 11 × 12 = 120 + 12 = 132' },
  12: { title: 'The 12s', tip: 'Do times 10 and times 2, then add them.', example: '12 × 7 = 70 + 14 = 84' },
}
