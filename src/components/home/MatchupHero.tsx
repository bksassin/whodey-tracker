import { useCallback, useId, useState, type CSSProperties, type ReactNode } from 'react'
import { MapPin } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Chip } from '@/components/ui/Chip'
import { TeamLogo } from '@/components/ui/TeamLogo'
import { Countdown } from '@/components/ui/Countdown'
import { OddsLineChip, OddsPlainNote } from '@/components/odds'
import { PregameChips } from '@/components/live/PregameCard'
import { useStandings } from '@/hooks/queries'
import { useMyTeam } from '@/hooks/useMyTeam'
import { matchupFills, type TeamFill, needsPanelOutline } from '@/lib/teamColors'

import { EASTERN, relativeDayText } from '@/lib/time'
import type { Game, LiveGame, RecordSummary, StandingRow, TeamRef } from '@/lib/types'
import { useResolvedTimeZone } from '@/store/settings'
import { NetworkChips } from './HeroShell'
import { HomeAwayNote } from './HomeAwayNote'
import { useKickoffText } from './Kickoff'

// Diagonal split: the home side's edge runs from 56% at the top to 44% at the bottom.
const HOME_CLIP = 'polygon(56% 0, 100% 0, 100% 100%, 44% 100%)'
// A 3px black seam just left of the home edge.
const SEAM_CLIP = 'polygon(calc(56% - 3px) 0, 100% 0, 100% 100%, calc(44% - 3px) 100%)'

/** Decorative team-color backdrop: plain color fields and a seam, nothing logo-like. */
export function SplitBackdrop({ away, home }: { away: TeamFill; home: TeamFill }) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
      <div className="absolute inset-0" style={{ backgroundColor: away.bg }} />
      <div className="absolute inset-0 bg-black" style={{ clipPath: SEAM_CLIP }} />
      <div className="absolute inset-0" style={{ backgroundColor: home.bg, clipPath: HOME_CLIP }} />
      {/* Very dark team colors sit close to the page background: a thin light outline keeps the panel's shape. */}
      {needsPanelOutline({ away, home }) ? <div className="absolute inset-0 rounded-t-card ring-1 ring-white/25 ring-inset" /> : null}
    </div>
  )
}

function recordOf(row: StandingRow | undefined): string | null {
  if (!row) return null
  return row.ties ? `${row.wins}-${row.losses}-${row.ties}` : `${row.wins}-${row.losses}`
}

/** Records: the live feed first (game day), then the followed team's schedule record, then standings. */
function useRecords(game: Game, teamRecord: string | null, live?: LiveGame) {
  const standings = useStandings()
  const teamId = useMyTeam().id
  const pre = game.seasonType === 'pre'
  const rows = pre ? [] : (standings.data?.league ?? [])
  const forTeam = (t: TeamRef, liveRecord: string | null | undefined) =>
    liveRecord ?? (pre ? null : (t.id === teamId ? teamRecord : null) ?? recordOf(rows.find((r) => r.team.id === t.id)))
  return { away: forTeam(game.away, live?.awayRecord), home: forTeam(game.home, live?.homeRecord) }
}

function Side({ team, fill, record, tag }: { team: TeamRef; fill: TeamFill; record: string | null; tag: string | null }) {
  const sub = [record, tag].filter(Boolean).join(' · ')
  // fg is black or white, picked by computed contrast on fill.bg (>= 4.5:1, see teamColors.ts).
  const style: CSSProperties = { color: fill.fg }
  return (
    <div className="flex min-w-0 flex-col items-center text-center" style={style}>
      <TeamLogo abbr={team.abbr} size={64} className="mb-2 sm:mb-3" />
      <span aria-hidden="true" className="font-display text-[44px] leading-[0.9] font-black tracking-tight uppercase sm:text-6xl">
        {team.abbr}
      </span>
      {sub ? (
        <span aria-hidden="true" className="mt-1 text-xs font-semibold tracking-wider uppercase tabular">
          {sub}
        </span>
      ) : null}
      <span className="sr-only">
        {team.displayName}
        {record ? `, ${record}` : ''}
        {tag ? `, ${tag.toLowerCase()}` : ''}
      </span>
    </div>
  )
}

export const PLATE = 'flex min-w-[52%] max-w-full flex-col items-center rounded-xl bg-bg-0 px-4 py-1.5 text-center shadow-[0_8px_20px_-10px_rgba(0,0,0,0.8)] ring-1 ring-white/10'
export const PLATE_LABEL = 'text-[10px] font-semibold tracking-[0.16em] text-ink-1 uppercase'
export const PLATE_BIG = 'font-display text-[22px] leading-none font-black tracking-tight text-balance text-ink-0 uppercase sm:text-3xl'

