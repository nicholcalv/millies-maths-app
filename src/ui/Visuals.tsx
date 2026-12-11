import type { Visual } from '../engine/types'

export function VisualView({ visual }: { visual: Visual }) {
  switch (visual.kind) {
    case 'fractionBar':
      return <FractionBar parts={visual.parts} shaded={visual.shaded} />
    case 'array':
      return <ArrayDots rows={visual.rows} cols={visual.cols} />
    case 'placeValue':
      return (
        <div className="pv-chart" role="img" aria-label="place value chart">
          {visual.digits.map((d, i) => (
            <div key={i} className="pv-col">
              <div className="pv-label">{visual.labels[i]}</div>
              <div className="pv-digit">{d}</div>
            </div>
          ))}
        </div>
      )
    case 'coins':
      return (
        <div className="coins" role="img" aria-label="coins">
          {visual.cents.map((c, i) => (
            <div key={i} className={`coin ${c >= 100 ? 'gold' : 'silver'}`}>
              {c >= 100 ? `$${c / 100}` : `${c}c`}
            </div>
          ))}
        </div>
      )
  }
}

export function FractionBar({ parts, shaded, width = 360 }: { parts: number; shaded: number; width?: number }) {
  const w = width / parts
  return (
    <svg className="fraction-bar" viewBox={`0 0 ${width + 4} 64`} role="img" aria-label={`${shaded} of ${parts} equal parts shaded`}>
      {Array.from({ length: parts }, (_, i) => (
        <rect key={i} x={2 + i * w} y={2} width={w} height={60} rx={i === 0 || i === parts - 1 ? 6 : 0} className={i < shaded ? 'shaded' : 'empty'} />
      ))}
    </svg>
  )
}

export function ArrayDots({ rows, cols }: { rows: number; cols: number }) {
  return (
    <svg viewBox={`0 0 ${cols * 28 + 8} ${rows * 28 + 8}`} className="array-dots" role="img" aria-label={`${rows} rows of ${cols}`}>
      {Array.from({ length: rows * cols }, (_, i) => (
        <circle key={i} cx={18 + (i % cols) * 28} cy={18 + Math.floor(i / cols) * 28} r={10} />
      ))}
    </svg>
  )
}
