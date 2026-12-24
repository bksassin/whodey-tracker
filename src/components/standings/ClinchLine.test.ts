import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { withOfficialStatus } from '@/hooks/useRoadToPlayoffs'
import type { RoadToPlayoffs, Scenario } from '@/lib/playoffs'
import { ClinchLine } from './RoadToPlayoffs'

const s = (certain: boolean, ...texts: string[]) =>
  ({ outcome: 'playoffs', certain, conditions: texts.map((text) => ({ gameId: text, needs: 'homeWin', text })) }) as Scenario
const text = (list: Scenario[]) =>
  renderToStaticMarkup(createElement(ClinchLine, { prize: ' a playoff spot', list })).replace(/<span class="mt[^>]*>/g, ' | ').replace(/<[^>]+>/g, '')

describe('ClinchLine', () => {
  it('keeps results that need a tiebreaker out of the main sentence', () => {
    expect(text([s(true, 'Bears win or tie vs Packers'), s(false, 'Bears lose vs Packers')])).toBe(
      'Clinch a playoff spot if Bears win or tie vs Packers | Also possible, if tiebreakers go their way: Bears lose vs Packers.',
    )
  })
  it('separates several ways in, and joins results needed together', () => {
    expect(text([s(true, 'Bears win vs Packers'), s(true, 'Bears tie vs Packers', 'Lions lose at Vikings')])).toBe(
      'Clinch a playoff spot if Bears win vs Packers, or Bears tie vs Packers and Lions lose at Vikings',
    )
  })
  it('says so when every way in needs a tiebreaker', () => {
    expect(text([s(false, 'Bears win vs Packers')])).toBe('Clinch a playoff spot if Bears win vs Packers | Tiebreakers would have to go their way too.')
  })
  it('spells out only the two simplest tiebreaker mixes', () => {
    expect(text([s(true, 'A'), s(false, 'B', 'C', 'D'), s(false, 'E'), s(false, 'F', 'G')])).toBe(
      'Clinch a playoff spot if A | Also possible, if tiebreakers go their way: E, or F and G, or other mixes of results.',
    )
  })
})

describe('withOfficialStatus', () => {
  const road = {
    status: 'alive', playoffStatus: 'alive', divisionStatus: 'alive', byeStatus: 'alive',
    magic: { playoffs: 5, division: 6, bye: 7 }, rootFor: [{}],
    thisWeek: { canClinchPlayoffs: true, canClinchDivision: true, canClinchBye: false, canBeEliminated: true, scenarios: [s(true, 'A'), { ...s(true, 'B'), outcome: 'division' }], gamesConsidered: [] },
  } as unknown as RoadToPlayoffs

  it('leaves the engine alone without a letter', () => {
    expect(withOfficialStatus(road, null)).toBe(road)
  })
  it('eliminated: nothing left to clinch, count down or root for', () => {
    expect(withOfficialStatus(road, 'e')).toMatchObject({
      status: 'eliminated', playoffStatus: 'eliminated', magic: { playoffs: null, division: null, bye: null }, rootFor: [],
      thisWeek: { canBeEliminated: false, scenarios: [] },
    })
  })
  it('a clinched spot keeps the division race open', () => {
    const r = withOfficialStatus(road, 'x')
    expect(r).toMatchObject({ status: 'clinched-playoffs', playoffStatus: 'clinched', divisionStatus: 'alive', magic: { playoffs: null, division: 6 } })
    expect(r.thisWeek.scenarios.map((x) => x.outcome)).toEqual(['division'])
  })
  it('never downgrades what the engine has proven', () => {
    const won = { ...road, status: 'clinched-division', playoffStatus: 'clinched', divisionStatus: 'clinched' } as RoadToPlayoffs
    expect(withOfficialStatus(won, 'x')).toMatchObject({ status: 'clinched-division', divisionStatus: 'clinched' })
  })
})
