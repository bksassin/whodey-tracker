# Deployment

Who Dey Tracker has two deploy targets. Both serve the same built app (`dist/`) and the same API code (`worker/index.ts`, a Hono app). The app has **no secrets** and needs no API keys.

- **Option A: Firebase Hosting + Cloud Functions (current).** Hosting serves `dist/` from Google's CDN; `/api/**` is rewritten to one Cloud Function (2nd gen, Node 22) named `api` that runs the Hono app.
- **Option B: Cloudflare Workers (free fallback).** One Worker serves `dist/` as static assets and answers `/api/*`. No card needed.

Before either, run the checks locally:

```sh
npm test
npm run check
npm run build
```

---

## Option A: Firebase Hosting + Cloud Functions (current)

### How it fits together

| File | What it does |
| --- | --- |
| `firebase.json` | Hosting serves `dist/`. Rewrites: `/api/**` → function `api` in `us-central1`, everything else → `/index.html` (single-page app). Cache headers: `/assets/**` (hashed JS, CSS, fonts) 1 year immutable; `/icons/**` 1 day; `index.html`, app routes, `sw.js`, `workbox-*.js`, `registerSW.js`, `manifest.webmanifest` `no-cache`. Functions: source `functions/`, runtime `nodejs22`, `predeploy` empty (the npm scripts build first). |
| `.firebaserc` | The Firebase **project id** (`default`). Set to `whodey-tracker`. It must match the Project ID column of `firebase projects:list`, which can differ from the display name (for example `whodey-tracker-1a2b3`). This is the one setting to change if it differs. |
| `functions/src/index.ts` | The Cloud Function. Imports the Hono app from `../../worker/index.ts` (no copy of the API code) and exports `api = onRequest({ region: 'us-central1', memory: '256MiB', timeoutSeconds: 30, minInstances: 0, maxInstances: 2, concurrency: 80 }, …)`. `maxInstances: 2` caps how far it can scale (and cost); `minInstances: 0` means nothing runs (or bills) while idle. |
| `vite.functions.config.ts` | `npm run build:functions` bundles the function and all of `worker/`, `src/lib/`, `fixtures/` and zod into `functions/lib/index.js` (ESM, Node 22). Only `firebase-functions`, `firebase-admin`, `@hono/node-server`, `hono` and `web-push` stay external; Cloud Build installs them from `functions/package.json`. |
| `functions/src/index.ts` (game alerts) | Also injects Web Push into the API (`PUSH`: Firestore store + `web-push` sender, only when the VAPID keys are set) and exports `gameAlerts = onSchedule({ schedule: 'every 1 minutes', region: 'us-central1', timeoutSeconds: 60, memory: '256MiB', maxInstances: 1, retryCount: 0 })`, the alerts watcher. See "Game alerts (Web Push)" below. |
| `functions/src/index.ts` (Android app alerts) | Injects `NATIVE_PUSH` (Firestore collection `fcmTokens` + FCM sender via `getMessaging()`) into the API and the `gameAlerts` watcher. No keys to configure: it uses the function's service account. See "Game alerts in the Android app (FCM)" below. |
| `firestore.rules` | Denies every client read and write. Only the functions (Admin SDK, which bypasses rules) use Firestore: collections `pushSubs` and `fcmTokens`, and doc `alerts/state`. Wired up in `firebase.json` (`"firestore": { "rules": "firestore.rules" }`). |
| `functions/smoke.mjs` | Local smoke test of the built bundle without the emulator: `npm run build:functions`, then `cd functions && node smoke.mjs` and open http://localhost:8787/api/health (set `PORT` to change the port). Not uploaded. |
| `functions/package.json` | Runtime dependencies of the function, `"engines": {"node": "22"}`. `functions/node_modules` and `functions/lib` are git-ignored. |

Hosting forwards the original path to the function, so the function sees `/api/season`, the same routes as the Worker (checked in the local emulator).

Static files never invoke the function. The function's JSON responses carry `Cache-Control: public, max-age=…`, so the Hosting CDN caches them too: slow data (season, schedule, standings, news, injuries) for its route TTL, a game in progress for at most 10 s (`s-maxage=10`). Replay, `?sim=` fixtures and `/api/health` are `no-store`.

