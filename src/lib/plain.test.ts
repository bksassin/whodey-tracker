import { describe, expect, it } from 'vitest'
import type { LiveGame, Situation, TeamRef } from './types'
import {
  clockSeconds,
  columnLegend,
  liveStatusSentence,
  ordinal,
  parsePenalty,
  periodWords,
  plainDownDistance,
  plainDownText,
  plainDriveResult,
  plainFieldPosition,
  plainPlay,
  plainAtsRecord,
  plainHomeAway,
  plainOddsResult,
  plainOddsSentence,
  plainOuRecord,
  plainPossession,
  plainScoringPlay,
  plainStatLabel,
  possessive,
  scoringPoints,
  yardsToScore,
} from './plain'
import { GLOSSARY, LINE_SPOTS, PENALTIES, POSITIONS, penaltyByName } from './glossary'
import redzone from '../../fixtures/gameday-live-q2-redzone/live.json'
import finalOt from '../../fixtures/gameday-final-ot/live.json'
import halftime from '../../fixtures/gameday-live-halftime/live.json'

const CIN: TeamRef = { id: '4', abbr: 'CIN', name: 'Bengals', location: 'Cincinnati', displayName: 'Cincinnati Bengals' }
const KC: TeamRef = { id: '12', abbr: 'KC', name: 'Chiefs', location: 'Kansas City', displayName: 'Kansas City Chiefs' }
const BAL: TeamRef = { id: '33', abbr: 'BAL', name: 'Ravens', location: 'Baltimore', displayName: 'Baltimore Ravens' }

function sit(over: Partial<Situation> = {}): Situation {
  return {
    possessionTeamId: null,
    down: null,
    distance: null,
    yardLine: null,
    yardsToEndzone: null,
    downDistanceText: null,
    possessionText: null,
    isRedZone: false,
    homeTimeouts: 3,
    awayTimeouts: 3,
    lastPlayText: null,
    ...over,
  }
}

type StatusGame = Parameters<typeof liveStatusSentence>[0]
function game(over: Partial<StatusGame> = {}): StatusGame {
  return {
    state: 'in',
    status: 'in_progress',
    period: 3,
    clock: '8:12',
    home: CIN,
    away: KC,
    homeScore: 17,
    awayScore: 10,
    situation: null,
    overtime: false,
    ...over,
  }
}

describe('small helpers', () => {
  it('ordinal', () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22].map(ordinal)).toEqual(['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd'])
  })
  it('periodWords', () => {
    expect(periodWords(1)).toBe('1st quarter')
    expect(periodWords(4)).toBe('4th quarter')
    expect(periodWords(5)).toBe('overtime')
    expect(periodWords(6)).toBe('2nd overtime')
  })
  it('clockSeconds', () => {
    expect(clockSeconds('2:00')).toBe(120)
    expect(clockSeconds('12:34')).toBe(754)
    expect(clockSeconds('0:45')).toBe(45)
    expect(clockSeconds('')).toBeNull()
    expect(clockSeconds(null)).toBeNull()
  })
  it('possessive', () => {
    expect(possessive('Chiefs')).toBe('Chiefs’')
    expect(possessive('Team')).toBe('Team’s')
  })
})

describe('plainDownDistance', () => {
  it('3rd down says how many yards for a fresh set', () => {
    const d = plainDownDistance({ down: 3, distance: 7, downDistanceText: '3rd & 7 at CIN 35', yardsToEndzone: 65 })!
    expect(d.headline).toBe('3rd down: 7 yards to go')
    expect(d.hint).toBe('Needs 7 more yards for a fresh set of downs. Come up short and they usually punt or kick.')
    expect(d.goalToGo).toBe(false)
  })
  it('1st and 2nd down', () => {
    expect(plainDownDistance({ down: 1, distance: 10 })!.headline).toBe('1st down: 10 yards to go')
    expect(plainDownDistance({ down: 1, distance: 10 })!.hint).toBe('A fresh set of downs: 4 tries to gain 10 yards.')
    expect(plainDownDistance({ down: 2, distance: 1 })!.headline).toBe('2nd down: 1 yard to go')
    expect(plainDownDistance({ down: 2, distance: 1 })!.hint).toBe('Needs 1 more yard for a fresh set of downs.')
  })
  it('4th down: punt territory, field goal range, unknown spot', () => {
    expect(plainDownDistance({ down: 4, distance: 6, yardsToEndzone: 73 })!.hint).toMatch(/^Last try before they usually punt\./)
    expect(plainDownDistance({ down: 4, distance: 3, yardsToEndzone: 28 })!.hint).toBe('Last try. From here teams usually kick a field goal, or go for it.')
    expect(plainDownDistance({ down: 4, distance: 3 })!.hint).toBe('Last try before they usually punt or kick.')
  })
  it('goal to go uses yards from a touchdown', () => {
    const d = plainDownDistance({ down: 1, distance: 1, downDistanceText: '1st & Goal at KC 1', yardsToEndzone: 1 })!
    expect(d.headline).toBe('1st down: 1 yard from a touchdown')
    expect(d.goalToGo).toBe(true)
    expect(d.hint).toBe('Right by the end zone: 4 tries to score a touchdown.')
    expect(plainDownDistance({ down: 4, distance: 3, downDistanceText: '4th & Goal at KC 3', yardsToEndzone: 3 })!.hint).toBe('Last try: go for the touchdown or kick a field goal for 3.')
    expect(plainDownDistance({ down: 3, distance: 8, downDistanceText: '3rd & Goal', yardsToEndzone: null })!.headline).toBe('3rd down: goal to go')
  })
  it('goal to go is inferred when the distance reaches the goal line', () => {
    expect(plainDownDistance({ down: 2, distance: 6, yardsToEndzone: 6 })!.goalToGo).toBe(true)
  })
  it('inches', () => {
    expect(plainDownDistance({ down: 3, distance: 0, downDistanceText: '3rd & Inches at KC 40', yardsToEndzone: 40 })!.headline).toBe('3rd down: inches to go')
  })
  it('null without a valid down', () => {
    expect(plainDownDistance({ down: null, distance: 10 })).toBeNull()
    expect(plainDownDistance({ down: 5, distance: 10 })).toBeNull()
  })
})

