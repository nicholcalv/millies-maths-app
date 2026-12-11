import { describe, expect, it } from 'vitest'
import { GENERATORS, LESSONS, cashRound } from '../curriculum/generators'
import { SKILLS, SKILL_BY_ID, ancestors, descendants } from '../curriculum/skills'
import { seeded } from '../engine/rng'
import { addDays, dueForReview, emptyState, frontier, meetsMastery, recordAttempt, type Progress } from '../engine/mastery'
import { answerPlacement, applyPlacement, nextSkill, startPlacement } from '../engine/placement'
import { buildSession, easeOff, parseNumber } from '../engine/session'

describe('skill map', () => {
  it('has a generator and lesson for every skill', () => {
    for (const s of SKILLS) {
      expect(GENERATORS[s.id], s.id).toBeTypeOf('function')
      expect(LESSONS[s.id]?.length, s.id).toBeGreaterThan(0)
    }
  })
  it('lists prerequisites before the skills that need them', () => {
    const seen = new Set<string>()
    for (const s of SKILLS) {
      for (const p of s.prereqs) expect(seen.has(p), `${s.id} needs ${p}`).toBe(true)
      seen.add(s.id)
    }
  })
  it('uses valid VC2 codes matching the level', () => {
    for (const s of SKILLS) expect(s.code).toMatch(new RegExp(`^VC2M${s.level}(N|A)\\d\\d$`))
  })
  it('walks ancestors and descendants', () => {
    expect(ancestors('div-all').has('x2')).toBe(true)
    expect(descendants('x2').has('div-all')).toBe(true)
  })
})

describe('generators', () => {
  it('produce well-formed questions with correct answers', () => {
    const rng = seeded(42)
    for (const s of SKILLS) {
      for (let i = 0; i < 300; i++) {
        const q = GENERATORS[s.id](rng)
        expect(q.skillId).toBe(s.id)
        expect(q.prompt).not.toMatch(/NaN|undefined/)
        expect(q.explanation).not.toMatch(/NaN|undefined/)
        expect(q.hints.length).toBeGreaterThan(0)
        const a = q.answer
        if (a.kind === 'number') {
          expect(Number.isFinite(a.value)).toBe(true)
          expect(a.value).toBeGreaterThanOrEqual(0)
          for (const m of q.misconceptions ?? []) expect(m.value).not.toBe(a.value)
        } else if (a.kind === 'choice') {
          expect(a.options.length).toBeGreaterThanOrEqual(2)
          expect(new Set(a.options).size).toBe(a.options.length)
          expect(a.correctIndex).toBeGreaterThanOrEqual(0)
        } else {
          expect(a.target).toBeGreaterThan(a.min)
          expect(a.target).toBeLessThan(a.max)
        }
      }
    }
  })
  it('checks specific arithmetic', () => {
    const rng = seeded(7)
    for (let i = 0; i < 200; i++) {
      const q = GENERATORS['mult-2by1'](rng)
      const [a, b] = q.prompt.split(' = ')[0].split(' × ').map(Number)
      expect(q.answer.kind === 'number' && q.answer.value).toBe(a * b)
    }
  })
  it('rounds cash to the nearest 5 cents', () => {
    expect(cashRound(342)).toBe(340)
    expect(cashRound(343)).toBe(345)
    expect(cashRound(347)).toBe(345)
    expect(cashRound(348)).toBe(350)
  })
})

describe('mastery', () => {
  const att = (correct: boolean, day: string) => ({ correct, day, ms: 1000 })
  it('needs 4 of 5 correct across 2 days', () => {
    const sameDay = [true, true, true, true, true].map((c) => att(c, '2027-02-01'))
    expect(meetsMastery(sameDay)).toBe(false)
    const twoDays = [att(true, '2027-02-01'), att(true, '2027-02-01'), att(false, '2027-02-02'), att(true, '2027-02-02'), att(true, '2027-02-02')]
    expect(meetsMastery(twoDays)).toBe(true)
  })
  it('schedules reviews and drops to shaky on a missed review', () => {
    let s = emptyState()
    for (const d of ['2027-02-01', '2027-02-01', '2027-02-01', '2027-02-02', '2027-02-02']) s = recordAttempt(s, att(true, d), false)
    expect(s.status).toBe('secure')
    expect(s.nextReview).toBe('2027-02-04')
    s = recordAttempt(s, att(true, '2027-02-04'), true)
    expect(s.nextReview).toBe(addDays('2027-02-04', 7))
    s = recordAttempt(s, att(false, '2027-02-11'), true)
    expect(s.status).toBe('shaky')
  })
  it('finds the frontier from prerequisites', () => {
    const p: Progress = {}
    expect(frontier(p, 10)).toContain('add20')
    expect(frontier(p, 10)).not.toContain('sub20')
    p.add20 = { ...emptyState(), status: 'secure' }
    expect(frontier(p, 10)).toContain('sub20')
  })
  it('lists due reviews', () => {
    const p: Progress = { add20: { ...emptyState(), status: 'secure', nextReview: '2027-02-01' } }
    expect(dueForReview(p, '2027-02-01')).toEqual(['add20'])
    expect(dueForReview(p, '2027-01-31')).toEqual([])
  })
})

