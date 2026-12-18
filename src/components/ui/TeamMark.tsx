import { cn } from '@/lib/cn'
import { BENGALS } from '@/lib/teams'

export interface TeamMarkProps {
  abbr: string
  size?: 'sm' | 'md' | 'lg' | 'xl'
  /** Accessible name; omit when the team name is already visible next to the mark. */
  label?: string
  className?: string
}

const sizes = {
  sm: 'size-8 text-[13px] rounded-lg',
  md: 'size-10 text-base rounded-[10px]',
  lg: 'size-14 text-xl rounded-card',
  xl: 'size-20 text-3xl rounded-2xl',
}

/** Original abstract team mark: abbreviation on a neutral tile. No logos. */
export function TeamMark({ abbr, size = 'md', label, className }: TeamMarkProps) {
  const isHome = abbr.toUpperCase() === BENGALS.abbr
  return (
    <span
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn(
        'inline-flex shrink-0 items-center justify-center font-display font-black uppercase leading-none tracking-tight',
        sizes[size],
        isHome
          ? 'bg-stripe text-bg-0 shadow-[inset_0_-6px_0_0_var(--color-stripe-deep)]'
          : 'border border-line bg-bg-2 text-ink-0 shadow-[inset_0_-6px_0_0_rgba(0,0,0,0.25)]',
        className,
      )}
    >
      {abbr.toUpperCase()}
    </span>
  )
}
