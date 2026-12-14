#!/usr/bin/env node
// Scores impact.mjs predictions against what actually happened in a state-aware benchmark run.
//
//   node tools/regression-bench/impact-score.mjs <results dir>
//
// Per case, ground truth comes from the same run's full suites, which always run in full:
//   state affected   its screenshot differed, or it raised an unexpected alert or diagnostic, at
//                    either viewport (visual.json)
//   unit affected    a Vitest file with a failing test (vitest.json)
// A prediction miss (FN) is a state or test file that changed but was not selected. Selecting
// extra (FP) costs time only. The prediction is never used to skip a check.
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const dir = path.resolve(process.argv[2]);
const read = (f) => (existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : null);
const rows = [];
// Titles of the catalogued states, for impact.json files written before impact.mjs listed them.
const CATALOGUE = Object.fromEntries([...readFileSync(path.join(path.dirname(new URL(import.meta.url).pathname), "../../e2e/visualStates.ts"), "utf8")
  .matchAll(/snapshot: "([^"]+)"[^\n]*?screen: "([^"]+)", state: "([^"]+)"/g)]
  .map(([, snap, screen, state]) => [snap, ["welcome", "pricing", "expert-matching"].includes(snap) ? `visual walkthrough: ${snap}` : `visual walkthrough: ${screen} / ${state}`]));

for (const id of readdirSync(dir).sort()) {
  const impact = read(path.join(dir, id, "impact.json"));
  const visual = read(path.join(dir, id, "visual.json"));
  if (!impact || !visual || id === "CONTROL" || id.includes(".")) continue; // ".overloaded" etc. are set-aside records
  const all = new Set(), affected = new Map();
  // A state that was never reached fails before attaching its manifest: map its title back.
  const byTitle = Object.fromEntries(Object.entries(impact.titles ?? CATALOGUE).map(([snap, title]) => [title, snap]));
  const walk = (s) => {
    for (const sp of s.specs ?? []) for (const t of sp.tests ?? []) {
      const r = t.results[t.results.length - 1];
      const meta = (r.attachments ?? []).find((a) => a.name === "visual-state.json");
      const snap = meta ? JSON.parse(meta.body ? Buffer.from(meta.body, "base64").toString("utf8") : readFileSync(meta.path, "utf8")).snapshot.replace(/\.png$/, "") : byTitle[sp.title] ?? sp.title.replace(/^visual walkthrough: /, "");
      all.add(snap);
      if (t.status === "unexpected") {
        for (const e of r.errors ?? []) {
          const text = String(e.message ?? "");
          const kind = /Screenshot comparison failed|pixels .*different|Expected an image|snapshot .* doesn't exist/i.test(text) ? "pixels" : /validation message|unexpected alert/i.test(text) ? "alert" : /runtime errors while reaching/i.test(text) ? "diagnostics" : "unreached";
          (affected.get(snap) ?? affected.set(snap, new Set()).get(snap)).add(`${t.projectName}:${kind}`);
        }
      }
    }
    for (const c of s.suites ?? []) walk(c);
  };
  for (const s of visual.suites ?? []) walk(s);
  const predicted = new Set(Object.keys(impact.selected));
  const fn = [...affected.keys()].filter((s) => !predicted.has(s));
  const fp = [...predicted].filter((s) => all.has(s) && !affected.has(s));
  const vit = read(path.join(dir, id, "vitest.json"));
  const failingUnit = new Set();
  for (const f of vit?.testResults ?? []) if ((f.assertionResults ?? []).some((a) => a.status === "failed") || f.status === "failed") failingUnit.add(f.name.replace(/^.*?\/(src|site)\//, "$1/"));
  const unitFn = [...failingUnit].filter((f) => !impact.unitTests.includes(f));
  rows.push({
    id, states: all.size, predicted: predicted.size, affected: [...affected.keys()], uncertain: impact.uncertain,
    fn, fpCount: fp.length, unitPredicted: impact.unitTests.length, unitFailing: [...failingUnit], unitFn,
    gate: impact.gate.map((g) => `${g.severity} ${g.confidence}/10 ${g.summary}`),
    reasons: Object.fromEntries([...affected.keys()].map((s) => [s, impact.selected[s] ?? ["NOT SELECTED"]])),
    kinds: Object.fromEntries([...affected].map(([k, v]) => [k, [...v]])),
  });
}

const sum = (f) => rows.reduce((a, r) => a + f(r), 0);
const aff = sum((r) => r.affected.length), miss = sum((r) => r.fn.length);
const pred = sum((r) => Math.min(r.predicted, r.states)), tot = sum((r) => r.states);
const s = {
  cases: rows.length,
  stateRecall: aff ? (aff - miss) / aff : null, affectedStates: aff, missedStates: miss,
  selectedShare: tot ? pred / tot : null, uncertainCases: rows.filter((r) => r.uncertain).length,
  falsePositiveStates: sum((r) => r.fpCount),
  unitFailing: sum((r) => r.unitFailing.length), unitMissed: sum((r) => r.unitFn.length),
  rows,
};
writeFileSync(path.join(dir, "impact-score.json"), `${JSON.stringify(s, null, 2)}\n`);
const pct = (x) => (x === null ? "n/a" : `${(x * 100).toFixed(1)}%`);
const L = [
  `# Impact prediction vs observed change: ${path.basename(dir)}`, "",
  `Cases ${s.cases}. Affected states ${aff}, missed by the prediction ${miss} (state recall ${pct(s.stateRecall)}).`,
  `States selected ${pred} of ${tot} (${pct(s.selectedShare)}); selected but unchanged ${s.falsePositiveStates}; uncertain (all selected) in ${s.uncertainCases} case(s).`,
  `Failing unit test files ${s.unitFailing}, not predicted ${s.unitMissed}.`, "",
  "| Case | Selected | Affected states | Missed | Unit failing / missed | Gate |", "| --- | --- | --- | --- | --- | --- |",
  ...rows.map((r) => `| ${r.id} | ${r.uncertain ? "all (uncertain)" : `${r.predicted}/${r.states}`} | ${r.affected.join(", ") || "—"} | ${r.fn.join(", ") || "—"} | ${r.unitFailing.length} / ${r.unitFn.length} | ${r.gate.join("; ") || "—"} |`),
];
writeFileSync(path.join(dir, "impact-score.md"), `${L.join("\n")}\n`);
console.log(L.join("\n"));
