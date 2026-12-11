import { describe, expect, it } from 'vitest'
import { mergeData } from '../state/merge'
import { dailyTotals, daysBetween, helpSummary, readiness, streaks, weeklyAccuracy } from '../state/insights'
import { freshData, type SessionLog } from '../state/store'

const s = (day: string, correct = 8, total = 10, minutes = 12): SessionLog => ({ day, correct, total, minutes, focusSkill: null, at: Date.parse(day) })

describe('dashboard numbers', () => {
  it('counts streaks, keeping today’s streak alive until a day is missed', () => {
    const list = [s('2026-12-01'), s('2026-12-02'), s('2026-12-03'), s('2026-12-09'), s('2026-12-10')]
    expect(streaks(list, '2026-12-11')).toEqual({ current: 2, best: 3 })
    expect(streaks(list, '2026-12-12').current).toBe(0)
  })
  it('totals minutes per day including empty days', () => {
    const d = dailyTotals([s('2026-12-10'), s('2026-12-10', 1, 1, 5)], 3, '2026-12-11')
    expect(d.map((x) => x.minutes)).toEqual([0, 17, 0])
  })
  it('groups accuracy by Monday weeks', () => {
    // 2026-12-07 is a Monday
    const w = weeklyAccuracy([s('2026-12-06', 5, 10), s('2026-12-07', 9, 10)], 2, '2026-12-11')
    expect(w).toEqual([{ start: '2026-11-30', pct: 50, total: 10 }, { start: '2026-12-07', pct: 90, total: 10 }])
  })
  it('works out days to NAPLAN', () => {
    expect(daysBetween('2026-12-11', '2027-03-10')).toBe(89)
  })
  it('starts readiness at zero', () => {
    expect(readiness({})).toBe(0)
  })
  it('summarises Help me use', () => {
    const log = [1, 2, 3].map((i) => ({ at: i, day: '2026-12-10', skillId: i < 3 ? 'add20' : 'x2', ai: true }))
    expect(helpSummary(log, 30, '2026-12-11')).toEqual({ count: 3, top: [['add20', 2], ['x2', 1]] })
  })
  it('merges Help me logs from two devices', () => {
    const a = { ...freshData(), helpLog: [{ at: 1, day: 'x', skillId: 'a', ai: true }] }
    const b = { ...freshData(), helpLog: [{ at: 2, day: 'x', skillId: 'b', ai: false }, { at: 1, day: 'x', skillId: 'a', ai: true }] }
    expect(mergeData(a, b).helpLog?.map((h) => h.at)).toEqual([1, 2])
  })
})

import { festiveFrom } from '../ui/festive'
describe('Christmas theme', () => {
  it('switches on automatically from December to 6 January', () => {
    expect(festiveFrom('auto', new Date(2026, 11, 11))).toBe(true)
    expect(festiveFrom('auto', new Date(2027, 0, 6))).toBe(true)
    expect(festiveFrom('auto', new Date(2027, 0, 7))).toBe(false)
    expect(festiveFrom('off', new Date(2026, 11, 25))).toBe(false)
    expect(festiveFrom('on', new Date(2027, 5, 1))).toBe(true)
  })
})
