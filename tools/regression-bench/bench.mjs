#!/usr/bin/env node
// Regression detection benchmark. For each case: a disposable worktree at the base revision,
// the visual pilot overlaid from this checkout, the case patch applied, then every detector run.
// The source checkout and its baselines are never modified.
//
//   bun tools/regression-bench/bench.mjs --label baseline [--cases V1-...,F1-...] [--detectors unit,visual]
//   bun tools/regression-bench/bench.mjs --score <results-dir>      # rescore without rerunning
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { DEFAULT_DETECTORS, DETECTORS, STATE_AWARE_DETECTORS, TARGETED_DETECTORS } from "./detectors.mjs";
import { applyPatch, BENCH_DIR, PILOT_OVERLAY, createWorktree, git, overlay, readJson, removeWorktree, REPO, writeJson } from "./lib.mjs";

const { values: args } = parseArgs({
  options: {
    label: { type: "string", default: "run" },
    cases: { type: "string" },
    detectors: { type: "string" },
    "control-repeat": { type: "string", default: "5" },
    // Fast mode: the e2e coverage map built by e2e-map.mjs at the cases' base commit.
    "e2e-map": { type: "string" },
    "no-control": { type: "boolean", default: false },
    score: { type: "string" },
    keep: { type: "boolean", default: false },
    // "main": the 25 cases used while improving the platform. "validation": held-out cases,
    // written before any improvement and run only to check that gains generalise.
    set: { type: "string", default: "main" },
    // "pilot": the original detectors. "state-aware": adds the impact report.
    profile: { type: "string", default: "pilot" },
  },
});

const caseDir = path.join(BENCH_DIR, args.set === "main" ? "cases" : `cases/${args.set}`);
const manifest = readJson(path.join(caseDir, "cases.json"));

if (args.score) {
  console.log(report(score(args.score)));
  process.exit(0);
}

const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const outRoot = path.join(BENCH_DIR, "results", `${args.label}-${stamp}`);
const detectors = args.detectors ? args.detectors.split(",") : args.profile === "targeted" ? TARGETED_DETECTORS : args.profile === "state-aware" ? STATE_AWARE_DETECTORS : DEFAULT_DETECTORS;
const wanted = args.cases ? new Set(args.cases.split(",")) : null;
const cases = manifest.cases.filter((c) => !wanted || wanted.has(c.id));
const source = { head: git(["rev-parse", "--short", "HEAD"]), dirty: git(["status", "--porcelain"]) !== "" };
writeJson(path.join(outRoot, "run.json"), { label: args.label, set: args.set, overlay: PILOT_OVERLAY, base: manifest.base, detectors, source, started: new Date().toISOString(), node: process.version });

const baseEvidenceFile = path.join(outRoot, "base-evidence.json");
/** Element evidence of the unpatched control, keyed like localise.mjs expects: "project|title". */
function evidenceMap(file) {
  const map = {};
  const walk = (s) => {
    for (const sp of s.specs ?? []) for (const t of sp.tests ?? []) for (const r of t.results ?? []) {
      const a = (r.attachments ?? []).find((x) => x.name === "evidence.json");
      const key = `${t.projectName}|${sp.title}`;
      if (a && !map[key]) map[key] = JSON.parse(a.body ? Buffer.from(a.body, "base64").toString("utf8") : readFileSync(a.path, "utf8"));
    }
    for (const c of s.suites ?? []) walk(c);
  };
  for (const s of readJson(file).suites ?? []) walk(s);
  return map;
}

const queue = [...(args["no-control"] ? [] : [{ id: "CONTROL", category: "control", defect: false, patch: null }]), ...cases];
for (const c of queue) {
  const out = path.join(outRoot, c.id);
  const started = Date.now();
  const dir = createWorktree(manifest.base, c.id.toLowerCase());
  const record = { id: c.id, worktree: dir, detectors: {} };
  try {
    overlay(dir);
    if (c.patch) applyPatch(dir, path.join(caseDir, c.patch));
    for (const name of detectors) {
      const opts = c.id === "CONTROL" && name.replace(/-targeted$/, "") === "visual" ? { repeat: Number(args["control-repeat"]) } : {};
      process.stdout.write(`${c.id} ${name} … `);
      // The unpatched control always runs the full suites: it measures the environment.
      const result = DETECTORS[c.id === "CONTROL" ? name.replace(/-targeted$/, "") : name](dir, out, { ...opts, record: record.detectors, baseEvidence: existsSync(baseEvidenceFile) ? baseEvidenceFile : null, e2eMap: args["e2e-map"] ? path.resolve(args["e2e-map"]) : null });
      record.detectors[name] = result;
      console.log(`${result.failed ? "FAIL" : "pass"} ${result.secs.toFixed(1)}s${result.failures ? ` (${result.failures.length} failing)` : ""}`);
    }
    if (c.id === "CONTROL" && existsSync(path.join(out, "visual.json"))) writeJson(baseEvidenceFile, evidenceMap(path.join(out, "visual.json")));
  } catch (error) {
    record.error = String(error.stack ?? error);
    console.log(`ERROR ${record.error}`);
  } finally {
    record.secs = (Date.now() - started) / 1000;
    writeJson(path.join(out, "record.json"), record);
    if (!args.keep) removeWorktree(dir);
  }
}
const scored = score(outRoot);
writeJson(path.join(outRoot, "score.json"), scored);
const text = report(scored);
await import("node:fs").then((fs) => fs.writeFileSync(path.join(outRoot, "report.md"), text));
console.log(text);

