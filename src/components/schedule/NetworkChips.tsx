import type { Broadcast } from '@/lib/types'
import { cn } from '@/lib/cn'

export function NetworkChips({ broadcasts, className }: { broadcasts: Broadcast[]; className?: string }) {
  const nets = [...new Set(broadcasts.map((b) => b.network).filter(Boolean))]
  if (!nets.length) return null
  return (
    <span className={cn('flex flex-wrap gap-1', className)}>
      <span className="sr-only">Broadcast: </span>
      {nets.map((n) => (
        <span
          key={n}
          title={n}
          className="inline-flex h-5 max-w-[14rem] items-center rounded-chip border border-line bg-bg-2 px-2 text-[10px] font-semibold uppercase tracking-wider text-ink-1"
        >
          <span className="truncate">{n}</span>
        </span>
      ))}
    </span>
  )
}
