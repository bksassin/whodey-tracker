import { useEffect, useState } from 'react'
import { fmtAgo } from '@/lib/time'
import { cn } from '@/lib/cn'

export type FreshnessStatus = 'live' | 'stale' | 'error' | 'offline'

export interface FreshnessIndicatorProps {
  fetchedAt: string | null | undefined
  status: FreshnessStatus
  /** Seconds after which the data is shown as stale (amber). Default 90. */
  staleAfterSec?: number
  className?: string
}

export function FreshnessIndicator({ fetchedAt, status, staleAfterSec = 90, className }: FreshnessIndicatorProps) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [])

  const ageSec = fetchedAt ? (now - new Date(fetchedAt).getTime()) / 1000 : Infinity
  const level: 'ok' | 'stale' | 'error' | 'offline' =
    status === 'error' ? 'error' : status === 'offline' ? 'offline' : status === 'stale' || ageSec > staleAfterSec ? 'stale' : 'ok'

  const ago = fetchedAt ? fmtAgo(fetchedAt, now) : null
  const text =
    level === 'error'
      ? `Update failed${ago ? ` · last ${ago}` : ''}`
      : level === 'offline'
        ? `Offline${ago ? ` · saved ${ago}` : ''}`
        : ago
          ? `Updated ${ago}`
          : 'Not updated yet'

  const color = level === 'error' ? 'text-loss' : level === 'stale' ? 'text-tie' : level === 'offline' ? 'text-ink-1' : 'text-ink-2'
  const dot = level === 'error' ? 'bg-loss' : level === 'stale' ? 'bg-tie' : level === 'offline' ? 'bg-ink-2' : 'bg-win'

  return (
    <p className={cn('inline-flex items-center gap-1.5 text-xs tabular', color, className)}>
      <span aria-hidden="true" className={cn('size-1.5 rounded-full', dot)} />
      <span>{text}</span>
      {level === 'stale' ? <span className="sr-only">(data may be delayed)</span> : null}
    </p>
  )
}
