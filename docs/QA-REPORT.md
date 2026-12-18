# Who Dey Tracker: Independent QA Report

- **Date:** Fri 2026-12-18, 01:00 to 01:45 ET. The real data state was: Bengals 9-4, next game CIN @ CAR on Sun Dec 20 at 1:00 PM ET (ESPN 401873129), last game KC @ CIN final 30-20 (401873119).
- **Environment:** Windows 11, Node 22.11.0, the Vite dev server on :5173 (already running, HMR on), and the built-in browser pane (Chromium). I measured at 375x812 (mobile preset), 1440x900 (custom) and 320x700.
- **Scope:** I only reported. No application source was changed. The only files added are this report and `src/lib/__qa__/*.test.ts`.
- **Caveat:** Another agent was editing the code while QA ran. `Logo.tsx`, `AppShell.tsx`, `app.css` and `config.ts` hot-reloaded, and `dist/` was rebuilt at 01:36. Findings describe the code as observed between 01:00 and 01:40 ET. Re-check the items marked (*) against the current code.

## Fix pass (2026-12-18)

A development pass after QA. All BUG tests in `src/lib/__qa__/` were flipped to plain `it` and now assert the correct behaviour.

**Verification:**
- `tsc --noEmit` is clean.
- `vitest run`: 14 files, 130 tests, all passing, 0 expected-fail.
- `vite build`: main chunk 119.55 → 127.89 KB gz (+8.3 KB). About 7 KB of that is `zod/mini` validation. The initial Home load is now about 148 KB gz, under the 200 KB budget. The precache dropped from 47 entries / 931 KiB to 39 entries / 863 KiB.
- Browser checks were run on :5173, listed per item below.

| Issue | Status | What changed / how verified |
|---|---|---|
| M1 hung request | **Fixed** | `api.ts`: 10 s timeout combined with the caller's signal (`AbortSignal.any`, with a manual fallback). A timeout throws `ApiRequestError('timeout', 0)`. **Browser:** fetch was patched to hang once on `/api/live` (q2 fixture). The request hung at t=16 s, timed out, was retried at t=27 s, and the next poll ran at t=42 s. Polling continued. Unit test in `src/lib/api.test.ts`. |
| M2 error boundary / validation | **Fixed** | The root route has an `errorComponent` (`ErrorCard` inside `AppShell`: Reload, Try again, Go home, plus the unofficial notice). Route content is wrapped in `RouteErrorBoundary`, keyed by path. `getJson` `safeParse`s every response and throws "bad response shape" on a mismatch. `schemas.ts` now uses `zod/mini`: same schemas, the type checks still hold, and the cost is about 7 KB gz instead of 25 KB with classic zod. `Scoreboard` and `LiveHero` fill in missing team refs (`withTeams`). **Browser:** `/api/live` returning `{"foo":1}` showed "Update failed. Showing the last good data." with the scoreboard kept. An uncached game showed "Couldn't load game details". No white screen. Not done: the crash card itself was not rendered in the browser (validation now stops this trigger). It is covered by type checks only. |
| M3 midnight drop-out | **Fixed** | Added `followGame()` in `season.ts`. A last-known live state of `in` keeps the game followed whatever the date. As a fallback, a not-final game with kickoff in the last 6 h is followed. `useDashboard` uses it and refetches the schedule every 5 min while in Game Day mode (it already refetched on final). New tests: OT at 00:45 ET, a delayed game 4 h later, and next morning → null. |
| M4 ZIP out-of-market | **Fixed** | Added `isOutsideFootprint()`: not a home market, no affiliates, not footprint, and more than ~250 mi (402 km) from Cincinnati. Approximate markets that pass it become `out_of_market`, with the note "Based on the nearest market to your ZIP." Approximate markets within 250 mi (Cleveland, Detroit, Nashville, Knoxville) stay regional_unconfirmed. **Browser:** ZIP 98101 → "LIKELY OUT OF MARKET", Sunday Ticket, ZIP note. |
| M5 fixtures | **Fixed** | `AppShell` shows the banner "TEST DATA: fixture <name>. Not real game data." (`StatusBanner` info, `role=status`). The live scoreboard shows a "Test data" chip. The Worker serves `?sim=` only for localhost, 127.0.0.1, [::1] and *.local, or when `ALLOW_FIXTURES === 'true'`. Otherwise it returns `404 {error:'fixtures disabled'}`; tested in `worker/fixtures-gate.test.ts`. The dev middleware passes `ALLOW_FIXTURES: 'true'`. Nothing is set in `wrangler.jsonc`. The persister skips any query whose key ends in a non-empty sim name. **Browser:** the banner and chip show with `?sim=` and are absent without it. |
| M6 focus ring | **Fixed** | A 2 px solid `#FB4F14` outline with 2 px offset, plus a 4 px glow. Contrast: 5.8:1 on bg-0, 5.5:1 on bg-1 and 4.9:1 on bg-2. The mobile tab links no longer use `outline-none`. **Browser:** Tab through the header (wordmark, location pill) shows a clear orange ring. |
| M7 Node version | **Skipped** | Needs a toolchain upgrade on the machine (Node ≥ 22.19); not a code change. |
| m1 "Other market" | **Fixed** | Kind `unknown` with "Your market isn't in our list yet." and the official lookup links. The badge reads "Check official listing" and the link reads "Change TV market". **Browser** verified. |
| m2 header at 320 px | **Already fixed** by the AppShell rework. At 320x700, `scrollWidth` is 320 and the header is 320. |
| m3 `ink-2` contrast | **Fixed** | `#6F6F76` → `#8A8A93`: 5.75:1 on bg-0, 5.38:1 on bg-1, 4.86:1 on bg-2. |
| m4 tap targets | **Fixed** | Footer links and news links are now at least 44 px. Measured at 320 px: all footer links 44 px, news links 44–58 px. |
| m5 SW stale data | **Fixed** | schedule, standings and season use NetworkFirst with a 4 s timeout (cache `api-core`). news and injuries stay StaleWhileRevalidate. live is unchanged. |
| m6 object scores | **Fixed** | The live adapter uses `score()`, which accepts a string or `{value, displayValue}`. The QA test was flipped. |
| m13 font precache | **Fixed** | `globIgnores` excludes the cyrillic, greek and vietnamese woff2 files. Only latin and latin-ext are precached (4 files). |
| reducedData setting | **Fixed** | `pollIntervalFor` doubles the interval. The staleness threshold scales with it. The Settings help text explains this. Unit tests added. |
| unused `useLiveGame` | **Removed** from `src/hooks/queries.ts`. |
| 429 circuit breaker | **Fixed** | After a 429 on live, polling and focus refetch pause for 60 s. Home, Game Center and Game show the stale banner "Rate limited — retrying in 60 s". Unit-tested; not exercised in the browser. |
| m7, m8, m9, m10, m11, m12, m14, m15, m16, m18, m19, c1–c9 | **Skipped** | Not in this pass's scope, or they need a product or design decision. |
| Odds (post-QA) | **Added by owner decision** | After QA, on 2026-12-18, the owner reversed "no odds": betting lines are shown for information only (`/api/odds`, Settings > "Show betting lines"). Test 13's "No odds or betting content" result predates this change. |
| m17 | **Fixed** | The "B" placeholder is gone: the brand is now the stacked "WHO DEY / TRACKER" wordmark, and the app icon is a plain orange band on a dark tile (no letters, stripes or team marks). |


