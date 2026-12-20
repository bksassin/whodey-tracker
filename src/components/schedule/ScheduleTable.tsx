import { Link } from '@tanstack/react-router'
import { TeamMark } from '@/components/ui/TeamMark'
import { Chip } from '@/components/ui/Chip'
import { cn } from '@/lib/cn'
import { AddToCalendarButton } from './AddToCalendarButton'
import { GameStatus, isDeadGame, kickoffParts } from './gameStatus'
import { NetworkChips } from './NetworkChips'
import { BYE_PLAIN, type ScheduleItem } from './items'
import type { GameOdds } from '@/lib/types'
import { OddsInline } from '@/components/odds'
import { useSimpleMode } from '@/store/settings'

interface TableProps {
  items: ScheduleItem[]
  caption: string
  tz: string
  showEastern: boolean
  now: number
  nextId: string | null
  odds?: Map<string, GameOdds>
  className?: string
}

const th = 'px-2.5 py-2 text-left text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-2'

/** Dense desktop table (lg+). */
export function ScheduleTable({ items, caption, tz, showEastern, now, nextId, odds, className }: TableProps) {
  const simple = useSimpleMode()
  return (
    <div className={cn('overflow-x-auto rounded-card border border-line bg-bg-1', className)}>
      <table className="w-full border-collapse text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead className="border-b border-line bg-bg-2/40">
          <tr>
            <th scope="col" className={th}>
              Week
            </th>
            <th scope="col" className={th}>
              Date
            </th>
            <th scope="col" className={th}>
              Opponent
            </th>
            <th scope="col" className={th}>
              Result / Kickoff
            </th>
            <th scope="col" className={th}>
              TV
            </th>
            <th scope="col" className={cn(th, 'w-12')}>
              <span className="sr-only">Calendar</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {items.map((it) => {
            if (it.kind === 'bye') {
              return (
                <tr key={`bye-${it.week}`} data-week={it.week} className="border-b border-line last:border-0">
                  <th scope="row" className="px-3 py-3 text-left font-semibold whitespace-nowrap text-ink-1">
                    Week {it.week}
                  </th>
                  <td colSpan={5} className="px-3 py-3 text-ink-1">
                    <Chip variant="info">BYE</Chip> <span className="ml-2 text-[13px]">{simple ? BYE_PLAIN : 'No game this week'}</span>
                  </td>
                </tr>
              )
            }
            const g = it.game
            const k = kickoffParts(g, tz, showEastern)
            const next = g.id === nextId
            const upcoming = g.state === 'pre' && !isDeadGame(g)
            return (
              <tr
                key={g.id}
                data-game-row={g.id}
                data-week={g.week}
                className={cn(
                  'scroll-mt-28 border-b border-line last:border-0 hover:bg-bg-2/50',
                  next && 'bg-stripe/[0.08] shadow-[inset_3px_0_0_var(--color-stripe)]',
                )}
              >
                <th scope="row" className="px-2.5 py-2 text-left font-semibold whitespace-nowrap text-ink-0">
                  {g.weekLabel.replace(/^Preseason /, 'Pre ')}
                  {next ? <span className="block text-[11px] font-semibold uppercase tracking-wider text-stripe">Next up</span> : null}
                </th>
                <td className="px-2.5 py-2 whitespace-nowrap text-ink-1 tabular">{k.date}</td>
                <td className="px-2.5 py-2">
                  <Link
                    to="/game/$gameId"
                    params={{ gameId: g.id }}
                    className="press-row -mx-2 inline-flex min-h-11 items-center gap-2.5 rounded-lg px-2 font-semibold text-ink-0 hover:bg-bg-2"
                  >
                    <TeamMark abbr={g.opponent.abbr} size="sm" />
                    <span className="flex min-w-0 flex-col">
                      <span>
                        <span className="text-ink-1">{g.isHome || g.neutralSite ? 'vs' : '@'}</span> {g.opponent.displayName}
                      </span>
                      {g.venue ? <span className="truncate text-xs font-normal text-ink-2">{g.venue.name}</span> : null}
                    </span>
                  </Link>
                </td>
                <td className="px-2.5 py-2 whitespace-nowrap">
                  <div className="flex flex-col items-start gap-0.5">
                    {upcoming && !k.tbd ? (
                      <span className="tabular text-ink-0">
                        {k.time}
                        {k.eastern ? <span className="ml-1 text-xs text-ink-2">({k.eastern})</span> : null}
                      </span>
                    ) : null}
                    <GameStatus game={g} now={now} />
                    <OddsInline odds={odds?.get(g.id)} points={g.homeScore != null && g.awayScore != null ? g.homeScore + g.awayScore : null} />
                  </div>
                </td>
                <td className="px-2.5 py-2">
                  <NetworkChips broadcasts={g.broadcasts} />
                </td>
                <td className="px-1 py-1 text-right">
                  <AddToCalendarButton game={g} />
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
