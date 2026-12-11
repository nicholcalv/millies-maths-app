import { getData, useData } from '../state/store'

export type Seasonal = 'auto' | 'on' | 'off'

/** Christmas season for "auto": all of December and the first week of January. */
export function isChristmasSeason(d = new Date()): boolean {
  return d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() <= 6)
}

export function festiveFrom(setting: Seasonal | undefined, now = new Date()): boolean {
  const s = setting ?? 'auto'
  return s === 'on' || (s === 'auto' && isChristmasSeason(now))
}

export function useFestive(): boolean {
  return festiveFrom(useData().settings.seasonal)
}

export function festiveNow(): boolean {
  return festiveFrom(getData().settings.seasonal)
}

export const XMAS_COLOURS = ['#e63946', '#2a9d58', '#ffd93d', '#ffffff', '#e63946', '#2a9d58']
export const PARTY_COLOURS = ['#ff6b6b', '#ffd93d', '#6bcb77', '#4d96ff', '#c77dff', '#ff9f1c']
