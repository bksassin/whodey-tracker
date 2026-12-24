import { useId } from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronRight, Trophy } from 'lucide-react'
import { Chip } from '@/components/ui/Chip'
import { EmptyState } from '@/components/ui/EmptyState'
import { SkeletonBlock } from '@/components/ui/Skeleton'
import { TeamMark } from '@/components/ui/TeamMark'
import { useBracket } from '@/hooks/queries'
import { actualBracket, bracketSeasons, bracketStarted, hasTeam, projectedBracket, ROUND_LABELS, type BracketView, type ConferenceBracket, type ViewGame } from '@/lib/bracket'
import { cn } from '@/lib/cn'
import { fmtDate, fmtTime } from '@/lib/time'
import type { BracketRound, BracketTeam, Standings } from '@/lib/types'
import { useResolvedTimeZone, useSimpleMode } from '@/store/settings'
import { useMyTeamId } from '@/hooks/useMyTeam'

function TeamLine({ t, game }: { t: BracketTeam; game: ViewGame }) {
  const done = game.state === 'post'
  const lost = done && !t.winner
  const mine = t.id === useMyTeamId()
  return (
    <div className="flex min-h-9 items-center gap-2">
      <span className="w-4 shrink-0 text-right text-xs font-semibold text-ink-2 tabular">{t.seed ?? ''}</span>
      <TeamMark abbr={t.abbr} size="sm" className={cn(lost && 'opacity-60')} />
      <span className={cn('min-w-0 flex-1 truncate text-sm', lost ? 'text-ink-2' : 'font-semibold text-ink-0', mine && !lost && 'text-stripe')}>
        {/* Four narrow columns on wide screens: the team code fits, the full name doesn't. */}
        <span className="lg:sr-only">{t.name}</span>
        <span aria-hidden="true" className="max-lg:hidden">{t.abbr}</span>
        {t.winner ? <span className="sr-only"> (won)</span> : null}
      </span>
      {t.score !== null && game.state !== 'pre' ? (
        <span className={cn('font-display text-xl leading-none font-bold tabular', lost ? 'text-ink-2' : 'text-ink-0')}>{t.score}</span>
      ) : null}
    </div>
  )
}

/** Better seed on top, like a printed bracket (home team first when seeds are unknown). */
function lines(g: ViewGame): (BracketTeam | null)[] {
  const { home, away } = g
  if (home?.seed != null && away?.seed != null && away.seed < home.seed) return [away, home]
  return [home, away]
}

function statusText(g: ViewGame, tz: string, projected: boolean): string {
  if (g.state !== 'pre') return g.statusDetail
  if (projected || !g.date) return ''
  return `${fmtDate(g.date, tz, { weekday: 'short', month: 'short', day: 'numeric' })} · ${fmtTime(g.date, tz)}`
}

function GameCard({ g, tz, projected, linkable }: { g: ViewGame; tz: string; projected: boolean; linkable: boolean }) {
  const mine = hasTeam(g, useMyTeamId())
  const status = statusText(g, tz, projected)
  const body = (
    <>
      {g.home || g.away ? (
        <div className="space-y-0.5">
          {lines(g).map((t, i) =>
            t ? <TeamLine key={t.id} t={t} game={g} /> : <p key={i} className="min-h-9 py-2 text-sm text-ink-2">To be decided</p>,
          )}
        </div>
      ) : (
        <p className="py-1 text-sm text-ink-1">{g.note}</p>
      )}
      {status || g.state === 'in' ? (
        <p className="mt-1.5 flex items-center gap-2 text-xs text-ink-2">
          {g.state === 'in' ? <Chip variant="live" /> : null}
          <span className="tabular">{status}</span>
          {linkable ? <ChevronRight aria-hidden="true" className="ml-auto size-4 text-stripe" /> : null}
        </p>
      ) : null}
    </>
  )
  const cls = cn('block rounded-card border bg-bg-1 p-2.5 shadow-card', mine ? 'border-stripe/60' : 'border-line')
  return linkable && g.id ? (
    <Link to="/game/$gameId" params={{ gameId: g.id }} className={cn(cls, 'press hover:border-stripe')} aria-label={`${g.away?.name ?? 'TBD'} at ${g.home?.name ?? 'TBD'}, ${status}. Open game.`}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  )
}

function ConferenceBlock({ c, round, tz, projected, linkable }: { c: ConferenceBracket; round: Exclude<BracketRound, 'superbowl'>; tz: string; projected: boolean; linkable: (g: ViewGame) => boolean }) {
  const teamId = useMyTeamId()
  const games = round === 'wildcard' ? c.wildcard : round === 'divisional' ? c.divisional : c.championship
  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-2">{c.conference}</p>
      {round === 'wildcard' && c.byes.length ? (
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-card border border-dashed border-line px-2.5 py-2 text-sm text-ink-1">
          <span className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-2">Bye</span>
          {c.byes.map((s) => (
            <span key={s.id} className={cn('inline-flex items-center gap-1.5', s.id === teamId && 'font-semibold text-stripe')}>
              <span className="text-xs text-ink-2 tabular">{s.seed}</span>
              <TeamMark abbr={s.abbr} size="sm" />
              {s.name}
            </span>
          ))}
        </p>
      ) : null}
      {games.map((g) => (
        <GameCard key={g.key} g={g} tz={tz} projected={projected} linkable={linkable(g)} />
      ))}
    </div>
  )
}

