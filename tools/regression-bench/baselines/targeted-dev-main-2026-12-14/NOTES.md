# Fast mode (targeted profile), development run on the 25 main cases (14 December 2026)

Development data: these results were read and used to check fast mode before it was frozen.
They are not an evaluation; the fresh set in cases/fastmode/ is.

Outcome: the same detections as full verification in all 25 cases; every check failing under full
verification (visual states, e2e journeys, unit files) also failed here. 15 cases ran targeted,
10 fell back to full. Total 57 min against 86 min for full verification.

One fix after reading this run: impact.mjs listed a state once per matching CSS class, so
fallback reasons showed counts such as "30/19 states". States are now deduplicated per file.
Recomputing the plans for all 25 cases after the fix changed none of them.