describe('plainDownText', () => {
  it('rewrites ESPN down text', () => {
    expect(plainDownText('3rd & 4 at KC 41')).toBe('3rd down, 4 to go · at KC 41')
    expect(plainDownText('1st & Goal at KC 1')).toBe('1st down, goal to go · at KC 1')
    expect(plainDownText('2nd & 10')).toBe('2nd down, 10 to go')
  })
  it('leaves unknown text alone', () => {
    expect(plainDownText('Kickoff')).toBe('Kickoff')
    expect(plainDownText(null)).toBeNull()
  })
})

describe('field position', () => {
  it('own half, midfield, their half, red zone', () => {
    expect(plainFieldPosition(65, 'Chiefs')).toBe('at their own 35, 65 yards from the end zone')
    expect(plainFieldPosition(50, 'Chiefs')).toBe('at midfield, 50 yards from the end zone')
    expect(plainFieldPosition(40, 'Chiefs')).toBe('on the Chiefs’ side, 40 yards from the end zone')
    expect(plainFieldPosition(15, 'Chiefs')).toBe('in the red zone, 15 yards from the end zone')
    expect(plainFieldPosition(1, 'Chiefs')).toBe('in the red zone, 1 yard from the end zone')
    expect(plainFieldPosition(0, 'Chiefs')).toBeNull()
  })
  it('yardsToScore prefers ESPN, then reads the spot', () => {
    expect(yardsToScore(sit({ yardsToEndzone: 22, possessionText: 'KC 40' }), CIN)).toBe(22)
    expect(yardsToScore(sit({ possessionText: 'KC 40' }), CIN)).toBe(40)
    expect(yardsToScore(sit({ possessionText: 'CIN 35' }), CIN)).toBe(65)
    expect(yardsToScore(sit({ possessionText: '50' }), CIN)).toBe(50)
    expect(yardsToScore(sit({ downDistanceText: '3rd & 7 at CIN 35' }), CIN)).toBe(65)
    expect(yardsToScore(sit({}), CIN)).toBeNull()
  })
  it('plainPossession names the team and the spot', () => {
    const live = { state: 'in' as const, home: CIN, away: KC, situation: sit({ possessionTeamId: '4', yardsToEndzone: 65 }) }
    expect(plainPossession(live)).toBe('Bengals have the ball at their own 35, 65 yards from the end zone.')
    expect(plainPossession({ ...live, situation: sit({ possessionTeamId: '12', yardsToEndzone: 40 }) })).toBe('Chiefs have the ball on the Bengals’ side, 40 yards from the end zone.')
    expect(plainPossession({ ...live, situation: sit({ possessionTeamId: '12' }) })).toBe('Chiefs have the ball.')
    expect(plainPossession({ ...live, situation: sit({}) })).toBeNull()
    expect(plainPossession({ ...live, state: 'post' })).toBeNull()
  })
  it('works on the red-zone fixture', () => {
    expect(plainPossession(redzone as unknown as LiveGame)).toBe('Bengals have the ball in the red zone, 1 yard from the end zone.')
  })
})

