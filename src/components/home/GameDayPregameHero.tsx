import { Link } from '@tanstack/react-router'
import { ChevronRight, MapPin } from 'lucide-react'
import { Chip } from '@/components/ui/Chip'
import { Countdown } from '@/components/ui/Countdown'
import { TeamMark } from '@/components/ui/TeamMark'
import { isKickoffTBD } from '@/lib/season'
import type { Game, LiveGame, RecordSummary, TeamRef } from '@/lib/types'
import { HeroShell, NetworkChips } from './HeroShell'
import { KickoffLine } from './Kickoff'
import { OddsHomeLine } from '@/components/odds'
import { PregameTeaser } from '@/components/live/PregameCard'

function Side({ team, record, tag }: { team: TeamRef; record: string | null; tag: string }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col items-center text-center">
      <TeamMark abbr={team.abbr} size="xl" />
      <p className="mt-2 font-display text-xl leading-none font-bold uppercase">{team.name}</p>
      <p className="mt-1 text-xs text-ink-2 tabular">
        {tag}
        {record ? ` · ${record}` : ''}
      </p>
    </div>
  )
}

export function GameDayPregameHero({ game, live, record }: { game: Game; live?: LiveGame; record: RecordSummary | null }) {
  const cinRecord = record?.summary ?? null
  const homeRecord = live?.homeRecord ?? (game.isHome ? cinRecord : null)
  const awayRecord = live?.awayRecord ?? (!game.isHome ? cinRecord : null)
  const tbd = isKickoffTBD(game)
  return (
    <HeroShell eyebrow="Game day" label="Today's game" aside={<Chip variant="info">{game.weekLabel}</Chip>} seed={23}>
      <div className="mt-5 flex items-start justify-between gap-2">
        <Side team={game.away} record={awayRecord} tag="Away" />
        <span className="mt-6 font-display text-2xl font-bold text-ink-2" aria-label="at">@</span>
        <Side team={game.home} record={homeRecord} tag="Home" />
      </div>
      {game.venue ? (
        <p className="mt-4 flex items-center justify-center gap-1.5 text-sm text-ink-1">
          <MapPin aria-hidden="true" className="size-4 text-ink-2" />
          {game.venue.name}
          {game.venue.city ? `, ${game.venue.city}${game.venue.state ? `, ${game.venue.state}` : ''}` : ''}
        </p>
      ) : null}
      <div className="mt-5 flex flex-col items-center">
        {tbd ? (
          <p className="text-sm text-ink-1">Kickoff time not announced yet.</p>
        ) : (
          <Countdown to={game.date} timeValid={game.timeValid} />
        )}
        <KickoffLine game={game} className="mt-3 justify-center" />
        <OddsHomeLine game={game} className="mt-1 text-center" />
        <PregameTeaser eventId={game.id} home={game.home} away={game.away} />
        <div className="mt-3">
          <NetworkChips networks={game.broadcasts.filter((b) => b.kind !== 'radio').map((b) => b.network)} />
        </div>
      </div>
      <div className="mt-3 flex justify-end">
        <Link to="/game-center" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-stripe hover:underline">
          Game Center <ChevronRight aria-hidden="true" className="size-4" />
        </Link>
      </div>
    </HeroShell>
  )
}
