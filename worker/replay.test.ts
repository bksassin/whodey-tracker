import { describe, it, expect } from 'vitest'
import { liveGameSchema } from '../src/lib/schemas'
import type { LiveGame, Play } from '../src/lib/types'
import { liveGameFromSummary } from './adapters/espn'
import { flattenPlays, replayIndex, replayLiveGame, replayParamsFrom, replaySituation } from './replay'
import summary from '../docs/research/samples/espn-summary-401873119.json'

// Real KC @ CIN final (CIN home, id 4; KC away, id 12), 188 plays, 30-20.
const final: LiveGame = liveGameFromSummary(summary, null, '2026-12-18T06:00:00.000Z')
const opts = { speed: 5, paused: false, fetchedAt: '2026-12-18T07:00:00.000Z' }
const { plays } = flattenPlays(final)
const total = plays.length

describe('replay params and index', () => {
  it('parses params and ignores non-replay requests', () => {
    expect(replayParamsFrom({})).toBeNull()
    expect(replayParamsFrom({ replayStart: '1000', replaySpeed: '2' })).toEqual({ start: 1000, speed: 2, at: null })
    expect(replayParamsFrom({ replayAt: '37' })).toMatchObject({ at: 37, speed: 5 })
    expect(replayParamsFrom({ replayStart: '0', replaySpeed: '-3' })!.speed).toBe(5)
  })
  it('clamps the index to 0..total', () => {
    const p = { start: 1_000_000, speed: 5, at: null }
    expect(replayIndex(188, p, 1_000_000 - 50_000)).toBe(0)
    expect(replayIndex(188, p, 1_000_000 + 12_400)).toBe(2)
    expect(replayIndex(188, p, 1_000_000 + 1e9)).toBe(188)
    expect(replayIndex(188, { start: null, speed: 5, at: 37 }, 0)).toBe(37)
  })
})

describe('flattenPlays ordering', () => {
  it('is chronological: kickoff first, END GAME last, period/clock never go backwards', () => {
    expect(total).toBe(188)
    expect(plays[0]!.play.type).toBe('Kickoff')
    expect(plays[0]!.play.clock).toBe('15:00')
    expect(plays[total - 1]!.play.type).toBe('End of Game')
    for (let i = 1; i < total; i++) {
      const a = plays[i - 1]!.play
      const b = plays[i]!.play
      expect(b.period).toBeGreaterThanOrEqual(a.period)
    }
  })
  it('re-sorts a feed whose plays are out of clock order', () => {
    const d = final.drives[final.drives.length - 1]! // first drive (chronologically)
    const swapped = { ...d, plays: [...d.plays].reverse() } // now oldest first = wrong
    const g = { ...final, drives: [...final.drives.slice(0, -1), swapped] }
    const f = flattenPlays(g).plays
    expect(f[0]!.play.clock).toBe('15:00')
  })
})

