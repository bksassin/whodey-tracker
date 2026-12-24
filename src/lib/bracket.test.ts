import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { actualBracket, bracketSeasons, bracketStarted, hasBengals, projectedBracket, wildCardPairs } from './bracket'
import { bracketFromEspn } from '../../worker/adapters/bracket'
import { standingsFromEspn } from '../../worker/adapters/espn'

const J = (f: string) => JSON.parse(readFileSync(join(__dirname, '../../docs/research/samples', f), 'utf8'))

describe('Wild Card pairs', () => {
  it('2v7, 3v6, 4v5 with 7 seeds; 3v6, 4v5 with 6', () => {
    expect(wildCardPairs(7)).toEqual([[2, 7], [3, 6], [4, 5]])
    expect(wildCardPairs(6)).toEqual([[3, 6], [4, 5]])
  })
})

describe('projected bracket (real AFC standings, Dec 22 2026)', () => {
  const st = standingsFromEspn(J('espn-standings-afc-unordered-2026-12-22.json'), '2026-12-22T00:00:00Z')
  const v = projectedBracket(2026, st.conference, [])

  it('gives the 1 seed a bye and sets Wild Card matchups by seed', () => {
    expect(v.mode).toBe('projected')
    expect(v.afc.byes.map((s) => s.abbr)).toEqual(['BUF'])
    expect(v.afc.wildcard.map((g) => `${g.home?.seed} ${g.home?.abbr} v ${g.away?.seed} ${g.away?.abbr}`)).toEqual([
      '2 DEN v 7 NE',
      '3 JAX v 6 PIT',
      '4 CIN v 5 KC',
    ])
    expect(hasBengals(v.afc.wildcard[2]!)).toBe(true)
  })

  it('does not guess later rounds (the NFL re-seeds)', () => {
    expect(v.afc.divisional.map((g) => g.note)).toEqual(['Top seed vs lowest seed left', 'Other two Wild Card winners'])
    expect(v.afc.championship[0]!.note).toBe('AFC Divisional winners')
    expect(v.superBowl.note).toBe('AFC champion vs NFC champion')
  })

  it('leaves slots open when a conference has no data', () => {
    expect(v.nfc.wildcard.every((g) => g.note === 'To be decided')).toBe(true)
  })
})

describe('actual bracket (real 2025 playoffs)', () => {
  const ps = J('espn-postseason-2025.json')
  const v = actualBracket(bracketFromEspn(2025, Object.values(ps.weeks), ps.afc, ps.nfc, 'x'))

  it('fills every round and names the champion', () => {
    expect(v.afc.wildcard).toHaveLength(3)
    expect(v.nfc.divisional).toHaveLength(2)
    expect(v.afc.championship).toHaveLength(1)
    expect(v.champion?.abbr).toBe('SEA')
    expect(v.afc.byes.map((s) => s.abbr)).toEqual(['DEN'])
  })

  it('orders Wild Card games by the better seed', () => {
    const seeds = v.afc.wildcard.map((g) => Math.min(g.home?.seed ?? 99, g.away?.seed ?? 99))
    expect(seeds).toEqual([...seeds].sort((a, b) => a - b))
  })
})

describe('this season before Week 18 (all TBD)', () => {
  const ps = J('espn-postseason-2026-tbd-2026-12-23.json')
  const b = bracketFromEspn(2026, Object.values(ps.weeks), ps.afc, ps.nfc, 'x')

  it('has not started, so the screen shows the projection instead', () => {
    expect(bracketStarted(b)).toBe(false)
  })

  it('still lays out open slots if shown', () => {
    const v = actualBracket(b)
    expect(v.afc.wildcard).toHaveLength(3)
    expect(v.afc.wildcard.every((g) => g.note === 'To be decided')).toBe(true)
    expect(v.champion).toBeNull()
  })
})

describe('season picker', () => {
  it('lists newest first back to 2002', () => {
    const s = bracketSeasons(2026)
    expect(s[0]).toBe(2026)
    expect(s.at(-1)).toBe(2002)
    expect(s).toHaveLength(25)
  })
})
