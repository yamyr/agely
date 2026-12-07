# Quickstart Validation Guide: Free Message Board (`009-free-message-board`)

## 1. Automated Verification Commands

Run from the repository root:

```sh
bunx tsc --noEmit
bun run test
bun run check:i18n
bun scripts/export-desktop.ts --check
bun run build
bunx tsc -p e2e/tsconfig.json
bun run e2e
bun run check:site
```

And in `desktop/` (unchanged native app regression check):

```sh
cargo fmt --manifest-path desktop/Cargo.toml --check
cargo clippy --locked --manifest-path desktop/Cargo.toml --all-targets -- -D warnings
cargo test --locked --manifest-path desktop/Cargo.toml
cargo deny --manifest-path desktop/Cargo.toml check
```

## 2. Browser Walkthrough & Message Board Flow (Local Stand-In)

1. Run `bun run dev` and open `http://localhost:1420/#/app`.
2. Confirm the free message board opens immediately with zero sign-in screen and shows the local stand-in storage notice.
3. Click **Share your experience** (`#/app/post`), enter a display name, and answer the four guided prompts (either with suggested replies or custom career text).
4. On `#/app/review`, confirm the profile is not yet posted, edit a field or add an optional contact note, and click **Post my profile to the board**.
5. Confirm you land on `#/app/profile/:id`, post a public reply as a visitor, reload the page, and confirm both profile and reply remain.
6. Use **Edit my profile** to update a detail and verify the update persists; test **Remove my profile** and confirm removal returns to `#/app`.
7. Open `#/` and verify the scripted Margaret and Dev walkthrough still starts cleanly and stores nothing.

## 3. Local Cloudflare Pages Functions + D1 Testing

1. Run `bun run pages:dev` (which builds with `AGELY_SITE_BUILD=1 AGELY_BOARD_API=1` and starts `wrangler pages dev ./dist --d1=DB --compatibility-date=2026-06-18`).
2. Open `http://localhost:8788/demo/#/app`, post a profile from one browser window, open another window/incognito session to the same URL, and verify the shared profile and replies load from D1 and edit/remove controls are hidden in the second browser.

## 4. Production Cloudflare Pages Setup (for the repository owner)

1. Create a D1 database in Cloudflare (e.g. `agely-board`), and optionally run `migrations/0001_board.sql` against it (`wrangler d1 execute agely-board --remote --file=migrations/0001_board.sql`); `ensureBoardSchema` also initializes the tables on first request.
2. In the Cloudflare Pages project settings (**Settings → Functions → D1 database bindings**), bind variable name `DB` to that D1 database for Production (and optionally a separate D1 database for Preview).
3. Redeploy; `GET /api/board/status` will automatically report `{ "connected": true }` and switch `#/app` from the browser stand-in to live shared storage.