### What you need

| Item | Notes |
| --- | --- |
| Node.js 22 | Already installed (22.11 works for building, the emulators and `firebase deploy`). The function itself runs on Google's Node 22 runtime. |
| Firebase project on the **Blaze** plan | Already done. Cloud Functions require Blaze (pay as you go), but this app stays inside the free allowance. |
| Firebase CLI | Included as a dev dependency (`firebase-tools`), so `npx firebase …` works after `npm install`. A global install (`npm i -g firebase-tools`) also works; then drop the `npx`. |

### Owner steps (first deploy)

Run these in the project folder.

1. **Install dependencies** (once, or after pulling changes):

   ```sh
   npm install
   ```

2. **Log in to Firebase** (opens a browser; approve with the Google account that owns the project):

   ```sh
   npx firebase login
   ```

3. **Check the project id:**

   ```sh
   npx firebase projects:list
   ```

   If the Project ID column says `whodey-tracker`, nothing to do. If it says something else, either edit `.firebaserc` and replace `whodey-tracker` with that id, or run `npx firebase use --add`, pick the project and give it the alias `default`.

4. **Optional: try it locally first** (no login or Java needed):

   ```sh
   npm run emulate
   ```

   Open http://localhost:5000 (the app) and http://localhost:5000/api/health (the function through the Hosting rewrite). Stop with Ctrl+C. On localhost `?sim=` fixtures are allowed; on the deployed site they are not.

5. **Deploy:**

   ```sh
   npm run deploy:firebase
   ```

   This runs `npm run build` (client into `dist/`), `npm run functions:install` (function dependencies), `npm run build:functions` (function bundle), then `firebase deploy --only hosting,functions`.

   On the **first** deploy the CLI enables the Google Cloud APIs it needs (Cloud Functions, Cloud Build, Artifact Registry, Cloud Run, Eventarc and others) and this can take a few minutes. If it asks to set up an **Artifact Registry cleanup policy** for old function images, answer **yes** (or later run `npx firebase functions:artifacts:setpolicy`); it deletes old container images so storage stays in the free 0.5 GB.

6. **Open the app.** When the deploy finishes, the CLI prints `Hosting URL: https://<project-id>.web.app`. The app is also at `https://<project-id>.firebaseapp.com`. The Firebase console shows the same under **Hosting**.

Later deploys: just `npm run deploy:firebase`. To deploy only the static app (no function change): `npm run build && npx firebase deploy --only hosting`.

### Settings (optional)

The function reads two environment variables. Neither is a secret, so do not use Secret Manager (it is billed per secret).

| Variable | Default | What it does |
| --- | --- | --- |
| `UPSTREAM_USER_AGENT` | `Mozilla/5.0 (compatible; WhoDeyTracker/0.1)` | User-Agent sent to ESPN, nflverse and Bengals.com. The default is fine. |
| `ALLOW_FIXTURES` | unset | `true` allows `?sim=` fixtures on the deployed site. Leave unset in production. |

To change one, create `functions/.env` (deployed with the function; Firebase loads it as environment variables), for example:

```sh
UPSTREAM_USER_AGENT=Mozilla/5.0 (compatible; WhoDeyTracker/0.1)
```

then deploy again. `functions/.env.local` is used only by the emulator and is not uploaded.

### Game alerts (Web Push)

Bengals game notifications (30 min before kickoff, kickoff and every score, final) use standard Web Push with VAPID keys: Chrome and Edge (FCM/WNS), Firefox, and Safari on iOS 16.4+ when the app is added to the Home Screen. No Firebase Messaging SDK and no account. How it works: docs/DATA-LAYER.md, "Game alerts (Web Push)".

**Needs three things in the cloud project, all inside the free allowances:**

