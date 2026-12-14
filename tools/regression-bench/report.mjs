#!/usr/bin/env node
// One report for one change, assembled from results that already exist. Report-only: it runs
// nothing, approves nothing and always exits 0. Sections follow the repository's own review
// skills, so Codex, Claude Code and people read the same thing:
//   1. Checks: the /gstack-verify table (12 checks) plus the visual states. A check this run did
//      not execute is "NOT RUN", never "PASS".
//   2. Gate scan: /gstack-review Step 4 findings from impact.mjs.
//   3. Impact: which states the change can reach, and why.
//   4. Faults: one entry per failing check from localise.mjs, with screenshot, state, element,
//      file and lines, before/after, runtime evidence, change, severity, confidence,
//      classification, reproduction command and remediation.
//
//   node tools/regression-bench/report.mjs <case results dir> [--out report.md]
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const dir = path.resolve(process.argv[2]);
const outIdx = process.argv.indexOf("--out");
const out = outIdx > 0 ? process.argv[outIdx + 1] : path.join(dir, "unified-report.md");
const read = (f) => (existsSync(path.join(dir, f)) ? JSON.parse(readFileSync(path.join(dir, f), "utf8")) : null);
const record = read("record.json") ?? { detectors: {} };
const impact = read("impact.json");
const faults = read("localise/localise.json") ?? [];
const visual = read("visual.json");
const D = record.detectors;

// ---------------------------------------------------------------- 1. checks
const VERIFY = [
  [1, "typecheck", "bunx tsc --noEmit", "typecheck"],
  [2, "unit", "bun run test", "unit"],
  [3, "build", "bun run build", "build"],
  [4, "e2e-typecheck", "bunx tsc -p e2e/tsconfig.json", "e2e-typecheck"],
  [5, "e2e", "bun run e2e", "e2e"],
  [6, "rust-fmt", "cargo fmt --check (desktop/)", null],
  [7, "rust-clippy", "cargo clippy --all-targets -- -D warnings (desktop/)", null],
  [8, "rust-test", "cargo test (desktop/)", null],
  [9, "licences", "cargo deny check (desktop/)", null],
  [10, "site", "bun run check:site", null],
  [11, "native-assets", "bun scripts/export-desktop.ts --check", "native-assets"],
  [12, "catalogues", "bun run check:i18n", "catalogues"],
];
const status = (r) => (!r ? "NOT RUN" : r.skipped ? "SKIPPED" : r.failed ? "FAIL" : "PASS");
const L = [`# Change report: ${record.id ?? path.basename(dir)}`, "", "Report-only. Nothing here approves a visual change or replaces a CI check.", "", "## 1. Checks (/gstack-verify)", "", "| # | Check | Command | Result | Detail |", "| --- | --- | --- | --- | --- |"];
for (const [n, name, cmd, key] of VERIFY) {
  const r = key ? D[key] : null;
  const detail = !r ? "not run by this tool; CI runs it" : r.failed ? `${(r.failures ?? []).length || ""} ${(r.failures ?? []).slice(0, 2).map((f) => f.title).join("; ")}`.trim() : `${r.secs?.toFixed?.(1) ?? "?"}s`;
  L.push(`| ${n} | ${name} | \`${cmd}\` | ${status(r)} | ${detail} |`);
}
const v = D.visual;
L.push(`| + | visual states | \`bunx playwright test --config playwright.visual.config.ts\` | ${status(v)} | ${v ? `${visual?.stats ? `${visual.stats.expected} passed, ${visual.stats.unexpected} failed, ${visual.stats.flaky} flaky` : ""}` : "not run"} |`);
const notRun = VERIFY.filter(([, , , k]) => !k || !D[k]).map(([, n]) => n);
L.push("", `Not run here: ${notRun.join(", ") || "none"}. Do not read these as passing.`);

// ---------------------------------------------------------------- 2. gate scan
L.push("", "## 2. Gate scan (/gstack-review Step 4)", "");
if (!impact) L.push("Not run.");
else {
  const gateFiles = impact.files.filter((f) => f.rule === "gate");
  if (!gateFiles.length) L.push("No test, CI or config file changed.");
  for (const f of gateFiles) L.push(`- \`${f.file}\`: ${f.reasons.join("; ")}`);
  for (const g of impact.gate) L.push(`- **${g.severity}** (${g.confidence}/10) \`${g.file}\`: ${g.summary}`);
}

