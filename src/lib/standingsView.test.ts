import { describe, expect, it } from 'vitest'
import { parseStandingsView } from './standingsView'

describe('parseStandingsView', () => {
  it('old ?view=afc-north links open the team’s division view', () => {
    expect(parseStandingsView('afc-north')).toBe('division')
    expect(parseStandingsView('division')).toBe('division')
  })
  it('keeps the other views and drops unknown values', () => {
    expect(['afc', 'nfc', 'league', 'bracket'].map(parseStandingsView)).toEqual(['afc', 'nfc', 'league', 'bracket'])
    expect(parseStandingsView('nfc-north')).toBeUndefined()
    expect(parseStandingsView(undefined)).toBeUndefined()
    expect(parseStandingsView(3)).toBeUndefined()
  })
})
