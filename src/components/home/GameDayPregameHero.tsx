import { Link } from '@tanstack/react-router'
import { ChevronRight } from 'lucide-react'
import type { Game, LiveGame, RecordSummary } from '@/lib/types'
import { MatchupHero } from './MatchupHero'

const LINK = 'inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-stripe hover:underline press-fade'

/**
 * Game-day pregame hero. On Home it links to Game Center; inside Game Center (`inGameCenter`) a link
 * back to the same page would do nothing, so it links to the game's own page instead.
 */
export function GameDayPregameHero({ game, live, record, inGameCenter = false }: { game: Game; live?: LiveGame; record: RecordSummary | null; inGameCenter?: boolean }) {
  return (
    <MatchupHero
      game={game}
      mode="gameday"
      pill={`Game day · ${game.weekLabel}`}
      record={record}
      live={live}
      action={
        inGameCenter ? (
          <Link to="/game/$gameId" params={{ gameId: game.id }} className={LINK}>
            Game details <ChevronRight aria-hidden="true" className="size-4" />
          </Link>
        ) : (
          <Link to="/game-center" className={LINK}>
            Game Center <ChevronRight aria-hidden="true" className="size-4" />
          </Link>
        )
      }
    />
  )
}
