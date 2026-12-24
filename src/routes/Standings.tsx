import { useState } from 'react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { PageHeader } from '@/components/layout/PageHeader'
import { PullToRefresh } from '@/components/layout/PullToRefresh'
import { cn } from '@/lib/cn'
import { useFadeInAfterLoad } from '@/hooks/useFadeInAfterLoad'
import { Section } from '@/components/layout/Section'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { SkeletonBlock } from '@/components/ui/Skeleton'
import { FreshnessIndicator } from '@/components/ui/FreshnessIndicator'
import { useOnline } from '@/components/layout/OfflineBanner'
import { QueryStatus } from '@/components/schedule/QueryStatus'
import { StandingsTable } from '@/components/standings/StandingsTable'
import { PlayoffPicture } from '@/components/standings/PlayoffPicture'
import { PlayoffBracket } from '@/components/standings/PlayoffBracket'
import { StandingsLegend } from '@/components/standings/Legend'
import { HowToRead } from '@/components/standings/HowToRead'
import { LeagueGrid, DIVISION_NAMES, divisionRows } from '@/components/standings/LeagueGrid'
import { RoadToPlayoffs } from '@/components/standings/RoadToPlayoffs'
import { pageTitle, useDocumentTitle } from '@/hooks/useDocumentTitle'
import { useStandings } from '@/hooks/queries'
import { useRoadToPlayoffs } from '@/hooks/useRoadToPlayoffs'
import { useMyTeam } from '@/hooks/useMyTeam'
import { divisionRowsFor, teamRowFor } from '@/lib/myStandings'
import type { TeamProfile } from '@/lib/teams'
import { parseStandingsView } from '@/lib/standingsView'
import type { Conference, Standings as StandingsData } from '@/lib/types'
import type { StandingsSearch } from '@/router'

type View = NonNullable<StandingsSearch['view']>
/** The view options; the first is the followed team's division ("AFC North" / "North"). */
const viewOptions = (team: TeamProfile): { value: View; label: string; shortLabel?: string }[] => [
  { value: 'division', label: team.divisionLabel, shortLabel: team.divisionShort },
  { value: 'afc', label: 'AFC' },
  { value: 'nfc', label: 'NFC' },
  { value: 'league', label: 'League' },
  { value: 'bracket', label: 'Bracket' },
]
type Grouping = 'seed' | 'division'
const GROUPINGS: { value: Grouping; label: string }[] = [
  { value: 'seed', label: 'By seed' },
  { value: 'division', label: 'By division' },
]

// Saved-setting names, never shown; kept so saved choices carry over.
const VIEW_KEY = 'whodey.standings.view'
const GROUP_KEY = 'whodey.standings.grouping'
function readSessionRaw(key: string): string | null {
  try {
    return sessionStorage.getItem(key)
  } catch {
    return null
  }
}
function readSession<T extends string>(key: string, allowed: readonly T[]): T | undefined {
  try {
    const v = sessionStorage.getItem(key)
    return allowed.includes(v as T) ? (v as T) : undefined
  } catch {
    return undefined
  }
}
function writeSession(key: string, v: string) {
  try {
    sessionStorage.setItem(key, v)
  } catch {
    /* private mode */
  }
}

function ConferenceView({ data, conference }: { data: StandingsData; conference: Conference }) {
  const [grouping, setGrouping] = useState<Grouping>(() => readSession(GROUP_KEY, ['seed', 'division'] as const) ?? 'seed')
  const rows = conference === 'AFC' ? data.conference : data.nfc
  const change = (g: Grouping) => {
    setGrouping(g)
    writeSession(GROUP_KEY, g)
  }
  if (!rows.length) {
    return <p className="rounded-card border border-line bg-bg-1 p-4 text-sm text-ink-2">{conference} standings are not available right now. Try again later.</p>
  }
  return (
    <>
      <Section
        title={conference}
        action={<SegmentedControl label={`${conference} grouping`} options={GROUPINGS} value={grouping} onChange={change} className="*:whitespace-nowrap max-sm:*:px-2" />}
      >
        <HowToRead rows={rows} odds={!!data.fpi} />
        {grouping === 'seed' ? (
          <>
            <StandingsTable rows={rows} caption={`${conference} standings by playoff seed, ${data.season}`} cutLineAfter={7} fpi={data.fpi} />
            <p className="mt-2 text-xs text-ink-2">The colored line marks the playoff cut (seeds 1–7).</p>
          </>
        ) : (
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            {DIVISION_NAMES.map((d) => {
              // The response's own `division` list (already in standing order) when it is this one.
              const own = data.division[0]
              const list = own && own.conference === conference && own.division === d ? data.division : divisionRows(rows, conference, d)
              return list.length ? (
                <div key={d} className="min-w-0">
                  <h3 className="mb-2 font-display text-base font-bold uppercase tracking-wide text-ink-1">
                    {conference} {d}
                  </h3>
                  <StandingsTable rows={list} caption={`${conference} ${d} standings, ${data.season}`} fpi={data.fpi} />
                </div>
              ) : null
            })}
          </div>
        )}
      </Section>
      <StandingsLegend rows={rows} odds={!!data.fpi} />
    </>
  )
}

