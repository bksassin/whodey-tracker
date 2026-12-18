# Data layer

The Worker (`worker/index.ts`, Hono) is the only thing that talks to upstream sources. It maps everything into the domain types in `src/lib/types.ts`, validates them with the zod schemas in `src/lib/schemas.ts`, and serves them under `/api/*`. The UI never sees an ESPN, nflverse or RSS field name.

- **In dev:** `npm run dev`. The `devApi()` plugin in `vite.config.ts` loads `worker/index.ts` through Vite's SSR loader and answers `/api/*` in-process. Wrangler is not needed.
- **At deploy:** wrangler bundles `worker/index.ts` on its own, separate from the Vite client build. The client never imports `worker/`, and the Worker imports only pure modules from `src/lib/`.

## Routes

| Route | Source | Server TTL | Notes |
|---|---|---|---|
| `GET /api/season` | ESPN scoreboard `leagues[0].calendar`, `season`, `week` | 1 h | `currentType` is one of pre/reg/post/off. |
| `GET /api/schedule?season=YYYY` | ESPN team schedule for seasontype 1, 2 and 3, merged and sorted. `record` combines the schedule's `recordSummary`/`standingSummary` with the team endpoint's record items. | 15 min | Falls back to nflverse `games.csv` if ESPN fails (`source: 'nflverse'`). |
| `GET /api/standings` | ESPN `standings?group=8` | 10 min | `division` is the AFC North in ESPN order. `conference` is all 16 AFC teams by seed, then win %. |
| `GET /api/live/:eventId` | ESPN `summary?event=`. Also core `/competitions/{id}/situation`, but only when the game is live and the summary has no situation. | 15 s live, 60 s pre, 1 h post | Drives are most recent first, and so are the plays inside each drive. `situation` is null unless `state === 'in'`. |
| `GET /api/news` | Bengals.com RSS plus ESPN `news?team=4&limit=20` | 15 min | Deduped by URL, newest first, at most 30. Headline, link and summary only; no images. |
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
- **Cache** (`worker/cache.ts`): isolate-memory map with expiry, coalescing of concurrent identical requests, and stale fallback. It is also mirrored to `caches.default` when running on Workers.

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
Any route accepts `?sim=<name>`, **but only when fixtures are allowed**: the request host is `localhost`, `127.0.0.1`, `[::1]` or `*.local`, or the Worker env var `ALLOW_FIXTURES` is exactly `"true"`. Otherwise the Worker answers `404 { error: "fixtures disabled" }`. `ALLOW_FIXTURES` is deliberately **not** set in `wrangler.jsonc`; a preview deployment may set it (for example `wrangler deploy --var ALLOW_FIXTURES:true` on a preview environment). The dev middleware in `vite.config.ts` always passes `ALLOW_FIXTURES: "true"`.

In the UI, fixture mode shows a persistent "TEST DATA: fixture <name>. Not real game data." banner and a "Test data" chip in the live scoreboard, and fixture-mode queries are never persisted to the IndexedDB cache.

When allowed, the Worker returns `fixtures/<name>/<route>.json` instead of calling upstream:
- Headers: `x-data-source: fixture:<name>`, `x-fixture: TEST FIXTURE`, `x-fixture-now`, and `no-store`.
- An unknown fixture returns 404 with the list of valid names.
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

## Client fetch layer (`src/lib/api.ts`)
- Every request has a 10 s timeout combined with TanStack's cancellation signal. A timeout throws `ApiRequestError("timeout", status 0)`, so retries and the next poll still run.
- Every response is validated with the same schemas (`src/lib/schemas.ts`, written with `zod/mini` to keep the client cost to about 7 KB gz). A shape mismatch throws `ApiRequestError("bad response shape")`, so the query goes to its error state and keeps the last good data.
- Live polling (`useLiveFor`): Reduced data mode doubles every interval. After a 429 from `/api/live`, polling pauses for 60 s and the banner reads "Rate limited — retrying in 60 s".
- The service worker uses NetworkFirst (4 s timeout) for `/api/schedule`, `/api/standings` and `/api/season`, StaleWhileRevalidate for `/api/news` and `/api/injuries`, and NetworkFirst (8 s) for `/api/live`. Only latin and latin-ext font subsets are precached.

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
