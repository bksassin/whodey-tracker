import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, mergeStoredSettings, useSettings } from './settings'

describe('mergeStoredSettings', () => {
  it('settings saved before halftime/close alerts get them on, keeping the stored choices', () => {
    const merged = mergeStoredSettings({ zip: '45202', alerts: { pregame: false, scores: true, final: true } })
    expect(merged.zip).toBe('45202')
    expect(merged.alerts).toEqual({ pregame: false, scores: true, halftime: true, close: true, final: true })
  })
  it('keeps stored halftime/close choices', () => {
    expect(mergeStoredSettings({ alerts: { pregame: true, scores: true, halftime: false, close: false, final: true } }).alerts).toEqual({
      pregame: true, scores: true, halftime: false, close: false, final: true,
    })
  })
  it('nothing stored, or no alerts stored', () => {
    expect(mergeStoredSettings(undefined)).toEqual({})
    expect(mergeStoredSettings({ zip: null }).alerts).toEqual(DEFAULT_SETTINGS.alerts)
    expect(DEFAULT_SETTINGS.alerts).toEqual({ pregame: true, scores: true, halftime: true, close: true, final: true })
  })
})

describe('teamId', () => {
  it('settings saved before it existed load with the default', () => {
    expect(DEFAULT_SETTINGS.teamId).toBe('4')
    const merged = { ...DEFAULT_SETTINGS, ...mergeStoredSettings({ zip: '45202', showOdds: false }) }
    expect(merged).toMatchObject({ teamId: '4', zip: '45202', showOdds: false })
  })
  it('keeps a saved team; drops an unknown or malformed one', () => {
    expect(mergeStoredSettings({ teamId: '23' }).teamId).toBe('23')
    expect('teamId' in mergeStoredSettings({ teamId: '999' })).toBe(false)
    expect('teamId' in mergeStoredSettings({ teamId: 4 as unknown as string })).toBe(false)
    expect({ ...DEFAULT_SETTINGS, ...mergeStoredSettings({ teamId: '999' }) }.teamId).toBe('4')
  })
})

describe('teamPicked', () => {
  const load = (p: Parameters<typeof mergeStoredSettings>[0]) => ({ ...DEFAULT_SETTINGS, ...mergeStoredSettings(p) }).teamPicked
  it('nobody has a team until they pick one', () => {
    expect(load(undefined)).toBe(false)
    expect(load({ welcomed: true })).toBe(false)
    expect(load({ teamPicked: true, teamId: '999' })).toBe(false)
  })
  it('older settings: another team was a pick, the old default gets asked once', () => {
    expect(load({ teamId: '9' })).toBe(true)
    expect(load({ teamId: '4', welcomed: true })).toBe(false)
    expect(load({ teamId: '4', teamPicked: true })).toBe(true)
  })
  it('setting a team is a pick, and it survives a reset until the reload', () => {
    const { set, reset } = useSettings.getState()
    set({ showOdds: true })
    expect(useSettings.getState().teamPicked).toBe(false)
    set({ teamId: '4' })
    expect(useSettings.getState().teamPicked).toBe(true)
    reset()
    expect(useSettings.getState().teamPicked).toBe(true)
  })
})
