import { cn } from '@/lib/cn'
import { plainHomeAway } from '@/lib/plain'
import type { Game } from '@/lib/types'
import { useSimpleMode } from '@/store/settings'
import { useMyTeam } from '@/hooks/useMyTeam'

/** "New to football": "Away game: the Bengals travel to Kansas City." Nothing when the mode is off. */
export function HomeAwayNote({ game, className }: { game: Game; className?: string }) {
  const simple = useSimpleMode()
  const { team } = useMyTeam()
  if (!simple) return null
  return <p className={cn('text-xs text-ink-2', className)}>{plainHomeAway(game, team)}</p>
}
