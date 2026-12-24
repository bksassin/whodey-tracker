import { RightRail } from '@/components/layout/RightRail'
import { HomeLiveHero } from '@/components/home/HomeLiveHero'
import type { FreshnessStatus } from '@/components/ui/FreshnessIndicator'
import { useRef } from 'react'
import type { LiveGame } from '@/lib/types'
import { MiniScoreBar, useScrolledPast } from './MiniScoreBar'
import { DriveList } from './DriveList'
import { GameStory } from './GameStory'
import { Leaders } from './Leaders'
import { LineScore } from './LineScore'
import { PlayerStats } from './PlayerStats'
import { ScoringPlays } from './ScoringPlays'
import { TeamStats } from './TeamStats'
import { WinProbability } from './WinProbability'

/** Everything for one game: hero, timelines, box score. LineScore + Leaders go to the right rail at xl. */
export function FullGame({ live, fetchedAt, freshness, staleAfterSec }: { live: LiveGame; fetchedAt: string | null; freshness: FreshnessStatus; staleAfterSec?: number }) {
  const heroRef = useRef<HTMLDivElement>(null)
  const isIn = live.state === 'in'
  const past = useScrolledPast(heroRef, isIn)
  return (
    <div className="space-y-4">
      {isIn ? (
        // Zero-height sticky anchor under the app header; the bar overlays content (no layout shift).
        <div className="sticky top-[calc(56px+env(safe-area-inset-top))] z-20 -mx-4 mb-0 h-0 lg:mx-0">
          <MiniScoreBar live={live} visible={past} target={heroRef} className="absolute inset-x-0 top-0" />
        </div>
      ) : null}
      <div ref={heroRef} className="scroll-mt-[calc(56px+env(safe-area-inset-top)+16px)]">
        <HomeLiveHero live={live} fetchedAt={fetchedAt} freshness={freshness} staleAfterSec={staleAfterSec} showLink={false} />
      </div>
      <GameStory live={live} />
      {isIn ? <WinProbability live={live} /> : null}
      <div className="space-y-4 xl:hidden">
        <LineScore live={live} />
      </div>
      <ScoringPlays live={live} />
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
