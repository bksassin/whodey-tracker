import { Countdown } from '@/components/ui/Countdown'
import { Chip } from '@/components/ui/Chip'
import type { Game, Schedule } from '@/lib/types'
import { HeroShell } from './HeroShell'
import { KickoffLine } from './Kickoff'
import { bengalsScore, completed, recordFromGames, resultVariant, vsAt } from './util'

export function OffseasonHero({ previous, next }: { previous: Schedule | undefined; next: Game | null }) {
  const rec = previous ? recordFromGames(previous) : null
  const games = completed(previous)
  const last = games[games.length - 1]
  const post = games.filter((g) => g.seasonType === 'post')
  const lastPost = post[post.length - 1]
  const finish = lastPost
    ? lastPost.result === 'W' && /super bowl/i.test(lastPost.weekLabel)
      ? 'Won the Super Bowl'
      : `${lastPost.result === 'W' ? 'Won' : 'Lost'} ${lastPost.weekLabel}`
    : previous && games.some((g) => g.seasonType === 'reg')
      ? 'Missed the playoffs'
      : null
  return (
    <HeroShell eyebrow="Offseason" label="Offseason" seed={31}>
      {previous && rec ? (
        <>
          <p className="mt-4 font-display text-4xl leading-none font-black uppercase tracking-tight sm:text-5xl">
            {previous.season}: <span className="text-stripe tabular">{rec.text}</span>
          </p>
          {finish ? <p className="mt-1 text-sm text-ink-1">{finish}</p> : null}
          {last ? (
            <p className="mt-3 flex flex-wrap items-center gap-2 text-sm text-ink-1">
              Last game: <Chip variant={resultVariant(last.result)}>{last.result ?? 'F'}</Chip>
              <span className="tabular text-ink-0">{bengalsScore(last)}</span> {vsAt(last)} {last.opponent.displayName}
            </p>
          ) : null}
        </>
      ) : (
        <p className="mt-4 text-sm text-ink-1">Last season's summary is not available right now.</p>
      )}
      <div className="mt-5 border-t border-line pt-4">
        {next ? (
          <>
            <p className="text-sm text-ink-1">
              Next game: {next.weekLabel} {vsAt(next)} <span className="text-ink-0">{next.opponent.displayName}</span>
            </p>
            <KickoffLine game={next} className="mt-1" />
            <Countdown to={next.date} timeValid={next.timeValid} size="md" className="mt-3" />
          </>
        ) : (
          <p className="font-display text-2xl font-bold uppercase">Next season schedule not announced yet</p>
        )}
      </div>
    </HeroShell>
  )
}
