#!/usr/bin/env node
// State-by-state comparison of revisions. Each revision runs the state-aware visual spec in a
// disposable worktree with --update-snapshots=all, which writes that revision's own images into
// the worktree (never into this checkout). The images, alerts and runtime diagnostics are then
// compared state by state. A state a revision cannot reach is recorded, not forced.
//
//   node tools/regression-bench/states.mjs --revs v0.2.0,v0.2.1
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { BENCH_DIR, compareImages, createWorktree, git, overlay, readJson, removeWorktree, REPO, sh, writeJson } from "./lib.mjs";

const { values: args } = parseArgs({ options: { revs: { type: "string", default: "v0.2.0,v0.2.1" }, label: { type: "string", default: "states" } } });
const HARNESS = ["playwright.visual.config.ts", "e2e/visual.spec.ts", "e2e/visualStates.ts", "e2e/diagnostics.ts", "e2e/evidence.ts"];
const revs = args.revs.split(",");
const outRoot = path.join(BENCH_DIR, "results", `${args.label}-${new Date().toISOString().replace(/[:.]/g, "-")}`);
writeJson(path.join(outRoot, "run.json"), { revs, harness: HARNESS, source: git(["rev-parse", "--short", "HEAD"]) });

const runs = {};
for (const rev of revs) {
  const sha = git(["rev-parse", "--short", `${rev}^{commit}`]);
  const out = path.join(outRoot, rev);
  const dir = createWorktree(sha, `states-${rev.replace(/[^a-z0-9]/gi, "")}`);
  try {
    overlay(dir, HARNESS);
    rmSync(path.join(dir, "e2e/visual-baselines"), { recursive: true, force: true });
    const json = path.join(out, "visual.json");
    mkdirSync(out, { recursive: true });
    process.stdout.write(`${rev} capture … `);
    const r = sh("bunx", ["playwright", "test", "--config", "playwright.visual.config.ts", "--update-snapshots=all", "--reporter=json", "--output", path.join(out, "results")], {
      cwd: dir, timeout: 900_000,
      env: { ...process.env, E2E_PORT: "1514", GIT_COMMIT: sha, PLAYWRIGHT_JSON_OUTPUT_FILE: json, FORCE_COLOR: "0" },
    });
    console.log(`exit ${r.code} ${r.secs.toFixed(1)}s`);
    if (existsSync(path.join(dir, "e2e/visual-baselines"))) cpSync(path.join(dir, "e2e/visual-baselines"), path.join(out, "images"), { recursive: true });
    runs[rev] = { sha, tests: parse(json) };
    writeJson(path.join(out, "states.json"), runs[rev]);
  } finally {
    removeWorktree(dir);
  }
}