export default function Standings() {
  const q = useStandings()
  const road = useRoadToPlayoffs()
  useDocumentTitle(pageTitle('Standings'))
  const online = useOnline()
  const search = useSearch({ from: '/standings' })
  const navigate = useNavigate({ from: '/standings' })
  const team = useMyTeam()
  const view: View = search.view ?? parseStandingsView(readSessionRaw(VIEW_KEY)) ?? 'division'
  const setView = (v: View) => {
    writeSession(VIEW_KEY, v)
    navigate({ search: (prev) => ({ ...prev, view: v === 'division' ? undefined : v }), replace: true, resetScroll: false })
  }
  const data = q.data
  const division = data ? divisionRowsFor(data, team.id) : []
  const mine = data ? teamRowFor(data, team.id) : undefined
  const fade = useFadeInAfterLoad(!data)

  const freshness = !online ? 'offline' : q.isError ? 'error' : 'live'

  return (
    <>
      <PullToRefresh />
      <PageHeader
        eyebrow={data ? `${data.season} season` : 'Season'}
        title="Standings"
        description={
          mine ? (
            <span className="tabular">
              {team.team.name} {mine.wins}-{mine.losses}
              {mine.ties ? `-${mine.ties}` : ''}
              {mine.playoffSeed ? ` · ${team.conference} seed ${mine.playoffSeed}` : ''}
            </span>
          ) : null
        }
        actions={data ? <FreshnessIndicator fetchedAt={data.fetchedAt} status={freshness} staleAfterSec={60 * 60} /> : null}
      />

      <QueryStatus query={q} noun="standings" />

      <SegmentedControl label="Standings view" options={viewOptions(team)} value={view} onChange={setView} className="mb-4 w-full *:whitespace-nowrap max-sm:*:px-1.5 sm:w-auto sm:*:flex-auto!" />

      {!data ? (
        q.isPending ? (
          <div className="space-y-4">
            <SkeletonBlock shape="table" count={4} label="Loading standings" />
            <SkeletonBlock shape="table" count={8} label="Loading standings" />
          </div>
        ) : null
      ) : view === 'division' ? (
        // mt-8: the first Section inside this wrapper loses its own top margin (first:mt-0).
        <div className={cn('mt-8', fade)}>
          <Section title={team.divisionLabel}>
            <HowToRead rows={division} odds={!!data.fpi} />
            <StandingsTable rows={division} caption={`${team.divisionLabel} standings, ${data.season}`} fpi={data.fpi} />
          </Section>
          {road.inSeason || road.pending ? (
            <div className="mt-6">
              <RoadToPlayoffs state={road} />
            </div>
          ) : null}
          <Section title="Playoff picture">
            <PlayoffPicture afc={data.conference} nfc={data.nfc} />
          </Section>
          <StandingsLegend rows={[...division, ...data.conference, ...data.nfc]} odds={!!data.fpi} />
        </div>
      ) : view === 'bracket' ? (
        <Section title="Playoff bracket">
          <PlayoffBracket
            standings={data}
            year={search.year ?? data.season}
            onYear={(y) => navigate({ search: (prev) => ({ ...prev, year: y === data.season ? undefined : y }), replace: true, resetScroll: false })}
          />
        </Section>
      ) : view === 'afc' || view === 'nfc' ? (
        <ConferenceView key={view} data={data} conference={view === 'afc' ? 'AFC' : 'NFC'} />
      ) : (
        <Section title="League">
          <HowToRead rows={data.conference} odds={!!data.fpi} compact />
          <LeagueGrid afc={data.conference} nfc={data.nfc} fpi={data.fpi} />
        </Section>
      )}
    </>
  )
}
