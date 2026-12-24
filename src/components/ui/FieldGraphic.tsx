import { useId } from 'react'
import { cn } from '@/lib/cn'
import { teamLogoUrl } from '@/lib/teamLogo'

export interface FieldGraphicProps {
  /** 0..100 measured from the LEFT goal line. null = unknown (no ball drawn). */
  ballOn: number | null
  possessionDir: 'left' | 'right' | null
  /** Team defending the RIGHT end zone is drawn there; the left end zone shows awayAbbr. */
  homeAbbr: string
  awayAbbr: string
  redZone: boolean
  firstDownAt?: number | null
  /** Team with the ball, for the accessible description. */
  possessionAbbr?: string | null
  /** End-zone fills (team colors) with readable text. */
  endZones: { left: EndZoneFill; right: EndZoneFill }
  className?: string
}

export interface EndZoneFill {
  bg: string
  fg: string
}

// Geometry: 10 units per yard. 10-yard end zones + 100-yard field = 1200 wide.
const Y = 10
const W = 120 * Y
const H = 360
const xOf = (yard: number) => (10 + yard) * Y

function clamp(n: number) {
  return Math.max(0, Math.min(100, n))
}

/** "CIN 34", "midfield", from a 0..100 left-origin position. */
export function fieldPositionLabel(ballOn: number, leftAbbr: string, rightAbbr: string): string {
  const b = Math.round(ballOn)
  if (b === 50) return 'midfield'
  return b < 50 ? `${leftAbbr} ${b}` : `${rightAbbr} ${100 - b}`
}

