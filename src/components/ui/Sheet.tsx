import { useEffect, useId, useRef, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { cn } from '@/lib/cn'
import { haptic } from '@/lib/haptics'
import { prefersReducedMotion } from '@/lib/motion'

export interface SheetProps {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  children: ReactNode
  className?: string
}

/** Longest exit animation (app.css .sheet[data-closing]) plus a little slack. */
const CLOSE_MS = 300
/** Drag-to-close: past this distance (or 30% of the sheet), or a quick flick, closes. */
const DISMISS_PX = 110
const DISMISS_VELOCITY = 0.5 // px per ms

const isPhoneLayout = () => typeof window !== 'undefined' && !window.matchMedia?.('(min-width: 640px)').matches

interface Drag {
  id: number
  y0: number
  dy: number
  t: number
  v: number
  moved: boolean
}

/**
 * Bottom sheet on mobile, centered dialog on sm+. Uses the native <dialog> via showModal(),
 * which makes the rest of the page inert (focus trap) and handles Esc (cancel event).
 * Focus returns to the previously focused element on close.
 *
 * Motion (app.css .sheet): slides up with a spring-like ease and slides back down on close (a
 * short pop on sm+). On touch, the handle/title area can be dragged down to close. Reduced
 * motion: no slide, it just appears and disappears (dragging still works, without the snap).
 */
export function Sheet({ open, onClose, title, description, children, className }: SheetProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const restore = useRef<HTMLElement | null>(null)
  const drag = useRef<Drag | null>(null)
  const titleId = useId()
  const descId = useId()

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) {
      restore.current = document.activeElement as HTMLElement | null
      delete d.dataset.closing
      d.style.transform = ''
      d.style.transition = ''
      d.showModal()
      haptic('tap')
      return
    }
    if (!open && d.open) {
      if (prefersReducedMotion()) {
        d.close()
        return
      }
      // Play the exit animation, then close. It starts from wherever a drag left the sheet.
      let done = false
      const finish = () => {
        if (done) return
        done = true
        d.removeEventListener('animationend', onEnd)
        window.clearTimeout(timer)
        delete d.dataset.closing
        d.style.transform = ''
        d.style.transition = ''
        if (d.open) d.close()
      }
      const onEnd = (e: AnimationEvent) => {
        if (e.target === d && !e.pseudoElement) finish()
      }
      d.addEventListener('animationend', onEnd)
      const timer = window.setTimeout(finish, CLOSE_MS)
      d.dataset.closing = ''
      return finish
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

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'touch' || !e.isPrimary || !isPhoneLayout() || ref.current?.dataset.closing !== undefined) return
    drag.current = { id: e.pointerId, y0: e.clientY, dy: 0, t: e.timeStamp, v: 0, moved: false }
  }
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const g = drag.current
    const d = ref.current
    if (!g || !d || e.pointerId !== g.id) return
    const dy = Math.max(0, e.clientY - g.y0)
    if (!g.moved) {
      if (dy < 8) return
      g.moved = true
      try {
        e.currentTarget.setPointerCapture(e.pointerId)
      } catch {
        /* pointer already gone */
      }
      d.style.transition = 'none'
    }
    const dt = e.timeStamp - g.t
    if (dt > 0) g.v = (dy - g.dy) / dt
    g.dy = dy
    g.t = e.timeStamp
    d.style.transform = `translateY(${dy}px)`
  }
  const onPointerEnd = (e: ReactPointerEvent<HTMLDivElement>) => {
    const g = drag.current
    const d = ref.current
    if (!g || e.pointerId !== g.id) return
    drag.current = null
    if (!g.moved || !d) return
    const v = e.timeStamp - g.t > 100 ? 0 : g.v // finger stopped before lifting: no flick
    if (e.type === 'pointerup' && (g.dy > Math.min(DISMISS_PX, d.offsetHeight * 0.3) || v > DISMISS_VELOCITY)) {
      onClose()
      return
    }
    d.style.transition = prefersReducedMotion() ? 'none' : 'transform 280ms var(--ease-spring)'
    d.style.transform = ''
  }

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
        'sheet m-0 mt-auto max-h-[85dvh] w-full max-w-none overflow-hidden rounded-t-2xl border border-line bg-bg-2 p-0 text-ink-0 shadow-elevated',
        'sm:m-auto sm:max-w-lg sm:rounded-card',
        className,
      )}
    >
      <div className="flex max-h-[85dvh] flex-col pb-safe">
        {/* Drag zone (phones): the handle and the title row. */}
        <div onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerEnd} onPointerCancel={onPointerEnd} className="max-sm:touch-none max-sm:select-none">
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
              className="press -mr-2 inline-flex size-11 items-center justify-center rounded-lg text-ink-1 hover:bg-bg-1 hover:text-ink-0"
            >
              <X aria-hidden="true" className="size-5" />
            </button>
          </header>
        </div>
        <div className="overflow-y-auto px-4 pb-4">{children}</div>
      </div>
    </dialog>
  )
}
