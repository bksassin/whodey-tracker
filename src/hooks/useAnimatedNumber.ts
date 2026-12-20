import { useLayoutEffect, useRef, useState } from 'react'
import { isFiniteNumber, rollDuration, tweenValue } from '@/lib/animatedNumber'
import { prefersReducedMotion } from '@/lib/motion'

export interface AnimatedNumberOptions {
  /** Fixed duration in ms; default scales with the size of the jump (350-800 ms). */
  duration?: number
  /** Decimal places while rolling (the final value is always the exact input). */
  decimals?: number
  /** Change this (e.g. a game id) to jump straight to the new value without rolling. */
  resetKey?: unknown
}

/**
 * Counts/rolls to a new number when `value` changes (never on first render). Reduced motion,
 * a hidden tab, a reset key change or a missing value all show the new value at once. An update
 * mid-roll starts a new roll from what is on screen, and every roll ends on the exact value.
 */
export function useAnimatedNumber(value: number | null | undefined, opts: AnimatedNumberOptions = {}): number | null | undefined {
  const { duration, decimals = 0, resetKey } = opts
  const [shown, setShown] = useState(value)
  const shownRef = useRef(value)
  const keyRef = useRef(resetKey)

  useLayoutEffect(() => {
    const from = shownRef.current
    const reset = keyRef.current !== resetKey
    keyRef.current = resetKey
    const show = (v: number | null | undefined) => {
      shownRef.current = v
      setShown(v)
    }
    if (
      reset ||
      !isFiniteNumber(value) ||
      !isFiniteNumber(from) ||
      from === value ||
      prefersReducedMotion() ||
      (typeof document !== 'undefined' && document.hidden) ||
      typeof requestAnimationFrame !== 'function'
    ) {
      show(value)
      return
    }
    const tw = { from, to: value, start: performance.now(), duration: duration ?? rollDuration(from, value) }
    let raf = 0
    const step = (now: number) => {
      const r = tweenValue(tw, now, decimals)
      show(r.done ? value : r.value)
      if (!r.done) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    // Safety net: rAF pauses in background tabs; land on the exact value regardless.
    const done = window.setTimeout(() => {
      cancelAnimationFrame(raf)
      show(value)
    }, tw.duration + 150)
    return () => {
      cancelAnimationFrame(raf)
      window.clearTimeout(done)
    }
  }, [value, resetKey, duration, decimals])

  // A missing value is shown as-is right away (never a stale number).
  return isFiniteNumber(value) ? shown : value
}
