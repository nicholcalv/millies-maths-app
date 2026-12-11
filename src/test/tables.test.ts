import { describe, expect, it } from 'vitest'
import { seeded } from '../engine/rng'
import { allFacts, buildTablesRound, currentTable, factKey, isKnown, knownCount, recordFact, TABLE_TIPS, TEACH_ORDER } from '../engine/tables'

describe('times tables', () => {
  it('has 78 facts from 1×1 to 12×12, each stored once', () => {
    expect(allFacts()).toHaveLength(78)
    expect(factKey(8, 7)).toBe(factKey(7, 8))
  })
  it('needs quick right answers on three different days to know a fact', () => {
    let p = recordFact({}, 7, 8, true, 2000, '2026-12-01')
    p = recordFact(p, 8, 7, true, 2000, '2026-12-01')
    expect(p['7x8'].box).toBe(1)
    p = recordFact(p, 7, 8, true, 2000, '2026-12-02')
    p = recordFact(p, 7, 8, true, 2000, '2026-12-04')
    expect(isKnown(p['7x8'])).toBe(true)
    expect(knownCount(p)).toBe(1)
  })
  it('does not move a slow answer up, and a wrong answer starts again', () => {
    let p = recordFact({}, 6, 7, true, 9000, '2026-12-01')
    expect(p['6x7'].box).toBe(0)
    p = recordFact(p, 6, 7, true, 1000, '2026-12-02')
    p = recordFact(p, 6, 7, false, 1000, '2026-12-03')
    expect(p['6x7'].box).toBe(0)
    expect(p['6x7'].next).toBe('2026-12-03')
  })
  it('starts with the 2s and builds rounds of unique, correct facts', () => {
    expect(currentTable({})).toBe(2)
    const r = buildTablesRound({}, seeded(3), 7)
    expect(r).toHaveLength(15)
    expect(new Set(r.map((q) => factKey(q.a, q.b))).size).toBe(15)
    expect(r.filter((q) => q.a === 7 || q.b === 7).length).toBeGreaterThanOrEqual(12)
  })
  it('has a strategy tip for every table', () => {
    for (const t of TEACH_ORDER) expect(TABLE_TIPS[t].tip.length).toBeGreaterThan(10)
  })
})
