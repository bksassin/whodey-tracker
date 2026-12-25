import { Link, useLocation } from '@tanstack/react-router'
import { Bell, ChevronRight, CircleHelp, ExternalLink as ExternalIcon, FlaskConical, GraduationCap, Heart, History, Info, LineChart, MessageSquare, Settings as SettingsIcon, Users } from 'lucide-react'
import { useHowToSheet, useTipSheet } from '@/store/ui'
import { tipsVisible } from '@/components/tips/tips'
import { APP_NAME, APP_TAGLINE, attributionFor, DEVELOPER, TIP_NOTE, TIP_PAGE_URL, unofficialNotice } from '@/lib/config'
import { APP_TIP_ROW } from '@/lib/appTips'
import { useMyTeam } from '@/hooks/useMyTeam'
import { pageTitle, useDocumentTitle } from '@/hooks/useDocumentTitle'
import { simFixture } from '@/lib/api'
import { feedbackHref } from '@/lib/feedback'
import { Card } from '@/components/ui/Card'
import { ExternalLink } from '@/components/ui/ExternalLink'
import { PageHeader } from '@/components/layout/PageHeader'
import { Section } from '@/components/layout/Section'
import { isFixtureHost } from '@/components/settings/TestDataCard'
import { InstallCard } from '@/components/settings/InstallCard'
import { isNative } from '@/lib/native'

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

function NavRow({ to, label, Icon, hash, description }: { to: '/settings' | '/more' | '/odds' | '/learn' | '/roster'; label: string; Icon: typeof Info; hash?: string; description?: string }) {
  return (
    <Link to={to} hash={hash} className="press-row flex min-h-14 items-center gap-3 px-4 py-2 text-sm font-medium text-ink-0 hover:bg-bg-2">
      <Icon aria-hidden="true" className="size-5 shrink-0 text-ink-1" />
      <span className="min-w-0 flex-1">
        {label}
        {description ? <span className="mt-0.5 block text-xs font-normal text-ink-1">{description}</span> : null}
      </span>
      <ChevronRight aria-hidden="true" className="size-4 text-ink-2" />
    </Link>
  )
}

function HowToRow() {
  const show = useHowToSheet((s) => s.show)
  return (
    <button type="button" onClick={show} aria-haspopup="dialog" className="press-row flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left text-sm font-medium text-ink-0 hover:bg-bg-2">
      <CircleHelp aria-hidden="true" className="size-5 shrink-0 text-ink-1" />
      <span className="min-w-0 flex-1">
        How it works
        <span className="mt-0.5 block text-xs font-normal text-ink-1">What each tab does and how to change teams</span>
      </span>
      <ChevronRight aria-hidden="true" className="size-4 text-ink-2" />
    </button>
  )
}

/** Android app only, and only once APP_TIP_ROW is on: opens the website's tip page in the phone's browser. */
function AppTipRow() {
  if (!isNative() || !APP_TIP_ROW) return null
  return (
    <a
      href={TIP_PAGE_URL}
      target="_blank"
      rel="noopener noreferrer"
      className="flex min-h-14 items-center gap-3 px-4 py-2 text-sm font-medium text-ink-0 hover:bg-bg-2"
    >
      <Heart aria-hidden="true" className="size-5 shrink-0 text-ink-1" />
      <span className="flex-1">
        Tip the developer
        <span className="block text-xs font-normal text-ink-2">{TIP_NOTE}</span>
      </span>
      <ExternalIcon aria-hidden="true" className="size-4 shrink-0 text-ink-2" />
      <span className="sr-only"> (opens in your browser)</span>
    </a>
  )
}

function SupportRow() {
  const show = useTipSheet((s) => s.show)
  if (!tipsVisible()) return null
  return (
    <button type="button" onClick={show} className="press-row flex min-h-14 w-full items-center gap-3 px-4 text-left text-sm font-medium text-ink-0 hover:bg-bg-2">
      <Heart aria-hidden="true" className="size-5 text-ink-1" />
      <span className="flex-1">Tip the developer</span>
      <ChevronRight aria-hidden="true" className="size-4 text-ink-2" />
    </button>
  )
}

/** "Send feedback": hidden until FEEDBACK_URL is set (src/lib/config.ts). Opens in a new tab. */
function FeedbackRow() {
  const href = feedbackHref()
  if (!href) return null
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="press-row flex min-h-14 items-center gap-3 px-4 text-sm font-medium text-ink-0 hover:bg-bg-2"
    >
      <MessageSquare aria-hidden="true" className="size-5 text-ink-1" />
      <span className="flex-1">Send feedback</span>
      <ExternalIcon aria-hidden="true" className="size-4 text-ink-2" />
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  )
}

export default function More() {
  const { team } = useMyTeam()
  const feedback = feedbackHref()
  useDocumentTitle(pageTitle('More'))
  return (
    <>
      <PageHeader title="More" />
      <Card padded={false} as="nav" aria-label="More" className="divide-y divide-line overflow-hidden">
        <NavRow to="/roster" label="Roster" Icon={Users} description="Players, numbers, positions and team leaders" />
        <NavRow to="/learn" label="Football 101" Icon={GraduationCap} description="Scoring, downs, penalties and how the playoffs work" />
        <NavRow to="/odds" label="Odds history" Icon={LineChart} />
        <HowToRow />
        <NavRow to="/settings" hash="alerts" label="Game alerts" Icon={Bell} />
        <NavRow to="/settings" label="Settings" Icon={SettingsIcon} />
        <NavRow to="/more" hash="about" label="About this app" Icon={Info} />
        <FeedbackRow />
        <SupportRow />
        <AppTipRow />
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
          <h3 className="font-display text-2xl font-black uppercase tracking-tight">{APP_NAME}</h3>
          <p className="mt-2 text-sm text-ink-1">{APP_TAGLINE}</p>
          <p className="mt-3 text-sm text-ink-0">{unofficialNotice(team.displayName)}</p>
          <p className="mt-2 text-sm text-ink-1">
            Made by <ExternalLink href={DEVELOPER.url}>{DEVELOPER.name}</ExternalLink>
          </p>
          <p className="mt-1 flex flex-wrap gap-x-5 text-sm">
            <Link
              to="/privacy"
              className="inline-flex min-h-11 items-center text-ink-0 underline decoration-line underline-offset-4 hover:decoration-stripe"
            >
              Privacy policy
            </Link>
            {feedback ? (
              <ExternalLink href={feedback} className="min-h-11">
                Send feedback
              </ExternalLink>
            ) : null}
          </p>
          {/* The Android app is already installed: no "Get the app" there. */}
          {isNative() ? null : (
            <div id="install" className="mt-4 scroll-mt-24 border-t border-line pt-4">
              <h4 className="font-display text-lg font-bold uppercase tracking-wide">Get the app</h4>
              <div className="mt-1">
                <InstallCard />
              </div>
            </div>
          )}
        </Card>
      </Section>

      <Section title="Sources">
        <div id="sources" className="scroll-mt-24" />
        <Card>
          <ul className="space-y-1.5 text-xs leading-relaxed text-ink-2">
            {attributionFor(team.id).map((a) => (
              <li key={a.name}>
                <span className="text-ink-1">{a.use}:</span>{' '}
                <ExternalLink href={a.url} className="text-xs font-semibold">
                  {a.name}
                </ExternalLink>
                {a.license ? ` (${a.license})` : null}
              </li>
            ))}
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