## 1. Summary

| # | Test | Result | Notes |
|---|------|--------|-------|
| 1 | Layout at 375 / 1440 px, tap targets, contrast, focus, headings, landmarks, `aria-current` | **FAIL** (minor + 1 major) | No overflow at 375 or 1440 on any of the 8 pages. The header overflows at 320 px. The focus ring contrast is about 1.3:1. Footer and news links are under 44 px. Some headings skip a level. |
| 2 | Completed and upcoming games: Worker vs ESPN cross-check | **PASS** | All 13 results, the bye in Week 6, Week 18 TBD and the next game (Sun 12/20 1:00 PM, FOX) match ESPN. Two small ESPN discrepancies are listed (m19). |
| 3 | Simulated live states (8 fixtures) and the no-leak check | **PASS with issues** | Modes, LIVE pill, ball position (KC 1), timeouts, scoring order, drives and box-score tabs are correct. A fresh load after a sim visit shows real data. Fixture mode has no on-screen label and the Worker serves `?sim=` in production (M5). `&simShift=0` is ignored by the UI (c1). |
| 4 | Bad or missing API responses | **FAIL** | 502 and malformed JSON are handled well: error banner, Retry, last good data kept. A hung request stalls live polling forever (M1). A 200 response with an unexpected shape crashes the whole app (M2). The Worker returns JSON errors with no stack traces, but a bad event id gives 502 and upstream host names can leak (m10). |
| 5 | Time zones | **PASS** | 10:00 AM PST and 6:00 PM GMT (1:00 PM EST) are shown correctly. Game Day boundaries follow the selected zone (vitest). The brief's premise about 01:15Z was wrong (see §4). |
| 6 | Local broadcast availability | **FAIL** | 45202 and 40502 show "Confirmed local" with station and channel. 43215 shows "Regional, not confirmed" with the verify note. **98101 is not shown as out-of-market** (M4). **"Other" still says "Pick your TV market"** (m1). National (Prime Video) and the streaming lists are correct. External links use `noopener noreferrer`. |
| 7 | Missing broadcast info | **PASS** | Week 18 shows "Network not announced yet" on the game page and in the WatchCard. "Unavailable" never appears. |
| 8 | Mode transitions (vitest) | **PASS** for the pure function, **FAIL** for the hook | Every step from 09:00 pregame to 00:01 regular passes. In `useDashboard`, the first resolve pass loses Game Day after local midnight while a game is still in progress (M3). |
| 9 | Offline / service worker | **NOT TESTABLE** (partly) | The built-in browser refused to register the SW ("unknown error fetching script"). `vite preview` does not serve `/api`. `wrangler dev` needs Node 22.19 or later (M7). The offline banner works. SW config was reviewed instead (m5, m13). |
| 10 | Polling and rate limits | **PASS** | Red zone polled at 0, 15, 30, 45 and 60 s. Halftime polled at 0 and 60 s. Background polling is off. Pregame polling starts 30 min before kickoff. The Worker made 1 upstream call for 10 concurrent misses. |
| 11 | Accessibility | **FAIL** (partial) | axe-core is not installed, so I used a manual checklist. Dialog, Esc, focus return, labels, reduced motion, field and team aria-labels and the live score region are all good. Focus ring contrast (M6) and `ink-2` text contrast (m3) fail. |
| 12 | Performance | **PASS** | Initial JS is about 140 KB gz (budget 200 KB). No render loops. Minor re-render waste (m18) and font over-precache (m13). |
| 13 | Content and legal | **PASS** with one note | No ESPN or team images or headshots. The "Unofficial" notice is on every page. Attribution is on /more. No odds or betting content. "Cincy" does not appear anywhere. The placeholder logo is a block "B" in orange (m17). |
| 14 | Code spot-checks | see §3 | Issues found in season (via the hook), cache, ESPN adapter and watch. `eastern.ts` DST math is correct. |