describe('liveStatusSentence', () => {
  it('lead with the ball', () => {
    expect(liveStatusSentence(game({ situation: sit({ possessionTeamId: '4' }) }), '4')).toBe('Bengals lead by 7 in the 3rd quarter and have the ball.')
  })
  it('trail late in the 4th, other team has the ball', () => {
    expect(liveStatusSentence(game({ period: 4, clock: '2:00', homeScore: 20, awayScore: 23, situation: sit({ possessionTeamId: '12' }) }), '4')).toBe(
      'Bengals trail by 3 with 2:00 left in the 4th. Chiefs have the ball.',
    )
  })
  it('trail late in the 4th, no possession known', () => {
    expect(liveStatusSentence(game({ period: 4, clock: '2:00', homeScore: 20, awayScore: 23 }), '4')).toBe('Bengals trail by 3 with 2:00 left in the 4th.')
  })
  it('early 4th still says the quarter', () => {
    expect(liveStatusSentence(game({ period: 4, clock: '9:00' }), '4')).toBe('Bengals lead by 7 in the 4th quarter.')
  })
  it('end of the first half', () => {
    expect(liveStatusSentence(game({ period: 2, clock: '1:30' }), '4')).toBe('Bengals lead by 7 with 1:30 left before halftime.')
  })
  it('tied at halftime (status), and from the halftime fixture', () => {
    expect(liveStatusSentence(game({ status: 'halftime', period: 2, clock: '0:00', homeScore: 10, awayScore: 10 }), '4')).toBe('Tied at halftime.')
    expect(liveStatusSentence(halftime as unknown as LiveGame, '4')).toBe('Bengals lead by 7 at halftime.')
  })
  it('tie with the ball names the team', () => {
    expect(liveStatusSentence(game({ period: 2, clock: '9:00', homeScore: 3, awayScore: 3, situation: sit({ possessionTeamId: '4' }) }), '4')).toBe('Tied in the 2nd quarter. Bengals have the ball.')
  })
  it('no score yet', () => {
    expect(liveStatusSentence(game({ period: 1, clock: '12:00', homeScore: 0, awayScore: 0 }), '4')).toBe('No score yet in the 1st quarter.')
  })
  it('end of a quarter, and end of regulation tied', () => {
    expect(liveStatusSentence(game({ status: 'end_period', period: 1 }), '4')).toBe('Bengals lead by 7 at the end of the 1st quarter.')
    expect(liveStatusSentence(game({ status: 'end_period', period: 2 }), '4')).toBe('Bengals lead by 7 at halftime.')
    expect(liveStatusSentence(game({ status: 'end_period', period: 4, homeScore: 24, awayScore: 24 }), '4')).toBe('Tied after four quarters, with overtime next.')
  })
  it('overtime clock', () => {
    expect(liveStatusSentence(game({ period: 5, clock: '6:10', homeScore: 27, awayScore: 24 }), '4')).toBe('Bengals lead by 3 with 6:10 left in overtime.')
  })
  it('delayed', () => {
    expect(liveStatusSentence(game({ status: 'delayed' }), '4')).toBe('Play is paused for a delay. Bengals lead by 7 in the 3rd quarter.')
  })
  it('Bengals away are still the subject', () => {
    expect(liveStatusSentence(game({ home: KC, away: CIN, homeScore: 14, awayScore: 21 }), '4')).toBe('Bengals lead by 7 in the 3rd quarter.')
  })
  it('a game without the Bengals is told from the leader', () => {
    expect(liveStatusSentence(game({ home: KC, away: BAL, homeScore: 14, awayScore: 21 }), '4')).toBe('Ravens lead by 7 in the 3rd quarter.')
  })
  it('finals', () => {
    expect(liveStatusSentence(game({ state: 'post', status: 'final', homeScore: 30, awayScore: 27, overtime: true }), '4')).toBe('Bengals won by 3 in overtime.')
    expect(liveStatusSentence(game({ state: 'post', status: 'final', homeScore: 10, awayScore: 17 }), '4')).toBe('Bengals lost by 7.')
    expect(liveStatusSentence(game({ state: 'post', status: 'final', homeScore: 20, awayScore: 20, overtime: true }), '4')).toBe('Final: tied 20–20 after overtime.')
    expect(liveStatusSentence(finalOt as unknown as LiveGame, '4')).toMatch(/^Bengals (won|lost) by \d+ in overtime\.$/)
  })
  it('nothing before kickoff or for postponed games', () => {
    expect(liveStatusSentence(game({ state: 'pre', status: 'scheduled' }), '4')).toBeNull()
    expect(liveStatusSentence(game({ status: 'postponed' }), '4')).toBeNull()
  })
})

