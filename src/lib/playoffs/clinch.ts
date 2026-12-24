// Clinch / elimination tests and magic numbers.
//
// Everything works on win bounds: min = wins so far (ties 0.5), max = min + unplayed games.
// "strict" mode never relies on a tiebreaker: a rival that can merely TIE the focus team
// counts as able to finish ahead. "lenient" mode lets every such tie break the focus
// team's way; a clinch that is lenient-only is reported as uncertain ("depends on tiebreakers").
// The one exception is the two-team division race, which is enumerated exactly and
// resolved with the implemented division tiebreakers.
import { type Model, type Res, type Bounds, bounds } from './model'
import { divisionPick } from './tiebreakers'

const wildCards = (c: Ctx) => c.m.input.wildCards ?? 3
export type Mode = 'strict' | 'lenient'
const MAX_EXACT_GAMES = 12

interface Ctx {
  m: Model
  res: Res[]
  b: Bounds
  F: string
}

export function makeCtx(m: Model, res: Res[], F: string): Ctx {
  return { m, res, b: bounds(m, res), F }
}

const conf = (c: Ctx, id: string) => c.m.team.get(id)!.conference
const div = (c: Ctx, id: string) => c.m.team.get(id)!.division
const confOthers = (c: Ctx) => c.m.teams.filter((t) => t.id !== c.F && t.conference === conf(c, c.F)).map((t) => t.id)
const divOthers = (c: Ctx) => confOthers(c).filter((id) => div(c, id) === div(c, c.F))

/** Teams that can reach (strict: >=, lenient: >) the focus team's guaranteed wins `floor`. */
function threats(c: Ctx, ids: string[], floor: number, mode: Mode): string[] {
  return ids.filter((id) => (mode === 'strict' ? c.b.max.get(id)! >= floor : c.b.max.get(id)! > floor))
}

export interface ExactTwo {
  /** focus team wins the division in every W/L completion of the two teams' games */
  strict: boolean
  /** ... or the tie is unresolved by the implemented tiebreakers */
  lenient: boolean
  /** smallest m such that (focus wins + rival losses in remaining games) >= m guarantees the title */
  magic: number | null
}

const exactCache = new WeakMap<Model, Map<string, ExactTwo>>()

/**
 * Exact two-team division race: enumerate every W/L outcome of the focus team's and the
 * rival's unplayed games (<= 3^7 with ties, else 2^n W/L only; at most 8 games with four weeks left)
 * and resolve equal records with the division tiebreakers. Head-to-head, division record,
 * common games and conference record depend only on these two teams' games, so they are exact;
 * strength of victory/schedule depend on other games and leave the tie unresolved.
 */
export function exactTwoTeam(c: Ctx, R: string): ExactTwo | null {
  let cache = exactCache.get(c.m)
  if (!cache) exactCache.set(c.m, (cache = new Map()))
  const all = [...new Set([...(c.m.gamesOf.get(c.F) ?? []), ...(c.m.gamesOf.get(R) ?? [])])]
  // the answer depends only on these two teams' games
  const key = `${c.F}|${R}|${all.map((i) => c.res[i] ?? "-").join("")}`
  const hit = cache.get(key)
  if (hit) return hit
  const idx = all.filter((i) => c.res[i] == null)
  if (idx.length > MAX_EXACT_GAMES) return null
  const res = [...c.res]
  const baseF = c.b.min.get(c.F)!
  const baseR = c.b.min.get(R)!
  // per count c (focus wins + rival losses): did any branch with that count fail?
  const failAt = new Map<number, boolean>()
  let strict = true
  let lenient = true
  const radix = idx.length <= 7 ? 3 : 2 // enumerate future ties when small enough
  const total = radix ** idx.length
  for (let p = 0; p < total; p++) {
    let fw = 0
    let rw = 0
    let count = 0
    let x = p
    for (const gi of idx) {
      const g = c.m.games[gi]!
      const r = x % radix
      x = Math.floor(x / radix)
      if (r === 2) {
        res[gi] = "T"
        if (g.homeId === c.F || g.awayId === c.F) { fw += 0.5; count += 0.5 }
        if (g.homeId === R || g.awayId === R) { rw += 0.5; count += 0.5 }
        continue
      }
      res[gi] = r === 0 ? "H" : "A"
      const winner = r === 0 ? g.homeId : g.awayId
      const loser = r === 0 ? g.awayId : g.homeId
      if (winner === c.F) { fw++; count++ }
      if (winner === R) rw++
      if (loser === R) count++
    }
    const f = baseF + fw
    const r = baseR + rw
    let outcome: 'F' | 'R' | '?'
    if (f > r) outcome = 'F'
    else if (r > f) outcome = 'R'
    else {
      const p = divisionPick({ m: c.m, res, requireComplete: true }, [c.F, R])
      outcome = p.winner == null ? '?' : p.winner === c.F ? 'F' : 'R'
    }
    if (outcome !== 'F') {
      strict = false
      failAt.set(count, true)
    }
    if (outcome === 'R') lenient = false
  }
  // games between the two count twice (a focus win is also a rival loss)
  const achievable = idx.reduce((sum, gi) => {
    const g = c.m.games[gi]!
    const both = [g.homeId, g.awayId]
    return sum + (both.includes(c.F) && both.includes(R) ? 2 : 1)
  }, 0)
  let magic: number | null = null
  for (let mm = 1; mm <= achievable; mm++) {
    if ([...failAt.keys()].every((k) => k < mm)) {
      magic = mm
      break
    }
  }
  const out = { strict, lenient, magic }
  cache.set(key, out)
  return out
}

