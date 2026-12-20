import { describe, expect, it } from 'vitest'
import rosterFixture from '../../fixtures/regular-week/roster.json'
import { rosterSchema } from './schemas'
import { POSITIONS } from './glossary'
import {
  byNumber,
  expLabel,
  fmtBirthDate,
  groupKeyFor,
  groupRoster,
  leadsFor,
  metaLine,
  normalizeName,
  POSITION_GROUPS,
  positionEntry,
  positionHelp,
  searchPlayers,
  statusLabel,
  statusShort,
} from './roster'
import type { RosterPlayer } from './types'

// TEST FIXTURE: the real Dec 20, 2026 ESPN roster, run through the Worker adapter.
const roster = rosterSchema.parse(rosterFixture)
const players = roster.players
const byName = (n: string) => players.find((p) => p.name === n)!

const p = (over: Partial<RosterPlayer>): RosterPlayer => ({
  id: 'x',
  jersey: null,
  name: 'Test Player',
  shortName: 'T. Player',
  firstName: 'Test',
  lastName: 'Player',
  position: 'WR',
  positionName: 'Wide Receiver',
  unit: 'offense',
  list: 'active',
  status: 'Active',
  injury: null,
  age: null,
  birthDate: null,
  birthPlace: null,
  heightIn: null,
  height: null,
  weightLb: null,
  experience: null,
  college: null,
  ...over,
})

describe('position groups', () => {
  it('maps ESPN positions to groups', () => {
    expect(['OT', 'G', 'C'].map(groupKeyFor)).toEqual(['OL', 'OL', 'OL'])
    expect(['DE', 'DT'].map(groupKeyFor)).toEqual(['DL', 'DL'])
    expect(['K', 'PK', 'P', 'LS', 'XYZ'].map(groupKeyFor)).toEqual(['K', 'K', 'P', 'LS', 'other'])
  })

  it('offense in order QB, RB, WR, TE, OL; each group by depth chart, then number', () => {
    const v = groupRoster(players, 'offense')
    expect(v.groups.map((g) => g.key)).toEqual(['QB', 'RB', 'WR', 'TE', 'OL'])
    expect(v.groups[0]!.players.map((x) => `${x.jersey} ${x.name}`)).toEqual(['9 Joe Burrow', '16 Joe Flacco', '4 Sean Clifford'])
    for (const g of v.groups) {
      // Ranked players first (in rank order); anyone not on the depth chart follows, by number.
      const ranked = g.players.filter((x) => x.depth != null).map((x) => x.depth!)
      expect(ranked).toEqual([...ranked].sort((a, b) => a - b))
      const rest = g.players.filter((x) => x.depth == null).map((x) => Number(x.jersey))
      expect(rest).toEqual([...rest].sort((a, b) => a - b))
      expect(g.players.slice(0, ranked.length).every((x) => x.depth != null)).toBe(true)
    }
    expect(v.groups.find((g) => g.key === 'OL')!.players.map((x) => x.position).sort()).toEqual(['C', 'C', 'C', 'G', 'G', 'G', 'OT', 'OT', 'OT', 'OT'])
    // IR and practice squad are listed apart from the active groups.
    expect(v.reserve.map((x) => x.name).sort()).toEqual(['Erick All Jr.', 'Tanner Hudson'])
    expect(v.practice.length).toBe(6)
    expect(v.groups.flatMap((g) => g.players).every((x) => x.list === 'active')).toBe(true)
  })

  it('defense DL, LB, CB, S and special teams K, P, LS', () => {
    expect(groupRoster(players, 'defense').groups.map((g) => g.key)).toEqual(['DL', 'LB', 'CB', 'S'])
    const st = groupRoster(players, 'special')
    expect(st.groups.map((g) => `${g.key}:${g.players[0]!.name}`)).toEqual(['K:Evan McPherson', 'P:Ryan Rehkow', 'LS:William Wagner'])
    expect(st.reserve).toEqual([])
  })

  it('reserve and practice squad sort by position, then number; no number sorts last', () => {
    const ps = groupRoster(players, 'defense').practice
    const order = ps.map((x) => POSITION_GROUPS.findIndex((g) => g.key === groupKeyFor(x.position)))
    expect(order).toEqual([...order].sort((a, b) => a - b))
    const sorted = [p({ id: 'a', jersey: null, lastName: 'A' }), p({ id: 'b', jersey: '88' }), p({ id: 'c', jersey: '1' }), p({ id: 'd', jersey: '00' })].sort(byNumber)
    expect(sorted.map((x) => x.id)).toEqual(['d', 'c', 'b', 'a'])
  })
})

