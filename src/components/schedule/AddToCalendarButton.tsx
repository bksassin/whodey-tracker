import { CalendarPlus } from 'lucide-react'
import type { Game } from '@/lib/types'
import { cn } from '@/lib/cn'
import { useMyTeam } from '@/hooks/useMyTeam'
import { useSettings } from '@/store/settings'
import { canDownloadFiles } from '@/lib/native'

/** Load the .ics generator (and the `ics` package) only when a download is requested. */
export function downloadGamesIcs(games: Game[], season?: number) {
  void import('@/lib/ics').then((m) => m.downloadIcs(games, season, useSettings.getState().teamId))
}

export function AddToCalendarButton({ game, className }: { game: Game; className?: string }) {
  const { team } = useMyTeam()
  if (!canDownloadFiles()) return null
  const label = `Add ${game.weekLabel}, ${team.name} ${game.isHome || game.neutralSite ? 'vs' : 'at'} ${game.opponent.name}, to calendar`
  return (
    <button
      type="button"
      onClick={() => downloadGamesIcs([game])}
      aria-label={label}
      title="Add to calendar (.ics)"
      className={cn(
        'press inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-ink-1 hover:bg-bg-2 hover:text-ink-0',
        className,
      )}
    >
      <CalendarPlus aria-hidden="true" className="size-5" />
    </button>
  )
}
