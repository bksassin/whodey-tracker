import { describe, expect, it } from 'vitest'
import { describeScore, gameStory, halftimeLine, type StoryGame } from './gameStory'
import type { ScoringPlay, TeamRef } from './types'

const T = (id: string, abbr: string, name: string): TeamRef => ({ id, abbr, name, location: '', displayName: name })
const CIN = T('4', 'CIN', 'Bengals')
const KC = T('12', 'KC', 'Chiefs')
const WSH = T('28', 'WSH', 'Commanders')
const CLE = T('5', 'CLE', 'Browns')
const JAX = T('30', 'JAX', 'Jaguars')
const CAR = T('29', 'CAR', 'Panthers')
const BUF = T('2', 'BUF', 'Bills')

let seq = 0
const sp = (period: number, clock: string, team: string, type: string, awayScore: number, homeScore: number, text: string): ScoringPlay => ({
  id: String(++seq),
  period,
  clock,
  teamId: team,
  text,
  type,
  homeScore,
  awayScore,
})
const game = (away: TeamRef, home: TeamRef, scoringPlays: ScoringPlay[], over: Partial<StoryGame> = {}): StoryGame => {
  const last = scoringPlays[scoringPlays.length - 1]
  return {
    state: 'post',
    status: 'final',
    away,
    home,
    awayScore: last?.awayScore ?? 0,
    homeScore: last?.homeScore ?? 0,
    scoringPlays,
    overtime: false,
    ...over,
  }
}

// ---- real ESPN scoring plays (2026 season summaries) --------------------------------------

const KC_AT_CIN = [
  sp(1, '10:21', 'CIN', 'FG', 0, 3, 'Evan McPherson 56 Yd Field Goal'),
  sp(1, '6:19', 'KC', 'FG', 3, 3, 'Justin Tucker 41 Yd Field Goal'),
  sp(2, '10:06', 'CIN', 'TD', 3, 10, 'Joe Burrow 1 Yd Rush (Evan McPherson Kick)'),
  sp(2, '1:53', 'CIN', 'FG', 3, 13, 'Evan McPherson 46 Yd Field Goal'),
  sp(2, '0:03', 'KC', 'FG', 6, 13, 'Justin Tucker 32 Yd Field Goal'),
  sp(3, '10:33', 'KC', 'TD', 13, 13, 'Travis Kelce 21 Yd pass from Patrick Mahomes (Justin Tucker Kick)'),
  sp(3, '2:22', 'CIN', 'TD', 13, 20, 'Chase Brown 1 Yd Rush (Evan McPherson Kick)'),
  sp(3, '0:14', 'KC', 'TD', 20, 20, 'Cyrus Allen 38 Yd pass from Patrick Mahomes (Justin Tucker Kick)'),
  sp(4, '10:43', 'CIN', 'FG', 20, 23, 'Evan McPherson 48 Yd Field Goal'),
  sp(4, '0:02', 'CIN', 'TD', 20, 30, 'Dexter Lawrence II Fumble Recovery in End Zone (Evan McPherson Kick)'),
]
const CIN_AT_WSH = [
  sp(2, '6:17', 'CIN', 'FG', 3, 0, 'Evan McPherson 38 Yd Field Goal'),
  sp(2, '1:55', 'CIN', 'TD', 10, 0, 'Tee Higgins 31 Yd pass from Joe Burrow (Evan McPherson Kick)'),
  sp(2, '0:12', 'WSH', 'TD', 10, 7, 'Jacory Croskey-Merritt 1 Yd Rush (Drew Stevens Kick)'),
  sp(3, '11:47', 'WSH', 'FG', 10, 10, 'Drew Stevens 36 Yd Field Goal'),
  sp(3, '7:04', 'CIN', 'TD', 17, 10, 'Colbie Young 4 Yd pass from Joe Burrow (Evan McPherson Kick)'),
  sp(3, '2:36', 'WSH', 'FG', 17, 13, 'Drew Stevens 40 Yd Field Goal '),
  sp(4, '10:32', 'WSH', 'FG', 17, 16, 'Drew Stevens 25 Yd Field Goal'),
  sp(4, '2:26', 'WSH', 'FG', 17, 19, 'Drew Stevens 41 Yd Field Goal'),
  sp(4, '0:46', 'CIN', 'FG', 20, 19, 'Evan McPherson 56 Yd Field Goal'),
  sp(4, '0:00', 'WSH', 'FG', 20, 22, 'Drew Stevens 26 Yd Field Goal '),
]
const CIN_AT_CLE = [
  sp(1, '13:10', 'CLE', 'TD', 0, 7, 'Dylan Sampson 17 Yd Rush (Andre Szmyt Kick)'),
  sp(1, '9:33', 'CIN', 'TD', 7, 7, 'Samaje Perine 4 Yd Rush (Evan McPherson Kick)'),
  sp(1, '7:56', 'CLE', 'TD', 7, 14, 'KC Concepcion 66 Yd pass from Shedeur Sanders (Andre Szmyt Kick)'),
  sp(2, '0:05', 'CIN', 'FG', 10, 14, 'Evan McPherson 19 Yd Field Goal'),
  sp(3, '10:48', 'CLE', 'TD', 10, 21, 'Jerry Jeudy 3 Yd pass from Shedeur Sanders (Andre Szmyt Kick)'),
  sp(3, '1:21', 'CLE', 'FG', 10, 24, 'Andre Szmyt 28 Yd Field Goal '),
  sp(4, '4:05', 'CLE', 'FG', 10, 27, 'Andre Szmyt 31 Yd Field Goal '),
]
const JAX_AT_CIN = [
  sp(1, '2:18', 'JAX', 'FG', 3, 0, 'Cam Little 55 Yd Field Goal'),
  sp(2, '10:03', 'CIN', 'FG', 3, 3, 'Evan McPherson 29 Yd Field Goal '),
  sp(2, '4:16', 'JAX', 'FG', 6, 3, 'Cam Little 28 Yd Field Goal '),
  sp(2, '1:23', 'JAX', 'TD', 13, 3, 'Brian Thomas Jr. 7 Yd pass from Trevor Lawrence (Cam Little Kick)'),
  sp(3, '8:44', 'CIN', 'TD', 13, 10, 'Mike Gesicki 15 Yd pass from Joe Burrow (Evan McPherson Kick)'),
  sp(3, '3:00', 'JAX', 'FG', 16, 10, 'Cam Little 54 Yd Field Goal'),
  sp(4, '6:35', 'JAX', 'TD', 22, 10, 'Chris Rodriguez Jr. 25 Yd Rush (Two-Point Pass Conversion Failed)'),
  sp(4, '3:28', 'CIN', 'TD', 22, 17, 'Joe Burrow 1 Yd Rush (Evan McPherson Kick)'),
]

