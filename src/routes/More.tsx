import { Link, useLocation } from '@tanstack/react-router'
import { ChevronRight, FlaskConical, History, Info, LineChart, Settings as SettingsIcon } from 'lucide-react'
import { APP_NAME, APP_TAGLINE, DATA_ATTRIBUTION, UNOFFICIAL_NOTICE } from '@/lib/config'
import { pageTitle, useDocumentTitle } from '@/hooks/useDocumentTitle'
import { simFixture } from '@/lib/api'
import { Card } from '@/components/ui/Card'
import { Chip } from '@/components/ui/Chip'
import { ExternalLink } from '@/components/ui/ExternalLink'
import { PageHeader } from '@/components/layout/PageHeader'
import { Section } from '@/components/layout/Section'
import { isFixtureHost } from '@/components/settings/TestDataCard'

export const SIM_FIXTURES = [
  'regular-week',
  'gameday-pregame',
  'gameday-live-q2-redzone',
  'gameday-live-halftime',
  'gameday-final-ot',
  'postponed',
  'offseason-march',
  'tbd-kickoff',
] as const

function DevFixtures() {
  const { pathname } = useLocation()
  const active = simFixture()
  // Full page loads on purpose: query caches are not keyed by fixture.
  return (
    <Section title="Fixtures (dev)">
      <Card>
        <p className="text-sm text-ink-1">
          Load labelled fixture data instead of live data. Applies to <code className="text-ink-0">{pathname}</code> and is kept while you navigate.
        </p>
        <ul className="mt-3 flex flex-wrap gap-2">
          {SIM_FIXTURES.map((name) => (
            <li key={name}>
              <a
                href={`${pathname}?sim=${encodeURIComponent(name)}`}
                aria-current={active === name ? 'true' : undefined}
                className="inline-flex min-h-11 items-center rounded-card border border-line bg-bg-2 px-3 font-mono text-xs text-ink-1 hover:text-ink-0 aria-[current=true]:border-stripe aria-[current=true]:text-ink-0"
              >
                {name}
              </a>
            </li>
          ))}
          <li>
            <a href={pathname} className="inline-flex min-h-11 items-center rounded-card px-3 text-xs font-semibold text-stripe hover:bg-bg-2">
              Clear (live data)
            </a>
          </li>
        </ul>
      </Card>
    </Section>
  )
}

function NavRow({ to, label, Icon, hash }: { to: '/settings' | '/more' | '/odds'; label: string; Icon: typeof Info; hash?: string }) {
  return (
    <Link to={to} hash={hash} className="flex min-h-14 items-center gap-3 px-4 text-sm font-medium text-ink-0 hover:bg-bg-2">
      <Icon aria-hidden="true" className="size-5 text-ink-1" />
      <span className="flex-1">{label}</span>
      <ChevronRight aria-hidden="true" className="size-4 text-ink-2" />
    </Link>
  )
}

export default function More() {
  useDocumentTitle(pageTitle('More'))
  return (
    <>
      <PageHeader title="More" />
      <Card padded={false} as="nav" aria-label="More" className="divide-y divide-line overflow-hidden">
        <NavRow to="/odds" label="Odds history" Icon={LineChart} />
        <NavRow to="/settings" label="Settings" Icon={SettingsIcon} />
        <NavRow to="/more" hash="about" label="About this app" Icon={Info} />
      </Card>

      {isFixtureHost(typeof window !== 'undefined' ? window.location.hostname : '') ? (
        <Section title="Developer">
          <Card padded={false} as="nav" aria-label="Developer" className="divide-y divide-line overflow-hidden">
            <NavRow to="/settings" hash="test-data" label="Replay a finished game" Icon={History} />
            {isFixtureHost(typeof window !== 'undefined' ? window.location.hostname : '') ? (
              <NavRow to="/settings" hash="test-data" label="Test fixtures" Icon={FlaskConical} />
            ) : null}
          </Card>
        </Section>
      ) : null}

      <Section title="About" className="scroll-mt-24">
        <div id="about" className="scroll-mt-24" />
        <Card>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-display text-2xl font-black uppercase tracking-tight">{APP_NAME}</h3>
            <Chip variant="unofficial" />
          </div>
          <p className="mt-2 text-sm text-ink-1">{APP_TAGLINE}</p>
          <p className="mt-3 text-sm text-ink-0">{UNOFFICIAL_NOTICE}</p>
          <p className="mt-2 text-sm text-ink-1">
            Team names are used only to identify teams. No team or league logos, marks or artwork are used; all graphics are original.
          </p>
        </Card>
      </Section>

      <Section title="Data sources">
        <div id="sources" className="scroll-mt-24" />
        <Card padded={false}>
          <ul className="divide-y divide-line">
            {DATA_ATTRIBUTION.map((a) => (
              <li key={a.name} className="px-4 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <ExternalLink href={a.url} className="font-semibold">
                    {a.name}
                  </ExternalLink>
                  {a.license ? <Chip variant="info">{a.license}</Chip> : null}
                </div>
                <p className="mt-0.5 text-sm text-ink-1">{a.use}</p>
              </li>
            ))}
          </ul>
        </Card>
      </Section>

      <Section title="How data freshness works">
        <Card>
          <ul className="list-disc space-y-2 pl-5 text-sm text-ink-1 marker:text-ink-2">
            <li>
              <span className="text-ink-0">Live games</span> refresh about every 20 seconds while the app is open and visible, and pause when it is in the
              background.
            </li>
            <li>
              Every live view shows <span className="text-ink-0">"Updated … ago"</span>. It turns amber when the data is more than 90 seconds old and red if
              the source can't be reached.
            </li>
            <li>Schedules, standings and news refresh every 15 minutes and are saved on your device so they open offline.</li>
            <li>Scores can lag the broadcast by 30 seconds or more. The TV is always the source of truth.</li>
            <li>A kickoff time marked TBD has not been confirmed; the countdown appears once it is.</li>
          </ul>
        </Card>
      </Section>

      {import.meta.env.DEV ? (
        <div className="mt-8">
          <p className="mb-1 inline-flex items-center gap-1.5 text-xs text-ink-2">
            <FlaskConical aria-hidden="true" className="size-3.5" /> Development build only
          </p>
          <DevFixtures />
        </div>
      ) : null}
    </>
  )
}