export function divisionClinched(c: Ctx, mode: Mode): boolean {
  const floor = c.b.min.get(c.F)!
  const strictRivals = threats(c, divOthers(c), floor, 'strict')
  if (strictRivals.length === 0) return true
  if (strictRivals.length === 1) {
    const ex = exactTwoTeam(c, strictRivals[0]!)
    if (ex) return mode === 'strict' ? ex.strict : ex.lenient
  }
  return mode === 'lenient' && threats(c, divOthers(c), floor, 'lenient').length === 0
}

/**
 * Playoff spot. The focus team misses only if it does not win its division AND three (wild-card
 * count) non-division-winners finish ahead of it. In a division where k teams can reach the focus
 * team's floor, at most k-1 of them can be non-winners (the winner has the most wins).
 * This ignores that those teams play each other (it is conservative: it may announce a
 * clinch later than the NFL does, never earlier).
 */
export function playoffClinched(c: Ctx, mode: Mode, floorOverride?: number): boolean {
  const floor = floorOverride ?? c.b.min.get(c.F)!
  if (floorOverride == null && divisionClinched(c, mode)) return true
  const t = threats(c, confOthers(c), floor, mode)
  if (t.filter((id) => div(c, id) === div(c, c.F)).length === 0) return true
  const perDiv = new Map<string, string[]>()
  for (const id of t) perDiv.set(div(c, id), [...(perDiv.get(div(c, id)) ?? []), id])
  let blockers = 0
  for (const ids of perDiv.values()) blockers += Math.max(0, maxSimultaneous(c, ids, floor, mode) - 1)
  return blockers < wildCards(c)
}

const simultaneousCache = new WeakMap<Model, Map<string, number>>()

/**
 * How many of these same-division teams can reach the floor at the same time, given the
 * games they still play against each other (enumerated; games against anyone else are
 * assumed won). E.g. two rivals who meet twice cannot both win out.
 */
export function maxSimultaneous(c: Ctx, ids: string[], floor: number, mode: Mode): number {
  if (ids.length <= 1) return ids.length
  const set = new Set(ids)
  const internal = [...new Set(ids.flatMap((id) => c.m.gamesOf.get(id) ?? []))].filter((i) => {
    const g = c.m.games[i]!
    return c.res[i] == null && set.has(g.homeId) && set.has(g.awayId)
  })
  // ties are enumerated too (a tie can let two teams each gain the half win they need)
  if (internal.length === 0 || internal.length > 7) return ids.length
  const gap = new Map(ids.map((id) => [id, floor - c.b.min.get(id)!]))
  const external = new Map(ids.map((id) => [id, c.b.unplayed.get(id)!]))
  for (const i of internal) {
    const g = c.m.games[i]!
    external.set(g.homeId, external.get(g.homeId)! - 1)
    external.set(g.awayId, external.get(g.awayId)! - 1)
  }
  // Thousands of outcomes of this week's games ask the same question: answer each distinct one once.
  let cache = simultaneousCache.get(c.m)
  if (!cache) simultaneousCache.set(c.m, (cache = new Map()))
  // All that matters is how many wins each team still needs from the games among them (-1: none).
  const key = `${mode}|${internal.join()}|${ids.map((id) => `${id}:${Math.max(-1, gap.get(id)! - external.get(id)!)}`).join()}`
  const hit = cache.get(key)
  if (hit != null) return hit
  const reaches = (id: string, w: number) => (mode === "strict" ? w >= gap.get(id)! - 1e-9 : w > gap.get(id)! + 1e-9)
  let best = 0
  const total = 3 ** internal.length
  for (let p = 0; p < total && best < ids.length; p++) {
    const wins = new Map(external)
    let x = p
    for (const i of internal) {
      const g = c.m.games[i]!
      const r = x % 3
      x = Math.floor(x / 3)
      if (r === 2) {
        wins.set(g.homeId, wins.get(g.homeId)! + 0.5)
        wins.set(g.awayId, wins.get(g.awayId)! + 0.5)
      } else {
        const w = r === 0 ? g.homeId : g.awayId
        wins.set(w, wins.get(w)! + 1)
      }
    }
    const n = ids.filter((id) => reaches(id, wins.get(id)!)).length
    if (n > best) best = n
  }
  cache.set(key, best)
  return best
}