function Bracket({ v, tz, linkable }: { v: BracketView; tz: string; linkable: (g: ViewGame) => boolean }) {
  const teamId = useMyTeamId()
  const projected = v.mode === 'projected'
  const rounds: Exclude<BracketRound, 'superbowl'>[] = ['wildcard', 'divisional', 'conference']
  return (
    <div className="space-y-6 lg:grid lg:grid-cols-4 lg:gap-4 lg:space-y-0">
      {rounds.map((r) => (
        <section key={r} aria-label={ROUND_LABELS[r]} className="space-y-3">
          <h3 className="font-display text-lg font-bold uppercase tracking-wide text-ink-0">{ROUND_LABELS[r]}</h3>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
            <ConferenceBlock c={v.afc} round={r} tz={tz} projected={projected} linkable={linkable} />
            <ConferenceBlock c={v.nfc} round={r} tz={tz} projected={projected} linkable={linkable} />
          </div>
        </section>
      ))}
      <section aria-label="Super Bowl" className="space-y-3">
        <h3 className="font-display text-lg font-bold uppercase tracking-wide text-ink-0">Super Bowl</h3>
        <GameCard g={v.superBowl} tz={tz} projected={projected} linkable={linkable(v.superBowl)} />
        {v.champion ? (
          <p className={cn('flex items-center gap-2 rounded-card border border-stripe/40 bg-bg-1 px-3 py-2.5 text-sm font-semibold', v.champion.id === teamId ? 'text-stripe' : 'text-ink-0')}>
            <Trophy aria-hidden="true" className="size-5 shrink-0 text-stripe" />
            {v.champion.name} won the Super Bowl
          </p>
        ) : null}
      </section>
    </div>
  )
}

/**
 * Playoff bracket: "if the season ended today" before the playoffs (from current standings), the
 * real bracket once ESPN has teams in it, and any season back to 2002.
 */
export function PlayoffBracket({ standings, year, onYear }: { standings: Standings; year: number; onYear: (y: number) => void }) {
  const current = standings.season
  const q = useBracket(year)
  const tz = useResolvedTimeZone()
  const simple = useSimpleMode()
  const selectId = useId()
  const isCurrent = year === current
  const projected = isCurrent && !bracketStarted(q.data)
  const v: BracketView | null = projected ? projectedBracket(current, standings.conference, standings.nfc) : q.data ? actualBracket(q.data) : null
  const teamId = useMyTeamId()
  // The game page knows the followed team's games from this season and last.
  const linkable = (g: ViewGame) => !!g.id && hasTeam(g, teamId) && year >= current - 1

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="font-display text-xl font-bold uppercase tracking-wide text-ink-0">{projected ? 'If the season ended today' : `${year} playoffs`}</p>
          <p className="text-sm text-ink-1">
            {projected
              ? 'Based on current seeds. Matchups change as the season goes on.'
              : v?.champion
                ? `${v.seedsPerConference} teams per conference made it.`
                : 'Updates as games finish.'}
          </p>
        </div>
        <div>
          <label htmlFor={selectId} className="mb-1 block text-xs font-semibold uppercase tracking-[0.12em] text-ink-2">
            Season
          </label>
          <select
            id={selectId}
            value={year}
            onChange={(e) => onYear(Number(e.target.value))}
            className="min-h-11 w-40 rounded-card border border-line bg-bg-0 px-3 text-base text-ink-0 focus:border-stripe"
          >
            {bracketSeasons(current).map((y) => (
              <option key={y} value={y}>
                {y}
                {y === current ? ' (now)' : ''}
              </option>
            ))}
          </select>
        </div>
      </div>

      {simple ? (
        <p className="rounded-card border border-line bg-bg-1 px-3 py-2.5 text-sm text-ink-1">
          {v && v.seedsPerConference < 7
            ? 'Back then 6 teams per conference made the playoffs. The top 2 seeds skipped the first round. Lose once and you’re out.'
            : '7 teams per conference make the playoffs. The No. 1 seed skips the first round. Lose once and you’re out. After each round the best seed left plays the lowest seed left.'}
        </p>
      ) : null}

      {v ? (
        <Bracket v={v} tz={tz} linkable={linkable} />
      ) : q.isPending ? (
        <SkeletonBlock shape="row" count={6} label="Loading bracket" />
      ) : (
        <EmptyState title="Bracket not available">Couldn&rsquo;t load the {year} playoffs. Try again in a bit.</EmptyState>
      )}
    </div>
  )
}
