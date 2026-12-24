import { Link } from '@tanstack/react-router'
import { ChevronRight } from 'lucide-react'
import { cn } from '@/lib/cn'
import { conferenceRowsFor, divisionRowsFor } from '@/lib/myStandings'
import type { TeamProfile } from '@/lib/teams'
import type { StandingRow } from '@/lib/types'
import { useMyTeam } from '@/hooks/useMyTeam'
import { useRoadToPlayoffs, type RoadState } from '@/hooks/useRoadToPlayoffs'

const gamesApart = (a: StandingRow, b: StandingRow) => (a.wins - b.wins + (b.losses - a.losses)) / 2
const fmtGames = (n: number) => (n % 1 ? `${Math.floor(n) || ''}½` : String(n))

/** "4 seed · 1 up on Browns in the North · magic number 3 for a playoff spot" (null when there is nothing to say). */
export function teamPathText({ road, standings }: Pick<RoadState, 'road' | 'standings'>, team: TeamProfile): string | null {
  if (!standings || !road) return null
  const parts: string[] = []
  const conf = conferenceRowsFor(standings, team.id).find((r) => r.team.id === team.id)
  if (conf?.playoffSeed && conf.playoffSeed <= 7) parts.push(`${conf.playoffSeed} seed`)
  // Compare with the best other division team by record, never by list position (ESPN's order can be off).
  const division = divisionRowsFor(standings, team.id)
  const mine = division.find((r) => r.team.id === team.id)
  const best = division
    .filter((r) => r.team.id !== team.id)
    .sort((a, b) => gamesApart(b, a) || (a.playoffSeed ?? 99) - (b.playoffSeed ?? 99))[0]
  if (mine && best) {
    const gb = gamesApart(mine, best)
    if (gb > 0) parts.push(`${fmtGames(gb)} up on ${best.team.name} in the ${team.divisionShort}`)
    else if (gb < 0) parts.push(`${fmtGames(-gb)} back of ${best.team.name} in the ${team.divisionShort}`)
    else parts.push(`tied with ${best.team.name} atop the ${team.divisionShort}`)
  }
  if (road.status === 'eliminated') parts.push('eliminated from playoff contention')
  else if (road.status === 'clinched-bye') parts.push('clinched the first-round bye')
  else if (road.status === 'clinched-division') parts.push(`clinched the ${team.divisionLabel}`)
  else if (road.status === 'clinched-playoffs') parts.push('clinched a playoff spot')
  else if (road.magic.playoffs !== null) parts.push(`magic number ${road.magic.playoffs} for a playoff spot`)
  return parts.length ? parts.join(' · ') : null
}

/** One line linking to Standings; regular season only. */
export function TeamPath({ className }: { className?: string }) {
  const state = useRoadToPlayoffs()
  const team = useMyTeam()
  if (state.season?.currentType !== 'reg') return null
  const text = teamPathText(state, team)
  if (!text) return null
  return (
    <Link
      to="/standings"
      className={cn('press-fade group flex min-h-11 min-w-0 items-baseline gap-1 py-2 text-sm text-ink-1 hover:text-ink-0', className)}
      aria-label={`${team.team.name} path: ${text}. Open standings.`}
    >
      <span className="shrink-0 font-semibold text-stripe">Path:</span>
      <span className="min-w-0 leading-snug tabular">{text}</span>
      <ChevronRight aria-hidden="true" className="size-4 shrink-0 self-center text-stripe" />
    </Link>
  )
}
