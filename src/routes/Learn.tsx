import type { ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronRight } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Section } from '@/components/layout/Section'
import { Card } from '@/components/ui/Card'
import { SimpleModeToggle } from '@/components/settings/SimpleModeCard'
import { pageTitle, useDocumentTitle } from '@/hooks/useDocumentTitle'
import { glossaryEntry, PENALTIES, POSITIONS, type GlossaryId, type PositionEntry } from '@/lib/glossary'
import { useMyTeam } from '@/hooks/useMyTeam'
import { ODDS_DISCLAIMER } from '@/lib/odds'

const SECTIONS = [
  { id: 'scoring', label: 'Scoring' },
  { id: 'downs', label: 'Downs' },
  { id: 'flow', label: 'Game flow' },
  { id: 'positions', label: 'Positions' },
  { id: 'penalties', label: 'Penalties' },
  { id: 'playoffs', label: 'Playoffs' },
  { id: 'lines', label: 'Betting lines' },
] as const

type SectionId = (typeof SECTIONS)[number]['id']

function Part({ id, title, children }: { id: SectionId; title: string; children: ReactNode }) {
  return (
    <Section title={title} className="scroll-mt-24">
      <div id={id} className="scroll-mt-24" />
      {children}
    </Section>
  )
}

/** Glossary terms as a definition list: term in bold, definition beside it. */
function Terms({ ids, lead }: { ids: GlossaryId[]; lead?: (id: GlossaryId) => ReactNode }) {
  const team = useMyTeam()
  return (
    <dl className="divide-y divide-line">
      {ids.map((id) => (
        <div key={id} className="flex gap-3 py-3 first:pt-0 last:pb-0">
          {lead ? <div className="w-12 shrink-0">{lead(id)}</div> : null}
          <div className="min-w-0">
            <dt className="font-semibold text-ink-0">{glossaryEntry(id, team).term}</dt>
            <dd className="mt-0.5 text-sm text-ink-1">{glossaryEntry(id, team).definition}</dd>
          </div>
        </div>
      ))}
    </dl>
  )
}

function Points({ n }: { n: number }) {
  return (
    <span className="font-display text-3xl leading-none font-black text-stripe tabular" aria-label={`${n} ${n === 1 ? 'point' : 'points'}`}>
      +{n}
    </span>
  )
}

const SCORING: { id: GlossaryId; points: number }[] = [
  { id: 'touchdown', points: 6 },
  { id: 'extra-point', points: 1 },
  { id: 'two-point', points: 2 },
  { id: 'field-goal', points: 3 },
  { id: 'safety', points: 2 },
]

function Bullets({ children }: { children: ReactNode }) {
  return <ul className="list-disc space-y-1.5 pl-5 text-sm text-ink-1 marker:text-stripe">{children}</ul>
}

