import { useState } from 'react'
import { AlertTriangle, Check, ChevronDown } from 'lucide-react'
import { Chip, type ChipVariant } from '@/components/ui/Chip'
import { SkeletonBlock } from '@/components/ui/Skeleton'
import { cn } from '@/lib/cn'
import type { Prize, PrizeStatus, RoadStatus, RoadToPlayoffs as Road, Scenario } from '@/lib/playoffs'
import { BENGALS_ID, teamByAbbr, teamById } from '@/lib/teams'
import type { LeagueGame, StandingRow, TeamFpi } from '@/lib/types'
import type { RoadState } from '@/hooks/useRoadToPlayoffs'
import { fmtOdds } from './format'

const STATUS: Record<RoadStatus, { text: string; variant: ChipVariant }> = {
  'clinched-bye': { text: 'Clinched bye', variant: 'win' },
  'clinched-division': { text: 'Clinched AFC North', variant: 'win' },
  'clinched-playoffs': { text: 'Clinched playoff spot', variant: 'win' },
  alive: { text: 'In the hunt', variant: 'info' },
  eliminated: { text: 'Eliminated', variant: 'loss' },
}

/** Status from ESPN's clincher letter when the engine has no data (ESPN: * bye, z division, y wild card, x playoff berth, e eliminated). */
function statusFromRow(r: StandingRow | undefined): RoadStatus {
  switch (r?.clincher?.code) {
    case '*':
      return 'clinched-bye'
    case 'z':
      return 'clinched-division'
    case 'x':
    case 'y':
      return 'clinched-playoffs'
    case 'e':
      return 'eliminated'
    default:
      return 'alive'
  }
}

const OUTCOME: Record<Prize, string> = {
  playoffs: 'Clinch a playoff spot',
  division: 'Clinch the AFC North',
  bye: 'Clinch the first-round bye',
}

const nick = (id: string | null) => (id ? (teamById(id)?.name ?? id) : null)
const nickAbbr = (abbr: string) => teamByAbbr(abbr)?.name ?? abbr

function MagicTile({ label, short, prize, road }: { label: string; short: string; prize: Prize; road: Road }) {
  const status: PrizeStatus = prize === 'playoffs' ? road.playoffStatus : prize === 'division' ? road.divisionStatus : road.byeStatus
  const n = road.magic[prize]
  const rival = nick(road.magicRival[prize])
  const exact = road.magicExact[prize]
  return (
    <div className="min-w-0 rounded-lg border border-line bg-bg-2/40 px-2.5 py-2 sm:px-3">
      <p className="truncate text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-2">
        <span className="sm:hidden" aria-hidden="true">{short}</span>
        <span className="max-sm:sr-only">{label}</span>
      </p>
      <p className="mt-1 flex items-baseline gap-1.5">
        {status === 'clinched' ? (
          <Check aria-hidden="true" className="size-7 text-win" />
        ) : (
          <span className={cn('font-display text-3xl leading-none font-black tabular', status === 'eliminated' ? 'text-ink-2' : 'text-stripe')}>
            {status === 'eliminated' || n === null ? '—' : n}
          </span>
        )}
        {status === 'alive' && n !== null ? (
          <span
            className="text-[10px] text-ink-2"
            title={
              exact
                ? 'Exact: every result with this many Bengals wins plus rival losses clinches it.'
                : 'Counted without tiebreakers, so the Bengals could clinch sooner.'
            }
          >
            {exact ? 'exact' : 'at most'}
          </span>
        ) : null}
      </p>
      <p className="mt-1 truncate text-xs text-ink-1">
        {status === 'clinched' ? 'Clinched' : status === 'eliminated' || n === null ? 'Out of reach' : rival ? `vs ${rival}` : 'Magic number'}
      </p>
    </div>
  )
}

function scenarioText(s: Scenario) {
  return s.conditions.map((c) => c.text).join(' and ')
}

