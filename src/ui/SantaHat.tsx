/** A little Santa hat drawn in SVG, to sit on top of an emoji buddy. */
export function SantaHatShape({ x = 0, y = 0, s = 1 }: { x?: number; y?: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} className="santa-hat">
      <path d="M-18 0 C -14 -20, 4 -30, 20 -22 C 14 -16, 12 -8, 16 0 Z" fill="#e63946" />
      <circle cx="21" cy="-21" r="5" fill="#fff" />
      <rect x="-21" y="-4" width="40" height="9" rx="4.5" fill="#fff" />
    </g>
  )
}

export function SantaHat({ className = '' }: { className?: string }) {
  return (
    <svg className={`santa-hat-svg ${className}`} viewBox="-24 -30 50 38" aria-hidden="true">
      <SantaHatShape />
    </svg>
  )
}
