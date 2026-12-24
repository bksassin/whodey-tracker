import { describe, expect, it } from 'vitest'
import { roadToPlayoffs } from './playoffs'
import { input2026, teamId } from './playoffs/__fixtures__/nflverse'
import { PLAYOFF_FORMAT, prizePlain, remainingGameNote, roadWhatThisMeans, standingsHowTo } from './plainStandings'
import type { RoadToPlayoffs } from './playoffs'
import { teamProfile } from './teams'

const CIN = teamProfile('4')

type Summary = Parameters<typeof roadWhatThisMeans>[0]
const base: Summary = {
  status: 'alive',
  seedIfEndedToday: 4,
  magic: { playoffs: 3, division: 4, bye: 7 },
  playoffStatus: 'alive',
  divisionStatus: 'alive',
  byeStatus: 'alive',
}

describe('roadWhatThisMeans', () => {
  it('explains a division-leading seed and the countdown numbers', () => {
    expect(roadWhatThisMeans(base, CIN)).toEqual([
      'The No. 4 seed is their place in the AFC playoff order; better seeds get more home games. Seeds 1 to 4 go to division leaders, so right now they lead the AFC North.',
      'Each big number below counts down to a goal. When it reaches zero, that goal is locked in.',
    ])
  })
  it('explains a wild-card seed', () => {
    expect(roadWhatThisMeans({ ...base, seedIfEndedToday: 6 }, CIN)[0]).toBe(
      'The No. 6 seed is their place in the AFC playoff order; better seeds get more home games. Seeds 5 to 7 are wild cards: the best teams that are not leading a division.',
    )
  })
  it('outside the top 7', () => {
    expect(roadWhatThisMeans({ ...base, seedIfEndedToday: null }, CIN)[0]).toBe('Only the top 7 AFC teams make the playoffs, and right now they’re not in that group.')
  })
  it('clinched and eliminated states; no countdown sentence when nothing is counting down', () => {
    const clinchedAll: Summary = { ...base, magic: { playoffs: null, division: null, bye: null }, playoffStatus: 'clinched', divisionStatus: 'clinched', byeStatus: 'clinched' }
    expect(roadWhatThisMeans({ ...clinchedAll, status: 'clinched-bye' }, CIN)).toEqual([
      'They’re the AFC’s No. 1 seed: they skip the first playoff week, and every AFC playoff game they play is at home.',
    ])
    expect(roadWhatThisMeans({ ...base, status: 'clinched-division', playoffStatus: 'clinched', divisionStatus: 'clinched', magic: { playoffs: null, division: null, bye: 2 } }, CIN)).toEqual([
      'They won the AFC North, so they’re in the playoffs and will host at least one playoff game.',
      'Each big number below counts down to a goal. When it reaches zero, that goal is locked in.',
    ])
    expect(roadWhatThisMeans({ ...base, status: 'clinched-playoffs', playoffStatus: 'clinched', magic: { playoffs: null, division: null, bye: null } }, CIN)).toEqual([
      'Clinched means locked in: they’re in the playoffs whatever happens in their last games.',
    ])
    const out: Summary = { ...base, status: 'eliminated', playoffStatus: 'eliminated', divisionStatus: 'eliminated', byeStatus: 'eliminated', magic: { playoffs: null, division: null, bye: null } }
    expect(roadWhatThisMeans(out, CIN)).toEqual(['They can no longer make the playoffs this season, even if they win every game left.'])
  })
  it('every prize has an everyday line', () => {
    expect(Object.keys(prizePlain(CIN)).sort()).toEqual(['bye', 'division', 'playoffs'])
    expect(PLAYOFF_FORMAT).toMatch(/4 division winners/)
  })
})

