# UX audit: Who Dey Tracker (December 2026)

Date: Sat 2026-12-19. Auditor role: product design review, read-only.
Build audited: the deployed site https://whodey-tracker.web.app (commit 68d99f5). Real data state: Bengals 9-4, next game CIN @ CAR Sun Dec 20 1:00 PM ET (401873129), last game KC @ CIN final 30-20 (401873119).

## Summary

The app already feels like one product: a calm dark surface, a confident display face, orange used sparingly, and every screen answers "when, where, what channel, how are we doing" without clutter. Nothing here calls for a redesign. Most of what follows is about **order, state clarity and the last few percent of polish**.

The biggest opportunities:

1. **State clarity on game pages.** A final game reads like a neutral box score (no W/L, no date, an "Updated just now" dot that implies it is still live). An upcoming game page shows empty Box score / Plays tabs and no countdown.
2. **Live glanceability.** During a game the score scrolls away as soon as you read drives or stats, and the most recent scoring play is at the bottom of the list.
3. **First impression for friends.** The location sheet opens over a loading skeleton before a new visitor has seen anything, and a "Your message here" sponsor placeholder appears on every page (twice on desktop Schedule). Both read as unfinished to someone you shared the link with.
4. **Standalone (installed) navigation.** The Game page back link always goes to Schedule, and Schedule always re-jumps to the next game, so "look at Week 3, go back" loses your place. iOS standalone has no browser back button, so in-app back matters more there.
5. **Small PWA metadata wins**: a shorter `short_name`, app shortcuts, and a live score in the tab title.

### How this was tested and what could not be

- Phone 390x844, small phone 320x700 and desktop 1280x900 in the built-in browser, on the deployed site.
- **The local dev server on :5173 was not running** (nothing was listening on 5173-5176), and the instructions said not to start one. The deployed Worker returns `404 {"error":"fixtures disabled"}` for `?sim=`. So the **live red zone, final OT, offseason and postponed fixtures were audited from the code** (`LiveHero`, `Scoreboard`, `SituationLine`, `FieldPanel`, `FullGame`, `GameCenter`, `PostGameHero`, `OffseasonHero`, `Home`), not on screen. Findings from code are marked *(code)*.
- At 1280 px the browser pane rendered at a scale too small to judge type closely; desktop findings rely on DOM measurements and code.
- Layout-shift and paint timings could not be read (the pane ran as a background page), so performance notes are qualitative.
- Side effect: in the built-in browser profile for the deployed site, onboarding is now marked done and ZIP 45202 (Cincinnati market) is saved. "Clear saved data" in Settings resets it.
- Already-known items from KNOWN-LIMITATIONS.md and QA-REPORT.md (inactives, weather, webcal, scoring plays oldest-first c5, small field graphic c6, venue truncation c3, etc.) are not re-reported unless the angle is new.

---

## Findings by screen

Severity: **High** = a fan is confused or misses the thing they came for. **Medium** = noticeable friction or looks unfinished. **Low** = polish.

### First run and onboarding

| # | Finding | What a fan feels | Sev | Small fix |
| --- | --- | --- | --- | --- |
| O1 | The "Where do you watch?" sheet opens immediately on first load, over the loading skeleton, before any content is visible. It is mounted on Home in every mode, so a friend opening a shared link **during a live game** gets a sheet on top of the score. | "What is this app? I just wanted the score." | High | Open the sheet only once Home has data and only when the mode is not `gameday`/live. Better: don't auto-open at all; promote the existing "Set your market" link in the Where to Watch card to a primary button ("Find my channel") and open the same sheet from there. |
| O2 | The ZIP field's placeholder is "45202", in grey that is close to real text. It reads as prefilled; tapping Find gives "Enter a 5-digit US ZIP code." | Mild confusion, a failed first action. | Medium | Placeholder "e.g. 45202" or "5-digit ZIP", and/or `placeholder:text-ink-2/60`. |
| O3 | After a successful ZIP lookup inside 45202 (downtown Cincinnati) the result says **APPROXIMATE** and "nearest to 45202". The Where to Watch card then says "Confirmed local", which is correct, but Settings still looks unsure. | "Did it work or not?" | Low | When the nearest market is a home market and the ZIP is within it, show a one-tap "Looks right" that upgrades confidence to `user` (the same as picking from the list). |
| O4 | After resolving a market in Settings there is no next step. | Small dead end. | Low | Inline success line with a link: "Cincinnati set. See this week's channel →" (to Home). |

