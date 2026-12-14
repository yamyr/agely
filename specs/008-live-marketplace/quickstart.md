# Quickstart Validation: 008-live-marketplace

1. Run TypeScript checks across both frontend and Worker:
   ```sh
   bunx tsc --noEmit
   bunx tsc -p worker/tsconfig.json
   bunx tsc -p e2e/tsconfig.json
   ```
2. Run Vitest (includes all 5 port contract suites against remote adapters + Worker router + Stripe/Resend/LLM mocks + D1 test store):
   ```sh
   bun run test
   ```
3. Run offline & localization invariants (confirm default `VITE_AGELY_API_URL` unset stays 100% offline):
   ```sh
   bun run check:i18n
   bun scripts/export-desktop.ts --check
   bun run e2e
   bun run check:site
   bun run build
   ```
4. Live Cloudflare deployment (explicit human step after setting secrets):
   - Apply pending files in `worker/migrations/` in numerical order before starting this Worker.
     A new database needs `0001_init.sql`, `0002_session_calendar.sql`, `0003_proposal_decisions.sql`
     and `0004_final_proposals.sql`.
     Apply each file once. Migration 0003 creates the view and trigger for conditional decisions.
     Migration 0004 protects saved decisions from older clients that send unconditional writes.
     Switch connected clients to the new build after updating the Worker. Old Workers ignore
     the new decision condition and cannot check the time of an acceptance.
     For an existing database, coordinate the migration and Worker change in one maintenance window.
     Older Workers cannot confirm a session after migration 0002, and this Worker needs the new columns for writes.
   - The first new confirmation for each expert fills in verified calendar times for existing bookings in the same transaction.
     An unreadable confirmed time blocks new bookings for that expert until the record is corrected or cancelled.
     The migration leaves existing JSON and timestamps intact. Run `bun run test worker` to check this locally
     with a temporary SQLite database and no service connections.
   - Set secrets (`wrangler secret put SESSION_SECRET`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `RESEND_API_KEY`, `LLM_API_KEY`)
   - Deploy Worker (`wrangler deploy --config worker/wrangler.jsonc`) and build Pages with `VITE_AGELY_API_URL`.
