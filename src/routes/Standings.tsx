import { useState } from 'react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Section } from '@/components/layout/Section'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { SkeletonBlock } from '@/components/ui/Skeleton'
import { FreshnessIndicator } from '@/components/ui/FreshnessIndicator'
import { useOnline } from '@/components/layout/OfflineBanner'
import { QueryStatus } from '@/components/schedule/QueryStatus'
import { StandingsTable } from '@/components/standings/StandingsTable'
import { PlayoffPicture } from '@/components/standings/PlayoffPicture'
import { StandingsLegend } from '@/components/standings/Legend'
import { isBengals } from '@/components/standings/format'
import { useStandings } from '@/hooks/queries'
import { cn } from '@/lib/cn'

type View = 'division' | 'conference'
const VIEWS: { value: View; label: string }[] = [
  { value: 'division', label: 'AFC North' },
  { value: 'conference', label: 'AFC' },
]

export default function Standings() {
  const q = useStandings()
  const online = useOnline()
  const [view, setView] = useState<View>('division')
  const data = q.data
  const cin = data?.division.find(isBengals)

  const freshness = !online ? 'offline' : q.isError ? 'error' : 'live'

  return (
    <>
      <PageHeader
        eyebrow={data ? `${data.season} season` : 'Season'}
        title="Standings"
        description={
          cin ? (
            <span className="tabular">
              Bengals {cin.wins}-{cin.losses}
              {cin.ties ? `-${cin.ties}` : ''}
              {cin.playoffSeed ? ` · AFC seed ${cin.playoffSeed}` : ''}
            </span>
          ) : null
        }
        actions={data ? <FreshnessIndicator fetchedAt={data.fetchedAt} status={freshness} staleAfterSec={60 * 60} /> : null}
      />

      <QueryStatus query={q} noun="standings" />

      <SegmentedControl
        label="Standings view"
        options={VIEWS}
        value={view}
        onChange={setView}
        className="mb-4 w-full sm:w-auto lg:hidden"
      />

      {!data ? (
        q.isPending ? (
          <div className="space-y-4">
            <SkeletonBlock shape="table" count={4} label="Loading standings" />
            <SkeletonBlock shape="table" count={8} label="Loading standings" />
          </div>
        ) : null
      ) : (
        <>
          <div className={cn(view !== 'division' && 'hidden lg:block')}>
            <Section title="AFC North">
              <StandingsTable rows={data.division} caption={`AFC North standings, ${data.season}`} />
            </Section>
          </div>

          <div className={cn(view !== 'conference' && 'hidden lg:block', 'lg:mt-8')}>
            <Section title="AFC">
              <StandingsTable rows={data.conference} caption={`AFC standings by playoff seed, ${data.season}`} cutLineAfter={7} />
              <p className="mt-2 text-xs text-ink-2">The orange line marks the playoff cut (seeds 1–7).</p>
            </Section>
            <Section title="Playoff picture">
              <PlayoffPicture rows={data.conference} />
            </Section>
          </div>

          <StandingsLegend rows={[...data.division, ...data.conference]} />
        </>
      )}
    </>
  )
}
