import { deviceTimeZone } from './time'

export type Region = 'us' | 'intl'
export type Units = 'imperial' | 'metric'
export type RegionSetting = 'auto' | Region
export type UnitsSetting = 'auto' | Units

/** IANA zones used in the 50 states and US territories (plus legacy aliases). */
const US_ZONES = new Set([
  'America/New_York', 'America/Detroit', 'America/Chicago', 'America/Menominee', 'America/Denver', 'America/Boise',
  'America/Phoenix', 'America/Los_Angeles', 'America/Anchorage', 'America/Juneau', 'America/Sitka', 'America/Metlakatla',
  'America/Yakutat', 'America/Nome', 'America/Adak', 'America/Puerto_Rico', 'America/St_Thomas', 'America/Virgin',
  'Pacific/Honolulu', 'Pacific/Guam', 'Pacific/Saipan', 'Pacific/Pago_Pago', 'Pacific/Midway',
  'EST', 'EST5EDT', 'CST6CDT', 'MST', 'MST7MDT', 'PST8PDT', 'HST', 'Navajo',
])
const US_PREFIXES = ['America/Indiana/', 'America/Kentucky/', 'America/North_Dakota/', 'US/']

/**
 * Region from a device time zone. Anything that is not a US zone counts as outside the US.
 * UTC and Etc/* say nothing about where you are (privacy browsers report them), so they stay US.
 */
export function regionFromTimeZone(tz: string): Region {
  if (!tz || tz === 'UTC' || tz.startsWith('Etc/')) return 'us'
  if (US_ZONES.has(tz) || US_PREFIXES.some((p) => tz.startsWith(p))) return 'us'
  return 'intl'
}

export function resolveRegion(setting: RegionSetting, tz: string = deviceTimeZone()): Region {
  return setting === 'auto' ? regionFromTimeZone(tz) : setting
}

/** Units follow the region unless chosen: imperial in the US, metric everywhere else. */
export function resolveUnits(setting: UnitsSetting, region: Region): Units {
  return setting === 'auto' ? (region === 'us' ? 'imperial' : 'metric') : setting
}

const round = (n: number) => Math.round(n)

/** Whole degrees in the chosen units (input is Fahrenheit). */
export function tempValue(f: number, units: Units): number {
  return units === 'metric' ? round(((f - 32) * 5) / 9) : round(f)
}

export function tempUnitWords(units: Units): string {
  return units === 'metric' ? 'degrees Celsius' : 'degrees Fahrenheit'
}

/** "9 mph" / "14 km/h" (input is mph). */
export function windText(mph: number, units: Units): string {
  return units === 'metric' ? `${round(mph * 1.609344)} km/h` : `${round(mph)} mph`
}

/** Wind number only, same units as windText. */
export function windValue(mph: number, units: Units): number {
  return units === 'metric' ? round(mph * 1.609344) : round(mph)
}

/** "0.12 in" / "3 mm" (input is inches). */
export function precipText(inches: number, units: Units): string {
  return units === 'metric' ? `${Math.max(1, round(inches * 25.4))} mm` : `${inches.toFixed(2)} in`
}