describe('parsePenalty', () => {
  it('reads team, name, yards, no play', () => {
    expect(parsePenalty('(Shotgun) PENALTY on KC-K.Fulton, Defensive Pass Interference, 15 yards, enforced at KC 16 - No Play.')).toEqual({
      team: 'KC',
      name: 'Defensive Pass Interference',
      yards: 15,
      declined: false,
      offsetting: false,
      noPlay: true,
    })
  })
  it('team-only penalties', () => {
    expect(parsePenalty('PENALTY on CIN, Delay of Game, 5 yards, enforced at KC 48 - No Play.')).toMatchObject({ team: 'CIN', name: 'Delay of Game', yards: 5 })
  })
  it('declined and offsetting', () => {
    expect(parsePenalty('J.Burrow pass short left to J.Chase for 8 yards. PENALTY on KC-C.Jones, Defensive Offside, declined.')).toMatchObject({
      team: 'KC',
      name: 'Defensive Offside',
      yards: null,
      declined: true,
      noPlay: false,
    })
    expect(parsePenalty('Penalties offset. No Play.')).toMatchObject({ offsetting: true, team: null })
  })
  it('null without a penalty', () => {
    expect(parsePenalty('C.Brown left end to KC 41 for 1 yard.')).toBeNull()
  })
})

const teams = [CIN, KC]

