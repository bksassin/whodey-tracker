import { useEffect, useId, useRef, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { fmtAgo } from '@/lib/time'
import { cn } from '@/lib/cn'

export type FreshnessStatus = 'live' | 'stale' | 'error' | 'offline'

export interface FreshnessIndicatorProps {
  fetchedAt: string | null | undefined
  status: FreshnessStatus
  /** Seconds after which the data is shown as stale (amber). Default 90. */
  staleAfterSec?: number
  className?: string
  /** Makes the line a quiet "Refresh now" button (no pull-to-refresh in installed iOS apps). */
  onRefresh?: () => unknown
  /** A finished game: nothing more to update, so show nothing unless the fetch failed or we're offline. */
  final?: boolean
}

/** Shortest time the refresh icon spins, so a fast response still reads as "it did something". */
const MIN_SPIN_MS = 600

export function FreshnessIndicator({ fetchedAt, status, staleAfterSec = 90, className, onRefresh, final = false }: FreshnessIndicatorProps) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [])

  const [refreshing, setRefreshing] = useState(false)
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])
  const textId = useId()

  const ageSec = fetchedAt ? (now - new Date(fetchedAt).getTime()) / 1000 : Infinity
  const level: 'ok' | 'stale' | 'error' | 'offline' =
    status === 'error' ? 'error' : status === 'offline' ? 'offline' : status === 'stale' || ageSec > staleAfterSec ? 'stale' : 'ok'

  if (final && (level === 'ok' || level === 'stale')) return null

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

  const content = (
    <>
      <span aria-hidden="true" className={cn('size-1.5 rounded-full', dot)} />
      <span id={textId}>{text}</span>
      {level === 'stale' ? <span className="sr-only">(data may be delayed)</span> : null}
    </>
  )

  if (!onRefresh || level === 'offline') {
    return <p className={cn('inline-flex items-center gap-1.5 text-xs tabular', color, className)}>{content}</p>
  }

  const refresh = async () => {
    if (refreshing) return
    setRefreshing(true)
    const started = Date.now()
    try {
      await onRefresh()
    } finally {
      const wait = Math.max(0, MIN_SPIN_MS - (Date.now() - started))
      window.setTimeout(() => {
        if (alive.current) setRefreshing(false)
      }, wait)
    }
  }

  return (
    // Looks like the text line; the ::before pseudo-element stretches the hit area to 44 px without moving layout.
    <button
      type="button"
      onClick={() => void refresh()}
      aria-label="Refresh now"
      aria-describedby={textId}
      aria-busy={refreshing || undefined}
      className={cn(
        "press-fade relative inline-flex items-center gap-1.5 rounded text-xs tabular before:absolute before:-inset-x-2 before:-inset-y-3.5 before:content-[''] hover:text-ink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-stripe",
        color,
        className,
      )}
    >
      {content}
      <RefreshCw aria-hidden="true" className={cn('size-3 opacity-70', refreshing && 'motion-safe:animate-spin')} />
    </button>
  )
}
