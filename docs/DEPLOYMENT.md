# Deployment

Who Dey Tracker deploys as **one Cloudflare Worker** that serves both the built app (static assets from `dist/`) and the `/api/*` routes. Everything here is free. No card is needed.

## How it fits together

- `npm run build` (Vite) builds the client into `dist/`: HTML, JS, CSS, fonts, icons, `manifest.webmanifest` and the service worker.
- `wrangler deploy` bundles `worker/index.ts` on its own (with esbuild) and uploads it together with `dist/` as static assets.
- The `@cloudflare/vite-plugin` is **intentionally not used** (it is listed in `devDependencies` but not loaded in `vite.config.ts`). It would require a newer Node than the repo's dev setup. In development, `/api/*` is served by the small `devApi()` plugin in `vite.config.ts` instead.

### `wrangler.jsonc` settings

| Setting | Value | What it does |
| --- | --- | --- |
| `main` | `worker/index.ts` | The Worker entry point (Hono app). |
| `assets.directory` | **not set yet: must be `"./dist"`** | Folder uploaded as static assets. See "Before your first deploy". |
| `assets.run_worker_first` | `["/api/*"]` | Requests matching `/api/*` go to the Worker code. Everything else is served straight from static assets without running the Worker, which is free and does not count toward the daily request limit. |
| `assets.not_found_handling` | `"single-page-application"` | Any path that is not a file (for example `/schedule` or `/game/401873129`) returns `index.html` with status 200, so the client-side router can handle it. |
| `compatibility_flags` | `["nodejs_compat"]` | Node built-ins available to the Worker. |
| `observability.enabled` | `true` | Worker logs visible in the Cloudflare dashboard. |
| `vars.UPSTREAM_USER_AGENT` | `Mozilla/5.0 (compatible; WhoDeyTracker/0.1)` | The User-Agent the Worker sends upstream. The **only** environment variable. Not a secret. |

The app has **no secrets** and needs no API keys.

## Accounts you need

| Account | Required? | Cost | Notes |
| --- | --- | --- | --- |
| Cloudflare | Yes | Free plan, no card | Hosts the Worker. You create it yourself. |
| GitHub | Only for the recommended path | Free | A **public** repository is recommended (free Actions minutes, transparent source). |

Users of the app need no accounts.

## Before your first deploy (one-time checklist)

1. **Add the assets directory.** `wrangler.jsonc` currently has no `assets.directory`. Add it so the block reads:

   ```jsonc
   "assets": {
     "directory": "./dist",
     "not_found_handling": "single-page-application",
     "run_worker_first": ["/api/*"]
   },
   ```

   Without it, wrangler has no static files to upload and the app will not load.

2. **Fix the Windows-only dependency for Linux builds.** `package.json` lists `@rolldown/binding-win32-x64-msvc` under `dependencies`. That package is marked `os: win32, cpu: x64`. On a Linux build machine (Cloudflare Workers Builds, GitHub Actions) npm is expected to refuse to install a non-optional dependency for another platform (`EBADPLATFORM`). Move it to `optionalDependencies` or remove it (Vite installs the right rolldown binding for each platform by itself), then run `npm install` to refresh `package-lock.json`. This does not affect local Windows deploys.

3. **Run the checks locally:**

   ```sh
   npm test
   npm run check
   npm run build
   ```

## Path A (recommended): Cloudflare Workers Builds from GitHub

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

## Path B: deploy from your computer with wrangler

Use this if you do not want GitHub involved.

### 1. Upgrade Node to 22.19 or newer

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

### 2. Log in and deploy

```sh
npx wrangler login     # opens a browser; you approve access to your Cloudflare account
npm run deploy         # vite build && wrangler deploy
```

Wrangler prints the `*.workers.dev` URL when it finishes.

## Custom domain (optional, not free)

Not required. A domain costs roughly $10 per year. If you have one on Cloudflare DNS: **Workers & Pages → whodey-tracker → Settings → Domains & Routes → Add → Custom domain**.

A custom domain has one technical benefit: the Workers Cache API (`caches.default`) works there but does nothing on `*.workers.dev`. `worker/cache.ts` already mirrors cache entries to it when available, so on a custom domain a cold Worker instance in the same data centre can reuse another instance's cached response.

## Verify after deploying

Replace the host with your URL.

```sh
curl -s https://whodey-tracker.<your-subdomain>.workers.dev/api/health
```

Expect JSON with `"ok": true`, `"version": "0.1.0"`, cache stats, circuit-breaker state and the fixture names.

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

## Rollback

- **Dashboard:** Workers & Pages → whodey-tracker → **Deployments** → pick an earlier version → **Rollback**.
- **CLI** (Node 22.19+):

  ```sh
  npx wrangler deployments list
  npx wrangler rollback            # to the previous version, or:
  npx wrangler rollback <version-id>
  ```

Rollback changes the Worker code and the static assets together. The service worker uses `registerType: 'prompt'`, so installed users see an "Update available" prompt rather than a forced reload mid-game.

## Costs and free-tier limits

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
