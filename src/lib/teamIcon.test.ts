import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { alertIcon, iconPaths, pickedTeamId } from './teamIcon'
import { TEAMS } from './teams'

const file = (p: string) => join(process.cwd(), 'public', p)

describe('team icons', () => {
  it('has every file for all 32 teams and the neutral icon', () => {
    const missing: string[] = []
    for (const id of [null, ...TEAMS.map((t) => t.id)]) {
      const p = iconPaths(id)
      const base = id ? p.small.replace('96.webp', '') : '/icons/icon-'
      for (const f of [p.small, p.favicon, p.touch, `${base}192.png`, `${base}512.png`, `${base}maskable-512.png`]) if (!existsSync(file(f))) missing.push(f)
    }
    expect(missing).toEqual([])
    expect(new Set(TEAMS.map((t) => iconPaths(t.id).small)).size).toBe(32)
  })

  it('has no white ends and tells every team apart (the owner’s rules)', async () => {
    // @ts-expect-error plain JS, only used by the icon script
    const { TEAM_ICON_COLORS } = (await import('../../scripts/team-icons/colors.mjs')) as { TEAM_ICON_COLORS: Record<string, string[]> }
    expect(Object.keys(TEAM_ICON_COLORS).sort()).toEqual(TEAMS.map((t) => t.abbr).sort())
    const all = Object.values(TEAM_ICON_COLORS)
    expect(all.filter((c) => c[3]!.toUpperCase() === '#FFFFFF')).toEqual([])
    expect(new Set(all.map((c) => c.slice(0, 4).join())).size).toBe(32)
  })

  it('stays neutral until a team is picked', () => {
    expect(pickedTeamId({ teamId: '4', welcomed: false })).toBeNull()
    expect(pickedTeamId({ teamId: '4', welcomed: true })).toBe('4')
    expect(pickedTeamId({ teamId: '9', welcomed: false })).toBe('9')
    expect(iconPaths(null).small).toBe('/icons/icon-96.webp')
    expect(iconPaths('nope')).toEqual(iconPaths(null))
  })

  it('puts the team on alerts, in a form the alert handler accepts', () => {
    const src = readFileSync(file('push-sw.js'), 'utf8')
    const re = new RegExp(/\/(\^\\\/icons.*?\$)\/\.test/.exec(src)![1]!)
    for (const t of TEAMS) expect(alertIcon(t.id)).toMatch(re)
    expect(alertIcon('nope')).toBe('/icons/icon-192.png')
  })
})