describe('gameStory: real 2026 games', () => {
  it('KC @ CIN 20-30: tied late, never trailed, field goal put them ahead', () => {
    expect(gameStory(game(KC, CIN, KC_AT_CIN), '4')).toBe(
      "The Bengals beat the Chiefs 30–20. They never trailed, and Evan McPherson's 48-yard field goal in the 4th quarter put them ahead for good.",
    )
  })
  it('CIN @ WSH 20-22: lost close on a field goal as time ran out', () => {
    expect(gameStory(game(CIN, WSH, CIN_AT_WSH), '4')).toBe(
      "The Bengals lost a close one to the Commanders, 22–20. Drew Stevens' 26-yard field goal as time ran out won it for the Commanders.",
    )
  })
  it('CIN @ CLE 10-27: lost big, the Browns never trailed', () => {
    expect(gameStory(game(CIN, CLE, CIN_AT_CLE), '4')).toBe('The Bengals lost to the Browns 27–10. The Browns never trailed and led by as many as 17.')
  })
  it('JAX @ CIN 22-17: lost, the Jaguars went ahead for good in the 2nd quarter', () => {
    expect(gameStory(game(JAX, CIN, JAX_AT_CIN), '4')).toBe(
      "The Bengals lost to the Jaguars 22–17. The Jaguars never trailed, and Cam Little's 28-yard field goal in the 2nd quarter put them ahead for good.",
    )
  })
})