**Bug counts:** blocker 0, **major 7**, **minor 19**, **cosmetic 9**.

## 2. Ranked bug list

### Major

**M1. A hung `/api/live` request freezes the live tracker indefinitely.**
- **Where:** `src/lib/api.ts:16-17` has no timeout or abort. TanStack interval refetches and focus refetches reuse an in-flight request instead of replacing it (`src/hooks/useLiveFor.ts`).
- **Steps to reproduce:**
  1. Open `/game-center?sim=gameday-live-q2-redzone`.
  2. In the console, patch `window.fetch` so `/api/live` returns a promise that never resolves.
  3. Wait.
- **Expected:** a new request every 15 s, or at least a timeout followed by a retry.
- **Actual:** only **1 request in 107 s**. "Updated" turns amber after 90 s, but the page never recovers until the user presses Retry or reloads.
- **Why it matters:** a single stuck request on stadium or mobile networks ends live tracking for the user.
- **Fix:** add an `AbortSignal.timeout(~10 s)` alongside the query signal in `getJson`.
- **Screenshot:** the scoreboard shows Q2 10:56 with the LIVE pill, and "Updated 2m ago" in amber.

**M2. There is no app-level error boundary, and the client never validates API responses.**
- **Where:** `src/router.tsx:68-72` (root route has no `errorComponent`). The zod schemas in `src/lib/schemas.ts` are used only by the Worker. The crash site is `src/components/live/Scoreboard.tsx` (`team.abbr`).
- **Steps to reproduce:** on the q2 fixture, make `/api/live` return `200 {"gameId":"401873119","state":"in","status":"in_progress"}`.
- **Actual:** the whole page, navigation included, is replaced by TanStack's default "Something went wrong! Cannot read properties of undefined (reading 'abbr')". The console shows "The following error wasn't caught by any route! … consider setting an 'errorComponent' in your RootRoute".
- **Likely triggers in practice:** version skew between a cached client and a new Worker, or a proxy or captive portal returning JSON.
- **Fix:** add a root `errorComponent` that keeps the shell, and `safeParse` responses in `getJson` (treat a parse failure like a 502).

**M3. Game Day can drop out at local midnight while the game is still being played.**
- **Where:** `src/hooks/useDashboard.ts:66-70`. The first pass resolves the mode *without* live data to decide which game to follow. The schedule query has no `refetchInterval`, so during a game its copy can still say `state: 'pre'`. After local midnight the game is no longer "today", so pass 1 returns `regular`. That sets `follow = null`, live polling stops, and the hero leaves Game Day.
- **Side effect:** rule 2b in `season.ts` ("ended after midnight") can never fire from the hook.
- **Real exposure:** Week 17 vs BAL is **Thu Dec 31 at 8:15 PM ET**. If it goes to overtime past midnight, Eastern viewers lose the tracker on New Year's.
- **Test:** vitest `transitions.test.ts` → "BUG: pass-1 (schedule only, still "pre") at 00:30 ET keeps following the game" (`it.fails`).
- **Fix:** in pass 1, treat a game as followable if its kickoff was within about the last 6 h. Or keep following the cached live game while its last known state is `in`.

**M4. Users who set their market by ZIP never get out-of-market guidance.**
- **Where:** `src/components/settings/useMarketActions.ts:12,16` always stores `marketConfidence: 'approximate'`. `src/lib/watch.ts` (out-of-market branch) only returns `out_of_market` for `'exact' | 'user'`.
- **Steps to reproduce:** /settings → ZIP **98101** → Home.
- **Actual:** "REGIONAL — NOT CONFIRMED · Your market is approximate". There is no Sunday Ticket or out-of-market radio advice, even though the ZIP is 0 km from Seattle.
- **Expected:** "Likely out of market" with the official links.
- **Test:** vitest `watch.qa.test.ts` "BUG: Seattle via ZIP …".
- **Fix:** upgrade to `exact` when the ZIP centroid is close to a non-footprint market and far from every footprint market. Or treat a ZIP lookup as `user`.

