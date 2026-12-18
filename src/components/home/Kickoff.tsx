import { Chip } from '@/components/ui/Chip'
import { flexLabel, isKickoffTBD } from '@/lib/season'
import { EASTERN, fmtDate, fmtDateLong, fmtTimeWithZone } from '@/lib/time'
import type { Game } from '@/lib/types'
import { useResolvedTimeZone, useSettings } from '@/store/settings'
import { cn } from '@/lib/cn'

/** Date (in the zone the date is valid for) and kickoff, or the TBD/flex caveat. */
export function useKickoffText(game: Game, long = false) {
  const tz = useResolvedTimeZone()
  const showEastern = useSettings((s) => s.showEastern)
  const tbd = isKickoffTBD(game)
  const dateTz = tbd ? EASTERN : tz
  const date = long ? fmtDateLong(game.date, dateTz) : fmtDate(game.date, dateTz)
  const time = tbd ? null : fmtTimeWithZone(game.date, tz)
  const et = !tbd && showEastern && tz !== EASTERN ? fmtTimeWithZone(game.date, EASTERN) : null
  return { date, time, et, flex: flexLabel(game), tbd }
}

export function KickoffLine({ game, long, className }: { game: Game; long?: boolean; className?: string }) {
  const k = useKickoffText(game, long)
  return (
    <p className={cn('flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-1', className)}>
      <span className="text-ink-0">{k.date}</span>
      {k.time ? (
        <>
          <span aria-hidden="true">·</span>
          <span className="tabular text-ink-0">{k.time}</span>
        </>
      ) : null}
      {k.et ? <span className="tabular text-ink-2">({k.et})</span> : null}
      {k.flex ? (
        <Chip variant="tbd" title={k.flex === 'Flex window' ? 'This game can still be moved under the NFL flexible scheduling rules.' : 'Kickoff time not set yet.'}>
          {k.flex}
        </Chip>
      ) : null}
    </p>
  )
}
