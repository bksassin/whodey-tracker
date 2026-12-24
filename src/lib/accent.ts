// Puts the followed team's accent color into the CSS variables every orange detail reads
// (--color-stripe and its hover / pressed shades, src/app.css), and points the tab and home-screen icon at that team's.
import { useSettings } from '@/store/settings'
import { NEUTRAL_ACCENT, teamAccent } from './teamColors'
import { applyIcon, pickedTeamId } from './teamIcon'
import { teamProfile } from './teams'

export function applyAccent(teamId: string | null, root: HTMLElement = document.documentElement): void {
  const a = teamId ? teamAccent(teamProfile(teamId).team.abbr) : NEUTRAL_ACCENT
  root.style.setProperty('--color-stripe', a.base)
  root.style.setProperty('--color-stripe-hover', a.hover)
  root.style.setProperty('--color-stripe-deep', a.deep)
}

/** Call once before the first render, so the page never flashes another team's color. */
export function installAccent(): void {
  const show = (teamId: string | null) => {
    applyAccent(teamId)
    applyIcon(teamId)
  }
  show(pickedTeamId(useSettings.getState()))
  useSettings.subscribe((s, prev) => {
    if (pickedTeamId(s) !== pickedTeamId(prev)) show(pickedTeamId(s))
  })
}
