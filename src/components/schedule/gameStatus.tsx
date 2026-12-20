import { Chip } from '@/components/ui/Chip'
import type { Game } from '@/lib/types'
import { flexLabel, isKickoffTBD } from '@/lib/season'
import { EASTERN, fmtDate, fmtTime, fmtTimeWithZone } from '@/lib/time'
import { cn } from '@/lib/cn'
import { ScorePair } from '@/components/ui/ScorePair'

export function ourScores(g: Game): { us: number | null; them: number | null } {
  return g.isHome ? { us: g.homeScore, them: g.awayScore } : { us: g.awayScore, them: g.homeScore }
}

export function scoreLine(g: Game): string | null {
  const { us, them } = ourScores(g)
  if (us === null || them === null) return null
  return `${us}-${them}`
}

const resultVariant = { W: 'win', L: 'loss', T: 'tie' } as const
const resultWord = { W: 'Won', L: 'Lost', T: 'Tied' } as const

export function isDeadGame(g: Game) {
  return g.status === 'postponed' || g.status === 'canceled'
}

/** Date + kickoff strings in the user's zone; unconfirmed kickoffs use the Eastern date only. */
export function kickoffParts(g: Game, tz: string, showEastern: boolean) {
  const tbd = isKickoffTBD(g)
  const date = fmtDate(g.date, tbd ? EASTERN : tz)
  const dateLong = fmtDate(g.date, tbd ? EASTERN : tz, { year: 'numeric' })
  if (tbd)
    return {
      date,
      dateLong,
      time: 'Time TBD',
      eastern: null as string | null,
      tbd,
    }
  const time = fmtTimeWithZone(g.date, tz)
  const eastern = showEastern && tz !== EASTERN ? `${fmtTime(g.date, EASTERN)} ET` : null
  return { date, dateLong, time, eastern, tbd }
}

/** Result / live / TBD / postponed status cell. */
export function GameStatus({ game: g, now, className }: { game: Game; now: number; className?: string }) {
  if (g.status === 'postponed') return <Chip variant="postponed" className={className} />
  if (g.status === 'canceled') return <Chip variant="canceled" className={className} />
  if (g.state === 'in') {
    const { us, them } = ourScores(g)
    return (
      <span className={cn('inline-flex items-center gap-2', className)}>
        <Chip variant="live" />
        {us != null && them != null ? <ScorePair us={us} them={them} className="font-display text-lg font-bold" /> : null}
      </span>
    )
  }
  if (g.state === 'post' && g.result) {
    const { us, them } = ourScores(g)
    return (
      <span className={cn('inline-flex items-center gap-2', className)}>
        <Chip variant={resultVariant[g.result]} title={resultWord[g.result]}>
          <span aria-hidden="true">{g.result}</span>
        </Chip>
        <span className="font-display text-lg font-bold tabular text-ink-0">
          <span className="sr-only">{resultWord[g.result]} </span>
          <ScorePair us={us} them={them} />
          {g.overtime ? <span className="ml-1 text-xs font-semibold text-ink-1"> OT</span> : null}
        </span>
      </span>
    )
  }
  if (g.state === 'post') return <Chip variant="final" className={className} />
  const flex = flexLabel(g, now)
  if (isKickoffTBD(g)) {
    return (
      <span className={cn('inline-flex items-center gap-2', className)}>
        <Chip variant="tbd" title="Kickoff time not confirmed" />
        <span className="text-xs text-tie">{flex ?? 'Time TBD'}</span>
      </span>
    )
  }
  if (flex) {
    return (
      <span className={cn('text-xs font-semibold text-tie', className)} title="Kickoff can still be moved under flexible scheduling">
        {flex}
      </span>
    )
  }
  return null
}