/** No other conference team can reach the focus team's floor. */
export function byeClinched(c: Ctx, mode: Mode): boolean {
  return threats(c, confOthers(c), c.b.min.get(c.F)!, mode).length === 0
}

const surelyAhead = (c: Ctx, ids: string[]) => ids.filter((id) => c.b.min.get(id)! > c.b.max.get(c.F)!)

export const divisionEliminated = (c: Ctx) => surelyAhead(c, divOthers(c)).length > 0
export const byeEliminated = (c: Ctx) => surelyAhead(c, confOthers(c)).length > 0

export function playoffEliminated(c: Ctx): boolean {
  if (!divisionEliminated(c)) return false
  const ahead = surelyAhead(c, confOthers(c))
  const perDiv = new Map<string, number>()
  for (const id of ahead) perDiv.set(div(c, id), (perDiv.get(div(c, id)) ?? 0) + 1)
  let nonWinners = 0
  for (const k of perDiv.values()) nonWinners += Math.max(0, k - 1)
  return nonWinners >= wildCards(c)
}

const classic = (rivalMax: number, floor: number) => Math.floor(rivalMax - floor + 1e-9) + 1

export interface Magic {
  value: number | null
  rival: string | null
  exact: boolean
}

/** Rival with the most possible wins; on equal maxima the one with more wins already. */
const strongest = (c: Ctx, ids: string[]) =>
  ids.reduce((a, b) => {
    const d = c.b.max.get(b)! - c.b.max.get(a)!
    return d > 0 || (d === 0 && c.b.min.get(b)! > c.b.min.get(a)!) ? b : a
  })

export function divisionMagic(c: Ctx): Magic {
  if (divisionClinched(c, 'strict') || divisionEliminated(c)) return { value: null, rival: null, exact: false }
  const floor = c.b.min.get(c.F)!
  const rivals = threats(c, divOthers(c), floor, 'strict')
  if (rivals.length === 1) {
    const ex = exactTwoTeam(c, rivals[0]!)
    if (ex && ex.magic != null) return { value: ex.magic, rival: rivals[0]!, exact: true }
  }
  const top = strongest(c, rivals)
  return { value: classic(c.b.max.get(top)!, floor), rival: top, exact: false }
}

export function playoffMagic(c: Ctx): Magic {
  if (playoffClinched(c, 'strict') || playoffEliminated(c)) return { value: null, rival: null, exact: false }
  const floor = c.b.min.get(c.F)!
  const others = confOthers(c)
  // smallest floor (half-win steps) at which the strict test passes with everyone else unchanged
  let s = floor + 0.5
  const ceiling = Math.max(...others.map((id) => c.b.max.get(id)!)) + 0.5
  while (s < ceiling && !playoffClinched(c, 'strict', s)) s += 0.5
  // The wins still missing to that floor. Usually one team stands just below it: its losses count too.
  // Not always: rivals who still play each other can't all reach the floor, so it can be low enough
  // while each of them alone could still get there. Then no single rival's loss counts down, so none is
  // named (naming the best team below the floor once turned a 3 into a 1).
  const value = Math.ceil(s - floor - 1e-9)
  const below = others.filter((id) => c.b.max.get(id)! < s && c.b.max.get(id)! >= floor)
  const key = below.length ? strongest(c, below) : null
  return { value, rival: key && classic(c.b.max.get(key)!, floor) === value ? key : null, exact: false }
}

export function byeMagic(c: Ctx): Magic {
  if (byeClinched(c, 'strict') || byeEliminated(c)) return { value: null, rival: null, exact: false }
  const others = confOthers(c)
  const top = strongest(c, others)
  return { value: classic(c.b.max.get(top)!, c.b.min.get(c.F)!), rival: top, exact: false }
}

/** Sum over conference teams that can reach the focus team's floor of how far they can get past it. */
export function pressure(c: Ctx): number {
  const floor = c.b.min.get(c.F)!
  return threats(c, confOthers(c), floor, 'strict').reduce((s, id) => s + (c.b.max.get(id)! - floor + 1), 0)
}
export const threatCount = (c: Ctx, scope: 'division' | 'conference') =>
  threats(c, scope === 'division' ? divOthers(c) : confOthers(c), c.b.min.get(c.F)!, 'strict').length
