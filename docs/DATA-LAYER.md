# Data layer

The Worker (`worker/index.ts`, Hono) is the only thing that talks to upstream sources. It maps everything into the domain types in `src/lib/types.ts`, validates them with the zod schemas in `src/lib/schemas.ts`, and serves them under `/api/*`. The UI never sees an ESPN, nflverse or RSS field name.

- **In dev:** `npm run dev`. The `devApi()` plugin in `vite.config.ts` loads `worker/index.ts` through Vite's SSR loader and answers `/api/*` in-process. Wrangler is not needed.
- **At deploy (Firebase, current):** `npm run build:functions` bundles `functions/src/index.ts`, which imports the same `worker/index.ts` Hono app, into `functions/lib/index.js` (Vite SSR build, `vite.functions.config.ts`). It runs as one Cloud Function (2nd gen, Node 22) named `api`; Firebase Hosting rewrites `/api/**` to it and forwards the original path, so the routes are the same `/api/...` paths. Env comes from `process.env` (`UPSTREAM_USER_AGENT`, `ALLOW_FIXTURES`).
- **At deploy (Cloudflare, fallback):** wrangler bundles `worker/index.ts` on its own, separate from the Vite client build.
- In every case the client never imports `worker/`, and `worker/` imports only pure modules from `src/lib/`. `worker/` must stay runnable on both Workers and Node: no unguarded `caches`, `ExecutionContext`, `executionCtx` or `waitUntil`.

## Routes

