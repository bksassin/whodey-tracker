import { useId, useMemo } from 'react'
import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import { LineChart } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Section } from '@/components/layout/Section'
import { QueryStatus } from '@/components/schedule/QueryStatus'
import { EmptyState } from '@/components/ui/EmptyState'
import { ExternalLink } from '@/components/ui/ExternalLink'
import { SkeletonBlock } from '@/components/ui/Skeleton'
import { GameLog } from '@/components/odds/history/GameLog'
import { SplitTable } from '@/components/odds/history/SplitTable'
import { SummaryTiles } from '@/components/odds/history/SummaryTiles'
import {
  RANGES,
  RANGE_LABEL,
  SPLIT_LABEL,
  computeSplit,
  defaultRange,
  gamesInRange,
  isPlayed,
  rec3,
  splitColumn,
  summarize,
  type OddsRange,
  type SplitKey,
} from '@/components/odds/history/splits'
import { pageTitle, useDocumentTitle } from '@/hooks/useDocumentTitle'
import { useOddsHistory } from '@/hooks/queries'
import { useMyTeam } from '@/hooks/useMyTeam'
import { teamById } from '@/lib/teams'
import { cn } from '@/lib/cn'
import { plainAtsRecord, plainOuRecord } from '@/lib/plain'
import { useSettings, useSimpleMode } from '@/store/settings'

/** "New to football": what the lines are, then the range's records in words. */
const ODDS_INTRO = 'The spread is the experts’ expected winning margin; the over/under is their expected total points for both teams.'

const SPLIT_GROUPS: { label: string; keys: SplitKey[] }[] = [
  { label: 'Game', keys: ['venue', 'role', 'spread', 'division', 'overtime'] },
  { label: 'Opponent and place', keys: ['opponent', 'stadium', 'roof', 'surface'] },
  { label: 'Weather', keys: ['temp', 'wind'] },
  { label: 'Calendar', keys: ['month', 'slot', 'primetime'] },
  { label: 'People', keys: ['qb', 'coach'] },
]

const SPLIT_NOTE: Partial<Record<SplitKey, string>> = {
  stadium: 'Stadiums with at least 2 games in this range.',
  temp: 'Domes and closed roofs count as indoors.',
  wind: 'Domes and closed roofs count as indoors.',
  slot: 'Kickoff in Eastern time. Sunday early is before 4 pm, late is 4 to 7 pm, night is 7 pm or later.',
  primetime: 'Primetime means kickoff at 7 pm Eastern or later, any day.',
}

function RangeChips({ value, onChange }: { value: OddsRange; onChange: (r: OddsRange) => void }) {
  return (
    <div role="radiogroup" aria-label="Range" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
      {RANGES.map((r) => {
        const on = r === value
        return (
          <button
            key={r}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(r)}
            className={cn(
              'press inline-flex min-h-11 shrink-0 items-center rounded-chip border px-3.5 text-sm font-semibold whitespace-nowrap',
              on ? 'border-stripe bg-stripe/15 text-ink-0' : 'border-line bg-bg-1 text-ink-1 hover:text-ink-0',
            )}
          >
            {RANGE_LABEL[r]}
          </button>
        )
      })}
    </div>
  )
}

