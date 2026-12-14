# Agely browser visual regression pilot

## Repository assessment

The existing Playwright projects use Chromium at 1440 × 900 and 960 × 640. They start Vite on a dedicated port and exercise the walkthrough through public controls. `jumpTo()` reaches Pricing and Match with the scripted decisions filled in. `visitEveryStep()` already drives the full walkthrough for layout and accessibility checks. The browser preview agent fixture can hold the agent status and footer version steady. The marketplace helpers seed fictional experts and drive stand-in sign-in for later coverage.

The existing live lifecycle tests and website checker save screenshots for manual inspection. The pilot adds reference comparisons using Playwright's built-in PNG comparison, diff attachments and HTML reports.

| Walkthrough screen | Representative state for screenshot coverage |
| --- | --- |
| Welcome | Scripted demo with agent unavailable in the browser **(pilot)** |
| Expert interview | Scripted opening and completed conversation |
| Expert profile | Draft and published profile |
| Pricing | Suggested range and unconfirmed draft **(pilot)** |
| Buyer conversation | Scripted opening and completed conversation |
| Buyer brief | Suggested brief and confirmed brief |
| Expert matching | Scripted match with price overlap **(pilot)**, later add no-match |
| Proposal | Valid draft and invalid input |
| Acceptance | Pending proposal and accepted or declined response |
| Booked session | Confirmed booking and simulated payment hold |
| Debrief | Scripted opening and completed conversation |
| Workflow | Suggested workflow and approval |
| Expert engine | Completed session, earnings and approved workflow |

Marketplace states for later coverage include sign-in and role selection, expert interview and profile, pricing, buyer brief and match, proposal, expert inbox, session and simulated payment, account and earnings, and validation or error states. Its persisted data, generated IDs, connected adapters and date-sensitive states need controlled scenarios. Walkthrough booking dates also depend on the current clock.

The pilot needs a clean English browser context, stable fixture data, a settled agent status and locally loaded fonts. The shared theme uses bundled Fraunces and the operating system's body font. The Chromium build, macOS version and CPU architecture can affect text and control rendering. App focus changes and pointer hover can also change the capture state. The current browser CI runs Chromium on `macos-15`. A runner calibration is required before integrating visual comparisons, since that label alone does not establish a pixel-identical environment.

## Implementation plan

1. Create `e2e/visual.spec.ts` with one test per screen and stable screenshot IDs. Reuse `jumpTo()`, the preview agent fixture and the stock Playwright browser context. Wait for the target view, agent status on Welcome and `document.fonts.ready`. Capture full pages to include controls below the fold at both widths.
2. Create `playwright.visual.config.ts` by extending the existing Playwright config. Save project- and OS-specific baselines under `e2e/visual-baselines/`. Require explicit snapshot updates and produce an HTML report. Update `playwright.config.ts` to keep the pilot opt-in, `e2e/tsconfig.json` to include the new config and `ATTRIBUTION.md` to record the generated reference images. Link this guide from `CONTRIBUTING.md`. Have Vite ignore Playwright output directories so generated HTML cannot reload a page during a parallel run.
3. Use the existing locked Bun and Playwright setup with its bundled Chromium. There are no new project dependencies or services.
4. Generate six references on one recorded environment. Repeat comparisons against unchanged code. Change background, control height, font size, spacing and radius independently in `src/ui/tokens.css`, restoring the file after each run. Verify failures, image triplets and HTML reports. Confirm a missing reference fails without creating a new baseline, then restore everything and rerun the browser checks.

### Constitution check

The repository requires Spec Kit artifacts for app features under `src/` and `desktop/`. This guide records the assessment, plan and verification for the tooling change. Keep the existing accessibility and functional checks, use fictional data and record image provenance. The token edits are temporary validation inputs.

## Run the pilot

Use Bun 1.3.10 and install the lockfile's Chromium build. The initial references use the app at `b9f06f6`, captured with Playwright 1.65.1 and Chrome Headless Shell 159.0.8154.6 (Chromium revision 1255) on Apple Silicon macOS 15.6 (24G84). The two viewport sizes are 1440 × 900 and 960 × 640. Images have the viewport width and the full document height.

```sh
bun install --frozen-lockfile
bunx playwright install chromium
bunx playwright test --config playwright.visual.config.ts --repeat-each=3
```

