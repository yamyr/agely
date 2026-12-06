# Verification: Voice-First Onboarding, Example Problems & Sample Try-Out

Recorded on branch `007-voice-onboarding`.

## Automated checks run locally

| Check | Result | Notes |
| --- | --- | --- |
| `bunx tsc --noEmit` | Passed | Strict TypeScript across `src/` |
| `bunx tsc -p e2e/tsconfig.json` | Passed | Strict TypeScript across `e2e/` |
| `bun run test` | Passed | 47 files, 448 tests passed (Vitest) |
| `bun run check:i18n` | Passed | 950 messages, 17 complete draft locales, interpolation parity verified |
| `bun scripts/export-desktop.ts --check` | Passed | Embedded native `desktop/assets/*.json` fresh |
| `bun run build:site` & `bun run build` | Passed | Website and standalone app builds succeed |
| `bun run check:site` | Passed | No problems on 6 pages in 3 views and 7 languages |
| `bun run e2e` | Passed | 356 Playwright tests passed (desktop 1440×900 & min 960×640, mocked Web Speech onboarding, non-destructive retry, sample experts loader, axe WCAG 2.1 AA, 16px floor, keyboard focus, overflow) |
| `cargo fmt --manifest-path desktop/Cargo.toml --check` | Passed | Zero diffs |
| `cargo clippy --locked --manifest-path desktop/Cargo.toml --all-targets -- -D warnings` | Passed | Zero warnings |
| `cargo test --locked --manifest-path desktop/Cargo.toml` | Passed | 65 passed, 1 ignored opt-in real Codex test |
| `cargo deny --manifest-path desktop/Cargo.toml check` | Passed | Advisories, bans, licenses, sources ok |

## Not run locally

- Real microphone speech recognition with physical audio hardware, interactive GPUI window QA (`bun run desktop`), and the opt-in authenticated Codex test (`agent::tests::live_codex_check_and_one_turn`) were not run in this headless CLI session.
