#!/usr/bin/env node
// Change impact estimate: which captured visual states, unit tests and test gates a change can
// reach, and why. Simple, explainable rules only; the output is an estimate, never proof.
//
//   node tools/regression-bench/impact.mjs [--base <rev>] [--repo <dir>] [--failed <playwright.json>] [--json out.json]
//
// Rules, in order:
//  1. TS/TSX/JS source: reverse import graph (relative imports, regex scan). A state is reached
//     when the changed file is in the import closure of a component the state lists.
//  2. CSS rule: the selector around each changed line → its class names → components whose
//     className text uses them. Element or global selectors reach every state.
//  3. Design token: each changed custom property → CSS rules using var(--name) → rule 2.
//  4. Tests and gates (the /gstack-review Step 4 list): skipped or focused tests, removed or
//     weakened assertions, and expectations edited in the same change as product code.
//  5. Markdown, docs, specs and desktop/: outside the browser app, so no state (their own
//     checks still run).
//  6. Anything else (config, package files, data the app imports by name): uncertain, so
//     every state and the full suites are selected.
// With --failed, failing visual states are traced back to the changed hunks they can reach.
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";

const { values: args } = parseArgs({
  options: {
    base: { type: "string", default: "HEAD" },
    repo: { type: "string", default: process.cwd() },
    failed: { type: "string" },
    json: { type: "string" },
    // Harness files overlaid onto a worktree are not part of the change under test.
    exclude: { type: "string", multiple: true, default: [] },
  },
});
const ROOT = path.resolve(args.repo);
const excluded = (f) => args.exclude.some((e) => f === e || f.startsWith(`${e.replace(/\/$/, "")}/`));
const git = (...a) => execFileSync("git", a, { cwd: ROOT, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });

// ---------------------------------------------------------------- inputs

/** Changed files with the new-side line numbers of every added or removed line. */
function changes() {
  const untracked = git("ls-files", "--others", "--exclude-standard").split("\n").filter(Boolean);
  const out = new Map();
  let file = null;
  for (const line of git("diff", "-U0", "--no-color", args.base, "--").split("\n")) {
    const f = line.match(/^\+\+\+ b\/(.*)$/) ?? line.match(/^--- a\/(.*)$/);
    if (line.startsWith("diff --git")) file = null;
    if (f && f[1] !== "/dev/null" && file === null) { file = f[1]; out.set(file, { lines: [], added: [], removed: [] }); }
    const h = line.match(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/);
    if (h && file) {
      const start = Number(h[1]), count = h[2] === undefined ? 1 : Number(h[2]);
      out.get(file).lines.push(...(count === 0 ? [start] : Array.from({ length: count }, (_, i) => start + i)));
    }
    if (file && line.startsWith("+") && !line.startsWith("+++")) out.get(file).added.push(line.slice(1));
    if (file && line.startsWith("-") && !line.startsWith("---")) out.get(file).removed.push(line.slice(1));
  }
  for (const f of [...out.keys()]) if (excluded(f)) out.delete(f);
  for (const u of untracked) if (!out.has(u) && !excluded(u)) out.set(u, { lines: [1], added: readFileSync(path.join(ROOT, u), "utf8").split("\n"), removed: [] });
  return out;
}

function walk(dir, acc = []) {
  if (!existsSync(dir)) return acc;
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name.startsWith(".")) continue;
    const p = path.join(dir, name);
    if (statSync(p).isDirectory()) walk(p, acc);
    else if (/\.(tsx?|jsx?|mjs|css|json)$/.test(name)) acc.push(path.relative(ROOT, p));
  }
  return acc;
}

const SOURCES = [...walk(path.join(ROOT, "src")), ...walk(path.join(ROOT, "site"))];
const text = new Map(SOURCES.map((f) => [f, readFileSync(path.join(ROOT, f), "utf8")]));

function resolveImport(from, spec) {
  if (!spec.startsWith(".")) return null;
  const base = path.join(path.dirname(from), spec);
  for (const c of [base, ...[".ts", ".tsx", ".js", ".mjs", ".css", ".json"].map((e) => base + e), ...["index.ts", "index.tsx", "index.js"].map((i) => path.join(base, i))]) {
    if (text.has(c)) return c;
  }
  return null;
}

