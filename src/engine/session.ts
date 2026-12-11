import { GENERATORS } from '../curriculum/generators'
import { SKILLS, SKILL_BY_ID } from '../curriculum/skills'
import { shuffle } from './rng'
import { dueForReview, frontier, stateOf, today, type Progress } from './mastery'
import type { Question, Rng } from './types'

export type Phase = 'warmup' | 'learn' | 'practice' | 'review'

export interface SessionItem {
  phase: Phase
  question: Question
  isReview: boolean
}

export interface SessionPlan {
  focusSkill: string | null
  /** True when the focus skill has never been practised, so a lesson is shown first. */
  showLesson: boolean
  items: SessionItem[]
}

export const PRACTICE_COUNT = 10

/** Fact skills she is close to knowing: learning or shaky first, then secure ones. */
function warmupSkills(progress: Progress): string[] {
  const facts = SKILLS.filter((s) => s.fact)
  const working = facts.filter((s) => ['learning', 'shaky'].includes(stateOf(progress, s.id).status) && s.prereqs.every((p) => stateOf(progress, p).status === 'secure'))
  const secure = facts.filter((s) => stateOf(progress, s.id).status === 'secure')
  const list = [...working, ...secure].map((s) => s.id)
  return list.length ? list : ['add20']
}

/** Builds a session. With an island, practice focuses on that island's next skill when one is ready. */
export function buildSession(progress: Progress, rng: Rng, day = today(), island?: string): SessionPlan {
  const items: SessionItem[] = []

  const warm = warmupSkills(progress).slice(0, 3)
  for (let i = 0; i < 5; i++) {
    const id = warm[i % warm.length]
    items.push({ phase: 'warmup', question: GENERATORS[id](rng), isReview: false })
  }

  const ready = frontier(progress, SKILLS.length)
  const focus = (island && ready.find((id) => SKILL_BY_ID[id]?.island === island)) || ready[0] || null
  const showLesson = focus !== null && stateOf(progress, focus).attempts.length === 0
  if (focus) {
    for (let i = 0; i < PRACTICE_COUNT; i++) items.push({ phase: 'practice', question: GENERATORS[focus](rng), isReview: false })
  }

  let review = dueForReview(progress, day).filter((id) => id !== focus).slice(0, 4)
  if (review.length < 2) {
    const secure = SKILLS.filter((s) => stateOf(progress, s.id).status === 'secure' && !review.includes(s.id) && s.id !== focus).map((s) => s.id)
    review = [...review, ...shuffle(rng, secure).slice(0, 2 - review.length)]
  }
  for (const id of shuffle(rng, review)) {
    const due = dueForReview(progress, day).includes(id)
    items.push({ phase: 'review', question: GENERATORS[id](rng), isReview: due })
  }

  return { focusSkill: focus, showLesson, items }
}

/** Accepts answers like "0.3", ".3", "1 200", "$4.50". */
export function parseNumber(raw: string): number | null {
  const cleaned = raw.replace(/[\s$,]/g, '').replace('−', '-')
  if (cleaned === '' || cleaned === '-' || cleaned === '.') return null
  const n = Number(cleaned)
  return Number.isFinite(n) ? n : null
}

export function isCorrectNumber(q: Question, value: number): boolean {
  return q.answer.kind === 'number' && Math.abs(value - q.answer.value) < 1e-9
}

/**
 * After 3 wrong answers in a row on the focus skill, swap the next few
 * practice questions for an easier prerequisite (if one is not yet secure),
 * so she gets back to winning.
 */
export function easeOff(items: SessionItem[], fromIndex: number, focus: string, progress: Progress, rng: Rng): SessionItem[] {
  const skill = SKILLS.find((s) => s.id === focus)
  const easier = skill?.prereqs.find((p) => stateOf(progress, p).status !== 'secure') ?? skill?.prereqs[0]
  if (!easier) return items
  const out = [...items]
  let swapped = 0
  for (let i = fromIndex; i < out.length && swapped < 3; i++) {
    if (out[i].phase === 'practice') {
      out[i] = { phase: 'practice', question: GENERATORS[easier](rng), isReview: false }
      swapped++
    }
  }
  return out
}