describe('plainPlay', () => {
  it('touchdown with the extra point', () => {
    const p = plainPlay({ type: 'Rushing Touchdown', text: 'C.Brown up the middle for 1 yard, TOUCHDOWN. E.McPherson extra point is GOOD, Center-W.Wagner.', scoringPlay: true })!
    expect(p).toMatchObject({ kind: 'touchdown', label: 'Touchdown', points: '+6', tone: 'score', term: 'touchdown' })
    expect(p.line).toBe('+6 for the touchdown and +1 for the extra point.')
  })
  it('touchdown, extra point missed / two-point / no try yet', () => {
    expect(plainPlay({ type: 'Passing Touchdown', text: 'pass for 38 yards, TOUCHDOWN. J.Tucker extra point is No Good, Wide Right.' })!.line).toBe('+6 for the touchdown; the extra point was missed.')
    expect(plainPlay({ type: 'Passing Touchdown', text: 'TOUCHDOWN. TWO-POINT CONVERSION ATTEMPT. J.Burrow pass to J.Chase is complete. ATTEMPT SUCCEEDS.' })!.line).toBe(
      '+6 for the touchdown and +2 for the two-point conversion.',
    )
    expect(plainPlay({ type: 'Passing Touchdown', text: 'TOUCHDOWN. TWO-POINT CONVERSION ATTEMPT. pass incomplete. ATTEMPT FAILS.' })!.line).toBe('+6 for the touchdown; the two-point try failed.')
    expect(plainPlay({ type: 'Passing Touchdown', text: 'J.Burrow pass to J.Chase for 12 yards, TOUCHDOWN.' })!.line).toMatch(/then a bonus try/)
  })
  it('defensive touchdown (fixture)', () => {
    const p = plainPlay({
      type: 'Sack Opp Fumble Recovery',
      text: '(Shotgun) P.Mahomes sacked at KC -2 for -7 yards (D.Lawrence). FUMBLES (D.Lawrence) [D.Lawrence], RECOVERED by CIN-D.Lawrence at KC -5. TOUCHDOWN. E.McPherson extra point is GOOD.',
      isTurnover: true,
      scoringPlay: true,
    })!
    expect(p.kind).toBe('touchdown')
    expect(p.line).toBe('The defense took the ball away and scored. +6 for the touchdown and +1 for the extra point.')
  })
  it('return touchdown', () => {
    expect(plainPlay({ type: 'Kickoff Return Touchdown', text: 'returned 100 yards, TOUCHDOWN.' })!.line).toMatch(/^Returned all the way for a score\./)
  })
  it('field goals', () => {
    expect(plainPlay({ type: 'Field Goal Good', text: 'E.McPherson 56 yard field goal is GOOD, Center-W.Wagner.' })).toMatchObject({
      kind: 'field-goal',
      points: '+3',
      line: 'A 56-yard kick through the uprights: 3 points.',
    })
    expect(plainPlay({ type: 'Field Goal Missed', text: 'J.Tucker 58 yard field goal is No Good, Wide Left.' })).toMatchObject({ kind: 'missed-field-goal', label: 'Missed field goal', points: null })
    expect(plainPlay({ type: 'Blocked Field Goal', text: 'J.Tucker 45 yard field goal is BLOCKED.' })).toMatchObject({ kind: 'missed-field-goal', label: 'Field goal blocked' })
  })
  it('extra point and two-point plays on their own', () => {
    expect(plainPlay({ type: 'Extra Point Good', text: 'E.McPherson extra point is GOOD.' })).toMatchObject({ kind: 'extra-point', points: '+1' })
    expect(plainPlay({ type: 'Extra Point Missed', text: 'E.McPherson extra point is No Good.' })).toMatchObject({ kind: 'extra-point', points: null })
    expect(plainPlay({ type: 'Two-point Conversion', text: 'TWO-POINT CONVERSION ATTEMPT. C.Brown rushes. ATTEMPT SUCCEEDS.' })).toMatchObject({ kind: 'two-point', points: '+2' })
    expect(plainPlay({ type: 'Two-point Conversion', text: 'TWO-POINT CONVERSION ATTEMPT. pass incomplete. ATTEMPT FAILS.' })).toMatchObject({ kind: 'two-point', points: null })
  })
  it('safety', () => {
    expect(plainPlay({ type: 'Safety', text: 'J.Burrow sacked in end zone for -8 yards, SAFETY.' })).toMatchObject({ kind: 'safety', points: '+2', tone: 'score' })
  })
  it('interception', () => {
    expect(
      plainPlay({ type: 'Pass Interception Return', text: 'P.Mahomes pass short middle intended for T.Kelce INTERCEPTED by B.Cook at CIN -9. Touchback.', isTurnover: true }),
    ).toMatchObject({ kind: 'interception', label: 'Interception', tone: 'turnover', line: 'A defender caught the pass. The other team gets the ball.' })
  })
  it('fumbles lost and kept', () => {
    expect(plainPlay({ type: 'Sack Opp Fumble Recovery', text: 'J.Burrow sacked at KC 43 for -6 yards. FUMBLES, RECOVERED by KC-G.Karlaftis.', isTurnover: true })).toMatchObject({
      kind: 'fumble-lost',
      label: 'Sack + fumble',
    })
    expect(plainPlay({ type: 'Fumble Recovery (Opponent)', text: 'C.Brown FUMBLES, RECOVERED by KC.', isTurnover: true })).toMatchObject({ kind: 'fumble-lost', label: 'Fumble lost' })
    expect(plainPlay({ type: 'Fumble Recovery (Own)', text: 'P.Mahomes FUMBLES (Aborted) at KC 47, and recovers at KC 47.', isTurnover: false })).toMatchObject({
      kind: 'fumble-kept',
      tone: 'info',
    })
  })
  it('sack with yards lost', () => {
    expect(plainPlay({ type: 'Sack', text: '(Shotgun) J.Burrow sacked at KC 30 for -7 yards (sack split by A.Gillotte and G.Karlaftis).' })).toMatchObject({
      kind: 'sack',
      line: 'The quarterback was tackled behind the line before he could throw, losing 7 yards.',
    })
    expect(plainPlay({ type: 'Sack', text: 'J.Burrow sacked for -1 yard.' })!.line).toMatch(/losing 1 yard\.$/)
  })
  it('punt, blocked punt, kickoff', () => {
    expect(plainPlay({ type: 'Punt', text: 'M.Araiza punts 48 yards to CIN 25, fair catch by D.Meyers.' })).toMatchObject({ kind: 'punt', label: 'Punt', tone: 'info' })
    expect(plainPlay({ type: 'Blocked Punt', text: 'punt is BLOCKED.' })).toMatchObject({ kind: 'punt', label: 'Punt blocked', tone: 'turnover' })
    expect(plainPlay({ type: 'Kickoff', text: 'E.McPherson kicks 65 yards from CIN 35 to end zone, Touchback.' })).toMatchObject({ kind: 'kickoff' })
  })
  it('turnover on downs', () => {
    expect(plainPlay({ type: 'Rush', text: 'C.Brown left end to KC 31 for no gain.', isTurnover: true })).toMatchObject({ kind: 'turnover-on-downs', tone: 'turnover' })
  })
  it('penalties: no play, explained, team named', () => {
    const p = plainPlay(
      { type: 'Penalty', text: '(Shotgun) J.Burrow pass incomplete deep right to T.Higgins. PENALTY on KC-K.Fulton, Defensive Pass Interference, 15 yards, enforced at KC 16 - No Play.' },
      { teams },
    )!
    expect(p).toMatchObject({ kind: 'penalty', label: 'Penalty', tone: 'flag', term: 'penalty' })
    expect(p.line).toBe('Flag on the Chiefs for defensive pass interference: illegal contact with a player trying to catch a pass. 15 yards. The play doesn’t count.')
  })
  it('penalty wipes out a sack', () => {
    const p = plainPlay(
      { type: 'Penalty', text: '(Shotgun) J.Burrow sacked at CIN 31 for -9 yards (G.Karlaftis). PENALTY on KC-J.Canady, Defensive Holding, 5 yards, enforced at CIN 40 - No Play.' },
      { teams },
    )!
    expect(p.kind).toBe('penalty')
    expect(p.line).toMatch(/^Flag on the Chiefs for defensive holding: a player grabbed or hooked an opponent/)
  })
  it('common penalties have plain words', () => {
    const line = (name: string) => plainPlay({ type: 'Penalty', text: `PENALTY on CIN-A.Mims, ${name}, 5 yards, enforced at CIN 45 - No Play.` }, { teams })!.line
    expect(line('False Start')).toMatch(/moved before the snap/)
    expect(line('Offensive Holding')).toMatch(/grabbed or hooked/)
    expect(line('Defensive Offside')).toMatch(/crossed the line before the snap/)
    expect(line('Neutral Zone Infraction')).toMatch(/crossed the line before the snap/)
    expect(line('Delay of Game')).toMatch(/play clock ran out/)
    expect(line('Roughing the Passer')).toMatch(/hit on the quarterback/)
    expect(line('Offensive Pass Interference')).toMatch(/trying to catch a pass/)
  })
  it('unknown penalty names and unknown teams still read well', () => {
    expect(plainPlay({ type: 'Penalty', text: 'PENALTY on NYJ-X.Y, Illegal Use of Hands, 5 yards, enforced at NYJ 20.' }, { teams })!.line).toBe('Flag on the Jets for illegal use of hands. 5 yards.')
    expect(plainPlay({ type: 'Penalty', text: 'PENALTY on XYZ-X.Y, Illegal Use of Hands, 5 yards.' })!.line).toBe('Flag on XYZ for illegal use of hands. 5 yards.')
  })
  it('declined and offsetting penalties', () => {
    expect(plainPlay({ type: 'Penalty', text: 'PENALTY on KC-C.Jones, Defensive Offside, declined.' }, { teams })).toMatchObject({ label: 'Penalty declined' })
    expect(plainPlay({ type: 'Penalty', text: 'PENALTY on KC-C.Jones, Defensive Offside, declined.' }, { teams })!.line).toMatch(/declined it and kept the result/)
    expect(plainPlay({ type: 'Penalty', text: 'Penalties offset. No Play.' })).toMatchObject({ label: 'Offsetting penalties', line: 'Flags on both teams cancel out, and the down is played again.' })
  })
  it('a flag on a play that still counts', () => {
    expect(plainPlay({ type: 'Rush', text: 'C.Brown left end for 12 yards. PENALTY on CIN-O.Brown, Offensive Holding, 10 yards, enforced at CIN 30.' }, { teams })).toMatchObject({ kind: 'penalty' })
  })
  it('timeouts and the two-minute warning; TV timeouts and quarter ends get nothing', () => {
    expect(plainPlay({ type: 'Timeout', text: 'Timeout #3 by CIN at 01:52.' })).toMatchObject({ kind: 'timeout' })
    expect(plainPlay({ type: 'Two-minute warning', text: 'Two-Minute Warning' })).toMatchObject({ kind: 'two-minute-warning' })
    expect(plainPlay({ type: 'Official Timeout', text: 'Timeout at 07:13.' })).toBeNull()
    expect(plainPlay({ type: 'End Period', text: 'END QUARTER 1' })).toBeNull()
  })
  it('first downs from the end-of-play state; routine plays get nothing', () => {
    expect(
      plainPlay({ type: 'Pass Reception', text: 'J.Burrow pass short right to J.Chase for 21 yards.', teamId: '4', endDown: 1, endPossessionTeamId: '4', scoringPlay: false }),
    ).toMatchObject({ kind: 'first-down', label: 'First down' })
    expect(plainPlay({ type: 'Rush', text: 'C.Brown left end for 1 yard.', teamId: '4', endDown: 3, endPossessionTeamId: '4' })).toBeNull()
    expect(plainPlay({ type: 'Rush', text: 'C.Brown left end for 1 yard.' })).toBeNull()
    expect(plainPlay({ type: 'Pass Incompletion', text: 'pass incomplete.', teamId: '4', endDown: 1, endPossessionTeamId: '12' })).toBeNull()
  })
  it('every fixture play produces either null or a complete tag', () => {
    for (const g of [redzone, finalOt, halftime] as unknown as LiveGame[]) {
      for (const d of g.drives) {
        for (const p of d.plays) {
          const t = plainPlay(p, { teams: [g.home, g.away] })
          if (t) {
            expect(t.label.length).toBeGreaterThan(0)
            expect(t.line).toMatch(/[.!]$/)
            if (t.term) expect(GLOSSARY[t.term]).toBeDefined()
          }
          if (p.scoringPlay) expect(t?.tone).toBe('score')
        }
      }
    }
  })
})

