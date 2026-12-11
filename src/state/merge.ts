import type { Progress, SkillState } from '../engine/mastery'
import type { TablesProgress } from '../engine/tables'
import type { AppData, HelpLog, SessionLog } from './store'

/*
 * Merges progress from two devices. Millie normally uses one device at a time,
 * so for each skill the most recently changed version wins; everything that
 * only grows (sessions, missions, best scores) is combined.
 */

function newer(a: SkillState | undefined, b: SkillState | undefined): SkillState | undefined {
  if (!a) return b
  if (!b) return a
  const ta = a.updatedAt ?? 0
  const tb = b.updatedAt ?? 0
  if (ta !== tb) return ta > tb ? a : b
  return b.attempts.length > a.attempts.length ? b : a
}

export function mergeProgress(a: Progress, b: Progress): Progress {
  const out: Progress = {}
  for (const id of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const s = newer(a[id], b[id])
    if (s) out[id] = s
  }
  return out
}

function sessionKey(s: SessionLog): string {
  return s.at ? String(s.at) : `${s.day}|${s.focusSkill}|${s.correct}|${s.total}|${s.minutes}`
}

export function mergeSessions(a: SessionLog[], b: SessionLog[]): SessionLog[] {
  const map = new Map<string, SessionLog>()
  for (const s of [...a, ...b]) map.set(sessionKey(s), s)
  return [...map.values()].sort((x, y) => (x.at ?? 0) - (y.at ?? 0) || x.day.localeCompare(y.day))
}

export function mergeHelp(a: HelpLog[] = [], b: HelpLog[] = []): HelpLog[] {
  const map = new Map<number, HelpLog>()
  for (const h of [...a, ...b]) map.set(h.at, h)
  return [...map.values()].sort((x, y) => x.at - y.at).slice(-500)
}

export function mergeTables(a: TablesProgress = {}, b: TablesProgress = {}): TablesProgress {
  const out: TablesProgress = { ...a }
  for (const [k, v] of Object.entries(b)) if (!out[k] || v.updatedAt > out[k].updatedAt) out[k] = v
  return out
}

/** Merge `incoming` into `local`. Local wins ties on profile. */
export function mergeData(local: AppData, incoming: AppData): AppData {
  const settingsFromIncoming = (incoming.settingsAt ?? 0) > (local.settingsAt ?? 0)
  return {
    ...local,
    version: 1,
    profile: local.profile ?? incoming.profile,
    progress: mergeProgress(local.progress, incoming.progress),
    missions: {
      numberDone: local.missions.numberDone || incoming.missions.numberDone,
      factsDone: local.missions.factsDone || incoming.missions.factsDone,
    },
    sessions: mergeSessions(local.sessions, incoming.sessions),
    helpLog: mergeHelp(local.helpLog, incoming.helpLog),
    tables: mergeTables(local.tables, incoming.tables),
    runnerBest: Math.max(local.runnerBest ?? 0, incoming.runnerBest ?? 0),
    tablesBest: Math.max(local.tablesBest ?? 0, incoming.tablesBest ?? 0),
    stars: Math.max(local.stars, incoming.stars),
    factDashBest: Math.max(local.factDashBest, incoming.factDashBest),
    chestDay: [local.chestDay, incoming.chestDay].filter(Boolean).sort().at(-1) ?? null,
    settings: settingsFromIncoming ? incoming.settings : local.settings,
    settingsAt: Math.max(local.settingsAt ?? 0, incoming.settingsAt ?? 0) || undefined,
  }
}
