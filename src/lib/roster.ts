// Roster helpers (pure): position groups and their order, sorting by number, search, the
// compact meta line, status labels and the plain-English position notes for "New to football".
import { POSITIONS, type PositionEntry } from './glossary'
import type { RosterLeader, RosterList, RosterPlayer, RosterUnit } from './types'

export interface PositionGroupDef {
  key: string
  unit: RosterUnit
  /** Section title, e.g. "Quarterbacks". */
  title: string
  /** ESPN position abbreviations in this group. */
  members: readonly string[]
}

/** Display order: offense QB→OL, defense DL→S, special teams K, P, LS. */
export const POSITION_GROUPS: readonly PositionGroupDef[] = [
  { key: 'QB', unit: 'offense', title: 'Quarterbacks', members: ['QB'] },
  { key: 'RB', unit: 'offense', title: 'Running backs', members: ['RB', 'HB', 'FB'] },
  { key: 'WR', unit: 'offense', title: 'Wide receivers', members: ['WR'] },
  { key: 'TE', unit: 'offense', title: 'Tight ends', members: ['TE'] },
  { key: 'OL', unit: 'offense', title: 'Offensive line', members: ['OT', 'T', 'LT', 'RT', 'G', 'OG', 'LG', 'RG', 'C', 'OL'] },
  { key: 'DL', unit: 'defense', title: 'Defensive line', members: ['DE', 'DT', 'NT', 'DL', 'EDGE'] },
  { key: 'LB', unit: 'defense', title: 'Linebackers', members: ['LB', 'OLB', 'ILB', 'MLB'] },
  { key: 'CB', unit: 'defense', title: 'Cornerbacks', members: ['CB', 'DB'] },
  { key: 'S', unit: 'defense', title: 'Safeties', members: ['S', 'FS', 'SS'] },
  { key: 'K', unit: 'special', title: 'Kickers', members: ['K', 'PK'] },
  { key: 'P', unit: 'special', title: 'Punters', members: ['P'] },
  { key: 'LS', unit: 'special', title: 'Long snappers', members: ['LS'] },
]

export const UNITS: readonly { value: RosterUnit; label: string }[] = [
  { value: 'offense', label: 'Offense' },
  { value: 'defense', label: 'Defense' },
  { value: 'special', label: 'Special teams' },
]

const GROUP_INDEX = new Map<string, number>()
POSITION_GROUPS.forEach((g, i) => g.members.forEach((m) => GROUP_INDEX.set(m, i)))

/** Position group key for an ESPN abbreviation ("OT" → "OL"); "other" when unknown. */
export function groupKeyFor(position: string): string {
  const i = GROUP_INDEX.get(position.toUpperCase())
  return i === undefined ? 'other' : POSITION_GROUPS[i]!.key
}

function groupIndex(position: string): number {
  return GROUP_INDEX.get(position.toUpperCase()) ?? POSITION_GROUPS.length
}

function jerseyNum(p: RosterPlayer): number {
  if (p.jersey === null) return Number.POSITIVE_INFINITY
  const n = Number(p.jersey)
  return Number.isFinite(n) ? n : Number.POSITIVE_INFINITY
}

/** By jersey number (no number last), then last name. */
export function byNumber(a: RosterPlayer, b: RosterPlayer): number {
  const na = jerseyNum(a)
  const nb = jerseyNum(b)
  if (na !== nb) return na < nb ? -1 : 1
  return (a.lastName ?? a.name).localeCompare(b.lastName ?? b.name)
}

/** Depth chart order (starter, backup, third string…), then players not on the chart by number. */
export function byDepth(a: RosterPlayer, b: RosterPlayer): number {
  const da = a.depth ?? Number.POSITIVE_INFINITY
  const db = b.depth ?? Number.POSITIVE_INFINITY
  if (da !== db) return da < db ? -1 : 1
  return byNumber(a, b)
}

/** By position group order, then number. */
export function byPosition(a: RosterPlayer, b: RosterPlayer): number {
  return groupIndex(a.position) - groupIndex(b.position) || byNumber(a, b)
}

export interface PlayerGroup {
  key: string
  title: string
  players: RosterPlayer[]
}

export interface UnitView {
  /** Active roster by position group, in display order, each in depth chart order (then by number). Empty groups are left out. */
  groups: PlayerGroup[]
  /** Injured reserve / out and suspended players of this unit, by position then number. */
  reserve: RosterPlayer[]
  /** Practice squad players of this unit, by position then number. */
  practice: RosterPlayer[]
}

