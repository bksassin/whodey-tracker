# Existing apps and fan needs: research for an unofficial Bengals companion PWA

Research date: 2026-12-18. Scope: what Cincinnati Bengals fans use today, what they complain about, what they want on game days and in the offseason, and the asset/legal constraints for an independent, unofficial, free companion app. Nothing in this document is legal advice. Season facts in section 5 are context only and must not be hard-coded into the app.

All claims are cited inline. Where sources conflict or a date is not yet published, the text says so; the app should render "not announced" rather than guess.

---

## 1. The official Cincinnati Bengals app and bengals.com

### 1.1 Official app (YinzCam build, "Cincinnati Bengals")

| Item | iOS (App Store) | Android (Google Play) |
|---|---|---|
| Developer / vendor | Seller: Cincinnati Bengals; copyright YinzCam Inc. | com.yinzcam.nfl.bengals |
| Rating | 4.8 / 5 from about 2.1K ratings | 3.3 / 5 from about 2.76K reviews |
| Latest version | 5.5.1 (Sep 2026), "performance updates" | Updated Sep 2, 2026 |
| Size / requirements | 232 MB; iOS 17+; listed "Contains Advertising"; may use location while closed | - |
| Analytics | Bundles Nielsen measurement SDK; privacy label says location, identifiers and usage data may be used for cross-app tracking | - |

Sources: App Store listing https://apps.apple.com/us/app/id492570103 ; Google Play listing https://play.google.com/store/apps/details?id=com.yinzcam.nfl.bengals (rating and review quotes scraped 2026-12-18); third-party aggregator https://justuseapp.com/en/app/492570103/cincinnati-bengals/reviews ; original launch article (2012) https://www.bengals.com/news/download-the-new-bengals-mobile-app-6762215

Feature list as described in the store listings:

- News: breaking team news, matchup previews, postgame blogs.
- Video: on-demand press conferences, coach and player interviews; podcasts player; "Story" feature (added v5.1.7, 2023).
- Photos gallery.
- Stats: real-time scores and stats "from the official NFL stats engine" including head-to-head, player stats, drive-by-drive, box scores, out-of-town scores.
- Standings (division/conference), depth chart (offense/defense/special teams), fantasy player tracker.
- Schedule with past results and ticket purchase links.
- Mobile tickets: Ticketmaster Account Manager integration, add to Apple Wallet / Google Wallet, transfers; "ticketing enhancements" appear in most release notes 2023-2025 (https://www.bengals.com/tickets/mobileticket , https://www.bengals.com/news/stm-mobile-ticket-guide-frequently-asked-questions).
- Gameday stadium features: check-in, in-stadium club food ordering (one reviewer notes stored payment/Apple Pay was removed), concessions discount codes, Season Ticket Member benefits section.
- Bengals Radio live gameday stream (the bengals.com audio page itself does not host the stream; it directs listeners to the app, affiliates, Westwood One and SiriusXM: https://www.bengals.com/audio).
- Push notifications (score after each quarter, news, press conferences, promotions).
- "Evolving home screen" that changes for pregame, in-game, postgame, offseason countdown and draft day.
- Social: aggregated team tweets, one-tap sharing.

No "Bengals Rewards"-style loyalty program was found on bengals.com or in the store listings; benefits are tied to Season Ticket Membership instead.

### 1.2 Review themes (App Store + Google Play, 2021-2026)

Complaints (most common first):

1. Ticketing breakage. By far the dominant theme: Manage Tickets "API 500 error", "try again" errors in the ticket section, the Ticketmaster link-out that "always takes you to a browser and out of the app... always logs you out", tickets that will not save to Google Wallet, concessions discount codes that will not load at the gate. Several reviewers say they now screenshot codes and pre-save tickets to Wallet because the app "will not work when you get to the stadium."
2. Reliability and speed: blank white screen on launch, needing to force-close 2-3 times, "wait three minutes to get to the main page... especially during game day", crashes when opening video from a notification (Android).
3. Forced opt-ins: an unskippable push-notification opt-in page and repeated location prompts; one long-time user says they "just go to Google for my articles" because of it.
4. Ads: pre-roll ads that play even when the video itself fails; "Many ads."
5. Radio stream reliability: an out-of-market fan in Florida with "no other option to listen" had to restart the app six times in 30 minutes.
6. Late or broken notifications: press-conference alerts arriving "two hours after they've ended"; alerts that do not open the linked content.
7. Login/signup: password rules rejecting valid passwords (2022), repeated logouts after the Ticketmaster integration.
8. Removed features: a reviewer calls removal of the full schedule view "a downgrade"; text no longer fits one screen; font-size setting ineffective.
9. Content timeliness: "new updates are 3-4 days after it happens."
10. Live video: fans asking for live game video (not available in team apps; only NFL+ carries it).

Praise:

- Quick access to tickets when it works ("Love the fact I can access my tickets quickly to get into the stadium!").
- Score notification after each quarter.
- One place for all team news, easy navigation, "no glitches or lag" (older reviews).
- Being the trusted source for buying tickets.

Takeaway for us: fans separate "the team app I must use for tickets" from "the app I actually open to follow the game". The official app's lowest-rated behaviors (slow launch, forced opt-ins, ads, logouts) are precisely what a lightweight PWA can avoid. We cannot and should not touch ticketing.

### 1.3 bengals.com pages worth noting

| Page | What it provides | Gaps for fans |
|---|---|---|
| Schedule information hub https://www.bengals.com/schedule/schedule-information-hub | Full 2026 schedule with dates, ET times, network per game, Ticketmaster links, "five things to know", future opponents. Marks flex-eligible games and Week 16/18 "TBD". | No add-to-calendar/ICS feed found on the page; times are ET only. Third parties fill the gap (CalendarLabs https://www.calendarlabs.com/ical-calendar/sports-football/cincinnati-bengals-schedule-1979/ , smartcalendars.ai built on ESPN data). |
| How to watch https://bengals.com/broadcast/watch | Network descriptions (CBS/FOX/NBC/ESPN/NFL Network/RedZone), streaming list (NFL+, Paramount+, FOX Sports, NBC Sports, ESPN, Prime Video, Game Pass International, Sunday Ticket), "Bengals Bars" locator, and a "Ways to Watch" button that hands off to NFL.com's locator. | No per-game listing on the page; no local channel for your ZIP; radio is a separate page. |
| Per-game "How to watch, listen, stream" articles (e.g. https://www.bengals.com/news/how-to-watch-listen-stream-lions-bengals-week-5-2025) | Kickoff, TV network and announcers, radio flagship and SiriusXM channels, streaming options, series history. Published each game week. | Buried in the news feed; not structured data. |
| Bengals Radio https://www.bengals.com/audio | Affiliates by state (OH/KY/WV) with frequency and station links; Countdown to Kickoff starts 90 minutes before kickoff; Dan Hoard play-by-play, Dave Lapham and Tony Pike analysts; weekly shows (Bengals Line Mon, Game Plan Wed, Pep Rally Fri); Westwood One and SiriusXM pointers. Flagships are 700 WLW, ESPN 1530 and 102.7 WEBN under an iHeartMedia deal through 2028 (https://www.bengals.com/news/bengals-and-iheartmedia-cincinnati-announce-radio-broadcast-agreement-through-2028). | The live stream is in the app, not on the web page; no geo-restriction notes. |
| Uniform combination posts (e.g. https://www.bengals.com/news/bengals-uniform-combination-preseason-week-3-2026-philadelphia-eagles) | Weekly helmet/jersey/pants combo announcement with photos. 2026 themed games: Open In Orange (Sep 13), White Bengal (Nov 15), Stripe The Jungle (Dec 13), White Stripe (Dec 31) (https://www.si.com/nfl/bengals/onsi/cincinnati-bengals-announce-new-game-theme-slated-for-2026-nfl-season-01kxzxj760rk). | Only discoverable via the news feed. |
| Stadium / fan guide https://www.bengals.com/fans/fanguide , https://www.bengals.com/stadium/bagpolicy | Clear bag policy (12x6x12 clear bag plus 4.5x6.5 clutch), gates open 90 minutes before kickoff, cashless stadium, parking-pass lots, accessible drop-off. | Static. |
| Training camp hub https://www.bengals.com/team/training-camp/information-hub | Camp dates, open practices at Kettering Health Practice Fields (free, no ticket), Paycor night practice, parking lots, clear bag policy applies. | Announced each June. |

---

## 2. General NFL apps: what is standard, what annoys fans

### 2.1 Feature matrix

Legend: Y = present per listing/review, P = partial or paid, - = not found in sources.

| App | Live scores | Play-by-play | Box score | Standings | Schedule | News | Alerts | Where to watch | Win probability | Fantasy | Live video / audio | Ads / paywall |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| NFL app / NFL+ (https://nfl.com/apps , https://www.nfl.com/ways-to-watch/) | Y | Y | Y | Y | Y | Y | Y | Y (ZIP + provider "Ways to Watch") | - | links out | NFL+ $6.99/mo or $49.99-99.99/yr (base: live local and primetime on phone/tablet only, NFL Network, home/away radio); Premium $14.99/mo adds RedZone, replays, all-22 (sources conflict on exact prices: https://www.awfulannouncing.com/nfl/nfl-plus-network-redzone.html , https://recurdash.com/subscription-pricing/nfl-plus) | Login loops, "already subscribed" errors, Week 1 outages, crashes (https://www.profootballnetwork.com/fans-enraged-after-nfl-app-stops-working-week-1/ , https://heavy.com/sports/nfl/nfl-plus-issues-preseason-games/ , https://justuseapp.com/en/app/389781154/nfl/reviews) |
| ESPN (https://justuseapp.com/en/app/317469184/espn-live-sports-scores) | Y | Y (Gamecast) | Y | Y | Y | Y | Y | P (provider auth for streams) | Y (ESPN Analytics in-game win probability; https://www.espn.com/blog/statsinfo/post/_/id/113342/packers-vs-redskins-live-in-game-win-probability) | Y | ESPN+ / provider | Repeated pre-roll ads, 5-10 re-logins, slow launch, "content randomly scattered", notifications that do not open the item |
| Yahoo Sports (https://apps.apple.com/us/app/yahoo-sports-scores-news/id286058814) | Y | Y | Y | Y | Y | Y | Y (Live Activities) | Y (reviewer: shows broadcast station per game) | Y (description lists win probabilities) | Y | - | Laggy; some scores fail to load; "a little bit bloated" (Android Authority) |
| theScore (https://apps.apple.com/us/app/thescore-sports-news-scores/id285692706) | Y | Y | Y | Y | Y | Y | Y (very granular, noisy by default) | - | - | analysis only | - | Betting "Bet Mode" and odds everywhere; betting ad pinned at top; chat full of trolls; 4.8/869K ratings |
| CBS Sports | Y | Y | Y | Y | Y | Y | Y | P | - | Y | Paramount+ push | "Delays and inaccuracies"; nudges toward CBS broadcasts (https://scoutcast.ai/blog/best-sports-news-apps/) |
| Bleacher Report | P | - | - | - | - | Y (social-style) | Y | - | - | - | - | Feed-first, team streams; little hard data (roundups only) |
| FOX Sports (https://apple.co/32HwTMd) | Y | Y | Y | Y | Y | Y | Y | P (FOX One login) | - | - | FOX games with login | Logout glitches reported for FOX One (https://cordcuttersnews.com/fox-one-streaming-app-plagues-users-with-logout-glitches-heres-how-to-get-back-in/) |
| Sofascore (https://www.sofascore.com/news/nfl-highlights-arrive-on-sofascore) | Y | Y | Y | Y | Y | - | Y | - | - | - | NFL highlights via WSC Sports; draft tab | Free tier with ads |
| 365Scores | Y | Y (live tracker map) | Y | Y | Y | Y | Y | - | - | - | - | Flagged for intrusive ads (https://bettorsinsider.com/news/2024/03/05/best-sports-scores-apps-top-10-apps-ranked-for-2026/) |
| Apple Sports (iPhone only) | Y | Y | Y | Y | current week only | none | Y (Live Activities) | - | - | - | - | No ads; betting odds toggle; praised as "an app that does almost nothing... perfect" (https://slate.com/technology/2026/06/fifa-world-cup-apple-app-sports.html) |
| Plain Text Sports (web) | Y | Y | Y | Y | Y | none | none | - | - | - | - | No ads, no login, loads instantly (https://www.fastcompany.com/91490383/plain-text-websites) |

NFL Game Pass: now "NFL Game Pass International" (DAZN) for fans outside the US/Canada/China; in the US it has been folded into NFL+ (https://www.nfl.com/game-pass/learn-more).

### 2.2 What counts as "standard" in 2026

Every mainstream app has: live scores with possession/down-and-distance, play-by-play, box score, standings, team schedule, news, configurable push alerts, and team favorites. Win probability is standard on ESPN and Yahoo and increasingly expected. "Where to watch" is standard only at the network level (a FOX/CBS logo); only NFL.com's Ways to Watch (https://www.nfl.com/ways-to-watch/) asks "Where do you live?" plus your providers and then filters, and it still assumes "TV Provider" means you get all of CBS/FOX/NBC/ABC/ESPN/NFLN. The weekly 506 Sports coverage maps remain the fan-standard way to learn whether the Bengals are on your local CBS/FOX affiliate (https://awfulannouncing.com/nfl/tv-fox-cbs-coverage-maps.html , https://www.si.com/nfl/nfl-week-15-coverage-map-full-breakdown-of-cbs-fox-broadcasts).

### 2.3 What annoys fans (recurring across sources)

- Ads: pre-roll before every 30-second clip, pinned betting ads, ads that play even when the content fails.
- Logins and provider authentication loops; apps that bounce to a browser and lose state.
- Bloat and slowness: 200+ MB installs, white screens, multi-minute launches on game day when load is highest.
- Notification spam by default (theScore) or notifications that are late or dead links (ESPN, Bengals app).
- Betting content you cannot fully hide (theScore; Apple Sports at least has a toggle).
- Feed-first layouts that bury the score you opened the app for.
- Week-only or ET-only schedules; no time-zone control; no calendar sync in team apps.
- Poor desktop/tablet experiences (Apple Sports is iPhone-only; team apps are phone-first).

---

## 3. Game day: what fans look for

### 3.1 Before kickoff (timeline)

| When | What fans want | Source / notes |
|---|---|---|
| Wednesday-Friday | Official injury report with practice participation (DNP/Limited/Full) and Friday game status (Out / Doubtful / Questionable; "Probable" was abolished in 2016). | https://www.footballguys.com/article/2021-nfl-gameday-injury-expectations-week-11 , https://football.realgm.com/wiretap/37071/NFL-Removes-Probable-Designation-From-Injury-Reports , https://www.nfl.com/injuries/ |
| Game week | Uniform combination announcement (Bengals post one per game), themed game (Open In Orange, White Bengal, Stripe The Jungle, White Stripe). | bengals.com uniform posts, section 1.3 |
| Game week | Referee / crew assignment (Football Zebras publishes weekly; https://www.footballzebras.com/2025/12/week-15-referee-assignments-2025 ). TV crew (announcers) from the team's "how to watch" article. | Treat as nice-to-have; sources are third-party. |
| Game week | Where to watch: network, local affiliate, streaming (Paramount+ for CBS, FOX One, Peacock, Prime Video for TNF, ESPN for MNF, NFL+ on mobile), radio flagships (700 WLW / ESPN 1530 / 102.7 WEBN) and SiriusXM channels. Out-of-market fans need Sunday Ticket; primetime is national. | https://bengals.com/broadcast/watch , https://www.bengals.com/audio , https://heavy.com/sports/nfl/cincinnati-bengals/watch-bengals-without-cable/ |
| Game week | Weather at the venue (open-air Paycor Stadium; fans care about rain/wind/cold). Dec 13, 2026 vs KC was played in rain (https://www.wcpo.com/sports/football/bengals/bengals-bounce-back-defense-stuns-mahomes-in-rainy-win-over-chiefs). | Any weather API keyed to stadium coordinates. |
| Game week | Odds/spread and over/under. Widely shown (Bengals -3.5, O/U 55.5 at Carolina per https://bvmsports.com/2026/12/17/panthers-vs-bengals-preview-prediction-injuries-and-odds/). We may skip or make this opt-in; Apple Sports' toggle is the model. | Design decision. |
| Kickoff minus 90 min | Inactives list (officially released 90 minutes before kickoff). This is the single most-watched pregame moment because roughly half of "Questionable" players play. Gates and Bengals Radio pregame also open at T-90. | https://www.webmd.com/fitness-exercise/sports-medicine/nfl-injury-report-explainer , https://www.bengals.com/stadium/bagpolicy |
| Stadium-goers | Clear bag rules, gates at T-90, cashless, parking-pass lots, "Ruler of the Jungle" pregame ceremony. | https://www.bengals.com/fans/fanguide , https://www.bengals.com/history/ruler-of-the-jungle |

### 3.2 During the game

Fans expect: score, quarter and clock, possession, down and distance and ball-on, timeouts, red-zone indicator, scoring plays as they happen, drive chart/summary, team and player stat lines (Burrow passing line, Chase/Higgins targets, Chase Brown carries, sacks), win probability, and alerts for score changes, big plays, injuries and the two-minute warning. Yahoo adds Live Activities on the lock screen; theScore's granular player alerts are praised; ESPN's drive-by-drive win probability chart is the benchmark (sources in section 2.1). Out-of-town scores (AFC North and AFC playoff race) matter from November on.

### 3.3 After the game

Final score, scoring summary, player stats, highlights link (team apps link to bengals.com video; Sofascore embeds WSC highlights; NFL.com has the official highlights), updated division/conference standings and playoff picture, postgame press conferences, next opponent with kickoff and network, and the next-week injury-report cycle.

### 3.4 Bengals-specific traditions an app can nod to (without infringing)

- "Who Dey": the chant ("Who dey think gonna beat dem Bengals?") dates to the 1980s; commonly linked to Hudepohl's "Hu-Dey" beer (https://www.fox19.com/2022/01/27/where-did-who-dey-come-origins-bengals-signature-chant/ , https://www.citybeat.com/arts/uncovering-the-origins-of-the-cincinnati-bengals-who-dey-chant-12621521). Note: "WHO DEY" is a registered trademark of Cincinnati Bengals, Inc. for apparel and entertainment services (reg. 2976763 and 2738382, renewed 2025: https://markinton.com/trademark/who-dey-76323044 , https://trademarks.justia.com/owners/cincinnati-bengals-inc-2532052). Using the phrase descriptively in copy ("fans chant Who Dey") is ordinary nominative use; using it as our app's name or logo, or on merchandise, is not advisable.
- "The Jungle": the nickname for the home crowd/stadium since 1981 per Anthony Munoz ("In 1981, it became 'The Jungle'"), with Guns N' Roses "Welcome to the Jungle" played at Riverfront and later stadiums (https://www.bengals.com/news/forty-years-of-fan-connections-form-the-vines-of-bengals-jungle). "Ruler of the Jungle" pregame ceremony began 2021 (https://www.bengals.com/history/ruler-of-the-jungle). Do not embed or quote song lyrics; a tasteful nod is naming a section "Jungle" or a pregame checklist "Welcome to the stadium".
- Paycor Stadium: opened Aug 19, 2000 as Paul Brown Stadium; naming rights to Paycor from 2022 (https://en.wikipedia.org/wiki/Paycor_Stadium). Fans still say "PBS"; show both names in search/aliases.
- "The Bengals Growl" is the fight song (https://www.yahoo.com/entertainment/bengals-growl-bengals-fight-song-141004609.html) -- reference by name only.
- Era context: Joe Burrow (QB1 since 2020), Ja'Marr Chase (2024 receiving Triple Crown; 125 catches, 1,412 yards in 2025 per bengals.com), Tee Higgins, head coach Zac Taylor (since 2019), Super Bowl LVI appearance (Feb 2022). Themed games (section 1.3) and the "Stripe the Jungle" fan tradition are team marketing names; describe them, do not reproduce logos.
- Rivalries: Steelers, Ravens, Browns (AFC North), and the Chiefs postseason history (AFC Championship rematches).

---

## 4. Offseason: what fans follow January-August and the published dates

### 4.1 Offseason timeline and what fans track

| Phase | Typical timing | What fans want from an app |
|---|---|---|
| End of season / playoffs | Early Jan - mid Feb | Playoff picture, clinch scenarios, draft slot, coaching staff changes, pending free agents, cap space |
| Senior Bowl | Late Jan / early Feb | Prospect watch, Bengals staff coaching involvement |
| NFL Combine | Late Feb / early Mar | Prospect measurables, 40 times, who the Bengals meet with |
| Franchise tag window | Mid-Feb to early Mar | Tag deadline countdown, whether the team tags anyone |
| Legal tampering + new league year | Early-mid March | Signings/departures tracker, cap space, rumor filter |
| Pro days | March - early April | Local prospect visits |
| NFL Draft | Late April / early May | Pick order, live pick tracker, UDFA signings |
| Schedule release | Mid-May | Full schedule with calendar export the moment it drops |
| Rookie minicamp / OTAs / mandatory minicamp | May - mid June | Attendance news, who is holding in/out |
| Training camp | Late July | Report dates, open-practice schedule, parking, bag policy |
| Hall of Fame Game + preseason | Early-late August | Preseason TV network (local), who is playing |
| Roster cutdown | ~Aug 26-30 | 53-man roster, practice squad, waiver claims |

### 4.2 Dates already published

2026 (completed; useful for verifying the app's date logic):

- Senior Bowl 2026: played late Jan/early Feb 2026 in Mobile (https://www.seniorbowl.com/).
- Franchise/transition tag window: Feb 17 - Mar 3, 2026 (https://www.nfl.com/news/2026-national-football-league-important-dates).
- Combine: Feb 23 - Mar 2, 2026, Lucas Oil Stadium, Indianapolis.
- New league year and free agency: Mar 11, 2026, 4 p.m. ET.
- Draft: Apr 23-25, 2026, Pittsburgh (Acrisure Stadium); Round 1 Thu 8 p.m. ET (https://www.nfl.com/news/2026-nfl-draft-dates-times-location-how-to-watch-and-more). Bengals traded the No. 10 pick for Dexter Lawrence.
- Schedule release: May 14, 2026 (https://www.bengals.com/news/bengals-2026-nfl-schedule-release-date-confirmed-may-14).
- Bengals training camp: rookies Jul 25, veterans by Jul 28; first open practice Jul 29; Paycor night practice Aug 7 (https://bengals.com/news/bengals-2026-training-camp-schedule-announced , https://www.fox19.com/2026/07/29/bengals-training-camp-begins/).
- Hall of Fame Game: Thu Aug 6, 2026, Cardinals vs Panthers, Canton, NBC/Peacock (https://www.nbcsportsbayarea.com/news/sports/nfl/cardinals-panthers-pro-football-hall-of-fame-game-2026/).
- Bengals preseason: Aug 13 vs DET, Aug 22 vs CHI, Aug 28 at PHI (https://www.bengals.com/schedule/schedule-information-hub).
- Roster cut to 53: Aug 30, 2026, 6 p.m. ET; practice squad Aug 31 (https://www.nfl.com/news/2026-27-national-football-league-important-dates).
- Trade deadline: Nov 10, 2026, 4 p.m. ET.

2027 (published as of 2026-12-18, from https://www.nfl.com/news/2026-27-national-football-league-important-dates unless noted):

| Event | Date | Status |
|---|---|---|
| Week 18 | Jan 9-10, 2027 | Published |
| Wild Card / Divisional / Championship | Jan 16-18 / Jan 23-24 / Jan 31, 2027 | Published |
| Senior Bowl | Sat Jan 30, 2027, Hancock Whitney Stadium, Mobile, 1:30 p.m. CT (moved off the usual pre-Super-Bowl Saturday because of Mardi Gras) | Published (https://www.seniorbowl.com/gamecentral/ , https://www.aol.com/articles/2027-senior-bowl-changing-traditional-005253475.html) |
| Super Bowl LXI | Feb 14, 2027, SoFi Stadium, Inglewood | Published |
| Franchise/transition tag window | Feb 17 - Mar 3, 2027 (4 p.m. ET deadline) | Published |
| Scouting Combine | Mar 1-8, 2027, Indianapolis | Published |
| Negotiation window | Mar 9 (noon ET) - Mar 11 (3:59:59 p.m. ET), 2027 | Published |
| New league year / free agency / trading opens | Mar 11, 2027, 4 p.m. ET | Published |
| Annual League Meeting | Mar 21-24, 2027, Phoenix | Published |
| Offseason programs begin | Apr 5 (new HC) / Apr 19 (returning HC), 2027 | Published |
| NFL Draft | Apr 29 - May 1, 2027, Washington, D.C. (National Mall stage) | Published (https://www.nfl.com/news/nfl-announces-dates-for-2027-draft-in-washington-d-c) |
| Rookie development programs | May 17, 2027 | Published |
| Spring League Meeting | May 25-26, 2027, Las Colinas, TX | Published |
| Pro Bowl Games 2027 | - | Not announced |
| 2027 schedule release | - | Not announced (2026's was May 14) |
| 2027 OTAs / mandatory minicamp | - | Not announced (team-specific) |
| 2027 Bengals training camp | - | Not announced |
| 2027 Hall of Fame Game | - | Not announced |
| 2027 preseason weekends, roster cutdown date | - | Not announced |
| 2027 trade deadline | - | Not announced |
| 2028 Draft host | - | Not announced |

The app must render "not announced" for the blank rows and must not infer dates from prior-year patterns.

---

## 5. 2026 Bengals season context (for the report only; do not hard-code)

- Record and standing: 9-4 after a 30-20 home win over Kansas City on Dec 13, 2026 (Week 14); leads the AFC North by one game over Cleveland and Pittsburgh as of Dec 16 (https://fieldlevelmedia.com/nfl/division-leading-bengals-panthers-out-to-build-on-offensive-eruptions/ , https://www.foxsports.com/articles/nfl/burrow-bengals-hold-off-mahomes-chiefs-3020). A Yahoo preview listed 9-3 before the Dec 6 loss at Cleveland, so the loss-column discrepancy in search snippets is explained by timing.
- Head coach: Zac Taylor; executive VP of player personnel Duke Tobin.
- Quarterback: Joe Burrow leads the NFL in passing yards (3,759) and touchdown passes (30) with 7 interceptions through Week 14; listed limited in practice with a rib injury the week of Dec 16.
- Receivers: Ja'Marr Chase (125 catches, 1,412 yards in 2025 per https://www.bengals.com/news/boye-mafe-three-year-contract-signed-2026-free-agency), Tee Higgins; RB Chase Brown (80 yards on 17 carries vs KC); K Evan McPherson.
- Defense rebuilt in the 2026 offseason after ranking 31st in 2025: DE Boye Mafe (3 years, about $60M; leads NFL with 13.5 sacks: https://www.si.com/nfl/bengals/onsi/news/cincinnati-bengals-boost-pass-rush-in-free-agency-with-nfc-star-defender-boye-mafe-01kka40s202a), DT Dexter Lawrence (acquired from the Giants for the No. 10 overall pick, signed through 2028: https://www.bengals.com/news/dexter-lawrence-trade-giants-bengals-roster-update-2026 , https://www.nbcsports.com/nfl/profootballtalk/rumor-mill/news/dexter-lawrence-agrees-to-contract-extension-with-bengals), DT Jonathan Allen (2 years, about $25M: https://www.bengals.com/news/bengals-2026-free-agency-tracker), S Bryan Cook (3 years, $42.5M), DT B.J. Hill, S Jordan Battle.
- Remaining schedule: at Carolina Sun Dec 20, 1 p.m. ET, FOX; at Indianapolis Sat Dec 26 (reported 4:30 p.m. ET; bengals.com listed TBD at research time); vs Baltimore Thu Dec 31, 8:15 p.m. ET, Prime Video; Week 18 vs Cleveland, date/time TBD (https://www.bengals.com/schedule/schedule-information-hub). The season included the first Bengals game in Spain (at Atlanta, Madrid, Nov 8, 9:30 a.m. ET, NFL Network).

---

## 6. Opportunities to improve (gaps) and Top 10 ranking

### 6.1 Concrete gaps observed

1. No official calendar subscription: bengals.com has no ICS/add-to-calendar; fans rely on third-party feeds that may lag flex changes.
2. No "where to watch for my ZIP": the team page links out to NFL.com; coverage maps live in weekly blog posts; nothing combines local affiliate + streaming + radio + out-of-market options in one card.
3. Slow, heavy, ad-laden gameday tracking: the official app has 200+ MB installs, white screens, pre-roll ads, forced opt-ins; general apps bury scores under feeds and betting.
4. No time-zone selector: bengals.com and the app show Eastern only; out-of-market and overseas fans (Madrid game, military fans) convert by hand.
5. No offline schedule: team app needs network for everything; fans at the stadium with congested cell service lose even static info.
6. Poor desktop and tablet experience: Apple Sports is iPhone-only; team apps are phone-first; bengals.com is a media site, not a dashboard.
7. Scattered pregame info: inactives, injury report, uniform combo, weather, referee and TV crew live on five different sites.
8. Notification quality: late press-conference alerts, dead links, spam defaults; nobody offers a quiet "score + big plays only" preset.
9. Offseason countdown logic: apps show a generic countdown; nobody shows the next official milestone with "not announced" honesty and a cap/roster context.
10. Betting content cannot be hidden in most apps; Apple Sports' toggle is appreciated.
11. Radio listening friction: the stream exists only inside the official app and has reliability complaints; a fan-app cannot legally restream, but it can deep-link to the app, list affiliates by location, and show SiriusXM channel numbers.
12. Stadium-day checklist is scattered (bag policy, gates at T-90, cashless, parking lots, Ruler of the Jungle).
13. No accessibility story: font-size settings broken in the official app per reviews.

### 6.2 Top 10 opportunities ranked by fan value vs feasibility

| Rank | Opportunity | Fan value | Feasibility | Notes |
|---|---|---|---|---|
| 1 | Lightweight live game tracker (score, possession, down/distance, red zone, drive summary, scoring plays, win probability if a free source exists) with zero ads and no login | Very high | High (public score APIs such as ESPN's unofficial endpoints; must respect terms) | Direct answer to the top complaints about ESPN/NFL/team apps |
| 2 | "Where to watch" card per game: network + local affiliate by ZIP/DMA, streaming options, radio affiliates, SiriusXM, out-of-market path, with the user's time zone | Very high | Medium (affiliate mapping needs a maintained DMA table; coverage maps are third-party) | Nothing combines this today; link to NFL Ways to Watch and 506 Sports as sources |
| 3 | Calendar subscription (ICS) with flex/TBD handling and automatic updates, plus one-tap add for a single game | High | High | bengals.com has none; third-party feeds exist but are not team-aware |
| 4 | Offline-first schedule, roster and standings (PWA cache) with time-zone selector | High | High | Core PWA capability; solves stadium dead zones and ET-only pages |
| 5 | Pregame hub at T-90: inactives, Friday injury status, weather, uniform combo, referee, TV/radio crew, kickoff countdown | High | Medium (inactives/injury data from NFL.com pages or aggregated feeds; uniform combo from team posts) | Collapses five sources into one screen |
| 6 | Quiet notifications: opt-in presets ("final only", "scores + big plays", "injury/inactives only"), never forced | Medium-high | Medium (Web Push works on Android and iOS 16.4+ when installed to home screen) | Contrast with forced opt-in and spam |
| 7 | Offseason milestone tracker: next official date with countdown, "not announced" states, draft pick order, free-agency tracker links | Medium-high | High (hand-curated dates from NFL.com) | Keeps the app useful Jan-Aug |
| 8 | Desktop/tablet-grade layout (multi-column gameday dashboard, keyboard-friendly) | Medium | High | Nobody serves desktop fans well |
| 9 | Stadium-day checklist and gameday info (bag rules, gates at T-90, cashless, parking, pregame ceremony, Bengals Bars link) | Medium | High (static content, refreshed yearly) | Deep-link to official ticketing; never replicate tickets |
| 10 | Optional, off-by-default odds and a betting-free mode | Medium | High | Matches Apple Sports' approach; avoids gambling content by default |

Honorable mentions: accessibility (large type, high contrast, reduced motion), AFC North scoreboard, playoff-picture explainer, "last time these teams met" context, highlights deep-links to official sources rather than embedding video.

---

## 7. Imagery, assets and legal considerations for an unofficial app

### 7.1 Trademark considerations (not legal advice)

- Nominative fair use: US courts (Ninth Circuit, New Kids on the Block v. News America, 1992) allow using another's mark to refer to that party if (1) the product is not readily identifiable without the mark, (2) only as much of the mark as necessary is used (the words, not the logo or stylized font), and (3) nothing suggests sponsorship or endorsement (https://en.wikipedia.org/wiki/Nominative_use). A disclaimer is not legally required for nominative use but is "prudent" and helps on factor 3.
- Practical guidance for this app: use "Cincinnati Bengals" and "Bengals" in plain text to describe what the app tracks; do not use the team name as the app's brand name, do not use the leaping-tiger or "B" logos, the helmet stripe graphic, the wordmark, or official typography; show a persistent "Unofficial fan app. Not affiliated with or endorsed by the Cincinnati Bengals or the NFL" line on the home screen, about page and store listing. "WHO DEY" and "BENGALS" are registered marks of Cincinnati Bengals, Inc. (portfolio of roughly 46 US marks per https://trademarkdir.com/owner/cincinnati-bengals-inc), so neither should be the app name.
- NFL enforcement stance: the league and clubs actively police marks with cease-and-desist letters, marketplace takedowns and litigation; "unofficial" disclaimers do not ward off C&Ds when the use is commercial or logo-based (https://www.broadcastlawblog.com/?p=7153 , https://upcounsel.com/nfl-trademarks). Non-commercial fan use with no logos has historically been low risk; MLB has had team-named podcasts removed from iTunes by trademark complaint, showing that app stores side with rights holders first and ask questions later (https://secureyourtrademark.com/blog/mlb-cites-trademark-rights-removing-podcasts-itunes/). Apple developer-forum reports say App Review has rejected team names/logos in app names and suggested city names instead (https://developer.apple.com/forums/thread/718427). As a PWA we avoid store review, but the same logic applies to any future store listing: name the app something original (the project name "WhoDey Tracker" would itself collide with the WHO DEY mark; consider a neutral name) and keep team references descriptive.
- Also avoid: NFL shield, "Super Bowl" in promotions (use "the big game"), player likenesses in a way implying endorsement, and official photography.

### 7.2 Free photo licenses (terms as checked 2026-12-18)

| Source | License summary | Restrictions relevant to us |
|---|---|---|
| Unsplash (https://unsplash.com/license) | Free for commercial and non-commercial use, no permission or attribution required (credit appreciated) | Cannot sell images unmodified; cannot "compile images from Unsplash to replicate a similar or competing service" (https://help.unsplash.com/en/articles/2612331-why-can-t-i-compile-photos-from-unsplash-to-replicate-a-similar-or-competing-service). The license page itself says nothing about trademarks or identifiable people; Unsplash's help center treats brands/people as third-party rights the user must clear. Editorial-only labels appear on Unsplash+ content. Treat recognizable athletes, the stadium's branded signage and logos as requiring extra care. |
| Pexels (https://pexels.com/terms-of-service , https://help.pexels.com/hc/en-us/articles/360042332714-What-are-the-rules-for-using-Pexels-photos-or-videos) | Royalty-free use, modification allowed; attribution optional | Identifiable people may not be shown in a bad light or used to imply endorsement; no political use; acceptable-use policy updated Oct 20, 2026 bars AI uploads; API cannot be scraped for ML training. Third-party rights (people, logos, buildings) are not cleared. |
| Pixabay (https://pixabay.com/en/service/license/) | Content License (post-Jan 9, 2019 uploads) or CC0 (older) | Terms updated Oct 20, 2026; cannot sell standalone, no implied endorsement by depicted people/brands, no immoral/illegal use of recognizable people; depicted trademarks, publicity and privacy rights remain the user's responsibility. |
| Wikimedia Commons, Category:Paycor Stadium (https://commons.wikimedia.org/wiki/Category:Paycor_Stadium) | 33 files plus a Super Bowl LVI pep-rally subcategory; mixed licenses (CC BY, CC BY-SA, public domain); each file page states its license | Must attribute author and license and, for CC BY-SA, share adaptations alike. Useful files include "Paycor Stadium 2025.jpg", "Paul Brown Stadium 2022a/b.jpg", "Cincinnati at night 2022a/b.jpg", "Downtown Cincinnati, Ohio, USA Panorama Taken from Covington.jpg", "Roebling Bridge at night 2023b.jpg". Search both "Paycor" and "Paul Brown" names. Photos of player faces still carry publicity-right caution. |

Recommendation: prefer stadium exteriors, skyline, Roebling Bridge, and abstract orange/black textures; avoid photos where the helmet stripe, wordmark or logos are the subject; keep a credits page listing each Commons file's author and license.

### 7.3 Icon libraries (permissive licenses)

| Library | License | American-football icons (verified 2026-12-18) |
|---|---|---|
| Lucide (https://lucide.dev/license.md) | ISC | `football` (keywords "american", "nfl") is listed under the Lucide Lab set at https://lucide.dev/icons/lab/football ; a `football.svg` also resolves in the main repo's icons folder -- verify in your installed package version. Also `trophy`, `calendar`, `radio`, `map-pin`, `cloud-rain`. |
| Phosphor (https://phosphoricons.com) | MIT | `football` and `football-helmet` exist in phosphor-icons/core (regular weight SVGs resolve on GitHub). Six weights; good for a sports look. |
| Tabler (https://tabler.io/icons/icon/ball-american-football) | MIT | `ball-american-football` (outline since v1.39, filled v3.55), `scoreboard`, `play-football`, `rugby`. |
| Heroicons (https://heroicons.com) | MIT | No football icon; `trophy`, `calendar`, `bell`, `signal` only. |

All four allow commercial use and modification; keep the license notice in the app's credits (ISC/MIT require notice retention).

### 7.4 Fonts (Google Fonts, SIL Open Font License 1.1 unless noted)

| Font | Role | Notes |
|---|---|---|
| Oswald (https://fonts.google.com/specimen/Oswald) | Headlines, scores | Multiple weights, true lowercase; condensed gothic |
| Bebas Neue | All-caps display | Single weight; poster-style |
| Barlow Condensed | UI labels, tables, numerals | Full family, works for dashboards |
| Anton | Hero numbers | Single ultra-bold condensed weight |
| Teko | Scoreboard digits | Squared, compressed, "sports/tech" feel |
| Big Shoulders Display | Display alternative | Condensed American Gothic (City of Chicago origin) |
| Inter | Body text | OFL; pairs well with all of the above |

OFL permits embedding in web apps and commercial use; fonts may not be sold on their own and reserved font names must be respected when modifying (https://openfontlicense.org/ofl-fonts/ , https://en.wikipedia.org/wiki/Google_Fonts). Self-host the WOFF2 files for offline PWA use.

### 7.5 An original "tiger stripe" pattern (careful, non-legal assessment)

- Generic animal stripes are a common motif and cannot be owned by anyone; trade dress protection requires that a specific design be distinctive (inherently or through secondary meaning) and non-functional, and courts refuse to let one owner monopolize a broad aesthetic ("recognition alone does not make a broader aesthetic proprietary"; Adidas's three stripes do not cover all stripe arrangements) (https://www.thefashionlaw.com/?p=108010 , https://corporate.findlaw.com/intellectual-property/trade-dress-the-forgotten-trademark-right.html , https://en.wikipedia.org/wiki/Trade_dress).
- The Bengals' helmet stripes (introduced 1981, designed by Bruce Claypool for NFL Properties) are a nationally recognized source identifier for the team; the club lists helmet-related design marks in its USPTO portfolio and a design blog calls the stripe pattern a "secondary mark" (https://www.bengals.com/news/1981-96-first-stripes , https://trademarks.justia.com/owners/cincinnati-bengals-inc-125109). Whether the exact stripe arrangement is registered as trade dress could not be confirmed from the sources; assume the specific helmet/jersey stripe layout in orange-and-black is protectable through secondary meaning regardless.
- Practical line: an original, hand-drawn stripe texture used as a subtle background, in a different scale, direction and taper than the helmet, and not combined with the exact team orange (#FB4F14) plus black on a helmet or jersey silhouette, is low risk and consistent with how generic patterns are treated. Reproducing the helmet's stripe layout, placing stripes on a helmet or jersey shape, or using the stripes as the app icon moves toward trade-dress imitation and should be avoided. Keep the disclaimer visible, and consider a palette that reads "Cincinnati" (orange, black, river blue, skyline grays) without being a one-to-one copy of the uniform.

---

## Appendix: source list (primary)

- Official app: https://apps.apple.com/us/app/id492570103 ; https://play.google.com/store/apps/details?id=com.yinzcam.nfl.bengals ; https://justuseapp.com/en/app/492570103/cincinnati-bengals/reviews
- bengals.com: https://www.bengals.com/schedule/schedule-information-hub ; https://bengals.com/broadcast/watch ; https://www.bengals.com/audio ; https://www.bengals.com/tickets/mobileticket ; https://www.bengals.com/fans/fanguide ; https://www.bengals.com/stadium/bagpolicy ; https://www.bengals.com/team/training-camp/information-hub
- NFL dates: https://www.nfl.com/news/2026-national-football-league-important-dates ; https://www.nfl.com/news/2026-27-national-football-league-important-dates ; https://www.nfl.com/news/nfl-announces-dates-for-2027-draft-in-washington-d-c ; https://www.seniorbowl.com/gamecentral/
- NFL viewing tools: https://www.nfl.com/ways-to-watch/ ; https://awfulannouncing.com/nfl/tv-fox-cbs-coverage-maps.html
- Season context: https://fieldlevelmedia.com/nfl/division-leading-bengals-panthers-out-to-build-on-offensive-eruptions/ ; https://www.foxsports.com/articles/nfl/burrow-bengals-hold-off-mahomes-chiefs-3020 ; https://www.bengals.com/news/dexter-lawrence-trade-giants-bengals-roster-update-2026 ; https://www.bengals.com/news/bengals-2026-free-agency-tracker
- Competitor apps: https://justuseapp.com/en/app/317469184/espn-live-sports-scores ; https://apps.apple.com/us/app/thescore-sports-news-scores/id285692706 ; https://apps.apple.com/us/app/yahoo-sports-scores-news/id286058814 ; https://slate.com/technology/2026/06/fifa-world-cup-apple-app-sports.html ; https://scoutcast.ai/blog/best-sports-news-apps/
- Legal/licensing: https://en.wikipedia.org/wiki/Nominative_use ; https://unsplash.com/license ; https://pexels.com/terms-of-service ; https://pixabay.com/en/service/license/ ; https://commons.wikimedia.org/wiki/Category:Paycor_Stadium ; https://lucide.dev/license.md ; https://tabler.io/icons/icon/ball-american-football ; https://openfontlicense.org/ofl-fonts/ ; https://www.thefashionlaw.com/?p=108010