describe('scoring summary', () => {
  const plays = [
    { id: 'a', homeScore: 3, awayScore: 0 },
    { id: 'b', homeScore: 3, awayScore: 7 },
    { id: 'c', homeScore: 11, awayScore: 7 },
    { id: 'd', homeScore: 11, awayScore: 9 },
  ]
  it('scoringPoints uses the running score', () => {
    expect([...scoringPoints(plays)]).toEqual([
      ['a', 3],
      ['b', 7],
      ['c', 8],
      ['d', 2],
    ])
  })
  it('plainScoringPlay labels and breakdowns', () => {
    expect(plainScoringPlay({ type: 'TD', text: 'Joe Burrow 1 Yd Rush (Evan McPherson Kick)' }, 7)).toEqual({ label: 'Touchdown', detail: '7 points (6 + 1 extra point)', term: 'touchdown' })
    expect(plainScoringPlay({ type: 'TD', text: 'x (Burrow Pass to Chase for Two-Point Conversion)' }, 8).detail).toBe('8 points (6 + 2-point conversion)')
    expect(plainScoringPlay({ type: 'TD', text: 'x (Evan McPherson Kick Failed)' }, 6).detail).toBe('6 points (6, bonus try missed)')
    expect(plainScoringPlay({ type: 'TD', text: 'x' }, 6).detail).toBe('6 points')
    expect(plainScoringPlay({ type: 'FG', text: 'Evan McPherson 56 Yd Field Goal' }, 3)).toEqual({ label: 'Field goal', detail: '3 points', term: 'field-goal' })
    expect(plainScoringPlay({ type: 'SF', text: 'Safety' }, 2).detail).toBe('2 points for the defense')
    expect(plainScoringPlay({ type: '2PT', text: '' }, null).label).toBe('Two-point conversion')
    expect(plainScoringPlay({ type: 'XP', text: '' }, undefined)).toMatchObject({ label: 'Extra point', detail: '1 point' })
    expect(plainScoringPlay({ type: '', text: 'Evan McPherson 40 Yd Field Goal' }, null).label).toBe('Field goal')
  })
  it('fixture scoring plays all get a label', () => {
    const pts = scoringPoints(finalOt.scoringPlays)
    for (const p of finalOt.scoringPlays) {
      const r = plainScoringPlay(p, pts.get(p.id))
      expect(['Touchdown', 'Field goal']).toContain(r.label)
      if (r.label === 'Touchdown') expect(r.detail).toBe('7 points (6 + 1 extra point)')
    }
  })
})

