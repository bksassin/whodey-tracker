// Bracket adapter against real ESPN captures: the full 2025 playoffs and this season's all-TBD slots.
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { bracketComplete, bracketFromEspn, roundFromNote, seedsPerConference } from './bracket'
import { bracketSchema } from '../../src/lib/schemas'
import app from '../index'

const J = (f: string) => JSON.parse(readFileSync(join(__dirname, '../../docs/research/samples', f), 'utf8'))
const T = '2026-12-23T00:00:00.000Z'

describe('2025 playoffs (real capture)', () => {
  const ps = J('espn-postseason-2025.json')
  const b = bracketFromEspn(2025, Object.values(ps.weeks), ps.afc, ps.nfc, T)

  it('has every round and leaves out the Pro Bowl', () => {
    expect(bracketSchema.safeParse(b).success).toBe(true)
    const count = (r: string) => b.games.filter((g) => g.round === r).length
    expect([count('wildcard'), count('divisional'), count('conference'), count('superbowl')]).toEqual([6, 4, 2, 1])
    expect(b.games.some((g) => [g.home?.abbr, g.away?.abbr].includes('AFC'))).toBe(false)
    expect(bracketComplete(b)).toBe(true)
  })

  it('takes seeds from that season’s standings', () => {
    expect(b.seedsPerConference).toBe(7)
    expect(b.seeds.AFC.map((s) => s.abbr)).toEqual(['DEN', 'NE', 'JAX', 'PIT', 'HOU', 'BUF', 'LAC'])
    expect(b.seeds.AFC[0]).toMatchObject({ seed: 1, record: '14-3' })
    expect(b.seeds.NFC).toHaveLength(7)
  })

  it('names the conference, winner, score and seed of each game', () => {
    const sb = b.games.find((g) => g.round === 'superbowl')!
    expect(sb.conference).toBeNull()
    const winner = [sb.home, sb.away].find((t) => t?.winner)
    expect(winner).toMatchObject({ abbr: 'SEA', score: 29 })
    const afcTitle = b.games.find((g) => g.round === 'conference' && g.conference === 'AFC')!
    expect([afcTitle.home?.abbr, afcTitle.away?.abbr].sort()).toEqual(['DEN', 'NE'])
    expect(afcTitle.home?.seed ?? afcTitle.away?.seed).not.toBeNull()
    expect(b.games.filter((g) => g.round === 'wildcard').every((g) => g.conference !== null)).toBe(true)
  })
})

describe('this season before Week 18 (real capture: every slot TBD)', () => {
  const ps = J('espn-postseason-2026-tbd-2026-12-23.json')
  const b = bracketFromEspn(2026, Object.values(ps.weeks), ps.afc, ps.nfc, T)

  it('keeps the games with no teams and is not complete', () => {
    expect(b.games.filter((g) => g.round === 'wildcard')).toHaveLength(6)
    expect(b.games.every((g) => g.home === null && g.away === null)).toBe(true)
    expect(bracketComplete(b)).toBe(false)
  })

  it('still has the current seeds (Bengals 4th in the AFC)', () => {
    expect(b.seeds.AFC.find((s) => s.abbr === 'CIN')?.seed).toBe(4)
  })
})

describe('helpers', () => {
  it('reads the round from ESPN notes, else the week', () => {
    expect(roundFromNote('NFC Wild Card Playoffs', 1)).toBe('wildcard')
    expect(roundFromNote('AFC Championship', 3)).toBe('conference')
    expect(roundFromNote('Super Bowl LX', 5)).toBe('superbowl')
    expect(roundFromNote('Pro Bowl', 4)).toBeNull()
    expect(roundFromNote(null, 2)).toBe('divisional')
    expect(roundFromNote(null, 4)).toBeNull()
  })

  it('6 seeds before 2020, 7 after', () => {
    expect(seedsPerConference(2019)).toBe(6)
    expect(seedsPerConference(2020)).toBe(7)
  })
})

describe('GET /api/bracket', () => {
  it('serves the labelled fixture on localhost', async () => {
    const res = await app.request('http://localhost/api/bracket?sim=regular-week', {}, {})
    expect(res.status).toBe(200)
    expect(res.headers.get('x-fixture')).toBe('TEST FIXTURE')
    expect(bracketSchema.safeParse(await res.json()).success).toBe(true)
  })

  it('rejects seasons before 2002', async () => {
    const res = await app.request('http://localhost/api/bracket?season=1999', {}, {})
    expect(res.status).toBe(400)
  })
})

describe('2005 playoffs (real capture: ESPN seeds incomplete and wrong)', () => {
  const ps = J('espn-postseason-2005.json')
  const b = bracketFromEspn(2005, Object.values(ps.weeks), ps.afc, ps.nfc, T)

  it('drops the seeds instead of showing wrong ones (ESPN had CIN 5th; it was 3rd)', () => {
    expect(b.seedsPerConference).toBe(6)
    expect(b.seeds.AFC).toEqual([])
    expect(b.games.flatMap((g) => [g.home?.seed, g.away?.seed]).every((s) => s == null)).toBe(true)
  })

  it('places every game in a conference, even when the note names none', () => {
    const div = b.games.filter((g) => g.round === 'divisional')
    expect(div).toHaveLength(4)
    expect(div.every((g) => g.conference === 'AFC' || g.conference === 'NFC')).toBe(true)
    expect(div.filter((g) => g.conference === 'AFC')).toHaveLength(2)
  })

  it('finds the bye teams from the games', async () => {
    const { actualBracket } = await import('../../src/lib/bracket')
    const v = actualBracket(b)
    expect(v.afc.byes.map((t) => t.abbr).sort()).toEqual(['DEN', 'IND'])
    expect(v.nfc.byes.map((t) => t.abbr).sort()).toEqual(['CHI', 'SEA'])
    expect(v.champion?.abbr).toBe('PIT')
  })
})
