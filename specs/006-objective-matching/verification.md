# Verification: Objective Matching and Buyer Choice

Recorded on branch `006-objective-matching`.

## Automated checks run locally

| Check | Result | Notes |
| --- | --- | --- |
| `bunx tsc --noEmit` | Passed | Strict TypeScript across `src/` |
| `bunx tsc -p e2e/tsconfig.json` | Passed | Strict TypeScript across `e2e/` |
| `bun run test` | Passed | 43 files, 435 tests passed (Vitest) |
| `bun run check:i18n` | Passed | 923 messages, 17 complete draft locales, interpolation parity verified |
| `bun scripts/export-desktop.ts --check` | Passed | Embedded native `desktop/assets/*.json` fresh |
| `bun run build:site` & `bun run build` | Passed | Website and standalone app builds succeed |
| `cargo fmt --manifest-path desktop/Cargo.toml --check` | Passed | Zero diffs |
| `cargo clippy --locked --manifest-path desktop/Cargo.toml --all-targets -- -D warnings` | Passed | Zero warnings |
| `cargo test --locked --manifest-path desktop/Cargo.toml` | Passed | 65 passed, 1 ignored opt-in real Codex test |
| `cargo deny --manifest-path desktop/Cargo.toml check` | Passed | Advisories, bans, licenses, sources ok |

## Not run locally (covered by GitHub Actions CI)

- `bun run e2e` and `bun run check:site` were not executed locally because Playwright `1.65.1` requires Chromium revision `1255` (`~/Library/Caches/ms-playwright/` holds revision `1254` locally). Both run in GitHub Actions `e2e and website (Chromium)` on `macos-15`.
- Native GPUI visual window QA (`bun run desktop`) and the opt-in authenticated Codex test were not run in this headless CLI session.
