// Shared helpers for the regression benchmark and the historical validation.
// Plain Node with no dependencies beyond the repository's own Playwright install.
// Nothing here touches the source checkout except `git worktree add/remove`, which only writes
// worktree metadata under .git/worktrees.
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const BENCH_DIR = path.dirname(fileURLToPath(import.meta.url));
export const REPO = path.resolve(BENCH_DIR, "../..");

/** Files of the visual-regression pilot, copied from the source checkout into each worktree. */
export const PILOT_OVERLAY = [
  "playwright.config.ts",
  "playwright.visual.config.ts",
  "vite.config.ts",
  "e2e/tsconfig.json",
  "e2e/visual.spec.ts",
  "e2e/visual-baselines",
  // State-aware capture (phase 2). Listed only when present so the original pilot still runs.
  ...["e2e/visualStates.ts", "e2e/diagnostics.ts", "e2e/evidence.ts"].filter((f) => existsSync(path.join(REPO, f))),
];

export function sh(cmd, args, opts = {}) {
  const started = Date.now();
  const r = spawnSync(cmd, args, { encoding: "utf8", maxBuffer: 256 * 1024 * 1024, ...opts });
  return { code: r.status ?? (r.signal ? 128 : 1), signal: r.signal, out: `${r.stdout ?? ""}${r.stderr ?? ""}`, secs: (Date.now() - started) / 1000 };
}

export function git(args, cwd = REPO) {
  const r = sh("git", args, { cwd });
  if (r.code !== 0) throw new Error(`git ${args.join(" ")} failed:\n${r.out}`);
  return r.out.trim();
}

/** A detached worktree in the system temp folder; node_modules is shared by symlink. */
export function createWorktree(rev, label) {
  const parent = mkdtempSync(path.join(os.tmpdir(), `agely-bench-${label}-`));
  const dir = path.join(parent, "agely");
  git(["worktree", "add", "--detach", "--quiet", dir, rev]);
  symlinkSync(path.join(REPO, "node_modules"), path.join(dir, "node_modules"), "dir");
  return dir;
}

export function removeWorktree(dir) {
  sh("git", ["worktree", "remove", "--force", dir], { cwd: REPO });
  rmSync(path.dirname(dir), { recursive: true, force: true });
  sh("git", ["worktree", "prune"], { cwd: REPO });
}

export function overlay(dir, files = PILOT_OVERLAY, from = REPO) {
  for (const f of files) cpSync(path.join(from, f), path.join(dir, f), { recursive: true });
}

export function installProbe(dir) {
  mkdirSync(path.join(dir, "regression-probe"), { recursive: true });
  cpSync(path.join(BENCH_DIR, "probe/probe.pw.ts"), path.join(dir, "regression-probe/probe.pw.ts"));
  cpSync(path.join(BENCH_DIR, "probe/probe.config.ts"), path.join(dir, "playwright.probe.config.ts"));
}

export function applyPatch(dir, patchFile) {
  const r = sh("git", ["apply", "--whitespace=nowarn", patchFile], { cwd: dir });
  if (r.code !== 0) throw new Error(`patch ${patchFile} does not apply:\n${r.out}`);
}

/** Playwright's own PNG comparator, the one toHaveScreenshot uses (internal API, pinned by bun.lock). */
export function pngComparator() {
  const require = createRequire(path.join(REPO, "package.json"));
  return require("playwright-core/lib/coreBundle").utils.getComparator("image/png");
}

export function compareImages(a, b) {
  const compare = pngComparator();
  if (!existsSync(a) || !existsSync(b)) return { status: "missing" };
  const result = compare(readFileSync(b), readFileSync(a), { threshold: 0, maxDiffPixels: 0 });
  if (!result) return { status: "identical" };
  return { status: "different", message: String(result.errorMessage ?? "").replace(/\s+/g, " ").trim(), diff: result.diff };
}

/** Collects failing test titles and the first error lines from a Playwright JSON report. */
export function playwrightFailures(jsonFile) {
  if (!existsSync(jsonFile)) return { parsed: false, failures: [], stats: null };
  const report = JSON.parse(readFileSync(jsonFile, "utf8"));
  const failures = [];
  const walk = (suite, trail) => {
    for (const spec of suite.specs ?? []) {
      for (const t of spec.tests ?? []) {
        const bad = (t.results ?? []).filter((r) => r.status !== "passed" && r.status !== "skipped");
        if (t.status === "unexpected" || t.status === "flaky") {
          const err = bad[0]?.errors?.[0] ?? bad[0]?.error ?? {};
          const text = `${err.message ?? ""}\n${err.stack ?? ""}`.replace(/\x1b\[[0-9;]*m/g, "");
          failures.push({ title: [...trail, spec.title].join(" › "), project: t.projectName, status: t.status, file: spec.file, line: spec.line, error: text.slice(0, 4000) });
        }
      }
    }
    for (const s of suite.suites ?? []) walk(s, [...trail, s.title]);
  };
  for (const s of report.suites ?? []) walk(s, []);
  return { parsed: true, failures, stats: report.stats ?? null };
}

/** Collects failing tests from a Vitest JSON report. */
export function vitestFailures(jsonFile) {
  if (!existsSync(jsonFile)) return { parsed: false, failures: [] };
  const report = JSON.parse(readFileSync(jsonFile, "utf8"));
  const failures = [];
  for (const file of report.testResults ?? []) {
    for (const a of file.assertionResults ?? []) {
      if (a.status === "failed") failures.push({ title: a.fullName, file: path.relative(REPO, file.name).replace(/^.*?agely\//, ""), error: (a.failureMessages ?? []).join("\n").slice(0, 4000) });
    }
    if ((file.assertionResults ?? []).length === 0 && file.status === "failed") failures.push({ title: "(file failed to load)", file: file.name, error: String(file.message ?? "").slice(0, 4000) });
  }
  return { parsed: true, failures, stats: { total: report.numTotalTests, failed: report.numFailedTests, passed: report.numPassedTests } };
}

export function writeJson(file, value) {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
}

export function readJson(file) {
  return JSON.parse(readFileSync(file, "utf8"));
}
