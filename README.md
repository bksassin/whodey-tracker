# First Down

An independent, unofficial, free fan companion for following any NFL team (branch `multi-team`; the Bengals edition, Who Dey Tracker, is on `main`): schedule, live game tracker, standings and where to watch.

- **Unofficial.** Not affiliated with, endorsed by or sponsored by the NFL or any team.
- **Free.** No ads, no betting links or betting calls to action, no paid features. Point spreads and totals are shown for information only (via ESPN, DraftKings lines), and Settings > "Show betting lines" hides them everywhere. `src/ads` is a dormant ad slot scaffold that defaults to a static house "Sponsor slot" card; no ad network script is loaded and no ads are served.
- **No accounts.** Settings and cached data live only in your browser (localStorage and IndexedDB). There is no user database.
- **Installable.** It is a Progressive Web App (PWA): add it to your home screen and the last-loaded schedule opens offline.

## Screenshots

_Placeholder. Add phone and desktop screenshots of Home (regular season, game day, offseason), Game Center, Schedule, Standings and Settings here before publishing._

## Features

| Area | What it does |
| --- | --- |
| Home dashboard | Switches itself between Regular Season, Game Day (pre-game, live, post-game) and Offseason modes based on the schedule and live game status. |
| Schedule | Current and two previous seasons; preseason, regular season and postseason; bye row; status chips (final, live, TBD time, postponed, canceled); add one game or the whole season to your calendar (.ics download). |
| Game Center and game pages | Score, clock, possession, down and distance, an original field graphic, timeouts, last play, scoring plays, drives and plays, line score, leaders, team and player stats, win probability (while live), and a "last updated" freshness indicator. |
| Kickoff conditions | Weather at kickoff for outdoor stadiums (Open-Meteo forecast up to about two weeks out, measured conditions for finals), the venue's roof and surface, and the ESPN FPI pre-game win chance, on game pages and the Home game-day hero. |
| Standings | AFC North, AFC, NFC (by seed or by division) and all-league views with ESPN FPI playoff odds, AFC and NFC playoff picture, and a Bengals "Road to the playoffs" card: magic numbers, this week's clinch scenarios and who to root for. |
| Where to watch | National network, your local station for your TV market, streaming options and radio, with honest labels: National, Confirmed local, Regional (not confirmed), Likely out of market. |
| Betting lines (information only) | Spread and total for upcoming games (current and opening line), the closing ("kickoff") line for past games with whether the Bengals covered and whether the total went over or under, and the season's ATS and over/under record. Via ESPN (DraftKings). No sportsbook links. Can be turned off in Settings. |
| Odds history | Bengals closing lines since 1999 (nflverse, CC-BY 4.0): ATS, over/under and favorite/underdog records for this season, the last five seasons, the Taylor era, all time or playoffs only; splits by home/away, spread size, opponent, stadium, roof, surface, weather, day and time, quarterback, coach and more; and a game log. Information only. |
| News and injuries | Headlines from Bengals.com RSS and ESPN (headline, source, time and link only). Injury report status on game week. |
| Offseason | Last season's results, next-season countdown or "not announced", and a key-dates timeline. |
| Settings | ZIP code or device location to pick your TV market (or choose from a list), time zone, optional Eastern time alongside, show or hide betting lines, clear all saved data. |

See [docs/FEATURES.md](docs/FEATURES.md) for the full checklist, including what is partial or deferred. What to do next, in order, is in [docs/ROADMAP.md](docs/ROADMAP.md).

## Quick start

Requirements: Node.js 22 (the repo is developed on 22.11) and npm. Windows, macOS and Linux all work for development.

```sh
npm install
npm run dev
```

Open http://localhost:5173.

`npm run dev` runs Vite and also answers `/api/*` in the same process: the `devApi()` plugin in `vite.config.ts` loads `worker/index.ts` (the real API code) through Vite. You do not need wrangler, Firebase or any account to develop. To try the production layout locally (Hosting + Cloud Function), run `npm run emulate` and open http://localhost:5000.

### Test fixtures (`?sim=`)

Add `?sim=<name>` to any page URL to load labelled **test data** instead of live data. This is how you see game-day and offseason states when no game is on. The parameter is kept while you navigate. In development builds, the More page has a list of these links.

| Fixture | State it shows |
| --- | --- |
| `regular-week` | Midweek during the regular season |
| `gameday-pregame` | Game day, morning before kickoff |
| `gameday-live-q2-redzone` | Live, 2nd quarter, Bengals 1st and goal |
| `gameday-live-halftime` | Live, halftime |
| `gameday-final-ot` | Final in overtime |
| `postponed` | Game postponed on its scheduled day |
| `offseason-march` | March, after the season |
| `tbd-kickoff` | Upcoming game with an unconfirmed kickoff time |

