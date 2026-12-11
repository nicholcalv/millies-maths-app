import { useEffect, useRef, useState } from 'react'

/** Big touch-friendly number pad that also accepts the laptop keyboard. */
export function NumberPad({ value, onChange, onSubmit, prefix, allowDecimal, disabled }: {
  value: string
  onChange: (v: string) => void
  onSubmit: () => void
  prefix?: string
  allowDecimal?: boolean
  disabled?: boolean
}) {
  const latest = useRef({ value, onChange, onSubmit, disabled, allowDecimal })
  latest.current = { value, onChange, onSubmit, disabled, allowDecimal }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const l = latest.current
      if (l.disabled) return
      if (/^[0-9]$/.test(e.key)) l.onChange((l.value + e.key).slice(0, 8))
      else if (e.key === '.' && l.allowDecimal && !l.value.includes('.')) l.onChange(l.value + '.')
      else if (e.key === 'Backspace') l.onChange(l.value.slice(0, -1))
      else if (e.key === 'Enter' && l.value) l.onSubmit()
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const press = (k: string) => {
    if (disabled) return
    if (k === '⌫') onChange(value.slice(0, -1))
    else if (k === '.') {
      if (!value.includes('.')) onChange(value + '.')
    } else onChange((value + k).slice(0, 8))
  }

  return (
    <div className="pad-wrap">
      <div className="pad-display" aria-live="polite">
        {prefix && <span className="pad-prefix">{prefix}</span>}
        {value || <span className="pad-placeholder">?</span>}
      </div>
      <div className="pad">
        {['7', '8', '9', '4', '5', '6', '1', '2', '3'].map((k) => (
          <button key={k} type="button" onClick={() => press(k)} disabled={disabled}>{k}</button>
        ))}
        <button type="button" onClick={() => press(allowDecimal ? '.' : '⌫')} disabled={disabled}>{allowDecimal ? '.' : '⌫'}</button>
        <button type="button" onClick={() => press('0')} disabled={disabled}>0</button>
        {allowDecimal ? (
          <button type="button" onClick={() => press('⌫')} disabled={disabled}>⌫</button>
        ) : (
          <button type="button" className="go" onClick={onSubmit} disabled={disabled || !value}>Go</button>
        )}
      </div>
      {allowDecimal && (
        <button type="button" className="go wide" onClick={onSubmit} disabled={disabled || !value}>Check</button>
      )}
    </div>
  )
}

export function ChoiceButtons({ options, onPick, disabled, picked, correctIndex }: {
  options: string[]
  onPick: (i: number) => void
  disabled?: boolean
  picked: number | null
  correctIndex?: number
}) {
  return (
    <div className="choices">
      {options.map((o, i) => {
        let cls = 'choice'
        if (picked !== null && correctIndex !== undefined) {
          if (i === correctIndex) cls += ' right'
          else if (i === picked) cls += ' wrong'
        }
        return (
          <button key={o} type="button" className={cls} onClick={() => onPick(i)} disabled={disabled}>
            <FractionText text={o} />
          </button>
        )
      })}
    </div>
  )
}

/** Renders "3/4" as a stacked fraction. */
export function FractionText({ text }: { text: string }) {
  const m = /^(\d+ )?(\d+|\?)\/(\d+)$/.exec(text)
  if (!m) return <>{text}</>
  return (
    <span className="frac-text">
      {m[1] && <span className="frac-whole">{m[1].trim()}</span>}
      <span className="frac-stack">
        <span>{m[2]}</span>
        <span>{m[3]}</span>
      </span>
    </span>
  )
}

/** Tap or drag to place a marker on a number line. Snaps to the ticks. */
export function NumberLineInput({ min, max, steps, minLabel, maxLabel, value, onChange, disabled, target }: {
  min: number
  max: number
  steps: number
  minLabel: string
  maxLabel: string
  value: number | null
  onChange: (v: number) => void
  disabled?: boolean
  target?: number
}) {
  const W = 640, x0 = 40, x1 = 600, y = 70
  const svgRef = useRef<SVGSVGElement>(null)
  const [dragging, setDragging] = useState(false)
  const toX = (v: number) => x0 + ((v - min) / (max - min)) * (x1 - x0)

  const placeAt = (clientX: number) => {
    if (disabled || !svgRef.current) return
    const r = svgRef.current.getBoundingClientRect()
    const sx = ((clientX - r.left) / r.width) * W
    const t = Math.round(((sx - x0) / (x1 - x0)) * steps)
    const clamped = Math.max(0, Math.min(steps, t))
    onChange(min + (clamped / steps) * (max - min))
  }

  const wholeEvery = steps / (max - min)

  return (
    <svg
      ref={svgRef}
      className="number-line"
      viewBox={`0 0 ${W} 130`}
      onPointerDown={(e) => {
        setDragging(true)
        placeAt(e.clientX)
      }}
      onPointerMove={(e) => dragging && placeAt(e.clientX)}
      onPointerUp={() => setDragging(false)}
      onPointerLeave={() => setDragging(false)}
      role="slider"
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value ?? undefined}
    >
      <rect x={0} y={0} width={W} height={130} fill="transparent" />
      <line x1={x0} x2={x1} y1={y} y2={y} className="nl-axis" />
      {Array.from({ length: steps + 1 }, (_, i) => {
        const big = i % wholeEvery === 0
        const x = x0 + (i / steps) * (x1 - x0)
        return <line key={i} x1={x} x2={x} y1={y - (big ? 18 : 11)} y2={y + (big ? 18 : 11)} className="nl-tick" />
      })}
      <text x={x0} y={y + 46} textAnchor="middle" className="nl-label">{minLabel}</text>
      <text x={x1} y={y + 46} textAnchor="middle" className="nl-label">{maxLabel}</text>
      {max - min > 1 &&
        Array.from({ length: max - min - 1 }, (_, i) => (
          <text key={i} x={toX(min + i + 1)} y={y + 46} textAnchor="middle" className="nl-label">{min + i + 1}</text>
        ))}
      {target !== undefined && <circle cx={toX(target)} cy={y} r={13} className="nl-target" />}
      {value !== null && (
        <g className="nl-marker">
          <path d={`M${toX(value)} ${y - 8} l-14 -26 h28 z`} />
        </g>
      )}
    </svg>
  )
}
