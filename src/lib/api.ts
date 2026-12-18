// Client-side API contract. The Worker (worker/) implements these routes and returns
// exactly the domain types in ./types. Keep this file tiny: it is the seam between UI and data.
import type { InjuryItem, LiveGame, NewsItem, Schedule, SeasonInfo, Standings } from './types'

export class ApiRequestError extends Error {
  constructor(
    message: string,
    public status: number,
    public url: string,
  ) {
    super(message)
    this.name = 'ApiRequestError'
  }
}

async function getJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(path, { signal, headers: { accept: 'application/json' } })
  if (!res.ok) throw new ApiRequestError(`${res.status} ${res.statusText}`, res.status, path)
  return (await res.json()) as T
}

/** Simulation mode: `?sim=<fixture>` loads labelled fixtures instead of live data (dev/QA only). */
export function simFixture(): string | null {
  if (typeof window === 'undefined') return null
  return new URLSearchParams(window.location.search).get('sim')
}
function withSim(path: string): string {
  const sim = simFixture()
  if (!sim) return path
  return path + (path.includes('?') ? '&' : '?') + 'sim=' + encodeURIComponent(sim)
}

export const api = {
  season: (signal?: AbortSignal) => getJson<SeasonInfo>(withSim('/api/season'), signal),
  schedule: (season: number, signal?: AbortSignal) => getJson<Schedule>(withSim(`/api/schedule?season=${season}`), signal),
  standings: (signal?: AbortSignal) => getJson<Standings>(withSim('/api/standings'), signal),
  live: (gameId: string, signal?: AbortSignal) => getJson<LiveGame>(withSim(`/api/live/${encodeURIComponent(gameId)}`), signal),
  news: (signal?: AbortSignal) => getJson<NewsItem[]>(withSim('/api/news'), signal),
  injuries: (signal?: AbortSignal) => getJson<InjuryItem[]>(withSim('/api/injuries'), signal),
}
