import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { TEAMS } from './teams'
import {
  needsPanelOutline,
  CLASH_DISTANCE,
  FALLBACK_COLORS,
  TEAM_ACCENTS,
  TEAM_COLORS,
  TEXT_DARK,
  TEXT_LIGHT,
  colorDistance,
  contrastRatio,
  matchupFills,
  readableText,
  NEUTRAL_ACCENT,
  teamAccent,
  teamColors,
  teamFill,
} from './teamColors'

const HEX = /^#[0-9A-F]{6}$/

describe('team colors', () => {
  it('has primary and secondary colors for all 32 teams, keyed like src/lib/teams.ts', () => {
    expect(TEAMS).toHaveLength(32)
    for (const t of TEAMS) {
      const c = TEAM_COLORS[t.abbr]
      if (!c) throw new Error(`missing colors for ${t.abbr}`)
      expect(c.primary, t.abbr).toMatch(HEX)
      expect(c.secondary, t.abbr).toMatch(HEX)
    }
    expect(Object.keys(TEAM_COLORS).sort()).toEqual(TEAMS.map((t) => t.abbr).sort())
  })

  it('uses the publicly known colors for the spot-checked teams', () => {
    expect(TEAM_COLORS.CIN).toEqual({ primary: '#FB4F14', secondary: '#000000' })
    expect(TEAM_COLORS.CAR).toEqual({ primary: '#0085CA', secondary: '#101820' })
    expect(TEAM_COLORS.CLE).toEqual({ primary: '#311D00', secondary: '#FF3C00' })
    expect(TEAM_COLORS.PIT).toEqual({ primary: '#FFB612', secondary: '#101820' })
    expect(TEAM_COLORS.BAL).toEqual({ primary: '#241773', secondary: '#9E7C0C' })
  })

  it('picks a text color with at least 4.5:1 contrast on every primary and secondary', () => {
    for (const t of TEAMS) {
      for (const which of ['primary', 'secondary'] as const) {
        const f = teamFill(t.abbr, which)
        expect([TEXT_DARK, TEXT_LIGHT]).toContain(f.fg)
        const ratio = contrastRatio(f.fg, f.bg)
        expect(ratio, `${t.abbr} ${which} ${f.fg} on ${f.bg}`).toBeGreaterThanOrEqual(4.5)
        expect(f.ratio).toBeCloseTo(ratio, 6)
      }
    }
  })

  it('computes WCAG contrast correctly', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5)
    expect(contrastRatio('#777777', '#777777')).toBe(1)
    // Bengals orange: black text 6.23:1, white only 3.37:1.
    expect(contrastRatio('#FB4F14', '#000000')).toBeCloseTo(6.23, 2)
    expect(contrastRatio('#FB4F14', '#FFFFFF')).toBeCloseTo(3.37, 2)
    expect(readableText('#FB4F14').color).toBe(TEXT_DARK)
    // Panthers blue: black 5.21:1 beats white 4.03:1.
    expect(readableText('#0085CA')).toEqual({ color: TEXT_DARK, ratio: expect.closeTo(5.21, 2) })
    expect(readableText('#241773').color).toBe(TEXT_LIGHT)
  })

  it('resolves aliases and falls back for unknown teams', () => {
    expect(teamColors('was')).toBe(TEAM_COLORS.WSH)
    expect(teamColors('LA')).toBe(TEAM_COLORS.LAR)
    expect(teamColors('TBD')).toBe(FALLBACK_COLORS)
    expect(teamColors(null)).toBe(FALLBACK_COLORS)
    const f = teamFill('XYZ')
    expect(f.bg).toBe(FALLBACK_COLORS.primary)
    expect(f.ratio).toBeGreaterThanOrEqual(4.5)
  })

  it('switches the opponent to its secondary color when the primaries clash', () => {
    expect(colorDistance('#FB4F14', '#FB4F14')).toBe(0)
    // Denver's primary is the same orange: Denver goes navy, the Bengals stay orange.
    expect(matchupFills('DEN', 'CIN', 'CIN')).toMatchObject({ away: { bg: '#002244' }, home: { bg: '#FB4F14' } })
    expect(matchupFills('CIN', 'DEN', 'CIN')).toMatchObject({ away: { bg: '#FB4F14' }, home: { bg: '#002244' } })
    // Red is not orange: KC keeps its primary.
    expect(colorDistance('#FB4F14', '#E31837')).toBeGreaterThan(CLASH_DISTANCE)
    expect(matchupFills('CIN', 'KC', 'CIN').home.bg).toBe('#E31837')
    expect(matchupFills('CIN', 'CAR', 'CIN')).toMatchObject({ away: { bg: '#FB4F14', fg: TEXT_DARK }, home: { bg: '#0085CA', fg: TEXT_DARK } })
    // No other opponent's primary clashes with the Bengals.
    const clashes = Object.entries(TEAM_COLORS)
      .filter(([abbr, c]) => abbr !== 'CIN' && colorDistance(c.primary, '#FB4F14') < CLASH_DISTANCE)
      .map(([abbr]) => abbr)
    expect(clashes).toEqual(['DEN'])
  })
})