function PositionGroup({ title, side }: { title: string; side: PositionEntry['side'] }) {
  return (
    <div>
      <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-2">{title}</h3>
      <dl className="space-y-2">
        {POSITIONS.filter((p) => p.side === side).map((p) => (
          <div key={p.abbr} className="flex gap-3">
            <dt className="w-9 shrink-0 font-display text-lg leading-tight font-bold text-ink-0">{p.abbr}</dt>
            <dd className="min-w-0 text-sm text-ink-1">
              <span className="font-semibold text-ink-0">{p.name}.</span> {p.line}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

export default function Learn() {
  const { team } = useMyTeam()
  useDocumentTitle(pageTitle('Football 101'))
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader eyebrow="New to football?" title="Football 101" description="The basics, in a few minutes. Short answers, no homework." />

      <nav aria-label="Football 101 sections" className="-mx-4 mb-4 overflow-x-auto px-4">
        <ul className="flex gap-2">
          {SECTIONS.map((s) => (
            <li key={s.id}>
              <a
                href={`#${s.id}`}
                className="press inline-flex min-h-11 items-center rounded-chip border border-line bg-bg-1 px-3 text-sm font-semibold whitespace-nowrap text-ink-1 hover:text-ink-0"
              >
                {s.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <Card>
        <SimpleModeToggle />
      </Card>

      <Part id="scoring" title="How scoring works">
        <Card>
          <Terms ids={SCORING.map((s) => s.id)} lead={(id) => <Points n={SCORING.find((s) => s.id === id)!.points} />} />
          <p className="mt-4 border-t border-line pt-3 text-sm text-ink-1">
            So a touchdown is usually worth <span className="font-semibold text-ink-0">7</span>: 6 plus the extra point.
          </p>
        </Card>
      </Part>

      <Part id="downs" title="Downs: 4 tries to go 10 yards">
        <Card>
          <Bullets>
            <li>The team with the ball (the offense) gets 4 tries, called downs, to move the ball 10 yards.</li>
            <li>
              Make the 10 yards and it is a <span className="font-semibold text-ink-0">first down</span>: the count starts over at 1.
            </li>
            <li>Miss on 4th down and the other team gets the ball right there, so on 4th down teams usually punt or kick a field goal.</li>
            <li>
              <span className="font-semibold text-ink-0">“3rd &amp; 7”</span> on TV means 3rd try, 7 yards to go.{' '}
              <span className="font-semibold text-ink-0">“&amp; Goal”</span> means the end zone is close enough that the touchdown is the target.
            </li>
          </Bullets>
          <div className="mt-4 border-t border-line pt-3">
            <Terms ids={['red-zone', 'turnover', 'interception', 'fumble', 'sack']} />
          </div>
        </Card>
      </Part>

      <Part id="flow" title="A game’s flow">
        <Card>
          <Terms ids={['kickoff', 'quarter', 'halftime', 'timeout', 'two-minute-warning', 'overtime']} />
          <p className="mt-4 border-t border-line pt-3 text-sm text-ink-1">In the playoffs, overtime keeps going until someone wins.</p>
        </Card>
      </Part>

      <Part id="positions" title="Positions you’ll hear about">
        <Card className="space-y-5">
          <PositionGroup title="Offense (has the ball)" side="offense" />
          <PositionGroup title="Defense (stops the ball)" side="defense" />
          <PositionGroup title="Special teams (kicking)" side="special teams" />
        </Card>
      </Part>

      <Part id="penalties" title="Common penalties">
        <Card>
          <p className="text-sm text-ink-1">
            A yellow flag means a rule was broken. Most cost 5, 10 or 15 yards. Pass interference by the defense moves the ball to where the foul happened.
          </p>
          <dl className="mt-3 divide-y divide-line">
            {PENALTIES.filter((p) => p.common).map((p) => (
              <div key={p.name} className="py-2.5 last:pb-0">
                <dt className="font-semibold text-ink-0">{p.name}</dt>
                <dd className="mt-0.5 text-sm text-ink-1">{p.plain[0]!.toUpperCase() + p.plain.slice(1)}.</dd>
              </div>
            ))}
          </dl>
        </Card>
      </Part>

      <Part id="playoffs" title="How the playoffs work">
        <Card>
          <Bullets>
            <li>The NFL has two conferences of 16 teams (AFC and NFC), each split into four divisions of 4 teams.</li>
            <li>7 teams from each conference make the playoffs: the 4 division winners (seeds 1 to 4) and 3 wild cards (seeds 5 to 7).</li>
            <li>Only the 1 seed gets a first-round bye. The rest play: 2 vs 7, 3 vs 6, 4 vs 5, with the better seed at home.</li>
            <li>Lose once and you’re out. The two conference champions meet in the Super Bowl.</li>
          </Bullets>
          <div className="mt-4 border-t border-line pt-3">
            <Terms ids={['division', 'conference', 'wild-card', 'seed', 'first-round-bye', 'clinch', 'magic-number', 'bye-week']} />
          </div>
          <Link to="/standings" className="mt-3 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-stripe hover:underline press-fade">
            See the {team.name} in the standings <ChevronRight aria-hidden="true" className="size-4" />
          </Link>
        </Card>
      </Part>

      <Part id="lines" title="Betting lines in the app">
        <Card>
          <p className="text-sm text-ink-1">
            Some screens show the betting line because many fans follow it as the experts’ prediction. It is here as information only: the app has no
            sportsbook links and never suggests a bet. You can hide lines in{' '}
            <Link to="/settings" className="font-semibold text-stripe hover:underline press-fade">
              Settings
            </Link>
            .
          </p>
          <div className="mt-4 border-t border-line pt-3">
            <Terms ids={['spread', 'over-under', 'favorite', 'underdog', 'ats', 'moneyline', 'opening-closing']} />
          </div>
          <p className="mt-4 text-xs text-ink-2">{ODDS_DISCLAIMER}</p>
        </Card>
      </Part>
    </div>
  )
}
