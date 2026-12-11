import { useSyncExternalStore } from 'react'
import { mergeData } from './merge'
import { getData, onLocalChange, replaceData, type AppData } from './store'

/*
 * Family sync. A random family code links devices; the server stores one copy
 * of the progress per code (hashed) in Neon Postgres. Each sync sends this
 * device's data, the server merges it with what it has, and sends the result back.
 */

export type SyncStatus = 'off' | 'syncing' | 'ok' | 'error' | 'unavailable'

export interface SyncState {
  code: string | null
  lastSync: number | null
  status: SyncStatus
  message: string | null
}

const KEY = 'millies-maths:sync'
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

function loadSync(): SyncState {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null
    if (raw) return { ...(JSON.parse(raw) as SyncState), status: 'ok', message: null }
  } catch {
    // ignore
  }
  return { code: null, lastSync: null, status: 'off', message: null }
}

let state: SyncState = loadSync()
if (!state.code) state.status = 'off'
const listeners = new Set<() => void>()

function setState(patch: Partial<SyncState>) {
  state = { ...state, ...patch }
  try {
    localStorage.setItem(KEY, JSON.stringify({ code: state.code, lastSync: state.lastSync }))
  } catch {
    // ignore
  }
  listeners.forEach((l) => l())
}

export function useSync(): SyncState {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => state,
  )
}

/** 16 characters from a 32-letter alphabet (80 bits), shown as XXXX-XXXX-XXXX-XXXX. */
export function newFamilyCode(): string {
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  const chars = [...bytes].map((b) => ALPHABET[b % 32]).join('')
  return chars.match(/.{4}/g)!.join('-')
}

export function normaliseCode(raw: string): string | null {
  const c = raw.toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/O/g, '0').replace(/I/g, '1')
  if (c.length !== 16 || [...c].some((ch) => !ALPHABET.includes(ch))) return null
  return c.match(/.{4}/g)!.join('-')
}

let inFlight: Promise<void> | null = null

export async function syncNow(): Promise<void> {
  if (!state.code) return
  if (inFlight) return inFlight
  inFlight = (async () => {
    setState({ status: 'syncing', message: null })
    try {
      const res = await fetch('/api/sync', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${state.code}` },
        body: JSON.stringify({ data: getData() }),
      })
      if (res.status === 503) {
        setState({ status: 'unavailable', message: 'Sync storage is not set up on the server yet.' })
        return
      }
      if (!res.ok) throw new Error(`Server said ${res.status}`)
      const body = (await res.json()) as { data: AppData }
      replaceData(mergeData(getData(), body.data))
      setState({ status: 'ok', lastSync: Date.now(), message: null })
    } catch (e) {
      setState({ status: 'error', message: navigator.onLine === false ? 'Offline. Will sync when back online.' : String((e as Error).message) })
    } finally {
      inFlight = null
    }
  })()
  return inFlight
}

/** Turns sync on for this device with a brand-new family code. */
export async function startFamilySync(): Promise<string> {
  const code = newFamilyCode()
  setState({ code, status: 'syncing' })
  await syncNow()
  return code
}

/** Links this device to an existing family code and pulls its progress. */
export async function linkDevice(raw: string): Promise<boolean> {
  const code = normaliseCode(raw)
  if (!code) return false
  setState({ code, status: 'syncing' })
  await syncNow()
  return true
}

export function stopSync(): void {
  setState({ code: null, lastSync: null, status: 'off', message: null })
}

let timer: number | undefined
export function startAutoSync(): void {
  onLocalChange(() => {
    if (!state.code) return
    window.clearTimeout(timer)
    timer = window.setTimeout(() => void syncNow(), 4000)
  })
  window.addEventListener('online', () => void syncNow())
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void syncNow()
  })
  void syncNow()
}