1. **VAPID keys** in `functions/.env` (gitignored). Create them once:

   ```sh
   node scripts/vapid-keys.mjs
   ```

   It writes `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` and `VAPID_SUBJECT` (default `https://whodey-tracker.web.app/`; pass `--subject mailto:you@example.com` to change it) into both `.dev.vars` (dev server) and `functions/.env` (deployed with the function as environment variables), and never prints the private key. **Do not rerun it after launch** unless you mean to rotate: new keys invalidate every existing subscription and people must turn alerts on again (`--if-missing` only writes when `.dev.vars` has no key). The private key is a secret: keep both files out of git (they are in `.gitignore`). It is deployed as a plain function env var, visible to project owners in the Cloud console; Secret Manager would hide it but is billed per secret, which this app avoids. Without the keys the function logs one warning, `/api/push/config` says `enabled: false`, and the watcher does nothing.
2. **A Firestore database** (Native mode, the `(default)` database). Firebase console → **Build → Firestore Database → Create database** → production mode → location `nam5 (us-central)` (or `us-central1`). The location cannot be changed later. Or: `npx firebase firestore:databases:create "(default)" --location=nam5`. Create it **before** deploying the push code, otherwise the subscribe route answers 500.
3. **Cloud Scheduler**: created by `firebase deploy` for `gameAlerts` (the CLI enables the Cloud Scheduler API on the first deploy). One job, `firebase-schedule-gameAlerts-us-central1`.

**Deploy command** (until `deploy:firebase` is updated, it must include the Firestore rules):

```sh
npm run build && npm run functions:install && npm run build:functions && npx firebase deploy --only hosting,functions,firestore:rules
```

**Check it:** `curl -s https://<project-id>.web.app/api/push/config` shows `"enabled": true` and the public key; in the app, turn alerts on in Settings and send a test. Logs: `npx firebase functions:log --only gameAlerts` (lines like `[alerts] <eventId> score: ok 3, gone 0, error 0`).

**Pause alerts** without a redeploy: Google Cloud console → **Cloud Scheduler** → `firebase-schedule-gameAlerts-us-central1` → **Pause**.

**Emulator note:** `npm run emulate` does not run the Firestore emulator, so `/api/push/*` POSTs in the emulator would use the real Firestore if your machine has Google credentials. Test alerts with `npm run dev` instead (in-memory store).

### Game alerts in the Android app (FCM)

The Android app gets the same alerts through Firebase Cloud Messaging (heads-up pop-ups on its `game_alerts` channel). Server side it needs nothing new to configure: the functions send with the Admin SDK as their own service account, tokens live in Firestore collection `fcmTokens`, and the existing `gameAlerts` watcher sends to both web and app (it still needs the VAPID keys above, because the alert state lives in the Web Push store). How it works: docs/DATA-LAYER.md, "Game alerts in the Android app (FCM)".

1. **Firebase Cloud Messaging API (V1)** (`fcm.googleapis.com`) must be enabled on the project for Admin SDK sends. Firebase projects created since mid-2024 have it on by default (the old "legacy" API is the one that is off). Check: Firebase console → gear → **Project settings → Cloud Messaging** shows "Firebase Cloud Messaging API (V1): Enabled", or Google Cloud console → **APIs & Services → Enabled APIs** lists "Firebase Cloud Messaging API", or `gcloud services list --enabled --project <project-id> | grep fcm`. If it is disabled, enable it there (free). Without it every app send fails and the logs show `[push] fcm send failed (messaging/...)` with `error` counts in the `(app: ...)` part of the `[alerts]` lines.
2. **Permission:** the functions run as the default compute service account, which has the Editor role on a Firebase project and can send FCM messages. If someone removed that role, grant it "Firebase Cloud Messaging API Admin" (`roles/firebasecloudmessaging.admin`).
3. **CORS:** the app's WebView runs at origin `https://localhost` and calls `https://<project-id>.web.app/api/*`; the API allows exactly that origin (and adds `Vary: Origin` everywhere so the Hosting CDN keeps separate copies). Nothing to set in `firebase.json`: Hosting forwards `OPTIONS` to the function like any other method.

**Check it:** `curl -s https://<project-id>.web.app/api/push/config` shows `"native": true`; a preflight answers 204:

```sh
curl -si -X OPTIONS https://<project-id>.web.app/api/push/native/subscribe -H "Origin: https://localhost" -H "Access-Control-Request-Method: POST" -H "Access-Control-Request-Headers: content-type"
```