// ---------------------------------------------------------------- 3. impact
L.push("", "## 3. Impact estimate", "");
if (!impact) L.push("Not run.");
else {
  L.push(`${Object.keys(impact.selected).length} of ${impact.states} states selected${impact.uncertain ? " (uncertain: some change has no mapping rule, so every state is selected)" : ""}; ${impact.unitTests.length} unit test file(s) import the change. Every check above still runs in full.`, "");
  for (const f of impact.files) L.push(`- \`${f.file}\` (${f.rule}): ${f.states.length} state(s). ${f.reasons.slice(0, 2).join("; ")}`);
}

// ---------------------------------------------------------------- 4. faults
const shots = {};
const walk = (s) => {
  for (const sp of s.specs ?? []) for (const t of sp.tests ?? []) {
    const r = t.results[t.results.length - 1];
    for (const a of r.attachments ?? []) if (a.contentType === "image/png" && a.path) (shots[`${t.projectName}|${sp.title}`] ??= {})[a.name.replace(/^.*-(expected|actual|diff)\.png$/, "$1")] = a.path.replace(/^.*\/(e2e\/visual-baselines\/)/, "$1");
  }
  for (const c of s.suites ?? []) walk(c);
};
for (const s of visual?.suites ?? []) walk(s);

L.push("", "## 4. Faults", "");
if (!faults.length) L.push(Object.values(D).some((r) => r.failed && !r.reportOnly) ? "Checks failed but the localiser did not run." : "No failing check.");
for (const f of faults) {
  const top = f.suspects[0];
  L.push(`### ${f.check}: ${f.id}`, "");
  L.push(`- **Classification:** ${f.rootCause} · **severity** ${f.severity} · **confidence** ${f.confidence}`);
  if (f.state) L.push(`- **State:** ${f.state.app}/${f.state.screen}/${f.state.state} at ${f.state.viewport}, ${f.state.locale}, ${f.state.renderer.browser} ${f.state.renderer.platform}/${f.state.renderer.arch}, commit ${f.state.commit}. Scenario: ${f.state.scenario}`);
  const sh = shots[`${f.project}|${f.title}`];
  if (sh) L.push(`- **Screenshots:** expected \`${sh.expected ?? "—"}\`, actual \`${sh.actual ?? "—"}\`, diff \`${sh.diff ?? "—"}\``);
  if (f.pixels) L.push(`- **Pixels:** ${f.pixels.boxes.length} changed region(s) from y=${f.pixels.firstRow}; size ${f.pixels.size.expected.join("×")} → ${f.pixels.size.actual.join("×")}`);
  for (const el of (f.elements ?? []).slice(0, 3)) L.push(`- **Element:** \`${el.key}\` “${(el.text ?? "").slice(0, 60)}” at (${el.box.x}, ${el.box.y}, ${el.box.w}×${el.box.h}). Before → after: ${(el.changes ?? []).map((c) => `${c.property} ${c.before} → ${c.after}`).join("; ") || (el.textAfter !== undefined ? `“${el.textBefore}” → “${el.textAfter}”` : el.note ?? "moved")}`);
  for (const r of f.requirements ?? []) L.push(`- **Requirement violated:** ${r.requirement} (“${r.text}”)`);
  for (const d of (f.runtime ?? []).slice(0, 3)) L.push(`- **Runtime:** ${d.kind} ${d.text.slice(0, 160)}${d.source ? ` at ${d.source.file}:${d.source.line}` : d.where ? ` (${d.where})` : ""}`);
  for (const e of (f.errors ?? []).slice(0, 2)) L.push(`- **Check output:** ${e.slice(0, 200)}`);
  if (top) {
    L.push(`- **Location:** \`${top.file}:${top.lines[0]}${top.lines[1] !== top.lines[0] ? `-${top.lines[1]}` : ""}\` (${top.classification})`);
    L.push(`- **Why:** ${top.evidence.join(" / ")}`);
    L.push(`- **Experiment:** ${top.experiment}`);
    L.push("- **Change:**", "", "```diff", top.change, "```");
    L.push(`- **Remediation (suggested, not applied):** ${top.remediation}`);
    for (const s of f.suspects.slice(1, 4)) L.push(`- Other suspect: \`${s.file}:${s.lines.join("-")}\` (${s.classification}) — ${s.evidence[0]}`);
  } else L.push("- **Location:** unknown; nothing in the change explains this failure.");
  L.push(`- **Reproduce:** \`${f.reproduce}\``, "");
}
writeFileSync(out, `${L.join("\n")}\n`);
console.log(`wrote ${out}`);
