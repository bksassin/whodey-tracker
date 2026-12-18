import { useId } from 'react'
import { cn } from '@/lib/cn'

export interface ToggleProps {
  label: string
  description?: string
  checked: boolean
  onChange: (checked: boolean) => void
}

/** Accessible switch row (role="switch"), whole row is a 44px+ target. */
export function Toggle({ label, description, checked, onChange }: ToggleProps) {
  const id = useId()
  return (
    <div className="flex items-center gap-3">
      <div className="min-w-0 flex-1">
        <label htmlFor={id} className="block text-sm font-semibold text-ink-0">
          {label}
        </label>
        {description ? (
          <p id={`${id}-d`} className="mt-0.5 text-xs text-ink-1">
            {description}
          </p>
        ) : null}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-describedby={description ? `${id}-d` : undefined}
        onClick={() => onChange(!checked)}
        className="inline-flex min-h-11 min-w-14 shrink-0 items-center justify-center rounded-full"
      >
        <span
          aria-hidden="true"
          className={cn('relative inline-block h-7 w-12 rounded-full border transition-colors', checked ? 'border-stripe bg-stripe' : 'border-line bg-bg-2')}
        >
          <span
            className={cn('absolute top-0.5 size-[22px] rounded-full bg-ink-0 shadow transition-[left]', checked ? 'left-[22px]' : 'left-0.5')}
          />
        </span>
      </button>
    </div>
  )
}