export default function Odds() {
  useDocumentTitle(pageTitle('Odds history'))
  const q = useOddsHistory()
  const showOdds = useSettings((s) => s.showOdds)
  const simple = useSimpleMode()
  const search = useSearch({ from: '/odds' })
  const navigate = useNavigate({ from: '/odds' })
  const selectId = useId()

  const all = q.data?.games
  const fallback = all ? defaultRange(all) : 'last5'
  const range: OddsRange = search.range ?? fallback
  const split: SplitKey = search.split ?? 'venue'
  const setRange = (r: OddsRange) => navigate({ search: (p) => ({ ...p, range: r === fallback ? undefined : r }), replace: true, resetScroll: false })
  const setSplit = (s: SplitKey) => navigate({ search: (p) => ({ ...p, split: s === 'venue' ? undefined : s }), replace: true, resetScroll: false })

  const games = useMemo(() => (all ? gamesInRange(all, range) : []), [all, range])
  const summary = useMemo(() => summarize(games), [games])
  const team = useMyTeam()
  const rivalAbbrs = useMemo(() => team.rivalIds.map((id) => teamById(id)?.abbr ?? id), [team])
  const rows = useMemo(() => computeSplit(games, split, rivalAbbrs), [games, split, rivalAbbrs])
  const name = team.team.name
  const splitNote =
    split === 'opponent'
      ? `${team.divisionLabel} rivals first, then by games played.`
      : split === 'spread'
        ? `Buckets use the ${name}’ closing spread: “Fav by 3–6.5” means the ${name} were favored by 3 to 6.5 points.`
        : SPLIT_NOTE[split]
  const played = games.filter(isPlayed).length
  const allTime = useMemo(() => (all ? summarize(gamesInRange(all, 'all')) : null), [all])

  return (
    <>
      <PageHeader
        eyebrow={`${name} · closing lines`}
        title="Odds history"
        description={
          allTime && allTime.games ? (
            <span className="tabular">
              {rec3(allTime.ats)} against the spread since {q.data?.seasons.from ?? 1999}
            </span>
          ) : (
            `Every ${name} game since 1999 against the closing line.`
          )
        }
      />

      <p className="mb-4 text-xs text-ink-2">
        Closing lines via{' '}
        <ExternalLink href="https://github.com/nflverse/nflverse-data" className="text-ink-1">
          nflverse
        </ExternalLink>{' '}
        (CC-BY 4.0). For information only, not betting advice.
      </p>

      {!showOdds ? (
        <p className="mb-4 rounded-card border border-line bg-bg-1 px-4 py-3 text-sm text-ink-1">
          Betting lines are turned off elsewhere in the app. This page still shows the history.{' '}
          <Link to="/settings" className="font-semibold text-stripe hover:underline press-fade">
            Change in Settings
          </Link>
        </p>
      ) : null}

      <QueryStatus query={q} noun="odds history" />

      {!q.data ? (
        q.isError ? null : (
          <div className="space-y-4">
            <SkeletonBlock shape="hero" label="Loading odds history" />
            <SkeletonBlock shape="table" count={5} label="Loading odds history" />
          </div>
        )
      ) : (
        <>
          <RangeChips value={range} onChange={setRange} />
          <p className="mt-2 mb-4 text-xs text-ink-2 tabular">
            {played} {played === 1 ? 'game' : 'games'} with a line
            {range === 'season' ? ` in ${q.data.seasons.to}` : ''}
          </p>

          {played === 0 ? (
            <EmptyState title="No lined games" icon={LineChart}>
              No finished {name} games with a closing line in this range yet. Try a longer range.
            </EmptyState>
          ) : (
            <>
              {simple ? (
                <p className="mb-3 text-sm leading-snug text-ink-1">
                  {[ODDS_INTRO, plainAtsRecord(summary.ats), plainOuRecord(summary.ou)].filter(Boolean).join(' ')}
                </p>
              ) : null}
              <SummaryTiles s={summary} />

              <Section title="Splits">
                <label htmlFor={selectId} className="mb-1 block text-xs font-semibold uppercase tracking-[0.12em] text-ink-2">
                  Split by
                </label>
                <select
                  id={selectId}
                  value={split}
                  onChange={(e) => setSplit(e.target.value as SplitKey)}
                  className="mb-3 min-h-11 w-full rounded-card border border-line bg-bg-0 px-3 text-base text-ink-0 focus:border-stripe sm:w-72"
                >
                  {SPLIT_GROUPS.map((grp) => (
                    <optgroup key={grp.label} label={grp.label}>
                      {grp.keys.map((k) => (
                        <option key={k} value={k}>
                          {SPLIT_LABEL[k]}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
                {rows.length ? (
                  <SplitTable rows={rows} column={splitColumn(split, name)} caption={`${name} results by ${SPLIT_LABEL[split].toLowerCase()}, ${RANGE_LABEL[range].toLowerCase()}`} />
                ) : (
                  <p className="rounded-card border border-line bg-bg-1 p-4 text-sm text-ink-2">No data for this split in this range.</p>
                )}
                {splitNote ? <p className="mt-2 text-xs text-ink-2">{splitNote}</p> : null}
              </Section>
            </>
          )}

          {games.length ? (
            <Section title="Game log">
              <GameLog key={range} games={games} />
            </Section>
          ) : null}
        </>
      )}
    </>
  )
}

