import { TeamLogo } from '@/components/ui/TeamLogo'
import { useEffect, useRef, useState } from 'react'
import { Chip } from '@/components/ui/Chip'
import { TeamMark } from '@/components/ui/TeamMark'
import { cn } from '@/lib/cn'
import { simFixture } from '@/lib/api'
import { clockLabel } from '@/lib/time'
import type { LiveGame, TeamRef } from '@/lib/types'
import { inRedZone } from '@/lib/liveScore'
import { OddsChip } from '@/components/odds'
import { Term } from '@/components/ui/Term'
import { resultVariant, resultWord } from '@/components/home/util'
import { teamResultOf, loserSide } from './field'
import { useMyTeamId } from '@/hooks/useMyTeam'
import { WinMark, aheadSide } from '@/components/ui/ScorePair'
import { useAnimatedNumber } from '@/hooks/useAnimatedNumber'
import { useScoreHaptic } from '@/hooks/useScoreHaptic'
import { isFiniteNumber } from '@/lib/animatedNumber'

/**
 * Score numeral that rolls up to a new value and flashes once when it changes (not on first
 * render). Always lands on the exact value; a missing or non-number score shows a dash.
 * `resetKey` (a game id) makes a different game's score appear without rolling.
 */
export function ScoreNumber({ value, className, resetKey }: { value: number | null | undefined; className?: string; resetKey?: string }) {
  const prev = useRef(value)
  const [flashKey, setFlashKey] = useState(0)
  useEffect(() => {
    if (prev.current !== value && prev.current != null) setFlashKey((k) => k + 1)
    prev.current = value
  }, [value])
  const shown = useAnimatedNumber(value, { resetKey })
  return (
    <span key={flashKey} className={cn('font-display font-black leading-none tabular', flashKey > 0 && 'animate-score-flash', className)}>
      {isFiniteNumber(shown) ? shown : '–'}
    </span>
  )
}

function Timeouts({ n, label }: { n: number | null; label: string }) {
  if (n == null) return null
  return (
    <span className="inline-flex items-center gap-1" role="img" aria-label={`${label}: ${n} timeout${n === 1 ? '' : 's'} left`}>
      {[0, 1, 2].map((i) => (
        <span key={i} aria-hidden="true" className={cn('h-1 w-3 rounded-full', i < n ? 'bg-ink-0' : 'bg-line')} />
      ))}
    </span>
  )
}

function TeamBlock({
  team,
  score,
  record,
  hasBall,
  timeouts,
  align,
  dim = false,
  ahead = null,
  gameId,
}: {
  team: TeamRef
  score: number
  record: string | null
  hasBall: boolean
  timeouts: number | null
  align: 'left' | 'right'
  /** Losing side of a final: score drawn quieter so the winner reads first. */
  dim?: boolean
  /** This side won (final) or leads (live): an arrow points at its score. */
  ahead?: 'Won' | 'Leads' | null
  gameId?: string
}) {
  return (
    <div className={cn('flex min-w-0 flex-1 items-center gap-3', align === 'right' && 'flex-row-reverse text-right')}>
      <TeamMark abbr={team.abbr} size="lg" className="max-sm:hidden" />
      <div className="min-w-0">
        <TeamLogo abbr={team.abbr} size={44} className="mb-1.5 sm:hidden" />
        <p className={cn('flex items-center gap-1.5 font-display text-xl leading-none font-bold uppercase', align === 'right' && 'justify-end')}>
          <span>{team.abbr}</span>
          {hasBall ? (
            <span className="text-stripe" title="Possession">
              <span aria-hidden="true">●</span>
              <span className="sr-only"> has the ball</span>
            </span>
          ) : null}
        </p>
        <p className="mt-1 truncate text-xs text-ink-2">{record ?? team.location}</p>
        <div className={cn('mt-1.5 flex', align === 'right' && 'justify-end')}>
          <Timeouts n={timeouts} label={team.abbr} />
        </div>
      </div>
      <ScoreNumber value={score} resetKey={gameId} className={cn('ml-auto text-5xl sm:text-6xl', align === 'right' && 'mr-auto ml-0', dim && 'text-ink-2')} />
      {ahead ? <WinMark side={align} label={`${team.abbr} ${ahead === 'Won' ? 'won' : 'leads'}`} /> : null}
    </div>
  )
}

