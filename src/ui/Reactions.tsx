import { festiveNow, PARTY_COLOURS, XMAS_COLOURS } from './festive'
import { useState } from 'react'


/** A burst of confetti that sweeps across the whole screen from the left. */
export function ConfettiSweep({ count = 70 }: { count?: number }) {
  const [bits] = useState(() =>
    Array.from({ length: count }, (_, i) => ({
      top: 5 + Math.random() * 80,
      rise: -60 + Math.random() * 120,
      delay: Math.random() * 0.35,
      duration: 1.1 + Math.random() * 0.8,
      colour: (festiveNow() ? XMAS_COLOURS : PARTY_COLOURS)[i % 6],
      size: 8 + Math.random() * 9,
      round: Math.random() < 0.3,
    })),
  )
  return (
    <div className="sweep" aria-hidden="true">
      {bits.map((b, i) => (
        <span
          key={i}
          style={{
            top: `${b.top}%`,
            animationDelay: `${b.delay}s`,
            animationDuration: `${b.duration}s`,
            background: b.colour,
            width: b.size,
            height: b.round ? b.size : b.size * 0.55,
            borderRadius: b.round ? '50%' : 2,
            ['--rise' as string]: `${b.rise}px`,
          }}
        />
      ))}
    </div>
  )
}

/** A few sad cows that wobble up from the bottom of the screen and fade. */
export function SadCows({ count = 5 }: { count?: number }) {
  const [cows] = useState(() =>
    Array.from({ length: count }, (_, i) => ({
      left: 6 + (i * 88) / Math.max(1, count - 1) + (Math.random() * 6 - 3),
      delay: Math.random() * 0.3,
      size: 44 + Math.random() * 22,
    })),
  )
  return (
    <div className="sad-cows" aria-hidden="true">
      {cows.map((c, i) => (
        <span key={i} className="sad-cow" style={{ left: `${c.left}%`, animationDelay: `${c.delay}s`, fontSize: c.size }}>
          🐮<span className="tear">💧</span>
        </span>
      ))}
    </div>
  )
}