| Route | Source | Server TTL | Notes |
|---|---|---|---|
| `GET /api/season` | ESPN scoreboard `leagues[0].calendar`, `season`, `week` | 1 h | `currentType` is one of pre/reg/post/off. |
| `GET /api/schedule?season=YYYY` | ESPN team schedule for seasontype 1, 2 and 3, merged and sorted. `record` combines the schedule's `recordSummary`/`standingSummary` with the team endpoint's record items. | 15 min | Falls back to nflverse `games.csv` if ESPN fails (`source: 'nflverse'`). |
| `GET /api/standings` | ESPN `standings?group=8` (AFC) and `standings?group=7` (NFC; `group=9` is the whole league with conference children, not divisions), fetched with `Promise.allSettled`; ESPN FPI from core `seasons/{season}/powerindex?limit=50` (`&page=2` if `pageCount` > 1) | 10 min (2 min when NFC or FPI is missing); FPI has its own `fpi:<season>` entry, 6 h | `division` is the AFC North in ESPN order. `conference` is all 16 AFC teams by seed, then win %. `nfc` is the 16 NFC teams the same way (`[]` if the NFC call failed; the AFC still answers). `league` is AFC then NFC (32 rows, each with `conference` and `division`). Each row has `clincher` (ESPN `clincher` stat: code `z`/`y`/`x`/`e`/`*` plus description), `playoffSeed` (`playoffSeed`, else `playoffSeat`) and `eliminatedDate` (YYYY-MM-DD or null). `fpi` is `Record<espnTeamId, TeamFpi>` or null if FPI failed: `fpi`, `fpiRank`, `projectedWins/Losses`, and 0-100 percentages `playoffPct` (`probmakeplayoffs`), `divisionPct` (`probwindiv`), `confChampPct` (`probmakeconfchamp`, reach the conference title game), `titlePct` (`probwintitle`), `byePct` (always null: ESPN has no bye field), `lastUpdated`. `x-data-source` is `espn`, `espn+fpi` or `espn(no nfc)…`. |
| `GET /api/league-games?season=YYYY` | nflverse `games.csv` (whole league). Season defaults to `/api/season`'s year. | 1 h | `{ season, games: LeagueGame[], fetchedAt, source: 'nflverse' }`. Only lines starting `<season>_` are parsed. `seasonType` `pre`/`regular`/`post` (WC/DIV/CON/SB = post weeks 1-4), `kickoff` from `gameday` + `gametime` as Eastern (null without a date), `final` when both scores are present. Team abbreviations are ESPN's (`LA`→`LAR`, `WAS`→`WSH`; `JAX` and `LV` are already the same; historical `OAK`/`SD`/`STL` are left as-is). `id` is the ESPN event id when listed, else the nflverse `game_id`. |
| `GET /api/odds-history` | nflverse `games.csv`, Bengals rows only (lines whose `game_id` names CIN are parsed, once per cache fill) | nflverse rows 12 h (`TTL.oddsHistory`), merged view 15 min (`TTL.oddsHistoryMerged`); HTTP `public, max-age=900` | `OddsHistory { team: 'CIN', seasons: {from, to}, games: OddsHistoryGame[], fetchedAt, source: 'nflverse' }`, information only. Regular season and playoffs since 1999 (preseason skipped; WC/DIV/CON/SB = post weeks 1-4), chronological; finals plus the latest season's unplayed games (scores, result, ATS, O/U null). `spread` is the Bengals' closing spread, negative when favored: nflverse `spread_line` is the home team's expected margin (positive = home favored), so home games use `-spread_line`, away games `+spread_line` (neutral sites follow nflverse's listed home team). Verified against ESPN DraftKings closes (KC @ CIN 2026 wk14: nflverse CIN +2.5, ESPN +1.5; CIN @ MIA wk5: -7 vs -7.5; CIN @ CAR wk15: -3.5 vs -3.5) and the moneylines. `ats` from margin + spread (> 0 cover, 0 push), `ou` from combined score vs `total_line`, `favorite` from the spread sign. `moneyline` is the Bengals' side. `kickoff` null without a game time. `opponentAbbr` is ESPN's (`LA`→`LAR`, `WAS`→`WSH`; `OAK`/`SD`/`STL` kept); `opponentName` is the current franchise nickname from `src/lib/teams.ts`. `roof`, `surface` (lowercase), `tempF`, `windMph` (empty for domes), `stadium`/`stadiumId`, both QBs and head coaches, referee, `divisionGame`, `overtime` as nflverse lists them. ~470 games, ~270 KB compact JSON. **Current-season gap fill** (`worker/adapters/odds-history-overlay.ts`): for the current season only, null fields are filled from data the app already has: final scores from the ESPN schedule, closing spread/total/moneyline from ESPN DraftKings odds, roof from the curated stadium table, and kickoff temperature and wind from the Open-Meteo archive for outdoor finals (cached 30 days per game, weather-only, no predictor call). Values nflverse already compiled are never overwritten; ATS/O-U/favorite are recomputed. `filled: {season, scores, lines, weather}` counts the games touched (absent when nothing was filled). Any overlay failure serves the nflverse rows as they are. |
| `GET /api/live/:eventId` | ESPN `summary?event=`. Also core `/competitions/{id}/situation`, but only when the game is live and the summary has no situation. | 15 s live, 60 s pre, 1 h post | Drives are most recent first, and so are the plays inside each drive. `situation` is null unless `state === 'in'`. |
| `GET /api/live/:eventId?replayStart=<ms>&replaySpeed=<s>` (or `?replayAt=<n>`) | The same cached summary as `/api/live/:eventId` (cache and circuit breaker included), replayed. | no-store | REPLAY of a **finished** game (409 otherwise). See "Replay" below. Headers `x-data-source: espn+replay`, `x-replay: REPLAY`. |
| `GET /api/news` | Bengals.com RSS plus ESPN `news?team=4&limit=20` | 15 min | Deduped by URL, newest first, at most 30. Headline, link and summary only; no images. |
| `GET /api/odds?season=YYYY` | ESPN core `events/{id}/competitions/{id}/odds`, one call per regular-season and playoff game of the season's schedule (via the schedule service), at most 4 in flight. Season defaults to `/api/season`'s year. | 15 min (5 min while a game is in progress or when some games failed); per game 7 days final, 5 min in progress, 15 min upcoming (1 day for a final with no line) | Information only. Adapter `worker/adapters/odds.ts`: first provider by priority (DraftKings), open/close/current from the per-team `pointSpread` and the item `total`; `close` exists only after kickoff. Results are settled server-side against the schedule's final score using the closing line (current if no close); ATS and over/under records count regular season and playoffs, pushes separate. A per-game 404 means "no line"; per-game failures drop that game; if every game fails the stale copy is served. Sportsbook `links` are never passed through. |
| `GET /api/pregame/:eventId` | The game from the schedule service (current season, then the previous one; 404 if not a Bengals game). Venue from the curated table `worker/data/stadiums.ts` (32 home stadiums by ESPN home abbreviation; neutral sites matched by ESPN venue name against a small international table, else null). Weather from Open-Meteo for the UTC hour containing kickoff: forecast API (`api.open-meteo.com/v1/forecast`, `timezone=UTC`, one UTC day) for upcoming and in-progress games, archive API (`archive-api.open-meteo.com/v1/archive`) for finals with a forecast-API fallback while the archive lags. ESPN core `events/{id}/competitions/{id}/predictor` (`homeTeam`/`awayTeam.statistics[]` `gameProjection`, `matchupQuality`). | Final 7 days (1 day while the archive has not caught up); upcoming within 48 h or in progress 30 min; further out 3 h; 5 min when weather or the predictor failed | Adapter `worker/adapters/pregame.ts`. `weather` is null (with `weatherNote`) for domes ("Indoors at X"; SoFi counts as a dome), kickoffs more than 15 days out ("Forecast opens about two weeks before kickoff"), TBD kickoffs ("Kickoff time not set yet", `kickoff` null), unknown neutral venues ("Weather unavailable for this venue") and Open-Meteo failures ("Weather unavailable"). Retractable roofs are fetched with "Roof may be closed at X: showing outdoor conditions". `precipPct` is forecast-only. `predictor` is the ESPN FPI pre-game number (ESPN keeps it after the game; it is still the pre-game projection), 0-100 to 1 decimal, null on 404 or missing. Weather/predictor failures never fail the route. `x-data-source` is `open-meteo+espn`, `espn`, `open-meteo` or `none`. |
| `GET /api/injuries` | ESPN `injuries?team=4` | 1 h | Status and body part only. RotoWire comments are dropped, and so are "Active" (returned) entries. |
| `GET /api/health` | — | no-store | Version, cache stats, circuit-breaker state, fixture names. |

