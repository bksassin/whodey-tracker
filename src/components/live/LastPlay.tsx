import type { LiveGame } from '@/lib/types'
import { cn } from '@/lib/cn'

export function lastPlayText(live: LiveGame): string | null {
  return live.situation?.lastPlayText ?? live.drives[0]?.plays[0]?.text ?? null
}

export function LastPlay({ live, className }: { live: LiveGame; className?: string }) {
  const text = lastPlayText(live)
  if (!text) return null
  return (
    <div className={cn('rounded-lg border border-line bg-bg-2/60 px-3 py-2.5', className)}>
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-2">Last play</p>
      <p className="mt-1 text-sm text-ink-0">{text}</p>
    </div>
  )
}
