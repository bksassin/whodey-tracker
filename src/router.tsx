import { lazy, Suspense, useEffect, useState, type ComponentType, type ReactNode } from 'react'
import {
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  retainSearchParams,
  useLocation,
} from '@tanstack/react-router'
import { AppShell } from '@/components/layout/AppShell'
import { ErrorCard, RouteErrorBoundary } from '@/components/layout/ErrorFallback'
import { SkeletonBlock } from '@/components/ui/Skeleton'
import { useLiveDot } from '@/hooks/useDashboard'
import { useMyTeamId } from '@/hooks/useMyTeam'
import { PRIMARY_NAV } from '@/components/layout/nav'
import { ScoreMoment } from '@/components/live/ScoreMoment'
import { prefersReducedMotion, routeTransition, supportsViewTransitionTypes } from '@/lib/motion'
import { parseReplaySearch, type ReplaySearch } from '@/lib/replay'
import { needsTeam } from '@/lib/welcome'
import { useSettings } from '@/store/settings'
import { parseScheduleSearch, type ScheduleSearch } from '@/lib/scheduleSearch'
import { parseStandingsView, type StandingsView } from '@/lib/standingsView'
import { RANGES as ODDS_RANGES, SPLITS as ODDS_SPLITS, type OddsRange, type SplitKey } from '@/components/odds/history/splits'

const Home = lazy(() => import('./routes/Home'))
const Schedule = lazy(() => import('./routes/Schedule'))
const GameCenter = lazy(() => import('./routes/GameCenter'))
const Game = lazy(() => import('./routes/Game'))
const Standings = lazy(() => import('./routes/Standings'))
const Odds = lazy(() => import('./routes/Odds'))
const More = lazy(() => import('./routes/More'))
const Settings = lazy(() => import('./routes/Settings'))
const NotFound = lazy(() => import('./routes/NotFound'))
const Thanks = lazy(() => import('./routes/Thanks'))
const Learn = lazy(() => import('./routes/Learn'))
const Privacy = lazy(() => import('./routes/Privacy'))
const Tip = lazy(() => import('./routes/Tip'))
const Roster = lazy(() => import('./routes/Roster'))
const TeamGate = lazy(() => import('./components/welcome/TeamGate'))

// True while a page's code is still loading (its skeleton is up), so the page fades in when it lands.
let pageWasLoading = false

function PageFallback() {
  pageWasLoading = true
  return (
    <div className="space-y-4">
      <SkeletonBlock shape="hero" label="Loading page" />
      <SkeletonBlock shape="row" count={2} label="Loading page" />
    </div>
  )
}

// Page transitions: the View Transitions API where transition types are supported (Chrome/Android
// WebView 125+, Safari 18.2+), else the CSS fade on the page wrapper below.
const VIEW_TRANSITIONS = supportsViewTransitionTypes()
const TAB_PATHS = PRIMARY_NAV.map((n) => n.to)
const historyIndex = (state: unknown) => {
  const i = (state as { __TSR_index?: unknown } | null | undefined)?.__TSR_index
  return typeof i === 'number' ? i : undefined
}

/**
 * Page wrapper. With view transitions the transition animates the change, so the page only fades
 * in after a loading skeleton; without them, the CSS fade plays on every page change.
 */
function PageIn({ children }: { children: ReactNode }) {
  const [cls] = useState(() => (!VIEW_TRANSITIONS ? 'animate-route-fade' : pageWasLoading ? 'animate-content-in' : undefined))
  useEffect(() => {
    pageWasLoading = false
  }, [])
  return <div className={cls}>{children}</div>
}

const page = (C: ComponentType) =>
  function Page() {
    return <C />
  }

/** Nothing but the team picker until a team is picked, so no other team's data is ever loaded or shown. */
function RootLayout() {
  const { pathname } = useLocation()
  const teamPicked = useSettings((s) => s.teamPicked)
  if (!needsTeam({ teamPicked, pathname })) return <AppLayout />
  return (
    <Suspense fallback={null}>
      <TeamGate />
    </Suspense>
  )
}

function AppLayout() {
  const { pathname } = useLocation()
  const liveDot = useLiveDot()
  // A new team starts every page fresh (scroll position, search text, open sections). Settings is
  // left alone: the team is picked there, and its sheet has to close and hand focus back.
  const teamId = useMyTeamId()
  const pageKey = pathname === '/settings' ? 'settings' : teamId
  return (
    <AppShell liveDot={liveDot}>
      <ScoreMoment />
      <RouteErrorBoundary key={pathname}>
        <Suspense fallback={<PageFallback />}>
          <PageIn key={pageKey}>
            <Outlet />
          </PageIn>
        </Suspense>
      </RouteErrorBoundary>
    </AppShell>
  )
}

