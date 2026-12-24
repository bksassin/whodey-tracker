import { TeamLogo } from '@/components/ui/TeamLogo'
import { Link } from '@tanstack/react-router'
import { ChevronRight } from 'lucide-react'
import { Chip } from '@/components/ui/Chip'
import { TeamMark } from '@/components/ui/TeamMark'
import { ScoreNumber } from '@/components/live/Scoreboard'
import { cn } from '@/lib/cn'
import { useMyTeam } from '@/hooks/useMyTeam'
import type { Game, LiveGame, RecordSummary } from '@/lib/types'
import { HeroShell } from './HeroShell'
import { TeamPath } from './TeamPath'
import { resultVariant, resultWord } from './util'
import { loserSide } from '@/components/live/field'
import { WinMark } from '@/components/ui/ScorePair'

export function PostGameHero({ game, live, record }: { game: Game; live?: LiveGame; record: RecordSummary | null }) {
  const { team } = useMyTeam()
  const homeScore = live?.homeScore ?? game.homeScore
  const awayScore = live?.awayScore ?? game.awayScore
  let result = game.result
  if (!result && homeScore != null && awayScore != null) {
    const cin = game.isHome ? homeScore : awayScore
    const opp = game.isHome ? awayScore : homeScore
    result = cin > opp ? 'W' : cin < opp ? 'L' : 'T'
  }
  const ot = live?.overtime ?? game.overtime
  const loser = loserSide({ state: 'post', homeScore, awayScore })
  return (
    <HeroShell
      eyebrow={`${ot ? 'Final/OT' : 'Final'} · ${game.weekLabel}`}
      label="Final score"
      aside={
        <>
          <Chip variant={resultVariant(result)} className="h-7 px-3 text-xs">
            {result ? `${result} · ${resultWord(result)}` : 'Final'}
          </Chip>
        </>
      }
    >
      <div className="mt-4 flex items-center gap-3 sm:gap-6">
        {[
          { t: game.away, s: awayScore, dim: loser === 'away' },
          { t: game.home, s: homeScore, dim: loser === 'home' },
        ].map(({ t, s, dim }, i) => (
          <div key={t.id} className={i === 1 ? 'flex flex-1 flex-row-reverse items-center gap-3 text-right' : 'flex flex-1 items-center gap-3'}>
            <TeamMark abbr={t.abbr} size="lg" className="max-sm:hidden" />
            <div className="min-w-0">
              <TeamLogo abbr={t.abbr} size={44} className="mb-1.5 sm:hidden" />
              <p className="font-display text-xl leading-none font-bold uppercase">{t.abbr}</p>
              <p className="mt-1 truncate text-xs text-ink-2">{t.name}</p>
            </div>
            <ScoreNumber value={s} className={cn(i === 1 ? 'mr-auto text-5xl sm:text-6xl' : 'ml-auto text-5xl sm:text-6xl', dim && 'text-ink-2')} />
            {loser && !dim ? <WinMark side={i === 0 ? 'left' : 'right'} label={`${t.abbr} won`} /> : null}
          </div>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-ink-1">
          {team.name} record: <span className="font-semibold text-ink-0 tabular">{record?.summary ?? '—'}</span>
          {record?.standingSummary ? ` · ${record.standingSummary}` : ''}
        </p>
        <Link to="/game/$gameId" params={{ gameId: game.id }} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-stripe hover:underline press-fade">
          Box score <ChevronRight aria-hidden="true" className="size-4" />
        </Link>
      </div>
      <TeamPath />
    </HeroShell>
  )
}