/** Bottom-center plate: the countdown on game day, else the date and kickoff time. */
function KickoffPlate({ game, gameday }: { game: Game; gameday: boolean }) {
  const k = useKickoffText(game)
  const tz = useResolvedTimeZone()
  const [elapsed, setElapsed] = useState(false)
  const onElapsed = useCallback(() => setElapsed(true), [])

  if (gameday && !k.tbd && !elapsed) {
    return (
      <div className={PLATE}>
        <p aria-hidden="true" className={PLATE_LABEL}>
          Kickoff in
        </p>
        <Countdown to={game.date} timeValid={game.timeValid} format="clock" onElapsed={onElapsed} className="mt-1 text-[32px] sm:text-5xl" />
      </div>
    )
  }
  const label = gameday ? 'Kickoff' : (relativeDayText(game.date, Date.now(), k.tbd ? EASTERN : tz) ?? 'Kickoff')
  const big = gameday && !k.tbd ? k.time : `${k.date} · ${k.time ?? 'Time TBD'}`
  return (
    <div className={PLATE}>
      <p className={PLATE_LABEL}>{label}</p>
      <p className={`mt-1 ${PLATE_BIG}`}>{big}</p>
      {!gameday && k.et ? <p className="mt-0.5 text-[11px] text-ink-1 tabular">{k.et}</p> : null}
    </div>
  )
}

/** The split panel before kickoff: both teams, records, and the countdown (game day) or date. */
export function MatchupPanel({ game, gameday, pill, record, live }: { game: Game; gameday: boolean; pill: string; record: RecordSummary | null; live?: LiveGame }) {
  const fills = matchupFills(game.away.abbr, game.home.abbr, useMyTeam().team.abbr)
  const records = useRecords(game, record?.summary ?? null, live)
  const neutral = game.neutralSite
  return (
    <div className="relative isolate flex flex-col items-center px-3 pt-3 pb-3 sm:px-6 sm:pt-4 sm:pb-4">
      <SplitBackdrop away={fills.away} home={fills.home} />
      <p className="inline-flex h-6 items-center gap-1.5 rounded-chip bg-bg-0 px-3 text-[11px] font-semibold tracking-[0.14em] text-ink-0 uppercase ring-1 ring-white/10">
        {gameday ? <span aria-hidden="true" className="size-1.5 rounded-full bg-stripe" /> : null}
        {pill}
      </p>
      <div className="mt-2 grid w-full grid-cols-2 gap-6 sm:mt-3">
        <Side team={game.away} fill={fills.away} record={records.away} tag={neutral ? null : 'Away'} />
        <Side team={game.home} fill={fills.home} record={records.home} tag={neutral ? null : 'Home'} />
      </div>
      <div className="mt-2.5 flex w-full justify-center sm:mt-3">
        <KickoffPlate game={game} gameday={gameday} />
      </div>
    </div>
  )
}

export interface MatchupHeroProps {
  game: Game
  /** 'gameday': kickoff countdown, weather and win chance. 'next': date and time. */
  mode: 'gameday' | 'next'
  /** Top-center pill, e.g. "Game day · Week 15". */
  pill: string
  /** Bengals record (schedule). */
  record: RecordSummary | null
  live?: LiveGame
  /** Link at the bottom right (Game Center / Game details). */
  action?: ReactNode
}

/**
 * Home matchup hero: a split panel in the two teams' colors (away left, home right, as across the
 * app), big abbreviations, records, and the kickoff countdown or date; chips and notes below.
 */
export function MatchupHero({ game, mode, pill, record, live, action }: MatchupHeroProps) {
  const headingId = useId()
  const gameday = mode === 'gameday'
  const k = useKickoffText(game)
  const kLong = useKickoffText(game, true)
  const neutral = game.neutralSite
  const heading = `${game.away.name} ${neutral ? 'vs' : 'at'} ${game.home.name}, ${kLong.date}, ${kLong.time ?? 'time TBD'}`
  const venue = game.venue ? `${game.venue.name}${game.venue.city ? `, ${game.venue.city}` : ''}` : null
  const kickoff = gameday && k.time ? `Kickoff ${k.time}${k.et ? ` (${k.et})` : ''}` : null
  const meta = [kickoff, neutral ? 'Neutral site' : null, venue].filter(Boolean).join(' · ')
  const networks = game.broadcasts.filter((b) => b.kind !== 'radio').map((b) => b.network)

  return (
    <Card variant="hero" padded={false} aria-labelledby={headingId}>
      <h2 id={headingId} className="sr-only">
        {heading}
      </h2>
      <MatchupPanel game={game} gameday={gameday} pill={pill} record={record} live={live} />

      <div className="space-y-2 px-4 pt-3 pb-1.5 sm:px-5">
        <div className="flex flex-wrap items-center gap-1.5">
          <NetworkChips networks={networks} />
          {k.flex === 'Flex window' ? (
            <Chip variant="tbd" title="This game can still be moved under the NFL flexible scheduling rules.">
              Flex window
            </Chip>
          ) : null}
          <OddsLineChip game={game} />
          {gameday ? <PregameChips eventId={game.id} home={game.home} away={game.away} /> : null}
        </div>
        <div className="flex items-end justify-between gap-3">
          <div className="min-w-0 space-y-0.5">
            {meta ? (
              <p className="flex items-start gap-1 text-xs text-ink-2">
                {venue ? <MapPin aria-hidden="true" className="mt-px size-3.5 shrink-0" /> : null}
                <span className="tabular">{meta}</span>
              </p>
            ) : null}
            <HomeAwayNote game={game} />
            <OddsPlainNote game={game} />
          </div>
          {action ? <div className="shrink-0">{action}</div> : null}
        </div>
      </div>
    </Card>
  )
}
