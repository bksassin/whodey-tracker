# Known limitations

Status as of 2026-12-18 (MVP, version 0.1.0).

## Live data

- **Live ESPN shapes are not verified yet.** No Bengals game was in progress during research or development. These fields were never observed live and are read defensively (missing values become blank, not errors): `header.competitions[0].situation` and `drives.current` on the summary, and `status.period` / `displayClock` on the summary header. The `yardLine` convention was checked on plays but not on the live core `situation` resource. **The first real test is CIN at CAR, Sunday 2026-12-20, 1:00 PM ET.** Until then, the live screens have only been exercised with `?sim=` fixtures.
- **ESPN is unofficial.** The endpoints are undocumented and not licensed (see [DATA-SOURCES.md](DATA-SOURCES.md)). They can change shape or block the Worker without notice. Shape changes fail validation and the app falls back to cached data; a block opens the circuit breaker for 15 minutes at a time.
- **Scores lag the broadcast** by 30 seconds or more (ESPN's own delay plus 15 s server cache plus 15–20 s polling). The TV is the source of truth.
- **Inactives** are not shown. The injury list is ESPN's injury status and body part only.
- **Polling pauses in the background.** A hidden tab or a locked phone stops polling; data refreshes when the app is visible again.

## Where to watch

The Where to Watch card uses five classes:

| Class | Meaning |
| --- | --- |
| National | The game is on a national network (NBC, ABC/ESPN, NFL Network, Prime Video, Netflix, Peacock) or it is a playoff game. Available everywhere. |
| Confirmed local | A regional CBS or FOX game and your market is a Bengals home market (Cincinnati, Dayton, Lexington). Home markets must carry the game. Also the preseason network stations. |
| Regional — not confirmed | A regional CBS or FOX game in any other footprint market (Columbus, Louisville, Charleston-Huntington, Indianapolis, Lima), or when your market was only approximated from a ZIP or location. CBS and FOX decide station-by-station each week (usually midweek); that decision is only published in copyrighted maps and a token-gated NFL.com tool, so the app names your likely station and links to the official lookup and the 506sports map. It never guesses that the game is on. |
| Likely out of market | A regional game and you **picked** a market outside the footprint. The card leads with NFL Sunday Ticket and radio streaming. |
| Unknown | No market set, network not announced yet, or a network name the app does not recognise. Links to the official listing. |

Limits behind this:

- **No exact Nielsen market mapping.** Nielsen market boundaries are proprietary. A ZIP or device location is mapped to the **nearest market city** in `src/data/markets.json` (56 markets), and the result is marked approximate. Users near a market edge should choose their market from the list in Settings. ZIP and location results are always "approximate"; only a market picked from the list counts as certain.
- **Only 8 footprint markets have station data:** Cincinnati, Dayton, Columbus, Lexington, Louisville, Charleston-Huntington, Indianapolis, Lima. The other 48 markets exist only for the nearest-market fallback and have no station names.
- Some stations are flagged "verify" (subchannels, low-power or disputed rows, the FOX subchannels in Dayton (22.2), Columbus (6.3) and Charleston-Huntington (8.2), and the Lima rows). The card says to confirm locally.
- **The streaming map is for the 2026 season** (`src/data/streaming.json`). Network-to-service deals change; it must be refreshed every year.
- **No weekly coverage overrides.** A maintainer cannot yet mark "this week Louisville CBS carries the Bengals".
- No international viewing information.

## Schedule and dates

- **Key dates are curated** (`src/data/key-dates.json`, as of 2026-12-18). Unannounced dates show "Not announced" and are never inferred from earlier years. They must be updated by hand.
- **Flex scheduling.** Kickoff times can move. Downloaded .ics files do not update; the Schedule page says to re-download.
- **nflverse fallback schedule** has no TV networks and no preseason games, and its kickoff for TBD games is a placeholder.
- Games with an unconfirmed kickoff are dated by their Eastern calendar day and the countdown is hidden.

## Not built yet

- **Push notifications** and game reminders.
- **Calendar subscription (webcal).** Only one-off .ics downloads.
- **Game-day weather.** Open-Meteo is listed in the app's data-source credits but is not called anywhere.
- **Player profiles, roster, depth chart, draft picks, transactions, historical matchups, playoff scenarios.**
- **"Reduced data mode"** in Settings is saved but not used by the polling code yet; turning it on currently has no effect.
- **No in-app install button or iOS install instructions.**

## PWA and browser limits

- **iOS:** there is no install prompt. Users must use Share → Add to Home Screen. Web Push (when added) will only work for installed apps on iOS 16.4+. Background refresh does not exist on iOS; data refreshes when the app is opened.
- **iOS storage eviction:** in a Safari tab (not installed), WebKit can delete the app's saved data after 7 days of Safari use without visiting the site. The app rebuilds from the network. Installed apps are not affected.
- Settings and cached data are per browser and per device. There is no sync, by design (no accounts).

## Hosting and tooling

- **Workers free tier ceiling:** 100,000 `/api/*` requests per day. That is roughly 150 people following a full game live in one day. Beyond that, `/api/*` returns 429 until the next UTC day and the app runs on saved data. There is no automatic switch to direct ESPN polling, and no client-side circuit breaker for 429s.
- **Per-instance caching on `workers.dev`:** the shared edge cache mirror only works on a custom domain, so each Worker instance fetches upstream on its own. Upstream call volume is still bounded by the TTLs, but is higher than one call per TTL globally.
- **wrangler needs Node 22.19 or newer.** The repo is developed on Node 22.11, which is fine for dev, build and tests but not for `wrangler deploy` or `wrangler dev`. Deploy via Cloudflare Workers Builds, or upgrade Node. See [DEPLOYMENT.md](DEPLOYMENT.md).
- `wrangler.jsonc` does not set `assets.directory` yet; it must be `"./dist"` before the first deploy.
- `package.json` has a Windows-only package (`@rolldown/binding-win32-x64-msvc`) in `dependencies`, which is expected to break `npm ci` on Linux build machines until it is moved to `optionalDependencies` or removed.
- `npm run preview` serves the built client without `/api/*`.
- `npm run snapshot` points to a script that does not exist.
- No end-to-end browser tests (Playwright) or automated accessibility checks yet; only unit tests.

## Test fixtures

`?sim=` fixtures are **test data**. They are built from real captured responses, but the live, halftime, overtime, postponed and TBD states are simulated by editing those captures, and dates are shifted to "today". The live fixtures' box score and leaders are full-game totals even when the clock says 2nd quarter. Fixtures work on the deployed site too; they are labelled and kept in a separate client cache.
