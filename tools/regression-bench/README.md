# Regression benchmark and historical validation

Tooling for the visual regression pilot ([guide](../../docs/tooling/visual-regression.md)).
It measures what the platform detects; it does not change the app, its tests or its baselines.
Nothing here calls a model, so Codex, Claude Code and people run it the same way.

| Path | What it is |
| --- | --- |
| `cases/cases.json` | Controlled cases: category, defect or not, root-cause file and line, expected detectors |
| `cases/*.patch` | One patch per case against the base revision in `cases.json` |
| `bench.mjs` | Runs every case in a disposable worktree and scores the results |
| `history.mjs` | Runs historical revisions side by side and compares them |
| `detectors.mjs` | The checks the platform runs, as repository commands (`pilot` and `state-aware` profiles) |
| `impact.mjs` | Change impact estimate: states, unit tests and gates a diff can reach, and why |
| `impact-score.mjs` | Scores impact predictions against the states and tests that actually changed in a run |
| `localise.mjs` | Fault localisation: changed pixels → elements → changed CSS/TSX hunks; confirms by reverting one hunk |
| `states.mjs` | Captures every catalogued state in two revisions and compares them state by state |
| `visual-manifest.mjs` | Describes each reference image (app, screen, state, scenario, viewport, locale, renderer, commit) |
| `doctor.mjs` | Checks the toolchain against the repository's pins and prints install commands |
| `probe/` | Evidence probe for historical runs: 13 steps × 2 viewports, screenshots, axe, small text, runtime errors |
| `baselines/` | Kept summaries of benchmark runs, so later runs compare against the same numbers |
| `results/` | Raw run output (ignored by git) |

## Run

Requires the repository's own toolchain. `node tools/regression-bench/doctor.mjs` checks it:
Bun from `package.json` `packageManager`, packages from `bun.lock`, the Chromium revision the
locked Playwright expects, and Rust for the desktop checks. It prints install commands and
installs nothing.

```sh
node tools/regression-bench/bench.mjs --label baseline
node tools/regression-bench/bench.mjs --label quick --cases F1-overlap-touching --detectors unit
node tools/regression-bench/bench.mjs --score tools/regression-bench/results/<run>
node tools/regression-bench/bench.mjs --label phase2 --profile state-aware
node tools/regression-bench/bench.mjs --label heldout --profile state-aware --set validation
node tools/regression-bench/history.mjs --revs v0.1.3,v0.2.0,v0.2.1
node tools/regression-bench/states.mjs --revs v0.2.0,v0.2.1
node tools/regression-bench/impact.mjs --base main
node tools/regression-bench/impact-score.mjs tools/regression-bench/results/<state-aware run>
```

Localiser classes: **confirmed** only when reverting that one hunk makes every originally failing
check in the finding pass; **likely** when a changed CSS property, token, compiler error or
source-mapped exception frame points at the hunk; **possible** when the changed file can only
reach the failing state; **unknown** otherwise. Proximity, coverage and correlation never confirm.

`cases/validation/` holds held-out cases written before any phase 2 improvement. Run them only
to check that a gain generalises; do not tune detectors or states against them.

Each case gets a detached worktree under the system temp folder at the base revision. The pilot's
files are copied in from this checkout, the case patch is applied, `node_modules` is shared by
symlink and the worktree is removed afterwards. Cases run one at a time because the worktrees
share Vite's dependency cache. A run starts with an unpatched `CONTROL` case that repeats the
visual comparison five times, to measure screenshot reproducibility and environment noise.

## Scoring

- A defect case is a true positive when any detector fails, a false negative when none does.
- A negative case (intended visual change or behaviour-preserving refactor) is a false positive
  when any detector fails. The platform cannot yet tell an intended change from a regression,
  so an intended visual change counts against it until it can.
- Root cause: whether the platform's own failure output names the root-cause file, and the line
  within two lines. It measures what a person is shown, not what they could work out.
- Times are wall-clock seconds per detector on the machine that ran it.

## Adding a case

Make the change in a clean worktree at the base revision, save `git diff` as `cases/<id>.patch`,
and add its entry to `cases.json` with the root-cause line as it reads after the patch. A case
must be realistic, small and labelled with what a sound platform should report. Do not tune
cases to the current detectors: missed cases are the point.