Example: http://localhost:5173/?sim=gameday-live-q2-redzone

Fixture dates are shifted so the fixture's day is always "today". Add `&simShift=0` to see the dates as recorded. Fixtures are generated from real captured responses; see [fixtures/README.md](fixtures/README.md) and [docs/DATA-LAYER.md](docs/DATA-LAYER.md).

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Vite dev server on port 5173 with the API served in-process. |
| `npm run build` | Production build of the client into `dist/` (includes the service worker and manifest). |
| `npm run preview` | Serves `dist/` locally. The `/api/*` routes are **not** available here (the dev API plugin only runs under `npm run dev`). |
| `npm run check` | TypeScript type check (`tsc --noEmit`). |
| `npm test` | Unit tests once (Vitest). |
| `npm run test:watch` | Unit tests in watch mode. |
| `npm run build:functions` | Bundles the Firebase Cloud Function (`functions/src/index.ts` plus `worker/`) into `functions/lib/index.js` with `vite.functions.config.ts`. |
| `npm run check:functions` | Type check of the Cloud Function entry (`functions/tsconfig.json`). Needs `npm run functions:install` once. |
| `npm run functions:install` | Installs the Cloud Function runtime dependencies in `functions/`. |
| `npm run emulate` | Builds everything and starts the Firebase Hosting + Functions emulators (http://localhost:5000). No Java or Firebase login needed. |
| `npm run deploy:firebase` | Builds everything and runs `firebase deploy --only hosting,functions` (current deploy target). Needs `firebase login`. See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). |
| `npm run deploy` | `vite build && wrangler deploy` (Cloudflare fallback). Needs Node 22.19 or newer and a Cloudflare login. |
| `npm run snapshot` | Points to `scripts/snapshot.mjs`, which does not exist. This was part of an earlier plan and is not used. |
| `node scripts/make-fixtures.mjs` | Regenerates `fixtures/` from the captured samples in `docs/research/samples/`. |

## Project structure

This is a single npm package (no workspaces).

```
whodey-tracker/
├─ src/                  React app (client)
│  ├─ routes/            Pages: Home, Schedule, GameCenter, Game, Standings, More, Settings, NotFound
│  ├─ components/        home, live, schedule, standings, watch, settings, layout, ui
│  ├─ hooks/             TanStack Query hooks, dashboard state, live polling
│  ├─ lib/               Pure logic shared with the Worker: types, zod schemas, season phase,
│  │                     where-to-watch rules, time zones, .ics, ZIP lookup
│  ├─ data/              Hand-curated JSON tables (markets, affiliates, streaming, radio, key dates)
│  └─ store/             Zustand settings store (persisted to localStorage)
├─ worker/               The API (Hono): /api/* routes. Runs as a Cloudflare Worker or a Firebase Cloud Function
│  ├─ upstream/          Fetch clients (ESPN, nflverse, Bengals.com RSS) with retry and circuit breaker
│  ├─ adapters/          Map upstream shapes to the app's domain types
│  ├─ services.ts        Route data producers: fetch, adapt, validate, cache
│  ├─ cache.ts           In-memory cache with stale fallback
│  └─ fixtures.ts        ?sim= support
├─ functions/            Firebase Cloud Function wrapper (src/index.ts imports worker/; lib/ is build output)
├─ fixtures/             TEST DATA served only for ?sim=<name>
├─ scripts/              make-fixtures.mjs
├─ public/icons/         Original app icons (no team marks)
├─ docs/                 Research report, data layer, deployment, data sources, limitations, maintenance
├─ vite.config.ts        Vite, PWA (Workbox) config, dev API plugin
├─ vite.functions.config.ts  Vite SSR build of the Cloud Function
├─ firebase.json         Firebase Hosting (dist/, /api/** rewrite, cache headers) and Functions config
├─ .firebaserc           Firebase project id
└─ wrangler.jsonc        Cloudflare Worker config (fallback deploy target)
```

## Architecture

