import { useEffect, useState, type CSSProperties } from 'react'
import { useMoment, type Moment, type MomentKind } from '@/lib/moment'
import { prefersReducedMotion } from '@/lib/motion'
import { teamAccent, teamColors, teamFill } from '@/lib/teamColors'
import { bestLogoUrl } from '@/lib/teamLogo'
import { teamById } from '@/lib/teams'
import { useMyTeamId } from '@/hooks/useMyTeam'

const WORDS: Record<MomentKind, string> = { touchdown: 'Touchdown', 'field-goal': 'Field goal', safety: 'Safety', win: 'Win' }
const STAY_MS: Record<MomentKind, number> = { touchdown: 2700, 'field-goal': 1800, safety: 1800, win: 3300 }
const LEAVE_MS = 420

/**
 * The followed team just scored or won: its color sweeps over the screen with its logo, then clears.
 * A tap closes it. Decorative (the score panel announces scores), and off under reduced motion.
 * ?moment=touchdown (or field-goal, safety, win) shows one on purpose, without a score.
 */
export function ScoreMoment() {
  const { moment, show, clear } = useMoment()
  const teamId = useMyTeamId()
  useEffect(() => {
    const asked = new URLSearchParams(window.location.search).get('moment')
    if (asked && asked in WORDS) show({ kind: asked as MomentKind, teamId, detail: null, score: null })
    // Once, when the app opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  if (!moment || prefersReducedMotion()) return null
  return <Show key={`${moment.kind}${moment.score}`} moment={moment} onDone={clear} />
}

function Show({ moment, onDone }: { moment: Moment; onDone: () => void }) {
  const [leaving, setLeaving] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setLeaving(true), STAY_MS[moment.kind])
    return () => clearTimeout(t)
  }, [moment.kind])
  useEffect(() => {
    if (!leaving) return
    const t = setTimeout(onDone, LEAVE_MS)
    return () => clearTimeout(t)
  }, [leaving, onDone])

  const team = teamById(moment.teamId)
  if (!team) return null
  const fill = teamFill(team.abbr)
  const accent = teamAccent(team.abbr).base
  const big = moment.kind === 'touchdown' || moment.kind === 'win'
  const logo = bestLogoUrl(team.abbr)
  const paper = [accent, fill.fg, teamColors(team.abbr).secondary]
  return (
    <div
      aria-hidden="true"
      onClick={() => setLeaving(true)}
      data-leaving={leaving || undefined}
      className="moment fixed inset-0 z-[90] flex flex-col items-center justify-center overflow-hidden px-4 text-center select-none"
      style={{ color: fill.fg }}
    >
      <span className="moment-sweep" style={{ backgroundColor: accent }} />
      <span className="moment-sweep" style={{ backgroundColor: fill.bg, '--late': '90ms' } as CSSProperties} />
      {big
        ? Array.from({ length: 30 }, (_, i) => (
            <span
              key={i}
              className="moment-paper"
              style={{ left: `${(i * 37) % 100}%`, backgroundColor: paper[i % 3], '--d': `${300 + ((i * 53) % 700)}ms`, '--turn': `${i % 2 ? 540 : -420}deg` } as CSSProperties}
            />
          ))
        : null}
      <div className="moment-body relative flex flex-col items-center">
        {logo ? (
          <span className="flex size-40 items-center justify-center rounded-full bg-bg-0 shadow-elevated ring-1 ring-white/15">
            <img src={logo} alt="" draggable={false} className="size-[72%] object-contain" />
          </span>
        ) : null}
        {moment.kind === 'win' ? <p className="mt-5 font-display text-[40px] leading-none font-black uppercase">{team.name}</p> : null}
        <p className={`font-display leading-[0.95] font-black tracking-tight uppercase ${moment.kind === 'win' ? 'text-[120px]' : 'mt-5 text-[68px] sm:text-[96px]'}`}>{WORDS[moment.kind]}</p>
        {moment.detail ? <p className="mt-3 max-w-80 text-base font-semibold text-balance">{moment.detail}</p> : null}
        {moment.score ? <p className="mt-3 rounded-chip bg-bg-0 px-4 py-1.5 font-display text-2xl leading-none font-black text-ink-0 tabular uppercase">{moment.score}</p> : null}
      </div>
    </div>
  )
}
