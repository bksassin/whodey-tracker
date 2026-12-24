// The opening animation (src/components/layout/Opening.tsx): when it plays, and the reel of team logos.
import { create } from 'zustand'
import { useSettings } from '@/store/settings'
import { prefersReducedMotion } from './motion'
import { iconPaths, pickedTeamId } from './teamIcon'
import { teamLogoUrl } from './teamLogo'
import { TEAMS, teamById } from './teams'

/** `full`: every team's logo rolls past, then the football (the first time only). `short`: the followed team's logo turns into its football, under two seconds. */
export type OpeningKind = 'full' | 'short'

/** When the app was last used (ms); there once the opening has played on this device. */
export const OPENING_KEY = 'fd.opening.v1'
/** Back within this time: straight to the app, so checking a score during a game never waits. */
export const OPENING_REST_MS = 60 * 60 * 1000

export interface OpeningInput {
  pathname: string
  search: string
  /** Last use in ms; null when it never played here. */
  last: number | null
  now: number
  /** Settings switch. */
  enabled: boolean
  reducedMotion: boolean
  reducedData: boolean
  /** Opened in a background tab. */
  hidden: boolean
}

export function openingFor(i: OpeningInput): OpeningKind | null {
  if (i.reducedMotion || i.hidden) return null
  // ?intro=full or ?intro=short shows it on purpose.
  const asked = new URLSearchParams(i.search).get('intro')
  if (asked === 'full' || asked === 'short') return asked
  // Only the app's own front door: never in front of a game opened from an alert or a shared link.
  if (!i.enabled || i.pathname !== '/' || /[?&](sim|replay)=/.test(i.search)) return null
  if (i.last === null) return i.reducedData ? 'short' : 'full'
  const away = i.now - i.last
  return away >= 0 && away < OPENING_REST_MS ? null : 'short'
}

/** The team's logo for the opening; our own ball in its colors when logos are off. */
export function openingLogo(teamId: string): string {
  const team = teamById(teamId)
  return (team && teamLogoUrl(team.abbr)) ?? iconPaths(teamId).small
}

/** Every team's logo, alphabetical by abbreviation, in the order they roll by. */
export const REEL = [...TEAMS].sort((a, b) => a.abbr.localeCompare(b.abbr)).map((t) => openingLogo(t.id))
/** Extra logos at each end, so the edges are never empty while it starts and stops. */
export const REEL_EXTRA = 3
/** What the reel draws: null is the football it stops on, after all the teams. */
export const REEL_STRIP: (string | null)[] = [...REEL.slice(-REEL_EXTRA), ...REEL, null, ...REEL.slice(0, REEL_EXTRA)]

interface OpeningState {
  kind: OpeningKind | null
  /** The followed team, fixed at the start. */
  teamId: string | null
  /** True once it is over, or when it doesn't play: the welcome sheet waits for this. */
  done: boolean
  finish: () => void
}

export const useOpening = create<OpeningState>()((set) => ({ kind: null, teamId: null, done: true, finish: () => set({ done: true }) }))

/** Call once before the first render. */
export function startOpening(): void {
  let last: number | null
  try {
    const raw = localStorage.getItem(OPENING_KEY)
    last = raw === null ? null : Number(raw) || 0
    // Without storage it would play in full every time, so it doesn't play at all.
    localStorage.setItem(`${OPENING_KEY}.probe`, '1')
    localStorage.removeItem(`${OPENING_KEY}.probe`)
  } catch {
    return
  }
  const s = useSettings.getState()
  const kind = openingFor({
    pathname: window.location.pathname,
    search: window.location.search,
    last,
    now: Date.now(),
    enabled: s.showOpening,
    reducedMotion: prefersReducedMotion(),
    reducedData: s.reducedData,
    hidden: document.visibilityState === 'hidden',
  })
  const stamp = () => {
    try {
      localStorage.setItem(OPENING_KEY, String(Date.now()))
    } catch {
      /* storage full or blocked */
    }
  }
  if (kind) {
    stamp()
    useOpening.setState({ kind, teamId: pickedTeamId(s), done: false })
  }
  // The rest time counts from when the app was last on screen. Not before the first play, so that isn't lost.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && localStorage.getItem(OPENING_KEY) !== null) stamp()
  })
}