describe('drives and box score', () => {
  it('plainDriveResult', () => {
    expect(plainDriveResult('Downs')).toBe('Turnover on downs')
    expect(plainDriveResult('Fumble Touchdown')).toBe('Fumble returned for a touchdown')
    expect(plainDriveResult('Interception')).toBe('Interception (lost the ball)')
    expect(plainDriveResult('End of Half')).toBe('Half ended')
    expect(plainDriveResult('Something New')).toBe('Something New')
    expect(plainDriveResult(null)).toBeNull()
  })
  it('fixture drive results', () => {
    expect(['End of Game', 'Fumble Touchdown', 'Punt', 'Interception', 'Field Goal', 'Touchdown', 'End of Half', 'Fumble', 'Downs'].map(plainDriveResult)).toEqual([
      'Game ended',
      'Fumble returned for a touchdown',
      'Punt',
      'Interception (lost the ball)',
      'Field goal',
      'Touchdown',
      'Half ended',
      'Fumble (lost the ball)',
      'Turnover on downs',
    ])
  })
  it('plainStatLabel', () => {
    expect(plainStatLabel('possessionTime', 'Possession')).toBe('Time with the ball')
    expect(plainStatLabel('thirdDownEff', '3rd down efficiency')).toBe('3rd downs converted (made-tries)')
    expect(plainStatLabel('mystery', 'Mystery')).toBe('Mystery')
  })
  it('columnLegend uses category-specific meanings', () => {
    expect(columnLegend('passing', ['C/ATT', 'YDS', 'SACKS', 'XYZ'])).toEqual([
      { abbr: 'C/ATT', meaning: 'passes caught / thrown' },
      { abbr: 'YDS', meaning: 'yards' },
      { abbr: 'SACKS', meaning: 'times sacked' },
    ])
    expect(columnLegend('defensive', ['SACKS'])[0]!.meaning).toBe('sacks made')
    expect(columnLegend('fumbles', ['REC'])[0]!.meaning).toBe('fumbles recovered')
    expect(columnLegend('receiving', ['REC'])[0]!.meaning).toBe('catches')
  })
  it('every fixture box-score column has a meaning', () => {
    for (const c of finalOt.playerStats) expect(columnLegend(c.name, c.columns)).toHaveLength(c.columns.length)
  })
})

