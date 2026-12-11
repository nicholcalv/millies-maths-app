import { useSyncExternalStore } from 'react'
import { SKILLS } from '../curriculum/skills'
import type { Progress } from '../engine/mastery'
import type { TablesProgress } from '../engine/tables'

/*
 * All app data lives on the device in localStorage for now. Everything goes
 * through this module, so syncing to Supabase later only changes this file.
 */

export interface SessionLog {
  day: string
  minutes: number
  correct: number
  total: number
  focusSkill: string | null
  /** Epoch ms when it finished; identifies the session when merging devices. */
  at?: number
}

/** One tap of Help me. */
export interface HelpLog {
  at: number
  day: string
  skillId: string
  /** True when the AI walkthrough answered; false when built-in hints were used. */
  ai: boolean
}

export interface Settings {
  weeklyGoal: number
  readAloud: boolean
  timedGames: boolean
  pin: string | null
  /** Christmas theme: auto (December to 6 January), on or off. */
  seasonal?: 'auto' | 'on' | 'off'
}

export interface AppData {
  version: 1
  profile: { name: string; companion: string } | null
  progress: Progress
  missions: { numberDone: boolean; factsDone: boolean }
  sessions: SessionLog[]
  /** Help me taps, newest last. Optional because older saves don't have it. */
  helpLog?: HelpLog[]
  /** Times tables fact progress. Optional because older saves don't have it. */
  tables?: TablesProgress
  /** Best score in the times tables speed round. */
  tablesBest?: number
  /** Best distance in Buddy Run. */
  runnerBest?: number
  stars: number
  factDashBest: number
  chestDay: string | null
  settings: Settings
  /** Epoch ms when settings last changed, for merging between devices. */
  settingsAt?: number
}

const KEY = 'millies-maths:v1'

export function freshData(): AppData {
  return {
    version: 1,
    profile: null,
    progress: {},
    missions: { numberDone: false, factsDone: false },
    sessions: [],
    helpLog: [],
    stars: 0,
    factDashBest: 0,
    chestDay: null,
    settings: { weeklyGoal: 5, readAloud: true, timedGames: true, pin: null },
  }
}

function load(): AppData {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return freshData()
    const parsed = JSON.parse(raw) as AppData
    return { ...freshData(), ...parsed, settings: { ...freshData().settings, ...parsed.settings } }
  } catch {
    return freshData()
  }
}

let data: AppData = typeof localStorage === 'undefined' ? freshData() : load()
const listeners = new Set<() => void>()

export function getData(): AppData {
  return data
}

const changeHooks = new Set<() => void>()

/** Called after every local change (used to schedule a sync). */
export function onLocalChange(fn: () => void): () => void {
  changeHooks.add(fn)
  return () => changeHooks.delete(fn)
}

export function update(fn: (d: AppData) => AppData): void {
  replaceData(fn(data))
  changeHooks.forEach((h) => h())
}

/** Replaces data without counting as a local change (used when sync brings data in). */
export function replaceData(next: AppData): void {
  data = next
  try {
    localStorage.setItem(KEY, JSON.stringify(data))
  } catch {
    // Storage full or private mode: keep working in memory.
  }
  listeners.forEach((l) => l())
}

export function resetAll(): void {
  update(() => freshData())
}

export function useData(): AppData {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => data,
  )
}

/** Creatures hatch from secure skills; each skill always hatches the same one. */
export const CREATURES = ['🐣', '🦊', '🐢', '🦄', '🐙', '🦜', '🐨', '🦘', '🐬', '🦋', '🐝', '🦔', '🐳', '🦩', '🐸', '🐧', '🦉', '🐞', '🦦', '🐼', '🦭', '🐠', '🦚', '🐿️', '🦖', '🐌', '🦀', '🐇', '🦥', '🐊', '🦓', '🐘', '🦒', '🐆', '🦬']

export function creatureFor(skillId: string): string {
  const i = SKILLS.findIndex((s) => s.id === skillId)
  return CREATURES[i % CREATURES.length]
}

export interface Companion {
  id: string
  name: string
  emoji: string
}

export const COMPANIONS: Companion[] = [
  { id: 'otter', name: 'Ollie the Otter', emoji: '🦦' },
  { id: 'dragon', name: 'Ziggy the Dragon', emoji: '🐉' },
  { id: 'cat', name: 'Pixel the Cat', emoji: '🐱' },
  { id: 'koala', name: 'Kip the Koala', emoji: '🐨' },
]

export function companionOf(d: AppData): Companion {
  return COMPANIONS.find((c) => c.id === d.profile?.companion) ?? COMPANIONS[0]
}

/** Sessions done in the current week (Monday start). */
export function sessionsThisWeek(d: AppData, now = new Date()): SessionLog[] {
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7))
  const start = `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(2, '0')}-${String(monday.getDate()).padStart(2, '0')}`
  return d.sessions.filter((s) => s.day >= start)
}
