// The followed team's division and conference from the league-wide standings, for teams other
// than the Bengals. Real ESPN captures from Dec 19, 2026 (AFC + NFC).
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { standingsFromEspn } from '../../worker/adapters/espn'
import { standingsBehind } from './afterGame'
import { conferenceRowsFor, divisionRowsFor, teamRowFor } from './myStandings'
import type { Game, Schedule } from './types'

const dir = join(__dirname, '../../docs/research/samples')
const J = (f: string) => JSON.parse(readFileSync(join(dir, f), 'utf8'))
const afc = J('espn-siteweb-standings-afc-2026-12-19.json')
const nfc = J('espn-siteweb-standings-nfc-2026-12-19.json')
const s = standingsFromEspn(afc, '2026-12-19T00:00:00Z', { nfc })
const abbrs = (rows: { team: { abbr: string } }[]) => rows.map((r) => r.team.abbr)

describe('divisionRowsFor / conferenceRowsFor', () => {
  it('Bengals: the response’s own division and the AFC (unchanged)', () => {
    expect(divisionRowsFor(s, '4')).toBe(s.division)
    expect(abbrs(s.division)).toEqual(['CIN', 'CLE', 'PIT', 'BAL'])
    expect(conferenceRowsFor(s, '4')).toBe(s.conference)
  })

  it('Steelers share the AFC North list', () => {
    expect(divisionRowsFor(s, '23')).toBe(s.division)
    expect(teamRowFor(s, '23')).toMatchObject({ wins: 8, losses: 5, playoffSeed: 7 })
  })

  it('Bears: NFC North from the league list, in standing order, and the NFC', () => {
    expect(abbrs(divisionRowsFor(s, '3'))).toEqual(['CHI', 'DET', 'MIN', 'GB'])
    expect(conferenceRowsFor(s, '3')).toBe(s.nfc)
    expect(teamRowFor(s, '3')).toMatchObject({ wins: 11, losses: 2, playoffSeed: 2 })
  })

  it('the server adapter can build `division` for any team (default stays the AFC North)', () => {
    expect(abbrs(standingsFromEspn(afc, 'x', { nfc }, '3').division)).toEqual(['CHI', 'DET', 'MIN', 'GB'])
    expect(abbrs(standingsFromEspn(afc, 'x', { nfc }, '23').division)).toEqual(['CIN', 'CLE', 'PIT', 'BAL'])
    expect(standingsFromEspn(afc, 'x', {}, '3').division).toEqual([]) // no NFC response
  })
})

describe('standingsBehind for another team', () => {
  const finals = (n: number): Schedule =>
    ({ games: Array.from({ length: n }, (_, i) => ({ id: `g${i}`, seasonType: 'reg', state: 'post' }) as Game) }) as Schedule
  it('compares the team’s own row with its schedule', () => {
    expect(standingsBehind(s, finals(14), '23')).toBe(true) // PIT 8-5 = 13 games
    expect(standingsBehind(s, finals(13), '23')).toBe(false)
    expect(standingsBehind(s, finals(14), '3')).toBe(true) // CHI 11-2
    expect(standingsBehind(s, finals(13), '3')).toBe(false)
  })
})
