import { Card } from '@/components/ui/Card'
import type { Game } from '@/lib/types'

/** Shown when a game is in progress per the schedule but the live feed has not loaded. */
export function GameDayHeroFallback({ game, onRetry }: { game: Game; onRetry: () => void }) {
  return (
    <Card variant="hero" aria-label="Live game">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-stripe">In progress</p>
      <p className="mt-3 font-display text-3xl font-black uppercase">
        {game.away.abbr} {game.awayScore ?? ''} – {game.home.abbr} {game.homeScore ?? ''}
      </p>
      <p className="mt-1 text-sm text-ink-1">{game.statusDetail}</p>
      <button type="button" onClick={onRetry} className="press mt-3 min-h-11 rounded-lg px-3 text-sm font-semibold text-stripe hover:bg-bg-2">
        Load live details
      </button>
    </Card>
  )
}
