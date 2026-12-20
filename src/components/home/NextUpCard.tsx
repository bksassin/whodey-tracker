import { Link } from '@tanstack/react-router'
import { ChevronRight } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Countdown } from '@/components/ui/Countdown'
import { TeamMark } from '@/components/ui/TeamMark'
import type { Game } from '@/lib/types'
import { KickoffLine } from './Kickoff'
import { OddsHomeLine } from '@/components/odds'
import { NetworkChips } from './HeroShell'
import { vsAt } from './util'
import { HomeAwayNote } from './HomeAwayNote'
import { KickoffWeatherLine } from '@/components/live/PregameCard'
import { MS } from '@/lib/time'

export function NextUpCard({ game, title = 'Next up', countdown = false }: { game: Game; title?: string; countdown?: boolean }) {
  const msToKickoff = new Date(game.date).getTime() - Date.now()
  const weatherSoon = game.state === 'pre' && msToKickoff > 0 && msToKickoff < 7 * MS.day
  return (
    <Card aria-label={title}>
      <div className="flex items-start gap-3">
        <TeamMark abbr={game.opponent.abbr} size="lg" />
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-2">
            {title} · {game.weekLabel}
          </p>
          <p className="mt-0.5 font-display text-2xl leading-tight font-bold uppercase">
            {vsAt(game)} {game.opponent.displayName}
          </p>
          <HomeAwayNote game={game} className="mt-0.5" />
          <KickoffLine game={game} className="mt-1" />
          <OddsHomeLine game={game} className="mt-1" />
          <KickoffWeatherLine eventId={weatherSoon ? game.id : undefined} className="mt-1" />
          <div className="mt-2">
            <NetworkChips networks={game.broadcasts.filter((b) => b.kind !== 'radio').map((b) => b.network)} />
          </div>
        </div>
      </div>
      {countdown ? <Countdown to={game.date} timeValid={game.timeValid} size="md" className="mt-4" /> : null}
      <div className="mt-2 flex justify-end">
        <Link to="/game/$gameId" params={{ gameId: game.id }} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-stripe hover:underline press-fade">
          Game details <ChevronRight aria-hidden="true" className="size-4" />
        </Link>
      </div>
    </Card>
  )
}
