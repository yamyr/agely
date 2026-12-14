#!/usr/bin/env node
// Measures three mappings separately for a state-aware benchmark run. Measurement only.
//
//   node tools/regression-bench/mapping-score.mjs <results dir> [--cases cases.json]
//
// Forward  change → states/tests: impact.mjs selection against what failed (impact-score.mjs).
// Reverse  failing check → code: where the true root-cause line (±2) ranks among the localiser's
//          suspects, and whether impact.mjs's reachability suspects name its file.
// Confirmed root cause: the localiser marked the true line "confirmed" (a single-hunk revert made
//          the failing checks pass), and how many confirmations named a wrong line.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dir = path.resolve(process.argv[2]);
const here = path.dirname(fileURLToPath(import.meta.url));
const ci = process.argv.indexOf("--cases");
const cases = JSON.parse(readFileSync(ci > 0 ? process.argv[ci + 1] : path.join(here, "cases/cases.json"), "utf8")).cases;
const read = (f) => (existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : null);
const score = read(path.join(dir, "score.json"));
const forward = (() => {
  execFileSync("node", [path.join(here, "impact-score.mjs"), dir], { stdio: "ignore" });
  return read(path.join(dir, "impact-score.json"));
})();

const isTest = (f) => /(\.test\.[tj]sx?|\.spec\.[tj]s)$|^e2e\//.test(f);
const hit = (s, root) => s.file === root.file && root.line >= s.lines[0] - 2 && root.line <= s.lines[1] + 2;
const rows = [];
for (const c of cases) {
  if (!c.defect) continue;
  const row = (score?.rows ?? []).find((r) => r.id === c.id);
  const detected = row?.outcome === "TP";
  const lo = read(path.join(dir, c.id, "localise", "localise.json"));
  const imp = read(path.join(dir, c.id, "impact.json"));
  const out = { id: c.id, category: c.category, detected, root: `${c.root_cause.file}:${c.root_cause.line}`, findings: lo?.length ?? 0 };
  if (detected && lo) {
    // Rank of the true line in each finding's ordered suspects; best over findings.
    let best = null, wrongConfirmed = 0, confirmed = false, likelyOrBetter = false, anyFile = false;
    for (const f of lo) {
      f.suspects.forEach((s, i) => {
        if (hit(s, c.root_cause)) { best = best === null ? i + 1 : Math.min(best, i + 1); if (s.classification === "confirmed") confirmed = true; if (s.classification !== "possible") likelyOrBetter = true; }
        if (s.file === c.root_cause.file) anyFile = true;
        if (!hit(s, c.root_cause) && s.classification === "confirmed" && !isTest(s.file)) wrongConfirmed += 1;
      });
    }
    // Cases whose defect is the test change itself (T*) also count a hit on the test line.
    Object.assign(out, { rank: best, top1: best === 1, top3: best !== null && best <= 3, fileNamed: anyFile, confirmed, likelyOrBetter, wrongConfirmed });
  }
  if (detected && imp) out.impactReverseFile = (imp.suspects ?? []).some((s) => s.candidates.some((x) => x.startsWith(`${c.root_cause.file}:`)));
  rows.push(out);
}
const det = rows.filter((r) => r.detected);
const withLo = det.filter((r) => r.findings > 0);
const n = (f) => withLo.filter(f).length;
const s = {
  forward: forward && {
    cases: forward.cases, affectedStates: forward.affectedStates, missedStates: forward.missedStates, stateRecall: forward.stateRecall,
    selectedShare: forward.selectedShare, falsePositiveStates: forward.falsePositiveStates, uncertainCases: forward.uncertainCases,
    unitFailing: forward.unitFailing, unitMissed: forward.unitMissed,
  },
  reverse: { detectedDefects: det.length, withReport: withLo.length, top1: n((r) => r.top1), top3: n((r) => r.top3), fileNamed: n((r) => r.fileNamed), notFound: n((r) => r.rank === null) },
  confirmed: { confirmedAtRoot: n((r) => r.confirmed), likelyOrBetterAtRoot: n((r) => r.likelyOrBetter), wrongConfirmations: withLo.reduce((a, r) => a + (r.wrongConfirmed ?? 0), 0) },
  rows,
};
writeFileSync(path.join(dir, "mapping-score.json"), `${JSON.stringify(s, null, 2)}\n`);
const pct = (a, b) => (b ? `${((100 * a) / b).toFixed(0)}%` : "n/a");
const L = [
  `# Mapping accuracy: ${path.basename(dir)}`, "",
  "## Forward: change → states and tests (impact.mjs)", "",
  s.forward ? `- States that actually changed: ${s.forward.affectedStates}; selected beforehand: ${s.forward.affectedStates - s.forward.missedStates} (recall ${pct(s.forward.affectedStates - s.forward.missedStates, s.forward.affectedStates)}), missed ${s.forward.missedStates}` : "- not available",
  s.forward ? `- Share of states selected: ${(100 * s.forward.selectedShare).toFixed(1)}%; selected but unchanged: ${s.forward.falsePositiveStates}; cases where every state was selected as uncertain: ${s.forward.uncertainCases} of ${s.forward.cases}` : "",
  s.forward ? `- Failing unit test files: ${s.forward.unitFailing}; not predicted: ${s.forward.unitMissed}` : "", "",
  "## Reverse: failing check → code (localise.mjs)", "",
  `- Detected defects: ${s.reverse.detectedDefects}; with a localiser report: ${s.reverse.withReport}`,
  `- True root-cause line ranked first: ${s.reverse.top1} (${pct(s.reverse.top1, s.reverse.withReport)}); in the top three: ${s.reverse.top3}; file named at all: ${s.reverse.fileNamed}; not found: ${s.reverse.notFound}`, "",
  "## Confirmed root cause (single-hunk revert)", "",
  `- True line confirmed: ${s.confirmed.confirmedAtRoot} of ${s.reverse.withReport}; likely or confirmed: ${s.confirmed.likelyOrBetterAtRoot}; confirmations of a wrong product line: ${s.confirmed.wrongConfirmations}`, "",
  "| Case | Detected | Root cause | Rank | Class at root | Wrong confirmations | impact.mjs names file |", "| --- | --- | --- | --- | --- | --- | --- |",
  ...rows.map((r) => `| ${r.id} | ${r.detected ? "yes" : "no"} | ${r.root} | ${r.rank ?? "—"} | ${r.detected ? (r.confirmed ? "confirmed" : r.likelyOrBetter ? "likely" : r.rank ? "possible" : "not found") : "—"} | ${r.wrongConfirmed ?? "—"} | ${r.impactReverseFile === undefined ? "—" : r.impactReverseFile ? "yes" : "no"} |`),
];
writeFileSync(path.join(dir, "mapping-score.md"), `${L.join("\n")}\n`);
console.log(L.join("\n"));