describe('gameStory: variants', () => {
  it('comeback win with the go-ahead touchdown pass', () => {
    const plays = [
      sp(1, '9:00', 'CAR', 'TD', 0, 7, 'Chuba Hubbard 5 Yd Rush (Ryan Fitzgerald Kick)'),
      sp(2, '4:00', 'CAR', 'TD', 0, 14, 'Tetairoa McMillan 22 Yd pass from Bryce Young (Ryan Fitzgerald Kick)'),
      sp(3, '8:00', 'CIN', 'TD', 7, 14, 'Chase Brown 3 Yd Rush (Evan McPherson Kick)'),
      sp(4, '12:00', 'CIN', 'TD', 14, 14, "Ja'Marr Chase 40 Yd pass from Joe Burrow (Evan McPherson Kick)"),
      sp(4, '5:12', 'CIN', 'TD', 21, 14, "Ja'Marr Chase 12 Yd pass from Joe Burrow (Evan McPherson Kick)"),
      sp(4, '3:00', 'CAR', 'FG', 21, 17, 'Ryan Fitzgerald 44 Yd Field Goal'),
    ]
    expect(gameStory(game(CIN, CAR, plays), '4')).toBe(
      "The Bengals beat the Panthers 21–17. They came back from 14 points down and took the lead for good on Joe Burrow's 12-yard touchdown pass to Ja'Marr Chase in the 4th quarter.",
    )
  })

  it('blowout win, never trailed', () => {
    const plays = [
      sp(1, '10:00', 'CIN', 'TD', 0, 7, "Ja'Marr Chase 75 Yd pass from Joe Burrow (Evan McPherson Kick)"),
      sp(2, '8:00', 'CIN', 'TD', 0, 14, 'Chase Brown 9 Yd Rush (Evan McPherson Kick)'),
      sp(3, '8:00', 'CAR', 'FG', 3, 14, 'Ryan Fitzgerald 30 Yd Field Goal'),
      sp(3, '2:00', 'CIN', 'TD', 3, 21, 'Logan Wilson 34 Yd Interception Return (Evan McPherson Kick)'),
      sp(4, '9:00', 'CIN', 'TD', 3, 28, 'Tee Higgins 8 Yd pass from Joe Burrow (Evan McPherson Kick)'),
    ]
    expect(gameStory(game(CAR, CIN, plays), '4')).toBe('The Bengals rolled past the Panthers 28–3. They never trailed and led by as many as 25.')
  })

  it('scored first and never trailed (not a blowout)', () => {
    const plays = [
      sp(1, '10:00', 'CIN', 'FG', 3, 0, 'Evan McPherson 40 Yd Field Goal'),
      sp(2, '8:00', 'CIN', 'TD', 10, 0, 'Chase Brown 9 Yd Rush (Evan McPherson Kick)'),
      sp(3, '8:00', 'CAR', 'TD', 10, 7, 'Chuba Hubbard 2 Yd Rush (Ryan Fitzgerald Kick)'),
    ]
    expect(gameStory(game(CIN, CAR, plays), '4')).toBe("The Bengals edged the Panthers 10–7. They scored first on Evan McPherson's 40-yard field goal in the 1st quarter and never trailed.")
  })

  it('edged them with a late field goal (clock under a minute)', () => {
    const plays = [
      sp(2, '5:00', 'CAR', 'TD', 0, 7, 'Chuba Hubbard 2 Yd Rush (Ryan Fitzgerald Kick)'),
      sp(3, '5:00', 'CIN', 'TD', 7, 7, 'Chase Brown 9 Yd Rush (Evan McPherson Kick)'),
      sp(4, '0:46', 'CIN', 'FG', 10, 7, 'Evan McPherson 51 Yd Field Goal'),
    ]
    expect(gameStory(game(CIN, CAR, plays), '4')).toBe("The Bengals edged the Panthers 10–7. Evan McPherson's 51-yard field goal with 46 seconds left won it.")
  })

  it('late go-ahead with minutes on the clock', () => {
    const plays = [sp(1, '5:00', 'CAR', 'FG', 0, 3, 'Ryan Fitzgerald 30 Yd Field Goal'), sp(4, '1:55', 'CIN', 'TD', 7, 3, 'Joe Burrow 3 Yd Rush (Evan McPherson Kick)')]
    expect(gameStory(game(CIN, CAR, plays), '4')).toBe("The Bengals beat the Panthers 7–3. Joe Burrow's 3-yard touchdown run with 1:55 left won it.")
  })

  it('overtime win', () => {
    const plays = [
      sp(2, '5:00', 'CIN', 'TD', 0, 7, 'Chase Brown 9 Yd Rush (Evan McPherson Kick)'),
      sp(4, '3:00', 'KC', 'TD', 7, 7, 'Travis Kelce 3 Yd pass from Patrick Mahomes (Harrison Butker Kick)'),
      sp(5, '4:21', 'CIN', 'FG', 7, 10, 'Evan McPherson 33 Yd Field Goal'),
    ]
    expect(gameStory(game(KC, CIN, plays, { overtime: true }), '4')).toBe(
      "The Bengals beat the Chiefs 10–7 in overtime. Evan McPherson's 33-yard field goal won it in overtime.",
    )
  })

  it('overtime loss', () => {
    const plays = [
      sp(2, '5:00', 'CIN', 'TD', 0, 7, 'Chase Brown 9 Yd Rush (Evan McPherson Kick)'),
      sp(4, '3:00', 'KC', 'TD', 7, 7, 'Travis Kelce 3 Yd pass from Patrick Mahomes (Harrison Butker Kick)'),
      sp(5, '2:00', 'KC', 'TD', 13, 7, 'Isiah Pacheco 4 Yd Rush'),
    ]
    expect(gameStory(game(KC, CIN, plays, { overtime: true }), '4')).toBe(
      "The Bengals lost to the Chiefs 13–7 in overtime. Isiah Pacheco's 4-yard touchdown run won it for the Chiefs in overtime.",
    )
  })

  it('blew a big lead', () => {
    const plays = [
      sp(1, '5:00', 'CIN', 'TD', 0, 7, 'Chase Brown 9 Yd Rush (Evan McPherson Kick)'),
      sp(2, '5:00', 'CIN', 'TD', 0, 14, 'Tee Higgins 5 Yd pass from Joe Burrow (Evan McPherson Kick)'),
      sp(3, '5:00', 'BUF', 'TD', 7, 14, 'James Cook 5 Yd Rush (Tyler Bass Kick)'),
      sp(3, '1:00', 'BUF', 'TD', 14, 14, 'Josh Allen 2 Yd Rush (Tyler Bass Kick)'),
      sp(4, '9:00', 'BUF', 'TD', 21, 14, 'Khalil Shakir 30 Yd pass from Josh Allen (Tyler Bass Kick)'),
    ]
    expect(gameStory(game(BUF, CIN, plays), '4')).toBe(
      "The Bengals lost to the Bills 21–14. The Bengals led by 14 before the Bills came back, taking the lead for good on Josh Allen's 30-yard touchdown pass to Khalil Shakir in the 4th quarter.",
    )
  })

  it('tie', () => {
    const plays = [
      sp(1, '5:00', 'CIN', 'TD', 0, 7, 'Chase Brown 9 Yd Rush (Evan McPherson Kick)'),
      sp(4, '0:30', 'CLE', 'TD', 7, 7, 'Jerry Jeudy 3 Yd pass from Shedeur Sanders (Andre Szmyt Kick)'),
    ]
    expect(gameStory(game(CLE, CIN, plays, { overtime: true }), '4')).toBe(
      "The Bengals and the Browns tied 7–7 after overtime. Shedeur Sanders' 3-yard touchdown pass to Jerry Jeudy with 30 seconds left tied it at 7.",
    )
  })

  it('other teams: neutral wording', () => {
    const plays = [sp(2, '5:00', 'BUF', 'TD', 0, 7, 'James Cook 5 Yd Rush (Tyler Bass Kick)'), sp(3, '5:00', 'KC', 'FG', 3, 7, 'Harrison Butker 40 Yd Field Goal')]
    expect(gameStory(game(KC, BUF, plays), '4')).toBe("The Bills beat the Chiefs 7–3. They scored first on James Cook's 5-yard touchdown run in the 2nd quarter and never trailed.")
  })
})

