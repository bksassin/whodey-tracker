import { useEffect, useState } from 'react'
import { countdownTo, type Countdown as CountdownParts } from '@/lib/time'
import { cn } from '@/lib/cn'

function plural(n: number, unit: string) {
  return `${n} ${unit}${n === 1 ? '' : 's'}`
}

/** "Kickoff in 2 hours 14 minutes" (minute granularity so screen readers are not spammed). */
export function countdownLabel(c: CountdownParts, prefix = 'Kickoff in'): string {
  if (c.totalMs <= 0) return `${prefix.replace(/ in$/, '')} now`
  const parts: string[] = []
  if (c.days) parts.push(plural(c.days, 'day'))
  if (c.hours) parts.push(plural(c.hours, 'hour'))
  if (c.minutes || parts.length === 0) parts.push(plural(c.minutes, 'minute'))
  return `${prefix} ${parts.join(' ')}`
}

export interface CountdownProps {
  /** ISO kickoff. null/undefined hides the countdown. */
  to: string | null | undefined
  /** false when the kickoff time is not confirmed: the countdown is hidden. */
  timeValid?: boolean
  prefix?: string
  size?: 'md' | 'lg'
  /** 'units': "02h 14m 33s" blocks. 'clock': "02:14:33" (days, if any, as a "1d" prefix). */
  format?: 'units' | 'clock'
  className?: string
  /** Rendered once the target has passed. */
  onElapsed?: () => void
}

export function Countdown({ to, timeValid = true, prefix = 'Kickoff in', size = 'lg', format = 'units', className, onElapsed }: CountdownProps) {
  const [now, setNow] = useState(() => Date.now())
  const hidden = !to || !timeValid

  useEffect(() => {
    if (hidden) return
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [hidden])

  const c = to ? countdownTo(to, now) : null
  const elapsed = !!c && c.totalMs <= 0
  useEffect(() => {
    if (elapsed) onElapsed?.()
  }, [elapsed, onElapsed])

  if (hidden || !c || elapsed) return null

  if (format === 'clock') {
    const pad = (n: number) => n.toString().padStart(2, '0')
    const sep = <span className="text-stripe">:</span>
    return (
      <div role="timer" aria-live="off" aria-label={countdownLabel(c, prefix)} className={cn('font-display font-black leading-none tabular text-ink-0', className)}>
        <span aria-hidden="true">
          {c.days > 0 ? <span className="mr-1.5">{c.days}d</span> : null}
          {pad(c.hours)}
          {sep}
          {pad(c.minutes)}
          {sep}
          {/* Re-key only the seconds so they tick (the global reduced-motion rule turns the animation off). */}
          <span key={c.seconds} className="inline-block animate-tick">
            {pad(c.seconds)}
          </span>
        </span>
      </div>
    )
  }

  const units: Array<[number, string]> = c.days > 0
    ? [[c.days, 'd'], [c.hours, 'h'], [c.minutes, 'm'], [c.seconds, 's']]
    : [[c.hours, 'h'], [c.minutes, 'm'], [c.seconds, 's']]

  return (
    <div role="timer" aria-live="off" aria-label={countdownLabel(c, prefix)} className={cn('flex items-end gap-2 sm:gap-3', className)}>
      {units.map(([n, u], i) => (
        <div key={u} className="flex items-baseline" aria-hidden="true">
          <span
            // Re-key only the seconds digit so it ticks; other units stay still.
            key={i === units.length - 1 ? n : undefined}
            className={cn(
              'font-display font-black leading-none tabular text-ink-0',
              size === 'lg' ? 'text-5xl sm:text-6xl' : 'text-3xl',
              i === units.length - 1 && 'animate-tick',
            )}
          >
            {n.toString().padStart(2, '0')}
          </span>
          <span className={cn('ml-0.5 font-display font-bold uppercase text-stripe', size === 'lg' ? 'text-xl' : 'text-base')}>{u}</span>
        </div>
      ))}
    </div>
  )
}
