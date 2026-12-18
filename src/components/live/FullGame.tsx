import { RightRail } from '@/components/layout/RightRail'
import { LiveHero } from '@/components/home/LiveHero'
import type { FreshnessStatus } from '@/components/ui/FreshnessIndicator'
import type { LiveGame } from '@/lib/types'
import { DriveList } from './DriveList'
import { Leaders } from './Leaders'
import { LineScore } from './LineScore'
import { PlayerStats } from './PlayerStats'
import { ScoringPlays } from './ScoringPlays'
import { TeamStats } from './TeamStats'
import { WinProbability } from './WinProbability'

/** Everything for one game: hero, timelines, box score. LineScore + Leaders go to the right rail at xl. */
export function FullGame({ live, fetchedAt, freshness, staleAfterSec }: { live: LiveGame; fetchedAt: string | null; freshness: FreshnessStatus; staleAfterSec?: number }) {
  return (
    <div className="space-y-4">
      <LiveHero live={live} fetchedAt={fetchedAt} freshness={freshness} staleAfterSec={staleAfterSec} showLink={false} />
      <div className="space-y-4 xl:hidden">
        <LineScore live={live} />
      </div>
      <ScoringPlays live={live} />
      <WinProbability live={live} />
      <div className="xl:hidden">
        <Leaders live={live} />
      </div>
      <DriveList live={live} />
      <TeamStats live={live} />
      <PlayerStats live={live} />
      <RightRail>
        <LineScore live={live} />
        <Leaders live={live} />
      </RightRail>
    </div>
  )
}
