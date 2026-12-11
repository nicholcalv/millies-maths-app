/* Small dependency-free SVG charts for the parent dashboard. Each mark has a hover tooltip. */

const W = 600
const H = 170
const PAD = { l: 34, r: 22, t: 22, b: 26 }

function niceMax(v: number, step: number): number {
  return Math.max(step, Math.ceil(v / step) * step)
}

/** Rounded only at the data end, square on the baseline. */
function barPath(x: number, y: number, w: number, h: number, r = 4): string {
  if (h <= 0) return ''
  const rr = Math.min(r, w / 2, h)
  return `M${x} ${y + h} V${y + rr} Q${x} ${y} ${x + rr} ${y} H${x + w - rr} Q${x + w} ${y} ${x + w} ${y + rr} V${y + h} Z`
}

export function BarChart({ data, label, unit, tickEvery = 7 }: {
  data: { key: string; value: number; tip: string; tick?: string }[]
  label: string
  unit: string
  tickEvery?: number
}) {
  const max = niceMax(Math.max(0, ...data.map((d) => d.value)), 10)
  const iw = W - PAD.l - PAD.r
  const ih = H - PAD.t - PAD.b
  const slot = iw / data.length
  const bw = Math.max(3, slot - 2)
  const y = (v: number) => PAD.t + ih - (v / max) * ih
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      {[0, max / 2, max].map((t) => (
        <g key={t}>
          <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} className="grid" />
          <text x={PAD.l - 6} y={y(t) + 4} textAnchor="end" className="axis">{t}</text>
        </g>
      ))}
      <text x={PAD.l - 6} y={10} textAnchor="end" className="axis unit">{unit}</text>
      {data.map((d, i) => {
        const x = PAD.l + i * slot + (slot - bw) / 2
        return (
          <g key={d.key} className="mark">
            <rect x={PAD.l + i * slot} y={PAD.t} width={slot} height={ih} fill="transparent">
              <title>{d.tip}</title>
            </rect>
            <path d={barPath(x, y(d.value), bw, PAD.t + ih - y(d.value))} className="bar" pointerEvents="none" />
            {d.tick && i % tickEvery === 0 && <text x={x + bw / 2} y={H - 8} textAnchor="middle" className="axis">{d.tick}</text>}
          </g>
        )
      })}
    </svg>
  )
}

export function LineChart({ data, label }: {
  data: { key: string; value: number | null; tip: string; tick: string }[]
  label: string
}) {
  const iw = W - PAD.l - PAD.r
  const ih = H - PAD.t - PAD.b
  const step = iw / Math.max(1, data.length - 1)
  const x = (i: number) => PAD.l + i * step
  const y = (v: number) => PAD.t + ih - (v / 100) * ih
  const pts = data.map((d, i) => (d.value === null ? null : [x(i), y(d.value)] as const))
  let path = ''
  pts.forEach((p, i) => {
    if (!p) return
    path += `${i > 0 && pts[i - 1] ? 'L' : 'M'}${p[0]} ${p[1]} `
  })
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      {[0, 50, 100].map((t) => (
        <g key={t}>
          <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} className="grid" />
          <text x={PAD.l - 6} y={y(t) + 4} textAnchor="end" className="axis">{t}%</text>
        </g>
      ))}
      <line x1={PAD.l} x2={W - PAD.r} y1={y(80)} y2={y(80)} className="target" />
      <text x={PAD.l + 4} y={y(80) + 14} className="axis">mastery level 80%</text>
      <path d={path} className="line" />
      {data.map((d, i) => (
        <g key={d.key} className="mark">
          <rect x={x(i) - step / 2} y={PAD.t} width={step} height={ih} fill="transparent"><title>{d.tip}</title></rect>
          {d.value !== null && <circle cx={x(i)} cy={y(d.value)} r="5" className="dot" pointerEvents="none" />}
          <text x={x(i)} y={H - 8} textAnchor="middle" className="axis">{d.tick}</text>
        </g>
      ))}
    </svg>
  )
}

/** Horizontal progress bar: secure (solid) then learning (light), out of total. */
export function ProgressRow({ label, secure, learning, total }: { label: string; secure: number; learning: number; total: number }) {
  const s = (secure / total) * 100
  const l = (learning / total) * 100
  return (
    <div className="prow" title={`${label}: ${secure} secure, ${learning} learning, ${total - secure - learning} not started`}>
      <span className="prow-label">{label}</span>
      <div className="prow-bar">
        <div className="seg secure" style={{ width: `${s}%` }} />
        <div className="seg learning" style={{ width: `${l}%` }} />
      </div>
      <span className="prow-num">{secure}/{total}</span>
    </div>
  )
}
