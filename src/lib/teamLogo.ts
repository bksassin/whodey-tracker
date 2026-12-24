// Real team logos, shown straight from ESPN's image server (like the news photos): no copies are kept in the
// app or on our server. The logos belong to the teams and the NFL. The owner decided to show them (2026-12-24);
// there is no written permission on file. TEAM_LOGOS = false in config.ts brings back our own badges everywhere.
import { TEAM_LOGOS } from './config'
import { teamByAbbr } from './teams'

/** Places a team played before it moved: today's logo would be wrong for those old games. */
const MOVED = new Set(['OAK', 'SD', 'STL'])

/** The logo made for dark backgrounds, about 7 KB; one size for every spot, so each team loads once. */
export function teamLogoUrl(abbr: string, on: boolean = TEAM_LOGOS): string | null {
  const team = on && !MOVED.has(abbr.toUpperCase()) ? teamByAbbr(abbr) : undefined
  return team ? `https://a.espncdn.com/combiner/i?img=/i/teamlogos/nfl/500-dark/${team.abbr.toLowerCase()}.png&h=120&w=120` : null
}
