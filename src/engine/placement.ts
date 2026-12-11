import { SKILLS, SKILL_BY_ID, ancestors } from '../curriculum/skills'
import { addDays, emptyState, type Progress } from './mastery'

/*
 * Adaptive placement. It walks the skill map: passing a skill moves up to the
 * skills that depend on it, failing one drops down to its prerequisites.
 */

export type Verdict = 'pass' | 'fail'

export interface PlacementState {
  mission: 1 | 2
  pool: string[]
  queue: string[]
  tally: Record<string, { right: number; wrong: number }>
  verdicts: Record<string, Verdict>
  inferred: string[]
  asked: number
  maxQuestions: number
}

/** Mission 1: number sense (non-fact skills). Mission 2: fact fluency. */
export function startPlacement(mission: 1 | 2): PlacementState {
  const pool = SKILLS.filter((s) => (mission === 2 ? s.fact : !s.fact) && s.level <= 4).map((s) => s.id)
  const queue = mission === 1 ? pool.filter((id) => SKILL_BY_ID[id].level === 3) : pool.filter((id) => SKILL_BY_ID[id].level === 2)
  return { mission, pool, queue, tally: {}, verdicts: {}, inferred: [], asked: 0, maxQuestions: mission === 1 ? 30 : 24 }
}

function decided(s: PlacementState, id: string): boolean {
  return id in s.verdicts || s.inferred.includes(id)
}

function passedOrInferred(s: PlacementState, id: string): boolean {
  return s.verdicts[id] === 'pass' || s.inferred.includes(id) || !s.pool.includes(id)
}

export function nextSkill(s: PlacementState): string | null {
  if (s.asked >= s.maxQuestions) return null
  return s.queue.find((id) => !decided(s, id)) ?? null
}

export function answerPlacement(prev: PlacementState, id: string, correct: boolean): PlacementState {
  const s: PlacementState = {
    ...prev,
    tally: { ...prev.tally },
    verdicts: { ...prev.verdicts },
    inferred: [...prev.inferred],
    queue: [...prev.queue],
    asked: prev.asked + 1,
  }
  const t = { ...(s.tally[id] ?? { right: 0, wrong: 0 }) }
  if (correct) t.right++
  else t.wrong++
  s.tally[id] = t

  let verdict: Verdict | null = null
  if (t.right >= 2) verdict = 'pass'
  else if (t.wrong >= 2) verdict = 'fail'
  if (!verdict) return s

  s.verdicts[id] = verdict
  s.queue = s.queue.filter((q) => q !== id)

  if (verdict === 'pass') {
    for (const a of ancestors(id)) if (s.pool.includes(a) && !decided(s, a)) s.inferred.push(a)
    const up = s.pool.filter((d) => SKILL_BY_ID[d].prereqs.includes(id) && !decided(s, d) && SKILL_BY_ID[d].prereqs.every((p) => passedOrInferred(s, p)))
    s.queue = [...up, ...s.queue.filter((q) => !up.includes(q))]
  } else {
    const down = SKILL_BY_ID[id].prereqs.filter((p) => s.pool.includes(p) && !decided(s, p))
    s.queue = [...down, ...s.queue.filter((q) => !down.includes(q))]
  }
  return s
}

/** Turns placement results into starting progress. */
export function applyPlacement(progress: Progress, s: PlacementState, day: string, now = Date.now()): Progress {
  const out: Progress = { ...progress }
  for (const id of s.pool) {
    const passed = s.verdicts[id] === 'pass' || s.inferred.includes(id)
    if (passed) {
      out[id] = { ...emptyState(), status: 'secure', placed: true, updatedAt: now, nextReview: addDays(day, s.verdicts[id] === 'pass' ? 2 : 4) }
    } else if (s.verdicts[id] === 'fail') {
      out[id] = { ...emptyState(), status: 'learning', updatedAt: now }
    }
  }
  return out
}