describe('search', () => {
  it('by jersey number, with or without #', () => {
    expect(searchPlayers(players, '9').map((x) => x.name)).toEqual(['Joe Burrow'])
    expect(searchPlayers(players, '#1').map((x) => x.name)).toEqual(["Ja'Marr Chase"])
    expect(searchPlayers(players, '99').map((x) => x.name)).toEqual(['Myles Murphy'])
  })

  it('by name: case, apostrophes and partial words', () => {
    expect(searchPlayers(players, 'jamarr').map((x) => x.name)).toEqual(["Ja'Marr Chase"])
    expect(searchPlayers(players, 'BURROW').map((x) => x.name)).toEqual(['Joe Burrow'])
    expect(searchPlayers(players, 'ja ch').map((x) => x.name)).toEqual(["Ja'Marr Chase"])
    const chase = searchPlayers(players, 'chase').map((x) => x.name)
    expect(chase).toEqual(expect.arrayContaining(["Ja'Marr Chase", 'Chase Brown']))
    // Results come back by number: Chase (1) before Brown (30).
    expect(chase.indexOf("Ja'Marr Chase")).toBeLessThan(chase.indexOf('Chase Brown'))
  })

  it('searches every list and returns nothing for blanks or no match', () => {
    expect(searchPlayers(players, 'erick all').map((x) => x.list)).toEqual(['reserve'])
    expect(searchPlayers(players, '   ')).toEqual([])
    expect(searchPlayers(players, 'zzzz')).toEqual([])
    expect(normalizeName("  Ja'Marr  Chasé ")).toBe('jamarr chase')
  })
})

describe('row text', () => {
  it('meta line: age, height, weight, experience, college', () => {
    expect(metaLine(byName('Joe Burrow'))).toBe(`Age 30 · 6' 4" · 215 lbs · Exp 7 · LSU`)
    const rookie = players.find((x) => x.experience === 0)!
    expect(metaLine(rookie)).toContain('Exp R')
    expect(metaLine(p({}))).toBe('')
    expect(expLabel(0)).toBe('R')
    expect(expLabel(null)).toBeNull()
  })

  it('status chips: injury designation first, IR shortened', () => {
    expect(statusLabel(byName('Samaje Perine'))).toBe('Questionable')
    expect(statusLabel(byName('Erick All Jr.'))).toBe('Injured Reserve')
    expect(statusShort('Injured Reserve')).toBe('IR')
    expect(statusShort('Questionable')).toBe('Questionable')
    expect(statusLabel(byName('Joe Burrow'))).toBeNull()
    expect(statusLabel(p({ list: 'suspended' }))).toBe('Suspended')
    expect(statusLabel(p({ list: 'reserve' }))).toBe('Out')
  })

  it('birth date without a time zone shift', () => {
    expect(fmtBirthDate('1996-12-10')).toBe('Dec 10, 1996')
  })
})

describe('"New to football" position notes', () => {
  it('every position group shown has a plain description', () => {
    for (const g of POSITION_GROUPS) expect(positionHelp(g.key), g.key).toMatch(new RegExp(`^${g.key} — `))
    expect(positionHelp('QB')).toBe(`QB — Quarterback. ${POSITIONS.find((x) => x.abbr === 'QB')!.line}`)
    expect(positionHelp('LS')).toMatch(/^LS — Long snapper\. Snaps the ball/)
    expect(positionHelp('other')).toBeNull()
  })

  it('players map to their group entry', () => {
    expect(positionEntry('OT')?.name).toBe('Offensive line')
    expect(positionEntry('DE')?.name).toBe('Defensive line')
    expect(positionEntry('K')?.name).toBe('Kicker')
  })
})

describe('leaders', () => {
  it('fixture has the six leaders; leadsFor finds a player\'s', () => {
    expect(roster.leaders).toHaveLength(6)
    expect(leadsFor('3915511', roster.leaders).map((l) => l.label)).toEqual(['Passing yards'])
    expect(leadsFor(byName('Samaje Perine').id, roster.leaders)).toEqual([])
  })
})

describe('depth chart order', () => {
  it('lists QBs starter first (fixture from the real depth chart), not by jersey number', () => {
    const roster = rosterSchema.parse(rosterFixture)
    const qbs = groupRoster(roster.players, 'offense').groups.find((g) => g.key === 'QB')
    expect(qbs?.players.map((p) => p.name)).toEqual(['Joe Burrow', 'Joe Flacco', 'Sean Clifford'])
  })

  it('falls back to jersey number for players not on the depth chart', () => {
    const roster = rosterSchema.parse(rosterFixture)
    const noDepth = roster.players.map((p) => ({ ...p, depth: null }))
    const qbs = groupRoster(noDepth, 'offense').groups.find((g) => g.key === 'QB')
    expect(qbs?.players.map((p) => p.jersey)).toEqual(['4', '9', '16'])
  })
})