function parse(json) {
  if (!existsSync(json)) return {};
  const data = readJson(json);
  const tests = {};
  const walk = (s) => {
    for (const sp of s.specs ?? []) for (const t of sp.tests ?? []) {
      const r = t.results?.[t.results.length - 1] ?? {};
      const a = (r.attachments ?? []).find((x) => x.name === "visual-state.json");
      const meta = a ? JSON.parse(a.body ? Buffer.from(a.body, "base64").toString("utf8") : readFileSync(a.path, "utf8")) : null;
      const ev = (r.attachments ?? []).find((x) => x.name === "evidence.json");
      const evidence = ev ? JSON.parse(ev.body ? Buffer.from(ev.body, "base64").toString("utf8") : readFileSync(ev.path, "utf8")) : null;
      const errors = (r.errors ?? []).map((e) => String(e.message ?? "").replace(/\x1b\[[0-9;]*m/g, "").split("\n").slice(0, 3).join(" ").slice(0, 300));
      tests[`${t.projectName}|${sp.title}`] = { project: t.projectName, title: sp.title, status: r.status, errors, meta, evidence };
    }
    for (const c of s.suites ?? []) walk(c);
  };
  for (const s of data.suites ?? []) walk(s);
  return tests;
}

// ---------------------------------------------------------------- compare
const [A, B] = revs;
const L = [`# State comparison ${A} → ${B}`, "", "| State | Viewport | " + `${A} | ${B} | Pixels | Alerts | Diagnostics |`, "| --- | --- | --- | --- | --- | --- | --- |"];
const keys = new Set([...Object.keys(runs[A]?.tests ?? {}), ...Object.keys(runs[B]?.tests ?? {})]);
const summary = { identical: 0, different: 0, unreachable: 0, total: 0 };
const details = [];
/** What changed between two captures of one state, element by element. */
function elementChanges(ea, eb) {
  if (!ea || !eb) return [];
  const a = new Map(ea.elements.map((e) => [e.key, e])), b = new Map(eb.elements.map((e) => [e.key, e]));
  const short = (k) => k.split(">").slice(-2).join(">");
  const out = [];
  for (const e of b.values()) if (!a.has(e.key) && (e.text || e.value)) out.push(`+ ${short(e.key)} “${(e.text || e.value).slice(0, 100)}”`);
  for (const e of a.values()) if (!b.has(e.key) && (e.text || e.value)) out.push(`- ${short(e.key)} “${(e.text || e.value).slice(0, 100)}”`);
  for (const e of b.values()) {
    const o = a.get(e.key);
    if (!o) continue;
    const props = Object.keys(e.style).filter((p) => p !== "width" && p !== "height" && e.style[p] !== o.style[p]).map((p) => `${p} ${o.style[p]} → ${e.style[p]}`);
    if (o.text !== e.text) props.unshift(`text “${o.text}” → “${e.text}”`);
    if (o.value !== e.value) props.unshift(`value “${o.value}” → “${e.value}”`);
    if (props.length) out.push(`~ ${short(e.key)}: ${props.join("; ").slice(0, 200)}`);
  }
  return out;
}
for (const key of [...keys].sort()) {
  const a = runs[A].tests[key], b = runs[B].tests[key];
  const meta = b?.meta ?? a?.meta;
  const reached = (t) => (t ? (t.meta ? (t.status === "passed" ? "reached" : "reached, checks failed") : `not reached: ${t.errors[0] ?? t.status}`) : "absent");
  let pixels = "n/a";
  if (a?.meta && b?.meta) {
    const img = (rev) => path.join(outRoot, rev, "images", process.platform, meta.viewport, meta.snapshot);
    const c = compareImages(img(A), img(B));
    pixels = c.status === "different" ? `different: ${c.message.slice(0, 120)}` : c.status;
    if (c.diff) { mkdirSync(path.join(outRoot, "diff", meta.viewport), { recursive: true }); writeFileSync(path.join(outRoot, "diff", meta.viewport, meta.snapshot), c.diff); }
    summary[c.status === "identical" ? "identical" : "different"] += 1;
    if (c.status !== "identical") details.push({ state: `${meta.screen} / ${meta.state} @ ${meta.viewport}`, changes: elementChanges(a.evidence, b.evidence) });
  } else summary.unreachable += 1;
  summary.total += 1;
  const alerts = `${(a?.meta?.alerts ?? []).length} → ${(b?.meta?.alerts ?? []).length}`;
  const diag = (t) => (t?.meta?.diagnostics ?? []).filter((d) => d.kind !== "console.warning").length;
  L.push(`| ${meta ? `${meta.screen} / ${meta.state}` : key} | ${a?.project ?? b?.project} | ${reached(a)} | ${reached(b)} | ${pixels} | ${alerts} | ${diag(a)} → ${diag(b)} |`);
}
L.push("", "## Element changes in differing states", "");
for (const d of details) L.push(`### ${d.state}`, ...(d.changes.length ? d.changes.slice(0, 12).map((c) => `- ${c}`) : ["- no element, text, value or style change recorded: pixels only"]), "");
L.splice(1, 0, `${summary.total} state captures: ${summary.identical} identical, ${summary.different} different, ${summary.unreachable} not comparable.`);
writeFileSync(path.join(outRoot, "report.md"), `${L.join("\n")}\n`);
writeJson(path.join(outRoot, "summary.json"), summary);
console.log(L.join("\n"));
