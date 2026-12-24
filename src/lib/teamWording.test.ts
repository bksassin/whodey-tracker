// Everything the app says about "our" team must name the followed team. Two guards: the text helpers
// run for all 32 teams, and a scan of the source for Bengals wording left in what people can read.
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { describe, expect, it } from 'vitest'
import { splitColumn } from '@/components/odds/history/splits'
import { goalSentence } from '@/components/standings/RoadToPlayoffs'
import { ADS_CONFIG, forTeam } from '@/ads/config'
import { unofficialNotice } from './config'
import { GLOSSARY, glossaryEntry, type GlossaryId } from './glossary'
import { buildIcs, icsFileName } from './ics'
import { plainHomeAway } from './plain'
import { standingsHowTo } from './plainStandings'
import { teamProfile, TEAMS } from './teams'
import type { Game } from './types'
import { hasLocalTv, resolveWatch, watchTables } from './watch'

const opponent = { id: '99', abbr: 'OPP', name: 'Opponents', location: 'Elsewhere', displayName: 'Elsewhere Opponents' }
const game = (over: Partial<Game> = {}): Game =>
  ({
    id: '1', season: 2026, seasonType: 'reg', week: 16, weekLabel: 'Week 16', date: '2026-12-27T18:00Z', timeValid: true, state: 'pre', status: 'scheduled',
    isHome: true, neutralSite: false, opponent, venue: null, broadcasts: [{ network: 'CBS', kind: 'tv' }], ...over,
  }) as unknown as Game

/** Every text helper's output for one team. */
function textFor(id: string): string[] {
  const p = teamProfile(id)
  const t = p.team
  return [
    ...(Object.keys(GLOSSARY) as GlossaryId[]).map((g) => glossaryEntry(g, p).definition),
    ...standingsHowTo({ example: null, odds: true, team: p }).map((i) => i.meaning),
    goalSentence({ n: 3, rival: 'Rivals', left: 4, wins: 3, exact: false, team: t.name }),
    goalSentence({ n: 6, rival: null, left: 4, wins: null, exact: false, team: t.name }),
    plainHomeAway({ isHome: true, neutralSite: false, opponent, venue: null }, t),
    plainHomeAway({ isHome: false, neutralSite: false, opponent, venue: { city: 'Elsewhere' } }, t),
    unofficialNotice(t.displayName),
    forTeam(ADS_CONFIG.house.body, t.name),
    forTeam(ADS_CONFIG.house.shareText, t.name),
    splitColumn('spread', t.name),
    splitColumn('qb', t.name),
    buildIcs([game()], { teamId: id, now: 0 }).replace(/\r?\n[ \t]/g, ''),
    icsFileName([game()], 2026, id),
    ...(['reg', 'pre', 'post'] as const).flatMap((seasonType) =>
      [null, 'cincinnati', 'columbus', 'seattle'].flatMap((marketId) => {
        const w = resolveWatch(game({ seasonType }), { marketId, marketConfidence: marketId ? 'user' : null }, watchTables(id))
        return [w.network ?? '', ...w.notes, ...w.radio, ...w.streaming, ...w.inMarketStreaming]
      }),
    ),
  ]
}

describe('text helpers name the followed team', () => {
  for (const { id, name, abbr } of TEAMS) {
    if (abbr === 'CIN') continue
    it(name, () => {
      const divisionMate = teamProfile(id).rivalIds.includes('4')
      const lines = textFor(id)
      expect(lines.filter((l) => /Cincinnati|who dey(?! tracker)/i.test(l))).toEqual([])
      const bengals = lines.filter((l) => /bengals/i.test(l))
      // The Ravens', Browns' and Steelers' division really includes the Bengals: two lines say so.
      expect(bengals).toHaveLength(divisionMate ? 2 : 0)
      expect(lines.some((l) => l.includes(name))).toBe(true)
      expect(lines.join('\n')).not.toMatch(/undefined|\{team\}/)
    })
  }

  it('names the conference side and an opponent other than the team itself', () => {
    expect(glossaryEntry('conference', teamProfile('3')).definition).toContain('the AFC and the NFC (the Bears’ side)')
    expect(glossaryEntry('conference').definition).toContain('the AFC (the Bengals’ side) and the NFC')
    expect(glossaryEntry('home-away').definition).toContain('“CIN at KC” means the Bengals are away in Kansas City')
    expect(glossaryEntry('home-away', teamProfile('12')).definition).toContain('“KC at BUF” means the Chiefs are away in Buffalo')
  })
})

describe('where to watch without a known TV area', () => {
  it('never says a game is local, guaranteed or out of market', () => {
    for (const marketId of ['cincinnati', 'columbus', 'chicago', 'seattle']) {
      for (const marketConfidence of ['user', 'exact', 'approximate'] as const) {
        const w = resolveWatch(game(), { marketId, marketConfidence }, watchTables('3'))
        expect(w.kind).toBe('regional_unconfirmed')
        expect(w.notes.join(' ')).not.toMatch(/guaranteed|Likely not/)
      }
    }
  })
  it('keeps the Bengals tables for the Bengals', () => {
    expect(hasLocalTv('4')).toBe(true)
    expect(resolveWatch(game(), { marketId: 'cincinnati', marketConfidence: 'user' }, watchTables('4')).kind).toBe('confirmed_local')
  })
})

describe('source scan', () => {
  // What may still name the Bengals or Cincinnati in code, and why.
  const ALLOWED: Record<string, string> = {
    'lib/teams.ts': 'the team list',
    'lib/config.ts': 'Bengals.com credit, shown only for the Bengals',
    'lib/watch.ts': 'Bengals TV area, used only for the Bengals (Phase 5)',
    'lib/schemas.ts': 'news source id',
    'lib/types.ts': 'news source id',
    'components/home/NewsList.tsx': 'news source label',
    'routes/Privacy.tsx': 'names Bengals.com as a news source',
  }
  const root = join(process.cwd(), 'src')
  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((f) => {
      const p = join(dir, f)
      if (statSync(p).isDirectory()) return /^__/.test(f) ? [] : files(p)
      return /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f) ? [p] : []
    })
  const code = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1')

  it('finds no other Bengals wording', () => {
    const hits = files(root)
      .filter((p) => /\bBengals\b|Cincinnati|bengals\.com|CIN /.test(code(readFileSync(p, 'utf8'))))
      .map((p) => relative(root, p).split(sep).join('/'))
      .filter((p) => !(p in ALLOWED))
    expect(hits).toEqual([])
  })
})
