import { useState, type ReactNode } from 'react'
import { AlertTriangle, Check, ChevronDown } from 'lucide-react'
import { AnimatedNumber } from '@/components/ui/AnimatedNumber'
import { Chip, type ChipVariant } from '@/components/ui/Chip'
import { SkeletonBlock } from '@/components/ui/Skeleton'
import { cn } from '@/lib/cn'
import { Term } from '@/components/ui/Term'
import { playoffHeadline, type Prize, type PrizeStatus, type RoadStatus, type RoadToPlayoffs as Road, type Scenario } from '@/lib/playoffs'
import { teamByAbbr, teamById, type TeamProfile } from '@/lib/teams'
import { teamRowFor } from '@/lib/myStandings'
import { useMyTeam } from '@/hooks/useMyTeam'
import type { LeagueGame, StandingRow, TeamFpi } from '@/lib/types'
import type { RoadState } from '@/hooks/useRoadToPlayoffs'
import { fmtOdds } from './format'
import { fmtDate, fmtTime } from '@/lib/time'
import { useResolvedTimeZone, useSimpleMode } from '@/store/settings'
import { NOTHING_THIS_WEEK, prizePlain, remainingGameNote, roadWhatThisMeans } from '@/lib/plainStandings'

function statusChip(status: RoadStatus, team: TeamProfile): { text: string; variant: ChipVariant } {
  const chips: Record<RoadStatus, { text: string; variant: ChipVariant }> = {
    'clinched-bye': { text: 'Clinched bye', variant: 'win' },
    'clinched-division': { text: `Clinched ${team.divisionLabel}`, variant: 'win' },
    'clinched-playoffs': { text: 'Clinched playoff spot', variant: 'win' },
    alive: { text: 'In the hunt', variant: 'info' },
    eliminated: { text: 'Eliminated', variant: 'loss' },
  }
  return chips[status]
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

/** Each reads "Clinch …"; the word "Clinch" is a tap-to-explain term in "New to football" mode. */
const outcome = (prize: Prize, team: TeamProfile): string =>
  prize === 'playoffs' ? ' a playoff spot' : prize === 'division' ? ` the ${team.divisionLabel}` : ' the first-round bye'

const nick = (id: string | null) => (id ? (teamById(id)?.name ?? id) : null)
const nickAbbr = (abbr: string) => teamByAbbr(abbr)?.name ?? abbr

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : (word.endsWith('s') ? 'es' : 's')}`
const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine']
const asWord = (n: number) => WORDS[n] ?? String(n)

export interface GoalInput {
  /** The magic number. */
  n: number
  /** The rival it is counted against. */
  rival: string | null
  /** Own games left. */
  left: number
  /** Fewest own wins the engine has proven enough; null when winning out is not. */
  wins: number | null
  /** Games left against that rival: winning one is also a rival loss. */
  headToHead?: number
  team: string
}

/** Plain-English explanation of a magic number. Exported for tests. */
export function goalSentence({ n, rival, left, wins, headToHead = 0, team }: GoalInput): string {
  const counts = rival ? `Every ${team} win or ${rival} loss counts one.` : `Every ${team} win counts one.`
  let path: string
  if (n <= 0) path = ''
  else if (wins != null) path = wins >= left ? 'Win out and it is done.' : `${asWord(wins)[0]!.toUpperCase()}${asWord(wins).slice(1)} more ${team} ${wins === 1 ? 'win does' : 'wins do'} it on their own.`
  else {
    const help = n - left - headToHead
    path = rival && help > 0 ? `Even winning out still needs ${plural(help, `${headToHead ? 'other ' : ''}${rival} loss`)}.` : 'Even winning out still needs some help.'
  }
  return `${counts} ${path}`.replace(/\s+/g, ' ').trim()
}

function GoalRow({ label, prize, road, simple }: { label: ReactNode; prize: Prize; road: Road; simple: boolean }) {
  const team = useMyTeam()
  const status: PrizeStatus = prize === 'playoffs' ? road.playoffStatus : prize === 'division' ? road.divisionStatus : road.byeStatus
  const n = road.magic[prize]
  const rival = nick(road.magicRival[prize])
  const left = road.remaining.length
  const headToHead = road.remaining.filter((g) => g.opponentId === road.magicRival[prize]).length
  const gone = status === 'eliminated' || (status !== 'clinched' && n === null)
  return (
    <li className="flex items-start justify-between gap-3 px-3 py-2.5">
      <div className="min-w-0">
        <p className={cn('text-sm font-semibold', gone ? 'text-ink-2' : 'text-ink-0')}>{label}</p>
        {simple && status !== 'clinched' ? <p className="mt-0.5 text-xs leading-snug text-ink-1">{prizePlain(team)[prize]}</p> : null}
        <p className="mt-0.5 text-xs leading-snug text-ink-2">
          {status === 'clinched' ? 'Locked in.' : gone ? 'Cannot happen this season.' : goalSentence({ n: n!, rival, left, wins: road.winsToClinch[prize], headToHead, team: team.team.name })}
        </p>
      </div>
      <div className="shrink-0 text-right">
        {status === 'clinched' ? (
          <span className="inline-flex items-center gap-1 text-sm font-semibold text-win">
            <Check aria-hidden="true" className="size-4" /> Clinched
          </span>
        ) : gone ? (
          <span className="text-xs font-semibold text-ink-2">Out of reach</span>
        ) : (
          <span className="inline-flex items-baseline gap-1">
            <AnimatedNumber value={n} className="font-display text-2xl leading-none font-black text-stripe" />
            <span className="text-[11px] text-ink-2">
              <Term id="magic-number">to go</Term>
            </span>
          </span>
        )}
      </div>
    </li>
  )
}

function scenarioText(s: Scenario) {
  return s.conditions.map((c) => c.text).join(' and ')
}

/** Tiebreaker-only ways in to spell out before it becomes a wall of text. */
const MAX_MAYBE = 2

/**
 * What clinches a prize this week. Results that settle it come first; results that also need a
 * tiebreaker to go the team's way get their own line, so "win" and "lose" never read as equals.
 */
export function ClinchLine({ prize, list }: { prize: string; list: Scenario[] }) {
  const sure = list.filter((s) => s.certain)
  // Simplest first.
  const maybe = list.filter((s) => !s.certain).sort((a, b) => a.conditions.length - b.conditions.length)
  const shown = maybe.slice(0, MAX_MAYBE)
  const others = maybe.length > shown.length ? ', or other mixes of results' : ''
  const options = (items: Scenario[]) =>
    items.map((s, i) => (
      <span key={i}>
        {i > 0 ? <span className="font-semibold text-ink-2">, or </span> : null}
        {scenarioText(s)}
      </span>
    ))
  return (
    <>
      <span className="font-semibold text-ink-0">
        <Term id="clinch">Clinch</Term>
        {prize}
      </span>
      <span className="text-ink-1"> if </span>
      <span className="text-ink-0">
        {options(sure.length ? sure : shown)}
        {sure.length ? '' : others}
      </span>
      {maybe.length ? (
        <span className="mt-0.5 block text-xs text-ink-2">
          {sure.length ? (
            <>
              Also possible, if tiebreakers go their way: {options(shown)}
              {others}.
            </>
          ) : (
            'Tiebreakers would have to go their way too.'
          )}
        </span>
      ) : null}
    </>
  )
}

function ThisWeek({ road, simple }: { road: Road; simple: boolean }) {
  const team = useMyTeam()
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
              <ClinchLine prize={outcome(o, team)} list={list} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1.5 text-sm text-ink-1">{simple ? NOTHING_THIS_WEEK : 'No clinch or elimination possible this week.'}</p>
      )}
      {tw.canBeEliminated ? (
        <p className="mt-1.5 flex items-center gap-1.5 text-sm text-loss">
          <AlertTriangle aria-hidden="true" className="size-4 shrink-0" />
          Warning: the {team.team.name} can be eliminated from playoff contention this week.
        </p>
      ) : null}
    </div>
  )
}

/** The engine puts the games that matter most first; the rest are a tap away. */
const ROOT_FOR_SHOWN = 3

function RootForList({ road, games, simple }: { road: Road; games: Map<string, LeagueGame>; simple: boolean }) {
  const team = useMyTeam().team.name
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
  const shown = all ? rows : rows.slice(0, ROOT_FOR_SHOWN)
  return (
    <div>
      <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-2">Root for</h3>
      {simple ? <p className="mt-0.5 text-xs text-ink-1">Other teams’ games where one result helps the {team}.</p> : null}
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
      {rows.length > ROOT_FOR_SHOWN ? (
        <button type="button" onClick={() => setAll((v) => !v)} className="mt-1 min-h-11 text-sm font-semibold text-stripe hover:underline press-fade" aria-expanded={all}>
          {all ? 'Show fewer' : `Show all ${rows.length}`}
        </button>
      ) : null}
    </div>
  )
}

function FpiLine({ fpi }: { fpi: TeamFpi | undefined }) {
  const team = useMyTeam()
  if (!fpi) return null
  const proj =
    fpi.projectedWins != null && fpi.projectedLosses != null
      ? `ESPN FPI expects the ${team.team.name} to finish around ${Math.round(fpi.projectedWins)}-${Math.round(fpi.projectedLosses)}`
      : null
  const odds = [
    fpi.playoffPct != null ? `${fmtOdds(fpi.playoffPct)} to make the playoffs` : null,
    fpi.divisionPct != null ? `${fmtOdds(fpi.divisionPct)} to win the ${team.divisionLabel}` : null,
    fpi.confChampPct != null ? `${fmtOdds(fpi.confChampPct)} to reach the ${team.conference} title game` : null,
  ].filter(Boolean)
  return (
    <p className="mt-2 text-xs leading-relaxed text-ink-1">
      {proj ? <span className="font-semibold text-ink-0">{proj}.</span> : null}
      {odds.length ? ` ${odds.join(', ')}.` : ''}
    </p>
  )
}

/** "New to football": the current situation in a few sentences, under the headline. */
function WhatThisMeans({ road }: { road: Road }) {
  const lines = roadWhatThisMeans(road, useMyTeam())
  if (!lines.length) return null
  return (
    <div className="mt-2 rounded-lg border-l-2 border-stripe/60 bg-bg-2/40 py-2 pr-3 pl-3 text-sm leading-snug text-ink-1">
      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-2">What this means</p>
      {lines.map((l) => (
        <p key={l} className="mt-1">
          {l}
        </p>
      ))}
    </div>
  )
}

/** The followed team's "Road to the playoffs": status, magic numbers, this week's scenarios, who to root for. */
export function RoadToPlayoffs({ state }: { state: RoadState }) {
  const tz = useResolvedTimeZone()
  const simple = useSimpleMode()
  const team = useMyTeam()
  const { road, standings, gamesById, pending, gamesFailed } = state
  if (pending && !road) return <SkeletonBlock shape="row" count={3} label="Loading the road to the playoffs" />
  if (!standings) return null
  const row = teamRowFor(standings, team.id)
  const status = road?.status ?? statusFromRow(row)
  const fpi = standings.fpi?.[team.id]
  const st = statusChip(status, team)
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
          <p className="mt-2 text-base leading-snug font-semibold text-ink-0">{playoffHeadline(road, team.divisionLabel).text}</p>
          {simple ? <WhatThisMeans road={road} /> : null}
          <ul className="mt-3 divide-y divide-line rounded-lg border border-line bg-bg-2/40" aria-label={`What the ${team.team.name} still need`}>
            <GoalRow label="A playoff spot" prize="playoffs" road={road} simple={simple} />
            <GoalRow label={`The ${team.divisionLabel}`} prize="division" road={road} simple={simple} />
            <GoalRow label={<>A <Term id="first-round-bye">first-round bye</Term></>} prize="bye" road={road} simple={simple} />
          </ul>
          <div className="mt-4 space-y-4">
            <ThisWeek road={road} simple={simple} />
            <RootForList road={road} games={gamesById} simple={simple} />
            {road.notes.length ? (
              <details className="group rounded-lg border border-line bg-bg-2/40 px-3 text-xs text-ink-2">
                <summary className="press-fade flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 font-semibold text-ink-1 hover:text-ink-0 [&::-webkit-details-marker]:hidden">
                  <span>How these numbers work</span>
                  <ChevronDown aria-hidden="true" className="size-4 shrink-0 transition-transform group-open:rotate-180" />
                </summary>
                <ul className="list-disc space-y-1 pb-3 pl-4">
                  {!road.magicExact.playoffs || !road.magicExact.division || !road.magicExact.bye ? <li>Tiebreakers could settle some of these sooner than the number says.</li> : null}
                  <li>This app works the scenarios out from the NFL tiebreaker rules through strength of schedule; where a tie would go deeper it says so.</li>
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
          <ul className="mt-1.5 divide-y divide-line rounded-lg border border-line bg-bg-2/40">
            {road.remaining.map((g) => {
              const opp = teamById(g.opponentId)
              const row = state.standings?.league.find((r) => r.team.id === g.opponentId)
              const mine = state.standings?.league.find((r) => r.team.id === team.id)
              const divGame = !!row && !!mine && row.conference === mine.conference && row.division === mine.division
              const lg = state.gamesById.get(g.gameId)
              const when = lg?.kickoff ? `${fmtDate(lg.kickoff, tz)} · ${fmtTime(lg.kickoff, tz)}` : `Week ${g.week}`
              const note = road ? remainingGameNote(road, team, g.opponentId, opp?.name ?? 'rival', divGame, simple) : null
              return (
                <li key={g.gameId} className="flex items-center justify-between gap-3 px-3 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink-0">
                      {g.home ? 'vs' : 'at'} {opp?.displayName ?? opp?.abbr ?? g.opponentId}
                      {divGame ? <span className="ml-1.5 rounded border border-line px-1 py-px text-[10px] font-semibold uppercase tracking-wide text-ink-2">Division</span> : null}
                    </p>
                    <p className="text-xs text-ink-2">
                      Week {g.week} · {when}
                    </p>
                    {note ? <p className="mt-0.5 text-xs leading-snug text-ink-1">{note}</p> : null}
                  </div>
                  {row ? (
                    <p className="shrink-0 text-right text-xs tabular text-ink-2">
                      <span className="block font-semibold text-ink-1">{row.wins}-{row.losses}{row.ties ? `-${row.ties}` : ''}</span>
                      {opp?.name ?? 'record'}
                    </p>
                  ) : null}
                </li>
              )
            })}
          </ul>
        ) : road ? (
          <p className="mt-1.5 text-sm text-ink-1">Regular season complete.</p>
        ) : null}
        <FpiLine fpi={fpi} />
      </div>
    </section>
  )
}
