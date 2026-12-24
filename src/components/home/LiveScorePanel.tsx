import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { useAnimatedNumber } from '@/hooks/useAnimatedNumber'
import { useScoreMoment } from '@/hooks/useScoreMoment'
import { TeamLogo } from '@/components/ui/TeamLogo'
import { isFiniteNumber } from '@/lib/animatedNumber'
import { leaderSide, liveClockText, possessionSide, type PanelGame } from '@/lib/liveScore'
import type { TeamFill } from '@/lib/teamColors'
import type { TeamRef } from '@/lib/types'
import { PLATE, PLATE_BIG, SplitBackdrop } from './MatchupHero'

/** Small football in the side's text color (decorative; the sr-only text says who has the ball). */
function BallMark({ fill }: { fill: TeamFill }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 14" className="h-3.5 w-6 shrink-0 sm:h-4 sm:w-7">
      <ellipse cx="12" cy="7" rx="11" ry="6.25" fill="currentColor" />
      <g stroke={fill.bg} strokeWidth="1.4" strokeLinecap="round">
        <line x1="7.5" x2="16.5" y1="7" y2="7" />
        <line x1="9.5" x2="9.5" y1="5.2" y2="8.8" />
        <line x1="12" x2="12" y1="5.2" y2="8.8" />
        <line x1="14.5" x2="14.5" y1="5.2" y2="8.8" />
      </g>
    </svg>
  )
}

/** Three bars, used ones faded. Decorative; the count is in sr-only text. */
function TimeoutBars({ n }: { n: number }) {
  return (
    <span aria-hidden="true" className="mt-1.5 inline-flex items-center gap-1">
      {[0, 1, 2].map((i) => (
        <span key={i} className="h-1 w-4 rounded-full bg-current" style={{ opacity: i < n ? 1 : 0.28 }} />
      ))}
    </span>
  )
}

function ScoreSide({
  team,
  fill,
  score,
  hasBall,
  timeouts,
  sub,
  lead,
  anyLead,
  gameId,
}: {
  team: TeamRef
  fill: TeamFill
  score: number | null
  hasBall: boolean
  timeouts: number | null
  sub: string
  /** 'Leads' or 'Won' on the side ahead; the other side keeps the same space so the rows line up. */
  lead: 'Leads' | 'Won' | null
  anyLead: boolean
  /** A different game shows its score at once instead of rolling from the last one. */
  gameId?: string
}) {
  // fg is black or white, picked by computed contrast on fill.bg (>= 4.5:1, see teamColors.ts).
  const style: CSSProperties = { color: fill.fg }
  const target = isFiniteNumber(score) ? score : null
  // Rolls up to a new score (instant under reduced motion); always ends on the exact value.
  const rolled = useAnimatedNumber(target, { resetKey: gameId })
  const shown = target != null && isFiniteNumber(rolled) ? String(rolled) : '–'
  const t = typeof timeouts === 'number' && Number.isFinite(timeouts) ? Math.max(0, Math.min(3, timeouts)) : null
  return (
    <div className="flex min-w-0 flex-col items-center text-center" style={style}>
      <TeamLogo abbr={team.abbr} size={64} className="mb-2 sm:mb-3" />
      <span aria-hidden="true" className="inline-flex items-center gap-1.5 font-display text-2xl leading-none font-black tracking-tight uppercase sm:text-3xl">
        {team.abbr}
        {hasBall ? <BallMark fill={fill} /> : null}
      </span>
      {/* key: re-mounts when the real score changes so the short tick plays once (off under reduced motion). */}
      <span key={target ?? '–'} aria-hidden="true" className="mt-1 animate-tick font-display text-[76px] leading-[0.85] font-black tracking-tight tabular sm:text-[104px]">
        {shown}
      </span>
      {anyLead ? (
        // Inverted pill: the side's own two colors swapped, so contrast is the same computed >= 4.5:1.
        <span aria-hidden="true" className="mt-1.5 inline-flex h-5 items-center">
          {lead ? (
            <span className="rounded-chip px-2 text-[11px] leading-5 font-bold tracking-[0.14em] uppercase" style={{ backgroundColor: fill.fg, color: fill.bg }}>
              {lead}
            </span>
          ) : null}
        </span>
      ) : null}
      {t != null ? <TimeoutBars n={t} /> : null}
      {sub ? (
        <span aria-hidden="true" className="mt-1.5 text-[11px] font-semibold tracking-wider uppercase tabular">
          {sub}
        </span>
      ) : null}
      <span className="sr-only">
        {lead ? `${team.name || team.abbr} ${lead === 'Won' ? 'won' : 'leads'}. ` : ''}
        {hasBall ? `${team.name || team.abbr} has the ball. ` : ''}
        {t != null ? `${team.name || team.abbr}: ${t} timeout${t === 1 ? '' : 's'} left.` : ''}
      </span>
    </div>
  )
}

