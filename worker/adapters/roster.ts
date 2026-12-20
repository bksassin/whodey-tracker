// Pure functions: ESPN team roster + core team leaders → Roster. No I/O here.
// Shapes verified against docs/research/samples/espn-roster-team4-2026-12-20.json and
// espn-core-team-leaders-2026-12-20.json (real captures, Dec 20, 2026). Quirks handled:
//   - athletes[] is grouped by list: offense / defense / specialTeam (the active roster),
//     injuredReserveOrOut, suspended, practiceSquad. IR and practice-squad players carry their
//     real position, so the side of the ball comes from position.parent (OFF / DEF / DB / ST).
//   - Guards (G) have NO position.parent; they fall back to the list name, then a position table.
//   - Some practice-squad players have no jersey.
//   - Kickers are "PK" ("Place kicker"); shown as "K".
//   - Leaders list athletes as $ref URLs only (".../athletes/3915511?lang=en"); names and
//     numbers are joined from the roster. A leader no longer on the roster is resolved by the
//     caller from the core athlete resource (see `leaderFromAthlete`).
// Headshots, contracts and college logos are never read.
import type { Roster, RosterLeader, RosterList, RosterPlayer, RosterUnit } from '../../src/lib/types'
import { arr, int, num, str, type Raw } from './util'

const LISTS: Record<string, RosterList> = {
  offense: 'active',
  defense: 'active',
  specialTeam: 'active',
  injuredReserveOrOut: 'reserve',
  suspended: 'suspended',
  practiceSquad: 'practice-squad',
}

const PARENT_UNIT: Record<string, RosterUnit> = { OFF: 'offense', DEF: 'defense', DB: 'defense', ST: 'special' }
const LIST_UNIT: Record<string, RosterUnit> = { offense: 'offense', defense: 'defense', specialTeam: 'special' }

const OFFENSE = new Set(['QB', 'RB', 'FB', 'HB', 'WR', 'TE', 'C', 'G', 'OG', 'OT', 'T', 'OL', 'LT', 'RT', 'LG', 'RG'])
const SPECIAL = new Set(['K', 'PK', 'P', 'LS', 'KR', 'PR'])

/** Side of the ball for a position abbreviation (when ESPN gives no parent). */
export function unitForPosition(abbr: string): RosterUnit {
  const a = abbr.toUpperCase()
  if (OFFENSE.has(a)) return 'offense'
  if (SPECIAL.has(a)) return 'special'
  return 'defense'
}

function datePart(x: unknown): string | null {
  const s = str(x)
  const m = s ? /^(\d{4}-\d{2}-\d{2})/.exec(s) : null
  return m ? m[1]! : null
}

function place(bp: Raw): string | null {
  const parts = [str(bp?.city), str(bp?.state) ?? str(bp?.country)].filter((p): p is string => !!p && p.trim() !== '')
  return parts.length ? parts.join(', ') : null
}

export function playerFromEspn(a: Raw, group: string): RosterPlayer | null {
  const id = str(a?.id)
  const name = str(a?.displayName) ?? str(a?.fullName)
  if (!id || !name) return null
  const rawPos = str(a?.position?.abbreviation)?.toUpperCase() ?? ''
  const position = rawPos === 'PK' ? 'K' : rawPos || '—'
  const parent = str(a?.position?.parent?.abbreviation)?.toUpperCase() ?? ''
  const unit = PARENT_UNIT[parent] ?? LIST_UNIT[group] ?? unitForPosition(rawPos)
  const jersey = str(a?.jersey)
  const injuries = arr(a?.injuries)
  return {
    id,
    jersey: jersey && jersey.trim() !== '' ? jersey.trim() : null,
    name,
    shortName: str(a?.shortName) ?? name,
    firstName: str(a?.firstName),
    lastName: str(a?.lastName),
    position,
    positionName: str(a?.position?.displayName) ?? str(a?.position?.name) ?? position,
    unit,
    list: LISTS[group] ?? 'active',
    status: str(a?.status?.name),
    injury: str(injuries[0]?.status),
    age: int(a?.age),
    birthDate: datePart(a?.dateOfBirth),
    birthPlace: place(a?.birthPlace),
    heightIn: int(a?.height),
    height: str(a?.displayHeight),
    weightLb: int(a?.weight),
    experience: int(a?.experience?.years),
    college: str(a?.college?.name),
  }
}

/** Players in ESPN's list order (offense, defense, special teams, IR/out, suspended, practice squad), de-duplicated by id. */
export function playersFromEspn(raw: Raw): RosterPlayer[] {
  const seen = new Set<string>()
  const out: RosterPlayer[] = []
  for (const g of arr(raw?.athletes)) {
    const group = str(g?.position) ?? ''
    for (const a of arr(g?.items)) {
      const p = playerFromEspn(a, group)
      if (!p || seen.has(p.id)) continue
      seen.add(p.id)
      out.push(p)
    }
  }
  return out
}

