import { useId, type ReactNode } from 'react'
import { cn } from '@/lib/cn'

export interface SectionProps {
  title: string
  action?: ReactNode
  children: ReactNode
  className?: string
}

export function Section({ title, action, children, className }: SectionProps) {
  const id = useId()
  return (
    <section aria-labelledby={id} className={cn('mt-8 first:mt-0', className)}>
      <div className="mb-3 flex min-h-11 items-center justify-between gap-3">
        <h2 id={id} className="font-display text-xl font-bold uppercase tracking-wide text-ink-0">
          {title}
        </h2>
        {action ? <div className="text-sm">{action}</div> : null}
      </div>
      {children}
    </section>
  )
}
