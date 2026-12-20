import { Link } from '@tanstack/react-router'
import { ChevronRight, Trophy } from 'lucide-react'
import { Chip } from '@/components/ui/Chip'
import { Countdown } from '@/components/ui/Countdown'
import { TeamMark } from '@/components/ui/TeamMark'
import { isKickoffTBD } from '@/lib/season'
import type { Game, RecordSummary } from '@/lib/types'
import { HeroShell, NetworkChips } from './HeroShell'
import { KickoffLine } from './Kickoff'
import { OddsHomeLine } from '@/components/odds'
import { vsAt } from './util'
import { HomeAwayNote } from './HomeAwayNote'
import { Term } from '@/components/ui/Term'

export function RegularSeasonHero({ game, reason }: { game: Game | null; reason?: string }) {
  if (!game) {
    return (
      <HeroShell eyebrow="Next game" label="Next game">
        <p className="mt-4 font-display text-3xl font-black uppercase">No upcoming game listed yet</p>
        <p className="mt-1 text-sm text-ink-1">{reason ?? 'Check the full schedule for updates.'}</p>
      </HeroShell>
    )
  }
  const tbd = isKickoffTBD(game)
  return (
    <HeroShell
      eyebrow={reason === 'Bye week' ? 'Bye week · next game' : 'Next game'}
      label="Next game"
      aside={<Chip variant="info">{game.weekLabel}</Chip>}
    >
      <div className="mt-4 flex items-center gap-3">
        <TeamMark abbr={game.opponent.abbr} size="xl" />
        <div className="min-w-0">
          <p className="text-sm font-semibold text-ink-1 uppercase">
            <Term id="home-away">{game.isHome ? 'Home' : game.neutralSite ? 'Neutral site' : 'Away'}</Term> · {vsAt(game)}
          </p>
          <p className="font-display text-3xl leading-none font-black uppercase tracking-tight sm:text-4xl">{game.opponent.displayName}</p>
          {game.venue ? <p className="mt-1 truncate text-sm text-ink-2">{game.venue.name}{game.venue.city ? `, ${game.venue.city}` : ''}</p> : null}
          <HomeAwayNote game={game} className="mt-0.5" />
        </div>
      </div>
      <KickoffLine game={game} long className="mt-4" />
      <OddsHomeLine game={game} className="mt-1" />
      {tbd ? (
        <p className="mt-4 text-sm text-ink-1">Kickoff time not announced yet. The countdown starts once it is set.</p>
      ) : (
        <Countdown to={game.date} timeValid={game.timeValid} className="mt-5" />
      )}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <NetworkChips networks={game.broadcasts.filter((b) => b.kind !== 'radio').map((b) => b.network)} />
        <Link
          to="/game/$gameId"
          params={{ gameId: game.id }}
          className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-stripe hover:underline"
        >
          Game details <ChevronRight aria-hidden="true" className="size-4" />
        </Link>
      </div>
    </HeroShell>
  )
}

export function PlayoffPendingHero({ record }: { record: RecordSummary | null }) {
  return (
    <HeroShell eyebrow="Postseason" label="Playoffs">
      <div className="mt-4 flex items-center gap-3">
        <span className="inline-flex size-14 items-center justify-center rounded-card bg-bg-2 text-stripe">
          <Trophy aria-hidden="true" className="size-7" />
        </span>
        <div>
          <p className="font-display text-3xl leading-none font-black uppercase">Playoffs: matchup TBD</p>
          <p className="mt-1 text-sm text-ink-1">
            {record ? `Regular season ${record.summary}` : 'Regular season complete'}
            {record?.playoffSeed ? ` · AFC seed ${record.playoffSeed}` : ''}
          </p>
        </div>
      </div>
      <p className="mt-4 text-sm text-ink-1">The opponent, date and kickoff appear here once the league sets the bracket.</p>
    </HeroShell>
  )
}