/** The six leader categories shown, in order, with their label and the ESPN "...Leader" category holding the fuller line. */
export const LEADER_CATEGORIES = [
  { key: 'passingYards', label: 'Passing yards', detailFrom: 'passingLeader' },
  { key: 'rushingYards', label: 'Rushing yards', detailFrom: 'rushingLeader' },
  { key: 'receivingYards', label: 'Receiving yards', detailFrom: 'receivingLeader' },
  { key: 'totalTackles', label: 'Tackles', detailFrom: null },
  { key: 'sacks', label: 'Sacks', detailFrom: null },
  { key: 'interceptions', label: 'Interceptions', detailFrom: null },
] as const

/** "http://sports.core.api.espn.com/.../athletes/3915511?lang=en" → "3915511" */
export function athleteIdFromRef(ref: unknown): string | null {
  const s = str(ref)
  const m = s ? /\/athletes\/(\d+)/.exec(s) : null
  return m ? m[1]! : null
}

/** Top leader per shown category: athlete id, value and display strings (no names yet). */
export interface RawLeader {
  category: string
  label: string
  value: number
  display: string
  detail: string | null
  playerId: string
}

export function rawLeadersFromEspn(raw: Raw): RawLeader[] {
  const cats = new Map(arr(raw?.categories).map((c) => [str(c?.name) ?? '', c]))
  const out: RawLeader[] = []
  for (const def of LEADER_CATEGORIES) {
    const top = arr(cats.get(def.key)?.leaders)[0]
    const playerId = athleteIdFromRef(top?.athlete?.$ref) ?? str(top?.athlete?.id)
    const value = num(top?.value)
    if (!playerId || value === null) continue
    let detail: string | null = null
    if (def.detailFrom) {
      const full = arr(cats.get(def.detailFrom)?.leaders)[0]
      if ((athleteIdFromRef(full?.athlete?.$ref) ?? str(full?.athlete?.id)) === playerId) detail = str(full?.displayValue)
    }
    out.push({ category: def.key, label: def.label, value, display: str(top?.displayValue) ?? String(value), detail, playerId })
  }
  return out
}

/** Name/number for a leader who is not on the roster, from the core athlete resource. */
export interface LeaderAthlete {
  name: string
  shortName: string
  jersey: string | null
  position: string | null
}

export function leaderFromAthlete(raw: Raw): LeaderAthlete | null {
  const name = str(raw?.displayName) ?? str(raw?.fullName)
  if (!name) return null
  const pos = str(raw?.position?.abbreviation)?.toUpperCase() ?? null
  return { name, shortName: str(raw?.shortName) ?? name, jersey: str(raw?.jersey), position: pos === 'PK' ? 'K' : pos }
}

/** Join raw leaders with the roster (and any looked-up former players). Leaders with no name are dropped. */
export function joinLeaders(raw: RawLeader[], players: RosterPlayer[], extra: Record<string, LeaderAthlete | null> = {}): RosterLeader[] {
  const byId = new Map(players.map((p) => [p.id, p]))
  const out: RosterLeader[] = []
  for (const l of raw) {
    const p = byId.get(l.playerId)
    const who: LeaderAthlete | null = p ? { name: p.name, shortName: p.shortName, jersey: p.jersey, position: p.position } : (extra[l.playerId] ?? null)
    if (!who) continue
    out.push({ ...l, ...who, onRoster: !!p })
  }
  return out
}

/** Depth chart positions that are extra jobs, not a player's own spot (holder, returners). */
const DEPTH_SKIP = new Set(['h', 'pr', 'kr'])

/**
 * ESPN core depth chart → athlete id → order key (rank × 100 + slot, the lowest wins when a player is
 * listed at several spots). Rank 1 is the starter; slot keeps starters in formation order (LT, LG, C…).
 */
export function depthFromEspn(raw: Raw): Record<string, number> {
  const out: Record<string, number> = {}
  for (const f of arr(raw?.items)) {
    const positions = f?.positions && typeof f.positions === 'object' ? (f.positions as Record<string, Raw>) : {}
    for (const [key, pos] of Object.entries(positions)) {
      if (DEPTH_SKIP.has(key.toLowerCase())) continue
      for (const a of arr(pos?.athletes)) {
        const id = athleteIdFromRef(a?.athlete?.$ref)
        const rank = int(a?.rank)
        if (!id || rank === null) continue
        const k = rank * 100 + (int(a?.slot) ?? 99)
        if (out[id] === undefined || k < out[id]!) out[id] = k
      }
    }
  }
  return out
}

export function coachFromEspn(raw: Raw): Roster['coach'] {
  const c = arr(raw?.coach)[0]
  const name = [str(c?.firstName), str(c?.lastName)].filter(Boolean).join(' ')
  return name ? { name, experience: int(c?.experience) } : null
}

export function rosterFromEspn(
  raw: Raw,
  fetchedAt: string,
  opts: { leaders?: RosterLeader[]; leadersSeason?: number | null; source?: string; depth?: Record<string, number> } = {},
): Roster {
  const leaders = opts.leaders ?? []
  return {
    season: int(raw?.season?.year) ?? new Date(fetchedAt).getUTCFullYear(),
    coach: coachFromEspn(raw),
    players: playersFromEspn(raw).map((p) => ({ ...p, depth: opts.depth?.[p.id] ?? null })),
    leaders,
    leadersSeason: leaders.length ? (opts.leadersSeason ?? null) : null,
    fetchedAt,
    source: opts.source ?? 'espn',
  }
}