/** Root errorComponent: anything the route boundary misses still renders inside the shell. */
function RootError({ reset }: { error: unknown; reset: () => void }) {
  return (
    <AppShell>
      <ErrorCard onReset={reset} />
    </AppShell>
  )
}

// ---- search param validation (no deps) ----
const str = (v: unknown) => (typeof v === 'string' && v.length > 0 ? v : undefined)
const oneOf = <T extends string>(v: unknown, allowed: readonly T[]) => (allowed.includes(v as T) ? (v as T) : undefined)

export interface RootSearch extends ReplaySearch {
  /** Dev/QA fixture name; retained across navigation. */
  sim?: string
}
export type { ScheduleSearch }
export interface GameSearch {
  tab?: 'summary' | 'box' | 'plays'
}

const rootRoute = createRootRoute({
  validateSearch: (s: Record<string, unknown>): RootSearch => ({ sim: str(s.sim), ...parseReplaySearch(s) }),
  // Fixture and replay (src/lib/replay.ts) params stick while you navigate.
  search: { middlewares: [retainSearchParams(['sim', 'replay', 'replayStart', 'replaySpeed', 'replayAt'])] },
  component: RootLayout,
  errorComponent: RootError,
  notFoundComponent: page(NotFound),
})

const homeRoute = createRoute({ getParentRoute: () => rootRoute, path: '/', component: page(Home) })

const scheduleRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/schedule',
  // ?week= keeps your place: back from a game lands on the week you left, not the next game.
  validateSearch: parseScheduleSearch,
  component: page(Schedule),
})

const gameCenterRoute = createRoute({ getParentRoute: () => rootRoute, path: '/game-center', component: page(GameCenter) })

const gameRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/game/$gameId',
  validateSearch: (s: Record<string, unknown>): GameSearch => ({
    tab: oneOf(s.tab, ['summary', 'box', 'plays'] as const),
  }),
  component: page(Game),
})

export interface StandingsSearch {
  /** 'division' is the followed team's division (older links say 'afc-north', which maps to it). */
  view?: StandingsView
  /** Bracket season (2002+); absent = this season. */
  year?: number
}

const standingsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/standings',
  validateSearch: (s: Record<string, unknown>): StandingsSearch => {
    const y = Number(s.year)
    return { view: parseStandingsView(s.view), year: Number.isInteger(y) && y >= 2002 && y <= 2100 ? y : undefined }
  },
  component: page(Standings),
})
export interface OddsSearch {
  range?: OddsRange
  split?: SplitKey
}

const oddsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/odds',
  validateSearch: (s: Record<string, unknown>): OddsSearch => ({ range: oneOf(s.range, ODDS_RANGES), split: oneOf(s.split, ODDS_SPLITS) }),
  component: page(Odds),
})
const moreRoute = createRoute({ getParentRoute: () => rootRoute, path: '/more', component: page(More) })
const settingsRoute = createRoute({ getParentRoute: () => rootRoute, path: '/settings', component: page(Settings) })
const learnRoute = createRoute({ getParentRoute: () => rootRoute, path: '/learn', component: page(Learn) })
const thanksRoute = createRoute({ getParentRoute: () => rootRoute, path: '/thanks', component: page(Thanks) })
const privacyRoute = createRoute({ getParentRoute: () => rootRoute, path: '/privacy', component: page(Privacy) })
const tipRoute = createRoute({ getParentRoute: () => rootRoute, path: '/tip', component: page(Tip) })
const rosterRoute = createRoute({ getParentRoute: () => rootRoute, path: '/roster', component: page(Roster) })

const routeTree = rootRoute.addChildren([
  homeRoute,
  scheduleRoute,
  gameCenterRoute,
  gameRoute,
  standingsRoute,
  oddsRoute,
  moreRoute,
  settingsRoute,
  thanksRoute,
  learnRoute,
  privacyRoute,
  tipRoute,
  rosterRoute,
])

export const router = createRouter({
  routeTree,
  defaultPreload: 'intent',
  scrollRestoration: true,
  defaultViewTransition: VIEW_TRANSITIONS
    ? {
        types: ({ fromLocation, toLocation }) => {
          const t = routeTransition(
            fromLocation ? { pathname: fromLocation.pathname, index: historyIndex(fromLocation.state) } : undefined,
            { pathname: toLocation.pathname, index: historyIndex(toLocation.state) },
            TAB_PATHS,
            prefersReducedMotion(),
          )
          return t ? [t] : false
        },
      }
    : false,
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
