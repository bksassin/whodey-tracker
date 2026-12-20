import { cn } from '@/lib/cn'
import { isFiniteNumber } from '@/lib/animatedNumber'
import { useAnimatedNumber, type AnimatedNumberOptions } from '@/hooks/useAnimatedNumber'

export interface AnimatedNumberProps extends AnimatedNumberOptions {
  value: number | null | undefined
  /** Text for a number (default String(n)). Also used for the final value. */
  format?: (n: number) => string
  /** Shown when the value is missing. */
  fallback?: string
  className?: string
}

/** A number that rolls to new values (tabular figures so the width holds still). */
export function AnimatedNumber({ value, format, fallback = '–', className, ...opts }: AnimatedNumberProps) {
  const v = useAnimatedNumber(value, opts)
  return <span className={cn('tabular', className)}>{isFiniteNumber(v) ? (format ? format(v) : String(v)) : fallback}</span>
}
