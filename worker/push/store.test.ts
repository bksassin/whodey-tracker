import { describe, expect, it } from 'vitest'
import { listWanting, memoryStore, normalizePrefs, wantsAlert, type PrefsCollection } from './store'

/** A fake Firestore collection over raw docs (some saved before halftime/close existed). */
function fakeCollection(docs: { id: string; prefs: Record<string, boolean> }[]) {
  const calls: string[] = []
  const snap = (list: typeof docs) => ({ docs: list.map((d) => ({ data: () => structuredClone(d) })) })
  const col: PrefsCollection = {
    where(field, _op, value) {
      calls.push(`where ${field}`)
      const key = field.replace(/^prefs\./, '')
      // Firestore equality: a doc without the field never matches.
      return { get: async () => snap(docs.filter((d) => key in d.prefs && d.prefs[key] === value)) }
    },
    async get() {
      calls.push('get all')
      return snap(docs)
    },
  }
  return { col, calls }
}

describe('alert prefs compatibility', () => {
  const docs: { id: string; prefs: Record<string, boolean> }[] = [
    { id: 'old', prefs: { pregame: true, scores: true, final: true } },
    { id: 'old-no-scores', prefs: { pregame: true, scores: false, final: true } },
    { id: 'new-all', prefs: { pregame: true, scores: true, halftime: true, close: true, final: true } },
    { id: 'new-no-half', prefs: { pregame: false, scores: true, halftime: false, close: true, final: false } },
  ]

  it('base prefs use an equality query; halftime/close read all and treat missing as on', async () => {
    const { col, calls } = fakeCollection(docs)
    expect((await listWanting<{ id: string; prefs: Record<string, boolean> }>(col, 'scores')).map((d) => d.id)).toEqual(['old', 'new-all', 'new-no-half'])
    expect((await listWanting<{ id: string; prefs: Record<string, boolean> }>(col, 'halftime')).map((d) => d.id)).toEqual(['old', 'old-no-scores', 'new-all'])
    expect((await listWanting<{ id: string; prefs: Record<string, boolean> }>(col, 'close')).map((d) => d.id)).toEqual(['old', 'old-no-scores', 'new-all', 'new-no-half'])
    expect((await listWanting<{ id: string; prefs: Record<string, boolean> }>(col, 'final')).map((d) => d.id)).toEqual(['old', 'old-no-scores', 'new-all'])
    expect(calls).toEqual(['where prefs.scores', 'get all', 'get all', 'where prefs.final'])
  })

  it('a doc without prefs is skipped', async () => {
    const { col } = fakeCollection([{ id: 'broken' } as never])
    expect(await listWanting(col, 'halftime')).toEqual([])
  })

  it('wantsAlert and normalizePrefs', () => {
    expect(wantsAlert({ pregame: true, scores: true, final: true }, 'close')).toBe(true)
    expect(wantsAlert({ pregame: true, scores: true, final: true, close: false }, 'close')).toBe(false)
    expect(wantsAlert(undefined, 'pregame')).toBe(false)
    expect(normalizePrefs({ pregame: false, scores: true, final: true })).toEqual({ pregame: false, scores: true, halftime: true, close: true, final: true })
    expect(normalizePrefs({ pregame: true, scores: true, halftime: false, close: false, final: true })).toEqual({ pregame: true, scores: true, halftime: false, close: false, final: true })
  })

  it('memory store: three-field prefs are saved complete and listed for halftime/close', async () => {
    const store = memoryStore()
    await store.upsert({ endpoint: 'https://fcm.googleapis.com/fcm/send/x', keys: { p256dh: 'p', auth: 'a' } }, { pregame: true, scores: false, final: true })
    expect((await store.listFor('halftime', '4')).length).toBe(1)
    expect((await store.listFor('scores', '4')).length).toBe(0)
  })
})
