#!/usr/bin/env node
// Historical release validation. Each revision runs in its own disposable worktree with:
//   - its own typecheck, Vitest and Playwright suites, unchanged (functional evidence);
//   - the evidence probe (13 steps × 2 viewports: screenshots, axe, small text, runtime errors);
//   - the visual pilot spec against the v0.2.1 baselines, where the revision can host it.
// Consecutive revisions are then compared: screenshot pixels, git changes, and which findings
// are new, persisting (pre-existing) or resolved.
//
//   node tools/regression-bench/history.mjs [--revs v0.1.3,v0.2.0,...] [--label history]
//   node tools/regression-bench/history.mjs --compare <results-dir>
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { DETECTORS } from "./detectors.mjs";
import { BENCH_DIR, compareImages, createWorktree, git, installProbe, overlay, playwrightFailures, readJson, removeWorktree, REPO, sh, writeJson } from "./lib.mjs";

const { values: args } = parseArgs({
  options: {
    revs: { type: "string", default: "v0.1.3,v0.2.0,d8ad7da,0fe0a6a,b9e97e8,v0.2.1" },
    label: { type: "string", default: "history" },
    compare: { type: "string" },
    "skip-e2e": { type: "boolean", default: false },
  },
});

const PROJECTS = ["desktop-1440x900", "min-960x640"];

if (args.compare) {
  const text = compare(args.compare);
  console.log(text);
  process.exit(0);
}

const revs = args.revs.split(",");
const outRoot = path.join(BENCH_DIR, "results", `${args.label}-${new Date().toISOString().replace(/[:.]/g, "-")}`);
writeJson(path.join(outRoot, "run.json"), { revs, started: new Date().toISOString(), renderer: "node_modules of the source checkout (Playwright 1.65.1) for every revision" });

for (const rev of revs) {
  const sha = git(["rev-parse", "--short", `${rev}^{commit}`]);
  const out = path.join(outRoot, rev);
  const dir = createWorktree(sha, `hist-${rev.replace(/[^a-z0-9]/gi, "")}`);
  const rec = { rev, sha, date: git(["log", "-1", "--format=%ad", "--date=short", sha]), subject: git(["log", "-1", "--format=%s", sha]), version: JSON.parse(readFileSync(path.join(dir, "package.json"), "utf8")).version, suites: {}, incompatibilities: [] };
  try {
    const lockDiff = sh("git", ["diff", "--stat", sha, "HEAD", "--", "bun.lock"], { cwd: REPO }).out.trim();
    if (lockDiff) rec.incompatibilities.push(`bun.lock differs from the shared node_modules (${lockDiff.split("\n").pop()?.trim()}); the revision runs on Playwright 1.65.1 and current dev dependencies.`);
    for (const name of ["typecheck", "unit", ...(args["skip-e2e"] ? [] : ["e2e"])]) {
      process.stdout.write(`${rev} ${name} … `);
      rec.suites[name] = DETECTORS[name](dir, out);
      console.log(`${rec.suites[name].failed ? "FAIL" : "pass"} ${rec.suites[name].secs.toFixed(1)}s`);
    }
    // Evidence probe.
    installProbe(dir);
    process.stdout.write(`${rev} probe … `);
    const probe = sh("bunx", ["playwright", "test", "--config", "playwright.probe.config.ts", "--reporter=json"], {
      cwd: dir, timeout: 600_000,
      env: { ...process.env, E2E_PORT: "1513", PROBE_OUT: path.join(out, "probe"), PLAYWRIGHT_JSON_OUTPUT_FILE: path.join(out, "probe-report.json") },
    });
    rec.probe = { code: probe.code, secs: probe.secs, ...playwrightFailures(path.join(out, "probe-report.json")) };
    console.log(`${probe.code === 0 ? "pass" : "FAIL"} ${probe.secs.toFixed(1)}s`);
    // Visual pilot against the v0.2.1 references, using the revision's own playwright.config.ts.
    if (!existsSync(path.join(dir, "e2e/previewAgentStub.ts"))) {
      rec.incompatibilities.push("e2e/previewAgentStub.ts is absent (Tauri-era e2e/tauriStub.ts), so the visual pilot spec cannot run unchanged.");
      rec.pilot = { skipped: true };
    } else {
      overlay(dir, ["playwright.visual.config.ts", "e2e/visual.spec.ts", "e2e/visual-baselines"]);
      process.stdout.write(`${rev} pilot-visual … `);
      rec.pilot = DETECTORS.visual(dir, out);
      console.log(`${rec.pilot.failed ? "FAIL" : "pass"} ${rec.pilot.secs.toFixed(1)}s`);
    }
  } catch (error) {
    rec.error = String(error.stack ?? error);
    console.log(`ERROR ${rec.error}`);
  } finally {
    writeJson(path.join(out, "record.json"), rec);
    removeWorktree(dir);
  }
}
const text = compare(outRoot);
writeFileSync(path.join(outRoot, "report.md"), text);
console.log(text);

