// The followed team's slices of /api/standings. The response is league-wide: `division` is the
// default team's division (kept for old installs), `conference` the AFC and `nfc` the NFC, so any
// other team's division and conference come from those lists.
import { teamProfile } from './teams'
import type { StandingRow, Standings } from './types'

/** `teamId`'s division in standing order: the response's own `division` when it is that one, else from `league`. */
export function divisionRowsFor(s: Pick<Standings, 'division' | 'league'>, teamId: string): StandingRow[] {
  if (s.division.some((r) => r.team.id === teamId)) return s.division
  const p = teamProfile(teamId)
  // `league` is AFC then NFC, each in conference rank order, so the division keeps its ranking.
  return s.league.filter((r) => r.conference === p.conference && r.division === p.division)
}

/** `teamId`'s conference in seed order (AFC = `conference`, NFC = `nfc`). */
export function conferenceRowsFor(s: Pick<Standings, 'conference' | 'nfc'>, teamId: string): StandingRow[] {
  return teamProfile(teamId).conference === 'AFC' ? s.conference : s.nfc
}

/** `teamId`'s own row (league first, then its division). */
export function teamRowFor(s: Pick<Standings, 'division' | 'league'>, teamId: string): StandingRow | undefined {
  return s.league.find((r) => r.team.id === teamId) ?? s.division.find((r) => r.team.id === teamId)
}
