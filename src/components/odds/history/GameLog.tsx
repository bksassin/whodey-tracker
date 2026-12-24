import { Fragment, useState, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { AtsBadge, TotalBadge } from '@/components/odds'
import { Chip } from '@/components/ui/Chip'
import { TeamMark } from '@/components/ui/TeamMark'
import { cn } from '@/lib/cn'
import { moneylineText, signedLine } from '@/lib/odds'
import { EASTERN, fmtDate } from '@/lib/time'
import type { AtsResult, OddsHistoryGame } from '@/lib/types'
import { isIndoors, surfaceLabel } from './splits'
import { tempValue, windText, type Units } from '@/lib/region'
import { useUnits } from '@/store/settings'
import { useMyTeam } from '@/hooks/useMyTeam'
import { ScorePair } from '@/components/ui/ScorePair'

const PAGE = 25
const POST_WEEK = ['Wild Card', 'Divisional', 'Conference', 'Super Bowl']
const ATS: Record<'cover' | 'miss' | 'push', AtsResult> = { cover: 'cover', miss: 'loss', push: 'push' }

export function weekLabel(g: Pick<OddsHistoryGame, 'seasonType' | 'week'>): string {
  return g.seasonType === 'post' ? (POST_WEEK[g.week - 1] ?? 'Playoffs') : `Wk ${g.week}`
}

export function weatherText(g: OddsHistoryGame, units: Units = 'imperial'): string {
  if (isIndoors(g)) return 'Indoors'
  const parts = [g.tempF != null ? `${tempValue(g.tempF, units)}°` : null, g.windMph != null ? windText(g.windMph, units) : null].filter(Boolean)
  return parts.length ? parts.join(' · ') : '–'
}

const where = (g: OddsHistoryGame) => (g.neutral ? 'vs' : g.home ? 'vs' : 'at')
const dateText = (g: OddsHistoryGame) => (g.kickoff ? fmtDate(g.kickoff, EASTERN, { month: 'short', day: 'numeric' }) : null)

function Result({ g }: { g: OddsHistoryGame }) {
  if (!g.result) return <Chip variant="tbd">Upcoming</Chip>
  return (
    <span className="inline-flex items-center gap-1.5 tabular">
      <Chip variant={g.result === 'W' ? 'win' : g.result === 'L' ? 'loss' : 'tie'} className="h-5 px-1.5 text-[10px]" />
      <ScorePair us={g.bengalsScore ?? null} them={g.oppScore ?? null} className="font-semibold" />
      {g.overtime ? <span className="text-[10px] font-semibold text-ink-2">OT</span> : null}
    </span>
  )
}

function LineCell({ g }: { g: OddsHistoryGame }) {
  const { abbr } = useMyTeam().team
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5 tabular">
      <span className="text-ink-0">{g.spread != null ? `${abbr} ${signedLine(g.spread)}` : '–'}</span>
      {g.ats ? <AtsBadge ats={ATS[g.ats]} /> : null}
    </span>
  )
}

function TotalCell({ g }: { g: OddsHistoryGame }) {
  const pts = g.bengalsScore != null && g.oppScore != null ? g.bengalsScore + g.oppScore : null
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5 tabular">
      <span className="text-ink-0">{g.total != null ? `O/U ${g.total}` : '–'}</span>
      {g.ou ? <TotalBadge total={g.ou} points={pts} line={g.total} /> : null}
    </span>
  )
}

function Details({ g }: { g: OddsHistoryGame }) {
  const units = useUnits()
  const { team } = useMyTeam()
  const items: Array<[string, ReactNode]> = [
    [`${team.name} QB`, g.qb],
    ['Opponent QB', g.oppQb],
    [`${team.name} coach`, g.coach],
    ['Opponent coach', g.oppCoach],
    ['Referee', g.referee],
    ['Stadium', g.stadium],
    ['Surface', surfaceLabel(g.surface)],
    ['Moneyline', moneylineText(g.moneyline) ? `${team.abbr} ${moneylineText(g.moneyline)}` : null],
    ['Weather', weatherText(g, units) === '–' ? null : weatherText(g, units)],
  ]
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-1.5 text-xs sm:grid-cols-2 lg:grid-cols-3">
      {items
        .filter(([, v]) => v != null && v !== '')
        .map(([k, v]) => (
          <div key={k} className="flex gap-2">
            <dt className="w-28 shrink-0 text-ink-2">{k}</dt>
            <dd className="min-w-0 text-ink-0">{v}</dd>
          </div>
        ))}
    </dl>
  )
}

function MoreButton({ open, onClick, id, label, compact }: { open: boolean; onClick: () => void; id: string; label: string; compact?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={open}
      aria-controls={id}
      aria-label={`${open ? 'Hide' : 'Show'} details: ${label}`}
      className="press inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-card px-2 text-xs font-semibold text-stripe hover:bg-bg-2"
    >
      <span className={cn(compact && 'sr-only 2xl:not-sr-only')}>{open ? 'Less' : 'More'}</span>
      <ChevronDown aria-hidden="true" className={cn('size-4 transition-transform', open && 'rotate-180')} />
    </button>
  )
}

const th = 'py-2 px-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-2 whitespace-nowrap text-left'
const td = 'py-2 px-1.5 align-middle whitespace-nowrap'

