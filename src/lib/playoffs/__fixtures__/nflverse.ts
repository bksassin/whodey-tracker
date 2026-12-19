// Builds an EngineInput from the nflverse games CSV fixture (season 2026, regular season).
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { TEAMS } from '../../teams'
import type { EngineGame, EngineInput, EngineTeam } from '../types'

const NFLVERSE_TO_ESPN: Record<string, string> = { LA: 'LAR', WAS: 'WSH' }

export const engineTeams: EngineTeam[] = TEAMS.map((t) => ({
  id: t.id,
  abbr: t.abbr,
  name: t.name,
  conference: t.conference,
  division: t.division,
}))
const idByAbbr = new Map(engineTeams.map((t) => [t.abbr, t.id]))
export const teamId = (abbr: string) => {
  const id = idByAbbr.get(NFLVERSE_TO_ESPN[abbr] ?? abbr)
  if (!id) throw new Error(`unknown team ${abbr}`)
  return id
}

export function load2026(): EngineGame[] {
  const path = fileURLToPath(new URL('./games-2026-week15.csv', import.meta.url))
  const lines = readFileSync(path, 'utf8').trim().split(/\r?\n/).slice(1)
  return lines.map((line) => {
    const [gameId, , , week, , away, awayScore, home, homeScore] = line.split(',')
    const played = awayScore !== '' && homeScore !== ''
    return {
      id: gameId!,
      week: Number(week),
      homeId: teamId(home!),
      awayId: teamId(away!),
      homeScore: played ? Number(homeScore) : null,
      awayScore: played ? Number(awayScore) : null,
      final: played,
    }
  })
}

export const input2026 = (focusAbbr: string, currentWeek = 15): EngineInput => ({
  season: 2026,
  teams: engineTeams,
  games: load2026(),
  focusTeamId: teamId(focusAbbr),
  currentWeek,
})
