import { describe, expect, it } from 'vitest'
import { closeBody, describeScoringPlay, finalTitle, halftimeBody, leadNote, parseClock, periodName, scoreBody, scoreLine, whenText } from './text'

const cin = (type: string, text: string) => describeScoringPlay({ type, text }, 'Bengals', true)
const opp = (type: string, text: string) => describeScoringPlay({ type, text }, 'Panthers', false)

describe('describeScoringPlay', () => {
  it('passing touchdowns: passer to receiver, yards', () => {
    expect(cin('TD', "Ja'Marr Chase 22 Yd pass from Joe Burrow (Evan McPherson Kick)")).toBe("Touchdown Bengals! Joe Burrow to Ja'Marr Chase, 22 yards.")
    expect(cin('TD', 'Tee Higgins 1 Yd pass from Joe Burrow (Evan McPherson Kick)')).toBe('Touchdown Bengals! Joe Burrow to Tee Higgins, 1 yard.')
    expect(opp('TD', 'Adam Thielen 12 Yd pass from Bryce Young (Eddy Pineiro Kick)')).toBe('Touchdown Panthers. Bryce Young to Adam Thielen, 12 yards.')
    expect(opp('TD', 'Cyrus Allen 38 Yd pass from Patrick Mahomes (Justin Tucker Kick)')).toBe('Touchdown Panthers. Patrick Mahomes to Cyrus Allen, 38 yards.')
  })

  it('rushing touchdowns ("Rush" or "Run")', () => {
    expect(cin('TD', 'Chase Brown 1 Yd Rush (Evan McPherson Kick)')).toBe('Touchdown Bengals! Chase Brown runs it in from 1 yard out.')
    expect(cin('TD', 'Joe Burrow 12 Yd Run (Evan McPherson Kick)')).toBe('Touchdown Bengals! Joe Burrow runs it in from 12 yards out.')
    expect(opp('TD', 'Chuba Hubbard 5 Yd Rush (Eddy Pineiro Kick)')).toBe('Touchdown Panthers. Chuba Hubbard runs it in from 5 yards out.')
  })

  it('field goals: kicker for the Bengals, yards for both', () => {
    expect(cin('FG', 'Evan McPherson 46 Yd Field Goal')).toBe('Bengals field goal! Evan McPherson from 46 yards.')
    expect(opp('FG', 'Eddy Pineiro 41 Yd Field Goal')).toBe('Panthers field goal, 41 yards.')
    // Play-by-play style text: yards are still found; no kicker guessed from initials.
    expect(cin('FG', 'E.McPherson 56 yard field goal is GOOD, Center-W.Wagner, Holder-R.Rehkow.')).toBe('Bengals field goal, 56 yards.')
    expect(opp('FG', '')).toBe('Panthers field goal.')
    expect(cin('FG', 'weird')).toBe('Bengals field goal!')
  })

  it('defensive and special-teams touchdowns', () => {
    expect(cin('TD', 'Logan Wilson 45 Yd Interception Return (Evan McPherson Kick)')).toBe('Touchdown Bengals! Logan Wilson returns an interception 45 yards.')
    expect(cin('TD', 'Trey Hendrickson 12 Yd Fumble Return (Evan McPherson Kick)')).toBe('Touchdown Bengals! Trey Hendrickson returns a fumble 12 yards.')
    expect(opp('TD', 'Jalen Coker 98 Yd Kickoff Return (Eddy Pineiro Kick)')).toBe('Touchdown Panthers. Jalen Coker returns a kickoff 98 yards.')
    expect(cin('TD', 'Charlie Jones 71 Yd Punt Return (Evan McPherson Kick)')).toBe('Touchdown Bengals! Charlie Jones returns a punt 71 yards.')
    expect(cin('TD', 'Dexter Lawrence II Fumble Recovery in End Zone (Evan McPherson Kick)')).toBe('Touchdown Bengals! Dexter Lawrence II recovers a fumble in the end zone.')
    expect(cin('TD', 'D.J. Reader 3 Yd Fumble Recovery (Evan McPherson Kick)')).toBe('Touchdown Bengals! D.J. Reader recovers a fumble for the score.')
  })

  it('the try: notes 2-point conversions and missed or blocked extra points only', () => {
    expect(cin('TD', "Ja'Marr Chase 5 Yd pass from Joe Burrow (Joe Burrow Pass to Tee Higgins for Two-Point Conversion)")).toBe(
      "Touchdown Bengals! Joe Burrow to Ja'Marr Chase, 5 yards. Plus the 2-point conversion.",
    )
    expect(cin('TD', 'Chase Brown 2 Yd Rush (Chase Brown Run for Two-Point Conversion)')).toBe('Touchdown Bengals! Chase Brown runs it in from 2 yards out. Plus the 2-point conversion.')
    expect(opp('TD', 'Adam Thielen 9 Yd pass from Bryce Young (Two-Point Pass Conversion Failed)')).toBe('Touchdown Panthers. Bryce Young to Adam Thielen, 9 yards. 2-point try failed.')
    expect(cin('TD', 'Chase Brown 3 Yd Rush (Evan McPherson PAT failed)')).toBe('Touchdown Bengals! Chase Brown runs it in from 3 yards out. Extra point missed.')
    expect(cin('TD', 'Chase Brown 3 Yd Rush (Kick Failed)')).toBe('Touchdown Bengals! Chase Brown runs it in from 3 yards out. Extra point missed.')
    expect(opp('TD', 'Chuba Hubbard 3 Yd Rush (Eddy Pineiro Kick blocked)')).toBe('Touchdown Panthers. Chuba Hubbard runs it in from 3 yards out. Extra point blocked.')
  })

  it('safeties and defensive 2-point returns', () => {
    expect(cin('SF', 'Bryce Young Sacked in End Zone by Trey Hendrickson for a SAFETY')).toBe('Safety! Bengals get 2 points.')
    expect(cin('', 'Team Safety')).toBe('Safety! Bengals get 2 points.')
    expect(opp('SF', '')).toBe('Safety. Panthers get 2 points.')
    expect(describeScoringPlay({ type: 'SF', text: '' }, null, false)).toBe('Safety, 2 points.')
    expect(cin('D2P', 'Defensive Two-Point Conversion returned by Cam Taylor-Britt')).toBe('Defensive 2-point return! Bengals get 2 points.')
  })

  it('falls back to ESPN text (trimmed) when it does not parse, never guessing', () => {
    expect(cin('TD', 'Something unusual happened (Evan McPherson Kick)')).toBe('Touchdown Bengals! Something unusual happened (Evan McPherson Kick)')
    expect(cin('', 'Odd scoring text')).toBe('Odd scoring text')
    const long = `Touchdown thing ${'x'.repeat(200)}`
    const r = cin('TD', long)
    expect(r.startsWith('Touchdown Bengals! Touchdown thing')).toBe(true)
    expect(r.endsWith('…')).toBe(true)
    expect(r.length).toBeLessThanOrEqual('Touchdown Bengals! '.length + 90)
  })

  it('missing text or team', () => {
    expect(cin('TD', '')).toBe('Touchdown Bengals!')
    expect(opp('TD', '')).toBe('Touchdown Panthers.')
    expect(describeScoringPlay({ type: 'TD', text: "Ja'Marr Chase 22 Yd pass from Joe Burrow (Evan McPherson Kick)" }, null, false)).toBe("Touchdown! Joe Burrow to Ja'Marr Chase, 22 yards.")
    expect(cin('', '')).toBe('Bengals score!')
    expect(describeScoringPlay({ type: '', text: '' }, null, false)).toBe('')
    // Type missing but the text says what it was.
    expect(opp('', 'Eddy Pineiro 33 Yd Field Goal')).toBe('Panthers field goal, 33 yards.')
    expect(cin('', 'Chase Brown 4 Yd Rush (Evan McPherson Kick)')).toBe('Touchdown Bengals! Chase Brown runs it in from 4 yards out.')
    expect(cin('2PT', 'Two-Point Conversion')).toBe('Bengals 2-point conversion!')
  })
})