/** Games in range, newest first: 25 at a time. Phone: two-line rows; md+: a table. */
export function GameLog({ games }: { games: OddsHistoryGame[] }) {
  const { team } = useMyTeam()
  const units = useUnits()
  const [shown, setShown] = useState(PAGE)
  const [open, setOpen] = useState<Set<string>>(() => new Set())
  const list = games.slice().reverse().slice(0, shown)
  const toggle = (id: string) =>
    setOpen((s) => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })

  return (
    <div>
      {/* Phone */}
      <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-bg-1 md:hidden">
        {list.map((g) => {
          const isOpen = open.has(g.id)
          const did = `log-m-${g.id}`
          return (
            <li key={g.id} className="px-3 py-2.5">
              <div className="flex items-center gap-2.5">
                <TeamMark abbr={g.opponentAbbr} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 text-sm">
                    <span className="truncate font-semibold text-ink-0">
                      {where(g)} {g.opponentName ?? g.opponentAbbr}
                    </span>
                    <span className="ml-auto shrink-0">
                      <Result g={g} />
                    </span>
                  </p>
                  <p className="mt-0.5 truncate text-xs text-ink-2 tabular">
                    {g.season} · {weekLabel(g)}
                    {dateText(g) ? ` · ${dateText(g)}` : ''}
                    {weatherText(g, units) !== '–' ? ` · ${weatherText(g, units)}` : ''}
                  </p>
                </div>
              </div>
              <div className="-mb-1.5 flex items-center gap-2 pl-[42px] text-xs">
                <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1">
                  <LineCell g={g} />
                  <TotalCell g={g} />
                </div>
                <MoreButton open={isOpen} onClick={() => toggle(g.id)} id={did} label={`${g.season} ${weekLabel(g)} ${where(g)} ${g.opponentName ?? g.opponentAbbr}`} />
              </div>
              {isOpen ? (
                <div id={did} className="mt-1 rounded-card bg-bg-2/60 p-3">
                  <Details g={g} />
                </div>
              ) : null}
            </li>
          )
        })}
      </ul>

      {/* Desktop */}
      <div className="relative hidden overflow-x-auto rounded-card border border-line bg-bg-1 md:block">
        <table className="w-full border-collapse text-sm">
          <caption className="sr-only">{team.name} games with closing lines, newest first</caption>
          <thead className="border-b border-line bg-bg-2/40">
            <tr>
              <th scope="col" className={cn(th, 'pl-3')}>
                Game
              </th>
              <th scope="col" className={th}>
                Opponent
              </th>
              <th scope="col" className={th}>
                Result
              </th>
              <th scope="col" className={th}>
                Line and total
              </th>
              <th scope="col" className={th}>
                Weather
              </th>
              <th scope="col" className={cn(th, 'hidden xl:table-cell')}>
                QB
              </th>
              <th scope="col" className={cn(th, 'pr-3 text-right')}>
                <span className="sr-only">Details</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {list.map((g) => {
              const isOpen = open.has(g.id)
              const did = `log-d-${g.id}`
              return (
                <Fragment key={g.id}>
                  <tr className={cn('border-b border-line last:border-0', isOpen && 'border-b-0')}>
                    <td className={cn(td, 'pl-3 tabular')}>
                      <span className="text-ink-0">{g.season}</span> <span className="text-ink-2">{weekLabel(g)}</span>
                      {dateText(g) ? <span className="block text-xs text-ink-2">{dateText(g)}</span> : null}
                    </td>
                    <td className={td}>
                      <span className="inline-flex items-center gap-2">
                        <TeamMark abbr={g.opponentAbbr} size="sm" className="hidden xl:inline-flex" />
                        <span className="text-ink-0">
                          <span className="text-ink-2">{where(g)}</span> {g.opponentName ?? g.opponentAbbr}
                        </span>
                      </span>
                    </td>
                    <td className={td}>
                      <Result g={g} />
                    </td>
                    <td className={td}>
                      <span className="flex flex-col items-start gap-1">
                        <LineCell g={g} />
                        <TotalCell g={g} />
                      </span>
                    </td>
                    <td className={cn(td, 'whitespace-normal text-ink-1 tabular')}>{weatherText(g, units)}</td>
                    <td className={cn(td, 'hidden text-ink-1 xl:table-cell')}>{g.qb ?? '–'}</td>
                    <td className={cn(td, 'pr-3 text-right')}>
                      <MoreButton open={isOpen} onClick={() => toggle(g.id)} id={did} label={`${g.season} ${weekLabel(g)} ${where(g)} ${g.opponentName ?? g.opponentAbbr}`} compact />
                    </td>
                  </tr>
                  {isOpen ? (
                    <tr id={did} className="border-b border-line bg-bg-2/40 last:border-0">
                      <td colSpan={7} className="px-3 py-3">
                        <Details g={g} />
                      </td>
                    </tr>
                  ) : null}
                </Fragment>
              )
            })}
          </tbody>
        </table>
      </div>

      {games.length > shown ? (
        <div className="mt-3 flex items-center justify-between gap-3 text-sm">
          <p className="text-ink-2 tabular">
            Showing {list.length} of {games.length}
          </p>
          <button
            type="button"
            onClick={() => setShown((n) => n + PAGE)}
            className="press min-h-11 rounded-card border border-line bg-bg-1 px-4 font-semibold text-ink-0 hover:border-stripe"
          >
            Show {Math.min(PAGE, games.length - shown)} more
          </button>
        </div>
      ) : null}
    </div>
  )
}
