import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useQueryClient } from '@tanstack/react-query'
import { haptic } from '@/lib/haptics'
import { prefersReducedMotion } from '@/lib/motion'
import { classifyGesture, pullProgress, PTR_SLOP, PTR_THRESHOLD, resist, shouldRefresh } from '@/lib/pullToRefresh'

const SIZE = 40
/** Spinner stays at least this long, so a fast refresh still reads as one. */
const MIN_SPIN_MS = 500
/** Give up waiting (the queries keep going and show their own status). */
const MAX_SPIN_MS = 10_000
const SNAP = 'transform 320ms var(--ease-spring), opacity 200ms ease-out'
/** Ring circumference (r = 9): the arc grows with the pull, like Android's indicator. */
const RING = 2 * Math.PI * 9
const arc = (fraction: number) => `${(fraction * RING).toFixed(2)} ${RING.toFixed(2)}`

/** True when the touch starts inside something that scrolls on its own and isn't at its top. */
function inScrolledChild(target: EventTarget | null, root: HTMLElement): boolean {
  let el = target instanceof Element ? target : null
  while (el && el !== root) {
    if (el instanceof HTMLElement && el.scrollTop > 0) return true
    el = el.parentElement
  }
  return false
}

/**
 * Native-style pull-down-to-refresh for touch screens, on the page's main area (#main). Only
 * starts at the very top of the page with a mostly-downward drag; sideways swipes, upward scrolls
 * and touches in open sheets are left alone. While pulling it blocks the browser's own overscroll
 * (and its reload gesture). Releasing past the threshold refetches the page's active queries
 * (or runs `onRefresh`). Reduced motion: same gesture, no spring or spin.
 */
export function PullToRefresh({ onRefresh }: { onRefresh?: () => Promise<unknown> }) {
  const qc = useQueryClient()
  const run = useRef<() => Promise<unknown>>(() => Promise.resolve())
  run.current = onRefresh ?? (() => qc.refetchQueries({ type: 'active' }))
  const wrap = useRef<HTMLDivElement>(null)
  const ring = useRef<SVGSVGElement>(null)
  const stroke = useRef<SVGCircleElement>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [status, setStatus] = useState('')

  useEffect(() => {
    const root = document.getElementById('main')
    if (!root) return
    const html = document.documentElement
    let mode: 'idle' | 'pending' | 'pull' | 'ignore' = 'idle'
    let busy = false
    let x0 = 0
    let y0 = 0
    let dist = 0
    let timers: number[] = []

    const place = (d: number, animate: boolean) => {
      const w = wrap.current
      if (!w) return
      w.style.transition = animate && !prefersReducedMotion() ? SNAP : 'none'
      w.style.transform = `translate3d(-50%, ${Math.round(d - SIZE - 8)}px, 0)`
      w.style.opacity = d > 0 ? String(Math.min(1, d / 24)) : '0'
      const r = ring.current
      if (r && !busy) {
        const p = pullProgress(d)
        r.style.transform = prefersReducedMotion() ? '' : `rotate(${Math.round(p * 270)}deg)`
        r.style.opacity = String(0.45 + p * 0.55)
        stroke.current?.setAttribute('stroke-dasharray', arc(Math.max(0.08, p * 0.78)))
      }
    }
    const release = () => {
      html.style.overscrollBehaviorY = ''
    }
    const finish = () => {
      busy = false
      setRefreshing(false)
      setStatus('Updated')
      dist = 0
      place(0, true)
    }
    const trigger = () => {
      busy = true
      setRefreshing(true)
      setStatus('Refreshing')
      haptic('tap')
      stroke.current?.setAttribute('stroke-dasharray', arc(0.72))
      if (ring.current) ring.current.style.opacity = '1'
      place(PTR_THRESHOLD, true)
      const started = Date.now()
      const cap = new Promise((resolve) => timers.push(window.setTimeout(resolve, MAX_SPIN_MS)))
      Promise.race([Promise.resolve().then(() => run.current()), cap])
        .catch(() => {})
        .finally(() => {
          timers.push(window.setTimeout(finish, Math.max(0, MIN_SPIN_MS - (Date.now() - started))))
        })
    }

    const onStart = (e: TouchEvent) => {
      const t = e.touches[0]
      if (
        busy ||
        !t ||
        e.touches.length !== 1 ||
        window.scrollY > 0 ||
        document.querySelector('dialog[open]') ||
        inScrolledChild(e.target, root)
      ) {
        mode = 'ignore'
        return
      }
      mode = 'pending'
      x0 = t.clientX
      y0 = t.clientY
      dist = 0
    }
    const onMove = (e: TouchEvent) => {
      if (mode !== 'pending' && mode !== 'pull') return
      const t = e.touches[0]
      if (!t) return
      const dx = t.clientX - x0
      const dy = t.clientY - y0
      if (mode === 'pending') {
        const c = classifyGesture(dx, dy)
        if (c === 'pending') {
          // A small downward start at the top: keep the browser from starting its own bounce.
          if (dy > 0 && dy >= Math.abs(dx) && e.cancelable) e.preventDefault()
          return
        }
        if (c === 'ignore' || window.scrollY > 0) {
          mode = 'ignore'
          return
        }
        mode = 'pull'
        html.style.overscrollBehaviorY = 'contain'
      }
      if (e.cancelable) e.preventDefault()
      dist = resist(Math.max(0, dy - PTR_SLOP))
      place(dist, false)
    }
    const onEnd = () => {
      const was = mode
      mode = 'idle'
      if (was !== 'pull') return
      release()
      if (shouldRefresh(dist)) trigger()
      else {
        dist = 0
        place(0, true)
      }
    }

    root.addEventListener('touchstart', onStart, { passive: true })
    // Not passive: a pull has to stop the page (and the browser's reload gesture) from moving.
    root.addEventListener('touchmove', onMove, { passive: false })
    root.addEventListener('touchend', onEnd, { passive: true })
    root.addEventListener('touchcancel', onEnd, { passive: true })
    return () => {
      root.removeEventListener('touchstart', onStart)
      root.removeEventListener('touchmove', onMove)
      root.removeEventListener('touchend', onEnd)
      root.removeEventListener('touchcancel', onEnd)
      release()
      timers.forEach((id) => window.clearTimeout(id))
      timers = []
    }
  }, [])

  if (typeof document === 'undefined') return null
  return createPortal(
    <>
      <div
        ref={wrap}
        aria-hidden="true"
        className="pointer-events-none fixed top-[calc(56px+env(safe-area-inset-top))] left-1/2 z-20 flex items-center justify-center rounded-full border border-line bg-bg-2 shadow-elevated"
        style={{ width: SIZE, height: SIZE, transform: `translate3d(-50%, ${-SIZE - 8}px, 0)`, opacity: 0 }}
      >
        <svg ref={ring} viewBox="0 0 24 24" className={refreshing ? 'size-6 ptr-spin' : 'size-6'}>
          <circle ref={stroke} cx="12" cy="12" r="9" fill="none" stroke="var(--color-stripe)" strokeWidth="2.75" strokeLinecap="round" strokeDasharray={arc(0.08)} />
        </svg>
      </div>
      <div role="status" aria-live="polite" className="sr-only">
        {status}
      </div>
    </>,
    document.body,
  )
}