```
                 Browser (React PWA)
                 ┌────────────────────────────────────────────┐
                 │ TanStack Query  ── persisted to IndexedDB   │
                 │ Service worker (Workbox)                    │
                 │   app shell: precached                      │
                 │   /api/* (slow data): stale-while-revalidate│
                 │   /api/live/*: network-first, 8 s timeout   │
                 └───────────────┬───────────────────┬────────┘
                                 │ same origin       │ ZIP only (Settings)
                                 ▼                   ▼
        ┌── Firebase Hosting + Cloud Function ─┐   api.zippopotam.us
        │ Static assets (dist/) ── Hosting CDN │
        │   (no function call)                 │
        │ /api/** rewrite ── Hono on Node 22   │
        │   in-memory cache, TTL per route,    │
        │   request coalescing, stale fallback │
        │   zod validation of every response   │
        └───────┬──────────────┬───────────┬───┘
                ▼              ▼           ▼
          ESPN (site and   nflverse     Bengals.com
          core APIs,       games.csv    RSS (news)
          unofficial)      (schedule
                           fallback)
```

The UI never sees an upstream field name. The Worker maps everything to the types in `src/lib/types.ts` and validates them with `src/lib/schemas.ts`. Details: [docs/DATA-LAYER.md](docs/DATA-LAYER.md) and [docs/DATA-SOURCES.md](docs/DATA-SOURCES.md).

## Testing

```sh
npm test        # Vitest unit tests: season phase, where-to-watch, markets, ZIP parsing, .ics, ESPN/nflverse/RSS adapters
npm run check   # TypeScript
```

For UI states that cannot be produced live, use the `?sim=` fixtures above. There are no browser (Playwright) tests yet.

## Deployment

Current target: **Firebase Hosting + one Cloud Function (2nd gen)**. Hosting serves `dist/`; `/api/**` is rewritten to the `api` function, which runs the same Hono code as `worker/`. After `firebase login`, `npm run deploy:firebase` builds and deploys both. It needs the Blaze plan, but one person's use stays inside the free tier (expect $0; set a $1 budget alert).

Fallback: the same app still deploys to **Cloudflare Workers** for free (`npm run deploy`, Node 22.19+). Both paths are in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Data sources, attribution and legal posture

Live scores, schedules, standings, news headlines and injury status come from ESPN's public but undocumented JSON endpoints, fetched by the Worker and cached so ESPN sees one well-behaved client rather than every user. If ESPN's schedule fails, the Worker falls back to the nflverse schedule (CC BY 4.0). Team news headlines come from the Bengals.com RSS feed. ZIP codes are looked up with Zippopotam.us (data from GeoNames, CC BY 4.0; API under ODbL). Local TV stations, streaming services, radio and key dates are hand-curated tables in `src/data/`, built from FCC and public sources. Full details: [docs/DATA-SOURCES.md](docs/DATA-SOURCES.md).

ESPN has never authorised third-party use of these endpoints, and its terms of use restrict automated access. The app's position is that raw game facts are not copyrightable, and it limits itself accordingly: it shows facts only (scores, times, play descriptions, standings), never ESPN or team logos, article text or injury commentary (news thumbnails are the feeds' own images, hotlinked from the publisher and never stored or proxied, with a setting to turn them off); betting lines (spread, total, moneyline from ESPN's DraftKings feed) are shown as plain numbers for information only, with no sportsbook links; it caches server-side and polls on a game-aware schedule; it identifies itself with an honest User-Agent; and it is free and ad-free. News is shown as headline, link and the feed thumbnail. No team or league logos or artwork are used; all graphics are original. This is a risk the owner accepted for a non-commercial fan app, not a licence. See section 5.1 of [docs/PHASE1-RESEARCH-REPORT.md](docs/PHASE1-RESEARCH-REPORT.md).

## Contributing

- Run `npm test` and `npm run check` before sending changes.
- Keep upstream field names inside `worker/adapters/`. The UI should only use domain types.
- If you change an adapter or schema, regenerate fixtures with `node scripts/make-fixtures.mjs` and make sure they still validate.
- Do not add team or league logos or article bodies. News thumbnails are hotlinked feed images only: never download, proxy, crop or reuse them elsewhere in the app. Betting lines stay information only: no sportsbook links, promotions or betting calls to action, and they must respect the "Show betting lines" setting.
- Curated tables in `src/data/` carry a `season` or `asOf` field. Update it when you update the data. See [docs/MAINTENANCE.md](docs/MAINTENANCE.md).

## License

_To be decided by the owner._ MIT is suggested for the code. Whatever is chosen, the licence covers this project's code only; it does not grant any rights to third-party data or to team and league marks.

## Disclaimer

First Down is an independent fan project. It is not affiliated with, endorsed by or sponsored by the National Football League, any of its teams, ESPN or any broadcaster. Team names are used only to identify teams. Scores can lag the broadcast; the broadcast is the source of truth. Broadcast and streaming information is a best-effort guide; check the official listing before relying on it.