describe('glossary data', () => {
  it('every entry is short and complete', () => {
    for (const [id, e] of Object.entries(GLOSSARY)) {
      expect(e.term, id).not.toBe('')
      expect(e.definition, id).toMatch(/[.!]$/)
      expect(e.definition.length, id).toBeLessThan(260)
    }
  })
  it('covers the terms the app uses', () => {
    const need = [
      'spread', 'over-under', 'ats', 'favorite', 'underdog', 'red-zone', 'first-down', 'down-distance', 'touchdown', 'extra-point', 'two-point',
      'field-goal', 'safety', 'punt', 'turnover', 'interception', 'fumble', 'sack', 'penalty', 'possession', 'quarter', 'halftime', 'overtime',
      'timeout', 'bye-week', 'division', 'conference', 'wild-card', 'seed', 'clinch', 'playoff-picture', 'home-away', 'kickoff', 'moneyline',
    ]
    for (const id of need) expect(GLOSSARY, id).toHaveProperty(id)
  })
  it('betting entries never encourage betting', () => {
    for (const e of Object.values(GLOSSARY)) expect(e.definition).not.toMatch(/\b(bet now|place a bet|wager|sportsbook|sign up)\b/i)
  })
  it('positions and penalties', () => {
    expect(POSITIONS.map((p) => p.abbr)).toEqual(['QB', 'RB', 'WR', 'TE', 'OL', 'DL', 'LB', 'CB', 'S', 'K', 'P', 'LS'])
    expect(Object.keys(LINE_SPOTS).every((k) => POSITIONS.some((p) => p.abbr === k))).toBe(true)
    expect(LINE_SPOTS.OL!.spots.map((s) => s.abbr).join(', ').split(', ').sort()).toEqual(['C', 'LG', 'LT', 'RG', 'RT'])
    expect(LINE_SPOTS.DL!.spots.map((s) => s.abbr)).toEqual(['NT', 'DT', 'DE'])
    expect(PENALTIES.filter((p) => p.common).map((p) => p.name)).toEqual([
      'False start',
      'Offside',
      'Holding',
      'Pass interference',
      'Delay of game',
      'Roughing the passer',
    ])
    expect(penaltyByName('Defensive Pass Interference')?.name).toBe('Pass interference')
    expect(penaltyByName('Roughing the Passer')?.name).toBe('Roughing the passer')
    expect(penaltyByName('Unnecessary Roughness')?.name).toBe('Unnecessary roughness')
    expect(penaltyByName('Illegal Use of Hands')).toBeNull()
  })
})

describe('plainOddsSentence', () => {
  it('describes the spread and total', () => {
    expect(plainOddsSentence({ favoriteTeamId: '4', spread: 3.5, total: 47.5 })).toBe('The Bengals are expected to win by about 3.5 points, with about 47.5 points scored in all.')
    expect(plainOddsSentence({ favoriteTeamId: '12', spread: 1, total: null }, true)).toBe('The Chiefs were expected to win by about 1 point.')
    expect(plainOddsSentence({ favoriteTeamId: null, spread: 0, total: 44 })).toBe('The experts see this game as a toss-up, with about 44 points scored in all.')
    expect(plainOddsSentence({ favoriteTeamId: null, spread: null, total: 44 }, true)).toBe('The experts expected about 44 points scored in all.')
    expect(plainOddsSentence({ favoriteTeamId: null, spread: null, total: null })).toBeNull()
    expect(plainOddsSentence(null)).toBeNull()
  })
})

describe('odds in words (information only)', () => {
  it('plainOddsResult', () => {
    expect(plainOddsResult('cover', 'over')).toBe('Did better than the experts expected; more points than expected.')
    expect(plainOddsResult('loss', 'under')).toBe('Did worse than the experts expected; fewer points than expected.')
    expect(plainOddsResult('push', null)).toBe('Landed right on the expected margin.')
    expect(plainOddsResult(null, 'push')).toBe('Points right on the expected total.')
    expect(plainOddsResult(null, null)).toBeNull()
  })
  it('plainAtsRecord', () => {
    expect(plainAtsRecord({ w: 7, l: 5, t: 1 })).toBe(
      '7-5-1 against the spread: they did better than the experts’ expected margin 7 times, worse 5 times and matched it exactly once.',
    )
    expect(plainAtsRecord({ w: 1, l: 2, t: 0 })).toBe('1-2-0 against the spread: they did better than the experts’ expected margin once and worse twice.')
    expect(plainAtsRecord({ w: 0, l: 0, t: 0 })).toBeNull()
  })
  it('plainOuRecord', () => {
    expect(plainOuRecord({ w: 6, l: 7, t: 0 })).toBe('6-7 on the over/under: more points than expected 6 times, fewer 7 times.')
    expect(plainOuRecord({ w: 6, l: 7, t: 1 })).toBe('6-7-1 on the over/under: more points than expected 6 times, fewer 7 times, right on it once.')
    expect(plainOuRecord({ w: 0, l: 0, t: 0 })).toBeNull()
  })
})

describe('plainHomeAway', () => {
  const opponent = { name: 'Chiefs' }
  it('home, away, neutral', () => {
    expect(plainHomeAway({ isHome: true, neutralSite: false, opponent, venue: null })).toBe('Home game: played in Cincinnati, in front of Bengals fans.')
    expect(plainHomeAway({ isHome: false, neutralSite: false, opponent, venue: { city: 'Kansas City' } })).toBe('Away game: the Bengals travel to Kansas City.')
    expect(plainHomeAway({ isHome: false, neutralSite: false, opponent, venue: null })).toBe('Away game: the Bengals travel to the Chiefs.')
    expect(plainHomeAway({ isHome: true, neutralSite: true, opponent, venue: { city: 'London' } })).toBe('Neutral site: neither team’s home stadium.')
  })
})
