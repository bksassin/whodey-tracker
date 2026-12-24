import { Link } from '@tanstack/react-router'
import { CalendarDays, ListOrdered, Settings as SettingsIcon } from 'lucide-react'
import { WatchCard, WatchLine } from '@/components/watch/WatchCard'
import { SkeletonBlock } from '@/components/ui/Skeleton'
import { StatusBanner } from '@/components/ui/StatusBanner'
import { buttonStyles } from '@/components/ui/Button'
import { RightRail } from '@/components/layout/RightRail'
import { PullToRefresh } from '@/components/layout/PullToRefresh'
import {
  GameDayPregameHero,
  InjuryList,
  KeyDatesTimeline,
  LastResultCard,
  HomeLiveHero,
  MiniStandings,
  NewsList,
  NextUpCard,
  OffseasonHero,
  PlayoffPendingHero,
  PostGameHero,
  PrevSeasonResults,
  RecordStrip,
  RegularSeasonHero,
  GameDayHeroFallback,
} from '@/components/home'
import { LineScore, Leaders, ScoringPlays, TeamStats } from '@/components/live'
import { pageTitle, useDocumentTitle } from '@/hooks/useDocumentTitle'
import { useDashboard, type Dashboard } from '@/hooks/useDashboard'
import { useFadeInAfterLoad } from '@/hooks/useFadeInAfterLoad'
import { RATE_LIMIT_TEXT } from '@/hooks/useLiveFor'
import { dayKey, fmtAgo, MS } from '@/lib/time'
import type { Game } from '@/lib/types'

function QuickLinks() {
  const cls = buttonStyles('secondary', 'md', true)
  return (
    <nav aria-label="Quick links" className="grid grid-cols-3 gap-2">
      <Link to="/schedule" className={cls}>
        <CalendarDays aria-hidden="true" className="size-4" /> Schedule
      </Link>
      <Link to="/standings" className={cls}>
        <ListOrdered aria-hidden="true" className="size-4" /> Standings
      </Link>
      <Link to="/settings" className={cls}>
        <SettingsIcon aria-hidden="true" className="size-4" /> Settings
      </Link>
    </nav>
  )
}

/** Standings + news: main column below xl, right rail at xl+. */
function SideContent({ news = true, standings = true }: { news?: boolean; standings?: boolean }) {
  return (
    <>
      <div className="space-y-4 xl:hidden">
        {standings ? <MiniStandings /> : null}
        {news ? <NewsList /> : null}
      </div>
      <RightRail>
        {standings ? <MiniStandings /> : null}
        {news ? <NewsList limit={8} /> : null}
      </RightRail>
    </>
  )
}

function Banners({ d }: { d: Dashboard }) {
  const out = []
  const hasData = !!d.schedule
  if (!hasData) {
    for (const e of d.errors) {
      out.push(
        <StatusBanner key={e.label} variant="error" action={{ label: 'Retry', onClick: e.retry }}>
          Couldn't load the {e.label}. Check your connection and try again.
        </StatusBanner>,
      )
    }
  } else if (d.isStale && d.fetchedAt) {
    out.push(
      <StatusBanner key="stale" variant="stale" action={d.errors[0] ? { label: 'Retry', onClick: d.errors[0].retry } : undefined}>
        Showing saved data from {fmtAgo(d.fetchedAt)}.
      </StatusBanner>,
    )
  }
  // Postponed / canceled games within the last or next 10 days.
  const near = (d.schedule?.games ?? []).filter(
    (g) => (g.status === 'postponed' || g.status === 'canceled') && Math.abs(Date.parse(g.date) - d.now) < 10 * MS.day,
  )
  for (const g of near) {
    out.push(
      <StatusBanner key={g.id} variant="info">
        {g.weekLabel} {g.isHome ? 'vs' : 'at'} {g.opponent.displayName} is <strong>{g.status === 'postponed' ? 'postponed' : 'canceled'}</strong>.
        {g.status === 'postponed' ? ' A new date has not been announced here yet.' : ''}
      </StatusBanner>,
    )
  }
  return out.length ? <div className="mb-4 space-y-2">{out}</div> : null
}