function ThisWeek({ road }: { road: Road }) {
  const tw = road.thisWeek
  const byOutcome = (['bye', 'division', 'playoffs'] as Prize[])
    .map((o) => ({ o, list: tw.scenarios.filter((s) => s.outcome === o) }))
    .filter((x) => x.list.length)
  return (
    <div>
      <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-2">This week · Week {road.week}</h3>
      {byOutcome.length ? (
        <ul className="mt-1.5 space-y-1.5 text-sm">
          {byOutcome.map(({ o, list }) => (
            <li key={o}>
              <span className="font-semibold text-ink-0">{OUTCOME[o]}</span>
              <span className="text-ink-1"> if </span>
              {list.map((s, i) => (
                <span key={i}>
                  {i > 0 ? <span className="font-semibold text-ink-2"> or </span> : null}
                  <span className="text-ink-0">{scenarioText(s)}</span>
                  {!s.certain ? <span className="text-ink-2"> (if tiebreakers fall right)</span> : null}
                </span>
              ))}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1.5 text-sm text-ink-1">No clinch or elimination possible this week.</p>
      )}
      {tw.canBeEliminated ? (
        <p className="mt-1.5 flex items-center gap-1.5 text-sm text-loss">
          <AlertTriangle aria-hidden="true" className="size-4 shrink-0" />
          Warning: the Bengals can be eliminated from playoff contention this week.
        </p>
      ) : null}
    </div>
  )
}

function RootForList({ road, games }: { road: Road; games: Map<string, LeagueGame> }) {
  const [all, setAll] = useState(false)
  const rows = road.rootFor
    .map((rf) => {
      const g = games.get(rf.gameId)
      if (!g) return null
      const home = nickAbbr(g.homeAbbr)
      const away = nickAbbr(g.awayAbbr)
      const label = rf.prefer === 'home' ? `${home} over ${away}` : rf.prefer === 'away' ? `${away} over ${home}` : `${away} and ${home} tie`
      return { id: rf.gameId, label, tie: rf.tieAlsoHelps && rf.prefer !== 'tie-ok', reason: rf.reason }
    })
    .filter((x) => x !== null)
  if (!rows.length) return null
  const shown = all ? rows : rows.slice(0, 6)
  return (
    <div>
      <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-2">Root for</h3>
      <ul className="mt-1 divide-y divide-line">
        {shown.map((r) => (
          <li key={r.id} className="py-1.5">
            <p className="text-sm font-semibold text-ink-0">
              {r.label}
              {r.tie ? <span className="font-normal text-ink-2"> (a tie helps too)</span> : null}
            </p>
            <p className="text-xs text-ink-2">{r.reason}</p>
          </li>
        ))}
      </ul>
      {rows.length > 6 ? (
        <button type="button" onClick={() => setAll((v) => !v)} className="mt-1 min-h-11 text-sm font-semibold text-stripe hover:underline" aria-expanded={all}>
          {all ? 'Show fewer' : `Show all ${rows.length}`}
        </button>
      ) : null}
    </div>
  )
}

function FpiLine({ fpi }: { fpi: TeamFpi | undefined }) {
  if (!fpi) return null
  const proj = fpi.projectedWins != null && fpi.projectedLosses != null ? `ESPN FPI projects ${fpi.projectedWins.toFixed(1)}-${fpi.projectedLosses.toFixed(1)}` : null
  const odds = [
    fpi.playoffPct != null ? `Playoffs ${fmtOdds(fpi.playoffPct)}` : null,
    fpi.divisionPct != null ? `AFC North ${fmtOdds(fpi.divisionPct)}` : null,
    fpi.confChampPct != null ? `AFC title game ${fmtOdds(fpi.confChampPct)}` : null,
  ].filter(Boolean)
  return (
    <p className="mt-1.5 text-xs text-ink-1 tabular">
      {proj ? <span className="font-semibold text-ink-0">{proj}</span> : null}
      {proj && odds.length ? ' · ' : ''}
      {odds.join(' · ')}
    </p>
  )
}

/** Bengals-only "Road to the playoffs": status, magic numbers, this week's scenarios, who to root for. */
export function RoadToPlayoffs({ state }: { state: RoadState }) {
  const { road, standings, gamesById, pending, gamesFailed } = state
  if (pending && !road) return <SkeletonBlock shape="row" count={3} label="Loading the road to the playoffs" />
  if (!standings) return null
  const row = standings.league.find((r) => r.team.id === BENGALS_ID) ?? standings.division.find((r) => r.team.id === BENGALS_ID)
  const status = road?.status ?? statusFromRow(row)
  const fpi = standings.fpi?.[BENGALS_ID]
  const st = STATUS[status]
  return (
    <section aria-labelledby="road-title" className="rounded-card border border-line bg-bg-1 p-3 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="road-title" className="font-display text-xl font-bold uppercase tracking-wide text-ink-0">
          Road to the playoffs
        </h2>
        <Chip variant={st.variant} className="h-7 px-3 text-xs">
          <span className="sr-only">Status: </span>
          {st.text}
        </Chip>
      </div>

      {road ? (
        <>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <MagicTile label="Playoff spot" short="Playoffs" prize="playoffs" road={road} />
            <MagicTile label="AFC North" short="Division" prize="division" road={road} />
            <MagicTile label="First-round bye" short="Bye" prize="bye" road={road} />
          </div>
          <p className="mt-1.5 text-[11px] text-ink-2">Magic number: Bengals wins plus losses by the named team needed to clinch.</p>
          <div className="mt-4 space-y-4">
            <ThisWeek road={road} />
            <RootForList road={road} games={gamesById} />
            {road.notes.length ? (
              <details className="group rounded-lg border border-line bg-bg-2/40 px-3 text-xs text-ink-2">
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 font-semibold text-ink-1 hover:text-ink-0 [&::-webkit-details-marker]:hidden">
                  <span>How these numbers work</span>
                  <ChevronDown aria-hidden="true" className="size-4 shrink-0 transition-transform group-open:rotate-180" />
                </summary>
                <ul className="list-disc space-y-1 pb-3 pl-4">
                  {road.notes.map((n) => (
                    <li key={n}>{n}</li>
                  ))}
                </ul>
              </details>
            ) : null}
          </div>
        </>
      ) : (
        <p className="mt-2 text-sm text-ink-2">
          {gamesFailed
            ? "League results didn't load, so magic numbers, this week's scenarios and who to root for are hidden for now."
            : 'Magic numbers and scenarios are not available right now.'}
        </p>
      )}

      <div className="mt-4">
        <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-2">Remaining</h3>
        {road?.remaining.length ? (
          <ul className="mt-1.5 flex flex-wrap gap-1.5">
            {road.remaining.map((g) => (
              <li key={g.gameId} className="rounded-md border border-line bg-bg-2/40 px-2 py-0.5 text-xs tabular text-ink-1">
                <span className="font-semibold text-ink-0">
                  {g.home ? 'vs' : 'at'} {teamById(g.opponentId)?.abbr ?? g.opponentId}
                </span>{' '}
                · Wk {g.week}
              </li>
            ))}
          </ul>
        ) : road ? (
          <p className="mt-1.5 text-sm text-ink-1">Regular season complete.</p>
        ) : null}
        <FpiLine fpi={fpi} />
      </div>

      <p className="mt-4 text-xs text-ink-2">
        Scenarios are computed by this app from the NFL tiebreaker rules through strength of schedule; where a tie would go deeper it says so. Odds by
        ESPN FPI.
      </p>
    </section>
  )
}
