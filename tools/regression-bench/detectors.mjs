// The detectors the platform has today: the browser half of /gstack-verify plus the visual pilot.
// Each one runs a repository command unchanged; only a machine-readable reporter is added where
// the tool supports it, so failures can be scored without parsing human output.
//
// Not run here, with the reason:
// - Rust fmt/clippy/test and cargo deny: no benchmark case touches desktop/; native-assets covers
//   the token → native export that a CSS change could break.
// - check:site: builds the marketing site; no case touches site/ pages. Historical validation
//   does not run it either.
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { BENCH_DIR, PILOT_OVERLAY, playwrightFailures, sh, vitestFailures } from "./lib.mjs";

const bunEnv = (extra = {}) => ({ ...process.env, PLAYWRIGHT_HTML_OPEN: "never", CI: "", FORCE_COLOR: "0", NO_COLOR: "1", ...extra });

export const DETECTORS = {
  typecheck: (dir, out) => {
    const r = plain(dir, "bunx", ["tsc", "--noEmit"]);
    mkdirSync(out, { recursive: true });
    writeFileSync(path.join(out, "typecheck.log"), r.output);
    return r;
  },
  "e2e-typecheck": (dir) => plain(dir, "bunx", ["tsc", "-p", "e2e/tsconfig.json"]),
  unit: (dir, out) => {
    const json = path.join(out, "vitest.json");
    const r = sh("bunx", ["vitest", "run", "--reporter=default", "--reporter=json", `--outputFile.json=${json}`], { cwd: dir, env: bunEnv(), timeout: 600_000 });
    return { ...summary(r), ...vitestFailures(json) };
  },
  catalogues: (dir) => plain(dir, "bun", ["run", "check:i18n"]),
  "native-assets": (dir) => plain(dir, "bun", ["scripts/export-desktop.ts", "--check"]),
  build: (dir) => plain(dir, "bun", ["run", "build"]),
  visual: (dir, out, opts = {}) => playwright(dir, out, "visual", ["--config", "playwright.visual.config.ts", ...(opts.repeat ? [`--repeat-each=${opts.repeat}`] : [])], "1511"),
  e2e: (dir, out) => playwright(dir, out, "e2e", [], "1512"),
  // Report-only analysis of the change itself: what it can reach, which tests and gates it
  // touches, and which changed hunks can explain a failing visual state. Fails only on a
  // high-confidence gate finding (a skipped, focused or weakened test).
  impact: (dir, out) => {
    const json = path.join(out, "impact.json");
    const r = sh("node", [path.join(BENCH_DIR, "impact.mjs"), "--base", "HEAD", "--repo", dir, "--json", json,
      "--failed", path.join(out, "visual.json"), ...PILOT_OVERLAY.flatMap((f) => ["--exclude", f])], { cwd: dir, env: bunEnv(), timeout: 120_000 });
    return { ...summary(r), output: r.out.slice(-20000), reportOnly: true };
  },
  // Report-only fault localisation, run only when another detector failed. Never a detection.
  localise: (dir, out, opts = {}) => {
    const failed = Object.entries(opts.record ?? {}).filter(([n, r]) => r.failed && !r.reportOnly).map(([n]) => n);
    if (!failed.length) return { code: 0, secs: 0, failed: false, reportOnly: true, skipped: true, output: "" };
    const lo = path.join(out, "localise");
    mkdirSync(lo, { recursive: true });
    const has = (f) => (existsSync(path.join(out, f)) ? [path.join(out, f)] : []);
    const a = ["--repo", dir, "--base", "HEAD", "--out", lo, ...PILOT_OVERLAY.flatMap((f) => ["--exclude", f])];
    if (failed.includes("visual")) a.push("--visual", ...has("visual.json"), ...(opts.baseEvidence ? ["--base-evidence", opts.baseEvidence] : []));
    if (failed.includes("unit")) a.push("--unit", ...has("vitest.json"));
    if (failed.includes("e2e")) a.push("--e2e", ...has("e2e.json"));
    if (failed.includes("typecheck")) a.push("--typecheck", ...has("typecheck.log"));
    const r = sh("node", [path.join(BENCH_DIR, "localise.mjs"), ...a], { cwd: dir, env: bunEnv(), timeout: 1_800_000 });
    return { ...summary(r), failed: false, reportOnly: true, output: r.out.slice(-20000), localiseCode: r.code };
  },
};

export const DEFAULT_DETECTORS = ["typecheck", "e2e-typecheck", "unit", "catalogues", "native-assets", "build", "visual", "e2e"];
// Phase 2 adds the impact report; the original baseline ran DEFAULT_DETECTORS only.
export const STATE_AWARE_DETECTORS = [...DEFAULT_DETECTORS, "impact", "localise"];

function summary(r) {
  return { code: r.code, signal: r.signal, secs: r.secs, failed: r.code !== 0, tail: r.out.split("\n").slice(-60).join("\n") };
}

function plain(dir, cmd, args) {
  const r = sh(cmd, args, { cwd: dir, env: bunEnv(), timeout: 600_000 });
  return { ...summary(r), output: r.out.slice(-20000) };
}

function playwright(dir, out, name, args, port) {
  const json = path.join(out, `${name}.json`);
  const r = sh("bunx", ["playwright", "test", ...args, "--reporter=json,line", "--output", path.join(out, `${name}-results`)], {
    cwd: dir,
    env: bunEnv({ E2E_PORT: port, PLAYWRIGHT_JSON_OUTPUT_FILE: json, PLAYWRIGHT_HTML_OUTPUT_DIR: path.join(out, `${name}-report`) }),
    timeout: 1_200_000,
  });
  return { ...summary(r), ...playwrightFailures(json) };
}
