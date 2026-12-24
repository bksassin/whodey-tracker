// Bracket view model (pure). Three cases on one screen:
//   - projected: this season before the playoffs: "if the season ended today", from current seeds;
//   - actual: ESPN's real bracket once teams are in it (live scores while games are on);
//   - past seasons (actual, complete).
// Later rounds are re-seeded by the NFL (the top seed left plays the lowest seed left), so a
// projected bracket only names Wild Card matchups; later rounds say how they'll be set.
import type { Bracket, BracketGame, BracketRound, BracketSeed, BracketTeam, Conference, GameState, StandingRow } from './types'

export interface ViewGame {
  key: string
  /** ESPN event id; null for a projected or not-yet-set game. */
  id: string | null
  round: BracketRound
  conference: Conference | null
  date: string | null
  state: GameState
  statusDetail: string
  home: BracketTeam | null
  away: BracketTeam | null
  /** Shown instead of teams when the matchup isn't set ("1 seed vs lowest seed left"). */
  note: string | null
}

export interface ByeTeam {
  id: string
  abbr: string
  name: string
  seed: number | null
}

export interface ConferenceBracket {
  conference: Conference
  /** Teams that skip the Wild Card round (1 since 2020, 1-2 before). Seed null when unknown. */
  byes: ByeTeam[]
  wildcard: ViewGame[]
  divisional: ViewGame[]
  championship: ViewGame[]
}

export interface BracketView {
  mode: 'projected' | 'actual'
  season: number
  seedsPerConference: number
  afc: ConferenceBracket
  nfc: ConferenceBracket
  superBowl: ViewGame
  champion: BracketTeam | null
}

export const ROUND_LABELS: Record<BracketRound, string> = {
  wildcard: 'Wild Card',
  divisional: 'Divisional',
  conference: 'Conference championships',
  superbowl: 'Super Bowl',
}

const byeCount = (n: number) => (n >= 7 ? 1 : 2)

/** Wild Card pairs by seed: 2v7, 3v6, 4v5 (7 seeds) or 3v6, 4v5 (6 seeds). Better seed hosts. */
export function wildCardPairs(n: number): [number, number][] {
  const byes = byeCount(n)
  const out: [number, number][] = []
  for (let hi = byes + 1, lo = n; hi < lo; hi++, lo--) out.push([hi, lo])
  return out
}

function placeholder(key: string, round: BracketRound, conference: Conference | null, note: string): ViewGame {
  return { key, id: null, round, conference, date: null, state: 'pre', statusDetail: '', home: null, away: null, note }
}

const DIV_NOTES = ['Top seed vs lowest seed left', 'Other two Wild Card winners']
const champNote = (c: Conference) => `${c} Divisional winners`
const SB_NOTE = 'AFC champion vs NFC champion'

function seedOf(row: StandingRow): BracketSeed | null {
  if (!row.playoffSeed) return null
  return {
    seed: row.playoffSeed,
    id: row.team.id,
    abbr: row.team.abbr,
    name: row.team.name,
    record: `${row.wins}-${row.losses}${row.ties ? `-${row.ties}` : ''}`,
  }
}

function seedTeam(s: BracketSeed): BracketTeam {
  return { id: s.id, abbr: s.abbr, name: s.name, seed: s.seed, score: null, winner: false }
}

/** "If the season ended today" from current standings rows (each with its playoffSeed). */
export function projectedBracket(season: number, afcRows: readonly StandingRow[], nfcRows: readonly StandingRow[]): BracketView {
  const n = season >= 2020 ? 7 : 6
  const conf = (conference: Conference, rows: readonly StandingRow[]): ConferenceBracket => {
    const seeds = rows
      .map(seedOf)
      .filter((s): s is BracketSeed => !!s && s.seed <= n)
      .sort((a, b) => a.seed - b.seed)
    const by = new Map(seeds.map((s) => [s.seed, s]))
    return {
      conference,
      byes: seeds.filter((s) => s.seed <= byeCount(n)),
      wildcard: wildCardPairs(n).map(([hi, lo]) => {
        const h = by.get(hi)
        const a = by.get(lo)
        return { ...placeholder(`${conference}-wc-${hi}`, 'wildcard', conference, h && a ? '' : 'To be decided'), home: h ? seedTeam(h) : null, away: a ? seedTeam(a) : null, note: h && a ? null : 'To be decided' }
      }),
      divisional: DIV_NOTES.map((note, i) => placeholder(`${conference}-div-${i}`, 'divisional', conference, note)),
      championship: [placeholder(`${conference}-champ`, 'conference', conference, champNote(conference))],
    }
  }
  return {
    mode: 'projected',
    season,
    seedsPerConference: n,
    afc: conf('AFC', afcRows),
    nfc: conf('NFC', nfcRows),
    superBowl: placeholder('sb', 'superbowl', null, SB_NOTE),
    champion: null,
  }
}

