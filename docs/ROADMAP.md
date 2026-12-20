# Roadmap: making the current app as good as it can be (2026-12-19)

Direction stays the same: free, no required accounts, no logos, lines as information only, real data only. This page distils three research reports written on 2026-12-19 into one ordered list the owner can pick from:

- [research/ux-audit-2026-12.md](research/ux-audit-2026-12.md): screen-by-screen audit of the live app.
- [research/feature-ideas-2026-12.md](research/feature-ideas-2026-12.md): 27 candidate features checked against free, permitted data.
- [research/accounts-and-sync-2026-12.md](research/accounts-and-sync-2026-12.md): what a login would be for, and what works without one.

Status column: `idea` until the owner picks it, then `planned` / `done` with the commit.

## A. Polish the app we have (from the UX audit)

Checked on the live site at 390x844, 320x700 and 1280x900 on 2026-12-19. The live, final-overtime, offseason and postponed states were reviewed from code because the public site refuses fixtures. Effort: S = under an hour, M = a few hours.

| Order | Change | Severity | Effort | Status |
| --- | --- | --- | --- | --- |
| A1 | Sticky mini scoreboard when the score card scrolls away during a live game: "CIN 17-13 KC · Q3 4:12 · 2nd & 6 · KC 34" | high | M | done 2026-12-19 |
| A2 | Final game headers: W/L chip next to FINAL, dim the losing score, hide the green "Updated just now" dot on finals | high | S | done 2026-12-19 |
| A3 | Stop opening the "Where do you watch?" sheet on first load; open it from the Where to Watch card's "Set your market" link | high | S | done 2026-12-19 |
| A4 | Fix back navigation: return to where the fan came from, and skip Schedule's jump-to-next-game when returning (matters most in the installed iOS app, which has no back button) | high | M | done 2026-12-19 |
| A5 | Sponsor placeholder "Your message here" is on every page (two at once on desktop Schedule): default it off or make it an honest "free and ad-free, share it" house card | medium | S | done 2026-12-19: share-the-app card |
| A6 | Live ordering: scoring plays newest first while live; keep a compact Where to Watch card on Home during the game | medium | S | done 2026-12-19 |
| A7 | Upcoming game page: countdown, Add to calendar, hide the empty Box score / Plays tabs before kickoff | medium | S-M | done 2026-12-19 |
| A8 | Tap "Updated … ago" to refresh (installed iOS apps have no pull-to-refresh); tap the active tab to scroll to top | medium | S | done 2026-12-19 |
| A9 | Per-page tab titles, live score in the title during games, Share button on finals | medium | S-M | done 2026-12-19 |
| A10 | Manifest: short_name "Who Dey" (current name is cut off on home screens), app shortcuts, screenshots, drop the portrait lock; move the Odds card below scoring plays and top performers on finals | medium/low | S | done 2026-12-19 (no screenshots; Odds-card move done earlier as G4) |

Smaller fixes (all done 2026-12-19): the Plays tab labels a Bengals defensive fumble-return touchdown under the KC drive with a SCORE chip that does not say who scored; Game Center's "last game" view shows win probability 0.0% / 100.0% for a finished game (the game page already hides it); the Home streak "· W1" reads like Week 1; the ZIP placeholder 45202 looks pre-filled; data sources are listed three times on Settings and GeoNames twice.

Delight ideas that need no new data: share the final score as text; app badge while a game is live; a one-line "Tomorrow · 1:00 PM on FOX (WXIX 19) · CIN -3.5" summary under the countdown; streak and clinch lines on the post-game card; the sponsor slot as a "share the app" card.

## B. Add features that fit (from the feature research)

Every item below works with no account, no paid source and no new licensing exposure beyond what the owner already accepted for ESPN. Effort: S = hours, M = 1-3 days, L = a week or more.