Successful responses carry these headers:
- `Cache-Control: public, max-age=<ttl>`
- `x-data-source` (`espn`, `nflverse`, `bengals.com+espn` or `fixture:<name>`)
- `x-fetched-at`

### Failure handling
- **Upstream errors:** an upstream non-OK response, a timeout or a contract failure returns `502 { error, status }`.
- **Stale copies:** if a cached copy younger than 6 h exists, it is served instead with `x-stale: 1` and `max-age=30`.
- **Fetch rules** (`worker/upstream/http.ts`):
  - Fixed User-Agent (`env.UPSTREAM_USER_AGENT`), `Accept` and `Accept-Encoding: gzip` only. Any other header can trigger ESPN's 403 on preflight.
  - 10 s timeout.
  - Up to 2 retries with exponential backoff on 429/5xx.
  - Per-host circuit breaker: after 3 consecutive 403s, that host is not called for 15 min.
  - Before a 403 counts toward the breaker, the same path is tried once on `site.web.api.espn.com` (ESPN's edge was seen blocking a burst on `site.api.espn.com` on 2026-12-19 while the sibling host kept answering). Core-API and non-ESPN hosts have no fallback.
  - `/api/odds` fans out to at most 2 upstream calls at a time (was 4) to stay under that burst limit.
- **Cache** (`worker/cache.ts`): isolate-memory map with expiry, coalescing of concurrent identical requests, and stale fallback. It is also mirrored to `caches.default` when running on Workers. On Cloud Functions the map lives per function instance (up to 2 instances, 80 concurrent requests each) and is lost on a cold start; the Firebase Hosting CDN sits in front instead (see HTTP caching below).
- **HTTP caching** (`ok()` in `worker/index.ts`): successful responses carry `Cache-Control: public, max-age=<route TTL>` (stale fallbacks `max-age=30`), so browsers and the Firebase Hosting CDN can reuse them. An in-progress game (`/api/live/:id` with `state: "in"`) gets `public, max-age=0, s-maxage=10`: browsers always revalidate, the CDN serves one copy for at most 10 s. Replay, `?sim=` fixtures, `/api/health` and errors are `no-store`.

## Schedule fallback (nflverse)
`worker/adapters/nflverse.ts` parses `games.csv` and keeps that season's CIN rows. It maps `game_type` REG/WC/DIV/CON/SB to reg/post (post weeks 1–4).

`gameday` and `gametime` are Eastern wall-clock times. They are converted to UTC by `src/lib/eastern.ts`, which needs no tzdata:
- EDT from the second Sunday of March at 02:00.
- EST from the first Sunday of November at 02:00.

What the fallback cannot provide:
- No TV data, so `broadcasts` is `[]`.
- No preseason rows.
- No standings fields in `record`.

The Week 18 placeholder kickoff counts as `timeValid: false` while the game is more than 6 days away. The bye week is the missing regular-season week.

## Fixtures and `?sim=`
Any route accepts `?sim=<name>`, **but only when fixtures are allowed**: the request host is `localhost`, `127.0.0.1`, `[::1]` or `*.local`, or the env var `ALLOW_FIXTURES` is exactly `"true"` (Worker var, or Cloud Function env such as `functions/.env`). Otherwise the Worker answers `404 { error: "fixtures disabled" }`. `ALLOW_FIXTURES` is deliberately **not** set in `wrangler.jsonc`; a preview deployment may set it (for example `wrangler deploy --var ALLOW_FIXTURES:true` on a preview environment). The dev middleware in `vite.config.ts` always passes `ALLOW_FIXTURES: "true"`.

In the UI, fixture mode shows a persistent "TEST DATA: fixture <name>. Not real game data." banner and a "Test data" chip in the live scoreboard, and fixture-mode queries are never persisted to the IndexedDB cache.

When allowed, the Worker returns `fixtures/<name>/<route>.json` instead of calling upstream:
- Headers: `x-data-source: fixture:<name>`, `x-fixture: TEST FIXTURE`, `x-fixture-now`, and `no-store`.
- An unknown fixture returns 404 with the list of valid names.
- `/api/league-games`: every fixture has one (real nflverse 2026 rows, written once and shared in `fixtures/index.ts`; `offseason-march` serves 2025). `standings.json` carries the real Dec 19, 2026 AFC and NFC captures and the Dec 18 FPI run.
- `/api/odds-history`: every fixture serves one shared file (`regular-week/odds-history.json`), real nflverse Bengals rows trimmed to 2019-2026 (`docs/research/samples/nflverse-games-CIN-2019-2026.csv`).
- `/api/pregame/:id`: `regular-week` and `gameday-pregame` have a `pregame.json` for CIN @ CAR (real Charlotte forecast capture, real predictor); the three KC @ CIN game-day fixtures have one for KC @ CIN (real archive hour, no predictor). Any other event id, or a fixture without one, answers an empty PregameInfo with `weatherNote: "No test data for this game"`.
- `/api/odds`: `regular-week` and `gameday-pregame` have an `odds.json` built from the two real odds captures; any other fixture answers with an empty season (`games: []`), not 404.
- Every ISO timestamp is shifted by whole days so the fixture's anchor day becomes today's Eastern date. `x-fixture-now` is the shifted moment the fixture represents. Add `&simShift=0` to get the fixture exactly as recorded.

The fixtures are **TEST DATA ONLY**. `node scripts/make-fixtures.mjs` regenerates them by running the Worker's own adapters over the real captures in `docs/research/samples/`, and validates them against the schemas. It also writes `fixtures/index.ts`, which the Worker imports.

| Name | What it is |
|---|---|
| `regular-week` | Tue of Week 15, real data (9-4, next CIN @ CAR). |
| `gameday-pregame` | CIN @ CAR day, 10 AM ET, real pregame summary. |
| `gameday-live-q2-redzone` | Real KC @ CIN plays cut at Q2 10:56: CIN ball, 1st & Goal at KC 1, 3-3, 3 timeouts each. Status and situation are simulated. The box score and leaders are full-game totals. |
| `gameday-live-halftime` | The same game at halftime (KC 6, CIN 13), using the real first-half plays. |
| `gameday-final-ot` | The real KC @ CIN final relabelled "Final/OT" to exercise the overtime UI. |
| `postponed` | CIN @ CAR marked Postponed on its scheduled day. |
| `offseason-march` | Mar 15, 2026, with the real 2025 regular season (all final) and `currentType: 'off'`. |
| `tbd-kickoff` | CIN @ CAR with `timeValid: false` and a midnight-ET placeholder date. |

**In the app:** Settings > "Test data & replay" lists the fixtures (name and `meta.json` description) with an Open button (`/?sim=<name>`, full page load) and "Exit test data". The list is shown only when `location.hostname` passes the same local-host rule as the Worker.

## Replay (real finished games, time-shifted)
`worker/replay.ts`. Lets the owner watch the live tracker work end to end outside game day, with real data.

- **Request:** `/api/live/:id?replayStart=<ms epoch>&replaySpeed=<s per play>` gives play index `n = clamp(floor((now - replayStart) / replaySpeed), 0, total)`. `replayAt=<n>` sets the index explicitly (used while paused and by tests). Speed is clamped to 0.5-600 s, default 5.
- **Source:** `getLive()` (cached service path, so the breaker and TTLs apply). A game that is not `post` returns `409 replay needs a finished game`.
- **Ordering:** drives and plays are reversed out of the domain's most-recent-first order into one chronological list. If that list is not ordered by period then game clock, it is stably re-sorted.
- **Game at play n:** `state: 'in'` (`halftime` after "End of Half", `end_period` after "End Period"), period/clock and score from the last shown play, drives cut to the shown plays (a partly shown drive has no result and reads "k plays"; the latest is `current`), scoring plays filtered by shown play id, linescores rebuilt from per-play score changes, `winProbabilityHome: null`, `statusDetail` like "2nd 7:41 · REPLAY". Team stats, player stats and leaders stay the final totals. At `n = total` the real final is returned (`state: 'post'`) with `replay` set.
- **Situation before the next snap:** 1) the shown play's real ESPN `end` state, exposed as optional `Play.endDown/endDistance/endYardsToEndzone/endPossessionTeamId` (down must be 1-4); 2) else the next play's start `downDistanceText` ("1st & 10 at KC 16", "1st & Goal at KC 1", "at 50") plus its `teamId`: own-side yard line Y gives yardsToEndzone 100 - Y, the opponent's side gives Y; 3) else possession only (a kickoff is next). `yardLine` follows the home-goal-line convention, `isRedZone` is yardsToEndzone <= 20, timeouts are null.
- **`replay` field:** `{ index, total, speed, paused }` on `LiveGame` (optional in types and schema). Its presence is what labels the data as a replay.
- **Client:** URL params `replay=<gameId>&replayStart=<ms>&replaySpeed=<s>` (`replayAt=<n>` instead of `replayStart` while paused), parsed in `src/lib/replay.ts`, retained across navigation like `sim` (`src/router.tsx`), and read with `useReplay()`. They are appended to `/api/live/<gameId>` only for the replayed game and are part of that game's live query key; live queries are never persisted, and keys tagged `replay:` are excluded explicitly too. `useDashboard` follows the replayed game (it must be in the current season's schedule) and resolves to Game Day (live, then postgame at the end) regardless of the date. Polling is one request per replayed play, `max(2 s, replaySpeed)`, while `in`; none while paused or ended. The banner (`ReplayBanner.tsx`) shows "REPLAY: <away> @ <home>, <date> · play n of total · s/play" with Pause/Resume, Slower/Faster (the current index is kept by recomputing `replayStart`) and Exit replay (strips the params). Start one from Settings > "Test data & replay".