const hasTeams = (g: BracketGame) => !!(g.home || g.away)

/** ESPN has put at least one team into this season's bracket. */
export function bracketStarted(b: Pick<Bracket, 'games'> | null | undefined): boolean {
  return !!b?.games.some(hasTeams)
}

function toView(g: BracketGame): ViewGame {
  return { key: g.id, id: g.id, round: g.round, conference: g.conference, date: g.date || null, state: g.state, statusDetail: g.statusDetail, home: g.home, away: g.away, note: null }
}

const bestSeed = (g: ViewGame) => Math.min(g.home?.seed ?? 99, g.away?.seed ?? 99)

/**
 * Bye teams: from the seeds when they're known, else (older seasons with bad seed data) the teams
 * that play a Divisional game without having played on Wild Card weekend.
 */
function byesFor(b: Bracket, conference: Conference, n: number): ByeTeam[] {
  const fromSeeds = b.seeds[conference].filter((s) => s.seed <= byeCount(n))
  if (fromSeeds.length) return fromSeeds
  const mine = b.games.filter((g) => g.conference === conference)
  const wc = new Set(mine.filter((g) => g.round === 'wildcard').flatMap((g) => [g.home?.id, g.away?.id]))
  const out = new Map<string, ByeTeam>()
  for (const g of mine.filter((x) => x.round === 'divisional'))
    for (const t of [g.home, g.away]) if (t && !wc.has(t.id)) out.set(t.id, { id: t.id, abbr: t.abbr, name: t.name, seed: t.seed })
  return [...out.values()]
}

/** ESPN's real bracket. Slots ESPN hasn't filled (or can't place in a conference) are shown as "To be decided". */
export function actualBracket(b: Bracket): BracketView {
  const n = b.seedsPerConference
  const per: Record<Exclude<BracketRound, 'superbowl'>, number> = { wildcard: wildCardPairs(n).length, divisional: 2, conference: 1 }
  const conf = (conference: Conference): ConferenceBracket => {
    const pick = (round: Exclude<BracketRound, 'superbowl'>, note: (i: number) => string) => {
      const real = b.games.filter((g) => g.round === round && g.conference === conference)
      // Set matchups first (best seed first), then slots ESPN lists without teams yet.
      const set = real.filter(hasTeams).map(toView).sort((x, y) => bestSeed(x) - bestSeed(y) || (x.date ?? '').localeCompare(y.date ?? ''))
      const open = real.filter((g) => !hasTeams(g)).map(toView)
      const games = [...set, ...open].slice(0, per[round])
      for (let i = games.length; i < per[round]; i++) games.push(placeholder(`${conference}-${round}-${i}`, round, conference, ''))
      return games.map((g, i) => (g.home || g.away ? g : { ...g, note: note(i) }))
    }
    return {
      conference,
      byes: byesFor(b, conference, n),
      wildcard: pick('wildcard', () => 'To be decided'),
      divisional: pick('divisional', (i) => DIV_NOTES[i] ?? 'To be decided'),
      championship: pick('conference', () => champNote(conference)),
    }
  }
  const sbGame = b.games.find((g) => g.round === 'superbowl')
  const superBowl = sbGame && hasTeams(sbGame) ? toView(sbGame) : { ...placeholder('sb', 'superbowl', null, SB_NOTE), date: sbGame?.date || null }
  const champion = sbGame?.state === 'post' ? ([sbGame.home, sbGame.away].find((t) => t?.winner) ?? null) : null
  return { mode: 'actual', season: b.season, seedsPerConference: n, afc: conf('AFC'), nfc: conf('NFC'), superBowl, champion }
}

/** Seasons for the picker, newest first (2002 on: the 32-team, 12-or-14-team playoff era). */
export function bracketSeasons(current: number, first = 2002): number[] {
  const out: number[] = []
  for (let y = current; y >= first; y--) out.push(y)
  return out
}

/** `teamId` plays in this game. */
export function hasTeam(g: Pick<ViewGame, 'home' | 'away'>, teamId: string): boolean {
  return g.home?.id === teamId || g.away?.id === teamId
}
