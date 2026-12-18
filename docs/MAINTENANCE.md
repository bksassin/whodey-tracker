# Maintenance

The app runs itself during a season: schedule, scores, standings, news and injuries come from live sources. What needs a person is the hand-curated data in `src/data/`, the test fixtures, and reacting if ESPN changes its responses.

## Calendar

| When | Task | Files |
| --- | --- | --- |
| **May** (NFL schedule release, usually mid-May) | Check the new season loads: open `/schedule?season=<new year>` in dev and on the live site. Check every TV network string in the new schedule maps to a key in `streaming.json` (aliases). Mark the schedule release as announced in `key-dates.json`. Note any new streaming deals for the August refresh. | `src/data/streaming.json`, `src/data/key-dates.json` |
| **August** (before preseason) | Full refresh for the new season. See the checklist below. | `src/data/*.json`, `src/lib/watch.ts`, `fixtures/` |
| **Weekly, in season** | Nothing manual. Optionally glance at `/api/health` on Monday (circuit breakers closed, error count low). Weekly regional coverage overrides are not built yet. | none |
| **As the NFL announces dates** | Set `announced: true` and the dates on the matching row; add rows for the next league year. Bump `asOf`. | `src/data/key-dates.json` |
| **After the first live game of each season** | Confirm the live screens look right. If anything is blank, see "ESPN shape drift". | none |
| **After any ESPN shape drift** | See below. | `worker/adapters/espn.ts`, `src/lib/schemas.ts` |

## August checklist (new season)

1. **Streaming map** (`src/data/streaming.json`): update `season`, the per-network `streaming` lists, `inMarketExtras`, `outOfMarket`, `homeMarketOta` and the preseason network stations. Sources: the broadcast research doc's method (`docs/research/broadcast-and-local-markets.md` section 1) and the networks' own announcements.
2. **Season literal in code:** `src/lib/watch.ts` declares `tableSeason: 2026` as a type and a value. Change both to the new season, or the card's "Streaming table: <season> season" note will be wrong.
3. **Affiliates** (`src/data/affiliates.json`): re-check every station in the 8 footprint markets against FCC LMS data and Wikipedia; keep `verify: true` on subchannel and low-power rows; update `season` and `source`. Affiliation switches happen most often around January 1 and in the summer.
4. **Radio** (`src/data/radio.json`): confirm the flagship stations and streaming rules on bengals.com/audio.
5. **Home markets** (`src/data/home-markets.json`): normally unchanged (Cincinnati, Dayton, Lexington). Change only with a published source.
6. **Key dates** (`src/data/key-dates.json`): add the new league year's dates (preseason, roster cutdown, trade deadline, playoffs, draft) as they are announced; never copy last year's dates as guesses.
7. **Fixtures:** capture fresh samples into `docs/research/samples/` (see "Capturing samples"), update the file names in `scripts/make-fixtures.mjs` if they changed, then run:

   ```sh
   node scripts/make-fixtures.mjs
   npm test
   npm run check
   ```

   The script runs the Worker's real adapters over the samples and validates every fixture against the zod schemas. It fails if a sample no longer fits.
8. Bump the `version` in `package.json` and `VERSION` in `worker/index.ts` if you want `/api/health` to show the release.
9. Deploy and run the checks in [DEPLOYMENT.md](DEPLOYMENT.md#verify-after-deploying).

## ESPN shape drift

**How it shows up.** Every Worker response is validated against `src/lib/schemas.ts`. When ESPN changes a field the adapters depend on, validation fails and the Worker:

- logs `[contract] <route> failed validation` with the zod error,
- serves the last good cached copy for up to 6 hours (`x-stale: 1`), then
- returns `502 { "error": "<route>: upstream shape changed" }`.

Users see saved data with a banner, not wrong numbers. For the schedule, the nflverse fallback takes over automatically. Missing optional live fields (situation, current drive) do not fail validation; they just show as blank.

**Where to look.**

- Cloudflare dashboard → Workers & Pages → whodey-tracker → **Logs** (observability is enabled), or `npx wrangler tail` (Node 22.19+). Search for `[contract]`, `[schedule] ESPN failed`, `[live] core situation failed`.
- `/api/health`: `cache.errors`, `cache.stale` and `breakers` (an open breaker means ESPN is answering 403, which is a block, not a shape change).
- Response headers on any `/api/*` call: `x-stale`, `x-data-source`.

**How to fix.**

1. Capture the current response for the failing route into `docs/research/samples/` (see below).
2. Run the adapters against it. The quickest way is the adapter tests, which read the samples directly:

   ```sh
   npx vitest run worker/adapters
   ```

   Point the relevant test at the new sample file, or add a case.
3. Fix the mapping in `worker/adapters/espn.ts` (and `worker/upstream/espn.ts` if the URL changed). Change `src/lib/schemas.ts` only if the domain model itself needs to change.
4. Regenerate fixtures (`node scripts/make-fixtures.mjs`), run `npm test` and `npm run check`, deploy.

In development you can hit the real ESPN through the dev server (`npm run dev`, then `curl http://localhost:5173/api/schedule`); `[contract]` errors print in the terminal.

## Capturing samples

Use a plain User-Agent without a URL in it (ESPN blocks some UAs) and no custom headers:

```sh
UA="Mozilla/5.0 (compatible; WhoDeyTracker/0.1)"
curl -s -A "$UA" "https://site.api.espn.com/apis/site/v2/sports/football/nfl/teams/cin/schedule?season=2027&seasontype=2" -o docs/research/samples/espn-schedule-2027-reg.json
curl -s -A "$UA" "https://site.api.espn.com/apis/site/v2/sports/football/nfl/summary?event=<eventId>" -o docs/research/samples/espn-summary-<eventId>.json
```

The full list of endpoints is in [DATA-SOURCES.md](DATA-SOURCES.md). During a live Bengals game, capture `summary?event=<id>` and the core `situation` resource a few times (start, red zone, halftime, final); these are the shapes that have never been recorded live.

## If ESPN blocks the Worker

Signs: `breakers` in `/api/health` shows `open: true` for `site.api.espn.com`, and logs show `upstream 403`. The breaker retries every 15 minutes on its own. Do not rotate or disguise the User-Agent to get around a block; that would cross from gray area into circumvention (report section 5.1). The app keeps working on cached data and the nflverse schedule. Options are in `docs/research/live-pbp-providers.md` (paid providers need the owner's approval).

## Dependencies

- Run `npm outdated` before each season. Update in a branch, then `npm test`, `npm run check`, `npm run build`, and a manual pass with the `?sim=` fixtures.
- Keep the Node version used for deploys at or above wrangler's `engines` requirement (22.19 for wrangler 4.176).