`playwright.visual.config.ts` uses the existing projects, web server and browser fixture. The comparison allows zero differing pixels at Playwright's threshold of zero. The visual command reports missing baselines as failures and leaves the reference directory untouched. To create missing baselines on the documented renderer, pass `--update-snapshots=missing` explicitly.

```sh
bunx playwright test --config playwright.visual.config.ts --update-snapshots=missing
bunx playwright show-report playwright-report/visual
```

For an intended change, review the report before refreshing its reference. A failure shows the baseline, actual and diff in the test's screenshot panel. To refresh one reviewed image explicitly, run the command below and review the resulting PNG diff before committing it.

```sh
bunx playwright test --config playwright.visual.config.ts \
  --project desktop-1440x900 --grep 'visual walkthrough: pricing' --update-snapshots=changed
```

Reference images live in `e2e/visual-baselines/darwin/<project>/`. Keep the generated run artifacts in the ignored `test-results/` and `playwright-report/` directories. Run the existing functional and accessibility suite with `bun run e2e`. Run the two suites in sequence within one checkout so each can start its own Vite process.

## Reproduce the token validation

Use a disposable copy of the pilot and change one value from the table below in `src/ui/tokens.css`. For each change, run the comparison without snapshot updates. The command should exit with status 1. Open its HTML report, inspect the three images for each failed case and restore `src/ui/tokens.css` before applying the next change.

```sh
PLAYWRIGHT_HTML_OUTPUT_DIR=playwright-report/validation/background \
  bunx playwright test --config playwright.visual.config.ts
bunx playwright show-report playwright-report/validation/background
```

Choose a fresh report folder for each token. To test the missing-reference guard, temporarily move `e2e/visual-baselines/darwin/desktop-1440x900/welcome.png` out of the reference directory. Rerun with `--project desktop-1440x900 --grep welcome` and verify the failure and absence of a new PNG at the reference path. Restore the PNG and rerun the full visual suite.

| Mutation | Token | Original | Temporary |
| --- | --- | --- | --- |
| Background colour | `--bg` | `#f7f5f1` | `#e7eef7` |
| Button height | `--control-h` | `56px` | `44px` |
| Font size | `--text-title` | `clamp(32px, 2.4vw, 40px)` | `clamp(28px, 2vw, 34px)` |
| Spacing | `--space-4` | `16px` | `24px` |
| Border radius | `--card-radius` | `20px` | `0px` |

## Pilot results

| Check | Observed result |
| --- | --- |
| Initial capture | Six PNGs with the correct viewport widths and full-page content |
| Unchanged build, two runs of three repetitions | 36 of 36 comparisons passed with zero observed false positives or unstable screenshots in this environment. |
| Five independent token mutations | All six screen/viewport combinations failed for each mutation. Each of the 30 failures had an expected, actual and diff image and an HTML report entry. All five reports rendered their comparison views in Chromium. |
| Missing reference | The selected Welcome test failed and left its baseline path empty. |
| Restored CSS and reference | Six of six passed. SHA-256 hashes of all reference PNGs matched the original references. |

Button height, font size and spacing also changed the full-page image height. Playwright still produced a diff for each of those mismatches. The token edits ran in a disposable copy, with the original CSS restored after each experiment.

The final functional and accessibility run passed all 430 Playwright tests, and Vitest passed all 923 tests. Browser and e2e type checks, the production build, website checks, translation integrity, native asset consistency, Rust formatting, Clippy and the license and advisory checks also passed. The Rust suite passed 117 tests and skipped its opt-in authenticated Codex test.

## Limits and next phase

This pilot covers one scripted English state per selected screen. Existing layout, keyboard and axe checks provide the accessibility assertions. Exact image comparison depends on the rendering environment, and the macOS GitHub Actions runner has yet to be calibrated against these references.

Extend the walkthrough using `visitEveryStep()` and stable scenario names. Pin the browser clock for date-bearing states and add explicit keyboard-focus captures for critical controls. Then verify the full set on the `macos-15` runner before enabling an advisory CI job that compares against target-branch baselines and uploads reports for review.

## State-aware capture (phase 2)

`e2e/visualStates.ts` lists 19 walkthrough states, each with a stable checkpoint identity
(`app/screen/state` plus the viewport), the scenario that reaches it, the components that render
it and why it matters. They include blocked, validation, read-only and other-expert states that
the pilot's three captures never reached. The pilot's three titles and images are unchanged.

