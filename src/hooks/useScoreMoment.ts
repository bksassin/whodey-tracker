import { useEffect } from 'react'
import { haptic, teamScored } from '@/lib/haptics'
import { momentFor, seenOf, useMoment, type MomentGame, type Seen } from '@/lib/moment'
import { loadLargeLogo } from '@/lib/teamLogo'
import { teamById } from '@/lib/teams'
import { useMyTeamId } from './useMyTeam'

/** Last update per team and game. Kept outside the page, so moving between Home and the game neither repeats nor misses one. */
const seen = new Map<string, Seen>()

/** When a live update shows the followed team scored: one 'success' haptic, and the big moment for scores and wins. */
export function useScoreMoment(live: MomentGame, fetchedAt?: string) {
  const teamId = useMyTeamId()
  const key = `${teamId}:${live.gameId}`
  const plays = live.home.id === teamId || live.away.id === teamId
  useEffect(() => {
    if (!plays) return
    const now = Date.now()
    const prev = seen.get(key)
    const next = seenOf(live, teamId, now)
    seen.set(key, next)
    if (prev?.state === 'in' && live.state === 'in' && teamScored(prev.points, next.points)) haptic('success')
    const m = document.hidden ? null : momentFor(prev, live, teamId, now)
    if (m) useMoment.getState().show(m)
    // fetchedAt: every update counts as a look, so "just now" is measured from the last one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, plays, live.state, live.homeScore, live.awayScore, fetchedAt])
  // The big logo is ready before it is needed.
  useEffect(() => {
    if (plays && live.state === 'in') void loadLargeLogo(teamById(teamId)?.abbr ?? '')
  }, [plays, live.state, teamId])
}