### Home (regular week)

| # | Finding | What a fan feels | Sev | Small fix |
| --- | --- | --- | --- | --- |
| H1 | The hierarchy is right: next game, then where to watch, record, last game, standings, news. Countdown and "Line: CIN -3.5 · O/U 55.5" sit well. | Good. | — | Keep. |
| H2 | Streak reads "1st in AFC North · W1". "W1" next to a week-numbered schedule reads like "Week 1". | Momentary double-take. | Low | "Won 1" / "Lost 2", or "Streak W1". |
| H3 | "Last 5" pips are oldest-first with no cue; the opponent only appears in a `title` tooltip, which phones never show. | "Which game was the L?" | Low | Tiny opponent abbreviation under each pip (10-11 px, ink-2), or make each pip a link to its game. |
| H4 | Last game card: "LAST GAME · WEEK 14" wraps onto two lines and the opponent truncates to "vs Kansas City Chi…" at 390 px. | Feels cramped next to a big score. | Low | Use the abbreviation or nickname ("vs Chiefs") and drop "· Week 14" to the second line with the date ("Sun, Dec 13 · Week 14"). |
| H5 | The bottom "Schedule / Standings / Settings" quick-link row duplicates the tab bar on phones; its icons render at 16 px in a 3-across grid. | Noise at the end of a long page. | Low | Hide the row below `lg` (the tab bar covers it) or replace it with one "Add this game to calendar" button (the most useful action not already in the tab bar). |
| H6 | Sponsor slot "Your message here / This space is reserved…" appears at the end of every page on phones, in the left rail and right rail on desktop (two at once on Schedule at 1280 px: left rail y≈527 and right rail y≈177). Setting defaults to on. | To a friend: "unfinished template". | Medium | Default `showSponsor` to off until a real sponsor exists, or replace the house copy with something true and useful (see Delight D5), and show at most one slot per viewport. |

### Schedule

| # | Finding | What a fan feels | Sev | Small fix |
| --- | --- | --- | --- | --- |
| S1 | The list is clear: week label, opponent, result chip, score, network, line, Covered/Missed, over/under arrow badge, venue. "Next up" row is highlighted with the orange edge. | Good. | — | Keep. |
| S2 | *(code)* "Jump to next game" runs on **every mount** (`jumped` ref is per mount), and the Game page back link is a fresh navigation to `/schedule`. Open Week 3, tap "← Schedule", and the page smooth-scrolls ~3000 px back to Week 15 instead of returning to Week 3. Scroll restoration is enabled in the router but the jump overrides it. | "I lost my place" (every time). | High | Skip the jump when the navigation is a back/restore (e.g. store `jumpedForSession` in `sessionStorage`, or skip when `router.state.resolvedLocation` came from `/game/*`), and make the Game page back link use `history.back()` when there is in-app history (see N1). |
| S3 | The smooth jump is long and runs after paint; at 390 px the first frame shows Week 1 and then the page travels. | Slight motion sickness, feels slow. | Low | Use `behavior: 'auto'` for the first jump (instant), keep smooth only for an explicit "Jump to next game" button. |
| S4 | At 320 px the "↑ OVER 60" badge wraps onto two lines and team names truncate hard ("vs Tampa Bay …", "@ Houston Te…") because the tile, text column, chevron and calendar button share the row. | Cramped on small phones. | Low | Below 360 px hide the team tile (the opponent is already in text) or use the nickname ("@ Texans"); add `whitespace-nowrap` to the O/U badge. |
| S5 | There is no explicit "Jump to next game" control after you scroll away. | Minor. | Low | Make the "Week 15 · Next up" label in the page header (or the "9-4 · 1st in AFC North" line) a button that scrolls to it. |
| S6 | Desktop table: right rail holds only the sponsor slot and footer, so the widest screen has an empty column. | Wasted space. | Low | Put the compact Next up card and the ATS / O/U record there instead. |