// ---------------------------------------------------------------- comparison

function probeData(out, project) {
  const f = path.join(out, "probe", project, "probe.json");
  return existsSync(f) ? readJson(f) : null;
}

function axeKeys(p) {
  const s = new Set();
  for (const step of p?.steps ?? []) for (const v of step.axe) for (const n of v.nodes) s.add(`${step.heading} :: ${v.id} :: ${n}`);
  return s;
}

function runtimeKeys(p) {
  // Normalise volatile parts (ports, line:column, ids) so the same error compares equal across revisions.
  return new Set((p?.runtime ?? []).map((r) => `${r.step} :: ${r.kind} :: ${r.text.replace(/localhost:\d+/g, "localhost").replace(/:\d+:\d+/g, ":L:C").replace(/\?v=[0-9a-f]+/g, "").slice(0, 300)}`));
}

function failingTitles(rec, suite) {
  const r = suite === "e2e" ? rec.suites?.e2e : rec.suites?.unit;
  return new Set((r?.failures ?? []).map((f) => `${f.project ? `[${f.project}] ` : ""}${f.title}`));
}

function diffSets(a, b) {
  return { introduced: [...b].filter((x) => !a.has(x)), persisting: [...b].filter((x) => a.has(x)), resolved: [...a].filter((x) => !b.has(x)) };
}

