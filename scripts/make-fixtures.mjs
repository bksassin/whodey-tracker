// Regenerates fixtures/<name>/{season,schedule,standings,live,news,injuries,odds,league-games,odds-history,pregame,roster,bracket}.json and
// fixtures/index.ts from the REAL research samples in docs/research/samples, by running the
// Worker's own adapters over them (so fixtures stay honest to the adapters' output).
//
// TEST DATA ONLY. Fixtures are served exclusively via `?sim=<name>` and are never used as
// production data. Variants that simulate a live/postponed/TBD state modify the real sample in
// clearly documented ways (see each fixture's `description`).
//
// Usage: node scripts/make-fixtures.mjs
import { createServer } from 'vite'
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const S = (f) => JSON.parse(readFileSync(join(root, 'docs/research/samples', f), 'utf8'))
const T = (f) => readFileSync(join(root, 'docs/research/samples', f), 'utf8')
const clone = (x) => structuredClone(x)

const vite = await createServer({ root, configFile: false, server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, entries: [] } })
try {
  const espnA = await vite.ssrLoadModule('/worker/adapters/espn.ts')
  const rssA = await vite.ssrLoadModule('/worker/adapters/rss.ts')
  const oddsA = await vite.ssrLoadModule('/worker/adapters/odds.ts')
  const pregameA = await vite.ssrLoadModule('/worker/adapters/pregame.ts')
  const nflverseA = await vite.ssrLoadModule('/worker/adapters/nflverse.ts')
  const rosterA = await vite.ssrLoadModule('/worker/adapters/roster.ts')
  const bracketA = await vite.ssrLoadModule('/worker/adapters/bracket.ts')
  const schemas = await vite.ssrLoadModule('/src/lib/schemas.ts')

  // ------------------------------------------------------------ real bases
  const FETCHED = '2026-12-18T06:00:00.000Z' // when the samples were captured
  const scoreboard = S('espn-scoreboard.json')
  const schedPre = S('espn-schedule-2026-pre.json')
  const schedReg = S('espn-schedule-2026-reg.json')
  const schedPost = S('espn-schedule-2026-post.json')
  const team = S('espn-team.json')
  const summaryFinal = S('espn-summary-401873119.json')
  const summaryPre = S('espn-summary-401873129-pregame.json')

  const baseSeason = espnA.seasonFromScoreboard(scoreboard, FETCHED)
  const baseGames = [
    ...espnA.gamesFromSchedule(schedPre, 'pre'),
    ...espnA.gamesFromSchedule(schedReg, 'reg'),
    ...espnA.gamesFromSchedule(schedPost, 'post'),
  ].sort((a, b) => a.date.localeCompare(b.date))
  const baseSchedule = {
    season: 2026,
    byeWeek: schedReg.byeWeek ?? null,
    record: espnA.recordFromEspn(schedReg, team),
    games: baseGames,
    source: 'fixture',
    fetchedAt: FETCHED,
  }
  // Real AFC + NFC captures (Dec 19, 2026) and the real FPI pages (Dec 18 run).
  const fpi = espnA.fpiFromEspn([S('espn-core-powerindex.json'), S('espn-core-powerindex-page2.json')])
  const standings = espnA.standingsFromEspn(S('espn-siteweb-standings-afc-2026-12-19.json'), FETCHED, {
    nfc: S('espn-siteweb-standings-nfc-2026-12-19.json'),
    fpi,
  })
  // Every 2026 NFL game (real nflverse rows, trimmed to 2026), ESPN abbreviations.
  const leagueGames = nflverseA.leagueGamesFromNflverse(T('nflverse-games-2026.csv'), 2026, FETCHED)
  // The 2025 season for the offseason fixture (real rows from the 2025-2026 capture).
  const leagueGames2025 = nflverseA.leagueGamesFromNflverse(T('nflverse-games-2025-2026.csv'), 2025, '2026-03-15T14:00:00.000Z')
  // Bengals closing-line history (real nflverse CIN rows, trimmed to 2019-2026 for size). One shared file.
  const oddsHistory = nflverseA.oddsHistoryFromNflverse(T('nflverse-games-CIN-2019-2026.csv'), FETCHED)
  const news = rssA.mergeNews([rssA.newsFromRss(T('rss-bengals-rss-news.xml')), espnA.newsFromEspn(S('espn-news.json'))], 30)
  const injuries = espnA.injuriesFromEspn(S('espn-injuries-team4.json'))
  // Real roster + regular-season team leaders + depth chart (Dec 20, 2026 captures, trimmed). One shared file for every fixture.
  const ROSTER_FETCHED = '2026-12-20T07:48:24.000Z'
  const rosterRaw = S('espn-roster-team4-2026-12-20.json')
  const rosterPlayers = rosterA.playersFromEspn(rosterRaw)
  const roster = rosterA.rosterFromEspn(rosterRaw, ROSTER_FETCHED, {
    leaders: rosterA.joinLeaders(rosterA.rawLeadersFromEspn(S('espn-core-team-leaders-2026-12-20.json')), rosterPlayers),
    leadersSeason: 2026,
    source: 'fixture',
    depth: rosterA.depthFromEspn(S('espn-core-depthcharts-team4-2026-12-20.json')),
  })
  // Real 2025 playoffs (every round through Super Bowl LX). One shared file for every fixture.
  const ps = S('espn-postseason-2025.json')
  const bracket = bracketA.bracketFromEspn(ps.season, Object.values(ps.weeks), ps.afc, ps.nfc, '2026-12-23T00:00:00.000Z', 'fixture')
  const livePre = espnA.liveGameFromSummary(summaryPre, null, FETCHED)
  const liveFinal = espnA.liveGameFromSummary(summaryFinal, null, FETCHED)

  // ------------------------------------------------------------ helpers
  const patchGame = (sched, id, patch) => ({ ...sched, games: sched.games.map((g) => (g.id === id ? { ...g, ...patch } : g)) })
  // Before KC@CIN (Dec 13) the Bengals were 8-4 (the 9-4 record includes that win).
  const asOfDec13 = (sched) => ({
    ...sched,
    record: { ...sched.record, wins: sched.record.wins - 1, summary: `${sched.record.wins - 1}-${sched.record.losses}`, streak: null, standingSummary: null, playoffSeed: null },
  })
  const seasonWeek = (week) => ({ ...baseSeason, currentWeek: week })

  /** Truncate the real KC@CIN summary at a play id, set a live status, and adapt it. */
  function liveAt({ cutPlayId, status, possessionId, timeouts }) {
    const raw = clone(summaryFinal)
    const drives = raw.drives.previous
    let cutDrive = -1
    let cutPlay = -1
    drives.forEach((d, i) => d.plays.forEach((p, j) => { if (p.id === cutPlayId) { cutDrive = i; cutPlay = j } }))
    if (cutDrive < 0) throw new Error(`play ${cutPlayId} not found`)
    const included = drives.slice(0, cutDrive + 1)
    const current = { ...included[cutDrive], plays: included[cutDrive].plays.slice(0, cutPlay + 1) }
    const isOpenDrive = status.type.name !== 'STATUS_HALFTIME'
    if (isOpenDrive) {
      // An open drive has no final result yet.
      delete current.result; delete current.displayResult; delete current.shortDisplayResult; delete current.end
      current.isScore = false
      raw.drives = { previous: included.slice(0, cutDrive), current }
    } else {
      raw.drives = { previous: [...included.slice(0, cutDrive), current] }
    }
    const plays = [...included.slice(0, cutDrive).flatMap((d) => d.plays), ...current.plays]
    const ids = new Set(plays.map((p) => p.id))
    const last = plays[plays.length - 1]
    const nScoring = plays.filter((p) => p.scoringPlay).length
    raw.scoringPlays = raw.scoringPlays.slice(0, nScoring)
    raw.winprobability = raw.winprobability.filter((w) => ids.has(w.playId))
    const comp = raw.header.competitions[0]
    comp.status = status
    const period = status.period
    for (const c of comp.competitors) {
      const home = c.homeAway === 'home'
      c.score = String(home ? last.homeScore : last.awayScore)
      // Rebuild per-quarter linescores from scoring plays (real values).
      const per = Array.from({ length: period }, () => 0)
      let prev = 0
      for (const sp of raw.scoringPlays) {
        const v = home ? sp.homeScore : sp.awayScore
        per[sp.period.number - 1] += v - prev
        prev = v
      }
      c.linescores = per.map((v) => ({ displayValue: String(v) }))
      c.possession = c.id === possessionId
      delete c.winner
    }
    raw.meta = { ...raw.meta, gameState: 'in', lastUpdatedAt: last.wallclock ?? raw.meta.lastUpdatedAt }
    // Core-API-style situation (verified field names); timeouts counted from real Timeout plays.
    const coreSit = { homeTimeouts: timeouts.home, awayTimeouts: timeouts.away }
    return espnA.liveGameFromSummary(raw, coreSit, last.wallclock ?? FETCHED)
  }

  function timeoutsBefore(cutPlayId, half) {
    const plays = summaryFinal.drives.previous.flatMap((d) => d.plays)
    const out = { home: 3, away: 3 }
    for (const p of plays) {
      const inHalf = half === 1 ? p.period.number <= 2 : p.period.number >= 3
      if (inHalf && p.type?.text === 'Timeout') {
        if (/ by CIN /.test(p.text)) out.home--
        else if (/ by KC /.test(p.text)) out.away--
      }
      if (p.id === cutPlayId) break
    }
    return out
  }

  // ------------------------------------------------------------ live variants (real plays)
  // Red zone: CIN drive in Q2, truncated after the penalty that set up 1st & Goal at the KC 1.
  const RZ_CUT = '4018731191210'
  const liveRedZone = liveAt({
    cutPlayId: RZ_CUT,
    possessionId: '4',
    timeouts: timeoutsBefore(RZ_CUT, 1),
    status: { clock: 656, displayClock: '10:56', period: 2, type: { id: '2', name: 'STATUS_IN_PROGRESS', state: 'in', completed: false, description: 'In Progress', detail: '10:56 - 2nd Quarter', shortDetail: '10:56 - 2nd' } },
  })
  // Halftime: all first-half plays.
  const firstHalf = summaryFinal.drives.previous.flatMap((d) => d.plays).filter((p) => p.period.number <= 2)
  const HT_CUT = firstHalf[firstHalf.length - 1].id
  const liveHalftime = liveAt({
    cutPlayId: HT_CUT,
    possessionId: null,
    timeouts: { home: 3, away: 3 }, // second-half allotment
    status: { clock: 0, displayClock: '0:00', period: 2, type: { id: '23', name: 'STATUS_HALFTIME', state: 'in', completed: false, description: 'Halftime', detail: 'Halftime', shortDetail: 'Halftime' } },
  })
  // Final/OT: the real final relabelled as an overtime final (plays are regulation only).
  const rawOt = clone(summaryFinal)
  rawOt.header.competitions[0].status.type = { ...rawOt.header.competitions[0].status.type, detail: 'Final/OT', shortDetail: 'Final/OT', description: 'Final' }
  const liveFinalOt = espnA.liveGameFromSummary(rawOt, null, FETCHED)
  const livePostponed = {
    ...livePre,
    status: 'postponed',
    statusDetail: 'Postponed',
  }

  const scoresOf = (l) => ({ homeScore: l.homeScore, awayScore: l.awayScore })
  const inGame = (l, status, detail) => ({ state: 'in', status, statusDetail: detail, ...scoresOf(l), result: null, overtime: false })

  // ------------------------------------------------------------ offseason (real 2025 season)
  const sched2025 = S('espn-schedule-2025.json')
  const games2025 = espnA.gamesFromSchedule(sched2025, 'reg')
  const offSchedule = {
    season: 2025,
    byeWeek: sched2025.byeWeek ?? null,
    record: espnA.recordFromEspn({ team: { recordSummary: sched2025.team?.recordSummary } }, null),
    games: games2025,
    source: 'fixture',
    fetchedAt: '2026-03-15T14:00:00.000Z',
  }
  const offSeason = {
    year: 2025,
    currentType: 'off',
    currentWeek: null,
    phases: baseSeason.phases.map((p) => ({ ...p, start: shiftYear(p.start, -1), end: shiftYear(p.end, -1) })),
    fetchedAt: '2026-03-15T14:00:00.000Z',
  }
  function shiftYear(iso, d) {
    const t = new Date(iso)
    t.setUTCFullYear(t.getUTCFullYear() + d)
    return t.toISOString()
  }

  const NEXT = '401873129' // CIN @ CAR
  const KC = '401873119' // KC @ CIN

  // Odds (TEST DATA): only the two real captures exist, KC @ CIN (final, has a closing line)
  // and CIN @ CAR (upcoming, open + current). Every other game has no line in the fixture.
  const oddsFor = (sched) => {
    const byId = new Map()
    const kc = sched.games.find((g) => g.id === KC)
    const car = sched.games.find((g) => g.id === NEXT)
    if (kc) byId.set(KC, oddsA.oddsFromEspn(S('espn-core-odds-401873119-final.json'), kc, FETCHED))
    if (car) byId.set(NEXT, oddsA.oddsFromEspn(S('espn-core-odds-401873129-upcoming.json'), car, FETCHED))
    return oddsA.buildOddsResponse(sched.season, sched.games, byId, FETCHED)
  }
  const baseOdds = oddsFor(baseSchedule)

  // Pre-game (TEST DATA): CIN @ CAR with the real Open-Meteo forecast capture for Charlotte and the
  // real ESPN FPI predictor; KC @ CIN with the real Open-Meteo archive hour at Paycor (no predictor capture).
  const pregameFor = (sched, id, weatherRaw, isForecast, predictorRaw, now) => {
    const g = sched.games.find((x) => x.id === id)
    const venue = pregameA.venueForGame(g)
    const plan = pregameA.planWeather(g, venue, Date.parse(now))
    const weather = plan.fetch ? pregameA.weatherFromOpenMeteo(weatherRaw, g.date, isForecast) : null
    const predictor = predictorRaw ? pregameA.predictorFromEspn(predictorRaw, g) : null
    return pregameA.buildPregame(g, plan, venue, { weather, weatherFailed: !!plan.fetch && !weather, predictor }, FETCHED)
  }
  const pregameCar = (now) =>
    pregameFor(baseSchedule, NEXT, S('openmeteo-charlotte-kickoff-2026-12-20.json'), true, S('espn-core-predictor-401873129.json'), now)
  const pregameKc = pregameFor(baseSchedule, KC, S('openmeteo-archive-paycor-utc-2026-12-13.json'), false, null, '2026-12-13T21:30:00.000Z')

  const fixtures = {
    'regular-week': {
      description: 'Tuesday of Week 15 (2026). Real ESPN samples: Bengals 9-4, next game CIN @ CAR Sun 1:00 PM ET.',
      now: '2026-12-15T17:00:00.000Z',
      data: { season: baseSeason, schedule: baseSchedule, standings, live: livePre, news, injuries, odds: baseOdds, 'league-games': leagueGames, 'odds-history': oddsHistory, pregame: pregameCar('2026-12-15T17:00:00.000Z') },
    },
    'gameday-pregame': {
      description: 'Sunday Dec 20, 10:00 AM ET, three hours before CIN @ CAR kickoff. Real pregame summary.',
      now: '2026-12-20T15:00:00.000Z',
      data: { season: baseSeason, schedule: baseSchedule, standings, live: livePre, news, injuries, odds: baseOdds, 'league-games': leagueGames, 'odds-history': oddsHistory, pregame: pregameCar('2026-12-20T15:00:00.000Z') },
    },
    'gameday-live-q2-redzone': {
      description:
        'KC @ CIN (Dec 13) truncated after a real Q2 play: CIN ball, 1st & Goal at KC 1, 10:56 Q2, 3-3. Status/situation simulated; drives, plays, scoring and win probability truncated from the real game; box score and leaders are full-game totals.',
      now: '2026-12-13T18:58:00.000Z',
      data: {
        season: seasonWeek(14),
        schedule: patchGame(asOfDec13(baseSchedule), KC, inGame(liveRedZone, 'in_progress', '10:56 - 2nd Quarter')),
        standings,
        live: liveRedZone,
        news,
        injuries,
        'league-games': leagueGames, 'odds-history': oddsHistory,
        pregame: pregameKc,
      },
    },
    'gameday-live-halftime': {
      description: 'KC @ CIN (Dec 13) at halftime (real first-half plays; KC 6, CIN 13). Status simulated; box score is full-game.',
      now: '2026-12-13T19:45:00.000Z',
      data: {
        season: seasonWeek(14),
        schedule: patchGame(asOfDec13(baseSchedule), KC, inGame(liveHalftime, 'halftime', 'Halftime')),
        standings,
        live: liveHalftime,
        news,
        injuries,
        'league-games': leagueGames, 'odds-history': oddsHistory,
        pregame: pregameKc,
      },
    },
    'gameday-final-ot': {
      description: 'KC @ CIN (Dec 13) final, RELABELLED "Final/OT" to exercise the overtime UI (real plays are regulation only; real result 30-20).',
      now: '2026-12-13T21:30:00.000Z',
      data: {
        season: seasonWeek(14),
        schedule: patchGame(baseSchedule, KC, { statusDetail: 'Final/OT', overtime: true }),
        standings,
        live: liveFinalOt,
        news,
        injuries,
        'league-games': leagueGames, 'odds-history': oddsHistory,
        pregame: pregameKc,
      },
    },
    postponed: {
      description: 'CIN @ CAR marked Postponed (simulated status) on its scheduled day. Postponed games must not trigger Game Day.',
      now: '2026-12-20T15:00:00.000Z',
      data: {
        season: baseSeason,
        schedule: patchGame(baseSchedule, NEXT, { status: 'postponed', statusDetail: 'Postponed' }),
        standings,
        live: livePostponed,
        news,
        injuries,
        'league-games': leagueGames, 'odds-history': oddsHistory,
      },
    },
    'offseason-march': {
      description: 'March 15, 2026 (offseason). Real 2025 Bengals regular season (all final, no playoffs); season calendar shifted to 2025 with currentType off.',
      now: '2026-03-15T14:00:00.000Z',
      data: { season: offSeason, schedule: offSchedule, standings, live: liveFinal, news, injuries, 'league-games': leagueGames2025, 'odds-history': oddsHistory },
    },
    'tbd-kickoff': {
      description: 'Tuesday of Week 15 with CIN @ CAR kickoff simulated as not yet set (timeValid false, midnight-ET placeholder date) — mirrors the real Week 18 TBD shape.',
      now: '2026-12-15T17:00:00.000Z',
      data: {
        season: baseSeason,
        schedule: patchGame(baseSchedule, NEXT, { timeValid: false, date: '2026-12-20T05:00:00.000Z', statusDetail: '12/20 - TBD' }),
        standings,
        live: livePre,
        news,
        injuries,
        'league-games': leagueGames, 'odds-history': oddsHistory,
      },
    },
  }

  // The roster is the same real capture in every fixture (it is not part of any simulated game state).
  for (const fx of Object.values(fixtures)) fx.data.roster = roster
  // Same for the bracket (a past season, not part of any simulated game state).
  for (const fx of Object.values(fixtures)) fx.data.bracket = bracket

  // ------------------------------------------------------------ validate + write
  const check = {
    season: schemas.seasonInfoSchema,
    schedule: schemas.scheduleSchema,
    standings: schemas.standingsSchema,
    live: schemas.liveGameSchema,
    news: schemas.newsListSchema,
    injuries: schemas.injuryListSchema,
    odds: schemas.oddsResponseSchema,
    'league-games': schemas.leagueGamesSchema,
    'odds-history': schemas.oddsHistorySchema,
    pregame: schemas.pregameInfoSchema,
    roster: schemas.rosterSchema,
    bracket: schemas.bracketSchema,
  }
  const fxDir = join(root, 'fixtures')
  if (existsSync(fxDir)) rmSync(fxDir, { recursive: true, force: true })
  mkdirSync(fxDir, { recursive: true })
  const imports = []
  const entries = []
  let n = 0
  // league-games, odds-history and roster are large and identical across most fixtures: write each once and share the import.
  const shared = new Map()
  for (const [name, fx] of Object.entries(fixtures)) {
    const dir = join(fxDir, name)
    mkdirSync(dir, { recursive: true })
    const meta = { name, description: fx.description, label: 'TEST FIXTURE', now: fx.now, generatedFrom: 'docs/research/samples (real ESPN/Bengals.com captures, Dec 2026)' }
    writeFileSync(join(dir, 'meta.json'), JSON.stringify(meta, null, 2) + '\n')
    const routeVars = []
    for (const [route, body] of Object.entries(fx.data)) {
      const r = check[route].safeParse(body)
      if (!r.success) throw new Error(`${name}/${route} failed schema: ${r.error.message}`)
      const key = route === 'league-games' || route === 'odds-history' || route === 'roster' || route === 'bracket' ? JSON.stringify(body) : null
      const prev = key ? shared.get(key) : undefined
      let v = prev
      if (!v) {
        writeFileSync(join(dir, `${route}.json`), (key ?? JSON.stringify(body, null, 1)) + '\n')
        v = `f${n++}`
        imports.push(`import ${v} from './${name}/${route}.json'`)
        if (key) shared.set(key, v)
      }
      routeVars.push(`${/^[a-z]+$/.test(route) ? route : `'${route}'`}: ${v}`)
    }
    const mv = `m${n++}`
    imports.push(`import ${mv} from './${name}/meta.json'`)
    entries.push(`  '${name}': { meta: ${mv}, data: { ${routeVars.join(', ')} } },`)
  }
  const index = `// GENERATED by scripts/make-fixtures.mjs — do not edit by hand.
// TEST FIXTURES ONLY (served via ?sim=<name>); never production data.
${imports.join('\n')}

export type FixtureRoute = 'season' | 'schedule' | 'standings' | 'live' | 'news' | 'injuries' | 'odds' | 'league-games' | 'odds-history' | 'pregame' | 'roster' | 'bracket'
export interface FixtureMeta { name: string; description: string; label: 'TEST FIXTURE' | string; now: string; generatedFrom: string }
export interface Fixture { meta: FixtureMeta; data: Partial<Record<FixtureRoute, unknown>> }

export const FIXTURES: Record<string, Fixture> = {
${entries.join('\n')}
}
`
  writeFileSync(join(fxDir, 'index.ts'), index)
  writeFileSync(
    join(fxDir, 'README.md'),
    "# Test fixtures (TEST DATA ONLY)\n\nGenerated by `node scripts/make-fixtures.mjs` from the real samples in `docs/research/samples/`. Served only when a request carries `?sim=<name>` (local hosts, or `ALLOW_FIXTURES=true`). See each `meta.json` for what was simulated. Never used as production data.\n\nOpen one from the app: Settings > \"Test data & replay\" (shown on localhost / 127.0.0.1 / [::1] / *.local only), or add `?sim=<name>` to any URL.\n\n## Replay instead of fixtures\nTo watch a real finished game play out as if live (real ESPN data, time-shifted, labelled REPLAY), use the \"Replay a finished game\" section of the same card, or open\n`/game-center?replay=<eventId>&replayStart=<ms epoch>&replaySpeed=<seconds per play>`. Add `replayAt=<n>` (instead of `replayStart`) to freeze at play n. The Worker side is `GET /api/live/:id?replayStart=...&replaySpeed=...` / `?replayAt=n`; details in `docs/DATA-LAYER.md` (\"Replay\").\n\n## Odds\n`regular-week` and `gameday-pregame` include `odds.json` built from the two real ESPN odds captures (KC @ CIN final with a closing line, CIN @ CAR upcoming). Other games have no line. Fixtures without `odds.json` answer `/api/odds` with an empty season.\n\n## Pre-game\n`regular-week` and `gameday-pregame` include `pregame.json` for CIN @ CAR (real Open-Meteo forecast capture for Charlotte, real ESPN FPI predictor); the three KC @ CIN game-day fixtures include one for KC @ CIN (real Open-Meteo archive hour at Paycor, no predictor). `/api/pregame/<other id>` (or a fixture without one) answers an empty PregameInfo with weatherNote \"No test data for this game\".\n\n## League games and standings\nEvery fixture serves `/api/league-games` (real nflverse 2026 rows, written once in `regular-week/league-games.json` and shared; `offseason-march` has its own 2025 file) and `standings.json` with AFC, NFC (real Dec 19, 2026 captures) and ESPN FPI (real Dec 18 run).\n\n## Odds history\nEvery fixture serves `/api/odds-history` from ONE shared file, `regular-week/odds-history.json`: the real nflverse Bengals rows (`docs/research/samples/nflverse-games-CIN-2019-2026.csv`, captured Dec 19, 2026) trimmed to seasons 2019-2026 for size (the live route goes back to 1999). Kickoffs are day-shifted like every fixture timestamp; add `&simShift=0` for the real dates.\n\n## Roster\nEvery fixture serves `/api/roster` from ONE shared file, `regular-week/roster.json`: the real ESPN Bengals roster (`docs/research/samples/espn-roster-team4-2026-12-20.json`, 73 players incl. injured reserve and practice squad) and the real 2026 regular-season team leaders (`espn-core-team-leaders-2026-12-20.json`), both captured Dec 20, 2026 and trimmed (no headshots, contracts or logos).\n\n## Playoff bracket\nEvery fixture serves `/api/bracket` from ONE shared file, `regular-week/bracket.json`: the real 2025 playoffs (`docs/research/samples/espn-postseason-2025.json`: ESPN postseason weeks 1-5 and that season's AFC/NFC standings for the seeds, captured Dec 23, 2026). Kickoffs are day-shifted like every fixture timestamp.\n",
  )
  console.log(`wrote ${Object.keys(fixtures).length} fixtures to fixtures/`)
} finally {
  await vite.close()
}
