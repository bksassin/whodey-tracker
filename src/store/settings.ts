import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { deviceTimeZone } from '@/lib/time'
import { resolveRegion, resolveUnits, type Region, type RegionSetting, type Units, type UnitsSetting } from '@/lib/region'
import type { PushPrefs } from '@/lib/types'
import { hadServiceWorkerAtStart, resolveWelcomed } from '@/lib/welcome'
import { DEFAULT_TEAM_ID, teamById } from '@/lib/teams'

export type MarketConfidence = 'exact' | 'approximate' | 'user'

export interface SettingsState {
  /** ESPN id of the team the app follows (src/lib/teams.ts). Means nothing until `teamPicked`. */
  teamId: string
  /** The fan picked `teamId`. Until then the app only shows the team picker (TeamGate). Setting `teamId` sets it. */
  teamPicked: boolean
  /** IANA zone, or 'auto' to follow the device. */
  timeZone: string
  showEastern: boolean
  marketId: string | null
  marketConfidence: MarketConfidence | null
  marketLabel: string | null
  zip: string | null
  onboardingDone: boolean
  reducedData: boolean
  /** Show the reserved sponsor slot (src/ads). No ads are served either way. */
  showSponsorSlot: boolean
  /** Show betting lines (information only, via ESPN/DraftKings). */
  showOdds: boolean
  showNewsImages: boolean
  /** Play the opening animation (src/lib/opening.ts). */
  showOpening: boolean
  /** 'auto' detects from the device time zone; outside the US shows international watch info. */
  region: RegionSetting
  /** 'auto' follows the region: °F and mph in the US, °C and km/h elsewhere. */
  units: UnitsSetting
  /** Which game alerts this device gets once push is on (sent to the server with the subscription). */
  alerts: PushPrefs
  /** This device's push endpoint while alerts are on (null when off): lets the app restore a lost subscription. */
  alertsEndpoint: string | null
  /** Android app only: this phone's FCM token while alerts are on (null when off), the app's alertsEndpoint. */
  alertsToken: string | null
  /** When the server last got this device's subscription (ISO), for a weekly refresh. */
  alertsSyncedAt: string | null
  /** The team the server sends this device alerts for (differs from `teamId` until a switch has been saved there). */
  alertsTeamId: string
  /** "New to football": explains football terms and plays in plain English (src/lib/plain.ts, <Term>). */
  simpleMode: boolean
  /** The first-open welcome sheet was shown and answered (or this device used the app before it existed). */
  welcomed: boolean
}

export interface SettingsActions {
  set: (patch: Partial<SettingsState>) => void
  clearMarket: () => void
  reset: () => void
}

export const DEFAULT_SETTINGS: SettingsState = {
  teamId: DEFAULT_TEAM_ID,
  teamPicked: false,
  timeZone: 'auto',
  showEastern: false,
  marketId: null,
  marketConfidence: null,
  marketLabel: null,
  zip: null,
  onboardingDone: false,
  reducedData: false,
  showSponsorSlot: true,
  showOdds: true,
  showNewsImages: true,
  showOpening: true,
  region: 'auto',
  units: 'auto',
  alerts: { pregame: true, scores: true, halftime: true, close: true, final: true },
  alertsEndpoint: null,
  alertsToken: null,
  alertsSyncedAt: null,
  alertsTeamId: DEFAULT_TEAM_ID,
  simpleMode: false,
  welcomed: false,
}

/**
 * Stored settings over the defaults. `alerts` is merged key by key, so settings saved before an
 * alert kind existed (halftime, close) get it with its default (on) instead of losing it.
 * `teamId` is kept only when it names a real team: settings saved before it existed (or a bad
 * value) have no picked team. Settings from before `teamPicked` count as picked unless they hold the
 * old default, which may never have been chosen: those fans are asked once.
 */
export function mergeStoredSettings(persisted: Partial<SettingsState> | undefined): Partial<SettingsState> {
  if (!persisted || typeof persisted !== 'object') return {}
  const alerts = persisted.alerts && typeof persisted.alerts === 'object' ? { ...DEFAULT_SETTINGS.alerts, ...persisted.alerts } : DEFAULT_SETTINGS.alerts
  const { teamId, teamPicked, ...rest } = persisted
  if (typeof teamId !== 'string' || !teamById(teamId)) return { ...rest, teamPicked: false, alerts }
  return { ...rest, teamId, teamPicked: typeof teamPicked === 'boolean' ? teamPicked : teamId !== DEFAULT_TEAM_ID, alerts }
}

/** Set while hydrating when `welcomed` had to be worked out (not in storage yet), so it gets saved once. */
let welcomedDerived = false

export const useSettings = create<SettingsState & SettingsActions>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,
      set: (patch) => set(patch.teamId ? { teamPicked: true, ...patch } : patch),
      clearMarket: () => set({ marketId: null, marketConfidence: null, marketLabel: null, zip: null }),
      // Keeps `welcomed` and `teamPicked`: clearing saved data should not pop the welcome up before the reload.
      reset: () => set((s) => ({ ...DEFAULT_SETTINGS, welcomed: s.welcomed, teamPicked: s.teamPicked })),
    }),
    {
      name: 'cg.settings.v1',
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: ({ set: _s, clearMarket: _c, reset: _r, ...state }) => state,
      // Alerts merge key by key (new alert kinds default on); settings saved by a version before the
      // welcome sheet count as already welcomed (src/lib/welcome.ts).
      merge: (persisted, current) => {
        const p = persisted && typeof persisted === 'object' ? (persisted as Partial<SettingsState>) : {}
        welcomedDerived = typeof p.welcomed !== 'boolean'
        return { ...current, ...mergeStoredSettings(p), welcomed: resolveWelcomed(persisted, hadServiceWorkerAtStart()) }
      },
      // Save that decision right away, so a later visit (with a service worker by then) can't flip it.
      onRehydrateStorage: () => (state) => {
        if (state && welcomedDerived) {
          welcomedDerived = false
          state.set({ welcomed: state.welcomed })
        }
      },
    },
  ),
)

export function resolveTimeZone(tz: string): string {
  return tz === 'auto' ? deviceTimeZone() : tz
}

/** The concrete IANA zone to format times in ('auto' resolves to the device zone). */
export function useResolvedTimeZone(): string {
  const tz = useSettings((s) => s.timeZone)
  return resolveTimeZone(tz)
}

/** True when "New to football" is on: plain-English labels, tap-to-explain terms. */
export function useSimpleMode(): boolean {
  return useSettings((s) => s.simpleMode === true)
}

/** 'us' or 'intl' after applying the Region setting (auto detects from the device time zone). */
export function useRegion(): Region {
  const region = useSettings((s) => s.region)
  return resolveRegion(region)
}

/** 'imperial' or 'metric' after applying the Units setting (auto follows the region). */
export function useUnits(): Units {
  const units = useSettings((s) => s.units)
  return resolveUnits(units, useRegion())
}