/**
 * The score panel (Home, Game Center and the game page, live or final) in the matchup hero's style: away left, home right, each side in its
 * team color, very large scores, possession and timeouts, the clock on a dark plate. Expects
 * teams already filled in (withTeams).
 */
export function LiveScorePanel({ live, fills, neutral = false }: { live: PanelGame; fills: { away: TeamFill; home: TeamFill }; neutral?: boolean }) {
  const isIn = live.state === 'in'
  const ball = possessionSide(live)
  const s = live.situation
  const clock = liveClockText(live)
  const lead = leaderSide(live)
  useScoreMoment(live, live.fetchedAt)
  const sub = (record: string | null, tag: string) => [record, neutral ? null : tag].filter(Boolean).join(' · ')

  // Announce score changes only .
  const [announce, setAnnounce] = useState('')
  const prev = useRef<string | null>(null)
  useEffect(() => {
    const key = `${live.awayScore}-${live.homeScore}`
    if (prev.current !== null && prev.current !== key) {
      setAnnounce(`Score update: ${live.away.abbr} ${live.awayScore ?? '–'}, ${live.home.abbr} ${live.homeScore ?? '–'}. ${clock}.`)
    }
    prev.current = key
  }, [live.awayScore, live.homeScore, live.away.abbr, live.home.abbr, clock])

  return (
    <div className="relative isolate flex flex-col items-center px-3 pt-3 pb-3 sm:px-6 sm:pt-4 sm:pb-4">
      <SplitBackdrop away={fills.away} home={fills.home} />
      {isIn ? (
        <p aria-hidden="true" className="inline-flex h-6 items-center gap-1.5 rounded-chip bg-bg-0 px-3 text-[11px] font-semibold tracking-[0.14em] text-ink-0 uppercase ring-1 ring-white/10">
          <span className="size-1.5 animate-live-pulse rounded-full bg-live" />
          Live
        </p>
      ) : null}
      <div className={`grid w-full grid-cols-2 gap-6 ${isIn ? 'mt-2 sm:mt-3' : ''}`}>
        <ScoreSide
          team={live.away}
          fill={fills.away}
          score={live.awayScore}
          hasBall={ball === 'away'}
          timeouts={isIn ? (s?.awayTimeouts ?? null) : null}
          sub={sub(live.awayRecord, 'Away')}
          lead={lead?.side === 'away' ? lead.label : null}
          anyLead={!!lead}
          gameId={live.gameId}
        />
        <ScoreSide
          team={live.home}
          fill={fills.home}
          score={live.homeScore}
          hasBall={ball === 'home'}
          timeouts={isIn ? (s?.homeTimeouts ?? null) : null}
          sub={sub(live.homeRecord, 'Home')}
          lead={lead?.side === 'home' ? lead.label : null}
          anyLead={!!lead}
          gameId={live.gameId}
        />
      </div>
      <div className="mt-2.5 flex w-full justify-center sm:mt-3">
        <div className={PLATE}>
          <p aria-hidden="true" className={`py-0.5 tabular ${PLATE_BIG}`}>
            {clock}
          </p>
        </div>
      </div>
      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {announce}
      </div>
    </div>
  )
}
