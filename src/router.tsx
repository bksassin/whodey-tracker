import { lazy, Suspense, type ComponentType } from 'react'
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
import { parseReplaySearch, type ReplaySearch } from '@/lib/replay'

const Home = lazy(() => import('./routes/Home'))
const Schedule = lazy(() => import('./routes/Schedule'))
const GameCenter = lazy(() => import('./routes/GameCenter'))
const Game = lazy(() => import('./routes/Game'))
const Standings = lazy(() => import('./routes/Standings'))
const More = lazy(() => import('./routes/More'))
const Settings = lazy(() => import('./routes/Settings'))
const NotFound = lazy(() => import('./routes/NotFound'))

function PageFallback() {
  return (
    <div className="space-y-4">
      <SkeletonBlock shape="hero" label="Loading page" />
      <SkeletonBlock shape="row" count={2} label="Loading page" />
    </div>
  )
}

const page = (C: ComponentType) =>
  function Page() {
    return <C />
  }

function RootLayout() {
  const { pathname } = useLocation()
  const liveDot = useLiveDot()
  return (
    <AppShell liveDot={liveDot}>
      <RouteErrorBoundary key={pathname}>
        <Suspense fallback={<PageFallback />}>
          <div className="animate-route-fade">
            <Outlet />
          </div>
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
export interface ScheduleSearch {
  season?: number
  phase?: 'pre' | 'reg' | 'post'
}
export interface GameSearch {
  tab?: 'summary' | 'box' | 'plays' | 'watch'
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
  validateSearch: (s: Record<string, unknown>): ScheduleSearch => {
    const n = typeof s.season === 'number' ? s.season : typeof s.season === 'string' ? Number.parseInt(s.season, 10) : NaN
    return {
      season: Number.isInteger(n) && n >= 1990 && n <= 2100 ? n : undefined,
      phase: oneOf(s.phase, ['pre', 'reg', 'post'] as const),
    }
  },
  component: page(Schedule),
})

const gameCenterRoute = createRoute({ getParentRoute: () => rootRoute, path: '/game-center', component: page(GameCenter) })

const gameRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/game/$gameId',
  validateSearch: (s: Record<string, unknown>): GameSearch => ({
    tab: oneOf(s.tab, ['summary', 'box', 'plays', 'watch'] as const),
  }),
  component: page(Game),
})

const standingsRoute = createRoute({ getParentRoute: () => rootRoute, path: '/standings', component: page(Standings) })
const moreRoute = createRoute({ getParentRoute: () => rootRoute, path: '/more', component: page(More) })
const settingsRoute = createRoute({ getParentRoute: () => rootRoute, path: '/settings', component: page(Settings) })

const routeTree = rootRoute.addChildren([
  homeRoute,
  scheduleRoute,
  gameCenterRoute,
  gameRoute,
  standingsRoute,
  moreRoute,
  settingsRoute,
])

export const router = createRouter({
  routeTree,
  defaultPreload: 'intent',
  scrollRestoration: true,
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
