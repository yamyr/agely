# Research: Live Marketplace Adapters

## Decisions

1. **Cloudflare Workers + D1 (`worker/`) with Zero Extra Runtime Dependencies**
   - **Decision**: Build the live backend as a standard TypeScript Cloudflare Worker (`worker/src/index.ts`) using `wrangler.jsonc` (`compatibility_date: "2026-12-07"`, `"compatibility_flags": ["nodejs_compat"]`, Workers Logs + Traces enabled), D1 SQLite migrations (`worker/migrations/0001_init.sql`), Web Crypto (`HMAC-SHA256`, `SHA-256`, `crypto.subtle.timingSafeEqual`, `crypto.getRandomValues`, `crypto.randomUUID`), and native `fetch` against Stripe, Resend, and OpenAI-compatible APIs.
   - **Rationale**: Zero third-party SDK dependencies (no licence review risk or bundle bloat), reuses the paid Cloudflare plan (`site/costs/costs.json`), and ensures secrets remain strictly in Wrangler runtime secrets.
   - **Alternatives considered**: Supabase JS client or Express/Node server; rejected because Cloudflare Workers + D1 fits the existing Cloudflare hosting budget and avoids adding runtime server fees or heavy packages.

2. **Atomic `StorePort.transaction` via Buffered Operations + Worker D1 Batch**
   - **Decision**: `makeRemoteStore` runs `work(tx)` against a read-your-writes local overlay buffer and sends all accumulated `put`/`remove` operations atomically to `POST /api/store/transaction`, which runs `DB.batch(...)` and rejects on conflicting confirmed session overlaps or unauthorized mutations. If `work` throws before returning, zero HTTP writes are sent.
   - **Rationale**: Satisfies `storeContract`'s rollback semantics over stateless HTTP without holding open multi-request database locks across the network.

3. **Stripe Manual-Capture PaymentIntents + Constant-Time Webhook Verification**
   - **Decision**: Implement `PaymentsPort` via Stripe REST API (`POST /v1/payment_intents` with `capture_method=manual` and `Idempotency-Key: agely-hold-${key}`, `POST /v1/payment_intents/{id}/capture` on `release`, `POST /v1/payment_intents/{id}/cancel` on `lift`), plus `POST /api/payments/setup` (Stripe SetupIntent/Checkout) for buyer card saving and `POST /api/webhooks/stripe` verified with Web Crypto HMAC-SHA256 + `timingSafeEqual`.
   - **Rationale**: Matches Spec 004's exact hold-then-release flow without prematurely charging buyers or needing Stripe SDK dependencies.

4. **Jitsi Meet Rooms & Structured LLM Extraction with Deterministic Fallback**
   - **Decision**: `MeetingsPort` generates unique Jitsi rooms (`https://meet.jit.si/agely-${uuid}`, `standIn: false`). `AgentPort` calls an OpenAI-compatible chat completions endpoint when `LLM_API_KEY` is configured, validates returned skill tags strictly against `CATALOGUE`, and falls back deterministically to the shared `makeStandInAgent()` extraction rules when unconfigured or unreachable.
   - **Rationale**: Guarantees valid catalogue tags, zero invented skills, $0 meeting SaaS cost, and deterministic graceful degradation.

5. **Environment-Gated Runtime Switch (`VITE_AGELY_API_URL`)**
   - **Decision**: `src/product/runtime.ts` connects the remote adapters only when `VITE_AGELY_API_URL` is configured (and `?mode=standin` is absent), preserving 100% offline local stand-ins for `agely.dev` previews and Playwright offline suites.
   - **Rationale**: Obeys Constitution Principle III ("Honest by Default") and keeps static/CI builds green with zero live network assumptions.
