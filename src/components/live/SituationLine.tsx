import { cn } from '@/lib/cn'
import type { LiveGame } from '@/lib/types'
import { fieldPosition, ordinal, teamAbbr } from './field'
import { fieldPositionLabel } from '@/components/ui/FieldGraphic'
import { Term, TermText } from '@/components/ui/Term'
import { plainDownDistance, plainPossession } from '@/lib/plain'
import { useSimpleMode } from '@/store/settings'
import { PLAIN_TERMS } from './Plain'

/** Down & distance ("2nd & 6"), ball spot ("KC 34") and possession abbr, or null when not in progress. */
export function situationParts(live: LiveGame): { dd: string | null; ballOn: string | null; who: string } | null {
  const s = live.situation
  if (live.state !== 'in' || !s) return null
  const fp = fieldPosition(live)
  let dd: string | null = null
  if (s.down != null && s.distance != null) {
    const goal = /goal/i.test(s.downDistanceText ?? '')
    dd = `${ordinal(s.down)} & ${goal ? 'Goal' : s.distance}`
  } else if (s.downDistanceText) {
    dd = s.downDistanceText.replace(/\s+at\s+.*$/i, '')
  }
  const ballOn = s.possessionText ?? (fp.ballOn != null ? fieldPositionLabel(fp.ballOn, live.away.abbr, live.home.abbr) : null)
  const who = teamAbbr(live, s.possessionTeamId)
  if (!dd && !ballOn) return null
  return { dd, ballOn, who }
}

/** "1st & Goal · Ball on KC 1 · CIN ball". Renders nothing unless the game is in progress. */
export function SituationLine({ live, className }: { live: LiveGame; className?: string }) {
  const simple = useSimpleMode()
  const parts = situationParts(live)
  if (!parts) return null
  if (simple) return <PlainSituation live={live} dd={parts.dd} ballOn={parts.ballOn} className={className} />
  const { dd, ballOn, who } = parts
  return (
    <p className={cn('flex flex-wrap items-baseline gap-x-3 gap-y-1 text-ink-0', className)}>
      {dd ? <span className="font-display text-2xl font-bold uppercase tabular">{dd}</span> : null}
      {ballOn ? (
        <span className="text-sm text-ink-1">
          Ball on <span className="font-semibold text-ink-0 tabular">{ballOn}</span>
        </span>
      ) : null}
      {who ? <span className="text-sm text-ink-1">{who} ball</span> : null}
    </p>
  )
}

/**
 * "New to football" version: "3rd down: 7 yards to go", who has the ball and where in words,
 * what this down usually means, and the TV-style notation underneath so it becomes familiar.
 */
function PlainSituation({ live, dd, ballOn, className }: { live: LiveGame; dd: string | null; ballOn: string | null; className?: string }) {
  const s = live.situation!
  const down = plainDownDistance(s)
  const where = plainPossession(live)
  const [lead, rest] = down ? splitOnce(down.headline, ': ') : [null, null]
  return (
    <div className={cn('text-ink-0', className)}>
      {down ? (
        <p className="font-display text-2xl font-bold uppercase">
          <Term id={down.goalToGo ? 'goal-to-go' : 'down-distance'}>{lead}</Term>
          {rest ? `: ${rest}` : null}
        </p>
      ) : null}
      {where ? (
        <p className="mt-1 text-sm font-semibold text-ink-0">
          <TermText text={where} terms={PLAIN_TERMS} />
        </p>
      ) : null}
      {down ? (
        <p className="mt-0.5 text-sm text-ink-1">
          <TermText text={down.hint} terms={PLAIN_TERMS} />
        </p>
      ) : null}
      {dd || ballOn ? (
        <p className="mt-1 text-xs text-ink-2 tabular">
          On TV: {dd}
          {dd && ballOn ? ' at ' : ''}
          {ballOn}
        </p>
      ) : null}
    </div>
  )
}

function splitOnce(text: string, sep: string): [string, string | null] {
  const i = text.indexOf(sep)
  return i < 0 ? [text, null] : [text.slice(0, i), text.slice(i + sep.length)]
}
