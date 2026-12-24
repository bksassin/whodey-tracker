import { useId, useRef, type KeyboardEvent } from 'react'
import { cn } from '@/lib/cn'
import { haptic } from '@/lib/haptics'

export interface SegmentOption<T extends string | number> {
  value: T
  label: string
  /** Shorter label for phones (under 640 px); screen readers always get `label`. */
  shortLabel?: string
}

export interface SegmentedControlProps<T extends string | number> {
  label: string
  options: SegmentOption<T>[]
  value: T
  onChange: (value: T) => void
  className?: string
}

/** Radio-group semantics with roving tabindex and arrow-key navigation. */
export function SegmentedControl<T extends string | number>({ label, options, value, onChange, className }: SegmentedControlProps<T>) {
  const name = useId()
  const refs = useRef<Array<HTMLButtonElement | null>>([])
  const onKey = (e: KeyboardEvent, i: number) => {
    const dir = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
    if (!dir) return
    e.preventDefault()
    const next = (i + dir + options.length) % options.length
    const opt = options[next]
    if (!opt) return
    onChange(opt.value)
    refs.current[next]?.focus()
  }
  return (
    <div role="radiogroup" aria-label={label} className={cn('inline-flex rounded-card border border-line bg-bg-1 p-1', className)}>
      {options.map((o, i) => {
        const selected = o.value === value
        return (
          <button
            key={String(o.value)}
            ref={(el) => {
              refs.current[i] = el
            }}
            type="button"
            role="radio"
            name={name}
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => {
              if (!selected) haptic('tap')
              onChange(o.value)
            }}
            onKeyDown={(e) => onKey(e, i)}
            className={cn(
              'press min-h-11 min-w-11 flex-1 rounded-[9px] px-3 text-sm font-semibold tabular',
              selected ? 'bg-bg-2 text-ink-0 shadow-card ring-1 ring-stripe/40' : 'text-ink-1 hover:text-ink-0',
            )}
          >
            {o.shortLabel ? (
              <>
                <span aria-hidden="true" className="sm:hidden">{o.shortLabel}</span>
                <span className="max-sm:sr-only">{o.label}</span>
              </>
            ) : (
              o.label
            )}
          </button>
        )
      })}
    </div>
  )
}
