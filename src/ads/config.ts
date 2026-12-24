/**
 * Ad slot scaffold: configuration. This is the only file most apps need to edit.
 *
 * Default provider is 'house': a static sponsor/support card. No third-party script loads
 * and no ads are served unless `provider` is set to 'adsense' AND a client id is filled in.
 */

import { APP_NAME, SITE_URL } from '../lib/config'

export type AdProvider = 'none' | 'house' | 'adsense'
export type PlacementId = 'rail-bottom' | 'rail-right' | 'mobile-bottom'
export type AdSize = readonly [width: number, height: number]

export interface PlacementConfig {
  enabled: boolean
  /** Reserved box size. `min-height` comes from here so nothing shifts when an ad fills. */
  sizes: { mobile?: AdSize; desktop?: AdSize }
  /** Small muted label above the slot, also the aria-label. Use 'Advertisement' for real ads. */
  label: string
}

export interface AdsConfig {
  provider: AdProvider
  placements: Record<PlacementId, PlacementConfig>
  /** `kind: 'share'` renders a share-the-app card (Web Share API, clipboard fallback) and ignores href. */
  /** `{team}` in the text is replaced by the followed team's name ("Bears"). */
  house: { kind: 'link' | 'share'; title: string; body: string; href: string; cta: string; shareUrl: string; shareText: string }
  adsense: { client: string | null; slots: Record<PlacementId, string | null> }
  /** Hide every slot when the user turned on reduced data mode. */
  respectReducedData: boolean
  /** Real networks only: show nothing and load nothing until the user answers the consent sheet. */
  requireConsent: boolean
}

export const ADS_CONFIG: AdsConfig = {
  provider: 'house',
  placements: {
    'rail-bottom': { enabled: true, sizes: { desktop: [240, 200] }, label: APP_NAME },
    'rail-right': { enabled: true, sizes: { desktop: [300, 250] }, label: APP_NAME },
    'mobile-bottom': { enabled: true, sizes: { mobile: [320, 100] }, label: APP_NAME },
  },
  house: {
    kind: 'share',
    title: 'Free and ad-free',
    body: 'A fan project with no ads, no account and no tracking. Know another {team} fan? Send them the link.',
    href: '/more',
    cta: 'Share the app',
    shareUrl: `${SITE_URL}/`,
    shareText: `${APP_NAME}: free {team} schedule, live scores and where to watch. No ads. Pick any NFL team.`,
  },
  adsense: {
    client: null, // e.g. 'ca-pub-XXXXXXXXXXXXXXXX'; never commit a real id to a fork that should stay ad-free
    slots: { 'rail-bottom': null, 'rail-right': null, 'mobile-bottom': null },
  },
  respectReducedData: true,
  requireConsent: true,
}

/** Fills in `{team}`. */
export const forTeam = (text: string, teamName: string) => text.replaceAll('{team}', teamName)

const PROVIDERS: readonly AdProvider[] = ['none', 'house', 'adsense']
export const ADS_OFF_SESSION_KEY = 'cg.ads-off'

function isProvider(v: unknown): v is AdProvider {
  return typeof v === 'string' && (PROVIDERS as readonly string[]).includes(v)
}

/** Provider precedence: `?ads=off` (session) > VITE_ADS_PROVIDER > config default. Pure, for tests. */
export function resolveProvider(opts: { configured: AdProvider; env?: string | null; adsOff?: boolean }): AdProvider {
  if (opts.adsOff) return 'none'
  if (isProvider(opts.env)) return opts.env
  return opts.configured
}

/**
 * `?ads=off` hides all slots for the rest of the browser session (handy for screenshots);
 * `?ads=on` clears it. Pure: returns the new session flag.
 */
export function resolveAdsOff(search: string, sessionFlag: boolean): boolean {
  const v = new URLSearchParams(search).get('ads')
  if (v === 'off') return true
  if (v === 'on') return false
  return sessionFlag
}

/** Reads and persists the `?ads=` switch for this tab's session. */
export function adsOffThisSession(): boolean {
  if (typeof window === 'undefined') return false
  let flag = false
  try {
    flag = sessionStorage.getItem(ADS_OFF_SESSION_KEY) === '1'
  } catch {
    /* storage unavailable */
  }
  const next = resolveAdsOff(window.location.search, flag)
  try {
    if (next) sessionStorage.setItem(ADS_OFF_SESSION_KEY, '1')
    else sessionStorage.removeItem(ADS_OFF_SESSION_KEY)
  } catch {
    /* storage unavailable */
  }
  return next
}

/** The provider in effect right now (call at render time; cheap). */
export function activeProvider(): AdProvider {
  return resolveProvider({
    configured: ADS_CONFIG.provider,
    env: import.meta.env.VITE_ADS_PROVIDER as string | undefined,
    adsOff: adsOffThisSession(),
  })
}

export function isRealNetwork(p: AdProvider): boolean {
  return p === 'adsense'
}
