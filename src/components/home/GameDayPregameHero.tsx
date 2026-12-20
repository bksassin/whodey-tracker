import { Link } from '@tanstack/react-router'
import { ChevronRight } from 'lucide-react'
import type { Game, LiveGame, RecordSummary } from '@/lib/types'
import { MatchupHero } from './MatchupHero'

export function GameDayPregameHero({ game, live, record }: { game: Game; live?: LiveGame; record: RecordSummary | null }) {
  return (
    <MatchupHero
      game={game}
      mode="gameday"
      pill={`Game day · ${game.weekLabel}`}
      record={record}
      live={live}
      action={
        <Link to="/game-center" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-stripe hover:underline press-fade">
          Game Center <ChevronRight aria-hidden="true" className="size-4" />
        </Link>
      }
    />
  )
}
