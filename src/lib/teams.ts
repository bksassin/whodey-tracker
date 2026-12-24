import type { Conference, Division, TeamRef } from './types'

export interface TeamInfo extends TeamRef {
  conference: Conference
  division: Division
  nflverseAbbr: string // abbreviation used by nflverse (differs for LA, WAS)
}

// ESPN ids are the canonical team ids throughout the app.
const T = (
  id: string,
  abbr: string,
  location: string,
  name: string,
  conference: Conference,
  division: Division,
  nflverseAbbr = abbr,
): TeamInfo => ({ id, abbr, location, name, displayName: `${location} ${name}`, conference, division, nflverseAbbr })

export const TEAMS: TeamInfo[] = [
  T('2', 'BUF', 'Buffalo', 'Bills', 'AFC', 'East'),
  T('15', 'MIA', 'Miami', 'Dolphins', 'AFC', 'East'),
  T('17', 'NE', 'New England', 'Patriots', 'AFC', 'East'),
  T('20', 'NYJ', 'New York', 'Jets', 'AFC', 'East'),
  T('33', 'BAL', 'Baltimore', 'Ravens', 'AFC', 'North'),
  T('4', 'CIN', 'Cincinnati', 'Bengals', 'AFC', 'North'),
  T('5', 'CLE', 'Cleveland', 'Browns', 'AFC', 'North'),
  T('23', 'PIT', 'Pittsburgh', 'Steelers', 'AFC', 'North'),
  T('34', 'HOU', 'Houston', 'Texans', 'AFC', 'South'),
  T('11', 'IND', 'Indianapolis', 'Colts', 'AFC', 'South'),
  T('30', 'JAX', 'Jacksonville', 'Jaguars', 'AFC', 'South'),
  T('10', 'TEN', 'Tennessee', 'Titans', 'AFC', 'South'),
  T('7', 'DEN', 'Denver', 'Broncos', 'AFC', 'West'),
  T('12', 'KC', 'Kansas City', 'Chiefs', 'AFC', 'West'),
  T('13', 'LV', 'Las Vegas', 'Raiders', 'AFC', 'West'),
  T('24', 'LAC', 'Los Angeles', 'Chargers', 'AFC', 'West'),
  T('6', 'DAL', 'Dallas', 'Cowboys', 'NFC', 'East'),
  T('19', 'NYG', 'New York', 'Giants', 'NFC', 'East'),
  T('21', 'PHI', 'Philadelphia', 'Eagles', 'NFC', 'East'),
  T('28', 'WSH', 'Washington', 'Commanders', 'NFC', 'East', 'WAS'),
  T('3', 'CHI', 'Chicago', 'Bears', 'NFC', 'North'),
  T('8', 'DET', 'Detroit', 'Lions', 'NFC', 'North'),
  T('9', 'GB', 'Green Bay', 'Packers', 'NFC', 'North'),
  T('16', 'MIN', 'Minnesota', 'Vikings', 'NFC', 'North'),
  T('1', 'ATL', 'Atlanta', 'Falcons', 'NFC', 'South'),
  T('29', 'CAR', 'Carolina', 'Panthers', 'NFC', 'South'),
  T('18', 'NO', 'New Orleans', 'Saints', 'NFC', 'South'),
  T('27', 'TB', 'Tampa Bay', 'Buccaneers', 'NFC', 'South'),
  T('22', 'ARI', 'Arizona', 'Cardinals', 'NFC', 'West'),
  T('14', 'LAR', 'Los Angeles', 'Rams', 'NFC', 'West', 'LA'),
  T('25', 'SF', 'San Francisco', '49ers', 'NFC', 'West'),
  T('26', 'SEA', 'Seattle', 'Seahawks', 'NFC', 'West'),
]

/** The team the app follows when none is chosen (the Cincinnati Bengals). Saved settings and the server default to it. */
export const DEFAULT_TEAM_ID = '4'

const byId = new Map(TEAMS.map((t) => [t.id, t]))
const byAbbr = new Map<string, TeamInfo>()
for (const t of TEAMS) {
  byAbbr.set(t.abbr, t)
  byAbbr.set(t.nflverseAbbr, t)
}
byAbbr.set('WAS', byId.get('28')!)
byAbbr.set('LA', byId.get('14')!)
byAbbr.set('OAK', byId.get('13')!)
byAbbr.set('SD', byId.get('24')!)
byAbbr.set('STL', byId.get('14')!)

export function teamById(id: string): TeamInfo | undefined {
  return byId.get(id)
}
export function teamByAbbr(abbr: string): TeamInfo | undefined {
  return byAbbr.get(abbr.toUpperCase())
}
export function teamRef(t: TeamInfo): TeamRef {
  const { id, abbr, name, location, displayName } = t
  return { id, abbr, name, location, displayName }
}

/** nflverse abbreviations a team's older rows use (before it moved), by ESPN id. nflverse data starts in 1999. */
const FORMER_NFLVERSE_ABBRS: Record<string, readonly string[]> = {
  '13': ['OAK'], // Raiders, Oakland to 2019
  '14': ['STL'], // Rams, St. Louis to 2015
  '24': ['SD'], // Chargers, San Diego to 2016
}

/** Every nflverse abbreviation that means this team, current one first. */
export function nflverseAbbrs(t: TeamInfo): string[] {
  return [t.nflverseAbbr, ...(FORMER_NFLVERSE_ABBRS[t.id] ?? [])]
}

/** Ids of the four teams in a division, in table order. */
export function divisionTeamIds(conference: Conference, division: Division): string[] {
  return TEAMS.filter((t) => t.conference === conference && t.division === division).map((t) => t.id)
}

/** Everything the app needs to know about the team it follows. */
export interface TeamProfile {
  id: string
  team: TeamInfo
  conference: Conference
  division: Division
  /** "AFC North" */
  divisionLabel: string
  /** "North" (the short segmented-control label) */
  divisionShort: string
  /** All four teams of the division, this team included. */
  divisionIds: string[]
  /** The other three teams of the division. */
  rivalIds: string[]
}

const profiles = new Map<string, TeamProfile>()

/**
 * The profile of a team by ESPN id. An unknown id (bad saved setting, old link) falls back to the
 * default team, so callers always get a real team. Profiles are cached: the same id returns the
 * same object (stable for React memo/deps).
 */
export function teamProfile(teamId: string | null | undefined): TeamProfile {
  const team = (teamId ? byId.get(teamId) : undefined) ?? byId.get(DEFAULT_TEAM_ID)!
  const hit = profiles.get(team.id)
  if (hit) return hit
  const divisionIds = divisionTeamIds(team.conference, team.division)
  const p: TeamProfile = {
    id: team.id,
    team,
    conference: team.conference,
    division: team.division,
    divisionLabel: `${team.conference} ${team.division}`,
    divisionShort: team.division,
    divisionIds,
    rivalIds: divisionIds.filter((id) => id !== team.id),
  }
  profiles.set(team.id, p)
  return p
}

/** True when both ids are in the same division (and differ). */
export function isDivisionRival(teamId: string, otherId: string): boolean {
  return teamId !== otherId && teamProfile(teamId).rivalIds.includes(otherId)
}
