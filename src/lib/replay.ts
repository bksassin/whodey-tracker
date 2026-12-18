// REPLAY mode (client): `?replay=<gameId>&replayStart=<ms>&replaySpeed=<s>` (or `&replayAt=<n>` when
// paused) replays a real FINISHED game play by play through /api/live/:id. Real data, time-shifted;
// always labelled. The params are retained across navigation like `sim` (src/router.tsx).

export interface ReplayState {
  gameId: string
  /** ms epoch of play 0; null while paused. */
  start: number | null
  /** Seconds per play. */
  speed: number
  /** Frozen play index while paused. */
  at: number | null
}

export interface ReplaySearch {
  replay?: string
  replayStart?: number
  replaySpeed?: number
  replayAt?: number
}

export const REPLAY_SPEEDS = [2, 5, 15, 30] as const
export const REPLAY_DEFAULT_SPEED = 5

/** Search keys to strip when leaving replay mode. */
export const NO_REPLAY: ReplaySearch = {
  replay: undefined,
  replayStart: undefined,
  replaySpeed: undefined,
  replayAt: undefined,
}

const numOf = (v: unknown): number | undefined => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() ? Number(v) : NaN
  return Number.isFinite(n) ? n : undefined
}

/** Router validateSearch helper. */
export function parseReplaySearch(s: Record<string, unknown>): ReplaySearch {
  const id = typeof s.replay === 'string' || typeof s.replay === 'number' ? String(s.replay) : undefined
  return {
    replay: id && /^\d{6,12}$/.test(id) ? id : undefined,
    replayStart: numOf(s.replayStart),
    replaySpeed: numOf(s.replaySpeed),
    replayAt: numOf(s.replayAt),
  }
}

export function replayFromSearch(s: ReplaySearch | undefined | null): ReplayState | null {
  if (!s?.replay) return null
  const speed = s.replaySpeed && s.replaySpeed > 0 ? s.replaySpeed : REPLAY_DEFAULT_SPEED
  // No start and no index: hold at play 0 (deterministic, so the query key stays stable).
  const at = s.replayAt !== undefined && s.replayAt >= 0 ? Math.floor(s.replayAt) : s.replayStart === undefined ? 0 : null
  return { gameId: s.replay, start: at === null ? s.replayStart! : null, speed, at }
}

/** Query string for /api/live/:id (no leading separator). */
export function replayQuery(r: ReplayState): string {
  const p = new URLSearchParams()
  if (r.at !== null) p.set('replayAt', String(r.at))
  else if (r.start !== null) p.set('replayStart', String(Math.round(r.start)))
  p.set('replaySpeed', String(r.speed))
  return p.toString()
}

/** Distinct query-key tag per replay setting (never persisted: see src/main.tsx). */
export function replayTag(r: ReplayState | null | undefined, gameId: string): string {
  if (!r || r.gameId !== gameId) return ''
  return `replay:${r.at !== null ? `at${r.at}` : r.start}:${r.speed}`
}

/** Search params that keep the current index at a new speed / pause state. */
export function replaySearchFor(gameId: string, index: number, speed: number, paused: boolean, now = Date.now()): ReplaySearch {
  return paused
    ? { replay: gameId, replayAt: index, replaySpeed: speed, replayStart: undefined }
    : { replay: gameId, replayStart: now - index * speed * 1000, replaySpeed: speed, replayAt: undefined }
}