// ---------------------------------------------------------------- scoring

function failureText(result) {
  if (!result) return "";
  const parts = [result.output ?? "", result.tail ?? ""];
  for (const f of result.failures ?? []) parts.push(f.title, f.file ?? "", f.error ?? "");
  return parts.join("\n");
}

/** Does the platform's own output point at the root cause? Exact line, file only, or neither. */
function localisation(records, root) {
  if (!root) return "n/a";
  // The impact report is part of what the platform shows for any detected case.
  const text = Object.entries(records).filter(([n, r]) => r.failed || n === "impact").map(([, r]) => failureText(r)).join("\n");
  const base = path.basename(root.file);
  const lines = [...text.matchAll(new RegExp(`${base.replace(/[.]/g, "\\.")}[:(](\\d+)`, "g"))].map((m) => Number(m[1]));
  if (lines.some((l) => Math.abs(l - root.line) <= 2)) return "line";
  if (text.includes(base)) return "file";
  return "none";
}

/** The best classification the localiser gave the true root-cause line, and any wrong confirmations. */
function rcaClass(file, root) {
  if (!root || !existsSync(file)) return { root: "not run", wrongConfirmed: 0 };
  const rank = ["confirmed", "likely", "possible"];
  let best = "unknown", wrong = 0;
  for (const f of JSON.parse(readFileSync(file, "utf8"))) for (const s of f.suspects) {
    const hit = s.file === root.file && root.line >= s.lines[0] - 2 && root.line <= s.lines[1] + 2;
    if (hit && (best === "unknown" || rank.indexOf(s.classification) < rank.indexOf(best))) best = s.classification;
    if (!hit && s.classification === "confirmed" && !/\.test\.|\.spec\.|^e2e\//.test(s.file)) wrong += 1;
  }
  return { root: best, wrongConfirmed: wrong };
}

export function score(dir) {
  const byId = Object.fromEntries(manifest.cases.map((c) => [c.id, c]));
  const rows = [];
  let control = null;
  for (const id of readdirSync(dir)) {
    const file = path.join(dir, id, "record.json");
    if (!existsSync(file)) continue;
    const rec = JSON.parse(readFileSync(file, "utf8"));
    const fired = Object.entries(rec.detectors).filter(([, r]) => r.failed && !r.reportOnly).map(([n]) => n);
    if (id === "CONTROL") {
      const v = rec.detectors.visual;
      control = { fired, secs: rec.secs, error: rec.error ?? null, visual: v ? { tests: v.stats ? v.stats.expected + v.stats.unexpected + v.stats.flaky : null, unexpected: v.stats?.unexpected ?? null, flaky: v.stats?.flaky ?? null } : null };
      continue;
    }
    const c = byId[id];
    if (!c) continue;
    const detected = fired.length > 0;
    const outcome = rec.error ? "ERROR" : c.defect ? (detected ? "TP" : "FN") : detected ? "FP" : "TN";
    // Second view, fixed before any state-aware result was read: the gate scan (/gstack-review
    // Step 4) also counts when impact.mjs exits non-zero (a high or >= 7/10 gate finding).
    const gate = rec.detectors.impact?.code ? ["gate-scan"] : [];
    const detectedG = detected || gate.length > 0;
    const outcomeWithGate = rec.error ? "ERROR" : c.defect ? (detectedG ? "TP" : "FN") : detectedG ? "FP" : "TN";
    rows.push({
      id, category: c.category, defect: c.defect, outcome, outcomeWithGate, gate, fired,
      failing: Object.fromEntries(Object.entries(rec.detectors).filter(([, r]) => r.failed).map(([n, r]) => [n, (r.failures ?? []).map((f) => `${f.project ? `[${f.project}] ` : ""}${f.title}`).slice(0, 6)])),
      localisation: c.defect && detected ? localisation(rec.detectors, c.root_cause) : "n/a",
      rca: c.defect && detected ? rcaClass(path.join(dir, id, "localise", "localise.json"), c.root_cause) : null,
      root_cause: c.root_cause,
      secs: rec.secs,
      detectorSecs: Object.fromEntries(Object.entries(rec.detectors).map(([n, r]) => [n, r.secs])),
      error: rec.error ?? null,
    });
  }
  rows.sort((a, b) => a.id.localeCompare(b.id));
  const n = (o) => rows.filter((r) => r.outcome === o).length;
  const tp = n("TP"), fp = n("FP"), fn = n("FN"), tn = n("TN");
  const categories = {};
  for (const r of rows) {
    const k = r.category;
    categories[k] ??= { cases: 0, detected: 0 };
    categories[k].cases += 1;
    if (r.fired.length) categories[k].detected += 1;
  }
  const detectorTotals = {};
  for (const r of rows) for (const [d, s] of Object.entries(r.detectorSecs)) detectorTotals[d] = (detectorTotals[d] ?? 0) + s;
  const loc = rows.filter((r) => r.outcome === "TP");
  const rcaRows = loc.filter((r) => r.rca && r.rca.root !== "not run");
  const rca = rcaRows.length ? Object.fromEntries(["confirmed", "likely", "possible", "unknown"].map((k) => [k, rcaRows.filter((r) => r.rca.root === k).length])) : null;
  if (rca) rca.wrongConfirmed = rcaRows.reduce((s, r) => s + r.rca.wrongConfirmed, 0);
  const g = (o) => rows.filter((r) => r.outcomeWithGate === o).length;
  const withGate = rows.some((r) => r.outcomeWithGate !== r.outcome) || rows.some((r) => r.gate.length) ? { tp: g("TP"), fp: g("FP"), fn: g("FN"), tn: g("TN"), precision: g("TP") + g("FP") ? g("TP") / (g("TP") + g("FP")) : null, recall: g("TP") + g("FN") ? g("TP") / (g("TP") + g("FN")) : null } : null;
  return {
    dir: path.relative(REPO, dir),
    withGate,
    totals: { cases: rows.length, tp, fp, fn, tn, errors: n("ERROR") },
    precision: tp + fp ? tp / (tp + fp) : null,
    recall: tp + fn ? tp / (tp + fn) : null,
    rca,
    rootCause: { detected: loc.length, line: loc.filter((r) => r.localisation === "line").length, file: loc.filter((r) => r.localisation === "file").length, none: loc.filter((r) => r.localisation === "none").length },
    categories,
    control,
    meanCaseSecs: rows.length ? rows.reduce((s, r) => s + r.secs, 0) / rows.length : null,
    detectorMeanSecs: Object.fromEntries(Object.entries(detectorTotals).map(([d, s]) => [d, s / rows.length])),
    rows,
  };
}

export function report(s) {
  const pct = (x) => (x === null ? "n/a" : `${(100 * x).toFixed(1)}%`);
  const lines = [
    `# Regression benchmark: ${s.dir}`,
    "",
    `Cases ${s.totals.cases}: TP ${s.totals.tp}, FN ${s.totals.fn}, FP ${s.totals.fp}, TN ${s.totals.tn}, errors ${s.totals.errors}`,
    `Precision ${pct(s.precision)} · Recall ${pct(s.recall)}`,
    ...(s.withGate ? [`With the gate scan counted as a detection: TP ${s.withGate.tp}, FN ${s.withGate.fn}, FP ${s.withGate.fp}, TN ${s.withGate.tn}; precision ${pct(s.withGate.precision)} · recall ${pct(s.withGate.recall)}`] : []),
    `Root cause named by the platform's own output (of ${s.rootCause.detected} detected): exact line ${s.rootCause.line}, file only ${s.rootCause.file}, not named ${s.rootCause.none}`,
    ...(s.rca ? [`Localiser classification of the true root-cause line (${Object.values(s.rca).slice(0, 4).reduce((a, b) => a + b, 0)} detected defects with a report): confirmed ${s.rca.confirmed}, likely ${s.rca.likely}, possible ${s.rca.possible}, unknown ${s.rca.unknown}; wrong confirmations ${s.rca.wrongConfirmed}`] : []),
    `Control (unpatched): detectors failing ${s.control ? s.control.fired.join(", ") || "none" : "not run"}; visual ${s.control?.visual ? `${s.control.visual.tests} comparisons, ${s.control.visual.unexpected} failed, ${s.control.visual.flaky} flaky` : "n/a"}`,
    `Mean time per case ${s.meanCaseSecs?.toFixed(1)}s; per detector ${Object.entries(s.detectorMeanSecs).map(([d, t]) => `${d} ${t.toFixed(1)}s`).join(", ")}`,
    "",
    "| Category | Detected / cases |",
    "| --- | --- |",
    ...Object.entries(s.categories).map(([k, v]) => `| ${k} | ${v.detected} / ${v.cases} |`),
    "",
    "| Case | Outcome | Detectors that failed | Root cause named | Localiser |",
    "| --- | --- | --- | --- | --- |",
    ...s.rows.map((r) => `| ${r.id} | ${r.outcome} | ${[...r.fired, ...(r.gate ?? [])].join(", ") || "—"} | ${r.localisation} | ${r.rca ? r.rca.root : "—"} |`),
  ];
  return `${lines.join("\n")}\n`;
}