describe('gameStory: conservative fallbacks', () => {
  it('unparseable play text falls back to the scoring type', () => {
    const plays = [
      sp(1, '5:00', 'CAR', 'FG', 0, 3, 'Ryan Fitzgerald 30 Yd Field Goal'),
      sp(4, '9:00', 'CIN', 'TD', 7, 3, 'PENALTY on CAR, Defensive Pass Interference, then touchdown (Evan McPherson Kick)'),
    ]
    expect(gameStory(game(CIN, CAR, plays), '4')).toBe('The Bengals beat the Panthers 7–3. They took the lead for good on a touchdown in the 4th quarter.')
  })

  it('only the result when scoring plays do not add up to the final', () => {
    const plays = [sp(1, '5:00', 'CIN', 'TD', 0, 7, 'Chase Brown 9 Yd Rush (Evan McPherson Kick)')]
    expect(gameStory(game(CAR, CIN, plays, { homeScore: 14, awayScore: 3 }), '4')).toBe('The Bengals beat the Panthers 14–3.')
    expect(gameStory(game(CAR, CIN, [], { homeScore: 14, awayScore: 3 }), '4')).toBe('The Bengals beat the Panthers 14–3.')
  })

  it('nothing before the game is over', () => {
    expect(gameStory(game(CAR, CIN, KC_AT_CIN, { state: 'in', status: 'in_progress' }), '4')).toBeNull()
    expect(gameStory(game(CAR, CIN, [], { state: 'pre', status: 'scheduled' }), '4')).toBeNull()
  })
})

