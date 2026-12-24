// Internal season model: games plus a parallel results array so hypothetical
// outcomes can be explored by copying a small array instead of the games.
import type { EngineGame, EngineInput, EngineTeam } from './types'

/** H = home win, A = away win, T = tie, null = not played (yet). */
export type Res = 'H' | 'A' | 'T' | null

export interface Model {
  input: EngineInput
  teams: EngineTeam[]
  team: Map<string, EngineTeam>
  games: EngineGame[]
  /** game indexes per team id */
  gamesOf: Map<string, number[]>
}

export interface Rec {
  w: number
  l: number
  t: number
}

export function buildModel(input: EngineInput): Model {
  const team = new Map(input.teams.map((t) => [t.id, t]))
  const seen = new Set<string>()
  const games = input.games.filter((g) => {
    if (seen.has(g.id) || !team.has(g.homeId) || !team.has(g.awayId) || g.homeId === g.awayId) return false
    seen.add(g.id)
    return true
  })
  const gamesOf = new Map<string, number[]>(input.teams.map((t) => [t.id, []]))
  games.forEach((g, i) => {
    gamesOf.get(g.homeId)!.push(i)
    gamesOf.get(g.awayId)!.push(i)
  })
  return { input, teams: input.teams, team, games, gamesOf }
}

export function initialResults(m: Model): Res[] {
  return m.games.map((g) => {
    if (!g.final || g.homeScore == null || g.awayScore == null) return null
    if (g.homeScore > g.awayScore) return 'H'
    if (g.awayScore > g.homeScore) return 'A'
    return 'T'
  })
}

export const opponent = (g: EngineGame, id: string): string => (g.homeId === id ? g.awayId : g.homeId)

export function resultFor(g: EngineGame, r: Res, id: string): 'W' | 'L' | 'T' | null {
  if (r == null) return null
  if (r === 'T') return 'T'
  const homeWon = r === 'H'
  return (g.homeId === id) === homeWon ? 'W' : 'L'
}

export function recordOf(
  m: Model,
  res: Res[],
  id: string,
  filter?: (g: EngineGame, opp: string) => boolean,
): Rec {
  const rec: Rec = { w: 0, l: 0, t: 0 }
  for (const i of m.gamesOf.get(id) ?? []) {
    const g = m.games[i]!
    const r = resultFor(g, res[i] ?? null, id)
    if (r == null) continue
    if (filter && !filter(g, opponent(g, id))) continue
    if (r === 'W') rec.w++
    else if (r === 'L') rec.l++
    else rec.t++
  }
  return rec
}

export const gamesIn = (r: Rec) => r.w + r.l + r.t
/** Win percentage with ties as half a win; null when no games. */
export const pct = (r: Rec): number | null => (gamesIn(r) === 0 ? null : (r.w + r.t / 2) / gamesIn(r))

export interface Bounds {
  /** wins so far, ties as 0.5 */
  min: Map<string, number>
  /** wins if every unplayed game is won */
  max: Map<string, number>
  unplayed: Map<string, number>
}

export function bounds(m: Model, res: Res[]): Bounds {
  const min = new Map<string, number>()
  const unplayed = new Map<string, number>()
  for (const t of m.teams) {
    min.set(t.id, 0)
    unplayed.set(t.id, 0)
  }
  m.games.forEach((g, i) => {
    const r = res[i] ?? null
    if (r == null) {
      unplayed.set(g.homeId, unplayed.get(g.homeId)! + 1)
      unplayed.set(g.awayId, unplayed.get(g.awayId)! + 1)
    } else if (r === 'T') {
      min.set(g.homeId, min.get(g.homeId)! + 0.5)
      min.set(g.awayId, min.get(g.awayId)! + 0.5)
    } else {
      const w = r === 'H' ? g.homeId : g.awayId
      min.set(w, min.get(w)! + 1)
    }
  })
  const max = new Map<string, number>()
  for (const t of m.teams) max.set(t.id, min.get(t.id)! + unplayed.get(t.id)!)
  return { min, max, unplayed }
}

/** `base` after some of its unplayed games (`changed`) got the results in `res`. Much cheaper than recounting the season. */
export function boundsAfter(m: Model, base: Bounds, res: Res[], changed: number[]): Bounds {
  const min = new Map(base.min)
  const max = new Map(base.max)
  const unplayed = new Map(base.unplayed)
  const add = (id: string, won: number) => {
    min.set(id, min.get(id)! + won)
    max.set(id, max.get(id)! + won - 1)
    unplayed.set(id, unplayed.get(id)! - 1)
  }
  for (const i of changed) {
    const g = m.games[i]!
    const r = res[i]
    add(g.homeId, r === 'H' ? 1 : r === 'T' ? 0.5 : 0)
    add(g.awayId, r === 'A' ? 1 : r === 'T' ? 0.5 : 0)
  }
  return { min, max, unplayed }
}

export const label = (m: Model, id: string) => {
  const t = m.team.get(id)
  return t?.name ?? t?.abbr ?? id
}