### Game Details: final game (`/game/401873119`)

| # | Finding | What a fan feels | Sev | Small fix |
| --- | --- | --- | --- | --- |
| G1 | The header shows "KC 20 – 30 CIN" with a FINAL chip but **no W/L for the Bengals and both scores in the same weight**. The Home post-game hero already has a W/L chip; this page does not. | "Did we win?" needs a second read. | High | Reuse the `resultVariant` chip from `PostGameHero` next to FINAL ("W · Win"), and dim the losing score to `text-ink-1`. |
| G2 | Final header shows "● Updated just now" / "Updated 13s ago" with a green dot. | Implies the game is still live or still changing. | Medium | Hide `FreshnessIndicator` when `state === 'post'`, or replace with the game date. |
| G3 | No date anywhere in the final header (only "WEEK 14 · 2026"). | "When was this?" for older seasons. | Low | "Week 14 · Sun, Dec 13, 2026". |
| G4 | On Summary, the **Odds card sits above Scoring plays and Top performers**. | Betting context outranks the story of the game. | Medium | Order: Line score, Scoring plays, Top performers, Team stats, then Odds. (Keep the Covered / Over badge; it is great, just later.) |
| G5 | Odds card: "Total · 50 points vs 49.5 · ↑ OVER 50" repeats 50. | Small redundancy. | Low | Badge just "↑ OVER" (the number is already in the sentence), or sentence "50 points" and badge "OVER 49.5". |
| G6 | Plays tab, drives: the newest drive "End of Game · 0 plays, 0 yards" leads the list; "Fumble Touchdown · SCORE" is listed on the **KC** drive (it was a Bengals defensive TD) with an orange SCORE chip that doesn't say who scored. | Confusing for the most exciting play of the game. | Medium | Hide 0-play "End of Game/Half" drives; colour or label the score chip by the scoring team ("CIN TD" in win green / "KC TD" neutral) using the scoring play's team rather than the drive's. Add quarter separators like Scoring plays has. |
| G7 | Back link always reads "← Schedule", even when arriving from Home or Game Center. | In the installed app on iOS there is no other back. | Medium | See N1. |
| G8 | No share. | Fans share finals. | Medium | See D1 (share card via `navigator.share`). |
| G9 | Game Center (no game today) shows **Win probability "KC 0.0% / 100.0% CIN"** for the finished game (FullGame always renders it), while `/game/:id` correctly hides it for finals. | Noise; looks like a bug. | Low | Render `WinProbability` only when `live.state === 'in'` in `FullGame`, matching `Game.tsx`. |
| G10 | Final scoreboard team records show today's records (both "9-4" on 401873119), not the record after that game. | Odd on older games. | Low | Hide records on finals older than the latest game, or label "Now 9-4". |

### Game Details: upcoming game (`/game/401873129`)

| # | Finding | What a fan feels | Sev | Small fix |
| --- | --- | --- | --- | --- |
| U1 | "SCHEDULED" chip and the kickoff date/time appear twice (header and Game info card) but **there is no countdown** on the one page dedicated to the next game. | The thing fans check most is missing here. | Medium | Put the existing `Countdown` (compact) in the header in place of "Updated just now" while `state === 'pre'`. |
| U2 | Box score and Plays tabs are visible before kickoff and open empty states. | Dead taps. | Low | Hide those two tabs pre-game (or disable with "At kickoff" hint). |
| U3 | No "Add to calendar" on the game page (it exists on Schedule rows). | Extra trip. | Low | Reuse `AddToCalendarButton` in the Game info card. |
| U4 | Odds card "Current CIN -3.5" and "Open CIN -2.5" — good. Movement isn't called out. | Small missed insight. | Low | "Moved 1 pt toward CIN since open" line, from the two numbers already there. |