Then in the Android app turn alerts on and send a test.

### Verify after deploying

```sh
curl -s https://<project-id>.web.app/api/health
curl -si https://<project-id>.web.app/api/schedule | head -20
```

Expect `"ok": true` from health, and `200` with `x-data-source: espn` (or `nflverse`) and an `x-fetched-at` header from schedule. Then in a browser: open `/`, open `/schedule` directly (single-page fallback), check DevTools → Application (manifest valid, service worker active), and add it to a phone home screen. `?sim=…` returns `404 fixtures disabled` on the deployed site, which is expected.

### Logs

- **CLI:** `npx firebase functions:log --only api`
- **Console:** Firebase console → your project → **Build → Functions** → `api` → **Logs** (or Google Cloud console → **Logging → Logs Explorer**, resource "Cloud Run Revision", service `api`).

### Rollback

- **Hosting:** Firebase console → **Hosting** → release history → pick an earlier release → **Rollback**.
- **Function:** check out the earlier code and run `npm run deploy:firebase` again.

The service worker uses `registerType: 'prompt'`, so installed users see an "Update available" prompt rather than a forced reload mid-game.

### Costs and free tier

Blaze has a monthly no-cost allowance. Usage below it is free; only usage above it is billed.

| Item | No-cost allowance | This app (one person) |
| --- | --- | --- |
| Hosting storage | 10 GB | about 2 MB per release |
| Hosting data transfer | 360 MB per day | a few MB per day |
| Function invocations | 2 million per month | about 630 per live game watched (polling every 20 s for 3.5 h) plus a few hundred a day for slow data |
| Function compute | 400,000 GB-seconds and 200,000 CPU-seconds per month | well under 1% (256 MiB, short requests) |
| Function outbound data | 5 GB per month | well under 1 GB (ESPN JSON, cached) |
| Scheduled function `gameAlerts` | (counts in the function rows above) | 1 invocation a minute, about 43,000 a month; most return in well under a second after reading the cached schedule |
| Cloud Scheduler | 3 jobs per billing account per month | 1 job (`gameAlerts`) |
| Firestore | 1 GiB storage, 50,000 reads, 20,000 writes and 20,000 deletes per day | well under 1%: one tiny doc per subscriber, about 3 state reads a minute only around a game, one read per subscriber per alert (fewer than 20 alerts a game) |
| Web Push delivery | free (browser push services: FCM, Mozilla, Apple, WNS) | a few hundred messages a game |
| Firebase Cloud Messaging (Android app) | free, no per-message charge | same alerts as web, one message per app install per alert |
| Artifact Registry (function images) | 0.5 GB storage | one image of about 100 to 200 MB with the cleanup policy |
| Cloud Build (deploy builds) | 2,500 build-minutes per month | about 1 to 2 minutes per deploy |

**Expected cost for one user: $0.** Artifact Registry storage or Cloud Build can occasionally add a few cents if old images pile up (the cleanup policy prevents this). `maxInstances: 2` limits how far a traffic spike can scale.

**Set a $1 budget alert** so you hear about any charge early. A budget only sends email; it does not stop the services.

1. Open https://console.cloud.google.com/billing and pick the billing account linked to the Firebase project (or in the Firebase console: gear icon → **Usage and billing** → **Details & settings** → **Create budget alert**, which opens the same page).
2. **Billing → Budgets & alerts → Create budget.**
3. Name `whodey-tracker`, Scope: Projects = your project, all services. **Next.**
4. Budget type **Specified amount**, Target amount **$1**. **Next.**
5. Keep the alert thresholds (50%, 90%, 100%), tick **Email alerts to billing admins and users**. **Finish.**

---

## Option B: Cloudflare Workers (free fallback)

The same app deploys as **one Cloudflare Worker** that serves both the built app (static assets from `dist/`) and the `/api/*` routes. Free plan, no card. Kept working as a fallback; nothing in Option A changes it.

### How it fits together

