import { SKILLS, SKILL_BY_ID } from '../curriculum/skills'

export type SkillStatus = 'new' | 'learning' | 'shaky' | 'secure'

export interface Attempt {
  correct: boolean
  /** Local date, YYYY-MM-DD. */
  day: string
  ms: number
  /** When it happened (epoch ms). Used to merge progress from two devices. */
  at?: number
}

export interface SkillState {
  status: SkillStatus
  attempts: Attempt[]
  /** Index into REVIEW_DAYS of the next review. */
  reviewStage: number
  /** Date (YYYY-MM-DD) the next review is due, when secure. */
  nextReview: string | null
  /** True when the skill was marked secure by placement rather than practice. */
  placed?: boolean
  /** Epoch ms of the last change, for merging between devices. */
  updatedAt?: number
}

/** Days until the next review after each successful review. */
export const REVIEW_DAYS = [2, 7, 21, 60]
const KEEP_ATTEMPTS = 20

export function today(d = new Date()): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number)
  return today(new Date(y, m - 1, d + n))
}

export function emptyState(): SkillState {
  return { status: 'new', attempts: [], reviewStage: 0, nextReview: null }
}

/**
 * Mastery rule: 4 of the last 5 attempts correct, with correct answers on at
 * least 2 different days.
 */
export function meetsMastery(attempts: Attempt[]): boolean {
  const last = attempts.slice(-5)
  if (last.length < 5) return false
  const right = last.filter((a) => a.correct)
  if (right.length < 4) return false
  return new Set(right.map((a) => a.day)).size >= 2
}

/** Records an answer and returns the new state. Pure function. */
export function recordAttempt(prev: SkillState, attempt: Attempt, isReview: boolean): SkillState {
  const attempts = [...prev.attempts, attempt].slice(-KEEP_ATTEMPTS)
  const s: SkillState = { ...prev, attempts, updatedAt: attempt.at ?? prev.updatedAt }

  if (prev.status === 'secure') {
    // Skills marked secure by placement are still being checked, so any miss counts.
    if (!attempt.correct && (isReview || prev.placed)) {
      return { ...s, status: 'shaky', reviewStage: 0, nextReview: null, placed: false }
    }
    if (attempt.correct && isReview) {
      const stage = Math.min(prev.reviewStage + 1, REVIEW_DAYS.length - 1)
      return { ...s, reviewStage: stage, nextReview: addDays(attempt.day, REVIEW_DAYS[stage]), placed: false }
    }
    return s
  }

  if (meetsMastery(attempts)) {
    return { ...s, status: 'secure', reviewStage: 0, nextReview: addDays(attempt.day, REVIEW_DAYS[0]) }
  }
  return { ...s, status: prev.status === 'new' ? 'learning' : prev.status }
}

export type Progress = Record<string, SkillState>

export function stateOf(progress: Progress, id: string): SkillState {
  return progress[id] ?? emptyState()
}

export function isSecure(progress: Progress, id: string): boolean {
  return stateOf(progress, id).status === 'secure'
}

/**
 * Frontier skills: not yet secure, and every prerequisite secure. Shaky skills
 * come first, then lower levels, then curriculum order.
 */
export function frontier(progress: Progress, max = 3): string[] {
  const order = new Map(SKILLS.map((s, i) => [s.id, i]))
  return SKILLS.filter((s) => !isSecure(progress, s.id) && s.prereqs.every((p) => isSecure(progress, p)))
    .sort((a, b) => {
      const sa = stateOf(progress, a.id).status === 'shaky' ? 0 : 1
      const sb = stateOf(progress, b.id).status === 'shaky' ? 0 : 1
      return sa - sb || a.level - b.level || order.get(a.id)! - order.get(b.id)!
    })
    .slice(0, max)
    .map((s) => s.id)
}

/** Secure skills whose review date has arrived, most overdue first. */
export function dueForReview(progress: Progress, day = today()): string[] {
  return SKILLS.filter((s) => {
    const st = stateOf(progress, s.id)
    return st.status === 'secure' && st.nextReview !== null && st.nextReview <= day
  })
    .sort((a, b) => stateOf(progress, a.id).nextReview!.localeCompare(stateOf(progress, b.id).nextReview!))
    .map((s) => s.id)
}

/** Skills that keep going wrong: at least 3 of the last 4 attempts wrong. */
export function stuckSkills(progress: Progress): string[] {
  return SKILLS.filter((s) => {
    const last = stateOf(progress, s.id).attempts.slice(-4)
    return last.length >= 4 && last.filter((a) => !a.correct).length >= 3
  }).map((s) => s.id)
}

export function prerequisitesOf(id: string): string[] {
  return SKILL_BY_ID[id]?.prereqs ?? []
}
