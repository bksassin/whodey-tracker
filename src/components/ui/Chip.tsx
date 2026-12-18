import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

export type ChipVariant = 'live' | 'final' | 'tbd' | 'postponed' | 'canceled' | 'win' | 'loss' | 'tie' | 'info' | 'unofficial'

const styles: Record<ChipVariant, string> = {
  live: 'bg-live/15 text-live border-live/40',
  final: 'bg-bg-2 text-ink-0 border-line',
  tbd: 'bg-tie/10 text-tie border-tie/40',
  postponed: 'bg-tie/10 text-tie border-tie/40',
  canceled: 'bg-loss/10 text-loss border-loss/40',
  win: 'bg-win/12 text-win border-win/40',
  loss: 'bg-loss/12 text-loss border-loss/40',
  tie: 'bg-tie/12 text-tie border-tie/40',
  info: 'bg-bg-2 text-ink-1 border-line',
  unofficial: 'bg-transparent text-ink-1 border-line',
}

// Default text so color is never the only signal (W/L/T letters, LIVE text).
const defaults: Partial<Record<ChipVariant, string>> = {
  live: 'LIVE',
  final: 'FINAL',
  tbd: 'TBD',
  postponed: 'POSTPONED',
  canceled: 'CANCELED',
  win: 'W',
  loss: 'L',
  tie: 'T',
  unofficial: 'Unofficial',
}

export interface ChipProps {
  variant?: ChipVariant
  children?: ReactNode
  className?: string
  title?: string
}

export function Chip({ variant = 'info', children, className, title }: ChipProps) {
  const content = children ?? defaults[variant]
  return (
    <span
      title={title}
      className={cn(
        'inline-flex h-6 shrink-0 items-center gap-1.5 rounded-chip border px-2.5 text-[11px] font-semibold uppercase tracking-wider tabular whitespace-nowrap',
        styles[variant],
        className,
      )}
    >
      {variant === 'live' ? (
        <span aria-hidden="true" className="size-1.5 rounded-full bg-live animate-live-pulse" />
      ) : null}
      {content}
    </span>
  )
}

/** Alias: badges and chips share one implementation. */
export const Badge = Chip
