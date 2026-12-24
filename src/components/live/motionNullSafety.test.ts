// Live screens with the new motion (rolling scores, win-chance slide, score haptic) must render
// from any feed shape: missing scores, NaN, missing teams, no win probability.
import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { LiveScorePanel } from '@/components/home/LiveScorePanel'
import { AnimatedNumber } from '@/components/ui/AnimatedNumber'
import { matchupFills } from '@/lib/teamColors'
import type { LiveGame, TeamRef } from '@/lib/types'
import { ScoreNumber, withTeams } from './Scoreboard'
import { WinProbability } from './WinProbability'

const CIN: TeamRef = { id: '4', abbr: 'CIN', name: 'Bengals', location: 'Cincinnati', displayName: 'Cincinnati Bengals' }
const KC: TeamRef = { id: '12', abbr: 'KC', name: 'Chiefs', location: 'Kansas City', displayName: 'Kansas City Chiefs' }

function game(patch: Partial<Record<keyof LiveGame, unknown>> = {}): LiveGame {
  return {
    gameId: '401',
    state: 'in',
    status: 'in',
    statusDetail: 'Q2 4:12',
    period: 2,
    clock: '4:12',
    home: CIN,
    away: KC,
    homeScore: 17,
    awayScore: 10,
    homeLinescores: [],
    awayLinescores: [],
    homeRecord: '9-5',
    awayRecord: '11-3',
    situation: null,
    scoringPlays: [],
    drives: [],
    teamStats: [],
    playerStats: [],
    leaders: [],
    winProbabilityHome: 0.64,
    venue: null,
    broadcasts: [],
    attendance: null,
    overtime: false,
    lastUpdatedUpstream: null,
    fetchedAt: '2026-12-20T18:00:00Z',
    ...patch,
  } as LiveGame
}

const panel = (g: LiveGame) => {
  const live = withTeams(g)
  return renderToStaticMarkup(createElement(LiveScorePanel, { live, fills: matchupFills(live.away.abbr, live.home.abbr, 'CIN') }))
}

describe('LiveScorePanel with rolling scores', () => {
  it('renders the exact scores on first render', () => {
    const h = panel(game())
    expect(h).toContain('>17<')
    expect(h).toContain('>10<')
  })
  it('shows a dash for missing or junk scores, never NaN', () => {
    for (const bad of [null, undefined, Number.NaN, Infinity]) {
      const h = panel(game({ homeScore: bad, awayScore: bad }))
      expect(h).not.toContain('NaN')
      expect(h).not.toContain('Infinity')
      expect(h).toContain('–')
    }
  })
  it('survives missing team refs', () => {
    expect(() => panel(game({ home: undefined, away: null }))).not.toThrow()
  })
})

describe('ScoreNumber', () => {
  it('renders the value, or a dash', () => {
    expect(renderToStaticMarkup(createElement(ScoreNumber, { value: 24 }))).toContain('>24<')
    expect(renderToStaticMarkup(createElement(ScoreNumber, { value: 0 }))).toContain('>0<')
    expect(renderToStaticMarkup(createElement(ScoreNumber, { value: null }))).toContain('–')
    expect(renderToStaticMarkup(createElement(ScoreNumber, { value: Number.NaN }))).toContain('–')
  })
})

describe('WinProbability bar', () => {
  it('renders the exact percent labels and a transform-positioned edge', () => {
    const live = game()
    const h = renderToStaticMarkup(createElement(WinProbability, { live, compact: true, colors: { homeId: CIN.id, home: '#FB4F14', away: '#E31837' } }))
    expect(h).toContain('64%')
    expect(h).toContain('36%')
    expect(h).toContain('translateX(-36%)')
    expect(h).toContain('translateX(64%)')
  })
  it('handles extremes and a missing model', () => {
    expect(renderToStaticMarkup(createElement(WinProbability, { live: game({ winProbabilityHome: 0.999 }) }))).toContain('&gt;99%')
    expect(renderToStaticMarkup(createElement(WinProbability, { live: game({ winProbabilityHome: null }) }))).toBe('')
    expect(renderToStaticMarkup(createElement(WinProbability, { live: game({ winProbabilityHome: Number.NaN }) }))).toBe('')
  })
})

describe('AnimatedNumber', () => {
  it('formats the value and falls back when missing', () => {
    expect(renderToStaticMarkup(createElement(AnimatedNumber, { value: 87.4, format: (n: number) => `${Math.round(n)}%` }))).toContain('87%')
    expect(renderToStaticMarkup(createElement(AnimatedNumber, { value: undefined, fallback: '—' }))).toContain('—')
    expect(renderToStaticMarkup(createElement(AnimatedNumber, { value: Number.NaN }))).toContain('–')
  })
})
