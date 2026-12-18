import { useEffect, useId, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { cn } from '@/lib/cn'

export interface SheetProps {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  children: ReactNode
  className?: string
}

/**
 * Bottom sheet on mobile, centered dialog on sm+. Uses the native <dialog> via showModal(),
 * which makes the rest of the page inert (focus trap) and handles Esc (cancel event).
 * Focus returns to the previously focused element on close.
 */
export function Sheet({ open, onClose, title, description, children, className }: SheetProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const restore = useRef<HTMLElement | null>(null)
  const titleId = useId()
  const descId = useId()

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) {
      restore.current = document.activeElement as HTMLElement | null
      d.showModal()
    } else if (!open && d.open) {
      d.close()
    }
  }, [open])

  useEffect(() => {
    const d = ref.current
    if (!d) return
    const onCancel = (e: Event) => {
      e.preventDefault()
      onClose()
    }
    const onCloseEvt = () => {
      restore.current?.focus?.()
      if (open) onClose()
    }
    d.addEventListener('cancel', onCancel)
    d.addEventListener('close', onCloseEvt)
    return () => {
      d.removeEventListener('cancel', onCancel)
      d.removeEventListener('close', onCloseEvt)
    }
  }, [onClose, open])

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={description ? descId : undefined}
      onClick={(e) => {
        // Click on the backdrop (the dialog element itself) closes.
        if (e.target === e.currentTarget) onClose()
      }}
      className={cn(
        'm-0 mt-auto max-h-[85dvh] w-full max-w-none overflow-hidden rounded-t-2xl border border-line bg-bg-2 p-0 text-ink-0 shadow-elevated',
        'sm:m-auto sm:max-w-lg sm:rounded-card',
        'open:animate-route-fade',
        className,
      )}
    >
      <div className="flex max-h-[85dvh] flex-col pb-safe">
        <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-line sm:hidden" aria-hidden="true" />
        <header className="flex items-start gap-3 px-4 pt-3 pb-2">
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="font-display text-2xl font-bold uppercase tracking-tight">
              {title}
            </h2>
            {description ? (
              <p id={descId} className="mt-0.5 text-sm text-ink-1">
                {description}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="-mr-2 inline-flex size-11 items-center justify-center rounded-lg text-ink-1 hover:bg-bg-1 hover:text-ink-0"
          >
            <X aria-hidden="true" className="size-5" />
          </button>
        </header>
        <div className="overflow-y-auto px-4 pb-4">{children}</div>
      </div>
    </dialog>
  )
}