describe('score text helpers', () => {
  it('scoreLine puts the Bengals first', () => expect(scoreLine('Bengals', 14, 'Panthers', 10)).toBe('Bengals 14, Panthers 10'))

  it('leadNote only when the lead changes', () => {
    expect(leadNote({ us: 7, them: 10 }, { us: 14, them: 10 }, 'Bengals', 'Panthers')).toBe('Bengals take the lead!')
    expect(leadNote({ us: 0, them: 0 }, { us: 7, them: 0 }, 'Bengals', 'Panthers')).toBe('Bengals take the lead!')
    expect(leadNote({ us: 14, them: 10 }, { us: 14, them: 17 }, 'Bengals', 'Panthers')).toBe('Panthers take the lead.')
    expect(leadNote({ us: 14, them: 10 }, { us: 14, them: 14 }, 'Bengals', 'Panthers')).toBe('Tie game.')
    expect(leadNote({ us: 14, them: 10 }, { us: 21, them: 10 }, 'Bengals', 'Panthers')).toBeNull()
    expect(leadNote({ us: 14, them: 14 }, { us: 14, them: 14 }, 'Bengals', 'Panthers')).toBeNull()
  })

  it('periods and time', () => {
    expect([1, 2, 3, 4, 5, 6, 0].map(periodName)).toEqual(['1st quarter', '2nd quarter', '3rd quarter', '4th quarter', 'overtime', '2nd overtime', null])
    expect(whenText(2, '4:12')).toBe('2nd quarter, 4:12')
    expect(whenText(5, ' ')).toBe('overtime')
    expect(whenText(0, '4:12')).toBeNull()
    expect(scoreBody('Touchdown Bengals!', null, '2nd quarter, 4:12')).toBe('Touchdown Bengals! · 2nd quarter, 4:12')
    expect(scoreBody('', null, '2nd quarter')).toBe('2nd quarter')
  })

  it('parseClock', () => {
    expect(['1:58', '0:07', '15:00', '45.0', '7', '0:00', '', '1:75', 'Final', '2:00.3'].map(parseClock)).toEqual([118, 7, 900, 45, 7, 0, null, null, null, 120])
  })

  it('halftime, close and final wording', () => {
    expect(halftimeBody('Bengals', { us: 14, them: 10 })).toBe('Bengals lead by 4 at the break.')
    expect(halftimeBody('Bengals', { us: 3, them: 10 })).toBe('Bengals trail by 7 at the break.')
    expect(halftimeBody('Bengals', { us: 10, them: 10 })).toBe('All tied up at the break.')
    expect(closeBody('Bengals', { us: 20, them: 17 }, 118, 4)).toBe('Bengals up 3 with 1:58 left in the 4th.')
    expect(closeBody('Bengals', { us: 17, them: 24 }, 45, 4)).toBe('Bengals down 7 with 0:45 left in the 4th.')
    expect(closeBody('Bengals', { us: 20, them: 20 }, 90, 5)).toBe('Tied with 1:30 left in overtime.')
    expect(closeBody('Bengals', { us: 20, them: 23 }, 90, 6)).toBe('Bengals down 3 with 1:30 left in the 2nd overtime.')
    expect(finalTitle('Bengals', { us: 27, them: 20 })).toBe('Bengals win! 27-20')
    expect(finalTitle('Bengals', { us: 20, them: 27 })).toBe('Bengals lose 20-27')
    expect(finalTitle('Bengals', { us: 20, them: 20 })).toBe('Tie 20-20')
  })
})
