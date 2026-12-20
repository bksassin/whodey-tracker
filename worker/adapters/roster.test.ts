// Roster adapter + service tests against the real Dec 20, 2026 ESPN captures (trimmed).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { athleteIdFromRef, depthFromEspn, joinLeaders, leaderFromAthlete, playersFromEspn, rawLeadersFromEspn, rosterFromEspn, unitForPosition } from './roster'
import { rosterSchema } from '../../src/lib/schemas'
import { clearCache } from '../cache'
import { getRoster } from '../services'
import app from '../index'

const dir = join(__dirname, '../../docs/research/samples')
const J = (f: string) => JSON.parse(readFileSync(join(dir, f), 'utf8'))
const ROSTER = 'espn-roster-team4-2026-12-20.json'
const LEADERS = 'espn-core-team-leaders-2026-12-20.json'

describe('roster adapter (real ESPN capture)', () => {
  const players = playersFromEspn(J(ROSTER))

  it('reads every list: 55 active, 5 IR/out, 13 practice squad', () => {
    expect(players).toHaveLength(73)
    const count = (list: string) => players.filter((p) => p.list === list).length
    expect(count('active')).toBe(55)
    expect(count('reserve')).toBe(5)
    expect(count('practice-squad')).toBe(13)
    expect(count('suspended')).toBe(0)
    expect(new Set(players.map((p) => p.id)).size).toBe(73)
  })

  it('normalizes a player (Joe Burrow)', () => {
    expect(players.find((p) => p.id === '3915511')).toEqual({
      id: '3915511',
      jersey: '9',
      name: 'Joe Burrow',
      shortName: 'J. Burrow',
      firstName: 'Joe',
      lastName: 'Burrow',
      position: 'QB',
      positionName: 'Quarterback',
      unit: 'offense',
      list: 'active',
      status: 'Active',
      injury: null,
      age: 30,
      birthDate: '1996-12-10',
      birthPlace: 'Athens, OH',
      heightIn: 76,
      height: `6' 4"`,
      weightLb: 215,
      experience: 7,
      college: 'LSU',
    })
  })

  it('side of the ball: guards without a parent, IR and practice squad by position, kicker as K', () => {
    const g = players.filter((p) => p.position === 'G')
    expect(g.length).toBeGreaterThanOrEqual(3)
    expect(g.every((p) => p.unit === 'offense')).toBe(true)
    const ir = players.filter((p) => p.list === 'reserve')
    expect(ir.map((p) => `${p.position}:${p.unit}`).sort()).toEqual(['CB:defense', 'DE:defense', 'LB:defense', 'TE:offense', 'TE:offense'])
    expect(players.filter((p) => p.unit === 'special').map((p) => p.position).sort()).toEqual(['K', 'LS', 'P'])
    expect(players.find((p) => p.name === 'Evan McPherson')).toMatchObject({ position: 'K', jersey: '2' })
    expect(unitForPosition('OT')).toBe('offense')
    expect(unitForPosition('PK')).toBe('special')
    expect(unitForPosition('NT')).toBe('defense')
  })

  it('injury designations, rookies and missing numbers', () => {
    expect(players.find((p) => p.name === 'Samaje Perine')).toMatchObject({ injury: 'Questionable', list: 'active' })
    // ESPN marks IR players "Day-To-Day"; the injury designation is what counts.
    expect(players.find((p) => p.name === 'Erick All Jr.')).toMatchObject({ injury: 'Injured Reserve', list: 'reserve', status: 'Day-To-Day' })
    expect(players.filter((p) => p.experience === 0).length).toBeGreaterThanOrEqual(5)
    const noNumber = players.filter((p) => p.jersey === null)
    expect(noNumber.length).toBe(5)
    expect(noNumber.every((p) => p.list === 'practice-squad')).toBe(true)
  })

  it('never carries photos, contracts or logos', () => {
    const json = JSON.stringify(rosterFromEspn(J(ROSTER), '2026-12-20T07:48:24.000Z'))
    expect(json).not.toMatch(/headshot|espncdn|salary|contract|logo/i)
  })

  it('leaders: six categories, joined with the roster', () => {
    const raw = rawLeadersFromEspn(J(LEADERS))
    expect(raw.map((l) => l.category)).toEqual(['passingYards', 'rushingYards', 'receivingYards', 'totalTackles', 'sacks', 'interceptions'])
    const leaders = joinLeaders(raw, players)
    expect(leaders.map((l) => `${l.label}|${l.display}|${l.name}|${l.jersey}`)).toEqual([
      'Passing yards|3,759|Joe Burrow|9',
      'Rushing yards|580|Chase Brown|30',
      "Receiving yards|1,176|Ja'Marr Chase|1",
      'Tackles|102|Barrett Carter|49',
      'Sacks|13.5|Boye Mafe|53',
      'Interceptions|4|Jordan Battle|27',
    ])
    expect(leaders[0]).toMatchObject({ value: 3759, detail: '337/476, 3759 YDS, 30 TD, 7 INT', position: 'QB', onRoster: true })
    expect(leaders[3]!.detail).toBeNull()
    expect(athleteIdFromRef('http://sports.core.api.espn.com/v2/sports/football/leagues/nfl/seasons/2026/athletes/4362628?lang=en')).toBe('4362628')
  })

  it('a leader no longer on the roster uses the looked-up athlete, or is dropped', () => {
    const raw = rawLeadersFromEspn(J(LEADERS))
    const without = players.filter((p) => p.id !== '4362238') // Chase Brown
    expect(joinLeaders(raw, without).map((l) => l.category)).not.toContain('rushingYards')
    const extra = { '4362238': leaderFromAthlete({ displayName: 'Chase Brown', shortName: 'C. Brown', jersey: '30', position: { abbreviation: 'RB' } }) }
    expect(joinLeaders(raw, without, extra).find((l) => l.category === 'rushingYards')).toMatchObject({ name: 'Chase Brown', onRoster: false })
  })

  it('full roster validates against the shared schema', () => {
    const r = rosterFromEspn(J(ROSTER), '2026-12-20T07:48:24.000Z', { leaders: joinLeaders(rawLeadersFromEspn(J(LEADERS)), players), leadersSeason: 2026 })
    expect(rosterSchema.safeParse(r).success).toBe(true)
    expect(r).toMatchObject({ season: 2026, coach: { name: 'Zac Taylor', experience: 7 }, leadersSeason: 2026 })
    expect(rosterFromEspn(J(ROSTER), 'x').leadersSeason).toBeNull()
  })
})

