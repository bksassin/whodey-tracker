import { FieldGraphic } from '@/components/ui/FieldGraphic'
import { useMyTeam } from '@/hooks/useMyTeam'
import { matchupFills } from '@/lib/teamColors'
import type { LiveGame } from '@/lib/types'
import { fieldPosition } from './field'

/** Field view for a live game, end zones in the teams' colors. See ./field.ts for the position convention. */
export function FieldPanel({ live, className }: { live: LiveGame; className?: string }) {
  const fp = fieldPosition(live)
  const fills = matchupFills(live.away.abbr, live.home.abbr, useMyTeam().team.abbr)
  return (
    <div className={className}>
      <FieldGraphic
        ballOn={fp.ballOn}
        possessionDir={fp.possessionDir}
        homeAbbr={live.home.abbr}
        awayAbbr={live.away.abbr}
        redZone={fp.redZone}
        firstDownAt={fp.firstDownAt}
        possessionAbbr={fp.possessionAbbr}
        endZones={{ left: fills.away, right: fills.home }}
      />
    </div>
  )
}
