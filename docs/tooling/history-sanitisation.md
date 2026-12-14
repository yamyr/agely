# Branch history sanitisation (14 December 2026)

Before publishing, the unpublished commits of `test/browser-visual-regression` and the local
`bench-freeze-2` branch were rewritten to remove machine-specific personal paths from benchmark
evidence. The evidence was captured tool output (Playwright, Vitest, the localiser), which
recorded the absolute paths of the throwaway worktrees.

## What was replaced

Only in the 152 JSON and Markdown evidence files under `tools/regression-bench/baselines/`, in
every commit that contained them:

| Original | Replacement |
| --- | --- |
| The macOS per-user temp folder (`/var/folders/…/T`, also with `/private`) | `$TMPDIR` |
| The agent session's scratch folder (`/private/tmp/claude-<uid>/s/…/scratchpad`) | `$SCRATCH` |
| Any other path under `/private/tmp/claude-<uid>` | `$TMP` |
| The home folder (also as `../../../Users/<name>` and `file:///Users/<name>`) | `~` |
| Any other occurrence of the account name | `user` |

Nothing else changed: commit messages, authors, committers, dates, file lists and all other file
contents are byte-identical. The commit author and committer identity was kept unchanged, as the
repository owner decided.

## Verification

- For each of the 9 commits, every changed file version equals the original with exactly these
  rules applied (422 file versions), and every changed JSON file still parses.
- No commit on a non-backup branch contains the account name, the temp folder or the scratch
  folder.
- Every saved `report.md` under `tools/regression-bench/baselines/` was re-scored from its
  sanitised records with the same result. This check found that
  `heldout-state-aware-2026-12-14/report.md` had been generated against the wrong case list
  ("Cases 0"); it was regenerated with `--set validation` in the commit that adds this file. Its
  numbers match those already reported.

## Original and rewritten commits

Benchmark records (`run.json` and similar) and some notes cite the original hashes, because they
record the commit that actually ran. Use this table to translate them.

| Original | Rewritten | Commit |
| --- | --- | --- |
| 092f3d9 | 092f3d9 (unchanged) | test(visual): add an opt-in browser visual regression pilot |
| d4000f9 | d4000f9 (unchanged) | test(visual): capture 19 walkthrough states with manifest and evidence |
| 6873107 | 28c4b4f | test(bench): add regression benchmark, impact analysis and fault localisation (freeze 1) |
| dec1e9e | 43f114a | fix(bench): resolve the worktree's real path before relativising test files (freeze 2, branch `bench-freeze-2`) |
| a2f7b4a | e7ad18e | test(bench): add report-only summary, separate gate-scan score, revert guard |
| 678f157 | 66747d9 | test(bench): add 12 fresh cases for evaluating change-aware fast mode |
| 70f90ec | 18f46b6 | test(bench): record the state-aware benchmark and mapping scores |
| cac29dc | 4e76c0c | test(bench): add change-aware fast mode (targeted profile) (freeze 3) |
| 039080c | 1315c55 | docs(bench): final before/after benchmark report and fresh-set records |

The rewritten commits have the same trees as the commits that ran, apart from the replaced
paths in evidence files, so the code under test is identical. The original history is kept only
on the owner's machine, as local backup branches and a git bundle; it is not published.
