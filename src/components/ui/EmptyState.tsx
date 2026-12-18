import type { ComponentType, ReactNode } from 'react'
import { cn } from '@/lib/cn'

export interface EmptyStateProps {
  title: string
  children?: ReactNode
  icon?: ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' }>
  action?: ReactNode
  className?: string
}

export function EmptyState({ title, children, icon: Icon, action, className }: EmptyStateProps) {
  return (
    <div className={cn('flex flex-col items-center rounded-card border border-dashed border-line px-6 py-10 text-center', className)}>
      {Icon ? (
        <span className="mb-3 inline-flex size-12 items-center justify-center rounded-full bg-bg-2 text-ink-1">
          <Icon aria-hidden="true" className="size-6" />
        </span>
      ) : null}
      <h2 className="font-display text-xl font-bold uppercase tracking-tight text-ink-0">{title}</h2>
      {children ? <div className="mt-1 max-w-sm text-sm text-ink-1">{children}</div> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  )
}
