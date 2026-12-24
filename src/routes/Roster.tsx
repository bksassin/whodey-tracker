import { useCallback, useId, useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { useOnline } from '@/components/layout/OfflineBanner'
import { QueryStatus } from '@/components/schedule/QueryStatus'
import { Card } from '@/components/ui/Card'
import { FreshnessIndicator } from '@/components/ui/FreshnessIndicator'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { SkeletonBlock } from '@/components/ui/Skeleton'
import { LeadersStrip } from '@/components/roster/LeadersStrip'
import { PlayerRow } from '@/components/roster/PlayerRow'
import { PlayerSheet } from '@/components/roster/PlayerSheet'
import { pageTitle, useDocumentTitle } from '@/hooks/useDocumentTitle'
import { useMyTeam } from '@/hooks/useMyTeam'
import { useRoster } from '@/hooks/queries'
import { groupRoster, LIST_HELP, positionHelp, searchPlayers, UNITS } from '@/lib/roster'
import type { RosterPlayer, RosterUnit } from '@/lib/types'
import { useSimpleMode } from '@/store/settings'

function PlayerGroupBlock({ title, help, players, onOpen }: { title: string; help?: string | null; players: RosterPlayer[]; onOpen: (id: string) => void }) {
  const id = useId()
  return (
    <section aria-labelledby={id}>
      <h3 id={id} className="mb-1.5 flex items-baseline justify-between gap-3 px-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-2">
        <span>{title}</span>
        <span className="tabular">{players.length}</span>
      </h3>
      {help ? <p className="mb-2 px-1 text-sm text-ink-1">{help}</p> : null}
      <Card padded={false} className="overflow-hidden">
        <ul className="divide-y divide-line">
          {players.map((p) => (
            <PlayerRow key={p.id} player={p} onOpen={onOpen} />
          ))}
        </ul>
      </Card>
    </section>
  )
}

export default function Roster() {
  useDocumentTitle(pageTitle('Roster'))
  const q = useRoster()
  const online = useOnline()
  const simple = useSimpleMode()
  const searchId = useId()
  const [unit, setUnit] = useState<RosterUnit>('offense')
  const [query, setQuery] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const close = useCallback(() => setSelectedId(null), [])

  const { team } = useMyTeam()
  const data = q.data
  const view = useMemo(() => (data ? groupRoster(data.players, unit) : null), [data, unit])
  const searching = query.trim() !== ''
  const results = useMemo(() => (data && searching ? searchPlayers(data.players, query) : []), [data, query, searching])
  const selected = data?.players.find((p) => p.id === selectedId) ?? null

  const counts = data
    ? {
        active: data.players.filter((p) => p.list === 'active').length,
        practice: data.players.filter((p) => p.list === 'practice-squad').length,
      }
    : null
  const freshness = !online ? 'offline' : q.isError ? 'error' : 'live'

  return (
    <>
      <PageHeader
        eyebrow={data ? `${data.season} season` : team.name}
        title="Roster"
        description={
          data && counts ? (
            <div className="space-y-0.5 tabular">
              {data.coach ? <p>Head coach {data.coach.name}</p> : null}
              <p>
                <span className="whitespace-nowrap">{counts.active} on the roster</span> · <span className="whitespace-nowrap">{counts.practice} practice squad</span>
              </p>
              <div className="pt-1.5">
                <FreshnessIndicator fetchedAt={data.fetchedAt} status={freshness} staleAfterSec={6 * 60 * 60} />
              </div>
            </div>
          ) : null
        }
      />

      <QueryStatus query={q} noun="roster" />

      {!data ? (
        q.isPending ? (
          <div className="space-y-4">
            <SkeletonBlock shape="hero" label="Loading roster" />
            <SkeletonBlock shape="table" count={6} label="Loading roster" />
          </div>
        ) : null
      ) : (
        <div className="space-y-6">
          {!searching ? <LeadersStrip leaders={data.leaders} season={data.leadersSeason} onOpen={setSelectedId} /> : null}

          <div className="space-y-3">
            <label htmlFor={searchId} className="sr-only">
              Search players by name or number
            </label>
            <div className="relative">
              <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-2" />
              <input
                id={searchId}
                type="search"
                autoComplete="off"
                enterKeyHint="search"
                placeholder="Search name or number"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="min-h-11 w-full rounded-card border border-line bg-bg-1 pr-3 pl-9 text-base text-ink-0 placeholder:text-ink-2 focus:border-stripe"
              />
            </div>
            {!searching ? (
              <SegmentedControl
                label="Side of the ball"
                options={UNITS.map((u) => ({ value: u.value, label: u.label }))}
                value={unit}
                onChange={setUnit}
                className="w-full *:whitespace-nowrap max-sm:*:px-1.5"
              />
            ) : null}
          </div>

          <h2 className="sr-only">Players</h2>
          {searching ? (
            <div aria-live="polite">
              {results.length ? (
                <PlayerGroupBlock title={`${results.length === 1 ? '1 player' : `${results.length} players`} found`} players={results} onOpen={setSelectedId} />
              ) : (
                <p className="rounded-card border border-line bg-bg-1 p-4 text-sm text-ink-1">No player matches “{query.trim()}”. Try a last name or a jersey number.</p>
              )}
            </div>
          ) : view ? (
            <div className="space-y-5">
              {view.groups.map((g) => (
                <PlayerGroupBlock key={g.key} title={g.title} help={simple ? positionHelp(g.key) : null} players={g.players} onOpen={setSelectedId} />
              ))}
              {view.reserve.length ? (
                <PlayerGroupBlock title="Injured reserve / out" help={simple ? LIST_HELP.reserve : null} players={view.reserve} onOpen={setSelectedId} />
              ) : null}
              {view.practice.length ? (
                <PlayerGroupBlock title="Practice squad" help={simple ? LIST_HELP.practice : null} players={view.practice} onOpen={setSelectedId} />
              ) : null}
              {!view.groups.length && !view.reserve.length && !view.practice.length ? (
                <p className="rounded-card border border-line bg-bg-1 p-4 text-sm text-ink-1">No players listed here right now.</p>
              ) : null}
            </div>
          ) : null}

          <p className="text-xs text-ink-2">Roster and team leaders from ESPN. Leaders are regular-season totals.</p>
        </div>
      )}

      <PlayerSheet player={selected} leaders={data?.leaders ?? []} leadersSeason={data?.leadersSeason ?? null} onClose={close} />
    </>
  )
}
