// Local TV and radio data for every team (src/data/team-media.json, affiliates.json, markets.json).
import { describe, expect, it } from 'vitest'
import media from '@/data/team-media.json'
import type { Broadcast, Game } from './types'
import { AFFILIATES, MARKETS, haversineKm, marketById } from './markets'
import { TEAMS, teamById } from './teams'
import { cardNotes, resolveWatch, teamAreaMarkets, watchTables } from './watch'

const teams = media.teams as Record<string, { abbr: string; homeMarkets: string[]; flagships: { label: string }[] }>
const others = TEAMS.filter((t) => t.id !== '4')

const game = (teamId: string, network: string, over: Partial<Game> = {}): Game => {
  const me = teamById(teamId)!
  const opp = teamById(teamId === '33' ? '5' : '33')!
  return {
    id: '1', season: 2026, seasonType: 'reg', week: 16, weekLabel: 'Week 16', date: '2026-12-27T18:00Z', timeValid: true,
    state: 'pre', status: 'scheduled', statusDetail: '', home: me, away: opp, homeScore: null, awayScore: null, venue: null,
    neutralSite: false, broadcasts: [{ network, kind: 'tv' } as Broadcast], isHome: true, opponent: opp, result: null, overtime: false, ...over,
  }
}
const at = (marketId: string | null) => ({ marketId, marketConfidence: marketId ? ('user' as const) : null })

describe('data', () => {
  it('covers the 31 other teams, each with a listed home market near the others', () => {
    expect(Object.keys(teams).sort()).toEqual(others.map((t) => t.id).sort())
    for (const t of others) {
      const m = teams[t.id]!
      expect(m.abbr).toBe(t.abbr)
      expect(m.homeMarkets.length, t.abbr).toBeGreaterThan(0)
      const main = marketById(m.homeMarkets[0]!)!
      for (const id of m.homeMarkets) {
        const x = marketById(id)
        expect(x, `${t.abbr} ${id}`).toBeDefined()
        expect(haversineKm(main.lat, main.lon, x!.lat, x!.lon), `${t.abbr} ${id}`).toBeLessThan(420)
      }
    }
  })
  it('shared cities share their main market', () => {
    expect(teams['19']!.homeMarkets[0]).toBe(teams['20']!.homeMarkets[0])
    expect(teams['14']!.homeMarkets[0]).toBe(teams['24']!.homeMarkets[0])
  })
  it('every home market knows its CBS and FOX station; ids and call signs are well formed', () => {
    for (const t of others)
      for (const id of teams[t.id]!.homeMarkets) for (const net of ['CBS', 'FOX'] as const) expect(AFFILIATES[id]?.[net], `${id} ${net}`).toBeDefined()
    const ids = MARKETS.map((m) => m.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const [id, nets] of Object.entries(AFFILIATES)) {
      expect(ids).toContain(id)
      for (const a of Object.values(nets)) {
        expect(a.callSign, id).toMatch(/^[KW][A-Z0-9]{2,3}(-[A-Z0-9]{2,3})?$/)
        if (a.channel !== null) expect(a.channel, `${id} ${a.callSign}`).toMatch(/^\d{1,2}(\.(\d{1,2}|x))?$/)
      }
    }
  })
  it('one station never shows as the same network in two markets', () => {
    const seen = new Map<string, string>()
    for (const [id, nets] of Object.entries(AFFILIATES))
      for (const [net, a] of Object.entries(nets)) {
        const key = `${a.callSign} ${net}`
        expect(seen.get(key), `${key} in ${id}`).toBeUndefined()
        seen.set(key, id)
      }
  })
})

describe('where to watch, every other team', () => {
  it.each(others.map((t) => [t.name, t.id] as const))('%s', (name, id) => {
    const tables = watchTables(id)
    for (const m of teams[id]!.homeMarkets)
      for (const net of ['CBS', 'FOX'] as const) {
        const w = resolveWatch(game(id, net), at(m), tables)
        expect(w.kind).toBe('confirmed_local')
        expect(w.station?.callSign).toBe(AFFILIATES[m]![net]!.callSign)
        expect(w.notes).toContain(`${name} home market: local carriage is guaranteed.`)
        expect(cardNotes(w).join(' ')).not.toMatch(/guaranteed/)
      }
    // Anywhere else: the local station by name, never a claim either way.
    const away = MARKETS.find((m) => !teams[id]!.homeMarkets.includes(m.id) && AFFILIATES[m.id]?.FOX)!
    const w = resolveWatch(game(id, 'FOX'), at(away.id), tables)
    expect(w.kind).toBe('regional_unconfirmed')
    expect(w.station).not.toBeNull()
    // Streaming games: free at home, but no invented station.
    const prime = resolveWatch(game(id, 'Prime Video'), at(teams[id]!.homeMarkets[0]!), tables).notes.join(' ')
    expect(prime).toContain(`the ${name}' home markets`)
    expect(prime).not.toMatch(/typically|WCPO/)
    expect(w.radio.length).toBeGreaterThan(0)
    expect(w.radio).not.toContain('700 WLW')
    expect(teamAreaMarkets(id)).toEqual(teams[id]!.homeMarkets)
  })
  it('the Bengals keep their researched area', () => {
    expect(teamAreaMarkets('4')).toHaveLength(8)
    expect(resolveWatch(game('4', 'FOX'), at('denver'), watchTables('4')).kind).toBe('out_of_market')
    expect(resolveWatch(game('4', 'FOX'), at('seattle'), watchTables('4')).station).toBeNull()
  })
})
