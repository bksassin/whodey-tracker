// Team colors (publicly known hex values) for the Home matchup panel. Colors only: never logos,
// helmets or wordmarks. Text on a team color is picked by computed WCAG contrast, not by eye.
import { teamByAbbr } from './teams'

export interface TeamColors {
  primary: string
  secondary: string
}

/** Keyed by the abbreviations src/lib/teams.ts uses (aliases such as WAS / LA resolve through teamByAbbr). */
export const TEAM_COLORS: Record<string, TeamColors> = {
  ARI: { primary: '#97233F', secondary: '#000000' },
  ATL: { primary: '#A71930', secondary: '#000000' },
  BAL: { primary: '#241773', secondary: '#9E7C0C' },
  BUF: { primary: '#00338D', secondary: '#C60C30' },
  CAR: { primary: '#0085CA', secondary: '#101820' },
  CHI: { primary: '#0B162A', secondary: '#C83803' },
  CIN: { primary: '#FB4F14', secondary: '#000000' },
  CLE: { primary: '#311D00', secondary: '#FF3C00' },
  DAL: { primary: '#003594', secondary: '#869397' },
  DEN: { primary: '#FB4F14', secondary: '#002244' },
  DET: { primary: '#0076B6', secondary: '#B0B7BC' },
  GB: { primary: '#203731', secondary: '#FFB612' },
  HOU: { primary: '#03202F', secondary: '#A71930' },
  IND: { primary: '#002C5F', secondary: '#A2AAAD' },
  JAX: { primary: '#006778', secondary: '#D7A22A' },
  KC: { primary: '#E31837', secondary: '#FFB81C' },
  LAC: { primary: '#0080C6', secondary: '#FFC20E' },
  LAR: { primary: '#003594', secondary: '#FFA300' },
  LV: { primary: '#000000', secondary: '#A5ACAF' },
  MIA: { primary: '#008E97', secondary: '#FC4C02' },
  MIN: { primary: '#4F2683', secondary: '#FFC62F' },
  NE: { primary: '#002244', secondary: '#C60C30' },
  NO: { primary: '#D3BC8D', secondary: '#101820' },
  NYG: { primary: '#0B2265', secondary: '#A71930' },
  NYJ: { primary: '#125740', secondary: '#000000' },
  PHI: { primary: '#004C54', secondary: '#A5ACAF' },
  PIT: { primary: '#FFB612', secondary: '#101820' },
  SEA: { primary: '#002244', secondary: '#69BE28' },
  SF: { primary: '#AA0000', secondary: '#B3995D' },
  TB: { primary: '#D50A0A', secondary: '#34302B' },
  TEN: { primary: '#0C2340', secondary: '#4B92DB' },
  WSH: { primary: '#5A1414', secondary: '#FFB612' },
}

/**
 * The app's accent color (links, buttons, the selected tab) when it follows each team. Many main
 * team colors are too dark to read on the near-black background, so these are lighter versions of
 * the team's color, or its second color. Red teams use their gold, silver, orange or blue: red here
 * already means a loss, an error or "live". teamColors.test.ts checks every one for contrast (4.5:1
 * as text and as a button background) and for distance from the win/loss/tie/live colors.
 */
export const TEAM_ACCENTS: Record<string, string> = {
  ARI: '#FFB612', // gold
  ATL: '#C3CACE', // silver
  BAL: '#A493FF', // purple, lightened
  BUF: '#5C96FF', // royal blue, lightened
  CAR: '#1FA3E8', // process blue, lightened
  CHI: '#F26A2E', // orange, lightened
  CIN: '#FB4F14',
  CLE: '#FF5A1F', // orange, lightened
  DAL: '#86ACE8', // blue, lightened
  DEN: '#FB4F14',
  DET: '#3BA7E5', // Honolulu blue, lightened
  GB: '#FFB612', // gold
  HOU: '#4DA3E0', // light blue
  IND: '#6BA3F0', // blue, lightened
  JAX: '#22B0C4', // teal, lightened
  KC: '#FFB81C', // gold
  LAC: '#FFC20E', // gold
  LAR: '#FFA300', // gold
  LV: '#C6D0D6', // silver
  MIA: '#14B5BF', // aqua, lightened
  MIN: '#B78CF0', // purple, lightened
  NE: '#8FB0DC', // navy, lightened
  NO: '#D3BC8D', // gold
  NYG: '#7A9BFF', // blue, lightened
  NYJ: '#4FB37A', // green, lightened
  PHI: '#3FB3AE', // midnight green, lightened
  PIT: '#FFB612', // gold
  SEA: '#69BE28', // action green
  SF: '#D4B06A', // gold, lightened
  TB: '#FF7900', // orange
  TEN: '#4B92DB', // light blue
  WSH: '#FFB612', // gold
}

/** Unknown / TBD team: the app's neutral surface (bg-2) and line colors. */
export const FALLBACK_COLORS: TeamColors = { primary: '#1E1E22', secondary: '#2A2A2F' }

export const TEXT_DARK = '#000000'
export const TEXT_LIGHT = '#FFFFFF'

function rgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '')
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** WCAG 2.x relative luminance (0 black .. 1 white). */
export function relativeLuminance(hex: string): number {
  const lin = (v: number) => {
    const c = v / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  const [r, g, b] = rgb(hex)
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}

/** WCAG contrast ratio, 1..21. */
export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a)
  const lb = relativeLuminance(b)
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}

/**
 * Black or white, whichever contrasts more with `bg`. Pure black/white guarantee at least
 * sqrt(21) ≈ 4.58:1 on any background, so the pick always meets WCAG AA for small text.
 */
export function readableText(bg: string): { color: string; ratio: number } {
  const dark = contrastRatio(bg, TEXT_DARK)
  const light = contrastRatio(bg, TEXT_LIGHT)
  return dark >= light ? { color: TEXT_DARK, ratio: dark } : { color: TEXT_LIGHT, ratio: light }
}

export interface Accent {
  /** Text, borders and button backgrounds. */
  base: string
  /** Button hover: a little lighter. */
  hover: string
  /** Button press and the field's end zone: dark enough for white text. */
  deep: string
}

/** `hex` moved `amount` (0..1) of the way to `to`. */
function mix(hex: string, to: string, amount: number): string {
  const a = rgb(hex)
  const b = rgb(to)
  return `#${a.map((v, i) => Math.round(v + (b[i]! - v) * amount).toString(16).padStart(2, '0')).join('')}`.toUpperCase()
}

/** The Bengals' accent, exactly as the design tokens in app.css define it. */
export const DEFAULT_ACCENT: Accent = { base: '#FB4F14', hover: '#FF6A35', deep: '#C23A05' }

/** Before a team is picked: grass green, like the neutral icon, so it doesn't look like anyone's app. */
export const NEUTRAL_ACCENT: Accent = { base: '#57B45A', hover: '#6FBF71', deep: '#2F7A32' }

/** The accent for a team; unknown teams get the default. */
export function teamAccent(abbr: string | null | undefined): Accent {
  const base = abbr ? TEAM_ACCENTS[teamByAbbr(abbr)?.abbr ?? abbr.toUpperCase()] : undefined
  if (!base || base === DEFAULT_ACCENT.base) return DEFAULT_ACCENT
  let deep = base
  for (let k = 0.05; k < 1 && contrastRatio(deep, '#F5F5F4') < 4.6; k += 0.05) deep = mix(base, TEXT_DARK, k)
  return { base, hover: mix(base, TEXT_LIGHT, 0.14), deep }
}

/** "Redmean" color distance (0..~765): a cheap perceptual approximation. */
export function colorDistance(a: string, b: string): number {
  const [r1, g1, b1] = rgb(a)
  const [r2, g2, b2] = rgb(b)
  const rm = (r1 + r2) / 2
  const dr = r1 - r2
  const dg = g1 - g2
  const db = b1 - b2
  return Math.sqrt((2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db)
}

/** Two fills closer than this read as the same color side by side (DEN orange next to CIN orange). */
export const CLASH_DISTANCE = 64

export function teamColors(abbr: string | null | undefined): TeamColors {
  if (!abbr) return FALLBACK_COLORS
  const canonical = teamByAbbr(abbr)?.abbr ?? abbr.toUpperCase()
  return TEAM_COLORS[canonical] ?? FALLBACK_COLORS
}

export interface TeamFill {
  /** Background hex. */
  bg: string
  /** Readable text hex on `bg`. */
  fg: string
  /** Contrast of fg on bg. */
  ratio: number
}

export function teamFill(abbr: string | null | undefined, which: keyof TeamColors = 'primary'): TeamFill {
  const bg = teamColors(abbr)[which]
  const t = readableText(bg)
  return { bg, fg: t.color, ratio: t.ratio }
}

/**
 * Fills for a matchup panel. Each side uses its primary color; when the two clash, the side that
 * isn't the followed team (`myAbbr`; else the home side) switches to its secondary color.
 */
export function matchupFills(awayAbbr: string, homeAbbr: string, myAbbr: string): { away: TeamFill; home: TeamFill } {
  let away = teamFill(awayAbbr)
  let home = teamFill(homeAbbr)
  if (colorDistance(away.bg, home.bg) < CLASH_DISTANCE) {
    if (homeAbbr.toUpperCase() === myAbbr.toUpperCase()) away = teamFill(awayAbbr, 'secondary')
    else home = teamFill(homeAbbr, 'secondary')
  }
  return { away, home }
}

/** Below this luminance a team color nearly matches the app's dark background (CLE brown, CHI and DEN navy, BAL purple). */
export const DARK_FILL_LUMINANCE = 0.05

/** True when either side of a matchup panel is dark enough to blend into the page: the panel then gets a light outline. */
export function needsPanelOutline(fills: { away: TeamFill; home: TeamFill }): boolean {
  return relativeLuminance(fills.away.bg) < DARK_FILL_LUMINANCE || relativeLuminance(fills.home.bg) < DARK_FILL_LUMINANCE
}
