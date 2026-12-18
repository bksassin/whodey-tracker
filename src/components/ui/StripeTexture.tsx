import { useMemo } from 'react'
import { cn } from '@/lib/cn'

// Deterministic PRNG so SSR/CSR and re-renders match.
function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export interface StripeTextureProps {
  seed?: number
  /** 0.04 – 0.06 per the design spec. */
  opacity?: number
  color?: string
  className?: string
}

/**
 * Original procedural texture: 7–9 irregular, tapered diagonal bands at random spacing.
 * Deliberately not any helmet stripe arrangement: bands are diagonal, uneven and tapered.
 */
export function StripeTexture({ seed = 7, opacity = 0.05, color = 'var(--color-stripe)', className }: StripeTextureProps) {
  const paths = useMemo(() => {
    const rnd = mulberry32(seed)
    const n = 7 + Math.floor(rnd() * 3) // 7..9
    const out: string[] = []
    const W = 400
    const H = 200
    let x = -80 + rnd() * 40
    for (let i = 0; i < n; i++) {
      x += 30 + rnd() * 50
      const slant = 90 + rnd() * 60 // horizontal shift across the height
      const wTop = 3 + rnd() * 16 // tapered: different widths at each end
      const wBot = 1 + rnd() * 6
      const bow = (rnd() - 0.5) * 24 // slight curve
      const x0 = x
      const x1 = x - slant
      out.push(
        `M${x0.toFixed(1)} -10 L${(x0 + wTop).toFixed(1)} -10 ` +
          `Q${((x0 + x1) / 2 + wTop / 2 + bow).toFixed(1)} ${H / 2} ${(x1 + wBot).toFixed(1)} ${H + 10} ` +
          `L${x1.toFixed(1)} ${H + 10} ` +
          `Q${((x0 + x1) / 2 + bow).toFixed(1)} ${H / 2} ${x0.toFixed(1)} -10 Z`,
      )
      if (x > W + 120) break
    }
    return out
  }, [seed])

  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 400 200"
      preserveAspectRatio="xMidYMid slice"
      className={cn('pointer-events-none absolute inset-0 -z-10 h-full w-full', className)}
    >
      <g fill={color} opacity={opacity}>
        {paths.map((d, i) => (
          <path key={i} d={d} />
        ))}
      </g>
    </svg>
  )
}
