import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { CalendarDays, CalendarX2 } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { PullToRefresh } from '@/components/layout/PullToRefresh'
import { useFadeInAfterLoad } from '@/hooks/useFadeInAfterLoad'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { SkeletonBlock, Skeleton } from '@/components/ui/Skeleton'
import { EmptyState } from '@/components/ui/EmptyState'
import { Button } from '@/components/ui/Button'
import { QueryStatus } from '@/components/schedule/QueryStatus'
import { ScheduleList } from '@/components/schedule/ScheduleList'
import { ScheduleTable } from '@/components/schedule/ScheduleTable'
import { scheduleItems } from '@/components/schedule/items'
import { pageTitle, useDocumentTitle } from '@/hooks/useDocumentTitle'
import { useOdds, useSchedule, useSeason } from '@/hooks/queries'
import { OddsRecordStrip, useOddsIndex } from '@/components/odds'
import { lastCompletedGame, nextGame } from '@/lib/season'
import { weekAt } from '@/lib/scheduleSearch'
import { useMyTeam } from '@/hooks/useMyTeam'
import { downloadGamesIcs } from '@/components/schedule/AddToCalendarButton'
import { canDownloadFiles } from '@/lib/native'
import { useResolvedTimeZone, useSettings } from '@/store/settings'
import { Term } from '@/components/ui/Term'
import type { Schedule as ScheduleData, SeasonType } from '@/lib/types'

const PHASES: { value: SeasonType; label: string }[] = [
  { value: 'pre', label: 'Pre' },
  { value: 'reg', label: 'Reg' },
  { value: 'post', label: 'Post' },
]
const PHASE_NAME: Record<SeasonType, string> = {
  pre: 'Preseason',
  reg: 'Regular season',
  post: 'Postseason',
}

function defaultPhase(s: ScheduleData | undefined, now: number): SeasonType {
  if (!s) return 'reg'
  return nextGame(s, now)?.seasonType ?? lastCompletedGame(s, now)?.seasonType ?? 'reg'
}

function useNow(ms = 60_000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), ms)
    return () => window.clearInterval(id)
  }, [ms])
  return now
}

