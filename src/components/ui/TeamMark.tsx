import type { CSSProperties } from 'react'
import { cn } from '@/lib/cn'
import { teamColors, teamFill } from '@/lib/teamColors'
import { useTeamLogo } from './TeamLogo'

export interface TeamMarkProps {
  abbr: string
  size?: 'sm' | 'md' | 'lg' | 'xl'
  /** Accessible name; omit when the team name is already visible next to the mark. */
  label?: string
  className?: string
}

const sizes = {
  sm: { box: 'size-8 text-[13px] rounded-lg', band: 'bottom-1 h-[2px]', gap: 'bottom-[7px] h-[2px]' },
  md: { box: 'size-10 text-base rounded-[10px]', band: 'bottom-1.5 h-[2px]', gap: 'bottom-[10px] h-[2px]' },
  lg: { box: 'size-14 text-xl rounded-card', band: 'bottom-2 h-[3px]', gap: 'bottom-[14px] h-[3px]' },
  xl: { box: 'size-20 text-3xl rounded-2xl', band: 'bottom-3 h-1', gap: 'bottom-[20px] h-1' },
}

/**
 * A team's logo (src/lib/teamLogo.ts), or our own badge when there is none to show: the abbreviation on the team's main color, with two thin "jersey" stripes
 * in its second color along the bottom. While a slow logo loads, the badge steps in. Text color is picked by computed
 * contrast (see teamColors.ts), so it stays readable on every team.
 */
export function TeamMark({ abbr, size = 'md', label, className }: TeamMarkProps) {
  const logo = useTeamLogo(abbr)
  if (!logo.src) return <Badge abbr={abbr} size={size} label={label} className={className} />
  return (
    <span role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} className={cn('relative inline-flex shrink-0', sizes[size].box, className)}>
      {logo.loaded ? null : <Badge abbr={abbr} size={size} className="team-logo-wait absolute inset-0" />}
      <img
        src={logo.src}
        alt=""
        width={120}
        height={120}
        decoding="async"
        draggable={false}
        referrerPolicy="no-referrer"
        onLoad={logo.onLoad}
        onError={logo.onError}
        className={cn('relative size-full object-contain', !logo.loaded && 'opacity-0')}
      />
    </span>
  )
}

function Badge({ abbr, size = 'md', label, className }: TeamMarkProps) {
  const fill = teamFill(abbr)
  const stripe = teamColors(abbr).secondary
  const s = sizes[size]
  const style: CSSProperties = { backgroundColor: fill.bg, color: fill.fg }
  return (
    <span
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      style={style}
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center overflow-hidden pb-[3px] font-display font-black uppercase leading-none tracking-tight ring-1 ring-white/10 ring-inset',
        s.box,
        className,
      )}
    >
      <span aria-hidden="true" className={cn('absolute inset-x-0', s.band)} style={{ backgroundColor: stripe }} />
      <span aria-hidden="true" className={cn('absolute inset-x-0', s.gap)} style={{ backgroundColor: stripe }} />
      <span className="relative">{abbr.toUpperCase()}</span>
    </span>
  )
}
