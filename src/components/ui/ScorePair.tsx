import { cn } from '@/lib/cn'

/**
 * "27-20" with the winning (or leading) number bright and the other one quieter. A tie, or a
 * missing number, draws both the same. Bengals score first, as everywhere else in the app.
 */
export function ScorePair({ us, them, className }: { us: number | null; them: number | null; className?: string }) {
  if (us == null || them == null) return <span className={className}>—</span>
  const usAhead = us > them
  const themAhead = them > us
  return (
    <span className={cn('tabular', className)}>
      <span className={cn(themAhead ? 'text-ink-2' : 'text-ink-0')}>{us}</span>
      <span className="text-ink-2">-</span>
      <span className={cn(usAhead ? 'text-ink-2' : 'text-ink-0')}>{them}</span>
    </span>
  )
}