Each capture attaches three things to the Playwright report:

| Attachment | Contents |
| --- | --- |
| `visual-state.json` | App, screen, state, scenario, viewport, locale, renderer (browser, platform, architecture, OS), commit, components, alerts, runtime diagnostics with source-mapped lines |
| `evidence.json` | Every visible element's stable key, box in screenshot coordinates, text, field value and a fixed set of computed styles, read after animations finish |
| screenshot triplet on failure | Expected, actual and diff images |

A state fails when it cannot be reached, when an alert appears where none is expected (or is
missing where one is), when the page logs an error, throws or a request fails, or when a pixel
differs. The clock is fixed so booked-session dates do not move.

### Reviewing references

`e2e/visual-baselines/manifest.json` describes every reference image and records its SHA-256.
New entries start with `"reviewed": null`. Recording a reviewer is a person's action after
looking at the image. No tool in this repository sets it.

```sh
node tools/regression-bench/visual-manifest.mjs check   # 0 all reviewed, 3 some unreviewed, 1 changed/missing/undescribed
```

The 32 references added for the new states were captured at `092f3d9` and await review.

## Toolchain

The repository pins Bun in `package.json` and CI. The lockfile pins Playwright, which fixes the
Chromium revision. CI uses stable Rust and installs `cargo-deny`. To check a machine:

```sh
node tools/regression-bench/doctor.mjs
```

It compares the installed tools with those pins and prints install commands. It installs
nothing. Install commands for a fresh macOS machine:

```sh
curl -fsSL https://bun.sh/install | bash -s "bun-v1.3.10"
bunx playwright install chromium
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y --profile minimal -c rustfmt,clippy
cargo install --locked cargo-deny@0.22.3
bun install --frozen-lockfile
```

## Benchmark, impact and fault localisation

`tools/regression-bench/` measures what the checks catch. See its README for the details. It
runs 25 controlled cases and historical revisions in disposable worktrees. It estimates which
states a change can reach (`impact.mjs`). For each failing check it traces changed pixels to
elements, changed CSS properties and tokens to diff hunks, and exceptions to source lines
(`localise.mjs`). A suspect is **confirmed** only when reverting that one hunk in a throwaway
worktree makes the failing check pass. `report.mjs` assembles one report from a run. Its checks
follow `/gstack-verify` and its gate findings follow `/gstack-review` Step 4. Nothing in these
tools calls a model, updates a reference or edits application code outside a throwaway worktree.

## Proposed advisory CI job

This is a proposal only. It is not in `.github/workflows/`. It adds no blocking gate and changes
no existing job. It uses the same runner and pins as the e2e job:

```yaml
  visual:
    name: visual states (advisory)
    runs-on: macos-15
    timeout-minutes: 20
    continue-on-error: true   # advisory until the runner is calibrated
    steps:
      - uses: actions/checkout@v7
      - uses: oven-sh/setup-bun@v2
        with:
          bun-version: ${{ env.BUN_VERSION }}
      - run: bun install --frozen-lockfile
      - run: bunx playwright install chromium
      - name: reference manifest
        run: node tools/regression-bench/visual-manifest.mjs check || [ $? -eq 3 ]
      - name: visual states
        env:
          PLAYWRIGHT_JSON_OUTPUT_FILE: visual.json
          GIT_COMMIT: ${{ github.sha }}
        run: bunx playwright test --config playwright.visual.config.ts --reporter=json,html
      - name: impact and fault report
        if: failure()
        run: |
          node tools/regression-bench/impact.mjs --base origin/${{ github.base_ref }} --failed visual.json --json impact.json || true
      - uses: actions/upload-artifact@v7
        if: always()
        with:
          name: visual-states
          path: |
            visual.json
            impact.json
            test-results/visual/
            playwright-report/visual/
          if-no-files-found: ignore
```

The job never passes `--update-snapshots`, so it cannot create or replace a reference. Before
it can become blocking:

1. Calibrate the runner. On a `workflow_dispatch` run, compare the committed references at an
   unchanged commit several times. The local references come from macOS 15.6 on Apple Silicon.
   Matching OS and browser labels alone does not prove the runner renders the same pixels.
2. If they differ, capture runner references in a reviewed pull request instead of loosening
   the zero-pixel threshold.
3. Review all 38 manifest entries.
