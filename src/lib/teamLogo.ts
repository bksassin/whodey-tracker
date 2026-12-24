// The teams' real logos, built into the app (public/logos, made by scripts/fetch-team-logos.mjs) so they show at once
// and offline. The logos belong to the teams and the NFL; an NFL representative OK'd using them, as the owner reports
// (2026-12-24). TEAM_LOGOS = false in config.ts brings back our own badges everywhere.
import { TEAM_LOGOS } from './config'
import { teamByAbbr, TEAMS } from './teams'

/** Places a team played before it moved: today's logo would be wrong for those old games. */
const MOVED = new Set(['OAK', 'SD', 'STL'])

/** The logo made for dark backgrounds; one size for every spot. */
export function teamLogoUrl(abbr: string, on: boolean = TEAM_LOGOS): string | null {
  const team = on && !MOVED.has(abbr.toUpperCase()) ? teamByAbbr(abbr) : undefined
  return team ? `/logos/${team.abbr.toLowerCase()}.webp` : null
}

/** Logos this page already has, so they draw at once instead of waiting for another load event. */
export const readyLogos = new Set<string>()

/** Fetches every team's logo in the background, so none has to load when its screen opens (from the app's own files). */
export function preloadLogos(): void {
  for (const t of TEAMS) {
    const url = teamLogoUrl(t.abbr)
    if (!url || readyLogos.has(url)) continue
    const img = new Image()
    img.fetchPriority = 'low'
    img.src = url
    img.decode().then(
      () => readyLogos.add(url),
      () => {},
    )
  }
}
