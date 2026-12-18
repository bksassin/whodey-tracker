# Stack and Hosting Research — Who Dey Tracker

**Status:** research, 2026-12-18. All limits below were checked against vendor pages on this date; free tiers change often, so re-verify before relying on any ceiling. Package versions are from the npm registry `latest` tag on 2026-12-17.

**Project constraints recap:** $0 recurring, no ads, no required user accounts, no secrets in frontend code, installable PWA (iOS/Android/desktop), offline access to the last cached schedule, optional push later.

---

## 1. Free hosting and serverless comparison

### 1.1 Comparison table (current free-tier numbers, cited)

| Platform | Static hosting | Serverless / edge compute | Scheduled jobs | Storage | Watch-outs | Source |
|---|---|---|---|---|---|---|
| **Cloudflare Workers + Static Assets** (recommended) | "Requests to static assets are free and unlimited." 20,000 files per Worker version, 25 MiB per file. | Workers Free: **100,000 requests/day** (resets 00:00 UTC, Error 1027 after), **10 ms CPU per invocation**, 128 MB memory, 50 subrequests/request, 100 Workers/account. Workers Builds (git-connected CI): **3,000 build-minutes/month**, 1 concurrent, 20-min timeout. | Cron Triggers: **5 per account** on Free; cron syntax supports 1-minute granularity. | KV: 100,000 reads/day, 1,000 writes/day, 1,000 deletes/day, 1,000 lists/day, 1 GB. D1: 5 M rows read/day, 100 K rows written/day, 5 GB total, 10 DBs (daily limits enforced since 2026-09-01). Durable Objects: 100 K requests/day, 13,000 GB-s/day, SQLite-backed only. R2: 10 GB, 1 M Class A ops/month, 10 M Class B ops/month, free egress. | `run_worker_first` routes return **429** when the daily cap is hit (no fallback to assets). Legacy Cache API is a no-op on `*.workers.dev` (custom domain only). KV writes/day is small. | [Workers limits](https://developers.cloudflare.com/workers/platform/limits/), [Static assets billing](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/), [Builds limits](https://developers.cloudflare.com/workers/ci-cd/builds/limits-and-pricing/), [KV limits](https://developers.cloudflare.com/kv/platform/limits), [D1 limits](https://developers.cloudflare.com/d1/platform/limits), [D1 enforcement changelog](https://developers.cloudflare.com/changelog/post/2026-09-01-d1-free-tier-limit-enforcement/), [DO pricing](https://developers.cloudflare.com/durable-objects/platform/pricing), [R2 pricing](https://developers.cloudflare.com/r2/pricing), [Cron Triggers](https://developers.cloudflare.com/workers/configuration/cron-triggers/), [Cache API](https://developers.cloudflare.com/workers/runtime-apis/cache/) |
| **Cloudflare Pages** (legacy path) | 500 builds/month, 1 concurrent, 20,000 files/site, 100 projects. Static asset requests free and unlimited. | Pages Functions are billed as Workers and **count toward the same 100,000/day** Free quota. | Via a separate Worker. | Same bindings. | Cloudflare now steers new projects to Workers + Static Assets; Pages still works but gets no new features. | [Pages limits](https://developers.cloudflare.com/pages/platform/limits), [Pages Functions pricing](https://developers.cloudflare.com/pages/functions/pricing/), [Migrate Pages to Workers](https://developers.cloudflare.com/workers/static-assets/migrate-from-pages/) |
| **Vercel Hobby** | Fast Data Transfer first 100 GB/month, CDN requests first 1,000,000/month, 100 deployments/day, 200 projects. | Function invocations first 1,000,000/month, Active CPU 4 CPU-hrs, Provisioned Memory 360 GB-hrs, max duration 300 s. | Cron jobs: up to 100 per project but **once per day only** on Hobby; precision "per-hour (±59 min)". | Blob. | Exceed a limit and the feature is paused until 30 days pass; a paused Hobby team does not resume on its own. **Terms:** "Hobby teams are restricted to non-commercial personal use only. All commercial usage of the platform requires either a Pro or Enterprise plan." (Fair Use Guidelines) and "You shall only use the Services under a Hobby plan for your personal or non-commercial use." (Terms of Service). A free, ad-free fan app is non-commercial, but Vercel is the arbiter. | [Hobby plan](https://vercel.com/docs/plans/hobby) (updated 2026-11-12), [Fair use guidelines](https://vercel.com/docs/limits/fair-use-guidelines) (updated 2026-12-15), [Cron usage](https://vercel.com/docs/cron-jobs/usage-and-pricing), [Terms](https://vercel.com/terms) |
| **Netlify Free** (credit-based since 2025-09-04) | **300 credits/month, hard limit, no recharge.** 1 GB bandwidth = 20 credits (so ~15 GB/month max); 10,000 web requests = 2 credits; **1 production deployment = 15 credits** (20 deploys burns the whole month). | Functions compute (serverless, scheduled, background): 1 GB-hour = 10 credits. | Scheduled functions draw from the same credit pool. | Blobs (credited). | The deploy charge alone makes this a poor fit for a CI-driven project. Legacy accounts keep the old 100 GB / 125 K invocations plan. | [Credit-based plans](https://docs.netlify.com/manage/billing/billing-for-credit-based-plans/credit-based-pricing-plans/) |
| **GitHub Pages** | Static only. Soft limits: 100 GB bandwidth/month, 10 builds/hour, 1 GB recommended repo size. | None. | Via GitHub Actions. | Repo only. | "not intended for or allowed to be used as a free web-hosting service to run your online business" and excludes sites "primarily directed at either facilitating commercial transactions" — a free fan app is fine. No custom headers (no `Service-Worker-Allowed`, no CSP headers, no cache-control tuning), which hurts PWAs. | [Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) |
| **GitHub Actions** | — | "Runner usage in public repositories will remain free" (standard runners). Private repos: 2,000 minutes/month on Free. Hosted-runner prices cut up to 39% on 2026-01-01; the planned $0.002/min self-hosted charge was postponed. | `schedule`: "The shortest interval you can run scheduled workflows is once every 5 minutes." "can be delayed during periods of high loads"; queued jobs may be dropped; "scheduled workflows are automatically disabled when no repository activity has occurred in 60 days" (public repos); only runs on the default branch. | Actions cache 10 GB/repo. | Delays of minutes to an hour at the top of the hour are routine; not a live-data mechanism. | [Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions), [Pricing changelog](https://blog.github.com/changelog/2025-12-16-coming-soon-simpler-pricing-and-a-better-experience-for-github-actions/), [schedule event](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows) |
| **Deno Deploy** | Free: 1 M requests/month, 20 GiB egress, 10 hr active CPU, 1 GiB KV, 5 custom domains. | Same. | Cron available. | KV. | **Do not use.** The pricing page itself states "Deno Deploy will be sunset in April 2027" following Cloudflare's acquisition of Deno (announced 2026-10-09). | [Deno Deploy pricing](https://deno.com/deploy/pricing), [coverage](https://byteiota.com/cloudflare-acquires-deno-deploy-shuts-down-in-april-2027/) |
| **Fly.io** | Not a static host. | A new Free plan (2026-11-23) gives "$5 of usage every month"; beyond that you move to Pay As You Go ("Nothing gets shut off" — i.e. you get billed). Before that date there was no free tier for new orgs. | — | Volumes (credited). | Requires a card for overage; a VM is the wrong shape for this app. | [Fly changelog](https://fly.io/changelog/introducing-the-free-plan.md), [Discontinued plans](https://fly.io/docs/about/discontinued-plans/) |
| **Render** | Static sites "are free to deploy", drawing from monthly bandwidth/build allowances shown only in the dashboard. | Free web service "spins down... 15 minutes without receiving any inbound traffic"; 750 instance-hours/month per workspace. Cold start of tens of seconds on first request. | Cron jobs are a paid service type. | — | Cold starts make the API unusable on game day. | [Render free docs](https://render.com/docs/free) |

### 1.2 Recommendation: Cloudflare Workers with Static Assets (one Worker, one `workers.dev` origin)

Why this and not the others:

1. **Static asset requests are free and unlimited** on the Free plan, so the SPA, the service worker, fonts, and any JSON snapshots we deploy as assets have no request ceiling. Only requests routed to Worker code (`/api/*` via `run_worker_first`) consume the 100 K/day budget.
2. **Same origin for app and API.** Serving `/api/*` from the same Worker that serves the SPA removes CORS and preflights entirely, and lets the service worker cache API responses with Workbox without opaque-response problems.
3. **Secrets stay server-side** (`wrangler secret put`), never in the bundle. Today there are no secrets (ESPN's endpoints are unauthenticated), but VAPID private keys for push later will need this.
4. **Free Cron Triggers (5/account, 1-minute granularity)** can regenerate the season `.ics`, standings and news snapshots into KV without GitHub Actions' 5-minute floor and delays.
5. **No "non-commercial" clause to argue about** and no credit pool that a deploy drains (Netlify's 15 credits per production deploy would be exhausted by a normal CI cadence).
6. **Deno Deploy is being sunset**, Fly/Render are VM-shaped and cold-start or bill, and GitHub Pages cannot set response headers.

What to be careful about on Cloudflare Free:

- **Do not route live polling through the Worker by default** (see request math in Section 2.4). 100 K/day is roughly 150 fans polling every 20 s for a full game.
- **The legacy Cache API (`caches.default`) does nothing on `*.workers.dev`** — "Workers deployed to custom domains have access to functional cache operations." A custom domain means buying a domain (~$10/yr, a recurring cost the constraints rule out unless the owner already has one). Use in-isolate memory plus KV for coalescing instead; see Section 2.2.
- **The newer "Workers Cache" feature** (`[cache] enabled = true`) does work on `workers.dev` and collapses concurrent requests, but its docs say "All requests are billed at the standard Workers request rate, including static asset requests". On the Free plan that likely means asset requests would start counting against 100 K/day. Leave it off until Cloudflare clarifies Free-plan behavior; verify at [Workers Cache](https://developers.cloudflare.com/workers/cache/).
- **KV writes are 1,000/day.** A 30-second live snapshot for 3.5 h is 420 writes, plus hourly snapshots; budget it, and never write KV per client request.
- **When the daily cap is hit, `/api/*` returns 429** instead of falling back to assets; the client must treat 429 as "switch to direct upstream / cached data", not as an error page.

---

## 2. Architecture options

### 2.1 Upstream reality check (measured 2026-12-18 with `curl -H "Origin: https://example.com"`)

| Endpoint | CORS | Cache-Control | gzip size |
|---|---|---|---|
| `site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard` | `Access-Control-Allow-Origin: *` | `max-age=7` | ~24 KB (288 KB raw) |
| `site.api.espn.com/.../nfl/teams/cin/schedule` | `*` | `max-age=3` | — |
| `site.api.espn.com/.../nfl/summary?event=ID` | `*` | `max-age=5` | ~59 KB |
| `sports.core.api.espn.com/v2/.../events/ID/competitions/ID/status` | `*` | `max-age=10, stale-while-revalidate=7200` | **~0.24 KB** |
| `sports.core.api.espn.com/v2/.../events/ID/competitions/ID/situation` (down, distance, possession, red zone) | `*` | `max-age=10, stale-while-revalidate=7200` | **~0.22 KB** |
| `site.api.espn.com/apis/v2/sports/football/nfl/standings` | `*` | `max-age=54` | ~9 KB |
| `site.api.espn.com/.../nfl/news?team=cin` | `*` | `max-age=1` | ~8 KB |
| `site.api.espn.com/.../nfl/teams/cin` | **no ACAO header** | `max-age=179` | ~2.8 KB |
| `www.espn.com/espn/rss/nfl/news` (RSS) | `*` | `max-age=300` | — |
| `www.bengals.com/rss/news` (RSS) | `*` | `max-age=5` | — |

Takeaways: the live-game endpoints we care about are CORS-open and tiny (`status` + `situation` ≈ 0.5 KB per poll), so browsers can poll them directly. At least one endpoint (`teams/cin`) lacks CORS, so a proxy is still needed for some data. These are unofficial, undocumented endpoints; CORS could disappear at any time, which is why the proxy must exist as a switchable fallback.

### 2.2 Options

**Option A — Pure static SPA, browser calls upstream directly**

- Pros: zero server cost and zero request ceiling on our side; the lowest latency; simplest ops; works on any static host.
- Cons: entirely dependent on upstream CORS and schema stability; no place for secrets; every fan hits ESPN individually (not our bill, but it is the behavior most likely to get an unofficial API fenced off); cannot proxy the few endpoints without CORS; large payloads (24 KB per scoreboard poll) go to every phone.
- Cost ceiling: $0, unbounded users.

**Option B — Static SPA + edge Worker proxy with cache (per-URL TTLs, stale-while-revalidate, ETag)**

- Pros: coalesces upstream traffic (one upstream fetch per TTL per isolate instead of one per fan), normalizes 288 KB ESPN payloads into ~2–5 KB app-shaped JSON (validated with zod on the server), adds `ETag`/`304` so repeat polls cost ~200 bytes, can proxy non-CORS endpoints and RSS, is the home for secrets and for push later.
- Cons: **every client poll is a Worker request** against 100 K/day; on `workers.dev` the Cache API is a no-op so coalescing has to be in-isolate memory (per isolate, per colo; not shared) plus KV (100 K reads/day — the same ceiling again). Single point of failure when the cap is hit (429).
- Cost ceiling: $0 up to ~100 K Worker requests/day; the next step is Workers Paid at $5/month (not allowed by constraints).

**Option C — Scheduled snapshot pipeline (cron writes JSON to static hosting)**

- Pros: reads are static-asset requests, which are free and unlimited; survives upstream outages (last good snapshot stays up); payloads are small and app-shaped; secrets never touch the browser; trivially cacheable by the service worker.
- Cons: GitHub Actions cron floor is 5 minutes, routinely delayed, dropped under load, disabled after 60 days of inactivity in public repos; committing snapshots every 5 minutes bloats git history (288 commits/day). Cloudflare Cron Triggers improve this (1-minute granularity, no commits, write to KV) but KV reads still cost a Worker request per client. Not suitable for anything "live".
- Cost ceiling: $0; unbounded readers; writer bounded by 3,000 Workers Builds minutes/month (if redeploying assets) or 1,000 KV writes/day (if writing KV).

### 2.3 Recommendation: Hybrid "A for live, C for slow data, B as the narrow fallback"

```
                 ┌──────────────────────────────────────────────────┐
                 │  Cloudflare Worker (one project, one origin)      │
 Browser (PWA)   │                                                  │
   │             │  /            static assets (free, unlimited)    │
   │── GET /  ───┼─►  index.html, JS, CSS, fonts, manifest, sw.js   │
   │             │   /data/*.json  (schedule, standings, news,      │
   │             │        season.ics — rebuilt by CI or cron)       │
   │             │                                                  │
   │── GET /api/* ─►  run_worker_first ["/api/*"]  (counted)        │
   │             │    Hono router: proxy + normalize + ETag,        │
   │             │    in-isolate memory cache, KV for cron snapshots│
   │             │    cron: */1 * * * * (game window) → KV          │
   │             └──────────────────────────────────────────────────┘
   │
   └── GET sports.core.api.espn.com/.../status|situation  (direct, CORS *,
          ~0.5 KB/poll, only while a Bengals game is live and tab visible)
```

- **Live game (A):** the browser polls ESPN `status` + `situation` directly every 20 s while live and visible. A remote feature flag in `/data/config.json` (`live.source: "direct" | "proxy"`) lets us flip to the Worker (`/api/live`) if CORS or the schema breaks, without a redeploy of the app shell.
- **Slow data (C):** schedule, standings, team news, the season `.ics`, and the normalized "next game" card are JSON files produced on a schedule: GitHub Actions every 30 min (upstream changes rarely) deploying assets via `wrangler deploy`, or a Cron Trigger writing KV every N minutes during game windows. Start with Actions + static assets (zero Worker requests on read); move to cron + KV only if freshness demands it.
- **Proxy (B), narrow:** `/api/*` exists for non-CORS endpoints, RSS normalization, the webcal `.ics` endpoint, and the live fallback. It carries per-route TTLs (`status` 10 s, `news` 5 min, `standings` 10 min), in-isolate memory coalescing, `ETag` with `If-None-Match` → 304, and `Cache-Control: public, max-age=N, stale-while-revalidate=M` so the service worker and browser cache can serve stale while revalidating.

### 2.4 Request-volume math (game day, 3.5 h live window, 20-second polling)

Assumptions: live window 12,600 s → **630 polls per fully engaged user per game**; 2 small upstream requests per poll when direct (`status` + `situation`), 1 Worker request per poll when proxied; ~10 non-live requests per user per day.

| Daily users | Polls/day (all via Worker) | % of Workers Free 100 K/day | Survives? | Same traffic direct to ESPN (our cost) |
|---|---|---|---|---|
| 100 | 63,000 + 1,000 | 64% | Yes, but one busy overtime game or a second game window (TNF + SNF week) breaks it | $0, 0 Worker requests |
| 1,000 | 630,000 + 10,000 | 640% | **No** — cap reached ~33 minutes into the game, then 429s | $0 |
| 10,000 | 6,300,000 + 100,000 | 6,400% | **No** — cap reached in ~3 minutes | $0 |

Mitigations and what they buy:

1. **Poll upstream directly for live data (chosen).** Worker requests for live drop to zero. User bandwidth per game ≈ 630 × 0.5 KB ≈ 0.3 MB; the ESPN `max-age=10, stale-while-revalidate=7200` headers mean the browser HTTP cache itself absorbs some polls.
2. **Stop polling when the tab is hidden.** TanStack Query's `refetchIntervalInBackground` defaults to `false` ("If set to true, the query will continue to refetch while their tab/window is in the background") and `refetchOnWindowFocus` defaults to `true`, so a hidden tab stops polling and catches up on focus for free. Real-world engaged time is well under 3.5 h; expect 30–50% of the theoretical polls.
3. **Adaptive interval:** 20 s only while the clock is running; 15 s in the red zone or under 2 minutes (the `situation` payload tells us); 60 s at halftime, between quarters, and in pregame; 5 min after final; 0 when no Bengals game is within ±4 h of now (the schedule snapshot tells us).
4. **Edge coalescing when proxied:** in-isolate memory cache keyed by URL with TTL = upstream `max-age` means each isolate makes at most one upstream fetch per TTL regardless of client count. This bounds upstream load (polite to ESPN) but does **not** reduce our Worker request count — only (1) and (2) do that.
5. **ETag/304 and tiny payloads** reduce bytes, not request counts.
6. **Client-side circuit breaker:** on 429 or 5xx from `/api/*`, back off exponentially and flip to direct mode; on CORS failure in direct mode, flip to proxy mode. Never show an error for a transient failure; show the last snapshot with an "updated N s ago" stamp.
7. **If we ever outgrow this:** R2 public bucket written by a cron Worker (Class B reads 10 M/month free, egress free) behind a custom domain with Cloudflare cache in front. `r2.dev` alone is "rate-limited and should only be used for development purposes", so this path requires a domain. Also KV reads are 100 K/day, so KV-per-client-request is never the answer.

**Ceiling statement:** with live polling direct and everything else static, the Worker budget is consumed only by the fallback proxy and `/api/ics`; 100 K/day comfortably covers tens of thousands of daily users. If the direct path breaks and everything falls back to the proxy, the ceiling is ~150 fully engaged pollers per game at 20 s (≈300–400 real users with visibility-aware, adaptive polling).

---

## 3. Recommended frontend stack (versions from npm `latest`, 2026-12-17)

| Area | Choice | Version | Why |
|---|---|---|---|
| Build | **Vite** | 8.4.4 | Vite 8 (stable 2026-03-12) uses Rolldown as the single Rust bundler; 8.1 (June 2026) fixed upgrade regressions. Fast builds in CI, first-class PWA plugin, Cloudflare plugin. [Vite 8 announcement](https://vite.dev/blog/announcing-vite8) |
| UI | **React** + react-dom | 19.3.1 | React 19.3 (2026-09-09). Actions, `use`, `useOptimistic`, and the ecosystem (TanStack, Testing Library, MSW) all target it. [React 19.3](https://react.dev/blog/2026/09/09/react-19-3) |
| Language | **TypeScript** | 7.1.2 (Go-native) | TS 7.0 shipped 2026-07-08 as the native port ("10x faster"); 7.1 restored the programmatic API that typescript-eslint needs. Pin `^7.1`; keep `typescript@6` as a documented fallback if any tool in CI chokes. [TS 7.0](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/) |
| Styling | **Tailwind CSS** via `@tailwindcss/vite` | 4.3.5 | v4's CSS-first config, `@theme` tokens for the Bengals palette, container queries and `light-dark()` without plugins; tiny output. |
| Server state | **TanStack Query** | 5.108.8 | `refetchInterval` with `refetchIntervalInBackground: false` (default), `refetchOnWindowFocus` (default true), `staleTime`/`gcTime`, `placeholderData: keepPreviousData` for seamless week switching, and a persister (`@tanstack/query-persist-client-core` + IndexedDB) for "last known schedule" offline. [useQuery reference](https://tanstack.com/query/v5/docs/framework/react/reference/useQuery) |
| Router | **TanStack Router** | 1.171.0 | Type-safe search params (week, team, settings deep links), built-in route-level code splitting and loader prefetch on hover/touchstart, and it pairs with TanStack Query's `ensureQueryData` in loaders. React Router 8 (2026-06-17, yearly majors, middleware always on, requires React 19.2.7+ and Vite 7+) is fine but its SSR/framework-mode gravity is wasted on a static SPA. [React Router v8](https://remix.run/blog/react-router-v8) |
| PWA | **vite-plugin-pwa** (Workbox 7.4.1) | 2.0.0 | v2.0.0 (2026-10-03); Vite 8 peer support landed in 1.3.0. `registerType: 'prompt'` with `workbox-window` for a "New version — reload" toast; `@vite-pwa/assets-generator` for icons, maskable icons and iOS splash screens. [Releases](https://github.com/vite-pwa/vite-plugin-pwa/releases) |
| Client settings | **Zustand** with `persist` middleware | 5.1.0 | ~1 KB; favorites, units, notification prefs, theme in localStorage. Plain context would re-render the tree on every settings write; Zustand selectors do not. |
| Validation | **Zod** (`zod/mini` on the client) | 4.6.7 | Validate every upstream payload at the Worker boundary and every `/data/*.json` on the client; shared schemas in `packages/shared`. `zod/mini` keeps client bundle cost to a few KB. |
| Dates | **Native `Intl.DateTimeFormat` with `timeZone: 'America/New_York'`** and `Date`/epoch ms | — | Temporal is shipped in Chrome 144+ and Firefox 139+ but **not in stable Safari** (caniuse lists iOS Safari through 26.5 as unsupported), and `temporal-polyfill` 1.0.9 is a large add for a schedule app. All game times come from upstream as ISO UTC; we only format. Keep one `formatKickoff(date, tz)` helper and unit-test DST edges. Revisit Temporal when Safari ships it. [caniuse Temporal](https://caniuse.com/temporal) |
| Tests | **Vitest** 5.1.2, **@testing-library/react** 16.3.3, **Playwright** 1.66.1, **MSW** 3.0.11 | — | MSW runs the same handlers in Vitest (node) and in the browser, so a recorded ESPN game (pregame → red zone → final) becomes a replayable fixture for Playwright and for a `?sim=2026-wk15` dev mode. |
| Worker | **Hono** on Workers, **wrangler** 4.176.0, `@cloudflare/vite-plugin` 2.2.0 | 5.0.3 | Hono is ~14 KB, typed routes, `etag()` and `cache()` middleware, same code runs in Vitest via `@cloudflare/vitest-pool-workers`. |
| Calendar | **ics** | 3.13.3 | Client-side `.ics` generation (see Section 5). |
| Fonts | **@fontsource-variable/inter** (or one display face) | 5.3.2 | OFL-1.1, self-hosted, subset to `latin` only. |
| QA | **@lhci/cli** 0.18.0, **@axe-core/playwright** 4.14.1 | — | Section 7. |

### Alternatives considered

- **Next.js** — SSR/RSC machinery and Vercel-shaped defaults bring nothing to a static, installable SPA that polls public JSON; static export loses most of its features and the Hobby-plan terms are an unnecessary dependency. Rejected.
- **SvelteKit** — excellent bundle sizes and a good Cloudflare adapter; rejected only because React's ecosystem for this exact job (TanStack Query/Router, Testing Library, MSW, vite-plugin-pwa docs) is deeper and the author's React fluency matters more than ~30 KB.
- **Astro + islands** — ideal for content sites; this app is almost entirely one interactive island (live game + schedule) so islands buy little and complicate the service worker story.
- **Preact + preact/compat** — ~4 KB vs React's ~45 KB gz. Worth it only if the 200 KB budget is blown. Keep the door open: no React-only APIs that compat lacks (avoid React Server Components and `use` with promises in render), so a swap is a one-line alias in Vite.
- **Solid** — smallest and fastest, but TanStack Router/Query bindings and testing tooling are less mature; the team-size argument wins for React.

---

## 4. PWA capability reality check (December 2026)

### iOS / iPadOS Safari (Home Screen web apps)

- **Web Push:** available since iOS/iPadOS 16.4 **only for apps added to the Home Screen**, and only after a user gesture triggers `Notification.requestPermission()`. An open Safari tab cannot subscribe. **Declarative Web Push** (no service worker needed to display) arrived in iOS 18.4 (March 2025) and macOS Safari 18.5; Chrome/Edge/Firefox do not support it, so keep the classic service-worker `push` handler and send both formats. [Meet Declarative Web Push](https://webkit.org/blog/16535/meet-declarative-web-push/), [Safari 18.4 features](https://webkit.org/blog/16574/digital-credentials-api/)
- **Badging API:** `navigator.setAppBadge()` works for Home Screen apps since 16.4; good for "game in progress" / unread news counts.
- **Background Sync / Periodic Background Sync:** not supported in WebKit. There is no way to refresh the schedule in the background on iOS except Declarative Web Push's `app-badge`/silent updates when the user has opted into push. Design for "refresh on open".
- **Service worker lifetime:** workers are terminated when idle (seconds, not minutes); never rely on in-memory state in the SW. Apple states web apps "never require service workers" but they "can significantly improve the user experience" — ours is needed for offline schedule + push.
- **Storage eviction (ITP 7-day cap):** WebKit deletes "all of a website's script-writable storage after seven days of Safari use without user interaction on the site" (IndexedDB, localStorage, Cache, SW registrations). But "Web applications added to the home screen are not part of Safari and thus have their own counter of days of use", which resets on use; WebKit says deletion of first-party data in installed apps is not expected and would be a bug. Practical rule: installed = safe; a Safari-tab user who does not return for a week may lose cached data, and the app must rebuild gracefully from `/data/*.json`. [WebKit: Full Third-Party Cookie Blocking and More](https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/)
- **Install flow:** no `beforeinstallprompt` in Safari; it is Share → "Add to Home Screen" (a developer forum request to add a prompt exists but has not shipped). iOS 26 changed behavior so that **any site added to the Home Screen opens as a web app by default**, which is good for us (no manifest required for standalone), but the flow reportedly takes more taps than before. Ship an in-app "How to install" sheet with iOS-specific steps. [heise on iOS 26 behavior](https://heise.de/-10749652)
- **Safari 26.x:** no new Home Screen web app capabilities beyond the above; 26.6 fixed SW registrations with missing imported scripts not being unregistered. [WebKit Features in Safari 26.0](https://webkit.org/blog/17333/webkit-features-in-safari-26-0/)

### Android Chrome

- Install criteria: HTTPS, a manifest with `name`/`short_name`, `start_url`, `display` in {`standalone`, `minimal-ui`, `fullscreen`, `window-controls-overlay`}, icons incl. 192×192 and 512×512, plus engagement heuristics (≥30 s on page and a tap). Chrome fires `beforeinstallprompt`; we capture it and show our own "Install" button. Chrome mints a **WebAPK** on install (updates when the manifest changes). Adding `screenshots` (at least one, form_factor `narrow`) and `description` unlocks the richer bottom-sheet install UI. [Install criteria](https://web.dev/articles/install-criteria), [WebAPKs](https://web.dev/articles/webapks), [Richer install UI](https://developer.chrome.com/blog/richer-pwa-installation)
- Web Push, Badging, and Periodic Background Sync all work; Push requires a user gesture for permission.

### Desktop Chrome / Edge

- Same manifest criteria; install from the omnibox icon or our `beforeinstallprompt` button; `screenshots` with `form_factor: "wide"` enable the richer dialog (Chrome 108+). Push works when the browser is running.

### Lighthouse note

Lighthouse 12 (May 2024) **removed the PWA category**. Individual audits (`installable-manifest`, `maskable-icon`, `splash-screen`, `themed-omnibox`) can still be run with `--only-audits`. Use Chrome DevTools → Application → Manifest "Installability" as the authoritative check. [Lighthouse releases](https://github.com/GoogleChrome/lighthouse/releases)

### "Add to Home Screen" checklist

Manifest (`manifest.webmanifest`, generated by vite-plugin-pwa):

- `name` "Who Dey Tracker", `short_name` ≤ 12 chars, `description`, `id` "/", `start_url` "/?source=pwa", `scope` "/"
- `display: "standalone"`, `display_override: ["window-controls-overlay", "standalone"]`, `orientation: "portrait"` (omit on desktop by leaving unset — prefer `any`)
- `theme_color` "#FB4F14" (Bengals orange) and `background_color` "#000000"
- `icons`: 192×192 and 512×512 `purpose: "any"`, plus 512×512 `purpose: "maskable"` (artwork inside the 80% safe zone), plus 180×180 PNG for `apple-touch-icon`; SVG icon optional for desktop
- `screenshots`: ≥1 `narrow` (e.g. 1080×1920) and ≥1 `wide` (e.g. 1920×1080); `categories: ["sports"]`; `shortcuts` ("Next game", "Schedule", "Standings"); `lang: "en-US"`; `prefer_related_applications: false`

`index.html`:

- `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">` and CSS `env(safe-area-inset-*)` padding
- `<meta name="theme-color" content="#FB4F14" media="(prefers-color-scheme: light)">` and a dark variant
- `<meta name="mobile-web-app-capable" content="yes">` (the `apple-mobile-web-app-capable` form is deprecated but harmless to keep for older iOS), `<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">`, `<meta name="apple-mobile-web-app-title" content="Who Dey">`
- `<link rel="apple-touch-icon" href="/apple-touch-icon-180x180.png">`
- iOS splash: `<link rel="apple-touch-startup-image" media="(device-width: …) and (device-height: …) and (-webkit-device-pixel-ratio: …) and (orientation: …)" href="…">` per device class — generate with `@vite-pwa/assets-generator` (`apple-splash` preset) rather than by hand

Service worker (Workbox via vite-plugin-pwa `generateSW`):

- Precache the app shell (`index.html`, hashed JS/CSS, fonts, icons); `navigateFallback: '/index.html'`; `cleanupOutdatedCaches: true`
- Runtime caching: `/data/*.json` → `StaleWhileRevalidate` (cacheName `data`, `ExpirationPlugin` 30 days, `maxEntries` 50) so the **last schedule is always available offline**; `/api/*` → `NetworkFirst` with `networkTimeoutSeconds: 3` and 10-minute expiration; ESPN live endpoints → `NetworkOnly` (never serve a stale score silently); fonts → `CacheFirst` 1 year
- `registerType: 'prompt'` so a mid-game deploy never force-reloads a fan; the toast says "Update available" and applies on tap

### Web Push (Phase-later)

- Needs: VAPID key pair (public key in the client, private key as a Worker secret), a subscription store, and a sender that encrypts payloads (aes128gcm) and POSTs to each push endpoint. Node's `web-push` package uses Node crypto/https and does not run on Workers; use a Web Crypto implementation such as `@block65/webcrypto-web-push` 2.0.0 or `@pushforge/builder`, both documented for Workers.
- Free-tier fit: subscriptions in **D1** (100 K rows written/day, 5 M read/day, 5 GB) or KV (1,000 writes/day would cap new subscriptions at ~1,000/day — fine at launch, but D1 is the better shape). Sending: a Cron Trigger (1 of our 5) runs every minute during a game window, reads the live snapshot, decides on events (kickoff, score change, red zone, final), and fans out. Each push POST is a subrequest (50 per invocation on Free), so a single cron invocation can notify ~45 subscribers; beyond that, chain via a Queue (paid) or self-invoke by `fetch`ing the Worker's own `/api/push/batch?cursor=` endpoint (each hop is 1 request + 50 subrequests → 100 K/day budget supports ~2 M pushes/day in theory, but keep the Worker budget for the app). Realistic free ceiling: a few thousand subscribers with 3–5 notifications per game.
- iOS requires Home Screen install; send both a classic payload and a Declarative Web Push JSON (`web_push: 8030` body) so iOS 18.4+ renders without waking the SW.
- Keep opt-in granular (kickoff, scoring, red zone, final, news) and store preferences with the subscription row.

---

## 5. Calendar features

- **Per-game and full-season `.ics`, generated in the browser** with `ics` 3.13.3 (or ~60 lines hand-rolled: `BEGIN:VCALENDAR`, `PRODID`, `VEVENT` with `UID`, `DTSTAMP`, `DTSTART` in UTC `Z` form, `DTEND`, `SUMMARY`, `LOCATION`, `DESCRIPTION`, `URL`, `SEQUENCE`). Download via `Blob` + `<a download>`; on iOS Safari the file opens the Calendar import sheet. Use stable UIDs (`espn-<eventId>@whodey`) so re-importing updates rather than duplicates; include `X-WR-CALNAME`, `X-WR-TIMEZONE:America/New_York`, and a `VALARM` 1 h before.
- **"Subscribe to season calendar"** requires a hosted URL. Serve `/api/season.ics` from the Worker (or `/data/season.ics` as a static asset regenerated by CI). Offer the `webcal://` scheme link (opens Calendar's subscribe sheet on iOS/macOS) and the `https://` link for Google Calendar's "From URL". Regeneration: GitHub Actions nightly + on schedule changes, or a Cron Trigger every 6 h writing KV (4 writes/day). `REFRESH-INTERVAL;VALUE=DURATION:PT6H` and `X-PUBLISHED-TTL:PT6H` hint clients.
- **Refresh cadence is user-controlled on iOS:** Settings → Apps → Calendar → Accounts → Fetch New Data, "Automatically" by default (background fetch mostly when charging on Wi-Fi), manual options down to every 15 minutes; pull-to-refresh in the Calendars list forces it. Google Calendar refreshes subscribed URLs roughly every 8–24 h. Tell users this in the UI; flex-scheduled games (Weeks 5–17 can move) will update when their client fetches, not instantly.
- `.ics` requests to a static asset are free; `/api/season.ics` requests count toward 100 K/day but calendar clients fetch rarely.

---

## 6. Performance targets and techniques

Targets (mobile, Moto G Power class, 4G throttle):

- Initial JS **< 200 KB gz** (hard budget enforced in CI via `size-limit` or Vite's `build.chunkSizeWarningLimit` + a bundle-analyzer check); realistic: React+DOM ~45, TanStack Query ~13, Router ~15, Zustand ~1, zod/mini ~3, Hono client types 0, app code ~40 → ~120 KB.
- LCP < 2.0 s, INP < 200 ms, CLS < 0.05; Lighthouse Performance ≥ 90, Accessibility ≥ 95, Best Practices ≥ 95.
- Offline: cold open with no network shows the last schedule and last known scores within 1 s.

Techniques:

- **Route-level code splitting** with TanStack Router's lazy routes (`createLazyFileRoute`), plus `preload: 'intent'` to prefetch the chunk and data on hover/touchstart.
- **Skeletons that match final layout** (fixed heights for score cards, schedule rows) to keep CLS near zero; `placeholderData: keepPreviousData` when switching weeks.
- **Image policy:** no photos. Team marks as inline SVG sprites (one symbol sheet, ~10 KB), stadium/field art as CSS gradients/SVG, icons from a single tree-shaken set (e.g. `lucide-react` with named imports). No image-optimization service needed.
- **Fonts:** self-host via `@fontsource-variable/inter` (OFL-1.1; Fontsource packages are SIL OFL or Apache-2 per family; check each family's `LICENSE`, some carry Reserved Font Name clauses — fine for self-hosting). Import only the `latin` subset (~45 KB woff2), `font-display: swap`, `<link rel="preload" as="font" crossorigin>` for the single weight-axis file; consider system-ui for body and the brand face for headlines only.
- **Prefetch data at idle:** after first paint, `queryClient.prefetchQuery` standings and news during `requestIdleCallback`; the SW precaches `/data/schedule.json` so first offline open works.
- **Avoid layout thrash on polls:** memoize score components by `(status, situation)` hashes; update only the changed card.
- **Compression:** Cloudflare serves Brotli automatically; emit `.br`-friendly chunks (no inlined large JSON). Keep `/data/*.json` under ~10 KB each.
- **Caching headers for assets:** hashed filenames + immutable long cache via `_headers`-equivalent in Worker (`assets.headers` or Hono middleware for `/assets/*`).

---

## 7. Free QA tooling

- **Lighthouse CI** (`@lhci/cli` 0.18.0) in GitHub Actions against the built `dist/` served by `lhci autorun --collect.staticDistDir`; assert budgets with `assertions` (performance ≥ 0.9, `resource-summary:script:size` ≤ 200000) and upload to temporary public storage (free) or a `lhci` GitHub status. Public repo → unlimited standard minutes.
- **axe-core via `@axe-core/playwright` 4.14.1:** run `new AxeBuilder({ page }).analyze()` on each route in the Playwright suite; fail on `serious`/`critical`.
- **Playwright 1.66.1 device emulation:** projects for `iPhone 15`, `Pixel 7`, and desktop Chromium; WebKit engine for Safari-ish rendering (true iOS behavior still needs a device). Test offline mode with `context.setOffline(true)` after the SW installs, and PWA manifest presence with a request to `/manifest.webmanifest`.
- **MSW fixtures** replay a recorded game timeline; a `?sim=` query string in dev/preview loads the browser worker so designers can see "red zone, 2-minute warning, final" states without a live game.
- **Vitest** for units and Worker handlers (`@cloudflare/vitest-pool-workers` runs Hono routes inside workerd with KV/D1 bindings mocked locally).
- **BrowserStack open-source plan:** not needed; Playwright + occasional real-device checks suffice.

---

## 8. Repository and CI shape

**Decision: one repo, npm workspaces (npm 11), three packages, one deployable Worker.** A single Worker serves the SPA's static assets and `/api/*`, so there is one origin, one deploy, and no CORS between app and API.

```
whodey-tracker/
├─ package.json                 # workspaces: apps/*, workers/*, packages/*
├─ .github/workflows/
│  ├─ ci.yml                    # lint, typecheck, vitest, build, playwright, lhci (PRs + main)
│  ├─ deploy.yml                # main → wrangler deploy (cloudflare/wrangler-action)
│  ├─ preview.yml               # PR → wrangler versions upload → preview URL comment
│  └─ snapshot.yml              # schedule: */30 * * * * → fetch upstream → write apps/web/public/data/*.json → wrangler deploy (no git commit)
├─ apps/web/                    # Vite 8 + React 19 + TS 7 + Tailwind 4 PWA
│  ├─ index.html
│  ├─ vite.config.ts            # @vitejs/plugin-react, @tailwindcss/vite, vite-plugin-pwa
│  ├─ public/
│  │  ├─ data/                  # schedule.json, standings.json, news.json, config.json, season.ics (CI-generated; gitignored except config.json)
│  │  └─ icons/                 # generated by @vite-pwa/assets-generator
│  ├─ src/
│  │  ├─ routes/                # TanStack Router file routes: __root, index (next game), schedule, game.$id, standings, news, settings
│  │  ├─ features/live/         # polling hooks, interval policy, direct/proxy switch, circuit breaker
│  │  ├─ features/schedule/     # schedule view, ics export
│  │  ├─ features/notifications/ # push subscribe UI (phase-later)
│  │  ├─ lib/api/               # fetchers + zod parse; queryKeys
│  │  ├─ lib/time/              # Intl formatting helpers (ET), DST tests
│  │  ├─ store/                 # zustand settings (persist)
│  │  ├─ sw/                    # workbox runtime config fragments
│  │  └─ mocks/                 # MSW handlers; game-timeline fixtures
│  └─ e2e/                      # Playwright: smoke, offline, a11y (axe), install manifest
├─ workers/api/                 # Hono on Cloudflare Workers
│  ├─ wrangler.jsonc            # assets.directory = ../../apps/web/dist, run_worker_first ["/api/*"], not_found_handling "single-page-application", kv_namespaces, triggers.crons
│  ├─ src/index.ts              # fetch + scheduled handlers
│  ├─ src/routes/               # live, team, news (RSS→JSON), standings, season.ics, push (later)
│  ├─ src/cache.ts              # in-isolate memory coalescing + KV snapshot read/write
│  └─ test/                     # vitest-pool-workers
└─ packages/
   ├─ shared/                   # zod schemas + TS types for /data/*.json and /api/* (consumed by web and worker)
   └─ fixtures/                 # recorded upstream payloads (sanitized) used by MSW, worker tests, and the snapshot job in dry-run
```

CI/CD details:

- **Deploy** with `cloudflare/wrangler-action@v3` using repository secrets `CLOUDFLARE_API_TOKEN` (scoped: Workers Scripts:Edit, KV:Edit, D1:Edit) and `CLOUDFLARE_ACCOUNT_ID`. Runtime secrets (VAPID private key later) via `wrangler secret put`, never in `wrangler.jsonc` or the repo. Frontend only ever sees `VITE_*` public values (VAPID public key is public by design).
- **Previews:** `wrangler versions upload` on PRs gives a preview URL on `workers.dev` for free; comment it on the PR.
- **Snapshot job:** runs in Actions (public repo = free minutes), writes JSON into `apps/web/public/data/`, builds, and deploys — no commits, no history bloat. Add `workflow_dispatch` and a weekly "keep-alive" commit-free touch (an issue comment bot is not needed; any push to the repo resets the 60-day inactivity timer; put a reminder in the README).
- **Branch protection:** `main` requires `ci.yml` green; deploy only from `main`.
- Why not `apps/web` on Pages + a separate Worker: two origins (CORS + preflights, two deploys, two sets of limits) for no benefit; and Cloudflare directs new projects to Workers + Static Assets.

---

## 9. Cost estimate

| Item | Expected monthly cost | Free ceiling (current) | What exceeds it |
|---|---|---|---|
| Static hosting (Workers Static Assets, `*.workers.dev`) | $0 | Unlimited requests; 20,000 files; 25 MiB/file | Nothing realistic |
| Worker API requests | $0 | 100,000/day, 10 ms CPU each | Proxied live polling for >~150 full-game pollers/day; fallback mode at scale |
| Cron Triggers | $0 | 5 per account | More than 5 schedules (consolidate into one cron that dispatches) |
| KV | $0 | 100 K reads/day, 1,000 writes/day, 1 GB | Per-request KV reads; sub-minute snapshots all day |
| D1 (push subscriptions, later) | $0 | 5 M reads/day, 100 K writes/day, 5 GB | Nothing realistic for this app |
| Workers Builds (if used instead of Actions) | $0 | 3,000 min/month | ~100 builds × 30 min; we build in ~2 min |
| GitHub (public repo, Actions, Pages unused) | $0 | Unlimited standard-runner minutes | Private repo (2,000 min/month) |
| Domain | $0 (use `whodey-tracker.<account>.workers.dev`) | — | Optional ~$10/yr domain unlocks Cache API + R2 custom-domain caching |
| Fonts, icons, libraries | $0 | OFL/MIT | — |
| Push delivery (later) | $0 | Push services (APNs via WebKit, FCM via Chrome) are free to publishers | — |
| **Total** | **$0** | | |

---

## 10. Risks and mitigations

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| ESPN unofficial API changes shape, adds auth, or drops CORS | Medium (it has been stable for years, but is undocumented) | High | zod validation with graceful degradation; `config.json` flag to flip live source to proxy; proxy normalizes so the client schema is ours; fixtures let us test fallbacks; a second upstream adapter (e.g. league RSS/HTML) is a contained module |
| Workers Free 100 K/day exhausted on a big game day | Low in the recommended design; High if everything falls back to proxy | Medium | Direct polling; visibility-aware adaptive intervals; client circuit breaker on 429; static snapshots for everything non-live; usage alerts in the Cloudflare dashboard |
| Cloudflare changes Free-plan terms (e.g. counts asset requests when Workers Cache is on) | Medium over years | Medium | Keep Workers Cache off; re-verify limits each season; the SPA is host-portable (GitHub Pages fallback for the static shell) |
| GitHub Actions schedule delays/drops; 60-day inactivity disable | High for delays, Low for disable | Low | Snapshots are "slow data" only; `workflow_dispatch`; schedule at off-hour minutes (e.g. `17,47`); cron on Cloudflare as the alternative |
| iOS storage eviction for non-installed users | Medium | Low | Install nudges; everything rebuilds from `/data/*.json`; no user data lives only on-device except settings |
| iOS install friction (5+ taps on iOS 26) and no install prompt | High | Medium | Guided install sheet with screenshots; the app must be fully useful in the browser too |
| TypeScript 7 toolchain gaps (eslint, editor) | Low–Medium | Low | Pin 7.1.x; fallback to 6.x is a one-line change; `tsc --noEmit` in CI catches drift |
| Vite 8/Rolldown or vite-plugin-pwa 2.0 regressions | Low | Low | Lockfile; CI builds + Playwright offline test gate deploys |
| Trademark/branding exposure (team marks, "Bengals") | Out of scope here | — | Flag for a separate legal review; use original SVG art and clear "unofficial, not affiliated" disclosure |
| Push fan-out exceeding subrequest limits | Low until thousands subscribe | Low | Batch via self-invocation cursor; D1 for storage; prefer fewer, higher-value notifications |

---

## Appendix A — Source list

- Cloudflare: [Workers limits](https://developers.cloudflare.com/workers/platform/limits/), [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/), [Static assets billing & limitations](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/), [Static assets overview](https://developers.cloudflare.com/workers/static-assets/), [Workers Builds limits](https://developers.cloudflare.com/workers/ci-cd/builds/limits-and-pricing/), [Pages limits](https://developers.cloudflare.com/pages/platform/limits), [Pages Functions pricing](https://developers.cloudflare.com/pages/functions/pricing/), [Migrate from Pages](https://developers.cloudflare.com/workers/static-assets/migrate-from-pages/), [KV limits](https://developers.cloudflare.com/kv/platform/limits), [D1 limits](https://developers.cloudflare.com/d1/platform/limits), [D1 free-tier enforcement (2026-09-01)](https://developers.cloudflare.com/changelog/post/2026-09-01-d1-free-tier-limit-enforcement/), [Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing), [R2 pricing](https://developers.cloudflare.com/r2/pricing), [R2 public buckets](https://developers.cloudflare.com/r2/buckets/public-buckets/), [Cron Triggers](https://developers.cloudflare.com/workers/configuration/cron-triggers/), [Cache API](https://developers.cloudflare.com/workers/runtime-apis/cache/), [Workers Cache](https://developers.cloudflare.com/workers/cache/), [Vite plugin v2](https://developers.cloudflare.com/workers/vite-plugin/v2-beta/)
- Vercel: [Hobby plan](https://vercel.com/docs/plans/hobby), [Fair use guidelines](https://vercel.com/docs/limits/fair-use-guidelines), [Cron jobs usage](https://vercel.com/docs/cron-jobs/usage-and-pricing), [Terms](https://vercel.com/terms)
- Netlify: [Credit-based pricing plans](https://docs.netlify.com/manage/billing/billing-for-credit-based-plans/credit-based-pricing-plans/)
- GitHub: [Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits), [Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions), [Actions pricing update](https://blog.github.com/changelog/2025-12-16-coming-soon-simpler-pricing-and-a-better-experience-for-github-actions/), [schedule trigger](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows)
- Deno Deploy: [pricing (sunset notice)](https://deno.com/deploy/pricing); Fly.io: [Free plan changelog](https://fly.io/changelog/introducing-the-free-plan.md), [discontinued plans](https://fly.io/docs/about/discontinued-plans/); Render: [Free docs](https://render.com/docs/free)
- Frontend: [Vite 8](https://vite.dev/blog/announcing-vite8), [React 19.3](https://react.dev/blog/2026/09/09/react-19-3), [TypeScript 7.0](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/), [React Router v8](https://remix.run/blog/react-router-v8), [TanStack useQuery](https://tanstack.com/query/v5/docs/framework/react/reference/useQuery), [vite-plugin-pwa releases](https://github.com/vite-pwa/vite-plugin-pwa/releases), [Workbox strategies](https://developer.chrome.com/docs/workbox/modules/workbox-strategies), [Workbox runtime caching](https://developer.chrome.com/docs/workbox/caching-resources-during-runtime), [caniuse Temporal](https://caniuse.com/temporal)
- PWA: [WebKit ITP 7-day cap and Home Screen note](https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/), [Meet Declarative Web Push](https://webkit.org/blog/16535/meet-declarative-web-push/), [Safari 18.4 features](https://webkit.org/blog/16574/digital-credentials-api/), [Safari 26.0 features](https://webkit.org/blog/17333/webkit-features-in-safari-26-0/), [iOS 26 Home Screen behavior](https://heise.de/-10749652), [Install criteria](https://web.dev/articles/install-criteria), [WebAPKs](https://web.dev/articles/webapks), [Richer install UI](https://developer.chrome.com/blog/richer-pwa-installation), [Lighthouse releases](https://github.com/GoogleChrome/lighthouse/releases)
- Push on Workers: [@block65/webcrypto-web-push](https://www.npmjs.com/package/@block65/webcrypto-web-push), [pushforge](https://github.com/draphy/pushforge)
- Fonts: [Fontsource Inter (OFL-1.1)](https://unpkg.com/@fontsource-variable/inter@5.2.6/README.md)
- Upstream CORS/size figures: measured with curl on 2026-12-18 (see Section 2.1); treat as a snapshot, re-measure each season.