- `npm run build` (Vite) builds the client into `dist/`: HTML, JS, CSS, fonts, icons, `manifest.webmanifest` and the service worker.
- `wrangler deploy` bundles `worker/index.ts` on its own (with esbuild) and uploads it together with `dist/` as static assets.
- The `@cloudflare/vite-plugin` is **intentionally not used** (not installed). It would require a newer Node than the repo's dev setup. In development, `/api/*` is served by the small `devApi()` plugin in `vite.config.ts` instead.

#### `wrangler.jsonc` settings

| Setting | Value | What it does |
| --- | --- | --- |
| `main` | `worker/index.ts` | The Worker entry point (Hono app). |
| `assets.directory` | `"./dist"` | Folder uploaded as static assets (the Vite build output). |
| `assets.run_worker_first` | `["/api/*"]` | Requests matching `/api/*` go to the Worker code. Everything else is served straight from static assets without running the Worker, which is free and does not count toward the daily request limit. |
| `assets.not_found_handling` | `"single-page-application"` | Any path that is not a file (for example `/schedule` or `/game/401873129`) returns `index.html` with status 200, so the client-side router can handle it. |
| `compatibility_flags` | `["nodejs_compat"]` | Node built-ins available to the Worker. |
| `observability.enabled` | `true` | Worker logs visible in the Cloudflare dashboard. |
| `vars.UPSTREAM_USER_AGENT` | `Mozilla/5.0 (compatible; WhoDeyTracker/0.1)` | The User-Agent the Worker sends upstream. The **only** environment variable. Not a secret. |

The app has **no secrets** and needs no API keys.

### Accounts you need

| Account | Required? | Cost | Notes |
| --- | --- | --- | --- |
| Cloudflare | Yes (Option B only) | Free plan, no card | Hosts the Worker. You create it yourself. |
| GitHub | Only for the recommended path | Free | A **public** repository is recommended (free Actions minutes, transparent source). |

Users of the app need no accounts.

### Before your first deploy

`wrangler.jsonc` is ready (`assets.directory` is `./dist`), and `@rolldown/binding-win32-x64-msvc` is already under `optionalDependencies`, so Linux build machines skip it. Run the checks at the top of this page. The Firebase files (`firebase.json`, `.firebaserc`, `functions/`, `vite.functions.config.ts`) are ignored by wrangler.

### Path B1 (recommended for Cloudflare): Workers Builds from GitHub

Cloudflare builds and deploys from your GitHub repository on every push to the main branch. You never run wrangler locally, so the local Node version does not matter. Free plan: 3,000 build minutes per month; a build here takes about 2 minutes.

1. Push the project to a GitHub repository (public recommended). `dist/`, `node_modules/` and `.wrangler/` are already in `.gitignore`.
2. In the Cloudflare dashboard, go to **Workers & Pages → Create → Import a repository**, connect your GitHub account, and pick the repository.
3. Settings:
   - **Project/Worker name:** `whodey-tracker`. It must match `name` in `wrangler.jsonc`.
   - **Build command:** `npm run build`
   - **Deploy command:** `npx wrangler deploy`
   - **Root directory:** `/` (the repository root)
4. **Node version.** wrangler 4.176 requires Node **22.19 or newer**. Set a build variable `NODE_VERSION` to `22` (latest 22.x) or `24`, or commit a `.node-version` file. Check the first build log to confirm the Node version used.
5. Save and deploy. Later pushes to the main branch deploy automatically. Pull-request builds can produce preview versions if you enable them.

The app is then live at `https://whodey-tracker.<your-subdomain>.workers.dev`.

### Path B2: deploy from your computer with wrangler

Use this if you do not want GitHub involved.

#### 1. Upgrade Node to 22.19 or newer

The repo is developed on Node 22.11, which is fine for `npm run dev`, `npm run build` and `npm test`. But `wrangler deploy` refuses to run on 22.11 (wrangler 4.176 requires `>=22.19.0`).

- **Windows (winget):**

  ```sh
  winget install OpenJS.NodeJS.LTS
  ```

  Close and reopen the terminal, then run `node -v`.
- **nvm-windows:** `nvm install lts` then `nvm use lts` (or a specific version such as `nvm install 22.19.0`).
- **fnm (Windows, macOS, Linux):** `fnm install --lts` then `fnm use lts-latest`.
- **nvm (macOS, Linux):** `nvm install --lts` then `nvm use --lts`.

