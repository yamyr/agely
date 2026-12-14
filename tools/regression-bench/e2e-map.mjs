#!/usr/bin/env node
// Builds the e2e coverage map for one commit: which app modules each Playwright journey executes.
// Runs the normal e2e suite once with Chromium JS coverage recorded through coverage/hook.mjs.
// The suite itself is unchanged and its pass/fail result is reported, not hidden.
//
//   node tools/regression-bench/e2e-map.mjs --repo <checkout> --out e2e-map.json [--port 1519]
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";

const { values: args } = parseArgs({ options: { repo: { type: "string", default: process.cwd() }, out: { type: "string" }, port: { type: "string", default: "1519" } } });
const repo = path.resolve(args.repo);
const cov = mkdtempSync(path.join(os.tmpdir(), "agely-e2e-cov-"));
const hook = path.join(import.meta.dirname, "coverage", "hook.mjs");
const base = execFileSync("git", ["rev-parse", "HEAD"], { cwd: repo, encoding: "utf8" }).trim();
const t0 = Date.now();
const r = spawnSync("bunx", ["playwright", "test", "--reporter=line"], {
  cwd: repo, encoding: "utf8", maxBuffer: 256 * 1024 * 1024,
  env: { ...process.env, E2E_PORT: args.port, E2E_COVERAGE_DIR: cov, NODE_OPTIONS: `${process.env.NODE_OPTIONS ?? ""} --import ${hook}`.trim(), FORCE_COLOR: "0", CI: "" },
});
const tests = new Map();
for (const f of readdirSync(cov)) {
  const t = JSON.parse(readFileSync(path.join(cov, f), "utf8"));
  const prev = tests.get(t.id);
  // Retries and repeats: keep the union of what ran.
  tests.set(t.id, prev ? { ...prev, files: [...new Set([...prev.files, ...t.files])].sort() } : t);
}
rmSync(cov, { recursive: true, force: true });
const list = [...tests.values()].sort((a, b) => a.id.localeCompare(b.id));
const summary = (r.stdout + r.stderr).trim().split("\n").filter((l) => /\d+ (passed|failed|flaky|skipped)/.test(l)).join("; ");
const map = { base, generated: new Date().toISOString(), secs: (Date.now() - t0) / 1000, suiteExit: r.status, suite: summary, tests: list.map(({ id, status, ...t }) => t) };
writeFileSync(args.out, `${JSON.stringify(map, null, 1)}\n`);
const files = new Map();
for (const t of list) for (const f of t.files) files.set(f, (files.get(f) ?? 0) + 1);
console.log(`${list.length} journeys mapped at ${base.slice(0, 7)} in ${map.secs.toFixed(0)}s; suite exit ${r.status} (${summary}); ${files.size} app files executed`);
if (r.status !== 0) console.log((r.stdout + r.stderr).slice(-3000));