**M5. Fixture (`?sim=`) data is never labelled in the UI, and the production Worker serves it.**
- **Where:** `worker/index.ts:45-58` has no environment gate. No `TEST FIXTURE` or "Simulated" text renders anywhere in the app. `retainSearchParams(['sim'])` keeps it across in-app navigation.
- **Steps to reproduce:** open `/?sim=gameday-live-q2-redzone`.
- **Actual:** the page shows a convincing **LIVE** KC 3, CIN 3 game dated today with nothing marking it as test data.
- **Why it matters:** a shared or deep link would mislead fans.
- **Fix:** show a persistent "TEST DATA: <fixture>" banner whenever `simFixture()` is set. Disable `sim` in the production Worker unless an env var is set.

**M6. The keyboard focus indicator is nearly invisible.**
- **Where:** `src/app.css:74-78`. The outline is `rgba(251,79,20,0.25)`, which composites to about #471C0E on #0B0B0C, giving **~1.3:1** contrast. WCAG 1.4.11 needs 3:1. The 1 px orange `box-shadow` is overridden on any element that uses Tailwind `ring`/`shadow` utilities. Measured on the active "Home" rail link, the box-shadow was `rgb(42,42,47) 0 0 0 1px`.
- **Steps to reproduce:** Tab through the desktop rail.
- **Fix:** use a solid `--color-stripe` outline, 2 px with offset 2 (contrast 5.6:1).

**M7. The local toolchain cannot deploy.**
- `npx wrangler dev` fails with "Wrangler requires at least Node.js v22.19.0. You are using v22.11.0".
- Vite also warns that it needs 22.12 or later.
- `npm run deploy` (`vite build && wrangler deploy`) will therefore fail on this machine.
- **Fix:** upgrade Node to 22.19 or later (or 24 LTS) and add `"engines"` to `package.json`.

### Minor

