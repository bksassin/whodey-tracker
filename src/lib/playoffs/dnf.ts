// Turn a truth table over this week's games into short readable AND/OR conditions.
// Each game is a variable with values H (home win), A (away win) and optionally T (tie).
// A "cube" restricts each game to H, A, T, H|T, A|T or anything; a scenario list is a
// set of cubes that together cover exactly the true outcomes.

export const H = 1
export const A = 2
export const T = 4
export const ANY = H | A | T

export type Cube = number[] // bitmask per game

export interface Table {
  n: number
  withTies: boolean
  /** truth value per outcome index (mixed radix, digit k = value index of game k) */
  f: Uint8Array
}

const VALUES = [H, A, T]

export const radix = (withTies: boolean) => (withTies ? 3 : 2)

export function pointValues(index: number, n: number, withTies: boolean): number[] {
  const r = radix(withTies)
  const out: number[] = []
  for (let k = 0; k < n; k++) {
    out.push(VALUES[index % r]!)
    index = Math.floor(index / r)
  }
  return out
}

function cubePoints(cube: Cube, withTies: boolean): number[] {
  const r = radix(withTies)
  let pts = [0]
  let mul = 1
  for (const mask of cube) {
    const digits: number[] = []
    for (let d = 0; d < r; d++) if (mask & VALUES[d]!) digits.push(d)
    const next: number[] = []
    for (const p of pts) for (const d of digits) next.push(p + d * mul)
    pts = next
    mul *= r
  }
  return pts
}

const allTrue = (t: Table, cube: Cube) => cubePoints(cube, t.withTies).every((p) => t.f[p] === 1)

function expand(t: Table, point: number, order: number[]): Cube {
  const full = t.withTies ? ANY : H | A
  const cube = pointValues(point, t.n, t.withTies)
  for (const k of order) {
    const orig = cube[k]!
    cube[k] = full
    if (allTrue(t, cube)) continue
    if (t.withTies && orig !== T) {
      cube[k] = orig | T
      if (allTrue(t, cube)) continue
    }
    cube[k] = orig
  }
  return cube
}

/** Greedy cover with prime-ish cubes; `priority` games are generalised last so they stay explicit. */
export function minimize(t: Table, priority: number[] = []): Cube[] {
  const trues: number[] = []
  t.f.forEach((v, i) => v && trues.push(i))
  if (trues.length === 0) return []
  const rest = [...Array(t.n).keys()].filter((k) => !priority.includes(k))
  const orders = [[...rest, ...priority], [...rest.slice().reverse(), ...priority], [...priority, ...rest]]
  const seen = new Map<string, Cube>()
  for (const p of trues) for (const o of orders) {
    const c = expand(t, p, o)
    seen.set(c.join(','), c)
  }
  const cand = [...seen.values()].map((c) => ({ c, pts: new Set(cubePoints(c, t.withTies)) }))
  const full = t.withTies ? ANY : H | A
  const literals = (c: Cube) => c.filter((m) => m !== full).length
  const uncovered = new Set(trues)
  const chosen: Cube[] = []
  while (uncovered.size > 0) {
    let best = cand[0]!
    let bestGain = -1
    for (const x of cand) {
      let gain = 0
      for (const p of x.pts) if (uncovered.has(p)) gain++
      if (gain > bestGain || (gain === bestGain && literals(x.c) < literals(best.c))) {
        best = x
        bestGain = gain
      }
    }
    chosen.push(best.c)
    for (const p of best.pts) uncovered.delete(p)
  }
  return chosen.sort((a, b) => literals(a) - literals(b))
}