describe('placement', () => {
  it('moves up after passes and infers prerequisites', () => {
    let s = startPlacement(1)
    let guard = 0
    while (nextSkill(s) && guard++ < 100) s = answerPlacement(s, nextSkill(s)!, true)
    expect(s.verdicts['add-3digit']).toBe('pass')
    expect(Object.values(s.verdicts).length + s.inferred.length).toBeGreaterThan(10)
    const p = applyPlacement({}, s, '2027-01-28')
    expect(p['pv-hundreds'].status).toBe('secure')
  })
  it('drops to prerequisites after fails', () => {
    let s = startPlacement(1)
    let guard = 0
    while (nextSkill(s) && guard++ < 100) s = answerPlacement(s, nextSkill(s)!, false)
    expect(s.verdicts['pv-hundreds']).toBe('fail')
    expect(s.asked).toBeLessThanOrEqual(s.maxQuestions)
    const p = applyPlacement({}, s, '2027-01-28')
    expect(frontier(p, 3).length).toBeGreaterThan(0)
  })
  it('handles the fact mission', () => {
    let s = startPlacement(2)
    expect(nextSkill(s)).toBe('add20')
    s = answerPlacement(s, 'add20', true)
    s = answerPlacement(s, 'add20', true)
    expect(s.verdicts.add20).toBe('pass')
  })
})

describe('session', () => {
  it('builds warm-up, practice and review', () => {
    const p: Progress = { add20: { ...emptyState(), status: 'secure', nextReview: '2027-01-01' } }
    const plan = buildSession(p, seeded(1), '2027-02-01')
    expect(plan.focusSkill).toBe('sub20')
    expect(plan.items.filter((i) => i.phase === 'warmup')).toHaveLength(5)
    expect(plan.items.filter((i) => i.phase === 'practice')).toHaveLength(10)
    expect(plan.items.some((i) => i.phase === 'review' && i.isReview)).toBe(true)
  })
  it('eases off to a prerequisite', () => {
    const p: Progress = {}
    for (const s of SKILLS) if (s.id !== 'word-4') p[s.id] = { ...emptyState(), status: 'secure' }
    const plan = buildSession(p, seeded(3))
    expect(plan.focusSkill).toBe('word-4')
    const eased = easeOff(plan.items, 0, 'word-4', p, seeded(4))
    expect(eased.filter((i) => SKILL_BY_ID[i.question.skillId].id !== 'word-4' && i.phase === 'practice')).toHaveLength(3)
  })
  it('parses typed numbers', () => {
    expect(parseNumber('.3')).toBe(0.3)
    expect(parseNumber('12 500')).toBe(12500)
    expect(parseNumber('$4.50')).toBe(4.5)
    expect(parseNumber('')).toBeNull()
  })
})

describe('placement-secure skills', () => {
  it('drop to shaky on any miss until a review is passed', () => {
    const placed = { ...emptyState(), status: 'secure' as const, placed: true, nextReview: '2027-02-03' }
    expect(recordAttempt(placed, { correct: false, day: '2027-02-01', ms: 1 }, false).status).toBe('shaky')
    const reviewed = recordAttempt(placed, { correct: true, day: '2027-02-03', ms: 1 }, true)
    expect(reviewed.placed).toBe(false)
    expect(recordAttempt(reviewed, { correct: false, day: '2027-02-04', ms: 1 }, false).status).toBe('secure')
  })
})
