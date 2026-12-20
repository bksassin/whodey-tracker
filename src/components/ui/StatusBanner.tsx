import type { ReactNode } from 'react'
import { AlertTriangle, Clock, Info, WifiOff } from 'lucide-react'
import { cn } from '@/lib/cn'

export type StatusVariant = 'offline' | 'stale' | 'error' | 'info'

const conf: Record<StatusVariant, { cls: string; Icon: typeof Info }> = {
  offline: { cls: 'border-line bg-bg-2 text-ink-0', Icon: WifiOff },
  stale: { cls: 'border-tie/40 bg-tie/10 text-ink-0', Icon: Clock },
  error: { cls: 'border-loss/40 bg-loss/10 text-ink-0', Icon: AlertTriangle },
  info: { cls: 'border-line bg-bg-1 text-ink-0', Icon: Info },
}
const iconColor: Record<StatusVariant, string> = { offline: 'text-ink-1', stale: 'text-tie', error: 'text-loss', info: 'text-ink-1' }

export interface StatusBannerProps {
  variant: StatusVariant
  children: ReactNode
  action?: { label: string; onClick: () => void }
  className?: string
}

export function StatusBanner({ variant, children, action, className }: StatusBannerProps) {
  const { cls, Icon } = conf[variant]
  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      className={cn('flex items-center gap-3 rounded-card border px-3 py-2 text-sm', cls, className)}
    >
      <Icon aria-hidden="true" className={cn('size-4 shrink-0', iconColor[variant])} />
      <div className="min-w-0 flex-1">{children}</div>
      {action ? (
        <button
          type="button"
          onClick={action.onClick}
          className="press -my-1 min-h-11 shrink-0 rounded-lg px-3 font-semibold text-stripe hover:bg-bg-2"
        >
          {action.label}
        </button>
      ) : null}
    </div>
  )
}
