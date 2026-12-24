import { teamColors, type TeamColors } from '@/lib/teamColors'
import { teamProfile, type TeamProfile } from '@/lib/teams'
import { useSettings } from '@/store/settings'

export interface MyTeam extends TeamProfile {
  /** The team's primary and secondary colors (src/lib/teamColors.ts). */
  colors: TeamColors
}

const cache = new Map<string, MyTeam>()

/** The team this app follows (Settings `teamId`, default the Bengals): its info, division, rivals and colors. */
export function myTeam(teamId: string | null | undefined): MyTeam {
  const p = teamProfile(teamId)
  let hit = cache.get(p.id)
  if (!hit) {
    hit = { ...p, colors: teamColors(p.team.abbr) }
    cache.set(p.id, hit)
  }
  return hit
}

/** The followed team (stable object per team, so it is safe in memo/effect deps). */
export function useMyTeam(): MyTeam {
  return myTeam(useSettings((s) => s.teamId))
}

/** Just the followed team's ESPN id. */
export function useMyTeamId(): string {
  return useMyTeam().id
}