function Regular({ d }: { d: Dashboard }) {
  const s = d.state!
  const game: Game | null = s.game
  return (
    <div className="space-y-4">
      {s.playoffPending ? <PlayoffPendingHero record={d.schedule?.record ?? null} /> : <RegularSeasonHero game={game} reason={s.reason} record={d.schedule?.record ?? null} />}
      {game && !s.playoffPending ? <WatchCard game={game} collapsible /> : null}
      {d.schedule ? <RecordStrip schedule={d.schedule} /> : null}
      {s.lastGame ? <LastResultCard game={s.lastGame} /> : null}
      <SideContent />
      <QuickLinks />
    </div>
  )
}

function Pregame({ d }: { d: Dashboard }) {
  const game = d.state!.game!
  return (
    <div className="space-y-4">
      <GameDayPregameHero game={game} live={d.live} record={d.schedule?.record ?? null} />
      <WatchCard game={game} collapsible />
      <InjuryList />
      <SideContent />
      <QuickLinks />
    </div>
  )
}

function Live({ d }: { d: Dashboard }) {
  const game = d.state!.game!
  const live = d.live
  const liveFade = useFadeInAfterLoad(!live)
  return (
    <div className="space-y-4">
      {d.liveQuery.rateLimited ? (
        <StatusBanner variant="stale">{RATE_LIMIT_TEXT}</StatusBanner>
      ) : d.liveQuery.isError && live ? (
        <StatusBanner variant="error" action={{ label: 'Retry', onClick: d.liveQuery.refetch }}>
          Live update failed. Showing the last good data.
        </StatusBanner>
      ) : null}
      {live ? (
        <div className={liveFade}>
          <HomeLiveHero
            live={live}
            fetchedAt={d.liveQuery.fetchedAt}
            freshness={d.liveQuery.freshness}
            staleAfterSec={d.liveQuery.staleAfterSec}
            neutral={game.neutralSite}
          />
        </div>
      ) : d.liveQuery.isLoading ? (
        <SkeletonBlock shape="hero" label="Loading live game" />
      ) : (
        <GameDayHeroFallback game={game} onRetry={d.liveQuery.refetch} />
      )}
      <WatchLine game={game} />
      {live ? <ScoringPlays live={live} /> : null}
      {live ? <TeamStats live={live} compact /> : null}
      <SideContent news={false} />
    </div>
  )
}

function Postgame({ d }: { d: Dashboard }) {
  const s = d.state!
  const game = s.game!
  const live = d.live
  return (
    <div className="space-y-4">
      <PostGameHero game={game} live={live} record={d.schedule?.record ?? null} />
      {live ? <LineScore live={live} /> : d.liveQuery.isLoading ? <SkeletonBlock shape="table" count={2} label="Loading box score" /> : null}
      {live ? <Leaders live={live} /> : null}
      {live ? <ScoringPlays live={live} title="Scoring summary" /> : null}
      <SideContent news={false} />
      {s.nextGame ? <NextUpCard game={s.nextGame} /> : null}
      <NewsList />
    </div>
  )
}

function Offseason({ d }: { d: Dashboard }) {
  const s = d.state!
  return (
    <div className="space-y-4">
      <OffseasonHero previous={d.previousSchedule} next={s.game} />
      <KeyDatesTimeline today={dayKey(new Date(d.now), d.tz)} />
      <div className="xl:hidden">
        <NewsList />
      </div>
      <RightRail>
        <NewsList limit={8} />
      </RightRail>
      {d.previousSchedule ? <PrevSeasonResults schedule={d.previousSchedule} /> : null}
      <QuickLinks />
    </div>
  )
}

export default function Home() {
  const d = useDashboard()
  useDocumentTitle(pageTitle())
  const s = d.state
  const fade = useFadeInAfterLoad(!s)
  let body
  if (!s) {
    body = d.isLoading ? (
      <div className="space-y-4">
        <SkeletonBlock shape="hero" label="Loading dashboard" />
        <SkeletonBlock shape="row" count={3} label="Loading dashboard" />
      </div>
    ) : null
  } else if (s.mode === 'offseason') body = <Offseason d={d} />
  else if (s.mode === 'gameday' && s.game) {
    body = s.phase === 'live' ? <Live d={d} /> : s.phase === 'postgame' ? <Postgame d={d} /> : <Pregame d={d} />
  } else body = <Regular d={d} />

  return (
    <>
      <PullToRefresh />
      <h1 className="sr-only">Home{s ? ` · ${s.reason}` : ''}</h1>
      <Banners d={d} />
      {s ? <div className={fade}>{body}</div> : body}
    </>
  )
}