export interface ScoreboardProps {
  live: LiveGame
  className?: string
}

const UNKNOWN_TEAM: TeamRef = { id: '', abbr: 'TBD', name: 'TBD', location: '', displayName: 'TBD' }

/**
 * Defensive copy: responses are schema-validated in api.ts, but a missing team ref must never
 * crash the live views (QA M2). Returns the same object when nothing is missing.
 */
export function withTeams(live: LiveGame): LiveGame {
  if (live.home?.abbr && live.away?.abbr) return live
  return { ...live, home: live.home?.abbr ? live.home : UNKNOWN_TEAM, away: live.away?.abbr ? live.away : UNKNOWN_TEAM }
}

/** Away on the left, home on the right (same as the field graphic). */
export function Scoreboard({ live: rawLive, className }: ScoreboardProps) {
  const live = withTeams(rawLive)
  const sim = simFixture()
  const s = live.situation
  const isIn = live.state === 'in'
  const pid = isIn ? s?.possessionTeamId : null
  const result = teamResultOf(live, useMyTeamId())
  const loser = loserSide(live)
  const ahead = aheadSide(live)
  const aheadWord = live.state === 'post' ? 'Won' : 'Leads'
  useScoreHaptic(live)
  const label = live.state === 'post' ? live.statusDetail || 'Final' : live.state === 'pre' ? live.statusDetail : clockLabel(live.period, live.clock, live.status)

  // Announce score changes only.
  const [announce, setAnnounce] = useState('')
  const prev = useRef<string | null>(null)
  useEffect(() => {
    const key = `${live.awayScore}-${live.homeScore}`
    if (prev.current !== null && prev.current !== key) {
      setAnnounce(`Score update: ${live.away.abbr} ${live.awayScore}, ${live.home.abbr} ${live.homeScore}. ${label}.`)
    }
    prev.current = key
  }, [live.awayScore, live.homeScore, live.away.abbr, live.home.abbr, label])

  return (
    <div className={cn('-m-2 rounded-card p-2 transition-shadow sm:-m-3 sm:p-3 duration-300 motion-reduce:transition-none', inRedZone(live) && 'shadow-[0_0_0_1px_var(--color-stripe),0_0_28px_var(--color-stripe-glow)]', className)}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {isIn ? <Chip variant="live" /> : live.state === 'post' ? <Chip variant="final">{live.overtime ? 'Final/OT' : 'Final'}</Chip> : null}
          {result ? <Chip variant={resultVariant(result)}>{`${result} · ${resultWord(result)}`}</Chip> : null}
          {live.state !== 'post' ? <span className="font-display text-lg font-bold tabular uppercase">{label}</span> : null}
          {isIn && !live.replay ? <OddsChip gameId={live.gameId} /> : null}
          {sim ? (
            <Chip variant="info" className="border-tie/60 text-tie" title={`Fixture ${sim}: not real game data`}>
              Test data
            </Chip>
          ) : null}
          {live.replay ? (
            <Chip variant="info" className="border-tie/60 text-tie" title="Replay of a finished game, not live">
              Replay
            </Chip>
          ) : null}
        </div>
        {inRedZone(live) ? <Chip variant="info" className="border-stripe/50 text-stripe"><Term id="red-zone">Red zone</Term></Chip> : null}
      </div>
      <div className="mt-4 flex items-center gap-3 sm:gap-6">
        <TeamBlock team={live.away} score={live.awayScore} record={live.awayRecord} hasBall={pid === live.away.id} timeouts={isIn ? (s?.awayTimeouts ?? null) : null} align="left" dim={loser === 'away'} ahead={ahead === 'away' ? aheadWord : null} gameId={live.gameId} />
        <span aria-hidden="true" className="font-display text-2xl text-ink-2">–</span>
        <TeamBlock team={live.home} score={live.homeScore} record={live.homeRecord} hasBall={pid === live.home.id} timeouts={isIn ? (s?.homeTimeouts ?? null) : null} align="right" dim={loser === 'home'} ahead={ahead === 'home' ? aheadWord : null} gameId={live.gameId} />
      </div>
      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {announce}
      </div>
    </div>
  )
}
