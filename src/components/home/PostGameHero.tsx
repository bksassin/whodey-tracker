import { Link } from '@tanstack/react-router'
import { ChevronRight } from 'lucide-react'
import { Chip } from '@/components/ui/Chip'
import { TeamMark } from '@/components/ui/TeamMark'
import { ScoreNumber } from '@/components/live/Scoreboard'
import type { Game, LiveGame, RecordSummary } from '@/lib/types'
import { HeroShell } from './HeroShell'
import { resultVariant, resultWord } from './util'

export function PostGameHero({ game, live, record }: { game: Game; live?: LiveGame; record: RecordSummary | null }) {
  const homeScore = live?.homeScore ?? game.homeScore
  const awayScore = live?.awayScore ?? game.awayScore
  let result = game.result
  if (!result && homeScore != null && awayScore != null) {
    const cin = game.isHome ? homeScore : awayScore
    const opp = game.isHome ? awayScore : homeScore
    result = cin > opp ? 'W' : cin < opp ? 'L' : 'T'
  }
  const ot = live?.overtime ?? game.overtime
  return (
    <HeroShell
      eyebrow="Final"
      label="Final score"
      aside={
        <>
          <Chip variant="final">{ot ? 'Final/OT' : 'Final'}</Chip>
          <Chip variant={resultVariant(result)} className="h-7 px-3 text-xs">
            {result ? `${result} · ${resultWord(result)}` : 'Final'}
          </Chip>
        </>
      }
    >
      <div className="mt-4 flex items-center gap-3 sm:gap-6">
        {[
          { t: game.away, s: awayScore },
          { t: game.home, s: homeScore },
        ].map(({ t, s }, i) => (
          <div key={t.id} className={i === 1 ? 'flex flex-1 flex-row-reverse items-center gap-3 text-right' : 'flex flex-1 items-center gap-3'}>
            <TeamMark abbr={t.abbr} size="lg" className="max-sm:hidden" />
            <div className="min-w-0">
              <p className="font-display text-xl leading-none font-bold uppercase">{t.abbr}</p>
              <p className="mt-1 truncate text-xs text-ink-2">{t.name}</p>
            </div>
            <ScoreNumber value={s} className={i === 1 ? 'mr-auto text-5xl sm:text-6xl' : 'ml-auto text-5xl sm:text-6xl'} />
          </div>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-ink-1">
          Bengals record: <span className="font-semibold text-ink-0 tabular">{record?.summary ?? '—'}</span>
          {record?.standingSummary ? ` · ${record.standingSummary}` : ''}
        </p>
        <Link to="/game/$gameId" params={{ gameId: game.id }} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-stripe hover:underline">
          Box score <ChevronRight aria-hidden="true" className="size-4" />
        </Link>
      </div>
    </HeroShell>
  )
}