describe('remainingGameNote', () => {
  const road: Pick<RoadToPlayoffs, 'magic' | 'magicRival' | 'playoffStatus' | 'divisionStatus' | 'byeStatus'> = {
    magic: { playoffs: 3, division: 4, bye: 7 },
    magicRival: { playoffs: 'NE', division: 'CLE', bye: 'BUF' },
    playoffStatus: 'alive',
    divisionStatus: 'alive',
    byeStatus: 'alive',
  }
  it('a game against the magic-number rival counts double', () => {
    expect(remainingGameNote(road, CIN, 'CLE', 'Browns', true)).toBe('Big one: a win here counts double toward the AFC North, since it’s also a Browns loss.')
    expect(remainingGameNote({ ...road, magicRival: { playoffs: 'CLE', division: 'CLE', bye: 'BUF' } }, CIN, 'CLE', 'Browns', true)).toBe(
      'Big one: a win here counts double toward a playoff spot and the AFC North, since it’s also a Browns loss.',
    )
  })
  it('other division games while the title is open', () => {
    expect(remainingGameNote(road, CIN, 'BAL', 'Ravens', true)).toBe('Division game: these also decide ties for the AFC North title.')
    // Outside New to football: the counts-double note stays, the division explanation goes.
    expect(remainingGameNote(road, CIN, 'BAL', 'Ravens', true, false)).toBeNull()
    expect(remainingGameNote(road, CIN, 'CLE', 'Browns', true, false)).toBe('Big one: a win here counts double toward the AFC North, since it’s also a Browns loss.')
    expect(remainingGameNote({ ...road, divisionStatus: 'eliminated' }, CIN, 'BAL', 'Ravens', true)).toBeNull()
  })
  it('nothing for an ordinary game or a settled prize', () => {
    expect(remainingGameNote(road, CIN, 'CAR', 'Panthers', false)).toBeNull()
    expect(remainingGameNote({ ...road, divisionStatus: 'clinched', magic: { ...road.magic, division: null } }, CIN, 'CLE', 'Browns', true)).toBeNull()
  })
  it('real 2026 Week 15 data', () => {
    const r = roadToPlayoffs(input2026('CIN'))
    const notes = r.remaining.map((g) => remainingGameNote(r, CIN, g.opponentId, g.opponentId, [teamId('BAL'), teamId('CLE')].includes(g.opponentId)))
    expect(notes[0]).toBeNull() // Panthers
    expect(notes[2]).not.toBeNull() // Ravens: a division game
    expect(roadWhatThisMeans(r, CIN)[0]).toMatch(/^The No\. 4 seed/)
  })
})

describe('standingsHowTo', () => {
  const cin = { team: { name: 'Bengals' }, wins: 9, losses: 4, ties: 0, winPct: 9 / 13, streak: 'W2' }
  it('uses the Bengals row as the example', () => {
    const items = standingsHowTo({ example: cin, odds: true })
    expect(items.map((i) => i.label)).toEqual(['W-L-T', 'Pct', 'Div', 'Conf', 'Strk', 'PF / PA', 'Playoff %', 'Seed'])
    expect(items[0]!.meaning).toBe('Wins, losses and ties. Bengals 9-4-0: 9 wins, 4 losses, no ties.')
    expect(items[1]!.meaning).toBe('Share of games won (a tie counts as half). .692 means about 69%.')
    expect(items[4]!.meaning).toBe('Current run in a row: W2 means they won their last two.')
  })
  it('falls back without an example, singular streaks, no odds column', () => {
    const items = standingsHowTo({ example: null, odds: false })
    expect(items.map((i) => i.label)).not.toContain('Playoff %')
    expect(items[0]!.meaning).toBe('Wins, losses and ties.')
    expect(standingsHowTo({ example: { ...cin, streak: 'L1', ties: 1 }, odds: false })[4]!.meaning).toBe('Current run in a row: L1 means they lost their last game.')
    expect(standingsHowTo({ example: { ...cin, ties: 1 }, odds: false })[0]!.meaning).toMatch(/1 tie\.$/)
  })
  it('compact list for the league grid', () => {
    expect(standingsHowTo({ example: cin, odds: true, compact: true }).map((i) => i.label)).toEqual(['Record', 'Playoff chance'])
  })
})