## Client fetch layer (`src/lib/api.ts`)
- Every request has a 10 s timeout combined with TanStack's cancellation signal. A timeout throws `ApiRequestError("timeout", status 0)`, so retries and the next poll still run.
- Every response is validated with the same schemas (`src/lib/schemas.ts`, written with `zod/mini` to keep the client cost to about 7 KB gz). A shape mismatch throws `ApiRequestError("bad response shape")`, so the query goes to its error state and keeps the last good data.
- Live polling (`useLiveFor`): Reduced data mode doubles every interval. After a 429 from `/api/live`, polling pauses for 60 s and the banner reads "Rate limited — retrying in 60 s".
- `api.pregame(eventId)` / `usePregame(eventId)` (key `['pregame', eventId, sim]`, staleTime 15 min, disabled until an event id is known).
- `api.oddsHistory()` / `useOddsHistory(enabled = true)` (key `['odds-history', sim]`, staleTime 30 min; not gated on "Show betting lines", the page decides).
- `api.leagueGames(season)` / `useLeagueGames(season)` (`src/hooks/queries.ts`, key `['league-games', season, sim]`, staleTime 30 min, disabled until a season is known).
- The service worker uses NetworkFirst (4 s timeout) for `/api/schedule`, `/api/standings` and `/api/season`, StaleWhileRevalidate for `/api/news` and `/api/injuries` (`/api/odds` has no service-worker rule; it relies on the persisted query cache), and NetworkFirst (8 s) for `/api/live`. Only latin and latin-ext font subsets are precached.

