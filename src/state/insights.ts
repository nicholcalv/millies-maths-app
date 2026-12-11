import { ISLANDS, SKILLS } from '../curriculum/skills'
import { addDays, stateOf, today, type Progress } from '../engine/mastery'
import type { HelpLog, SessionLog } from './store'

/* Numbers for the parent dashboard. Pure functions so they are easy to test. */

export interface DayTotal {
  day: string
  minutes: number
  sessions: number
}

export function dailyTotals(sessions: SessionLog[], days = 28, end = today()): DayTotal[] {
  const out: DayTotal[] = []
  for (let i = days - 1; i >= 0; i--) {
    const day = addDays(end, -i)
    const list = sessions.filter((s) => s.day === day)
    out.push({ day, minutes: list.reduce((a, s) => a + s.minutes, 0), sessions: list.length })
  }
  return out
}

/** Days in a row with at least one session. The current streak survives until a full day is missed. */
export function streaks(sessions: SessionLog[], now = today()): { current: number; best: number } {
  const days = new Set(sessions.map((s) => s.day))
  let current = 0
  let d = days.has(now) ? now : addDays(now, -1)
  while (days.has(d)) {
    current++
    d = addDays(d, -1)
  }
  let best = 0
  for (const day of [...days].sort()) {
    if (days.has(addDays(day, -1))) continue
    let n = 0
    let x = day
    while (days.has(x)) {
      n++
      x = addDays(x, 1)
    }
    best = Math.max(best, n)
  }
  return { current, best }
}

export interface WeekAccuracy {
  start: string
  pct: number | null
  total: number
}

/** Share of questions right first try, per Monday-to-Sunday week, oldest first. */
export function weeklyAccuracy(sessions: SessionLog[], weeks = 8, now = today()): WeekAccuracy[] {
  const [y, m, d] = now.split('-').map(Number)
  const dow = (new Date(y, m - 1, d).getDay() + 6) % 7
  const thisMonday = addDays(now, -dow)
  const out: WeekAccuracy[] = []
  for (let i = weeks - 1; i >= 0; i--) {
    const start = addDays(thisMonday, -7 * i)
    const end = addDays(start, 7)
    const list = sessions.filter((s) => s.day >= start && s.day < end)
    const total = list.reduce((a, s) => a + s.total, 0)
    const correct = list.reduce((a, s) => a + s.correct, 0)
    out.push({ start, pct: total ? Math.round((correct / total) * 100) : null, total })
  }
  return out
}

export interface Tally {
  id: string
  label: string
  secure: number
  learning: number
  total: number
}

function tally(id: string, label: string, ids: string[], progress: Progress): Tally {
  const states = ids.map((s) => stateOf(progress, s).status)
  return {
    id,
    label,
    secure: states.filter((s) => s === 'secure').length,
    learning: states.filter((s) => s === 'learning' || s === 'shaky').length,
    total: ids.length,
  }
}

export function byLevel(progress: Progress): Tally[] {
  return [2, 3, 4].map((l) => tally(String(l), `Level ${l}`, SKILLS.filter((s) => s.level === l).map((s) => s.id), progress))
}

export function byIsland(progress: Progress): Tally[] {
  return ISLANDS.map((i) => tally(i.id, i.name, SKILLS.filter((s) => s.island === i.id).map((s) => s.id), progress))
}

export const NAPLAN_START = '2027-03-10'

/**
 * A rough readiness score for Year 5: the share of Level 3 and 4 skills in the app that
 * are secure. Level 4 is the Year 4 standard, so all of it secure means she has caught up.
 */
export function readiness(progress: Progress): number {
  const ids = SKILLS.filter((s) => s.level >= 3).map((s) => s.id)
  return Math.round((ids.filter((id) => stateOf(progress, id).status === 'secure').length / ids.length) * 100)
}

export function daysBetween(a: string, b: string): number {
  const [y1, m1, d1] = a.split('-').map(Number)
  const [y2, m2, d2] = b.split('-').map(Number)
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000)
}

export function helpSummary(log: HelpLog[] = [], days = 30, now = today()) {
  const since = addDays(now, -(days - 1))
  const recent = log.filter((h) => h.day >= since)
  const counts = new Map<string, number>()
  for (const h of recent) counts.set(h.skillId, (counts.get(h.skillId) ?? 0) + 1)
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5)
  return { count: recent.length, top }
}
