import type { CSSProperties } from 'react'
import { cn } from '@/lib/cn'
import { teamColors, teamFill } from '@/lib/teamColors'
import { useMyTeam } from '@/hooks/useMyTeam'

export interface NumberTileProps {
  /** Jersey number; null shows a dash. */
  jersey: string | null
  size?: 'sm' | 'md' | 'xl'
  /** Accessible name; omit when the number is already read out next to it. */
  label?: string
  className?: string
}

const sizes = {
  sm: { box: 'size-10 text-lg rounded-[10px]', band: 'bottom-1.5 h-[2px]', gap: 'bottom-[10px] h-[2px]' },
  md: { box: 'size-12 text-2xl rounded-xl', band: 'bottom-[7px] h-[2px]', gap: 'bottom-[12px] h-[2px]' },
  xl: { box: 'size-20 text-4xl rounded-2xl', band: 'bottom-3 h-1', gap: 'bottom-[20px] h-1' },
}

/**
 * A player's jersey number on the followed team's main color with two thin "jersey" stripes in its second color (Bengals: orange and black), in the same
 * style as TeamMark. Stands in for player photos (headshots are licensed, never shown).
 */
export function NumberTile({ jersey, size = 'sm', label, className }: NumberTileProps) {
  const myAbbr = useMyTeam().team.abbr
  const fill = teamFill(myAbbr)
  const stripe = teamColors(myAbbr).secondary
  const s = sizes[size]
  const style: CSSProperties = { backgroundColor: fill.bg, color: fill.fg }
  return (
    <span
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      style={style}
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center overflow-hidden pb-[5px] font-display font-black leading-none tracking-tight tabular ring-1 ring-white/10 ring-inset',
        s.box,
        className,
      )}
    >
      <span aria-hidden="true" className={cn('absolute inset-x-0', s.band)} style={{ backgroundColor: stripe }} />
      <span aria-hidden="true" className={cn('absolute inset-x-0', s.gap)} style={{ backgroundColor: stripe }} />
      <span className="relative">{jersey ?? '–'}</span>
    </span>
  )
}
