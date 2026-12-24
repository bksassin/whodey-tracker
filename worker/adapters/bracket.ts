// Pure: ESPN postseason scoreboards (seasontype=3, weeks 1-5) + that season's AFC/NFC standings → Bracket.
// Shapes verified on docs/research/samples/espn-postseason-2025.json (full 2025 playoffs) and
// espn-postseason-2026-tbd-2026-12-23.json (this season before Week 18: every slot "TBD", ids -1/-2).
//   - Scoreboard competitors carry no seed (curatedRank 99); seeds come from the season's standings.
//   - Round comes from the game note ("AFC Wild Card Playoffs", "NFC Divisional Playoffs",
//     "AFC Championship", "Super Bowl LX"); TBD games say just "Wild Card Playoffs".
//   - Week 4 is the Pro Bowl ("NFC at AFC"), which is not part of the bracket.
import type { Bracket, BracketGame, BracketRound, BracketSeed, BracketTeam, Conference, GameState } from '../../src/lib/types'
import { arr, int, str, type Raw } from './util'

export const FIRST_BRACKET_SEASON = 2002

/** 7 seeds per conference since the 2020 season (one bye), 6 before (two byes). */
export function seedsPerConference(season: number): number {
  return season >= 2020 ? 7 : 6
}

export function roundFromNote(note: string | null, week: number | null): BracketRound | null {
  const n = (note ?? '').toLowerCase()
  if (n.includes('pro bowl')) return null
  if (n.includes('wild card')) return 'wildcard'
  if (n.includes('divisional')) return 'divisional'
  if (n.includes('championship')) return 'conference'
  if (n.includes('super bowl')) return 'superbowl'
  return week === 1 ? 'wildcard' : week === 2 ? 'divisional' : week === 3 ? 'conference' : week === 5 ? 'superbowl' : null
}

function conferenceFromNote(note: string | null): Conference | null {
  const m = /\b(AFC|NFC)\b/.exec(note ?? '')
  return m ? (m[1] as Conference) : null
}

function stateOf(x: unknown): GameState {
  const s = str(x)
  return s === 'in' || s === 'post' ? s : 'pre'
}

function team(c: Raw, seeds: Map<string, { seed: number; conference: Conference }>): BracketTeam | null {
  const id = str(c?.id) ?? str(c?.team?.id)
  const abbr = str(c?.team?.abbreviation)
  if (!id || Number(id) < 0 || !abbr || abbr === 'TBD') return null
  return {
    id,
    abbr,
    name: str(c?.team?.name) ?? str(c?.team?.shortDisplayName) ?? abbr,
    seed: seeds.get(id)?.seed ?? null,
    score: int(c?.score),
    winner: c?.winner === true,
  }
}

export function seedsFromStandings(raw: Raw, max: number): BracketSeed[] {
  const out: BracketSeed[] = []
  for (const div of arr(raw?.children)) {
    for (const e of arr(div?.standings?.entries)) {
      const stats = new Map(arr(e?.stats).map((s) => [str(s?.name), s?.value]))
      const seed = int(stats.get('playoffSeed'))
      const id = str(e?.team?.id)
      const abbr = str(e?.team?.abbreviation)
      if (!id || !abbr || seed === null || seed < 1 || seed > max) continue
      const w = int(stats.get('wins')) ?? 0
      const l = int(stats.get('losses')) ?? 0
      const t = int(stats.get('ties')) ?? 0
      out.push({ seed, id, abbr, name: str(e?.team?.name) ?? abbr, record: `${w}-${l}${t ? `-${t}` : ''}` })
    }
  }
  return out.sort((a, b) => a.seed - b.seed)
}

export function bracketGamesFromScoreboards(boards: Raw[], seeds: Map<string, { seed: number; conference: Conference }>): BracketGame[] {
  const seen = new Set<string>()
  const games: BracketGame[] = []
  for (const board of boards) {
    for (const e of arr(board?.events)) {
      const id = str(e?.id)
      const comp = arr(e?.competitions)[0]
      if (!id || !comp || seen.has(id)) continue
      const note = str(arr(comp?.notes)[0]?.headline)
      const round = roundFromNote(note, int(e?.week?.number))
      if (!round) continue
      const cs = arr(comp?.competitors)
      // Pro Bowl without a note: the "teams" are the conferences themselves.
      if (cs.some((c) => ['AFC', 'NFC'].includes(str(c?.team?.abbreviation) ?? ''))) continue
      seen.add(id)
      const home = team(cs.find((c) => c?.homeAway === 'home'), seeds)
      const away = team(cs.find((c) => c?.homeAway === 'away'), seeds)
      const conference =
        round === 'superbowl' ? null : conferenceFromNote(note) ?? seeds.get(home?.id ?? '')?.conference ?? seeds.get(away?.id ?? '')?.conference ?? null
      games.push({
        id,
        round,
        conference,
        date: str(e?.date) ?? '',
        state: stateOf(e?.status?.type?.state),
        statusDetail: str(e?.status?.type?.detail) ?? str(e?.status?.type?.shortDetail) ?? '',
        home,
        away,
      })
    }
  }
  const order: Record<BracketRound, number> = { wildcard: 0, divisional: 1, conference: 2, superbowl: 3 }
  return games.sort((a, b) => order[a.round] - order[b.round] || a.date.localeCompare(b.date))
}

export function bracketFromEspn(season: number, boards: Raw[], afc: Raw | null, nfc: Raw | null, fetchedAt: string, source = 'espn'): Bracket {
  const max = seedsPerConference(season)
  const seeds = { AFC: afc ? seedsFromStandings(afc, max) : [], NFC: nfc ? seedsFromStandings(nfc, max) : [] }
  const byId = new Map<string, { seed: number; conference: Conference }>()
  for (const conf of ['AFC', 'NFC'] as const) for (const s of seeds[conf]) byId.set(s.id, { seed: s.seed, conference: conf })
  return { season, seedsPerConference: max, games: bracketGamesFromScoreboards(boards, byId), seeds, fetchedAt, source }
}

/** The Super Bowl is final: nothing about this bracket will change. */
export function bracketComplete(b: Pick<Bracket, 'games'>): boolean {
  return b.games.some((g) => g.round === 'superbowl' && g.state === 'post')
}
