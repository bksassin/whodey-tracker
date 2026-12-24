// The app icon in the followed team's colors (files made by scripts/make-team-icons.mjs).
// The server uses alertIcon() too, so nothing here may touch the page at import time.
import { DEFAULT_TEAM_ID, teamById } from './teams'

export interface IconPaths {
  /** 96 px, for the app's own screens. */
  small: string
  /** 512 px, for the opening animation. */
  large: string
  favicon: string
  /** iPhone home screen (read when the app is added). */
  touch: string
  /** Install manifest whose icons are this team's (vite.config.ts writes one per team). */
  manifest: string
}

const NEUTRAL: IconPaths = {
  small: '/icons/icon-96.webp',
  large: '/icons/icon-512.png',
  favicon: '/icons/favicon.svg',
  touch: '/icons/apple-touch-icon.png',
  manifest: '/manifest.webmanifest',
}

/** Icon files for a team; the neutral leather ball when no team is picked. */
export function iconPaths(teamId: string | null): IconPaths {
  const team = teamId ? teamById(teamId) : undefined
  if (!team) return NEUTRAL
  const a = team.abbr.toLowerCase()
  return {
    small: `/icons/teams/${a}-96.webp`,
    large: `/icons/teams/${a}-512.png`,
    favicon: `/icons/teams/${a}-favicon.svg`,
    touch: `/icons/teams/${a}-touch.png`,
    manifest: `/manifests/${a}.webmanifest`,
  }
}

/** The team whose icon to show: null until the fan has picked one (the default team doesn't count as a pick). */
export function pickedTeamId(s: { teamId: string; welcomed: boolean }): string | null {
  return s.welcomed || s.teamId !== DEFAULT_TEAM_ID ? s.teamId : null
}

/** Picture on a game alert. */
export function alertIcon(teamId: string): string {
  const team = teamById(teamId)
  return team ? `/icons/teams/${team.abbr.toLowerCase()}-192.png` : '/icons/icon-192.png'
}

/** Browser tab, home-screen icon and install manifest. */
export function applyIcon(teamId: string | null, doc: Document = document): void {
  const p = iconPaths(teamId)
  const point = (rel: string, href: string) => {
    const link = doc.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`)
    if (link && link.getAttribute('href') !== href) link.setAttribute('href', href)
  }
  point('icon', p.favicon)
  point('apple-touch-icon', p.touch)
  point('manifest', p.manifest)
}
