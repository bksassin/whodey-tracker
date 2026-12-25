import { Link } from '@tanstack/react-router'
import { ChevronRight, Coffee } from 'lucide-react'
import type { Game, GameOdds } from '@/lib/types'
import { OddsInline } from '@/components/odds'
import { TeamMark } from '@/components/ui/TeamMark'
import { Chip } from '@/components/ui/Chip'
import { Term } from '@/components/ui/Term'
import { cn } from '@/lib/cn'
import { useSimpleMode } from '@/store/settings'
import { AddToCalendarButton } from './AddToCalendarButton'
import { canDownloadFiles } from '@/lib/native'
import { GameStatus, isDeadGame, kickoffParts } from './gameStatus'
import { NetworkChips } from './NetworkChips'
import { BYE_PLAIN, type ScheduleItem } from './items'

interface ListProps {
  items: ScheduleItem[]
  tz: string
  showEastern: boolean
  now: number
  nextId: string | null
  /** Betting lines by game id (empty when the setting is off). */
  odds?: Map<string, GameOdds>
  className?: string
}

function WeekLabel({ children, next }: { children: string; next?: boolean }) {
  return (
    <h3 className="sticky top-[calc(56px+env(safe-area-inset-top))] z-10 -mx-4 flex items-center gap-2 bg-bg-0/90 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-ink-1 backdrop-blur-sm">
      {children}
      {next ? <span className="text-stripe">· Next up</span> : null}
    </h3>
  )
}

function MobileGameRow({
  game: g,
  tz,
  showEastern,
  now,
  next,
  odds,
}: {
  game: Game
  tz: string
  showEastern: boolean
  now: number
  next: boolean
  odds?: GameOdds
}) {
  const k = kickoffParts(g, tz, showEastern)
  const upcoming = g.state === 'pre' && !isDeadGame(g)
  return (
    <div
      className={cn(
        'flex items-stretch rounded-card border bg-bg-1',
        next ? 'border-stripe/60 shadow-[inset_3px_0_0_var(--color-stripe)]' : 'border-line',
        isDeadGame(g) && 'opacity-80',
      )}
    >
      <Link
        to="/game/$gameId"
        params={{ gameId: g.id }}
        className="press-row flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-card p-3 hover:bg-bg-2/60"
      >
        <TeamMark abbr={g.opponent.abbr} size="md" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold text-ink-0">
            <span className="text-ink-1">{g.isHome || g.neutralSite ? 'vs' : '@'}</span> {g.opponent.displayName}
          </p>
          <p className="mt-0.5 text-[13px] text-ink-1 tabular">
            {k.date}
            {upcoming ? (
              <>
                {' · '}
                <span className={k.tbd ? 'text-tie' : 'text-ink-0'}>{k.time}</span>
                {k.eastern ? <span className="text-ink-2"> ({k.eastern})</span> : null}
              </>
            ) : null}
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
            <GameStatus game={g} now={now} />
            <NetworkChips broadcasts={g.broadcasts} />
          </div>
          <OddsInline odds={odds} points={g.homeScore != null && g.awayScore != null ? g.homeScore + g.awayScore : null} className="mt-1.5" />
          {g.venue ? <p className="mt-1 truncate text-xs text-ink-2">{g.venue.name}</p> : null}
        </div>
        <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-ink-2" />
      </Link>
      {canDownloadFiles() ? (
        <div className="flex items-center border-l border-line px-1">
          <AddToCalendarButton game={g} />
        </div>
      ) : null}
    </div>
  )
}

export function ByeRow({ week }: { week: number }) {
  const simple = useSimpleMode()
  return (
    <div className="flex items-center gap-3 rounded-card border border-dashed border-line px-3 py-3 text-ink-1">
      <span className="inline-flex size-10 items-center justify-center rounded-[10px] bg-bg-2">
        <Coffee aria-hidden="true" className="size-5" />
      </span>
      <div>
        <Chip variant="info">
          <Term id="bye-week">BYE</Term>
        </Chip>
        <p className="mt-1 text-[13px]">{simple ? BYE_PLAIN : `No game in Week ${week}.`}</p>
      </div>
    </div>
  )
}

/** Mobile / tablet list, grouped by week with sticky week labels. */
export function ScheduleList({ items, tz, showEastern, now, nextId, odds, className }: ListProps) {
  return (
    <ol className={cn('space-y-3', className)}>
      {items.map((it) =>
        it.kind === 'bye' ? (
          <li key={`bye-${it.week}`} data-week={it.week} className="scroll-mt-28">
            <WeekLabel>{`Week ${it.week}`}</WeekLabel>
            <ByeRow week={it.week} />
          </li>
        ) : (
          <li key={it.game.id} data-game-row={it.game.id} data-week={it.game.week} className="scroll-mt-28">
            <WeekLabel next={it.game.id === nextId}>{it.game.weekLabel}</WeekLabel>
            <MobileGameRow game={it.game} tz={tz} showEastern={showEastern} now={now} next={it.game.id === nextId} odds={odds?.get(it.game.id)} />
          </li>
        ),
      )}
    </ol>
  )
}
