import { useState } from 'react'
import { Tv } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Chip } from '@/components/ui/Chip'
import { Countdown } from '@/components/ui/Countdown'
import { StatList, StatRow } from '@/components/ui/StatRow'
import { StripeTexture } from '@/components/ui/StripeTexture'
import { TeamMark } from '@/components/ui/TeamMark'
import { FieldGraphic } from '@/components/ui/FieldGraphic'
import { FreshnessIndicator } from '@/components/ui/FreshnessIndicator'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { Button } from '@/components/ui/Button'
import { StatusBanner } from '@/components/ui/StatusBanner'
import { SkeletonBlock } from '@/components/ui/Skeleton'
import { Sheet } from '@/components/ui/Sheet'
import { PageHeader } from '@/components/layout/PageHeader'
import { Section } from '@/components/layout/Section'
import { RightRail } from '@/components/layout/RightRail'
import { fmtDateLong, fmtTimeWithZone } from '@/lib/time'
import { useResolvedTimeZone } from '@/store/settings'

const DEMO_KICKOFF = '2026-12-20T18:00:00Z'

/** Design preview: a tour of the primitives. Replaced by the real dashboard next milestone. */
export default function Home() {
  const tz = useResolvedTimeZone()
  const [phase, setPhase] = useState<'pre' | 'reg' | 'post'>('reg')
  const [sheet, setSheet] = useState(false)
  const [fetchedAt] = useState(() => new Date(Date.now() - 12_000).toISOString())

  return (
    <>
      <PageHeader eyebrow="Design preview" title="Gameday" description="A tour of the design system. Data is illustrative." />

      <Card variant="hero" aria-label="Next game (demo)">
        <StripeTexture seed={11} />
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-stripe">Next game</p>
          <Chip variant="info">Week 16</Chip>
        </div>
        <div className="mt-4 flex items-center gap-3">
          <TeamMark abbr="CIN" size="lg" />
          <span className="font-display text-xl font-bold text-ink-2">VS</span>
          <TeamMark abbr="PIT" size="lg" />
          <div className="ml-1 min-w-0">
            <p className="font-display text-3xl leading-none font-black uppercase tracking-tight">Pittsburgh</p>
            <p className="mt-1 text-sm text-ink-1">Home · {fmtDateLong(DEMO_KICKOFF, tz)}</p>
          </div>
        </div>
        <Countdown to={DEMO_KICKOFF} className="mt-6" />
        <p className="mt-3 flex items-center gap-2 text-sm text-ink-1">
          <Tv aria-hidden="true" className="size-4 text-ink-2" />
          <span className="tabular">{fmtTimeWithZone(DEMO_KICKOFF, tz)}</span> · CBS
        </p>
      </Card>

      <Section title="Live field">
        <Card>
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Chip variant="live" />
              <span className="font-display text-lg font-bold tabular">Q2 4:12</span>
            </div>
            <span className="font-display text-lg font-bold tabular">
              CIN <span className="text-stripe">17</span> · PIT 10
            </span>
          </div>
          <FieldGraphic ballOn={72} possessionDir="right" homeAbbr="PIT" awayAbbr="CIN" possessionAbbr="CIN" redZone firstDownAt={82} />
          <p className="mt-3 text-sm text-ink-0">
            <span className="font-semibold">2nd &amp; 10</span> <span className="text-ink-1">at PIT 28</span>
          </p>
          <FreshnessIndicator fetchedAt={fetchedAt} status="live" className="mt-2" />
        </Card>
      </Section>

      <Section title="Record">
        <Card>
          <StatList>
            <StatRow label="Record" value="9-5" accent size="lg" />
            <StatRow label="AFC North" value="2nd" />
            <StatRow label="Streak" value="W2" />
            <StatRow label="Points per game" value="27.4" sub="5th" />
          </StatList>
        </Card>
      </Section>

      <Section title="Status chips">
        <div className="flex flex-wrap gap-2">
          <Chip variant="live" />
          <Chip variant="final" />
          <Chip variant="tbd">Time TBD</Chip>
          <Chip variant="postponed" />
          <Chip variant="canceled" />
          <Chip variant="win" />
          <Chip variant="loss" />
          <Chip variant="tie" />
          <Chip variant="info">CBS</Chip>
          <Chip variant="unofficial" />
        </div>
      </Section>

      <Section title="Controls">
        <SegmentedControl
          label="Season phase"
          value={phase}
          onChange={setPhase}
          options={[
            { value: 'pre', label: 'Pre' },
            { value: 'reg', label: 'Reg' },
            { value: 'post', label: 'Post' },
          ]}
        />
        <div className="mt-4 flex flex-wrap gap-2">
          <Button onClick={() => setSheet(true)}>Open sheet</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="ghost">Ghost</Button>
        </div>
        <div className="mt-4 space-y-2">
          <StatusBanner variant="stale">Live data is delayed. Retrying…</StatusBanner>
          <StatusBanner variant="error" action={{ label: 'Retry', onClick: () => undefined }}>
            Couldn't reach the score source.
          </StatusBanner>
          <StatusBanner variant="info">Kickoff time not announced yet.</StatusBanner>
        </div>
      </Section>

      <Section title="Loading">
        <SkeletonBlock shape="row" count={2} />
      </Section>

      <Sheet open={sheet} onClose={() => setSheet(false)} title="Where to watch" description="Demo sheet: bottom sheet on mobile, dialog on desktop.">
        <p className="text-sm text-ink-1">Press Esc, tap outside, or use the close button.</p>
        <Button className="mt-4" block onClick={() => setSheet(false)}>
          Done
        </Button>
      </Sheet>

      <RightRail>
        <Card>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-2">Right rail</p>
          <p className="mt-1 text-sm text-ink-1">Standings and news live here on wide screens.</p>
        </Card>
      </RightRail>
    </>
  )
}
