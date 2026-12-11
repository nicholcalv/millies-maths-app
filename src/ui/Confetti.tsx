import { festiveNow, PARTY_COLOURS, XMAS_COLOURS } from './festive'
import { useState } from 'react'


export function Confetti({ count = 80 }: { count?: number }) {
  const [bits] = useState(
    () =>
      Array.from({ length: count }, (_, i) => ({
        left: Math.random() * 100,
        delay: Math.random() * 0.6,
        duration: 1.8 + Math.random() * 1.4,
        colour: (festiveNow() ? XMAS_COLOURS : PARTY_COLOURS)[i % 6],
        rotate: Math.random() * 360,
        size: 8 + Math.random() * 8,
      })),
  )
  return (
    <div className="confetti" aria-hidden="true">
      {bits.map((b, i) => (
        <span
          key={i}
          style={{
            left: `${b.left}%`,
            animationDelay: `${b.delay}s`,
            animationDuration: `${b.duration}s`,
            background: b.colour,
            transform: `rotate(${b.rotate}deg)`,
            width: b.size,
            height: b.size * 0.6,
          }}
        />
      ))}
    </div>
  )
}