## Client-side engines (pure, in `src/lib/`)
- **`season.ts`:**
  - `resolveDashboardMode()` returns regular, gameday (pregame/live/postgame) or offseason, plus `playoffPending`.
  - Also `nextGame`, `lastCompletedGame`, `isKickoffTBD` and `flexLabel` (`'Time TBD'` / `'Flex window'`).
  - `liveIntervalMs`: 20 s, 15 s in the red zone, 60 s at halftime/end of period/delay, otherwise `false`.
  - Games with TBD kickoffs are dated by their Eastern calendar day.
  - `followGame()` picks the game the live tracker follows. A last-known live state of `in` keeps a game followed past local midnight. A game the schedule still lists as not final, with kickoff in the last 6 h, is also followed. On game day the schedule refetches every 5 min.
- **`watch.ts` and `markets.ts`:** the where-to-watch rules. A ZIP or location (approximate) market counts as out of market when it has no affiliates, is not a home or footprint market, and is more than about 250 miles from Cincinnati (`isOutsideFootprint`). The static tables live in `src/data/*.json` and are tagged with season 2026.

## Unverified
- Live-only ESPN fields were never observed during research, because no game was live: `header.competitions[0].situation`, `drives.current`, and `status.period`/`displayClock` on the summary header. They are read defensively, and missing fields become `null`.
- The `yardLine` convention (0–100 from the home goal line) was verified on plays, but not on the core situation resource while a game was live.
- Verify all of this on the next live game.