export function groupRoster(players: readonly RosterPlayer[], unit: RosterUnit): UnitView {
  const mine = players.filter((p) => p.unit === unit)
  const active = mine.filter((p) => p.list === 'active')
  const groups: PlayerGroup[] = []
  for (const def of POSITION_GROUPS) {
    if (def.unit !== unit) continue
    const list = active.filter((p) => groupKeyFor(p.position) === def.key).sort(byDepth)
    if (list.length) groups.push({ key: def.key, title: def.title, players: list })
  }
  const other = active.filter((p) => groupKeyFor(p.position) === 'other').sort(byDepth)
  if (other.length) groups.push({ key: 'other', title: 'Other', players: other })
  return {
    groups,
    reserve: mine.filter((p) => p.list === 'reserve' || p.list === 'suspended').sort(byPosition),
    practice: mine.filter((p) => p.list === 'practice-squad').sort(byPosition),
  }
}

/** Lowercase, accents and punctuation removed: "Ja'Marr Chase" → "jamarr chase". */
export function normalizeName(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Search by name or number. A query of digits ("9", "#9") matches that jersey number exactly;
 * anything else matches when every word is the start of a word in the name ("ja ch", "chase",
 * "jamarr"). Results come back by number.
 */
export function searchPlayers(players: readonly RosterPlayer[], query: string): RosterPlayer[] {
  const q = query.trim()
  if (!q) return []
  const digits = /^#?\s*(\d{1,2})$/.exec(q)
  if (digits) {
    const n = Number(digits[1])
    return players.filter((p) => p.jersey !== null && Number(p.jersey) === n).sort(byNumber)
  }
  const words = normalizeName(q).split(' ').filter(Boolean)
  if (!words.length) return []
  return players
    .filter((p) => {
      const nameWords = normalizeName(p.name).split(' ')
      return words.every((w) => nameWords.some((n) => n.startsWith(w)))
    })
    .sort(byNumber)
}

/** "R" for a rookie, else the years ESPN lists. */
export function expLabel(years: number | null): string | null {
  if (years === null) return null
  return years <= 0 ? 'R' : String(years)
}

/** "Age 24 · 6' 3\" · 310 lbs · Exp R · Arkansas State" (missing parts are skipped). */
export function metaLine(p: RosterPlayer): string {
  const exp = expLabel(p.experience)
  return [
    p.age !== null ? `Age ${p.age}` : null,
    p.height,
    p.weightLb !== null ? `${p.weightLb} lbs` : null,
    exp !== null ? `Exp ${exp}` : null,
    p.college,
  ]
    .filter(Boolean)
    .join(' · ')
}

export const LIST_LABELS: Record<RosterList, string> = {
  active: 'Active roster',
  reserve: 'Injured reserve / out',
  suspended: 'Suspended',
  'practice-squad': 'Practice squad',
}

/**
 * Status chip text for a row, or null for a healthy active player. Injury designations come first
 * ("Questionable", "Injured Reserve"); ESPN marks IR players "Day-To-Day", so that status is not used.
 */
export function statusLabel(p: RosterPlayer): string | null {
  if (p.injury) return p.injury
  if (p.list === 'suspended') return 'Suspended'
  if (p.list === 'reserve') return 'Out'
  return null
}

/** Football 101 entry for a player's position group ("OT" → Offensive line). */
export function positionEntry(position: string): PositionEntry | null {
  const key = groupKeyFor(position)
  return POSITIONS.find((p) => p.abbr === key) ?? null
}

/** One plain line for a position group in "New to football" mode: "QB — Quarterback. Runs the offense: …". */
export function positionHelp(groupKey: string): string | null {
  const e = POSITIONS.find((p) => p.abbr === groupKey)
  return e ? `${e.abbr} — ${e.name}. ${e.line}` : null
}

/** The leader categories a player tops, in strip order. */
export function leadsFor(playerId: string, leaders: readonly RosterLeader[]): RosterLeader[] {
  return leaders.filter((l) => l.playerId === playerId)
}

/** "Dec 10, 1996" for a YYYY-MM-DD birth date (no time zone shift). */
export function fmtBirthDate(ymd: string): string {
  const [y, m, d] = ymd.split('-').map(Number)
  if (!y || !m || !d) return ymd
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
}

const SHORT_STATUS: Record<string, string> = {
  'injured reserve': 'IR',
  'physically unable to perform': 'PUP',
  'non-football injury': 'NFI',
}

/** Compact chip text for a row ("Injured Reserve" → "IR"); other designations stay as they are. */
export function statusShort(label: string): string {
  return SHORT_STATUS[label.toLowerCase()] ?? label
}

/** Plain notes for the two extra lists, shown in "New to football" mode. */
export const LIST_HELP: Record<'reserve' | 'practice', string> = {
  reserve: 'Injured reserve (IR): players hurt for a longer stretch. They cannot play until the team brings them back.',
  practice: 'Practice squad: extra players who practice with the team but are not on the game-day roster. They can be promoted any week.',
}
