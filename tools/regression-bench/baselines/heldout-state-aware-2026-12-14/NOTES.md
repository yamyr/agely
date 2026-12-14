# Held-out cases, state-aware profile, run once (14 December 2026)

Implementation: freeze 2 (dec1e9e = 6873107 plus one path fix found on the main set), from a clean
worktree. The 11 cases in cases/validation/ were written before any phase 2 improvement and were
byte-identical to 6873107 at the run. No result was read before this run, and nothing changed
after it. Per-case timings were in the normal range (e2e 158-200 s), so no case is suspect for
machine load. The gate-scan score is the separately labelled second view.
