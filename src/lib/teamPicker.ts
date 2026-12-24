// The team picker's list (src/components/team/TeamPicker.tsx): pure, so it can be tested without a DOM.
import { TEAMS, type TeamInfo } from './teams'
import type { Conference, Division } from './types'

export interface TeamGroup {
  /** "AFC North" */
  label: string
  teams: TeamInfo[]
}

const CONFERENCES: Conference[] = ['AFC', 'NFC']
const DIVISIONS: Division[] = ['East', 'North', 'South', 'West']

/** Every division in table order, its teams by city. */
export const TEAM_GROUPS: TeamGroup[] = CONFERENCES.flatMap((conference) =>
  DIVISIONS.map((division) => ({
    label: `${conference} ${division}`,
    teams: TEAMS.filter((t) => t.conference === conference && t.division === division).sort((a, b) => a.displayName.localeCompare(b.displayName)),
  })),
)

const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim()

/**
 * Divisions with only the teams matching what was typed: every word must start a word of the
 * city, nickname, code or division ("new york", "bears", "KC", "nfc north"). Empty = all.
 */
export function filterTeams(query: string): TeamGroup[] {
  const words = plain(query).split(' ').filter(Boolean)
  if (!words.length) return TEAM_GROUPS
  return TEAM_GROUPS.map((g) => ({
    ...g,
    teams: g.teams.filter((t) => {
      const hay = plain(`${t.displayName} ${t.abbr} ${g.label}`).split(' ')
      return words.every((w) => hay.some((h) => h.startsWith(w)))
    }),
  })).filter((g) => g.teams.length)
}
