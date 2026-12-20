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

/**
 * Small orange arrow beside a big score, pointing at the team that won (or leads). `side` is the
 * side of the scoreboard the score sits on, so the arrow sits inside and points outward at it.
 */
export function WinMark({ side, label }: { side: 'left' | 'right'; label: string }) {
  return (
    <span className="inline-flex shrink-0 items-center text-stripe">
      <span aria-hidden="true" className="text-sm leading-none">
        {side === 'left' ? '◀' : '▶'}
      </span>
      <span className="sr-only">{label}</span>
    </span>
  )
}

/** Which side is ahead: live games lead, finished games won. Null before kickoff, when tied or unknown. */
export function aheadSide(g: { state?: string; homeScore: number | null; awayScore: number | null }): 'home' | 'away' | null {
  if ((g.state !== 'in' && g.state !== 'post') || g.homeScore == null || g.awayScore == null || g.homeScore === g.awayScore) return null
  return g.homeScore > g.awayScore ? 'home' : 'away'
}