describe('needsPanelOutline', () => {
  it('outlines panels with a very dark side (Browns, Bears, Broncos navy), not bright ones (Panthers, Chiefs)', () => {
    expect(needsPanelOutline(matchupFills('CLE', 'CIN', 'CIN'))).toBe(true)
    expect(needsPanelOutline(matchupFills('CHI', 'CIN', 'CIN'))).toBe(true)
    expect(needsPanelOutline(matchupFills('DEN', 'CIN', 'CIN'))).toBe(true)
    expect(needsPanelOutline(matchupFills('CIN', 'CAR', 'CIN'))).toBe(false)
    expect(needsPanelOutline(matchupFills('KC', 'CIN', 'CIN'))).toBe(false)
  })
})

describe('accent colors', () => {
  const BACKGROUNDS = ['#0B0B0C', '#141416', '#1E1E22'] // bg-0, bg-1, bg-2 (app.css)
  const STATUS = { loss: '#FF5C5C', live: '#FF2D55', win: '#3DD68C', tie: '#C9A227' }

  it('covers all 32 teams', () => {
    expect(Object.keys(TEAM_ACCENTS).sort()).toEqual(Object.keys(TEAM_COLORS).sort())
  })
  it('keeps the Bengals exactly as they are', () => {
    expect(contrastRatio(NEUTRAL_ACCENT.base, '#1E1E22')).toBeGreaterThanOrEqual(4.5)
    expect(contrastRatio(NEUTRAL_ACCENT.deep, '#F5F5F4')).toBeGreaterThanOrEqual(4.5)
    expect(teamAccent('CIN')).toEqual({ base: '#FB4F14', hover: '#FF6A35', deep: '#C23A05' })
    expect(teamAccent('XYZ')).toEqual(teamAccent('CIN'))
    const css = readFileSync('src/app.css', 'utf8')
    for (const v of Object.values(teamAccent('CIN'))) expect(css).toContain(v)
  })
  it.each(Object.keys(TEAM_ACCENTS))('%s is readable and not mistaken for a status color', (abbr) => {
    const { base, hover, deep } = teamAccent(abbr)
    for (const bg of BACKGROUNDS) expect(contrastRatio(base, bg)).toBeGreaterThanOrEqual(4.5)
    expect(contrastRatio(hover, BACKGROUNDS[0]!)).toBeGreaterThanOrEqual(4.5)
    expect(contrastRatio(deep, '#F5F5F4')).toBeGreaterThanOrEqual(4.5)
    expect(colorDistance(base, STATUS.loss)).toBeGreaterThan(70)
    expect(colorDistance(base, STATUS.live)).toBeGreaterThan(100)
    expect(colorDistance(base, STATUS.win)).toBeGreaterThan(70)
    expect(colorDistance(base, STATUS.tie)).toBeGreaterThan(90)
    expect(colorDistance(base, '#A8A8AD')).toBeGreaterThan(70) // ink-1 body text
  })
})
