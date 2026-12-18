import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

export interface StatRowProps {
  label: ReactNode
  value: ReactNode
  sub?: ReactNode
  accent?: boolean
  size?: 'md' | 'lg'
  className?: string
}

/** Label + big tabular number. */
export function StatRow({ label, value, sub, accent, size = 'md', className }: StatRowProps) {
  return (
    <div className={cn('flex items-baseline justify-between gap-4 py-2', className)}>
      <dt className="text-sm text-ink-1">{label}</dt>
      <dd className="flex items-baseline gap-2 text-right">
        <span
          className={cn(
            'font-display font-bold tabular leading-none tracking-tight',
            size === 'lg' ? 'text-4xl' : 'text-2xl',
            accent ? 'text-stripe' : 'text-ink-0',
          )}
        >
          {value}
        </span>
        {sub ? <span className="text-xs text-ink-2">{sub}</span> : null}
      </dd>
    </div>
  )
}

/** Wrap StatRows in a <dl> for correct semantics. */
export function StatList({ children, className }: { children: ReactNode; className?: string }) {
  return <dl className={cn('divide-y divide-line', className)}>{children}</dl>
}
