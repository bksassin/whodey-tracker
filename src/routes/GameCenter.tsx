import { Radio } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { PullToRefresh } from '@/components/layout/PullToRefresh'
import { useFadeInAfterLoad } from '@/hooks/useFadeInAfterLoad'
import { Section } from '@/components/layout/Section'
import { SkeletonBlock } from '@/components/ui/Skeleton'
import { StatusBanner } from '@/components/ui/StatusBanner'
import { FreshnessIndicator } from '@/components/ui/FreshnessIndicator'
import { EmptyState } from '@/components/ui/EmptyState'
import { GameDayPregameHero, NextUpCard } from '@/components/home'
import { FullGame } from '@/components/live/FullGame'
import { useLiveRefresh } from '@/components/live/useLiveRefresh'
import { WatchCard } from '@/components/watch/WatchCard'
import { useDashboard } from '@/hooks/useDashboard'
import { pageTitle, scoreTitle, useDocumentTitle, useLiveAppBadge } from '@/hooks/useDocumentTitle'
import { RATE_LIMIT_TEXT, useLiveFor, type LiveFor } from '@/hooks/useLiveFor'
import { useMyTeam } from '@/hooks/useMyTeam'

function ErrorLine({ q }: { q: LiveFor }) {
  if (!q.isError) return null
  if (q.rateLimited) return <StatusBanner variant="stale">{RATE_LIMIT_TEXT}</StatusBanner>
  return (
    <StatusBanner variant="error" action={{ label: 'Retry', onClick: q.refetch }}>
      {q.live ? 'Update failed. Showing the last good data.' : "Couldn't load game data."}
    </StatusBanner>
  )
}

/** Pull down (touch) refetches everything on the page, live feed included. */
export default function GameCenter() {
  return (
    <>
      <PullToRefresh />
      <GameCenterPage />
    </>
  )
}

function GameCenterPage() {
  const d = useDashboard()
  const s = d.state
  const followed = s?.mode === 'gameday' ? s.game : null
  // When no game today, show the last completed game's box score.
  const boxId = !followed ? (s?.lastGame?.id ?? null) : null
  const box = useLiveFor(boxId, s?.lastGame ?? null)
  const refreshFollowed = useLiveRefresh(followed?.id)
  // Live: "CIN 17-13 KC · Q3 4:12 · Who Dey Tracker"; after a final today: "FINAL CIN 30-20 KC · …".
  const l = followed && (s?.phase === 'live' || s?.phase === 'postgame') ? d.live : null
  const { abbr: myAbbr, name: myName } = useMyTeam().team
  const score = l ? scoreTitle(l, myAbbr) : null
  useDocumentTitle(pageTitle(score ?? 'Game Center'))
  useLiveAppBadge(l?.state === 'in')
  const liveFade = useFadeInAfterLoad(!d.live)

  if (!s) {
    return (
      <>
        <PageHeader title="Game Center" eyebrow="Live tracker" />
        {d.isLoading ? <SkeletonBlock shape="hero" label="Loading Game Center" /> : null}
        {d.errors.map((e) => (
          <StatusBanner key={e.label} variant="error" action={{ label: 'Retry', onClick: e.retry }}>
            Couldn't load the {e.label}.
          </StatusBanner>
        ))}
      </>
    )
  }

  // Live or final today.
  if (followed && (s.phase === 'live' || s.phase === 'postgame')) {
    const q = d.liveQuery
    return (
      <>
        <PageHeader title="Game Center" eyebrow={s.phase === 'live' ? 'Live tracker' : 'Final'} />
        <div className="space-y-4">
          <ErrorLine q={q} />
          {d.live ? (
            <div className={liveFade}>
              <FullGame live={d.live} fetchedAt={q.fetchedAt} freshness={q.freshness} staleAfterSec={q.staleAfterSec} />
            </div>
          ) : (
            <SkeletonBlock shape="hero" label="Loading live game" />
          )}
          {s.phase === 'postgame' && s.nextGame ? <NextUpCard game={s.nextGame} /> : null}
        </div>
      </>
    )
  }

  // Pregame today.
  if (followed && s.phase === 'pregame') {
    return (
      <>
        <PageHeader title="Game Center" eyebrow="Game day" description={<FreshnessIndicator fetchedAt={d.liveQuery.fetchedAt} status={d.liveQuery.freshness} staleAfterSec={d.liveQuery.staleAfterSec} onRefresh={refreshFollowed} />} />
        <div className="space-y-4">
          <StatusBanner variant="info">Live tracking starts at kickoff.</StatusBanner>
          <GameDayPregameHero game={followed} live={d.live} record={d.schedule?.record ?? null} inGameCenter />
          <WatchCard game={followed} compact />
        </div>
      </>
    )
  }

  // No game today: last game's box score + next game.
  return (
    <>
      <PageHeader title="Game Center" eyebrow="No game today" />
      <div className="space-y-4">
        {s.nextGame ? <NextUpCard game={s.nextGame} countdown /> : null}
        {s.lastGame ? (
          <Section title={`Last game · ${s.lastGame.weekLabel}`}>
            <div className="space-y-4">
              <ErrorLine q={box} />
              {box.live ? (
                <FullGame live={box.live} fetchedAt={box.fetchedAt} freshness={box.freshness} staleAfterSec={box.staleAfterSec} />
              ) : box.isLoading ? (
                <SkeletonBlock shape="hero" label="Loading box score" />
              ) : null}
            </div>
          </Section>
        ) : (
          <EmptyState icon={Radio} title="No games yet">
            The live tracker lights up when the {myName} play.
          </EmptyState>
        )}
      </div>
    </>
  )
}