describe('depthFromEspn (real depth chart capture)', () => {
  const depth = depthFromEspn(J('espn-core-depthcharts-team4-2026-12-20.json'))
  const players = playersFromEspn(J('espn-roster-team4-2026-12-20.json'))
  const order = (pos: string) =>
    players
      .filter((p) => p.position === pos && p.list === 'active')
      .sort((a, b) => (depth[a.id] ?? 1e9) - (depth[b.id] ?? 1e9))
      .map((p) => p.lastName)

  it('puts the starter first, then the backups', () => {
    expect(order('QB')).toEqual(['Burrow', 'Flacco', 'Clifford'])
    expect(order('RB')).toEqual(['Brown', 'Perine', 'Brooks'])
    expect(order('WR')[0]).toBe('Chase')
  })

  it('ignores holder and return jobs, so a punt returner is ranked by his own position', () => {
    // 4384852 is the punt and kick returner (rank 1) but WR5 on offense.
    expect(depth['4384852']).toBe(502)
  })

  it('returns nothing for an empty or broken response', () => {
    expect(depthFromEspn({})).toEqual({})
    expect(depthFromEspn({ items: [{ positions: { qb: { athletes: [{ rank: 1 }] } } }] })).toEqual({})
  })
})

describe('getRoster service (mocked upstream)', () => {
  const realFetch = globalThis.fetch
  beforeEach(() => clearCache())
  afterEach(() => {
    globalThis.fetch = realFetch
  })
  const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } })
  const notFound = () => new Response('{"error":{"message":"not found","code":404}}', { status: 404 })

  it('falls back to last season when this season has no leaders yet', async () => {
    const urls: string[] = []
    globalThis.fetch = vi.fn(async (u: RequestInfo | URL) => {
      const url = String(u)
      urls.push(url)
      if (url.includes('/teams/4/roster')) return ok({ ...J(ROSTER), season: { year: 2027, type: 1 } })
      if (url.includes('/seasons/2027/types/2/teams/4/leaders')) return notFound()
      if (url.includes('/seasons/2026/types/2/teams/4/leaders')) return ok(J(LEADERS))
      return notFound()
    }) as typeof fetch
    const r = await getRoster({})
    expect(r.value.data.season).toBe(2027)
    expect(r.value.data.leadersSeason).toBe(2026)
    expect(r.value.data.leaders).toHaveLength(6)
    expect(r.value.source).toBe('espn')
    expect(urls.some((u) => u.includes('/athletes/'))).toBe(false)
  })

  it('serves the roster without leaders when the leaders call fails', async () => {
    globalThis.fetch = vi.fn(async (u: RequestInfo | URL) => (String(u).includes('/teams/4/roster') ? ok(J(ROSTER)) : notFound())) as typeof fetch
    const r = await getRoster({})
    expect(r.value.data.players).toHaveLength(73)
    expect(r.value.data.leaders).toEqual([])
    expect(r.value.data.leadersSeason).toBeNull()
    expect(r.value.source).toBe('espn(no leaders)')
    // No depth chart either: everyone is unranked and the page falls back to jersey order.
    expect(r.value.data.players.every((p) => p.depth === null)).toBe(true)
  })
})

describe('GET /api/roster?sim=', () => {
  it('serves the labelled roster fixture on localhost', async () => {
    const res = await app.request('http://localhost/api/roster?sim=regular-week', {}, {})
    expect(res.status).toBe(200)
    expect(res.headers.get('x-fixture')).toBe('TEST FIXTURE')
    const body = (await res.json()) as { players: unknown[]; leaders: unknown[] }
    expect(rosterSchema.safeParse(body).success).toBe(true)
    expect(body.players).toHaveLength(73)
    expect(body.leaders[0]).toMatchObject({ name: 'Joe Burrow', display: '3,759' })
  })
  it('every fixture has the roster', async () => {
    const res = await app.request('http://localhost/api/roster?sim=offseason-march', {}, {})
    expect(res.status).toBe(200)
  })
})
