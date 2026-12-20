import type { LiveGame } from '@/lib/types'
import { cn } from '@/lib/cn'
import { PlainPlayLine } from './Plain'

const ACCENT = { borderLeftWidth: 3, borderLeftColor: 'var(--color-stripe)' } as const

export function lastPlayText(live: LiveGame): string | null {
  return live.situation?.lastPlayText ?? live.drives[0]?.plays[0]?.text ?? null
}

/** `accent`: Bengals-orange left edge (Home live card). */
export function LastPlay({ live, className, accent = false }: { live: LiveGame; className?: string; accent?: boolean }) {
  const text = lastPlayText(live)
  if (!text) return null
  // The full play (type, turnover flag) when the latest drive's newest play is the same one.
  const newest = live.drives[0]?.plays[0]
  const play = newest && newest.text === text ? newest : { type: '', text }
  return (
    <div className={cn('rounded-lg border border-line bg-bg-2/60 px-3 py-2.5', className)} style={accent ? ACCENT : undefined}>
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-2">Last play</p>
      <PlainPlayLine play={play} teams={[live.home, live.away]} className="mt-1.5" />
      <p className="mt-1 text-sm text-ink-0">{text}</p>
    </div>
  )
}
