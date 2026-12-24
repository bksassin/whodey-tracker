import { useId } from 'react'
import { useMyTeam } from '@/hooks/useMyTeam'
import { cn } from '@/lib/cn'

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
  /** Optional end-zone fills (team colors) with readable text; default: Bengals orange / neutral. */
  endZones?: { left: EndZoneFill; right: EndZoneFill }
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
  const myAbbr = useMyTeam().team.abbr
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

  const ezFill = (abbr: string) => (abbr === myAbbr ? 'var(--color-stripe-deep)' : 'var(--color-bg-2)')
  const ezText = endZones ? { left: endZones.left.fg, right: endZones.right.fg } : { left: 'var(--color-ink-0)', right: 'var(--color-ink-0)' }
  const ezOpacity = endZones ? 0.85 : 0.55
  const rzStart = possessionDir === 'right' ? 80 : 0
  const yardNums = [10, 20, 30, 40, 50, 60, 70, 80, 90]

  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={aria} className={cn('block h-auto w-full select-none', className)}>
      <defs>
        <linearGradient id={`rz-${uid}`} x1="0" x2={possessionDir === 'left' ? '0' : '1'} y1="0" y2="0">
          <stop offset="0" stopColor="var(--color-stripe)" stopOpacity={possessionDir === 'left' ? 0.28 : 0.04} />
          <stop offset="1" stopColor="var(--color-stripe)" stopOpacity={possessionDir === 'left' ? 0.04 : 0.28} />
        </linearGradient>
        <clipPath id={`clip-${uid}`}>
          <rect x="0" y="0" width={W} height={H} rx="18" />
        </clipPath>
      </defs>
      <g clipPath={`url(#clip-${uid})`}>
        {/* Turf: alternating 5-yard bands for depth. */}
        <rect x="0" y="0" width={W} height={H} fill="#101412" />
        {Array.from({ length: 20 }, (_, i) =>
          i % 2 === 0 ? <rect key={i} x={xOf(i * 5)} y="0" width={5 * Y} height={H} fill="#131916" /> : null,
        )}
        {/* End zones */}
        <rect x="0" y="0" width={10 * Y} height={H} fill={endZones?.left.bg ?? ezFill(leftAbbr)} />
        <rect x={xOf(100)} y="0" width={10 * Y} height={H} fill={endZones?.right.bg ?? ezFill(rightAbbr)} />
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
          fill={ezText.left}
          opacity={ezOpacity}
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
          fill={ezText.right}
          opacity={ezOpacity}
        >
          {rightAbbr}
        </text>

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
            strokeOpacity={i === 0 || i === 20 ? 0.6 : i % 2 === 0 ? 0.22 : 0.1}
            strokeWidth={i === 0 || i === 20 ? 4 : 2}
          />
        ))}
        {/* Hash marks: each yard, along both sidelines and the two inner hash rows */}
        <g stroke="var(--color-ink-0)" strokeOpacity="0.18" strokeWidth="2">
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
        <g fontFamily="var(--font-display)" fontWeight="700" fontSize="40" fill="var(--color-ink-0)" fillOpacity="0.32" textAnchor="middle">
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

        {/* First-down line (stripe) and line of scrimmage */}
        {fd != null && ball != null && fd !== ball ? (
          <line x1={xOf(fd)} x2={xOf(fd)} y1="0" y2={H} stroke="var(--color-stripe)" strokeWidth="6" />
        ) : null}
        {ball != null ? (
          <line x1={xOf(ball)} x2={xOf(ball)} y1="0" y2={H} stroke="var(--color-ink-0)" strokeOpacity="0.55" strokeWidth="3" strokeDasharray="10 8" />
        ) : null}

        {/* Ball + possession chevron */}
        {ball != null ? (
          <g transform={`translate(${xOf(ball)} ${H / 2})`}>
            {possessionDir ? (
              <path
                d={possessionDir === 'right' ? 'M34 -22 L62 0 L34 22 Z' : 'M-34 -22 L-62 0 L-34 22 Z'}
                fill="var(--color-stripe)"
              />
            ) : null}
            <ellipse cx="0" cy="0" rx="26" ry="16" fill="#8A4B22" stroke="var(--color-ink-0)" strokeWidth="3" />
            <line x1="-10" x2="10" y1="0" y2="0" stroke="var(--color-ink-0)" strokeWidth="3" />
            {[-6, 0, 6].map((dx) => (
              <line key={dx} x1={dx} x2={dx} y1="-4" y2="4" stroke="var(--color-ink-0)" strokeWidth="2.5" />
            ))}
          </g>
        ) : null}
      </g>
      <rect x="1.5" y="1.5" width={W - 3} height={H - 3} rx="17" fill="none" stroke="var(--color-line)" strokeWidth="3" />
    </svg>
  )
}