const imports = new Map();
for (const [f, src] of text) {
  if (f.endsWith(".css") || f.endsWith(".json")) continue;
  const deps = new Set();
  for (const m of src.matchAll(/(?:import|export)\s([^"'`]*?)from\s*["']([^"']+)["']|import\s*\(?\s*["']([^"']+)["']/g)) {
    // `import type` / `export type` carry no runtime behaviour.
    if (m[1] !== undefined && /^type\s/.test(m[1].trim())) continue;
    const r = resolveImport(f, m[2] ?? m[3]);
    if (r) deps.add(r);
  }
  imports.set(f, deps);
}

function closure(files) {
  const seen = new Set();
  const stack = [...files];
  while (stack.length) {
    const f = stack.pop();
    if (seen.has(f)) continue;
    seen.add(f);
    for (const d of imports.get(f) ?? []) stack.push(d);
  }
  return seen;
}

/** Visual states, read from the spec's catalogue without running it. */
function states() {
  const file = path.join(ROOT, "e2e/visualStates.ts");
  if (!existsSync(file)) return [];
  const src = readFileSync(file, "utf8");
  const consts = Object.fromEntries([...src.matchAll(/^const (\w+) = (\[[^\]]*\]|"[^"]*");/gm)].map((m) => [m[1], m[2]]));
  const expand = (expr) => {
    let e = expr.replace(/\$\{S\}/g, "src/demo/screens/");
    for (const [k, v] of Object.entries(consts)) e = e.replaceAll(`...${k}`, v.slice(1, -1)).replace(new RegExp(`\\b${k}\\b(?!")`, "g"), v);
    return [...e.replace(/`/g, '"').matchAll(/"([^"]+\.(?:tsx?|js|css))"/g)].map((m) => m[1].replace(/^\$\{S\}/, "src/demo/screens/"));
  };
  return [...src.matchAll(/snapshot: "([^"]+)"[\s\S]*?screen: "([^"]+)", state: "([^"]+)"[\s\S]*?components: (\[[^\]]*\])/g)].map((m) => {
    const components = expand(m[4]);
    return { snapshot: m[1], screen: m[2], state: m[3], components, reach: closure(components) };
  });
}

// ---------------------------------------------------------------- rules

function cssSelectorAt(src, line) {
  const lines = src.split("\n");
  for (let i = line - 1; i >= 0; i -= 1) {
    const l = lines[i];
    if (i < line - 1 && /^\s*}\s*$/.test(l)) return null; // left the rule
    const m = l.match(/^\s*([^{}@/][^{}]*)\{\s*$/);
    if (m) return m[1].trim();
  }
  return null;
}

function classesOf(selector) {
  return [...new Set([...selector.matchAll(/\.([a-zA-Z][\w-]*)/g)].map((m) => m[1]))];
}

function componentsUsingClass(cls) {
  const re = new RegExp(`className=[^>]*\\b${cls.replace(/-/g, "\\-")}\\b`);
  return SOURCES.filter((f) => /\.(tsx|jsx)$/.test(f) && re.test(text.get(f)));
}

const GATE = /(\.test\.[tj]sx?|\.spec\.[tj]s|^e2e\/|playwright.*config|vitest\.config|tsconfig.*\.json|\.github\/workflows\/|Cargo\.toml)/;
const WEAK = /\.(toBeVisible|toBeDefined|toBeTruthy|not\.toBeNull|not\.toBeUndefined|toBeGreaterThan\(0\))\(\)?/;
const STRONG = /\.(toBe|toEqual|toStrictEqual|toMatchObject|toContainText|toHaveText|toHaveValue|toHaveCount|toThrow|toHaveAccessibleDescription)\(/;

function gateFindings(file, c, productChanged) {
  const out = [];
  const add = (severity, confidence, summary) => out.push({ file, severity, confidence, summary });
  for (const l of c.added) if (/\b(test|it|describe)\.(skip|only|fixme)\(|#\[ignore\]/.test(l)) add("high", 9, `adds a skipped or focused test: ${l.trim().slice(0, 120)}`);
  const removedStrong = c.removed.filter((l) => STRONG.test(l)).length;
  const addedStrong = c.added.filter((l) => STRONG.test(l)).length;
  const addedWeak = c.added.filter((l) => WEAK.test(l)).length;
  if (removedStrong > addedStrong && addedWeak > 0) add("high", 8, `replaces ${removedStrong - addedStrong} specific assertion(s) with existence or visibility checks`);
  else if (removedStrong > addedStrong) add("medium", 6, `removes ${removedStrong - addedStrong} specific assertion(s)`);
  const removedExpect = c.removed.filter((l) => /\bexpect\(/.test(l)).length, addedExpect = c.added.filter((l) => /\bexpect\(/.test(l)).length;
  if (removedExpect > addedExpect && removedStrong <= addedStrong) add("medium", 6, `net ${removedExpect - addedExpect} fewer expect() calls`);
  // An expected value edited while the product code it checks also changed: the test may now encode the bug.
  const changedLiterals = c.added.filter((l) => STRONG.test(l) && c.removed.some((r) => STRONG.test(r) && r.replace(/["'`][^"'`]*["'`]/g, "") === l.replace(/["'`][^"'`]*["'`]/g, "")));
  if (changedLiterals.length && productChanged) add("medium", 7, `changes an expected value in the same change as product code: ${changedLiterals[0].trim().slice(0, 120)}`);
  return out;
}

// ---------------------------------------------------------------- analysis

const changed = changes();
const ALL = states();
const productChanged = [...changed.keys()].some((f) => !GATE.test(f) && /^(src|site)\//.test(f));
const report = { base: args.base, files: [], gate: [], selectedStates: {}, uncertain: false, unitTests: new Set() };
const select = (st, why) => { (report.selectedStates[st.snapshot] ??= new Set()).add(why); };

for (const [file, c] of changed) {
  const entry = { file, lines: c.lines, rule: null, reasons: [], states: [] };
  if (GATE.test(file)) {
    entry.rule = "gate";
    const f = gateFindings(file, c, productChanged);
    report.gate.push(...f);
    entry.reasons.push(f.length ? `${f.length} gate finding(s)` : "test or gate edited; no weakening pattern found");
  } else if (file === "src/ui/tokens.css") {
    entry.rule = "token";
    const tokens = [...new Set([...c.added, ...c.removed].flatMap((l) => [...l.matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1])))];
    for (const tok of tokens) {
      const users = [];
      for (const [f, src] of text) {
        if (!f.endsWith(".css")) continue;
        src.split("\n").forEach((l, i) => { if (l.includes(`var(${tok}`)) users.push({ f, sel: cssSelectorAt(src, i + 1) }); });
      }
      entry.reasons.push(`${tok}: used by ${users.length} CSS rule(s)${users.length ? ` (${[...new Set(users.map((u) => u.sel))].slice(0, 6).join(" | ")})` : ""}`);
      for (const u of users) cssImpact(u.sel, `${tok} in ${u.f}`, entry);
    }
    if (!tokens.length) markAll(entry, "token file changed outside a custom property");
  } else if (file.endsWith(".css") && text.has(file)) {
    entry.rule = "css";
    const src = text.get(file);
    for (const line of c.lines) cssImpact(cssSelectorAt(src, line), `${file}:${line}`, entry);
  } else if (/\.(tsx?|jsx?|mjs|json)$/.test(file) && text.has(file) && (!file.endsWith(".json") || [...imports.values()].some((d) => d.has(file)))) {
    entry.rule = "import-graph";
    for (const st of ALL) if (st.reach.has(file)) { entry.states.push(st.snapshot); select(st, `${file} is in the import closure of ${st.components.find((comp) => closure([comp]).has(file))}`); }
    for (const t of SOURCES.filter((f) => /\.test\.[tj]sx?$/.test(f))) if (closure([t]).has(file)) report.unitTests.add(t);
    if (!entry.states.length) entry.reasons.push("reaches no captured state (blind spot or not rendered in the walkthrough)");
  } else if (/\.md$/.test(file) || /^(desktop|specs|docs|\.specify|\.claude)\//.test(file) || file === ".gitignore") {
    // Text and the native app: no browser state renders them. Their own checks (cargo, docs
    // review) still run in full; this only says no screenshot can change.
    entry.rule = "outside-web-app";
    entry.reasons.push("not loaded by the browser app; its own CI checks still run");
  } else {
    entry.rule = "uncertain";
    markAll(entry, "no mapping rule for this file type; run everything");
  }
  entry.states = [...new Set(entry.states)]; // one entry per state, however many rules reach it
  report.files.push(entry);
}

function cssImpact(selector, origin, entry) {
  if (!selector) return markAll(entry, `${origin}: rule selector not found`);
  const classes = classesOf(selector);
  if (!classes.length || /(^|[\s,>+~])(:root|html|body|\*|button|input|a|h[1-6]|p|select|textarea)\b/.test(selector)) {
    return markAll(entry, `${origin}: “${selector}” applies to elements, not one component`);
  }
  for (const cls of classes) {
    const comps = componentsUsingClass(cls);
    entry.reasons.push(`${origin}: .${cls} is used by ${comps.length ? comps.join(", ") : "no component (dynamic class or unused)"}`);
    if (!comps.length) return markAll(entry, `.${cls} has no static user`);
    entry.components = [...new Set([...(entry.components ?? []), ...comps])];
    for (const st of ALL) {
      const hit = comps.find((comp) => st.reach.has(comp));
      if (hit) { entry.states.push(st.snapshot); select(st, `${origin}: .${cls} rendered by ${hit}`); }
    }
  }
}

function markAll(entry, why) {
  report.uncertain = true;
  entry.reasons.push(why);
  for (const st of ALL) { entry.states.push(st.snapshot); select(st, why); }
}

// Failing states → hunks they can reach. Suspects, not confirmed causes.
const suspects = [];
if (args.failed && existsSync(args.failed)) {
  const rep = JSON.parse(readFileSync(args.failed, "utf8"));
  const failedTitles = new Set();
  const visit = (s) => { for (const sp of s.specs ?? []) for (const t of sp.tests ?? []) if (t.status === "unexpected") failedTitles.add(sp.title); for (const c of s.suites ?? []) visit(c); };
  for (const s of rep.suites ?? []) visit(s);
  for (const st of ALL) {
    const title = [...failedTitles].find((t) => t.endsWith(`: ${st.screen} / ${st.state}`) || t.endsWith(`: ${st.snapshot}`) || (st.snapshot === "welcome" && t.endsWith(": welcome")));
    if (!title) continue;
    const reached = report.files.filter((f) => f.states.includes(st.snapshot));
    suspects.push({ state: st.snapshot, candidates: reached.map((f) => `${f.file}:${f.lines[0]}`), status: "suspected" });
  }
}

const result = {
  base: report.base,
  states: ALL.length,
  selected: Object.fromEntries(Object.entries(report.selectedStates).map(([k, v]) => [k, [...v]])),
  // Visual test title of every catalogued state, for running a selection by name.
  titles: Object.fromEntries(ALL.map((st) => [st.snapshot, ["welcome", "pricing", "expert-matching"].includes(st.snapshot) ? `visual walkthrough: ${st.snapshot}` : `visual walkthrough: ${st.screen} / ${st.state}`])),
  uncertain: report.uncertain,
  files: report.files,
  unitTests: [...report.unitTests].sort(),
  gate: report.gate,
  suspects,
};
if (args.json) writeFileSync(args.json, `${JSON.stringify(result, null, 2)}\n`);

const L = [`Impact estimate against ${result.base}: ${report.files.length} changed file(s), ${Object.keys(result.selected).length} of ${ALL.length} visual states selected${result.uncertain ? " (uncertain: run everything)" : ""}.`];
for (const f of report.files) L.push(`- ${f.file}:${f.lines[0] ?? 1} [${f.rule}] → ${f.states.length ? [...new Set(f.states)].join(", ") : "no captured state"}${f.reasons.length ? `\n    ${[...new Set(f.reasons)].slice(0, 6).join("\n    ")}` : ""}`);
if (result.unitTests.length) L.push(`Unit tests importing the change (${result.unitTests.length}): ${result.unitTests.slice(0, 12).join(", ")}${result.unitTests.length > 12 ? ", …" : ""}`);
for (const g of result.gate) L.push(`GATE [${g.severity}, confidence ${g.confidence}/10] ${g.file}: ${g.summary}`);
for (const s of suspects) L.push(`SUSPECT for failing state ${s.state}: ${s.candidates.join(", ") || "no changed file reaches it (environment or shared cause)"}`);
console.log(L.join("\n"));
process.exitCode = result.gate.some((g) => g.severity === "high" || g.confidence >= 7) ? 1 : 0;
