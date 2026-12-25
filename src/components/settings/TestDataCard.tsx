import { useId, useMemo, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { FlaskConical, History } from 'lucide-react'
import type { FixtureMeta } from '../../../fixtures/index'
import { Button, Card, SegmentedControl } from '@/components/ui'
import { simFixture } from '@/lib/api'
import { REPLAY_DEFAULT_SPEED, REPLAY_SPEEDS } from '@/lib/replay'
import { fmtDate } from '@/lib/time'
import type { Game } from '@/lib/types'
import { useSeason } from '@/hooks/queries'
import { useScheduleFor } from '@/hooks/useDashboard'
import { useReplay } from '@/hooks/useReplay'
import { useResolvedTimeZone } from '@/store/settings'
import { isNative } from '@/lib/native'

// Only the small meta.json files are bundled (not the fixture data, which the Worker serves).
const FIXTURE_METAS = Object.values(
  import.meta.glob<FixtureMeta>('../../../fixtures/*/meta.json', { eager: true, import: 'default' }),
)

/**
 * Same rule as the Worker's fixturesAllowed() (worker/index.ts) for the request host. Never in the
 * Android app: it is served from https://localhost but its data comes from the public site.
 */
export function isFixtureHost(hostname: string): boolean {
  if (isNative()) return false
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]' || hostname.endsWith('.local')
}

function weekShort(g: Game): string {
  return g.seasonType === 'reg' ? `Wk ${g.week}` : g.seasonType === 'pre' ? `Pre ${g.week}` : g.weekLabel
}

/** "Wk 14 · CIN 24, BAL 17 · Dec 7" (Bengals first). */
export function replayGameLabel(g: Game, tz: string): string {
  const cin = g.isHome ? g.homeScore : g.awayScore
  const opp = g.isHome ? g.awayScore : g.homeScore
  const us = g.isHome ? g.home.abbr : g.away.abbr
  return `${weekShort(g)} · ${us} ${cin ?? '-'}, ${g.opponent.abbr} ${opp ?? '-'} · ${fmtDate(g.date, tz, { weekday: undefined })}`
}

function FixturesSection() {
  const sim = simFixture()
  // Full page loads on purpose: the persisted-cache buster is chosen at load (src/main.tsx).
  return (
    <div className="mt-3">
      <h3 className="flex items-center gap-1.5 text-sm font-semibold text-ink-0">
        <FlaskConical aria-hidden="true" className="size-4 text-tie" /> Test fixtures
      </h3>
      <p className="mt-0.5 text-xs text-ink-1">Labelled TEST DATA built from real captures. Available on this local/dev host only.</p>
      <ul className="mt-2 divide-y divide-line rounded-card border border-line">
        {FIXTURE_METAS.map((m) => (
          <li key={m.name} className="flex items-start gap-3 px-3 py-2">
            <div className="min-w-0 flex-1">
              <p className="font-mono text-xs text-ink-0">
                {m.name}
                {sim === m.name ? <span className="ml-2 font-sans font-semibold text-tie">(active)</span> : null}
              </p>
              <p className="mt-0.5 text-xs text-ink-1">{m.description}</p>
            </div>
            <Button size="sm" variant="secondary" aria-label={`Open fixture ${m.name}`} onClick={() => window.location.assign(`/?sim=${encodeURIComponent(m.name)}`)}>
              Open
            </Button>
          </li>
        ))}
      </ul>
      {sim ? (
        <Button variant="ghost" className="mt-2" onClick={() => window.location.assign('/')}>
          Exit test data
        </Button>
      ) : null}
    </div>
  )
}

function ReplaySection() {
  const id = useId()
  const tz = useResolvedTimeZone()
  const navigate = useNavigate()
  const active = useReplay()
  const seasonQ = useSeason()
  const scheduleQ = useScheduleFor(seasonQ.data?.year)
  const finished = useMemo(
    () =>
      (scheduleQ.data?.games ?? [])
        .filter((g) => g.state === 'post' && g.status === 'final')
        .sort((a, b) => b.date.localeCompare(a.date)),
    [scheduleQ.data],
  )
  const [picked, setPicked] = useState<string>('')
  const [speed, setSpeed] = useState<number>(REPLAY_DEFAULT_SPEED)
  const gameId = picked || finished[0]?.id || ''

  const start = () => {
    if (!gameId) return
    const search = { replay: gameId, replayStart: Date.now(), replaySpeed: speed }
    // Leaving fixture mode needs a full load (see FixturesSection); otherwise stay in the app.
    if (simFixture()) {
      window.location.assign(`/game-center?${new URLSearchParams(Object.entries(search).map(([k, v]) => [k, String(v)]))}`)
      return
    }
    void navigate({ to: '/game-center', search: (prev) => ({ ...prev, ...search, replayAt: undefined }) })
  }

  return (
    <div className="mt-4 border-t border-line pt-3">
      <h3 className="flex items-center gap-1.5 text-sm font-semibold text-ink-0">
        <History aria-hidden="true" className="size-4 text-tie" /> Replay a finished game
      </h3>
      <p id={`${id}-help`} className="mt-0.5 text-xs text-ink-1">
        Replays a real finished game play by play as if it were live. Data via ESPN.
      </p>
      {scheduleQ.isPending ? (
        <p className="mt-2 text-sm text-ink-1">Loading this season's games…</p>
      ) : !finished.length ? (
        <p className="mt-2 text-sm text-ink-1">No finished games yet this season.</p>
      ) : (
        <>
          <label htmlFor={`${id}-game`} className="mt-3 block text-sm font-semibold text-ink-0">
            Game
          </label>
          <select
            id={`${id}-game`}
            value={gameId}
            onChange={(e) => setPicked(e.target.value)}
            aria-describedby={`${id}-help`}
            className="mt-1 min-h-11 w-full rounded-card border border-line bg-bg-0 px-3 text-base text-ink-0 focus:border-stripe"
          >
            {finished.map((g) => (
              <option key={g.id} value={g.id}>
                {replayGameLabel(g, tz)}
              </option>
            ))}
          </select>
          <p className="mt-3 text-sm font-semibold text-ink-0">Speed</p>
          <SegmentedControl
            className="mt-1"
            label="Replay speed (seconds per play)"
            value={speed}
            onChange={setSpeed}
            options={REPLAY_SPEEDS.map((s) => ({ value: s, label: `${s} s/play` }))}
          />
          <div className="mt-3 flex flex-wrap gap-2">
            <Button variant="primary" onClick={start}>
              {active ? 'Restart replay' : 'Start replay'}
            </Button>
          </div>
        </>
      )}
    </div>
  )
}

export function TestDataCard() {
  const id = useId()
  const fixtureHost = typeof window !== 'undefined' && isFixtureHost(window.location.hostname)
  return (
    <Card aria-labelledby={`${id}-h`} id="test-data" className="scroll-mt-24">
      <h2 id={`${id}-h`} className="font-display text-xl font-bold uppercase tracking-wide text-ink-0">
        Test data &amp; replay
      </h2>
      <p className="mt-0.5 text-sm text-ink-1">See how game day works without waiting for kickoff. Everything here is clearly labelled in the app.</p>
      {fixtureHost ? <FixturesSection /> : null}
      <ReplaySection />
    </Card>
  )
}
