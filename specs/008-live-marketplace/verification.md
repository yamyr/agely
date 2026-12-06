# Verification: Live Marketplace Adapters

Recorded on branch `008-live-marketplace` (stacked on `007-voice-onboarding`).

## Automated checks run locally

| Check | Result | Notes |
| --- | --- | --- |
| `bunx tsc --noEmit` | Passed | Strict TypeScript across `src/` |
| `bunx tsc -p worker/tsconfig.json` | Passed | Strict TypeScript across `worker/src/` |
| `bunx tsc -p e2e/tsconfig.json` | Passed | Strict TypeScript across `e2e/` |
| `bun run test` | Passed | 51 files, 499 tests passed (Vitest: includes all 5 remote port contract suites, Worker auth/D1/Stripe/webhook/LLM tests, cross-device booking flow, and runtime switching) |
| `bun run check:i18n` | Passed | 955 messages, 17 complete draft locales, interpolation parity verified |
| `bun scripts/export-desktop.ts --check` | Passed | Embedded native `desktop/assets/*.json` fresh |
| `bun run build:site` & `bun run build` | Passed | Website and standalone app builds succeed |
| `bun run check:site` | Passed | No problems on 6 pages in 3 views and 7 languages |
| `bun run e2e` | Passed | 356 Playwright tests passed (confirming offline default with `VITE_AGELY_API_URL` unset produces zero external requests) |
| `cargo fmt --manifest-path desktop/Cargo.toml --check` | Passed | Zero diffs |
| `cargo clippy --locked --manifest-path desktop/Cargo.toml --all-targets -- -D warnings` | Passed | Zero warnings |
| `cargo test --locked --manifest-path desktop/Cargo.toml` | Passed | 65 passed, 1 ignored opt-in real Codex test |
| `cargo deny --manifest-path desktop/Cargo.toml check` | Passed | Advisories, bans, licenses, sources ok |

## Not run locally (deferred for live credentials / deployment)

- Live deployment (`wrangler d1 create`, `wrangler deploy`) and live third-party API calls with real Stripe / Resend / OpenAI credentials were not executed in this session (kept isolated behind explicit secrets and `VITE_AGELY_API_URL` per `AGENTS.md`).
- Interactive GPUI window QA (`bun run desktop`) and the opt-in authenticated Codex test (`agent::tests::live_codex_check_and_one_turn`) were not run in this headless CLI session.