function compare(dir) {
  const run = readJson(path.join(dir, "run.json"));
  const recs = run.revs.map((rev) => ({ rev, out: path.join(dir, rev), rec: existsSync(path.join(dir, rev, "record.json")) ? readJson(path.join(dir, rev, "record.json")) : null })).filter((x) => x.rec);
  const L = [`# Historical validation: ${path.relative(REPO, dir)}`, "", "## Revisions", "", "| Revision | Commit | Date | Version | typecheck | Vitest | Playwright e2e | Probe (13 steps × 2) | Pilot visual vs v0.2.1 |", "| --- | --- | --- | --- | --- | --- | --- | --- | --- |"];
  for (const { rev, rec } of recs) {
    const cell = (r) => (!r ? "not run" : r.skipped ? "incompatible" : r.stats?.total !== undefined ? `${r.failed ? "FAIL" : "pass"} ${r.stats.passed}/${r.stats.total}` : r.stats ? `${r.failed || (r.code ?? 0) !== 0 ? "FAIL" : "pass"} ${r.stats.expected} ok, ${r.stats.unexpected} failed, ${r.stats.flaky} flaky` : r.failed || (r.code ?? 0) !== 0 ? "FAIL" : "pass");
    L.push(`| ${rev} | ${rec.sha} | ${rec.date} | ${rec.version} | ${cell(rec.suites.typecheck)} | ${cell(rec.suites.unit)} | ${cell(rec.suites.e2e)} | ${cell(rec.probe)} | ${cell(rec.pilot)} |`);
  }
  L.push("", "## Incompatibilities", "");
  for (const { rev, rec } of recs) for (const i of rec.incompatibilities) L.push(`- **${rev}**: ${i}`);
  for (const { rev, rec } of recs) if (rec.error) L.push(`- **${rev}**: run error: ${rec.error.split("\n")[0]}`);

  L.push("", "## Findings per revision (probe)", "", "| Revision | Viewport | axe violations (step × rule × node) | Text below 16px | Horizontal overflow steps | Runtime events |", "| --- | --- | --- | --- | --- | --- |");
  for (const { rev, out } of recs) for (const p of PROJECTS) {
    const d = probeData(out, p);
    if (!d) { L.push(`| ${rev} | ${p} | no probe data | | | |`); continue; }
    L.push(`| ${rev} | ${p} | ${axeKeys(d).size} | ${d.steps.reduce((s, x) => s + x.smallText.length, 0)} | ${d.steps.filter((x) => x.horizontalOverflow).length} | ${d.runtime.length} |`);
  }

  for (let i = 1; i < recs.length; i += 1) {
    const A = recs[i - 1], B = recs[i];
    L.push("", `## ${A.rev} → ${B.rev}`, "");
    const stat = sh("git", ["diff", "--shortstat", A.rec.sha, B.rec.sha], { cwd: REPO }).out.trim();
    const areas = sh("git", ["diff", "--dirstat=files,5", A.rec.sha, B.rec.sha], { cwd: REPO }).out.trim().split("\n").map((s) => s.trim()).filter(Boolean).slice(0, 8);
    const ui = sh("git", ["diff", "--name-only", A.rec.sha, B.rec.sha, "--", "src/demo/screens", "src/demo/chrome", "src/demo/demo.css", "src/App.css", "src/ui", "src/demo/script", "site/i18n/catalogs/en.js"], { cwd: REPO }).out.trim().split("\n").filter(Boolean);
    L.push(`Git: ${stat}. Main areas: ${areas.join("; ") || "n/a"}.`, `Walkthrough UI files changed (${ui.length}): ${ui.join(", ") || "none"}.`, "");
    // Screenshots.
    for (const p of PROJECTS) {
      const da = probeData(A.out, p), db = probeData(B.out, p);
      if (!da || !db) { L.push(`- ${p}: screenshots unavailable`); continue; }
      const rows = [];
      for (const step of db.steps) {
        const prev = da.steps.find((s) => s.id === step.id);
        const r = compareImages(path.join(A.out, "probe", p, `${step.id}.png`), path.join(B.out, "probe", p, `${step.id}.png`));
        if (r.diff) { mkdirSync(path.join(B.out, "diff", p), { recursive: true }); writeFileSync(path.join(B.out, "diff", p, `${step.id}-vs-${A.rev}.png`), r.diff); }
        const headingChange = prev && prev.heading !== step.heading ? ` (heading was “${prev.heading}”)` : "";
        rows.push(`${step.id} ${step.heading}${headingChange}: ${r.status}${r.status === "different" ? ` — ${r.message.slice(0, 140)}` : ""}`);
      }
      const changed = rows.filter((r) => !r.includes(": identical")).length;
      L.push(`- **${p}**: ${changed} of ${rows.length} steps differ`);
      for (const r of rows) if (!r.includes(": identical")) L.push(`  - ${r}`);
    }
    // Findings: introduced vs pre-existing.
    const sections = [
      ["axe", (x) => { const s = new Set(); for (const p of PROJECTS) for (const k of axeKeys(probeData(x.out, p))) s.add(`[${p}] ${k}`); return s; }],
      ["runtime", (x) => { const s = new Set(); for (const p of PROJECTS) for (const k of runtimeKeys(probeData(x.out, p))) s.add(`[${p}] ${k}`); return s; }],
      ["e2e failures", (x) => failingTitles(x.rec, "e2e")],
      ["unit failures", (x) => failingTitles(x.rec, "unit")],
    ];
    L.push("");
    for (const [name, get] of sections) {
      const d = diffSets(get(A), get(B));
      L.push(`- ${name}: ${d.introduced.length} introduced, ${d.persisting.length} pre-existing, ${d.resolved.length} resolved`);
      for (const x of d.introduced.slice(0, 12)) L.push(`  - new: ${x}`);
      for (const x of d.persisting.slice(0, 6)) L.push(`  - pre-existing: ${x}`);
      for (const x of d.resolved.slice(0, 6)) L.push(`  - resolved: ${x}`);
    }
  }
  return `${L.join("\n")}\n`;
}