export default function Schedule() {
  const search = useSearch({ from: '/schedule' })
  const navigate = useNavigate({ from: '/schedule' })
  const tz = useResolvedTimeZone()
  const showEastern = useSettings((s) => s.showEastern)
  const now = useNow()
  useDocumentTitle(pageTitle('Schedule'))

  const seasonQ = useSeason()
  const currentYear = seasonQ.data?.year ?? new Date().getFullYear()
  const season = search.season ?? currentYear
  const seasons = useMemo(() => {
    const ys = [currentYear, currentYear - 1, currentYear - 2]
    if (!ys.includes(season)) ys.push(season)
    return ys.map((y) => ({ value: y, label: String(y) }))
  }, [currentYear, season])

  const q = useSchedule(season)
  // keepPreviousData: ignore a previous season's data while the new one loads.
  const data = q.isPlaceholderData ? undefined : q.data
  const phase: SeasonType = search.phase ?? defaultPhase(data, now)
  const items = useMemo(() => (data ? scheduleItems(data, phase) : []), [data, phase])
  const oddsQ = useOdds(season)
  const odds = useOddsIndex(oddsQ.data?.season === season ? oddsQ.data : undefined)
  const upcoming = data ? nextGame(data, now) : null
  const nextId = upcoming?.id ?? null

  // Position the list once per visit: restore ?week= (back from a game, reload, shared link), otherwise jump to the
  // next game in the default view. The jump is instant: a smooth 3000 px trip on load reads as slow (UX audit S3).
  const positioned = useRef(false)
  const weekRef = useRef(search.week)
  weekRef.current = search.week
  useEffect(() => {
    if (positioned.current || !data) return
    const restoring = search.week != null
    const next = !restoring && !search.phase && nextId ? items.find((i) => i.kind === 'game' && i.game.id === nextId) : undefined
    if (!restoring && !next) {
      positioned.current = true
      return
    }
    // Mark done inside the callback: StrictMode runs effect -> cleanup -> effect in dev.
    // A timeout, not rAF: rAF never fires in a background tab, which would leave the list unpositioned.
    const t = window.setTimeout(() => {
      positioned.current = true
      const sel = restoring ? `[data-week="${search.week}"]` : `[data-game-row="${nextId}"]`
      const el = [...document.querySelectorAll<HTMLElement>(sel)].find((e) => e.offsetParent !== null)
      if (!el) return
      if (restoring) {
        // Scroll restoration usually has the row on screen already; only move when it doesn't.
        const r = el.getBoundingClientRect()
        if (r.top >= 0 && r.bottom <= window.innerHeight) return
      }
      el.scrollIntoView({ block: 'center', behavior: 'auto' })
      if (next?.kind === 'game') navigate({ search: (prev) => ({ ...prev, week: next.game.week }), replace: true, resetScroll: false })
    }, 0)
    return () => window.clearTimeout(t)
  }, [data, items, nextId, search.phase, search.week, navigate])

  // Keep ?week= in step with the row in the middle of the screen (replace, so Back doesn't walk through weeks).
  useEffect(() => {
    if (!data) return
    let t = 0
    const update = () => {
      if (!positioned.current || window.location.pathname !== '/schedule') return
      const rows = [...document.querySelectorAll<HTMLElement>('[data-week]')]
        .filter((e) => e.offsetParent !== null)
        .map((e) => {
          const r = e.getBoundingClientRect()
          return { week: Number(e.dataset.week), top: r.top, bottom: r.bottom }
        })
      const w = weekAt(rows, window.innerHeight / 2)
      if (w == null || w === weekRef.current) return
      navigate({ search: (prev) => ({ ...prev, week: w }), replace: true, resetScroll: false })
    }
    const onScroll = () => {
      window.clearTimeout(t)
      t = window.setTimeout(update, 200)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.clearTimeout(t)
    }
  }, [data, navigate])

  const setSeason = (y: number) =>
    navigate({
      search: (prev) => ({
        ...prev,
        season: y === currentYear ? undefined : y,
        phase: undefined,
        week: undefined,
      }),
      replace: true,
    })
  const setPhase = (p: SeasonType) =>
    navigate({ search: (prev) => ({ ...prev, phase: p, week: undefined }), replace: true })

  const { team } = useMyTeam()
  const fade = useFadeInAfterLoad(!data)
  const allGames = data?.games ?? []
  const caption = `${team.name} ${season} ${PHASE_NAME[phase].toLowerCase()} schedule`

  return (
    <>
      <PullToRefresh />
      <PageHeader
        eyebrow={`${season} season`}
        title="Schedule"
        description={
          data?.record && season === data.season ? (
            <span className="tabular">
              {data.record.summary}
              {data.record.standingSummary ? ` · ${data.record.standingSummary}` : ''}
              {data.byeWeek ? (
                <>
                  {' · '}
                  <Term id="bye-week">Bye</Term>: Week {data.byeWeek}
                </>
              ) : null}
            </span>
          ) : null
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <SegmentedControl label="Season" options={seasons} value={season} onChange={setSeason} className="w-full sm:w-auto" />
        <SegmentedControl
          label="Season phase"
          options={PHASES}
          value={phase}
          onChange={setPhase}
          className="w-full sm:w-auto sm:min-w-[12rem]"
        />
      </div>

      {data && oddsQ.data?.season === season ? <OddsRecordStrip data={oddsQ.data} className="mb-4" /> : null}

      <QueryStatus query={q} noun="schedule" />

      {!data && (q.isPending || q.isPlaceholderData || q.isFetching) ? (
        <div className="space-y-3">
          <Skeleton className="h-3 w-20" />
          <SkeletonBlock shape="row" count={6} label="Loading schedule" />
        </div>
      ) : !data ? null : allGames.length === 0 ? (
        <EmptyState icon={CalendarDays} title="Season not announced yet">
          The {season} schedule has not been released. Check back once the league publishes it.
        </EmptyState>
      ) : items.length === 0 ? (
        <EmptyState
          icon={CalendarX2}
          title={phase === 'post' ? 'No postseason games scheduled' : `No ${PHASE_NAME[phase].toLowerCase()} games listed`}
        >
          {phase === 'post'
            ? allGames.some((g) => g.seasonType === 'reg' && g.state !== 'post')
              ? 'The regular season is still in progress. Playoff games appear here once matchups are set.'
              : `No ${team.name} postseason games are listed for the ${season} season.`
            : `No ${PHASE_NAME[phase].toLowerCase()} games are listed for ${season}.`}
        </EmptyState>
      ) : (
        <div className={fade}>
          <ScheduleList items={items} tz={tz} showEastern={showEastern} now={now} nextId={nextId} odds={odds} className="lg:hidden" />
          <ScheduleTable
            items={items}
            caption={caption}
            tz={tz}
            showEastern={showEastern}
            now={now}
            nextId={nextId}
            odds={odds}
            className="hidden lg:block"
          />
        </div>
      )}

      {data && allGames.length > 0 && canDownloadFiles() ? (
        <div className="mt-6 rounded-card border border-line bg-bg-1 p-4">
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="secondary" onClick={() => downloadGamesIcs(allGames, season)}>
              <CalendarDays aria-hidden="true" className="size-4" />
              Download season calendar (.ics)
            </Button>
            <p className="basis-full text-xs text-ink-2 sm:basis-0 sm:flex-1">
              One file with all {allGames.length} {season} games. Times can change (flex scheduling); re-download for updates. A
              subscribe-able calendar link (webcal) is coming later.
            </p>
          </div>
        </div>
      ) : null}
      <p className="mt-3 text-xs text-ink-2">
        Times shown in {tz.replace(/_/g, ' ')}
        {showEastern && tz !== 'America/New_York' ? ', with Eastern in parentheses' : ''}. Unconfirmed kickoffs are dated by their Eastern
        calendar day.
      </p>
    </>
  )
}
