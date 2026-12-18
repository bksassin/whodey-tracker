import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

export interface PageHeaderProps {
  title: string
  eyebrow?: string
  description?: ReactNode
  actions?: ReactNode
  className?: string
}

export function PageHeader({ title, eyebrow, description, actions, className }: PageHeaderProps) {
  return (
    <div className={cn('mb-5 flex flex-wrap items-end gap-3', className)}>
      <div className="min-w-0 flex-1">
        {eyebrow ? <p className="text-xs font-semibold uppercase tracking-[0.14em] text-stripe">{eyebrow}</p> : null}
        <h1 className="font-display text-4xl leading-none font-black uppercase tracking-tight text-ink-0 sm:text-5xl">{title}</h1>
        {description ? <div className="mt-2 text-sm text-ink-1">{description}</div> : null}
      </div>
      {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
    </div>
  )
}
