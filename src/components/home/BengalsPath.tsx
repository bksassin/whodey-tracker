import { Link } from '@tanstack/react-router'
import { ChevronRight } from 'lucide-react'
import { cn } from '@/lib/cn'
import { BENGALS_ID } from '@/lib/teams'
import type { StandingRow } from '@/lib/types'
import { useRoadToPlayoffs, type RoadState } from '@/hooks/useRoadToPlayoffs'

const gamesApart = (a: StandingRow, b: StandingRow) => (a.wins - b.wins + (b.losses - a.losses)) / 2
const fmtGames = (n: number) => (n % 1 ? `${Math.floor(n) || ''}½` : String(n))

/** "4 seed · 1 up on Browns in the North · magic number 3 for a playoff spot" (null when there is nothing to say). */
export function bengalsPathText({ road, standings }: Pick<RoadState, 'road' | 'standings'>): string | null {
  if (!standings || !road) return null
  const parts: string[] = []
  const conf = standings.conference.find((r) => r.team.id === BENGALS_ID)
  if (conf?.playoffSeed && conf.playoffSeed <= 7) parts.push(`${conf.playoffSeed} seed`)
  // Compare with the best other North team by record, never by list position (ESPN's order can be off).
  const cin = standings.division.find((r) => r.team.id === BENGALS_ID)
  const best = standings.division
    .filter((r) => r.team.id !== BENGALS_ID)
    .sort((a, b) => gamesApart(b, a) || (a.playoffSeed ?? 99) - (b.playoffSeed ?? 99))[0]
  if (cin && best) {
    const gb = gamesApart(cin, best)
    if (gb > 0) parts.push(`${fmtGames(gb)} up on ${best.team.name} in the North`)
    else if (gb < 0) parts.push(`${fmtGames(-gb)} back of ${best.team.name} in the North`)
    else parts.push(`tied with ${best.team.name} atop the North`)
  }
  if (road.status === 'eliminated') parts.push('eliminated from playoff contention')
  else if (road.status === 'clinched-bye') parts.push('clinched the first-round bye')
  else if (road.status === 'clinched-division') parts.push('clinched the AFC North')
  else if (road.status === 'clinched-playoffs') parts.push('clinched a playoff spot')
  else if (road.magic.playoffs !== null) parts.push(`magic number ${road.magic.playoffs} for a playoff spot`)
  return parts.length ? parts.join(' · ') : null
}

/** One line linking to Standings; regular season only. */
export function BengalsPath({ className }: { className?: string }) {
  const state = useRoadToPlayoffs()
  if (state.season?.currentType !== 'reg') return null
  const text = bengalsPathText(state)
  if (!text) return null
  return (
    <Link
      to="/standings"
      className={cn('press-fade group flex min-h-11 min-w-0 items-baseline gap-1 py-2 text-sm text-ink-1 hover:text-ink-0', className)}
      aria-label={`Bengals path: ${text}. Open standings.`}
    >
      <span className="shrink-0 font-semibold text-stripe">Path:</span>
      <span className="min-w-0 leading-snug tabular">{text}</span>
      <ChevronRight aria-hidden="true" className="size-4 shrink-0 self-center text-stripe" />
    </Link>
  )
}