After upgrading, run `npm install`, `npm test` and `npm run build` once to confirm nothing changed.

#### 2. Log in and deploy

```sh
npx wrangler login     # opens a browser; you approve access to your Cloudflare account
npm run deploy         # vite build && wrangler deploy
```

Wrangler prints the `*.workers.dev` URL when it finishes.

### Custom domain (optional, not free)

Not required. A domain costs roughly $10 per year. If you have one on Cloudflare DNS: **Workers & Pages → whodey-tracker → Settings → Domains & Routes → Add → Custom domain**.

A custom domain has one technical benefit: the Workers Cache API (`caches.default`) works there but does nothing on `*.workers.dev`. `worker/cache.ts` already mirrors cache entries to it when available, so on a custom domain a cold Worker instance in the same data centre can reuse another instance's cached response.

### Verify after deploying

Replace the host with your URL.

```sh
curl -s https://whodey-tracker.<your-subdomain>.workers.dev/api/health
```

Expect JSON with `"ok": true`, `"version": "0.1.0"`, cache stats, circuit-breaker state and the fixture names.

**If the deploy stops with "User code failed to load. Cannot determine backend specification. Timeout after 10000"**, the functions bundle took longer than 10 s to load during discovery (seen once on 2026-12-19 on a busy machine; the bundle itself was fine, `cd functions && node smoke.mjs` served requests). Retry with a longer discovery timeout:

```powershell
$env:FUNCTIONS_DISCOVERY_TIMEOUT = "60000"; npm run deploy:firebase
```

```sh
curl -si "https://whodey-tracker.<your-subdomain>.workers.dev/api/schedule" | head -20
```

Expect `200`, `x-data-source: espn` (or `nflverse` if ESPN failed) and an `x-fetched-at` header.

Then in a browser:

1. Open `/`. The dashboard should load with real data (no "TEST FIXTURE" content).
2. Open `/schedule` directly (tests the single-page-application fallback).
3. Open `/?sim=gameday-live-q2-redzone` to check the live UI with test data. Fixtures are served in production too; they are labelled and never mixed into the real cache.
4. In Chrome DevTools → Application, check that the manifest is valid and the service worker is active.
5. On a phone, add the app to the home screen and open it in airplane mode; the last schedule should still show.

### Rollback

- **Dashboard:** Workers & Pages → whodey-tracker → **Deployments** → pick an earlier version → **Rollback**.
- **CLI** (Node 22.19+):

  ```sh
  npx wrangler deployments list
  npx wrangler rollback            # to the previous version, or:
  npx wrangler rollback <version-id>
  ```

Rollback changes the Worker code and the static assets together. The service worker uses `registerType: 'prompt'`, so installed users see an "Update available" prompt rather than a forced reload mid-game.

### Costs and free-tier limits

| Item | Monthly cost | Free ceiling | When it would be hit |
| --- | --- | --- | --- |
| Static assets (the app itself) | $0 | Unlimited requests; 20,000 files; 25 MiB per file | Not realistically |
| Worker requests (`/api/*`) | $0 | 100,000 per day; 10 ms CPU per request | About 150 people following a full game live in one day. Live polling is about 630 requests per person per game (every 20 s for 3.5 h), plus a handful of slow-data requests. |
| Workers Builds | $0 | 3,000 build minutes per month | Not realistically (about 2 min per build) |
| GitHub (public repo, Actions) | $0 | Unlimited standard-runner minutes | Only if the repo is private (2,000 min/month) |
| `*.workers.dev` subdomain | $0 | n/a | n/a |
| Custom domain | about $10/year | n/a | Optional |
| **Total** | **$0** | | |

When the 100,000 daily requests are used up, Cloudflare returns errors (429) on `/api/*` for the rest of the UTC day. Static assets keep working. The app then shows its cached data with a "Showing saved data" or "Update failed" banner. The live polling hook skips its quick retries on a 429 but keeps polling at its normal interval; there is no client-side circuit breaker yet.

Data sources are all free; nothing in the app calls a paid service.