describe('replayLiveGame', () => {
  it('index 0: kickoff pending, 0-0 in Q1 15:00, no drives, labelled REPLAY', () => {
    const g = replayLiveGame(final, 0, opts)
    expect(g.state).toBe('in')
    expect(g.status).toBe('in_progress')
    expect([g.period, g.clock, g.homeScore, g.awayScore]).toEqual([1, '15:00', 0, 0])
    expect(g.drives).toEqual([])
    expect(g.scoringPlays).toEqual([])
    expect(g.statusDetail).toMatch(/REPLAY/)
    expect(g.replay).toEqual({ index: 0, total: 188, speed: 5, paused: false })
    expect(g.winProbabilityHome).toBeNull()
    expect(g.situation?.possessionTeamId).toBe('12') // KC kicks off
    expect(liveGameSchema.safeParse(g).success).toBe(true)
  })

  it('mid-game: score, linescores, drives and scoring plays are truncated consistently', () => {
    const n = 60
    const g = replayLiveGame(final, n, opts)
    const last = plays[n - 1]!.play
    expect(g.period).toBe(last.period)
    expect(g.clock).toBe(last.clock)
    expect([g.homeScore, g.awayScore]).toEqual([last.homeScore, last.awayScore])
    const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0)
    expect(sum(g.homeLinescores)).toBe(g.homeScore)
    expect(sum(g.awayLinescores)).toBe(g.awayScore)
    expect(g.homeLinescores.length).toBe(g.period)
    expect(g.drives.reduce((k, d) => k + d.plays.length, 0)).toBe(n)
    expect(g.drives[0]!.current).toBe(true)
    expect(g.drives.slice(1).every((d) => !d.current)).toBe(true)
    expect(g.drives[0]!.plays[0]!.id).toBe(last.id) // most recent first
    expect(g.scoringPlays.every((s) => s.homeScore <= g.homeScore && s.awayScore <= g.awayScore)).toBe(true)
    expect(g.situation?.lastPlayText).toBe(last.text)
    expect(liveGameSchema.safeParse(g).success).toBe(true)
  })

  it('first FG drive: 3-0 CIN after the field goal, linescore [3] / [0]', () => {
    const fg = plays.findIndex((f) => f.play.type === 'Field Goal Good')
    const g = replayLiveGame(final, fg + 1, opts)
    expect([g.homeScore, g.awayScore]).toEqual([3, 0])
    expect(g.homeLinescores).toEqual([3])
    expect(g.awayLinescores).toEqual([0])
    expect(g.scoringPlays).toHaveLength(1)
  })

  it('halftime after END QUARTER 2 clears the field position', () => {
    const half = plays.findIndex((f) => f.play.type === 'End of Half')
    const g = replayLiveGame(final, half + 1, opts)
    expect(g.status).toBe('halftime')
    expect(g.situation?.yardsToEndzone).toBeNull()
    expect(g.statusDetail).toBe('Halftime · REPLAY')
  })

  it('end: the real final (state post, 30-20, real linescores), still labelled', () => {
    const g = replayLiveGame(final, 10_000, opts)
    expect(g.state).toBe('post')
    expect([g.homeScore, g.awayScore]).toEqual([30, 20])
    expect(g.homeLinescores).toEqual(final.homeLinescores)
    expect(g.replay).toMatchObject({ index: 188, total: 188 })
    expect(g.statusDetail).toMatch(/REPLAY/)
  })
})

describe('replaySituation', () => {
  const teams = { home: final.home, away: final.away } // CIN home 4, KC away 12
  const base: Play = {
    id: 'x', period: 1, clock: '10:00', text: 't', type: 'Rush', teamId: '4', downDistanceText: null,
    scoringPlay: false, isTurnover: false, homeScore: 0, awayScore: 0,
  }
  it('uses the real end state of the shown play', () => {
    // 1st play after the opening kickoff: CIN 2nd & 6 at CIN 39 (end ytez 61).
    const g = replayLiveGame(final, 2, opts)
    expect(g.situation).toMatchObject({ possessionTeamId: '4', down: 2, distance: 6, yardsToEndzone: 61, yardLine: 39, possessionText: 'CIN 39', downDistanceText: '2nd & 6 at CIN 39', isRedZone: false })
  })
  it('falls back to the next play downDistanceText (opponent territory, goal to go, own side, midfield)', () => {
    const s1 = replaySituation(teams, { ...base, endDown: null }, { ...base, teamId: '12', downDistanceText: '1st & 10 at CIN 16' })
    expect(s1).toMatchObject({ possessionTeamId: '12', down: 1, distance: 10, yardsToEndzone: 16, yardLine: 16, isRedZone: true, possessionText: 'CIN 16' })
    const s2 = replaySituation(teams, null, { ...base, teamId: '4', downDistanceText: '1st & Goal at KC 1' })
    expect(s2).toMatchObject({ down: 1, distance: 1, yardsToEndzone: 1, yardLine: 99, downDistanceText: '1st & Goal at KC 1' })
    const s3 = replaySituation(teams, null, { ...base, teamId: '12', downDistanceText: '3rd & 4 at KC 30' })
    expect(s3).toMatchObject({ yardsToEndzone: 70, yardLine: 70, possessionText: 'KC 30' })
    const s4 = replaySituation(teams, null, { ...base, teamId: '4', downDistanceText: '2nd & 5 at 50' })
    expect(s4).toMatchObject({ yardsToEndzone: 50, possessionText: '50' })
  })
  it('kickoff next: possession only', () => {
    const s = replaySituation(teams, { ...base, endDown: null }, { ...base, type: 'Kickoff', teamId: '12' })
    expect(s).toMatchObject({ possessionTeamId: '12', down: null, yardsToEndzone: null, isRedZone: false })
  })
})
