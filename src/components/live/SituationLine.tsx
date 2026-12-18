import { cn } from '@/lib/cn'
import type { LiveGame } from '@/lib/types'
import { fieldPosition, ordinal, teamAbbr } from './field'
import { fieldPositionLabel } from '@/components/ui/FieldGraphic'

/** "1st & Goal · Ball on KC 1 · CIN ball". Renders nothing unless the game is in progress. */
export function SituationLine({ live, className }: { live: LiveGame; className?: string }) {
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
