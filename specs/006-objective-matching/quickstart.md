# Quickstart: Validating Objective Matching and Buyer Choice

## Prerequisites

Bun `1.3.10`, Rust stable, Xcode Command Line Tools, and Playwright Chromium (`bunx playwright install chromium` if browser binary needs updating).

## Automated checks

```sh
bunx tsc --noEmit
bun run test
bun run check:i18n
bun scripts/export-desktop.ts --check
bun run build
bunx tsc -p e2e/tsconfig.json
bun run e2e
bun run check:site
cargo fmt --manifest-path desktop/Cargo.toml --check
cargo clippy --locked --manifest-path desktop/Cargo.toml --all-targets -- -D warnings
cargo test --locked --manifest-path desktop/Cargo.toml
cargo deny --manifest-path desktop/Cargo.toml check
```

## Manual smoke check

1. Run `bun run dev` and open `http://localhost:1420/#/app`.
2. Sign in as a buyer, describe a contract-manufacturing problem, and confirm the brief with multiple seeded experts fitting the skill and budget.
3. Verify the match screen displays up to 3 top candidates with plain-language reasons and no manual skill-priority UI on expert onboarding.
4. Select the second candidate via `"Propose a session to <name>"`, reload on `#/app/buyer/proposal`, confirm the chosen expert stays selected, and send a proposal.
5. Run `AGELY_CODEX_BIN=/nonexistent AGELY_LOCALE=en bun run desktop` to verify the native GPUI walkthrough completes through Dev's match and session booking.