describe('describeScore', () => {
  it('parses ESPN scoring text', () => {
    expect(describeScore({ type: 'TD', text: 'Tee Higgins 31 Yd pass from Joe Burrow (Evan McPherson Kick)' })).toBe("Joe Burrow's 31-yard touchdown pass to Tee Higgins")
    expect(describeScore({ type: 'TD', text: 'Brian Thomas Jr. 7 Yd pass from Trevor Lawrence (Cam Little Kick)' })).toBe("Trevor Lawrence's 7-yard touchdown pass to Brian Thomas Jr.")
    expect(describeScore({ type: 'TD', text: 'Jacory Croskey-Merritt 1 Yd Rush (Drew Stevens Kick)' })).toBe("Jacory Croskey-Merritt's 1-yard touchdown run")
    expect(describeScore({ type: 'TD', text: 'Chris Rodriguez Jr. 25 Yd Rush (Two-Point Pass Conversion Failed)' })).toBe("Chris Rodriguez Jr.'s 25-yard touchdown run")
    expect(describeScore({ type: 'FG', text: 'Andre Szmyt 28 Yd Field Goal ' })).toBe("Andre Szmyt's 28-yard field goal")
    expect(describeScore({ type: 'TD', text: 'Dexter Lawrence II Fumble Recovery in End Zone (Evan McPherson Kick)' })).toBe(
      "Dexter Lawrence II's fumble recovery in the end zone for a touchdown",
    )
    expect(describeScore({ type: 'TD', text: 'Logan Wilson 34 Yd Interception Return (Evan McPherson Kick)' })).toBe("Logan Wilson's 34-yard interception return for a touchdown")
    expect(describeScore({ type: 'TD', text: 'Charlie Jones 98 Yd Kickoff Return (Evan McPherson Kick)' })).toBe("Charlie Jones' 98-yard kickoff return for a touchdown")
  })
  it('falls back instead of guessing', () => {
    expect(describeScore({ type: 'TD', text: '' })).toBe('a touchdown')
    expect(describeScore({ type: 'FG', text: 'Field goal is GOOD' })).toBe('a field goal')
    expect(describeScore({ type: 'SF', text: 'Joe Burrow sacked in end zone for a Safety' })).toBe('a safety')
    expect(describeScore({ type: 'TD', text: 'Evan McPherson 40 Yd Field Goal' })).toBe('a touchdown')
    expect(describeScore({ type: 'TD', text: 'a 12 Yd pass from someone' })).toBe('a touchdown')
    expect(describeScore({ type: 'TD', text: 'Joe Burrow 0 Yd Rush' })).toBe('a touchdown')
    expect(describeScore({ type: 'TD', text: 'Joe Burrow 12 Yd Lateral Return' })).toBe('a touchdown')
    expect(describeScore({ type: 'XP', text: 'whatever' })).toBe('a score')
  })
})

describe('halftimeLine', () => {
  const ht = (away: TeamRef, home: TeamRef, awayScore: number, homeScore: number) => ({ state: 'in' as const, status: 'halftime' as const, away, home, awayScore, homeScore })
  it('lead, trail, tie, scoreless', () => {
    expect(halftimeLine(ht(KC, CIN, 6, 13), '4')).toBe('The Bengals lead the Chiefs 13–6 at halftime.')
    expect(halftimeLine(ht(CIN, KC, 6, 13), '4')).toBe('The Bengals trail the Chiefs 13–6 at halftime.')
    expect(halftimeLine(ht(CIN, KC, 7, 7), '4')).toBe('The Bengals and the Chiefs are tied 7–7 at halftime.')
    expect(halftimeLine(ht(CIN, KC, 0, 0), '4')).toBe('The Bengals and the Chiefs are scoreless at halftime.')
  })
  it('only at halftime of a Bengals game', () => {
    expect(halftimeLine({ ...ht(KC, CIN, 6, 13), status: 'in_progress' }, '4')).toBeNull()
    expect(halftimeLine(ht(KC, BUF, 6, 13), '4')).toBeNull()
  })
})
