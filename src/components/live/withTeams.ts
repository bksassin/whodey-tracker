import type { LiveGame, TeamRef } from '@/lib/types'

const UNKNOWN_TEAM: TeamRef = { id: '', abbr: 'TBD', name: 'TBD', location: '', displayName: 'TBD' }

/**
 * Defensive copy: responses are schema-validated in api.ts, but a missing team ref must never
 * crash the live views (QA M2). Returns the same object when nothing is missing.
 */
export function withTeams(live: LiveGame): LiveGame {
  if (live.home?.abbr && live.away?.abbr) return live
  return { ...live, home: live.home?.abbr ? live.home : UNKNOWN_TEAM, away: live.away?.abbr ? live.away : UNKNOWN_TEAM }
}
