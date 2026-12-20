import { ChevronRight } from 'lucide-react'
import { Chip } from '@/components/ui/Chip'
import { injuryChipVariant } from '@/components/home/InjuryList'
import { metaLine, statusLabel, statusShort } from '@/lib/roster'
import type { RosterPlayer } from '@/lib/types'
import { NumberTile } from './NumberTile'

/** Status chip for a player (injury designation, Out, Suspended); nothing for a healthy active player. */
export function PlayerStatusChip({ player, short = true }: { player: RosterPlayer; short?: boolean }) {
  const label = statusLabel(player)
  if (!label) return null
  const text = short ? statusShort(label) : label
  return (
    <Chip variant={injuryChipVariant(null, label)} title={label}>
      {text === label ? (
        label
      ) : (
        <>
          <span aria-hidden="true">{text}</span>
          <span className="sr-only">{label}</span>
        </>
      )}
    </Chip>
  )
}

/** One compact roster row: number tile, name + position, meta line, status chip. Opens the player sheet. */
export function PlayerRow({ player, onOpen }: { player: RosterPlayer; onOpen: (id: string) => void }) {
  return (
    <li>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => onOpen(player.id)}
        className="flex min-h-16 w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-bg-2 focus-visible:bg-bg-2 sm:px-5"
      >
        <NumberTile jersey={player.jersey} />
        <span className="min-w-0 flex-1">
          <span className="flex min-w-0 items-baseline gap-1.5">
            <span className="truncate text-sm font-semibold text-ink-0">
              {player.jersey ? <span className="sr-only">Number {player.jersey}, </span> : null}
              {player.name}
            </span>
            <span className="shrink-0 text-xs font-semibold text-ink-2">{player.position}</span>
          </span>
          <span className="block truncate text-xs text-ink-2 tabular">{metaLine(player)}</span>
        </span>
        <PlayerStatusChip player={player} />
        <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-ink-2" />
      </button>
    </li>
  )
}
