import { useState } from 'react'

const COLOURS = ['#ff6b6b', '#ffd93d', '#6bcB77', '#4d96ff', '#c77dff', '#ff9f1c']

export function Confetti({ count = 80 }: { count?: number }) {
  const [bits] = useState(
    () =>
      Array.from({ length: count }, (_, i) => ({
        left: Math.random() * 100,
        delay: Math.random() * 0.6,
        duration: 1.8 + Math.random() * 1.4,
        colour: COLOURS[i % COLOURS.length],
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