| ID | Issue | Where | Steps to reproduce / evidence |
|----|-------|-------|-------------------------------|
| m1 | After choosing **"Not listed / other market"**, the WatchCard still says "SET YOUR MARKET" and "Pick your TV market to see your local station", with a "Set your TV market" link. | `src/lib/watch.ts:207` (`if (!marketId)` ignores `marketConfidence: 'user'`) | Settings → Choose a market → Not listed → Home. vitest "BUG: Other market…". |
| m2 | (*) At a 320 px viewport the header min-content is 359 px (Wordmark + "Unofficial" chip + location pill), which causes horizontal scroll (WCAG 1.4.10). | `src/components/layout/AppShell.tsx` (`Wordmark`, `MarketPill`) | `resize_window` 320x700 → `scrollWidth` 359. Also seen at the pane's native 330 px width. |
| m3 | `ink-2` (#6F6F76) text is **3.8:1** on bg-0 and about 3.6:1 on bg-1. It fails AA for small text and is used 91 times (timestamps, "Updated X ago", footer, "or" divider). | `src/app.css:19` | Use about #8A8A92 (4.6:1 or better). |
| m4 | Tap targets under 44 px: footer data links are 20 px tall, "About" is 34x15, "Sources & licenses" is 107x15, and news links are 39 px tall. | `UnofficialFooter.tsx`, `NewsList.tsx` | Measured with `getBoundingClientRect` on every page. |
| m5 | The SW serves `/api/*` (except live) **StaleWhileRevalidate**. A refetch triggered after a final (`useDashboard` invalidates schedule and standings) receives the *previous* cached response, so the record and standings lag by one more fetch cycle. The SW cache also duplicates the IndexedDB query cache. | `vite.config.ts:77-82` | Code review (SW could not run in the pane). Use NetworkFirst with a short timeout, or rely on the persisted query cache only. |
| m6 | The live adapter reads scores with `num()`. If ESPN sends `{value, displayValue}` (as the schedule does), the score silently becomes **0**. | `worker/adapters/espn.ts:483-484` (use the existing `score()` helper) | vitest "BUG: object scores…". |
| m7 | If `status.period` is missing and there are no linescores, the period becomes 0 and the clock shows "Q0". | `worker/adapters/espn.ts:449` | vitest documents the current behaviour. |
| m8 | Error text is misleading. A server 502 says "Check your connection". When offline with no cache, the banner says "Showing the last saved data" next to "Couldn't load the season". | `src/components/schedule/QueryStatus.tsx:26`, `src/routes/Home.tsx:71`, `src/components/layout/OfflineBanner.tsx:26` | Patch fetch to return 502, or go offline on the preview server. |
| m9 | Switching season while a fetch hangs shows "Refreshing… showing the schedule saved earlier." under a "2025 SEASON" header, but only a skeleton renders. `keepPreviousData` would show 2026 rows under a 2025 header. | `src/hooks/queries.ts` (`useSchedule` `placeholderData`), Schedule route | Patch fetch to hang → click 2025. |
| m10 | Worker errors: an unknown event id `000000` returns **502** `{"error":"upstream 404"}` instead of 404. Upstream error messages are passed through verbatim, e.g. `circuit open for site.api.espn.com`, which leaks the upstream host. No stack traces were seen. | `worker/index.ts:26-29`, `worker/upstream/http.ts` | `curl -i /api/live/000000`. Other cases are fine: `season=1999` and `abc` return 400 JSON, `sim=nope` returns 404 JSON with the fixture list, `/api/nope` returns 404 JSON. |
| m11 | The client route accepts seasons 1990-2100 but the Worker rejects anything below 2000, so `/schedule?season=1995` shows an error banner. | `src/router.tsx` (`scheduleRoute.validateSearch`) vs `worker/index.ts` (`/api/schedule`) | Align the ranges, or limit the picker to the seasons offered (2024-2026). |
| m12 | The game-day weather line (MVP §13 item 11) is not implemented, yet Open-Meteo is credited in the footer attribution. | `src/lib/config.ts` (`DATA_ATTRIBUTION`) | Grep finds no weather code. |
| m13 | All 10 font subsets are precached (Inter: latin, latin-ext, cyrillic, cyrillic-ext, greek, greek-ext, vietnamese; Big Shoulders: latin, latin-ext, vietnamese). That is about 293 KB of the 931 KB precache. | `src/main.tsx` imports the full `@fontsource-variable/*` packages | Import the `latin` (and maybe `latin-ext`) subset CSS only. |
| m14 | The `/game/:id` live header shows no timeout pips. Game Center's Scoreboard does. | `src/routes/Game.tsx` header | Open `/game/401873119?sim=gameday-live-q2-redzone`: no `[aria-label*=timeout]` elements. |
| m15 | Heading order: `/schedule` and `/game/:id` jump from H1 to H3. The onboarding sheet's H2 precedes the page H1 in the DOM. | Schedule list and table, `Game.tsx`, `OnboardingPrompt` | Measured with the audit script. |
| m16 | `aria-current`: on `/settings` and `/game/:id` no primary tab is current. On `/more`, three links are `aria-current="page"` at once. The logo link is also `aria-current` on Home. | `AppShell.tsx` (TanStack `Link` default active matching) | Audit script. |
| m17 | Legal risk: the placeholder logo is an orange band behind a cream block "B", which is close to the Bengals' "B" mark. Get a legal or design review before launch. | `src/components/ui/Logo.tsx:9-24` (marked "TEMPORARY PLACEHOLDER") | — |
| m18 | Re-render waste: `useLiveFor` calls `useNow(5_000)`, which re-renders the whole Home or Game Center tree every 5 s (Game Center runs two `useLiveFor` instances). Each `FreshnessIndicator` and `Countdown` ticks every second. `FullGame` and its tables are not memoised. | `src/hooks/useLiveFor.ts:83` | Move the ticking clock into `FreshnessIndicator` only, and `memo` `FullGame` sections. |
| m19 | Data discrepancies vs ESPN's public schedule page: | — | Display-level discrepancies only. |
| | • Week 16 @ IND: the API says **NFL Net**, ESPN's page shows no TV. | | |
| | • Preseason week numbers are 2, 3, 4 in the API vs 1, 2, 3 on ESPN. | | |
| | • Houston's venue shows as "Reliant Stadium" (it is NRG Stadium). | | |

### Cosmetic

- **c1.** `&simShift=0` only works on the raw API. `withSim()` does not forward it, so `/?sim=gameday-pregame&simShift=0` still shows "Fri, Dec 18". See `src/lib/api.ts:27`.
- **c2.** In London with Eastern on, Week 17 reads "Fri, Jan 1 · 1:15 AM GMT (8:15 PM ET)". The ET day (Thu) is not stated. Home says "EST" while the schedule says "ET".
- **c3.** On Home at 375 px the venue is truncated to "Bank of America Stadium, Charl…".
- **c4.** The pregame Game Center hero contains a "Game Center" link to itself.
- **c5.** Scoring plays are listed oldest first, while drives and plays are newest first.
- **c6.** The field graphic is small at 375 px (about 310x93 px), and a ball at the 1 sits on top of the end-zone lettering.
- **c7.** Fixture artefacts:
  - The live fixture is returned for any game id, so the postponed and offseason fixtures show the KC or CAR box under "Last game · Week 14/18".
  - The postponed fixture's box shows season stats as "Top performers".
  - KC's record shows the Bengals' 9-4.
- **c8.** Market list button names run together, e.g. "Charleston-Huntington, WVBENGALS AREA".
- **c9.** The stale comment in `src/routes/More.tsx` ("query caches are not keyed by fixture") is wrong: the keys include `sim`.

## 3. Detailed results per test

### 1. Responsive layout and accessibility

I ran an audit script on all 8 routes (`/`, `/schedule`, `/game-center`, `/game/401873119`, `/standings`, `/settings`, `/more`, a 404 page) at 375 and 1440 px.

- `scrollWidth ≤ innerWidth` everywhere. The only overflowing elements are the player-stats category tabs, which scroll inside an `overflow:auto` container. That is fine.
- Landmarks on every page: `header`, `nav[Primary]`, `main`, `footer`, plus `aside[Sidebar]` on desktop.
- There is exactly one H1 per page.
- `aria-current="page"` is set on the active tab for Home, Schedule, Game, Standings and More.
- **Orange text** is used only for the wordmark, eyebrows, links, countdown units, the record numeral and "Next up" or "Bengals area" labels (11 px). Contrast is 5.6:1, which passes AA. It is never used for body paragraphs, which matches the design doc.
- The onboarding sheet is a native modal `<dialog>` with `aria-labelledby`. Esc closes it, sets `onboardingDone`, and moves focus to `#main`.
- Focus is visible, but its contrast is too low (M6).

### 2. Schedule cross-check

- **Worker** (`/api/schedule?season=2026`):
  - 20 games (3 preseason + 17 regular season), bye in Week 6, record 9-4, seed 4.
  - Week 18 has `timeValid: false` with a 05:00Z placeholder and `broadcasts: []`.
- **UI:**
  - Finished rows show "W/L Won/Lost score" (Week 8 shows "43-36 OT").
  - Upcoming rows show the date and time in the device zone with network chips.
  - The bye row reads "No game in Week 6".
  - Week 18 shows "Sun, Jan 10 · Time TBD".
  - The Madrid game (Week 9) shows "vs Atlanta Falcons · Santiago Bernabéu", which matches ESPN's "vs ATL *".
- **ESPN public page:**
  - Wk 1 W 33-27, Wk 3 L 30-27, Wk 14 W 30-20 match, as do all the other results.
  - The next game, Sun 12/20 1:00 PM on Fox, matches.
  - Discrepancies are listed in m19.

### 3. Fixtures

| Fixture | Home | Game Center | Field / situation |
|---|---|---|---|
| regular-week | Regular season, next game @CAR with countdown | — | — |
| gameday-pregame | "Bengals game today", pregame hero | "Live tracking starts at kickoff" banner | — |
| gameday-live-q2-redzone | LIVE, Q2 10:56, RED ZONE, "1ST & GOAL, Ball on KC 1, CIN ball" | Same, plus line score, scoring plays (Q1 CIN FG 0–3, then KC FG 3–3), win probability 40/60, drives (current first; plays newest first), 10 player-stats tabs | `aria-label` "Ball on KC 1, CIN driving toward the KC end zone, in the red zone". The ball is drawn 1 yard from the left (KC) end zone. Timeouts 3/3. |
| gameday-live-halftime | LIVE, HALFTIME, 6–13 | 5 scoring plays | "Ball position not available" (correctly cleared) |
| gameday-final-ot | "finished today", FINAL/OT, W | FINAL | No field shown |
| postponed | "Week 15 at Carolina Panthers is postponed…", next game IND, not Game Day | See c7 | — |
| offseason-march | OFFSEASON, 2025: 6-11, key-dates timeline | See c7 | — |
| tbd-kickoff | "TIME TBD · Kickoff time not announced yet. The countdown starts once it is set." | — | — |

- LIVE appears only for `state: 'in'`. It is shown at halftime, which is allowed because the state is still `in`.
- "Updated X ago" is present on every live view.
- **No-leak check:**
  1. Load `/schedule?sim=gameday-live-q2-redzone`.
  2. Click Home in the nav. The URL keeps `?sim` by design and shows the fixture.
  3. Load `/` fresh. The **real** next game (CAR, Sun Dec 20, 1:00 PM) shows. The persisted cache buster (`sim:x` vs `live:v1`) discards fixture data.
  4. The trade-off is that the real offline cache is also discarded after any sim session.

### 4. API failure handling

| Case | Result |
|---|---|
| 502 on an uncached schedule | "Couldn't load the schedule… Retry" banner. No console errors. |
| Malformed JSON on live | "Update failed. Showing the last good data. Retry". Scoreboard kept. 6 attempts in 40 s (retries with backoff). |
| Hang on live | Polling stalls (M1). |
| Hang on schedule | Skeleton shown indefinitely with a confusing message (m9). |
| 200 with the wrong shape | App-wide crash (M2). |

- Worker results: see m10. All bodies are JSON with `cache-control: no-store`. There are no stack traces and no internal hostnames, except upstream error text that passes through.

### 5. Time zones

These were set through the /settings UI.

- **Los Angeles:** Home and schedule show "10:00 AM PST". Also: Sat 12/26 1:30 PM PST and Thu 12/31 5:15 PM PST.
- **London with "Also show Eastern":** "6:00 PM GMT (1:00 PM EST)", "9:30 PM GMT (4:30 PM ET)", and "Fri, Jan 1 · 1:15 AM GMT (8:15 PM ET)" (see c2).
- Game Day boundaries are covered by vitest.
- **Note on the brief:** `2027-01-10T01:15Z` is **Sat Jan 9, 8:15 PM EST** in New York, not Jan 10. It is Jan 9 in LA and NY, and Jan 10 in London. The tests assert the correct days.

### 6. Where to watch

| Market input | WatchCard result |
|---|---|
| ZIP 45202 | CONFIRMED LOCAL · FOX · WXIX-TV Ch. 19 in Cincinnati. In-market streaming: FOX One, FOX Sports app, NFL+ (mobile). Radio line shown. |
| ZIP 40502 | CONFIRMED LOCAL · WDKY-TV Ch. 56 in Lexington |
| ZIP 43215 | REGIONAL — NOT CONFIRMED · WSYX Ch. 6.3 "(if it carries the game)", subchannel verify note, "FOX decides midweek…" |
| ZIP 98101 | REGIONAL — NOT CONFIRMED · "Your market is approximate" (**M4**) |
| Other | "SET YOUR MARKET" (**m1**) |
| Clear | Prompt to set a market (correct) |
| Week 17 Prime Video | NATIONAL · Stream: Prime Video, Twitch, NFL+ (mobile). This matches `streaming.json`. |

- All 18 `target=_blank` links have `rel="noopener noreferrer"`.
- **Privacy note:** the ZIP lookup sends the ZIP from the browser to `api.zippopotam.us`. This is disclosed in Settings.

### 7. Missing broadcast

- For Week 18 (`broadcasts: []`), the game page shows "TV: Network not announced yet" and the WatchCard badge reads "NETWORK NOT ANNOUNCED YET".
- The schedule row simply shows no chip.

### 8. Transitions

- See `src/lib/__qa__/transitions.test.ts`.
- Pure-function steps pass: 09:00 pregame, then live, then 16:20 postgame, then 23:59 postgame, then 00:01 regular.
- Postponed never triggers Game Day.
- Regular switches to offseason when all games are final.
- A preseason game 20 days out gives regular ("Preseason"); 22 days out stays offseason.
- `playoffPending` is true at seed 3 and false at seed 9.
- A null schedule is safe. Games with status `unknown` count as upcoming.
- One `it.fails` test documents M3.

### 9. Offline and service worker (code review)

- The precache holds 47 entries, 931 KiB: `index.html`, all JS chunks (including `ics` and `WatchCard`), CSS, 10 woff2 files, 5 icons and the manifest.
- The navigation fallback is `/index.html`, with `/api/` on the denylist.
- `/api/live/*` uses **NetworkFirst** (8 s timeout, 6 h, 16 entries). It is correctly **excluded** from StaleWhileRevalidate.
- All other `/api/*` routes use **StaleWhileRevalidate** for 7 days (see m5).
- The live test could not run (see the table in §1).
- Simulated `offline` shows the banner "You're offline. Showing the last saved data."

### 10. Polling

- Measured with Resource Timing:
  - Red zone fixture: `/api/live` at 1, 16, 31, 46 and 62 s (15 s cadence).
  - Halftime fixture: at 1 and 61 s (60 s cadence).
- `refetchIntervalInBackground: false` in `useLiveFor.ts` and `queries.ts`.
- Pregame polling (`pollIntervalFor`) runs every 60 s from kickoff − 30 min to kickoff + 6 h, only when `timeValid` and status is `scheduled`.
- Worker coalescing: 10 concurrent requests for an uncached id (401873145) gave misses +1 and coalesced +9, i.e. one upstream call. The final game is cached for 3600 s (10 hits).

### 11. Accessibility checklist

| Check | Result |
|---|---|
| FieldGraphic `role="img"` with a descriptive aria-label | Pass |
| TeamMark aria-label, or `aria-hidden` when decorative | Pass |
| Score `aria-live="polite"` region | Pass |
| Countdown `role="timer"` with label | Pass |
| ZIP input `<label for>` with `aria-describedby` help and `role=alert` errors | Pass |
| Switches use `role="switch"` with `<label for>` | Pass |
| Select labelled | Pass |
| Dialog: native modal, Esc closes, focus restored to `#main` | Pass |
| `prefers-reduced-motion` CSS present (`app.css`) | Pass |
| Skip link present | Pass |
| Focus ring contrast | **Fail** (M6) |
| `ink-2` text contrast | **Fail** (m3) |
| Small targets | **Fail** (m4) |
| Heading skips | **Fail** (m15) |

### 12. Performance

From my production build at 01:2x.

- **Initial Home JS:** about **140 KB gz**. That is `index` 119.6, `WatchCard` 15.1, `Home` 2.2, and about 3 KB of shared chunks. CSS is 9.6 KB gz.
- **Per-route chunks (gz):**

| Chunk | Size |
|---|---|
| Schedule | 4.9 (+ `ics` 21.8 loaded on demand for "Add to calendar") |
| Game | 2.7 |
| GameCenter | 1.0 |
| Standings | 2.7 |
| Settings | 3.6 (+ ZipForm 4.8, markets 5.0, SegmentedControl 1.7) |
| More | 1.3 |
| NotFound | 0.6 |

- **Time to interactive:** on localhost, FCP was 128 ms and `domInteractive` 16 ms. That is not representative; expect it to be dominated by the 120 KB main chunk on 4G (about 1-1.5 s).
- **Fonts:** 10 woff2 files precached (m13).
- **Render loops:** none. The console showed no React warnings other than the one I induced.

### 13. Content and legal

| Check | Result |
|---|---|
| `<img>` / headshot / logo URLs | None in `src`. The adapter only reads news `links.web.href`. |
| "Cincy" | 0 hits |
| Odds or betting | 0 hits |
| Unofficial notice | In the footer on every page and on the About page (header chip removed 2026-12-18) |
| Attribution | On /more and in the footer |
| `<title>` and manifest | "Who Dey Tracker" |

### 14. Code spot-checks

| Area | Finding |
|---|---|
| `season.ts` | A null schedule returns offseason ("No Bengals game scheduled") without throwing. Status `unknown` with state `pre` counts as upcoming. The real issue is in the hook (M3). |
| `worker/cache.ts` | TTL math is correct (`expiresAt = t + ttl*1000`). The stale window is 6 h. Coalescing is correct. There is no negative caching: during an outage every request re-hits upstream after TTL (vitest documents this). The HTTP breaker only trips on 403, not on 5xx or timeouts. Stale responses are sent with `max-age=30` and `x-stale: 1`. |
| `worker/adapters/espn.ts` | Object scores (m6). Missing linescores (m7). An absent situation gives all-null fields (safe, no ball drawn). Halftime clears field position. `end_period` keeps the last spot (correct, since possession carries over). |
| `src/lib/watch.ts` | Postseason CBS/FOX is national (correct). Preseason club-network stations and preseason national games (correct). International games (Madrid, NFL Network) are national (correct). M4 and m1 apply. |
| `src/lib/eastern.ts` | 2026-03-08 01:59 is EST and 03:00 is EDT. 2026-11-01 01:30 resolves to EDT (first occurrence) and 13:00 to EST. It matches `Intl` for every Sunday of 2026 (vitest). |

## 4. Vitest files added

| File | Tests | What it covers |
|---|---|---|
| `src/lib/__qa__/transitions.test.ts` | 16 (1 `it.fails`) | Game-day steps from fixtures, midnight crossing, London, season-level transitions, `playoffPending`, null and unknown cases |
| `src/lib/__qa__/timezones.test.ts` | 10 | PST, GMT and EST formatting; zone-aware Game Day for 2027-01-10T01:15Z; overtime at 00:30; postponed; TBD dated in Eastern |
| `src/lib/__qa__/eastern.test.ts` | 8 | DST edges and an `Intl` cross-check for every Sunday of 2026 |
| `src/lib/__qa__/watch.qa.test.ts` | 8 (2 `it.fails`) | Postseason, preseason, international, empty broadcasts, Columbus, Seattle (M4), Other (m1) |
| `src/lib/__qa__/adapter.qa.test.ts` | 10 (1 `it.fails`) | String and object scores (m6), period 0 (m7), absent situation, core situation to field position, yardLine convention, cache stale, expiry, coalescing and outage behaviour |

- **How `it.fails` is used:** tests prefixed "BUG:" use `it.fails`. They pass today because the bug reproduces, and will **fail once the bug is fixed**. At that point, change them to plain `it`.
- **`npx vitest run` (full suite, 01:40 ET):** **11 files passed; 109 tests passed + 4 expected-fail (113 total); 0 failures; 1.8 s.**

## 5. Not testable now: what to watch on Sun Dec 20 (CIN @ CAR, 1:00 PM ET, game 401873129)

No real ESPN live summary has been captured yet. These shapes are unverified:

1. **12:30 ET:** pregame polling starts at 60 s (`/api/live/401873129` in the Network tab). The Home hero should be "GAME DAY".
2. **Kickoff:**
   - The summary's `header.competitions[0].status` should include `period` and `displayClock`. If they are missing, the clock shows "Q0 0:00" (m7).
   - Confirm `status.type.name` values for in-progress (`STATUS_IN_PROGRESS`), halftime (`STATUS_HALFTIME`), end of quarter (`STATUS_END_PERIOD`) and delays.
3. **Situation:**
   - Check whether `header.competitions[0].situation` exists in the summary, or whether only the core `/situation` is used.
   - Check the `yardLine` convention (0-100 from the **home** goal line is assumed), `possession`, `downDistanceText`, `isRedZone`, `homeTimeouts` and `awayTimeouts`.
   - **Verify visually:** when CIN (away) has the ball at CAR 20, the ball should be drawn 20 yards from the right (CAR) end zone, driving right, with the red-zone wash on the right.
4. **Scores:** check whether competitor `score` is a string or an object (m6), and whether `linescores` grow per quarter.
5. **Drives:** `drives.current` should exist and update. Previous drives should be ordered with the newest first after `drivesFrom`.
6. **Win probability:** check whether `winprobability` is populated live and `meta.lastUpdatedAt` is present (used for "ended after midnight").
7. **Cadence and freshness:**
   - 20 s normally, 15 s in the red zone, 60 s at halftime.
   - "Updated Xs ago" should stay green. Watch for any stall (M1) on mobile.
   - The nav LIVE dot should appear.
8. **Worker under real load:**
   - `/api/health` `coalesced` vs `misses`.
   - No `breakers` open (ESPN 403s).
   - `x-stale` should not appear.
   - Live TTL is 15 s.
9. **Final:**
   - The hero should switch to postgame, then standings and record refresh.
   - Watch for the SW SWR lag on the record and standings (m5). In a regular browser with the SW active, the record may lag one refresh.
10. **Local TV:** confirm WXIX-19 (Cincinnati) actually carries the FOX game, and whether Columbus (WSYX 6.3) does.
11. **Also re-run** M3 mentally for Week 16 (Sat 4:30 PM, no midnight risk) and Week 17 (Thu 8:15 PM ET, where the overtime-past-midnight risk is real).

## 6. Cleanup

- localStorage keys `cg.settings.v1` and the IndexedDB key `cg.query-cache.v1` (keyval-store) were cleared; the owner's localStorage was empty when QA started.
- Viewport emulation was reset to desktop, and the QA tabs were closed. The owner's original tab at http://localhost:5173 was not touched.
- The `vite preview` server on :4173 that I started was stopped. The dev server on :5173 was left running.
