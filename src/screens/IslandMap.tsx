import { useSyncExternalStore, type ReactNode } from 'react'
import { ISLANDS, SKILLS } from '../curriculum/skills'
import { stateOf, type Progress } from '../engine/mastery'
import { creatureFor } from '../state/store'
import { SantaHatShape } from '../ui/SantaHat'

/** Where each island sits on the 1000 x 680 map, and its shape. */
const PLACES: Record<string, { x: number; y: number; rx: number; ry: number; seed: number; land: string; shore: string }> = {
  facts: { x: 215, y: 175, rx: 150, ry: 105, seed: 3, land: '#8fd694', shore: '#f6e3a8' },
  'place-value': { x: 775, y: 165, rx: 160, ry: 110, seed: 7, land: '#b7d98b', shore: '#f3dfa2' },
  strategies: { x: 500, y: 365, rx: 150, ry: 95, seed: 11, land: '#9fdc9a', shore: '#fbe7b0' },
  fractions: { x: 210, y: 520, rx: 155, ry: 105, seed: 5, land: '#6fc47d', shore: '#f4e0a6' },
  money: { x: 790, y: 520, rx: 150, ry: 100, seed: 13, land: '#a9e0a0', shore: '#f8e5ad' },
}

/** Map layouts: wide for iPad and laptop, tall for phones held upright. Islands are drawn at
 * their PLACES position and shifted to the layout's spot. */
interface Layout { w: number; h: number; at: Record<string, { x: number; y: number }>; extras: { whale: [number, number]; turtle: [number, number]; fish: [number, number]; boatY: number } }
const WIDE: Layout = {
  w: 1000, h: 680,
  at: Object.fromEntries(Object.entries(PLACES).map(([k, p]) => [k, { x: p.x, y: p.y }])),
  extras: { whale: [560, 150], turtle: [455, 620], fish: [40, 360], boatY: 270 },
}
const TALL: Layout = {
  w: 600, h: 1360,
  at: { facts: { x: 205, y: 165 }, 'place-value': { x: 405, y: 425 }, strategies: { x: 200, y: 690 }, fractions: { x: 400, y: 950 }, money: { x: 205, y: 1205 } },
  extras: { whale: [440, 150], turtle: [470, 1230], fish: [470, 690], boatY: 560 },
}

const narrowQuery = '(max-width: 700px) and (orientation: portrait)'
function useNarrow(): boolean {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(narrowQuery)
      m.addEventListener('change', cb)
      return () => m.removeEventListener('change', cb)
    },
    () => window.matchMedia(narrowQuery).matches,
    () => false,
  )
}

/** Sea routes drawn as dotted lines, following the order skills build on each other. */
const ROUTES: [string, string][] = [
  ['facts', 'strategies'],
  ['place-value', 'strategies'],
  ['facts', 'place-value'],
  ['strategies', 'fractions'],
  ['strategies', 'money'],
]

function seeded(seed: number) {
  let s = seed * 9301 + 49297
  return () => {
    s = (s * 9301 + 49297) % 233280
    return s / 233280
  }
}

