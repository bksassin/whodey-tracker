import { FieldGraphic } from '@/components/ui/FieldGraphic'
import type { LiveGame } from '@/lib/types'
import { fieldPosition } from './field'

/** Field view for a live game. See ./field.ts for the position convention. */
export function FieldPanel({ live, className }: { live: LiveGame; className?: string }) {
  const fp = fieldPosition(live)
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
      />
      <p className="mt-1.5 flex justify-between gap-2 text-[11px] text-ink-2">
        <span>{live.away.abbr} end zone</span>
        <span className="hidden text-center sm:inline">Schematic: away left, home right</span>
        <span>{live.home.abbr} end zone</span>
      </p>
    </div>
  )
}