| Order | Feature | Effort | Value | Why now | Status |
| --- | --- | --- | --- | --- | --- |
| B1 | Playoff odds card (ESPN FPI) + "games that matter this week" out-of-town scoreboard | S-M | 5 | It is December; FPI already publishes the odds (CIN 99% playoffs, 74.9% division on 2026-12-18), one cached call. | done 2026-12-19 (FPI playoff % in the standings tables and the road card; the "games that matter" scoreboard is the road card's Root for list) |
| B2 | Kickoff weather in the pre-game hero (Open-Meteo, free, no key; curated stadium table with roof type) | S | 4 | Already credited on More, not built. | done 2026-12-19 ("Kickoff conditions" card on game pages, teaser in the Home game-day hero and Next up card, conditions at kickoff on finals) |
| B3 | Win-probability chart after the game + pre-game win % (ESPN predictor) | M | 4 | The per-play series is already in the summary we fetch (189 points per game). | half done 2026-12-19 (pre-game win % from ESPN FPI on the game page and Home hero; the post-game chart is still an idea) |
| B4 | Play filters: scoring plays, 20+ yard plays, turnovers, Bengals only | S | 4 | Pure UI on fields we already have; makes the Plays tab usable on a phone. | idea |
| B5 | Webcal subscription (`/api/season.ics`) so flex changes update themselves | S | 4 | The .ics download goes stale; page already says "coming later". | idea |
| B6 | Head-to-head history + "last meeting" on game pages (nflverse games.csv, CC-BY, since 1999) | S-M | 4 | One file covers every opponent; also gives closing lines back to 1999 for ATS history. | idea |
| B7 | Injury report by practice day (DNP / Limited / Full) from nflverse | S-M | 4 | Fans follow the Wed-Fri grid, not just the status. | idea |
| B8 | Depth chart + roster, names and numbers only, no headshots | M | 4 | Answers "who starts with X out". | idea |
| B9 | Transactions feed + offseason countdown chips (tag window, free agency, draft, schedule release, camp) | S | 3 | Keeps the app alive January to August. | idea |
| B10 | Web Push, opt-in, three presets: kickoff in 1 h, Bengals score, final | L | 5 | Highest retention value; no account needed (one anonymous subscription per device); iPhone needs Home Screen install. Needs a privacy page and a delete-my-subscription button. | done 2026-12-19 (Settings > Game alerts: kickoff reminder 30 minutes before, every score in one updating notification, final; test and turn off; anonymous subscription only. Lock screen Live Activities and home screen widgets need native apps, so they stay out of scope) |
| B11 | Share card for finals (original graphic drawn in the browser, Web Share API) | M | 3 | Free reach; no logos. | idea |
| B12 | Clinching scenarios for this week, narrow and labelled | L | 5 | Only worth it if correct; port nflseedR (MIT) tiebreaker logic and test against NFL.com's weekly scenarios. | done 2026-12-19 (own engine, src/lib/playoffs, tested against published Week 15 scenarios) |
| B13 | Odds history page | M | 4 | nflverse closing lines since 1999 were already in reach (B6); fans asked for home/away, stadium, weather and opponent splits. | done 2026-12-19 (`/odds`: range chips, ATS / O/U / favorite / underdog tiles, 16 splits, game log with details; linked from More and the Schedule record strip) |

Lower: team stat ranks (S), player pages (M-L), draft hub (M, spring only), podcasts list (S), game-day checklist card (S), radio guide upgrade (S), 1999-onwards season history (M).

### Do not build

Next Gen Stats, cap and contract tables (link to OverTheCap instead), headshots or logos or venue photos, restreamed radio, video embeds, sportsbook links or line-movement alerts, inactives (no free source; show the 90-minute note), Reddit or X feeds, pre-1999 history, our own playoff simulator, chat or polls (that is the accounts decision). Reasons are in the feature report, section 4.

### Reliability item to do before the first live Sunday

On 2026-12-19 about eight quick calls to `site.api.espn.com` drew Akamai 403 pages while `site.web.api.espn.com` kept answering the same paths. Done 2026-12-19 as part of the game-day polish bundle: `worker/upstream/http.ts` tries `site.web.api.espn.com` once before counting a 403 toward the breaker, and `/api/odds` fans out 2 at a time instead of 4.

## C. Accounts: what a login would even be for

Short answer from the accounts report: almost nothing. Of eight account-shaped ideas, one needs a server-side identity: a friends pick'em against the spread with a leaderboard, because picks must be stored centrally and locked at kickoff. Even that works with invisible anonymous Firebase accounts plus an invite link. Real sign-in only matters when someone wants their picks back on a new phone.

| Stage | What | Identity | Effort | Cost | Trigger |
| --- | --- | --- | --- | --- | --- |
| 0 | Export/import settings JSON; "send settings to another device" by QR or link (ZIP left out); "I was there" attended-games log with record; per-game notes; share cards. All local, cleared by Clear saved data. | none | 3-5 days | $0 | whenever |
| 1 | Web Push (B10) with a privacy page and delete-my-subscription | none (random subscription id in Firestore) | 5-8 days | $0 on the free quota | before next season at the latest |
| 2 | Pick'em vs the closing spread: leagues by invite link, display name only, locked at kickoff and graded by the function, season leaderboard. "Predictions for bragging rights", no stakes, no prizes, no sportsbook links. | anonymous auth, auto-clean-up OFF (it would delete a season of picks after 30 days) | 1.5-2 weeks | $0 at friends scale | 5 or more real friends ask |
| 3 | Optional Google or email-link sign-in to keep picks across phones; in-app account deletion; 13+ note. No Sign in with Apple (needs the $99/year developer membership). | real sign-in, optional | 4-6 days | $0 (Blaze allows 25k email links a day) | people lose picks when changing phones |

Facts that shape this (checked 2026-12-19): Firebase Auth is free to 50,000 monthly users; Firestore free quota is 50,000 reads and 20,000 writes a day; iPhone push works only on iOS 16.4+ after Home Screen install. Never store server-side: ZIP, location, email, IP addresses, attended games, notes, anything about money. The go/no-go checklist is in the accounts report, section 4.

## D. Suggested order

Three bundles, each a day or two, that keep the app recognisably the same:

1. **Game-day polish before more Sundays pass:** A1, A2, A3, A4, A6, A8, the small fixes list, plus the ESPN fallback-host reliability item. No new data, mostly UI.
2. **Cheap high-value adds on data we already have or that is free:** B1 playoff odds and games that matter, B2 kickoff weather, B4 play filters, B5 webcal, B3 win-probability chart, A7 upcoming page, A9 titles and share, A10 manifest, A5 sponsor slot decision.
3. **Week and offseason depth:** B6 head-to-head, B7 injuries by day, B8 depth chart and roster, B9 transactions and countdowns, then B11 share card.

Shipped 2026-12-19: the Bengals-only "Road to the playoffs" card on Standings (magic numbers, this week's scenarios, who to root for), with AFC / NFC / League views and a two-conference playoff picture.

Then decide on B10 Web Push (the first thing that touches Firestore and needs a privacy page), and only after that the accounts stages in section C, each gated by its trigger.