/** Original stylized field. Left end zone = awayAbbr, right end zone = homeAbbr. */
export function FieldGraphic({ ballOn, possessionDir, homeAbbr, awayAbbr, redZone, firstDownAt, possessionAbbr, endZones, className }: FieldGraphicProps) {
  const uid = useId().replace(/:/g, '')
  const leftAbbr = awayAbbr.toUpperCase()
  const rightAbbr = homeAbbr.toUpperCase()
  const ball = ballOn == null ? null : clamp(ballOn)
  const fd = firstDownAt == null ? null : clamp(firstDownAt)

  const desc: string[] = []
  if (ball != null) {
    desc.push(`Ball on ${fieldPositionLabel(ball, leftAbbr, rightAbbr)}`)
    if (possessionDir) desc.push(`${possessionAbbr ? `${possessionAbbr} ` : ''}driving toward the ${possessionDir === 'right' ? rightAbbr : leftAbbr} end zone`)
    if (fd != null && fd !== ball) desc.push(`first down at the ${fieldPositionLabel(fd, leftAbbr, rightAbbr)}`)
    if (redZone) desc.push('in the red zone')
  } else {
    desc.push('Ball position not available')
  }
  const aria = `Football field. ${desc.join(', ')}.`

  const midfield = teamLogoUrl(rightAbbr)
  const rzStart = possessionDir === 'right' ? 80 : 0
  const yardNums = [10, 20, 30, 40, 50, 60, 70, 80, 90]

  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={aria} className={cn('block h-auto w-full select-none', className)}>
      <defs>
        <linearGradient id={`rz-${uid}`} x1="0" x2={possessionDir === 'left' ? '0' : '1'} y1="0" y2="0">
          <stop offset="0" stopColor="#FF3B30" stopOpacity={possessionDir === 'left' ? 0.5 : 0.08} />
          <stop offset="1" stopColor="#FF3B30" stopOpacity={possessionDir === 'left' ? 0.08 : 0.5} />
        </linearGradient>
        {/* Stadium light: brighter in the middle, darker at the sidelines. */}
        <radialGradient id={`light-${uid}`} cx="0.5" cy="0.45" r="0.75">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.10" />
          <stop offset="0.55" stopColor="#000000" stopOpacity="0" />
          <stop offset="1" stopColor="#000000" stopOpacity="0.42" />
        </radialGradient>
        <clipPath id={`clip-${uid}`}>
          <rect x="0" y="0" width={W} height={H} rx="18" />
        </clipPath>
      </defs>
      <g clipPath={`url(#clip-${uid})`}>
        {/* Turf: alternating 5-yard bands for depth. */}
        <rect x="0" y="0" width={W} height={H} fill="#1C5230" />
        {Array.from({ length: 20 }, (_, i) =>
          i % 2 === 0 ? <rect key={i} x={xOf(i * 5)} y="0" width={5 * Y} height={H} fill="#22603A" /> : null,
        )}
        {/* End zones */}
        <rect x="0" y="0" width={10 * Y} height={H} fill={endZones.left.bg} />
        <rect x={xOf(100)} y="0" width={10 * Y} height={H} fill={endZones.right.bg} />
        <text
          x={5 * Y}
          y={H / 2}
          transform={`rotate(-90 ${5 * Y} ${H / 2})`}
          textAnchor="middle"
          dominantBaseline="central"
          fontFamily="var(--font-display)"
          fontWeight="900"
          fontSize="56"
          letterSpacing="6"
          fill={endZones.left.fg}
        >
          {leftAbbr}
        </text>
        <text
          x={xOf(105)}
          y={H / 2}
          transform={`rotate(90 ${xOf(105)} ${H / 2})`}
          textAnchor="middle"
          dominantBaseline="central"
          fontFamily="var(--font-display)"
          fontWeight="900"
          fontSize="56"
          letterSpacing="6"
          fill={endZones.right.fg}
        >
          {rightAbbr}
        </text>

        {midfield ? <image href={midfield} x={xOf(50) - 80} y={H / 2 - 80} width="160" height="160" opacity="0.55" /> : null}

        {/* Red zone wash */}
        {redZone && possessionDir ? <rect x={xOf(rzStart)} y="0" width={20 * Y} height={H} fill={`url(#rz-${uid})`} /> : null}

        {/* Yard lines every 5, goal lines heavier */}
        {Array.from({ length: 21 }, (_, i) => (
          <line
            key={i}
            x1={xOf(i * 5)}
            x2={xOf(i * 5)}
            y1="0"
            y2={H}
            stroke="var(--color-ink-0)"
            strokeOpacity={i === 0 || i === 20 ? 0.9 : i % 2 === 0 ? 0.5 : 0.24}
            strokeWidth={i === 0 || i === 20 ? 4 : 2}
          />
        ))}
        {/* Hash marks: each yard, along both sidelines and the two inner hash rows */}
        <g stroke="var(--color-ink-0)" strokeOpacity="0.32" strokeWidth="2">
          {Array.from({ length: 99 }, (_, i) => {
            const x = xOf(i + 1)
            if ((i + 1) % 5 === 0) return null
            return (
              <g key={i}>
                <line x1={x} x2={x} y1="4" y2="18" />
                <line x1={x} x2={x} y1={H * 0.4 - 7} y2={H * 0.4 + 7} />
                <line x1={x} x2={x} y1={H * 0.6 - 7} y2={H * 0.6 + 7} />
                <line x1={x} x2={x} y1={H - 18} y2={H - 4} />
              </g>
            )
          })}
        </g>
        {/* Yard numbers every 10 */}
        <g fontFamily="var(--font-display)" fontWeight="700" fontSize="40" fill="var(--color-ink-0)" fillOpacity="0.7" textAnchor="middle">
          {yardNums.map((n) => {
            const label = String(Math.min(n, 100 - n))
            return (
              <g key={n}>
                <text x={xOf(n)} y={H - 46}>
                  {label}
                </text>
                <text x={xOf(n)} y={74}>
                  {label}
                </text>
              </g>
            )
          })}
        </g>

        <rect x="0" y="0" width={W} height={H} fill={`url(#light-${uid})`} />

        {/* As on TV: yellow first-down line, blue line of scrimmage */}
        {fd != null && ball != null && fd !== ball ? (
          <line x1={xOf(fd)} x2={xOf(fd)} y1="0" y2={H} stroke="#FFD60A" strokeWidth="8" />
        ) : null}
        {ball != null ? (
          <line x1={xOf(ball)} x2={xOf(ball)} y1="0" y2={H} stroke="#4DA3FF" strokeWidth="6" />
        ) : null}

        {/* Ball + possession chevron */}
        {ball != null ? (
          // Slides to its new spot after each play.
          <g className="transition-transform duration-700 ease-out motion-reduce:transition-none" style={{ transform: `translate(${xOf(ball)}px, ${H / 2}px)` }}>
            {possessionDir ? (
              <path
                d={possessionDir === 'right' ? 'M46 -26 L78 0 L46 26 Z' : 'M-46 -26 L-78 0 L-46 26 Z'}
                fill="var(--color-ink-0)"
              />
            ) : null}
            <ellipse cx="0" cy="0" rx="36" ry="22" fill="#8A4B22" stroke="var(--color-ink-0)" strokeWidth="3" />
            <line x1="-14" x2="14" y1="0" y2="0" stroke="var(--color-ink-0)" strokeWidth="3" />
            {[-8, 0, 8].map((dx) => (
              <line key={dx} x1={dx} x2={dx} y1="-6" y2="6" stroke="var(--color-ink-0)" strokeWidth="2.5" />
            ))}
          </g>
        ) : null}
      </g>
      <rect x="1.5" y="1.5" width={W - 3} height={H - 3} rx="17" fill="none" stroke="var(--color-line)" strokeWidth="3" />
    </svg>
  )
}
