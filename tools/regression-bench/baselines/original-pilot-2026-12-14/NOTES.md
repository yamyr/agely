# Original pilot baseline, 14 December 2026

Detectors: the pilot profile (typecheck, e2e typecheck, Vitest, catalogues, native assets, build,
visual pilot with 3 states × 2 viewports, full Playwright e2e). Base b9f06f6, cases/cases.json.
Toolchain: Bun 1.3.10, Playwright 1.65.1, Chromium revision 1255 (159.0.8154.6), macOS 15.6 arm64.

Integrity: case A1 started at 13:01:05 local time, 10 seconds before an in-progress state-aware
`e2e/visual.spec.ts` was removed from the source checkout. Its visual and e2e-typecheck detectors
loaded that file and failed on a missing import. The original record is kept as
`records/A1-unlabelled-input.contaminated/`; A1 was rerun alone with the original pilot and the
rerun replaces it in the score. Every other case ran exactly the pilot's three visual tests at both
viewports with a passing e2e typecheck, and the overlay inputs and six reference images were
byte-identical to the original pilot afterwards (checked against agely.zip and the recorded
SHA-256 values).

Visual change detection is not defect detection: N1 is an intended design change that the
visual detector flagged. It counts as a false positive here because the pilot cannot tell an
intended change from a regression.
