# Cloudflare setup for the Agely free message board

This guide covers connecting a live Cloudflare D1 database to the `agely` Cloudflare Pages project so `agely.dev/app` collects and shares real expert profiles and public replies across visitors.

> **Why there is no `wrangler.jsonc` in the repository:** On Cloudflare Pages, committing a Wrangler file turns it into the source of truth and locks dashboard binding edits. Keeping bindings in the Cloudflare Pages dashboard lets you attach separate Production and Preview D1 databases without breaking PR preview builds.

---

## 1. Create D1 database(s)

Create a Production database (and, recommended, a separate Preview database so PR previews do not write test posts into production):

### Option A — Cloudflare Dashboard

1. Open the [Cloudflare dashboard](https://dash.cloudflare.com) and go to **Storage & databases → D1 SQL database** (or **Workers & Pages → D1**).
2. Select **Create** and name the database `agely-board`.
3. *(Recommended)* Repeat and create `agely-board-preview` for pull-request previews.

### Option B — Wrangler CLI

Run from anywhere once logged in (`wrangler whoami`):

```sh
wrangler d1 create agely-board
wrangler d1 create agely-board-preview
```

---

## 2. Apply the SQL schema (optional)

`functions/api/board/_shared.ts` initializes the `board_profiles` and `board_replies` tables automatically on the first API request (`ensureBoardSchema`), so skipping this step will still work.

To apply `migrations/0001_board.sql` explicitly ahead of traffic:

- **Dashboard:** Open your D1 database → **Console** tab, paste the contents of `migrations/0001_board.sql`, and run it.
- *(Note: `wrangler d1 execute` expects a Wrangler configuration file; without one in the repository, use the D1 Console in the Cloudflare dashboard or let `ensureBoardSchema` create the tables on the first API call.)*

---

## 3. Bind `DB` on the `agely` Pages project

1. In the Cloudflare dashboard, go to **Workers & Pages** and select **`agely`**.
2. Go to **Settings → Bindings** (or **Functions → D1 database bindings**).
3. Add a binding for **Production**:
   - **Type:** D1 database
   - **Variable name:** `DB` *(must be exact)*
   - **D1 database:** `agely-board`
4. *(Recommended)* Add a binding for **Preview**:
   - **Type:** D1 database
   - **Variable name:** `DB` *(must be exact)*
   - **D1 database:** `agely-board-preview`
5. Save the bindings.

---

## 4. Verify build settings

Under **`agely` → Settings → Builds & deployments**:

- **Build command:** `bun run build:site` (or `bun run build`; Cloudflare Pages automatically sets `CF_PAGES=1`, which tells `vite.config.ts` to build the website to `dist/`, bundle the app at `dist/demo/`, copy `site/_routes.json`, and enable live `/api/board/*` calls).
- **Build output directory:** `dist`
- **Functions directory:** `functions` (auto-detected at repository root; `site/_routes.json` limits invocations to `/api/*` so static pages remain static).

---

## 5. Deploy and verify live

Bindings take effect on the next deployment:

1. Merge the feature branch pull request into `main` (or if already merged, go to **Deployments** on `agely` and click **Retry deployment** on the latest production deployment).
2. Check the status endpoint:
   - Open `https://agely.dev/api/board/status`
   - Expected JSON: `{"connected":true}`
3. Open `https://agely.dev/app` (redirects to `/demo/#/app`):
   - Confirm there is **no** dashed `"Stand-in board"` notice above **Share your experience**.
   - Under **What is connected**, **Board storage** should read: `Public board connected: profiles and replies are shared with all visitors.`
4. End-to-end check:
   - Post a profile via **Share your experience**.
   - Open `https://agely.dev/app` in a second browser or private window and confirm the profile is visible there without **Edit my profile** / **Remove my profile** controls.
   - Return to the original browser and remove the test profile if you only created it for testing.

---

## Troubleshooting

- **`/api/board/status` returns `{"connected":false,"reason":"no-database"}`:** The `DB` binding is not attached to that environment (Production vs. Preview), or a deployment has not run since saving the binding.
- **`/api/board/status` returns HTML instead of JSON:** Make sure `functions/` is at the repository root in the deployed commit and `CF_PAGES=1` was active during the Vite build.
- **Spam / rate limiting later:** Since the board requires no sign-in, you can add a Cloudflare WAF rate-limiting rule on `POST /api/board/*` in the `agely.dev` zone, or add Cloudflare Turnstile in a follow-up spec.