/** A smooth, wobbly closed shape, so each island looks hand drawn. */
export function blobPath(cx: number, cy: number, rx: number, ry: number, seed: number, points = 11): string {
  const r = seeded(seed)
  const pts = Array.from({ length: points }, (_, i) => {
    const a = (i / points) * Math.PI * 2
    const k = 0.82 + r() * 0.3
    return [cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]
  })
  const n = pts.length
  let d = `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n]
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6]
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6]
    d += ` C ${c1[0].toFixed(1)} ${c1[1].toFixed(1)}, ${c2[0].toFixed(1)} ${c2[1].toFixed(1)}, ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`
  }
  return d + ' Z'
}

function Palm({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} className="sway">
      <path d="M0 0 C 3 -18, 2 -34, 6 -48" stroke="#9a6b3f" strokeWidth="6" fill="none" strokeLinecap="round" />
      <path d="M6 -48 C -10 -58, -24 -50, -30 -40 C -16 -48, -4 -48, 6 -48 Z" fill="#3fa45b" />
      <path d="M6 -48 C 20 -60, 36 -54, 40 -42 C 28 -50, 16 -50, 6 -48 Z" fill="#4cbc68" />
      <path d="M6 -48 C 0 -66, 14 -74, 24 -70 C 14 -66, 8 -58, 6 -48 Z" fill="#3fa45b" />
    </g>
  )
}

function Tree({ x, y, s = 1, c = '#3f9e55' }: { x: number; y: number; s?: number; c?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x="-3" y="-8" width="6" height="12" rx="2" fill="#8a5a33" />
      <circle cx="0" cy="-20" r="15" fill={c} />
      <circle cx="-8" cy="-14" r="9" fill={c} />
      <circle cx="9" cy="-13" r="9" fill={c} />
      <circle cx="-4" cy="-25" r="5" fill="#ffffff" opacity=".18" />
    </g>
  )
}

function Mountain({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-46 0 L0 -70 L46 0 Z" fill="#8e9bb5" />
      <path d="M0 -70 L46 0 L14 0 Z" fill="#76839e" />
      <path d="M-15 -47 L0 -70 L15 -47 L7 -42 L0 -50 L-7 -42 Z" fill="#ffffff" />
    </g>
  )
}

function Stall({ x, y, c }: { x: number; y: number; c: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x="-20" y="-16" width="40" height="22" rx="3" fill="#f5d6a8" />
      <path d="M-25 -16 L25 -16 L20 -32 L-20 -32 Z" fill={c} />
      <path d="M-15 -32 L-12 -16 M-5 -32 L-4 -16 M5 -32 L4 -16 M15 -32 L12 -16" stroke="#fff" strokeWidth="3" />
      <rect x="-8" y="-8" width="16" height="14" rx="2" fill="#c98b52" />
    </g>
  )
}

/** Hand-made scenery for each island. */
const SCENERY: Record<string, ReactNode> = {
  facts: (
    <g>
      <path d="M150 120 C 175 95, 235 95, 255 125 L 250 175 L 160 175 Z" fill="#9aa8c0" />
      <path d="M195 112 L 214 112 L 222 196 L 188 196 Z" fill="#7cc6ff" className="falls" />
      <ellipse cx="205" cy="200" rx="32" ry="10" fill="#bfe6ff" />
      <Tree x={120} y={210} s={0.9} />
      <Tree x={300} y={200} s={1} c="#4caf62" />
      <text x="292" y="150" fontSize="26">🏃</text>
    </g>
  ),
  'place-value': (
    <g>
      <Mountain x={735} y={190} s={1.15} />
      <Mountain x={815} y={185} s={0.9} />
      <Mountain x={870} y={200} s={0.6} />
      <path d="M735 110 L735 86" stroke="#6b4a2f" strokeWidth="3" />
      <path d="M735 86 L758 93 L735 100 Z" fill="#ff6b6b" className="flag" />
      <Tree x={665} y={215} s={0.7} />
    </g>
  ),
  strategies: (
    <g>
      <path d="M380 395 C 430 430, 560 435, 620 395" stroke="#fff4c8" strokeWidth="18" fill="none" strokeLinecap="round" opacity=".9" />
      <Palm x={420} y={370} s={1} />
      <Palm x={585} y={360} s={0.85} />
      <g transform="translate(500 330)">
        <rect x="-11" y="-46" width="22" height="50" fill="#fff" />
        <rect x="-11" y="-34" width="22" height="9" fill="#ff6b6b" />
        <rect x="-11" y="-14" width="22" height="9" fill="#ff6b6b" />
        <path d="M-15 -46 L15 -46 L0 -62 Z" fill="#ff6b6b" />
        <circle cx="0" cy="-52" r="4" fill="#ffd93d" className="beam" />
      </g>
    </g>
  ),
  fractions: (
    <g>
      <Tree x={140} y={510} s={1.1} />
      <Tree x={180} y={480} s={1.3} c="#2f8a48" />
      <Tree x={235} y={500} s={1.05} c="#4caf62" />
      <Tree x={275} y={545} s={0.95} />
      <Tree x={160} y={565} s={0.85} c="#2f8a48" />
      <g transform="translate(225 575)">
        <circle r="14" fill="#ff6b6b" />
        <circle r="3" cx="-5" cy="-3" fill="#fff" />
        <circle r="3" cx="5" cy="2" fill="#fff" />
        <rect x="-3" y="0" width="6" height="14" fill="#fff4e0" />
      </g>
    </g>
  ),
  money: (
    <g>
      <Stall x={745} y={510} c="#ff6b6b" />
      <Stall x={805} y={495} c="#4d96ff" />
      <Stall x={860} y={525} c="#c77dff" />
      <text x="770" y="572" fontSize="24">🍕</text>
      <circle cx="715" cy="560" r="9" fill="#ffd93d" stroke="#e5b800" strokeWidth="3" />
      <Palm x={700} y={500} s={0.7} />
    </g>
  ),
}

/** Christmas extras: a tree, presents and lights on each island. */
const FESTIVE: Record<string, ReactNode> = {
  facts: <g><text x="250" y="140" fontSize="30">🎄</text><text x="140" y="250" fontSize="20">🎁</text></g>,
  'place-value': <g><text x="855" y="140" fontSize="22">⛄</text><text x="690" y="245" fontSize="20">🎁</text></g>,
  strategies: (
    <g>
      <text x="455" y="425" fontSize="34">🎄</text>
      <text x="545" y="425" fontSize="20">🎁</text>
      <path d="M420 330 Q 500 360 585 322" stroke="#2a9d58" strokeWidth="2" fill="none" />
      {[0, 1, 2, 3, 4, 5, 6].map((i) => (
        <circle key={i} cx={430 + i * 24} cy={336 + Math.sin(i / 1.2) * 8 + (i > 3 ? -4 : 4)} r="4" fill={['#e63946', '#ffd93d', '#4d96ff'][i % 3]} className="twinkle" style={{ animationDelay: `${i * 0.2}s` }} />
      ))}
    </g>
  ),
  fractions: <g><text x="270" y="505" fontSize="34">🎄</text><text x="120" y="560" fontSize="20">🎁</text></g>,
  money: <g><text x="840" y="575" fontSize="20">🎁</text><text x="700" y="470" fontSize="22">🎅</text></g>,
}

/** Spots on each island where a creature lives once its skill is secure. */
function creatureSpots(id: string, n: number): [number, number][] {
  const p = PLACES[id]
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 + 0.4
    return [p.x + Math.cos(a) * p.rx * 0.62, p.y + Math.sin(a) * p.ry * 0.62 + 8]
  })
}

export function IslandMap({ progress, buddy, buddyIsland, chestReady, onIsland, onChest, festive = false }: {
  progress: Progress
  buddy: string
  buddyIsland: string
  chestReady: boolean
  onIsland: (id: string) => void
  onChest: () => void
  festive?: boolean
}) {
  const L = useNarrow() ? TALL : WIDE
  const shift = (id: string) => ({ dx: L.at[id].x - PLACES[id].x, dy: L.at[id].y - PLACES[id].y })
  const bid = PLACES[buddyIsland] ? buddyIsland : 'strategies'
  const bp = { ...PLACES[bid], ...L.at[bid] }
  return (
    <div className="map-wrap">
      <svg className={`map ${L === TALL ? 'tall' : 'wide'}`} viewBox={`0 0 ${L.w} ${L.h}`} role="img" aria-label="Map of the maths islands">
        <defs>
          <radialGradient id="sea" cx="50%" cy="45%" r="75%">
            <stop offset="0%" stopColor="#7fd3f7" />
            <stop offset="100%" stopColor="#3aa3e0" />
          </radialGradient>
          <pattern id="waves" width="90" height="60" patternUnits="userSpaceOnUse">
            <path d="M10 20 q 10 -8 20 0 t 20 0" stroke="#ffffff" strokeOpacity=".35" strokeWidth="3" fill="none" strokeLinecap="round" />
            <path d="M55 48 q 8 -6 16 0" stroke="#ffffff" strokeOpacity=".25" strokeWidth="3" fill="none" strokeLinecap="round" />
          </pattern>
        </defs>

        <rect width={L.w} height={L.h} rx="36" fill="url(#sea)" />
        <rect x="-100" width={L.w + 200} height={L.h} fill="url(#waves)" className="waves" />

        {ROUTES.map(([a, b]) => {
          const p = L.at[a], q = L.at[b]
          const mx = (p.x + q.x) / 2 + (q.y - p.y) * 0.15, my = (p.y + q.y) / 2 - (q.x - p.x) * 0.1
          return <path key={a + b} d={`M${p.x} ${p.y} Q ${mx} ${my} ${q.x} ${q.y}`} className="route" />
        })}

        {/* Sea life and a passing boat */}
        <g className="whale"><text x={L.extras.whale[0]} y={L.extras.whale[1]} fontSize="38">🐋</text>{festive && <SantaHatShape x={L.extras.whale[0] + 22} y={L.extras.whale[1] - 28} s={0.55} />}</g>
        {festive && (
          <g className="sleigh" pointerEvents="none">
            <text x="0" y="0" fontSize="30">🦌🦌🛷</text>
          </g>
        )}
        <g transform={`translate(0 ${L.extras.boatY})`}><g className="boat"><text x="0" y="0" fontSize="34">⛵</text>{festive && <SantaHatShape x={14} y={-30} s={0.45} />}</g></g>
        <text x={L.extras.turtle[0]} y={L.extras.turtle[1]} fontSize="30" className="bob-slow">🐢</text>
        <text x={L.extras.fish[0]} y={L.extras.fish[1]} fontSize="26" className="bob-slow">🐠</text>

        {ISLANDS.map((isl) => {
          const p = PLACES[isl.id]
          const skills = SKILLS.filter((s) => s.island === isl.id)
          const secure = skills.filter((s) => stateOf(progress, s.id).status === 'secure')
          const started = skills.some((s) => stateOf(progress, s.id).attempts.length > 0)
          const spots = creatureSpots(isl.id, skills.length)
          const labelW = Math.max(150, isl.name.length * 13 + 40)
          const { dx, dy } = shift(isl.id)
          return (
            <g key={isl.id} transform={`translate(${dx} ${dy})`}>
            <g
              className={`map-island ${started ? '' : 'unexplored'}`}
              role="button"
              tabIndex={0}
              aria-label={`${isl.name}: ${secure.length} of ${skills.length} creatures found`}
              onClick={() => onIsland(isl.id)}
              onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onIsland(isl.id)}
            >
              <path d={blobPath(p.x, p.y + 10, p.rx + 14, p.ry + 12, p.seed)} fill="#ffffff" opacity=".35" className="surf" />
              <path d={blobPath(p.x, p.y + 6, p.rx, p.ry, p.seed)} fill={p.shore} />
              <path d={blobPath(p.x, p.y, p.rx * 0.84, p.ry * 0.8, p.seed)} fill={p.land} />
              {SCENERY[isl.id]}
              {festive && FESTIVE[isl.id]}
              {skills.map((s, i) => {
                const [x, y] = spots[i]
                const ok = stateOf(progress, s.id).status === 'secure'
                return (
                  <text key={s.id} x={x} y={y} fontSize={ok ? 24 : 15} textAnchor="middle" className={ok ? 'map-creature' : 'map-egg'}>
                    {ok ? creatureFor(s.id) : '🥚'}
                  </text>
                )
              })}
              <g transform={`translate(${p.x} ${p.y + p.ry + 22}) scale(${L === TALL ? 1.3 : 1})`}>
                <rect x={-labelW / 2} y="-20" width={labelW} height="40" rx="20" fill="#fff" stroke="#1f2a44" strokeOpacity=".12" strokeWidth="3" />
                <text y="7" textAnchor="middle" className="map-label">{isl.emoji} {isl.name}</text>
                <g transform={`translate(${labelW / 2 - 6} -18)`}>
                  <circle r="16" fill="#ffd93d" stroke="#fff" strokeWidth="3" />
                  <text y="5" textAnchor="middle" className="map-count">{secure.length}/{skills.length}</text>
                </g>
              </g>
            </g>
            </g>
          )
        })}

        {chestReady && (
          <g transform={`translate(${shift('strategies').dx} ${shift('strategies').dy})`}><g className="map-chest" role="button" tabIndex={0} aria-label="Open today's mystery chest" onClick={onChest}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onChest()}>
            <circle cx="630" cy="420" r="30" fill="#fff8d9" opacity=".8" className="glow" />
            <text x="630" y="432" fontSize="34" textAnchor="middle">🎁</text>
          </g></g>
        )}

        <g transform={`translate(${bp.x - bp.rx * 0.45} ${bp.y - 18})`} className="map-buddy" pointerEvents="none">
          <ellipse cx="0" cy="22" rx="20" ry="6" fill="#000" opacity=".15" />
          <text textAnchor="middle" fontSize="44" y="16">{buddy}</text>
          {festive && <SantaHatShape x={4} y={-14} s={0.75} />}
          <text textAnchor="middle" fontSize="18" y="-30">📍</text>
        </g>
      </svg>
    </div>
  )
}