### Game Center

| # | Finding | What a fan feels | Sev | Small fix |
| --- | --- | --- | --- | --- |
| C1 | No-game state is sensible (Next up with countdown, then last game's full box score). | Good. | — | Keep. |
| C2 | *(code)* **Live: the score scrolls away.** `FullGame` is a long single column (hero, line score, scoring plays, win prob, leaders, drives, team stats, player stats). Once a fan scrolls into drives or stats, the score, clock and down & distance are gone. | During a game: constant scrolling up. | High | A slim sticky bar under the header that appears when the hero leaves the viewport (IntersectionObserver): "CIN 17 – 13 KC · Q3 4:12 · 2nd & 6 · KC 34". Same tokens as the Chip/LIVE pill, no new data. |
| C3 | *(code)* **Live: newest scoring play is at the bottom** (c5 known; new angle: in a live game it matters much more than on a final). | "What just happened?" means scrolling to the end of a list. | Medium | Newest first while `state === 'in'`, oldest first on finals (reads as a story). |
| C4 | *(code)* Live hero order is score → situation → field → last play → freshness. Good. The current drive (plays, yards, time) is only in the Drives card far below. | Missing context for "how is this drive going". | Low | One muted line under Last play: "Drive: 7 plays, 48 yds, 3:21" from `drives.current` / `drives[0]`. |
| C5 | *(code)* The Bengals are not distinguished on the live scoreboard (away-left/home-right, both neutral). In a split second glance the fan has to find CIN. | Small cognitive cost every glance. | Low | Give the CIN score the existing `text-stripe` when CIN leads, or a 2 px orange underline on the CIN abbreviation (Standings already highlights the Bengals row). |
| C6 | *(code)* Home in Live mode drops the Where to Watch card and news; it shows hero, scoring plays, team stats, standings. | Fan who tunes in late can't see the channel. | Medium | Keep a compact `WatchCard` (it already has `compact`) under the live hero. |
| C7 | *(code)* Postgame Home: hero has W/L and record (good), then line score, leaders, scoring summary, standings, **then** Next up, then news. In the hour after a final, the fan's next questions are "where are we in the standings / playoff picture" and "who's next". | Next game buried. | Low | Move `NextUpCard` directly under the hero; add "Seed 4 → 3" style movement if standings changed (data already loaded). |

### Standings

| # | Finding | What a fan feels | Sev | Small fix |
| --- | --- | --- | --- | --- |
| T1 | Clean table, Bengals row highlighted, playoff cut line in AFC view. | Good. | — | Keep. |
| T2 | The legend explains "Strk" and "Div / Conf", but those columns are not visible on phone (only DIV, SEED). | Slight mismatch. | Low | Only list legend entries for visible columns (the clincher codes already work this way). |
| T3 | The AFC cut line is unlabeled. Division view has no games-back. | "How far behind / ahead?" | Low | Label the line "Playoff line" (11 px ink-2) and add a GB column to the division table (computed from W-L). |
| T4 | Sponsor slot appears directly under the legend, before the footer. | See H6. | — | — |

### More

| # | Finding | What a fan feels | Sev | Small fix |
| --- | --- | --- | --- | --- |
| M1 | "About this app" row links to the About card directly below it on the same page. | Redundant. | Low | Replace it with **Install the app** (instructions per platform) and **Share Who Dey Tracker** rows. |
| M2 | Data sources are listed on More, again in Settings > Data & privacy (with GeoNames twice), and again in the footer on every page. On Settings, the "Not affiliated" line appears twice on one screen. | Reads legal-heavy for a fan app. | Low | Keep the full list on More only; Settings links to it; footer keeps the one-line notice plus "Sources". |
| M3 | No version or "what's new". | Fans can't tell an update happened. | Low | "Version 0.1.0 · Updated Dec 18" at the bottom of More (also helps when friends report bugs). |

### Settings

| # | Finding | What a fan feels | Sev | Small fix |
| --- | --- | --- | --- | --- |
| P1 | Eyebrow "LOCATION & TIME" but the page also holds data, privacy, odds, images and sponsor toggles. | Minor. | Low | Eyebrow "Your preferences" or drop it. |
| P2 | Toggle copy is clear and honest. "Show sponsor slot" is a toggle for a placeholder. | Odd to friends. | Low | Fold into H6. |
| P3 | Phone header pill shows the ZIP ("45202") once set, and "EST" with a map pin when unset, which reads as if the location is EST. | Slightly cryptic. | Low | Show the market short name ("CIN") when set and "Set" when unset; keep the time zone on desktop. |

### Navigation, PWA and platform

| # | Finding | What a fan feels | Sev | Small fix |
| --- | --- | --- | --- | --- |
| N1 | Installed on iOS (standalone) there is no browser back button or reliable swipe-back; the only back affordance on game pages is the hard-coded "← Schedule". Android hardware back works but walks through every tab you visited. | "How do I get back to where I was?" | High (installed iOS) | Back link: if `history.length > 1` and the previous in-app location is known, label it by origin ("← Home", "← Game Center") and call `router.history.back()`; else fall back to Schedule. |
| N2 | No pull-to-refresh in iOS standalone, and no visible manual refresh. During a game the "Updated 40s ago" text is the only cue. | Anxiety when the score seems stuck. | Medium | Make the freshness indicator a button: tap = refetch now, with the existing tick animation. Label "Updated 40s ago · Refresh". |
| N3 | Tapping the active tab does nothing. On a long Game Center or Schedule page, fans expect it to scroll to top (native iOS/Android pattern). | Small. | Low | In `TabLink`, if already active, `window.scrollTo({top:0})`. |
| N4 | Manifest `short_name` is "Who Dey Tracker" (15 chars); iOS and Android home screens truncate around 12 ("Who Dey Trac…"). | Looks clipped on the home screen. | Medium | `short_name: 'Who Dey'`. |
| N5 | Manifest has no `shortcuts` (long-press icon menu on Android, also Windows/macOS), no `screenshots` (Android shows the richer install sheet only with them), no `id`. | Missed polish, free. | Low | Add shortcuts "Game Center" (`/game-center`) and "Schedule"; two 1080x1920 screenshots; `id: '/'`. |
| N6 | `orientation: 'portrait'` locks the installed app on tablets and desktops-in-tablet-mode; the field graphic is the one thing that benefits from landscape. | Minor. | Low | Remove the lock (layouts already respond). |
| N7 | `document.title` is always "Who Dey Tracker". Browser tabs, history and the OS task switcher never show the score or page. | Desktop fans with the game in another tab can't glance. | Medium | Set titles per route ("Schedule · Who Dey Tracker"); during a live game "CIN 17-13 KC · Q3" (see D2). |
| N8 | No in-app install path (known, deferred). From a UX angle the cheapest version is a single More row with per-platform steps, shown only when not `display-mode: standalone`. | Friends won't discover install. | Medium | As described; no `beforeinstallprompt` UI needed. |

### Loading, empty, error and motion

| # | Finding | What a fan feels | Sev | Small fix |
| --- | --- | --- | --- | --- |
| L1 | Skeletons match final shapes (hero, rows) and the route fade (180 ms) is subtle. Data arrives fast from cache on repeat visits. | Feels quick. | — | Keep. |
| L2 | Score changes flash orange (`score-flash`), countdown seconds tick; both respect reduced motion. | Good, restrained. | — | Keep. |
| L3 | *(code)* Postponed banner says "A new date has not been announced here yet." | "here" reads oddly. | Low | "No new date yet. We'll show it when the NFL announces it." |
| L4 | *(code)* Offseason: "Next season schedule not announced yet" in display type is clear; key dates timeline good. | Good. | — | Keep. |

---

## What fans want, by moment

**24 hours before kickoff** (regular-week Home and the upcoming game page): countdown, channel in *my* market, line, injuries. All exist on Home. Gaps: no countdown on the game page (U1), no calendar button there (U3), injuries appear on the game page but not on Home until game day. A tiny "Tomorrow, 1:00 PM on FOX (WXIX 19)" sentence in the hero, using data already loaded, would answer everything in one line (see D3).

**During the game**: score, clock, down & distance, who has it, last play, channel. Gaps: sticky score (C2), newest-first scoring (C3), channel on live Home (C6), manual refresh (N2), live tab title (N7).

**Hour after a final**: W/L at a glance, how it moved the standings/seed, who's next, share. Gaps: W/L on the game page (G1), Next up position (C7), share (D1), freshness dot implying live (G2).

---

## Five delight ideas (small, free, no new data sources)

- **D1. Share the final.** A "Share" button on the post-game hero and the final Game page using `navigator.share` (copy-link fallback): "Bengals 30, Chiefs 20 (FINAL) · 9-4, 1st in AFC North · whodey-tracker.web.app/game/401873119". Text only, no image generation needed.
- **D2. Live score in the tab title and app badge.** `document.title = "CIN 17-13 KC · Q3 4:12"` while live, "FINAL: CIN 30-20 KC" after. On installed desktop/Android, `navigator.setAppBadge()` can show a dot while a game is live. Zero new data.
- **D3. One-line "what you need to know" under the countdown.** "Tomorrow · 1:00 PM on FOX (WXIX Ch. 19) · CIN -3.5", built from the next-game, market and odds data already on Home. On game day morning: "Today. Kickoff in 3h 12m."
- **D4. Win streak and milestone microcopy.** When the streak is 3+ or a result clinches something (the clincher codes are already loaded): a small orange eyebrow on the post-game hero, e.g. "3 straight wins" or "Clinched a playoff spot". Big Shoulders, one line, no animation beyond the existing fade.
- **D5. Turn the sponsor slot into an honest house card.** Until there is a sponsor: "Who Dey Tracker is free and ad-free. Know a Bengals fan? Share it." with the share action from D1. Same card, same spot, no placeholder text, and it helps the app spread.

Bonus, if wanted: a "Who Dey!" confetti-free moment, just the existing `score-flash` applied to the record numeral on Home after a win, once per game.

---

## Prioritized top 10

| Rank | Item | Screen | Sev | Effort |
| --- | --- | --- | --- | --- |
| 1 | Sticky mini scoreboard when the live hero scrolls out of view (C2) | Game Center, live Game page | High | S-M |
| 2 | W/L chip and dimmed losing score on final headers; hide "Updated just now" on finals (G1, G2) | Game page, Game Center last game | High | S |
| 3 | Don't auto-open onboarding over a loading or live Home; trigger it from the Where to Watch card instead (O1) | Home first run | High | S |
| 4 | Back that returns to where you came from, and stop Schedule re-jumping to the next game on back (N1, S2) | Game page, Schedule | High | S |
| 5 | Hide or replace the "Your message here" sponsor placeholder; never two at once (H6, D5) | All pages | Medium | XS |
| 6 | Newest-first scoring plays while live, and keep a compact Where to Watch on live Home (C3, C6) | Game Center, Home live | Medium | S |
| 7 | Countdown and Add to calendar on the upcoming game page; hide empty Box score / Plays tabs pre-game (U1-U3) | Game page (upcoming) | Medium | S |
| 8 | Tap "Updated … ago" to refresh; tap active tab to scroll to top (N2, N3) | All live views, tab bar | Medium | XS |
| 9 | Route and live-score `document.title`, plus Share on finals (N7, D1, D2) | All | Medium | S |
| 10 | Manifest polish: `short_name: 'Who Dey'`, shortcuts, screenshots, drop portrait lock; reorder Odds below scoring/leaders on finals (N4-N6, G4) | PWA, Game page | Medium/Low | XS |
