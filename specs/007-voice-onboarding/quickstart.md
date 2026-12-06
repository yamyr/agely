# Quickstart Validation: 007-voice-onboarding

Run from the repository root (`marketplace-launch` worktree):

1. Typecheck & unit/component/contract tests:
   ```sh
   bunx tsc --noEmit
   bunx tsc -p e2e/tsconfig.json
   bun run test
   ```
2. Localization & native asset parity:
   ```sh
   bun run check:i18n
   bun scripts/export-desktop.ts --check
   ```
3. Build, website audit & full Playwright suite (includes mocked Web Speech voice onboarding journey, example-problems matching, non-destructive unmatched retry, sample experts loader, axe WCAG 2.1 AA, 16px floor, 56px controls, focus rings):
   ```sh
   bun run e2e
   bun run check:site
   bun run build
   ```
4. Native Rust checks:
   ```sh
   cargo fmt --manifest-path desktop/Cargo.toml --check
   cargo clippy --locked --manifest-path desktop/Cargo.toml --all-targets -- -D warnings
   cargo test --locked --manifest-path desktop/Cargo.toml
   cargo deny --manifest-path desktop/Cargo.toml check
   ```
