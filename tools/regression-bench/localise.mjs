#!/usr/bin/env node
// Evidence-based fault localisation for a failing change, run in the worktree that holds it.
//
//   node tools/regression-bench/localise.mjs --repo <worktree> --base <rev> --out <dir>
//        [--visual visual.json] [--unit vitest.json] [--e2e e2e.json] [--typecheck tsc.log]
//        [--exclude <harness file>]... [--no-confirm]
//
// For each failing check it gathers evidence, ranks the changed hunks that can explain it and
// classifies each suspect:
//   confirmed  reverting that hunk alone makes every originally failing check in its group pass
//   likely     direct evidence: a changed CSS property or token on an element that changed in
//              the failing screenshot, a compiler error on the line, or an exception's mapped frame
//   possible   only reachability: the changed file can render the failing state or is imported
//              by the failing test
//   unknown    nothing in the change explains the failure
// File proximity, coverage and correlation never raise a suspect above "possible".
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import os from "node:os";
import { createRequire } from "node:module";
import path from "node:path";
import { parseArgs } from "node:util";

const { values: args } = parseArgs({
  options: {
    repo: { type: "string" }, base: { type: "string", default: "HEAD" }, out: { type: "string" },
    visual: { type: "string" }, unit: { type: "string" }, e2e: { type: "string" }, typecheck: { type: "string" },
    exclude: { type: "string", multiple: true, default: [] }, "no-confirm": { type: "boolean", default: false },
    "base-evidence": { type: "string" },
  },
});
// Real path: tools report resolved paths (/private/var/... for /var/... on macOS).
const REPO = realpathSync(path.resolve(args.repo));
const OUT = path.resolve(args.out);
mkdirSync(OUT, { recursive: true });
const require = createRequire(path.join(REPO, "package.json"));
const { PNG } = require("playwright-core/lib/utilsBundle");
const excluded = (f) => args.exclude.some((e) => f === e || f.startsWith(`${e.replace(/\/$/, "")}/`));
const run = (cmd, a, env = {}) => {
  const r = spawnSync(cmd, a, { cwd: REPO, encoding: "utf8", maxBuffer: 256 * 1024 * 1024, env: { ...process.env, FORCE_COLOR: "0", NO_COLOR: "1", ...env }, timeout: 900_000 });
  return { code: r.status ?? 1, out: `${r.stdout ?? ""}${r.stderr ?? ""}` };
};
const readJson = (f) => (f && existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : null);

// ---------------------------------------------------------------- hunks
function hunks() {
  const diff = execFileSync("git", ["diff", "-U0", "--no-color", args.base, "--"], { cwd: REPO, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  const out = [];
  let header = null, file = null, cur = null;
  for (const line of diff.split("\n")) {
    if (line.startsWith("diff --git")) { header = [line]; file = null; cur = null; continue; }
    if (header && !cur && /^(index|---|\+\+\+|new file|deleted file|similarity|rename)/.test(line)) {
      header.push(line);
      const m = line.match(/^\+\+\+ b\/(.*)$/);
      if (m) file = m[1];
      continue;
    }
    const h = line.match(/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/);
    if (h && file && !excluded(file)) {
      cur = { id: `H${out.length + 1}`, file, oldStart: +h[1], oldCount: h[2] === undefined ? 1 : +h[2], newStart: +h[3], newCount: h[4] === undefined ? 1 : +h[4], added: [], removed: [], header: [...header], text: [line] };
      out.push(cur);
      continue;
    }
    if (cur && (line.startsWith("+") || line.startsWith("-") || line.startsWith("\\"))) {
      cur.text.push(line);
      if (line.startsWith("+")) cur.added.push(line.slice(1));
      else if (line.startsWith("-")) cur.removed.push(line.slice(1));
    }
  }
  for (const h of out) h.range = [h.newStart, h.newStart + Math.max(h.newCount, 1) - 1];
  return out;
}
const HUNKS = hunks();
const isTest = (f) => /(\.test\.[tj]sx?|\.spec\.[tj]s)$|^e2e\//.test(f);

// ---------------------------------------------------------------- CSS knowledge
const cssText = (f) => (existsSync(path.join(REPO, f)) ? readFileSync(path.join(REPO, f), "utf8") : "");
function selectorAt(src, line) {
  const lines = src.split("\n");
  for (let i = line - 1; i >= 0; i -= 1) {
    if (i < line - 1 && /^\s*}\s*$/.test(lines[i])) return null;
    const m = lines[i].match(/^\s*([^{}@/][^{}]*)\{\s*$/);
    if (m) return m[1].trim();
  }
  return null;
}
/** Does a selector's last compound plausibly match this element? Class and tag tests only. */
function selectorMatches(selector, el) {
  return selector.split(",").some((part) => {
    const last = part.trim().split(/[\s>+~]+/).pop() ?? "";
    const classes = [...last.matchAll(/\.([\w-]+)/g)].map((m) => m[1]);
    const tag = last.match(/^([a-z][a-z0-9]*)/)?.[1];
    const attrs = [...last.matchAll(/\[([\w-]+)(?:="([^"]*)")?\]/g)];
    if (tag && tag !== el.tag) return false;
    if (classes.some((c) => !el.classes.includes(c))) return false;
    if (attrs.length && !el.attrs) return classes.length > 0 || Boolean(tag);
    return classes.length > 0 || Boolean(tag);
  });
}
const FAMILY = (p) => [p, p.replace(/-(top|right|bottom|left)$/, ""), p.replace(/-(top|right|bottom|left)-(width|color|style)$/, ""), p.replace(/^(border)-(top|right|bottom|left)-/, "$1-"), p === "border-top-left-radius" ? "border-radius" : p, p.startsWith("padding") ? "padding-block" : p, p.startsWith("padding") ? "padding-inline" : p, p.startsWith("margin") ? "margin-block" : p, p.startsWith("font") ? "font" : p, p.startsWith("outline") ? "outline" : p, p === "background-color" ? "background" : p];
const camel = (p) => p.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
const declared = (line) => line.match(/^\s*([\w-]+)\s*:/)?.[1];
const varsIn = (line) => [...line.matchAll(/var\((--[\w-]+)/g)].map((m) => m[1]);

/** CSS-side suspects for one changed property on one element. */
function styleSuspects(el, prop, before, after) {
  const fam = new Set(FAMILY(prop));
  const found = [];
  for (const h of HUNKS) {
    if (h.file.endsWith(".css")) {
      const src = cssText(h.file);
      const tokenLines = [...h.added, ...h.removed].map((l) => l.match(/^\s*(--[\w-]+)\s*:/)?.[1]).filter(Boolean);
      for (let ln = h.range[0]; ln <= h.range[1]; ln += 1) {
        const line = src.split("\n")[ln - 1] ?? "";
        const sel = selectorAt(src, ln);
        const decl = declared(line);
        if (sel && decl && fam.has(decl) && selectorMatches(sel, el)) found.push({ hunk: h, line: ln, why: `${h.file}:${ln} sets ${decl} on “${sel}”, which matches this element; ${prop} changed ${before} → ${after}` });
      }
      // A removed declaration (whole rule line deleted) still counts.
      for (const r of h.removed) {
        const decl = declared(r);
        const sel = selectorAt(src, h.range[0]);
        if (h.newCount === 0 && sel && decl && fam.has(decl) && selectorMatches(sel, el)) found.push({ hunk: h, line: h.range[0], why: `${h.file}:${h.range[0]} removed “${r.trim()}” from “${sel}”; ${prop} changed ${before} → ${after}` });
      }
      for (const tok of tokenLines) {
        // Token changed: find rules that use it for this property and match the element.
        for (const f of ["src/ui/tokens.css", "src/App.css", "src/demo/demo.css", "src/product/product.css"]) {
          const s = cssText(f);
          s.split("\n").forEach((l, i) => {
            const sel = selectorAt(s, i + 1);
            if (varsIn(l).includes(tok) && fam.has(declared(l)) && sel && selectorMatches(sel, el)) {
              found.push({ hunk: h, line: h.range[0], why: `token ${tok} changed at ${h.file}:${h.range[0]}; ${f}:${i + 1} uses it for ${declared(l)} on “${sel}”; ${prop} changed ${before} → ${after}` });
            }
          });
        }
      }
    } else if (/\.(tsx|jsx)$/.test(h.file) && !isTest(h.file)) {
      if (h.added.some((l) => l.includes(`${camel(prop)}:`) || [...fam].some((p) => l.includes(`${camel(p)}:`))) && el.inlineStyle !== null) {
        found.push({ hunk: h, line: h.range[0], why: `${h.file}:${h.range[0]} changes an inline ${camel(prop)} and this element's inline style is “${el.inlineStyle}”; ${prop} changed ${before} → ${after}` });
      }
    }
  }
  return found;
}

// ---------------------------------------------------------------- pixels
function regions(expectedPng, actualPng) {
  const a = PNG.sync.read(readFileSync(expectedPng)), b = PNG.sync.read(readFileSync(actualPng));
  const w = Math.min(a.width, b.width), h = Math.min(a.height, b.height), T = 8;
  const tiles = new Set();
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const i = (y * a.width + x) * 4, j = (y * b.width + x) * 4;
    if (a.data[i] !== b.data[j] || a.data[i + 1] !== b.data[j + 1] || a.data[i + 2] !== b.data[j + 2] || a.data[i + 3] !== b.data[j + 3]) tiles.add(`${Math.floor(x / T)},${Math.floor(y / T)}`);
  }
  // Connected tiles → boxes.
  const seen = new Set(), boxes = [];
  for (const t of tiles) {
    if (seen.has(t)) continue;
    let [x0, y0] = t.split(",").map(Number), x1 = x0, y1 = y0;
    const stack = [t];
    seen.add(t);
    while (stack.length) {
      const [cx, cy] = stack.pop().split(",").map(Number);
      x0 = Math.min(x0, cx); x1 = Math.max(x1, cx); y0 = Math.min(y0, cy); y1 = Math.max(y1, cy);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
        const k = `${cx + dx},${cy + dy}`;
        if (tiles.has(k) && !seen.has(k)) { seen.add(k); stack.push(k); }
      }
    }
    boxes.push({ x: x0 * T, y: y0 * T, w: (x1 - x0 + 1) * T, h: (y1 - y0 + 1) * T });
  }
  boxes.sort((p, q) => p.y - q.y);
  return { boxes, size: { expected: [a.width, a.height], actual: [b.width, b.height] }, firstRow: boxes[0]?.y ?? null };
}
const overlaps = (r, b) => r.x < b.x + b.w && b.x < r.x + r.w && r.y < b.y + b.h && b.y < r.y + r.h;

// ---------------------------------------------------------------- inputs
function playwrightFailing(jsonFile) {
  const rep = readJson(jsonFile);
  const out = [];
  if (!rep) return out;
  const walk = (s) => {
    for (const sp of s.specs ?? []) for (const t of sp.tests ?? []) {
      if (t.status !== "unexpected" && t.status !== "flaky") continue;
      const r = t.results[t.results.length - 1];
      const att = Object.fromEntries((r.attachments ?? []).map((a) => [a.name, a]));
      const body = (n) => att[n] ? JSON.parse(att[n].body ? Buffer.from(att[n].body, "base64").toString("utf8") : readFileSync(att[n].path, "utf8")) : null;
      const errors = (r.errors ?? []).map((e) => String(e.message ?? "").replace(/\x1b\[[0-9;]*m/g, ""));
      out.push({ title: sp.title, file: sp.file, project: t.projectName, errors, meta: body("visual-state.json"), evidence: body("evidence.json"), images: Object.fromEntries((r.attachments ?? []).filter((a) => a.contentType === "image/png").map((a) => [a.name.replace(/^.*-(expected|actual|diff)\.png$/, "$1"), a.path])) });
    }
    for (const c of s.suites ?? []) walk(c);
  };
  for (const s of rep.suites ?? []) walk(s);
  return out;
}

const REQUIREMENTS = (el) => {
  const v = [];
  const size = Number.parseFloat(el.style["font-size"]);
  if (el.text && size < 16) v.push(`Constitution I / AGENTS.md: text below the 16px floor (${el.style["font-size"]})`);
  if (el.tag === "button" && el.classes.includes("primary") && el.box.h < 56) v.push(`Constitution I: primary control ${el.box.h}px tall, below 56px`);
  return v;
};

// ---------------------------------------------------------------- analysis
const findings = [];
const visualFails = playwrightFailing(args.visual);
const baseEvidence = readJson(args["base-evidence"]) ?? {};

for (const f of visualFails) {
  const key = `${f.project}|${f.title}`;
  const finding = { check: "visual", id: f.meta ? `${f.meta.app}/${f.meta.screen}/${f.meta.state}@${f.project}` : key, title: f.title, project: f.project, state: f.meta, errors: f.errors.map((e) => e.split("\n")[0]).slice(0, 4), elements: [], requirements: [], runtime: [], suspects: [] };
  const screenshotFailed = f.errors.some((e) => /Screenshot comparison failed|pixels.*different|Expected an image/i.test(e));
  if (screenshotFailed && f.images.expected && f.images.actual) {
    finding.pixels = regions(f.images.expected, f.images.actual);
    const before = new Map((baseEvidence[key]?.elements ?? []).map((e) => [e.key, e]));
    const changed = [];
    for (const el of f.evidence?.elements ?? []) {
      const old = before.get(el.key);
      if (!old) { if (finding.pixels.boxes.some((b) => overlaps(el.box, b))) changed.push({ el, kind: "added" }); continue; }
      const props = Object.keys(el.style).filter((p) => p !== "width" && p !== "height" && el.style[p] !== old.style[p]);
      const text = el.text !== old.text || el.value !== old.value;
      const moved = el.box.y !== old.box.y || el.box.h !== old.box.h || el.box.x !== old.box.x || el.box.w !== old.box.w;
      if (props.length || text) changed.push({ el, old, props, text, kind: "changed" });
      else if (moved && finding.pixels.boxes.some((b) => overlaps(el.box, b))) changed.push({ el, old, props: [], text: false, kind: "moved" });
    }
    for (const old of before.values()) if (!(f.evidence?.elements ?? []).some((e) => e.key === old.key) && finding.pixels.boxes.some((b) => overlaps(old.box, b))) changed.push({ el: old, kind: "removed" });
    // Own changes first; a moved element is usually a consequence, not a cause.
    const own = changed.filter((c) => c.kind === "changed");
    for (const c of own.slice(0, 40)) {
      const rec = { key: c.el.key, text: c.el.text, box: c.el.box, changes: c.props.map((p) => ({ property: p, before: c.old.style[p], after: c.el.style[p] })), textBefore: c.text ? `${c.old.text}${c.old.value !== undefined ? ` [value ${c.old.value}]` : ""}` : undefined, textAfter: c.text ? `${c.el.text}${c.el.value !== undefined ? ` [value ${c.el.value}]` : ""}` : undefined };
      finding.elements.push(rec);
      for (const ch of rec.changes) for (const s of styleSuspects(c.el, ch.property, ch.before, ch.after)) finding.suspects.push({ ...s, element: c.el.key, cls: "likely" });
      for (const r of REQUIREMENTS(c.el)) if (!finding.requirements.some((x) => x.requirement === r && x.text === c.el.text)) finding.requirements.push({ element: c.el.key, text: c.el.text, requirement: r });
      if (c.text) {
        for (const h of HUNKS) if (/\.(tsx|ts|js)$/.test(h.file) && !isTest(h.file) && f.meta?.components?.some((comp) => comp === h.file)) {
          finding.suspects.push({ hunk: h, line: h.range[0], element: c.el.key, cls: "possible", why: `text changed “${c.old.text}” → “${c.el.text}”; ${h.file} renders this state and changed at ${h.range[0]}` });
        }
      }
    }
    finding.otherChanges = { moved: changed.filter((c) => c.kind === "moved").length, added: changed.filter((c) => c.kind === "added").length, removed: changed.filter((c) => c.kind === "removed").length };
    if (!own.length && changed.length) {
      // Only layout moved: the first moved element marks where the shift starts.
      const first = changed.filter((c) => c.kind !== "changed").sort((p, q) => p.el.box.y - q.el.box.y)[0];
      finding.elements.push({ key: first.el.key, text: first.el.text, box: first.el.box, note: `${first.kind}; layout shift starts here`, boxBefore: first.old?.box });
    }
  }
  for (const d of f.meta?.diagnostics ?? []) {
    if (d.kind === "console.warning") continue;
    finding.runtime.push(d);
    if (d.source) for (const h of HUNKS) if (h.file === d.source.file && d.source.line >= h.range[0] - 2 && d.source.line <= h.range[1] + 2) finding.suspects.push({ hunk: h, line: d.source.line, cls: "likely", why: `${d.kind} “${d.text}” maps through the source map to ${d.source.file}:${d.source.line}, inside changed lines ${h.range.join("–")}` });
    const comp = d.text.match(/Check the render method of [`'"]?(\w+)/)?.[1];
    if (comp) for (const h of HUNKS) if (new RegExp(`function ${comp}\\b`).test(cssText(h.file))) finding.suspects.push({ hunk: h, line: h.range[0], cls: "likely", why: `React names ${comp} in “${d.text.slice(0, 80)}…”; ${h.file} defines it and changed at ${h.range[0]}` });
  }
  if (!finding.suspects.length) for (const h of HUNKS) if (!isTest(h.file) && f.meta?.components?.includes(h.file)) finding.suspects.push({ hunk: h, line: h.range[0], cls: "possible", why: `${h.file} renders ${finding.id} and changed` });
  findings.push(finding);
}

// Typecheck: the compiler names the line.
const tsc = args.typecheck && existsSync(args.typecheck) ? readFileSync(args.typecheck, "utf8") : "";
for (const m of tsc.matchAll(/^(\S+?)\((\d+),(\d+)\): error (TS\d+): (.*)$/gm)) {
  const file = m[1], line = +m[2];
  const finding = { check: "typecheck", id: `${file}:${line}`, errors: [`${m[4]} ${m[5]}`], suspects: [] };
  for (const h of HUNKS) if (h.file === file && line >= h.range[0] - 1 && line <= h.range[1] + 1) finding.suspects.push({ hunk: h, line, cls: "likely", why: `tsc ${m[4]} at ${file}:${line}, inside changed lines ${h.range.join("–")}` });
  findings.push(finding);
}

// Unit and e2e failures: the failing test names no product line, so suspects start as possible.
const vit = readJson(args.unit);
const unitFails = [];
for (const file of vit?.testResults ?? []) for (const a of file.assertionResults ?? []) if (a.status === "failed") unitFails.push({ file: path.relative(REPO, file.name), title: a.fullName });
if (unitFails.length) {
  const finding = { check: "unit", id: `${unitFails.length} failing unit test(s)`, errors: unitFails.slice(0, 5).map((u) => `${u.file} › ${u.title}`), suspects: HUNKS.filter((h) => !isTest(h.file)).map((h) => ({ hunk: h, line: h.range[0], cls: "possible", why: `${h.file} changed; a failing unit test exercises the changed behaviour` })), rerun: unitFails };
  findings.push(finding);
}
const e2eFails = playwrightFailing(args.e2e);
if (e2eFails.length) {
  findings.push({ check: "e2e", id: `${e2eFails.length} failing journey(s)`, errors: e2eFails.slice(0, 5).map((t) => `[${t.project}] ${t.title}: ${t.errors[0]?.split("\n")[0] ?? ""}`), suspects: HUNKS.filter((h) => !isTest(h.file)).map((h) => ({ hunk: h, line: h.range[0], cls: "possible", why: `${h.file} changed; journeys failed after the change` })), rerun: e2eFails });
}

// ---------------------------------------------------------------- confirmation by revert
function revert(h, reverse) {
  const patch = path.join(OUT, `${h.id}.patch`);
  writeFileSync(patch, `${[...h.header, ...h.text].join("\n")}\n`);
  return run("git", ["apply", "--unidiff-zero", ...(reverse ? ["-R"] : []), patch]).code === 0;
}
function recheck(finding) {
  if (finding.check === "visual") {
    const titles = [...new Set(findings.filter((x) => x.check === "visual" && x.title === finding.title).map((x) => x.title))];
    const json = path.join(OUT, "recheck-visual.json");
    run("bunx", ["playwright", "test", "--config", "playwright.visual.config.ts", "--project", finding.project, "--grep", titles.map((t) => t.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")).join("|"), "--reporter=json"], { E2E_PORT: "1515", PLAYWRIGHT_JSON_OUTPUT_FILE: json });
    const rep = readJson(json);
    return rep && rep.stats.unexpected === 0 && rep.stats.expected > 0;
  }
  if (finding.check === "typecheck") return run("bunx", ["tsc", "--noEmit"]).code === 0;
  if (finding.check === "unit") {
    const files = [...new Set(finding.rerun.map((u) => u.file))];
    return run("bunx", ["vitest", "run", ...files]).code === 0;
  }
  if (finding.check === "e2e") {
    const titles = [...new Set(finding.rerun.map((t) => t.title))].slice(0, 6);
    const json = path.join(OUT, "recheck-e2e.json");
    run("bunx", ["playwright", "test", "--grep", titles.map((t) => t.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")).join("|"), "--reporter=json"], { E2E_PORT: "1516", PLAYWRIGHT_JSON_OUTPUT_FILE: json });
    const rep = readJson(json);
    return rep && rep.stats.unexpected === 0 && rep.stats.expected > 0;
  }
  return false;
}

// Confirmation reverts hunks in place, so it only runs in a disposable worktree under the system
// temp folder (bench.mjs makes one per case). Anywhere else it never touches the files.
const disposable = [os.tmpdir(), realpathSync(os.tmpdir())].some((t) => REPO.startsWith(`${t}${path.sep}`));
if (!args["no-confirm"] && !disposable) console.error(`Not confirming by revert: ${REPO} is not a disposable worktree. Suspects stay likely or possible.`);
if (!args["no-confirm"] && disposable) {
  const tried = new Map();
  for (const finding of findings) {
    const order = [...new Map(finding.suspects.sort((p, q) => (p.cls === "likely" ? 0 : 1) - (q.cls === "likely" ? 0 : 1)).map((s) => [s.hunk.id, s])).values()].slice(0, 3);
    for (const s of order) {
      const memo = `${finding.check}|${finding.title ?? finding.id}|${finding.project ?? ""}|${s.hunk.id}`;
      let ok = tried.get(memo);
      if (ok === undefined) {
        if (!revert(s.hunk, true)) { ok = null; }
        else {
          try { ok = recheck(finding); } finally { revert(s.hunk, false); }
        }
        tried.set(memo, ok);
      }
      s.experiment = ok === null ? "revert did not apply" : ok ? "reverting this hunk alone makes the failing check pass" : "the check still fails with this hunk reverted";
      for (const x of finding.suspects) if (x.hunk.id === s.hunk.id) { x.experiment = s.experiment; if (ok) x.cls = "confirmed"; }
      if (ok) break;
    }
  }
}

// ---------------------------------------------------------------- report
const rank = { confirmed: 0, likely: 1, possible: 2 };
const result = findings.map((f) => {
  const by = new Map();
  for (const s of f.suspects) {
    const k = s.hunk.id;
    const prev = by.get(k);
    const experiment = s.experiment ?? prev?.experiment;
    if (!prev || rank[s.cls] < rank[prev.cls]) by.set(k, { ...s, experiment, whys: [...new Set([...(prev?.whys ?? []), s.why])] });
    else { prev.whys = [...new Set([...prev.whys, s.why])]; prev.experiment = experiment; }
  }
  const suspects = [...by.values()].sort((p, q) => rank[p.cls] - rank[q.cls]).map((s) => ({
    classification: s.cls, file: s.hunk.file, lines: s.hunk.range, line: s.line, element: s.element, evidence: s.whys.slice(0, 4), experiment: s.experiment ?? "not run",
    change: s.hunk.text.slice(1, 7).join("\n"), remediation: s.hunk.removed.length ? `restore: ${s.hunk.removed.map((l) => l.trim()).join(" / ").slice(0, 160)}` : `remove the added lines ${s.hunk.range.join("–")}`,
  }));
  const top = suspects[0]?.classification ?? "unknown";
  const severity = f.requirements?.length || f.runtime?.some((d) => d.kind === "pageerror") || f.check === "typecheck" ? "high" : f.check === "visual" && !f.elements?.length ? "low" : "medium";
  const confidence = { confirmed: "high", likely: "medium", possible: "low", unknown: "none" }[top];
  const reproduce = f.check === "visual" ? `bunx playwright test --config playwright.visual.config.ts --project ${f.project} --grep "${f.title}"` : f.check === "typecheck" ? "bunx tsc --noEmit" : f.check === "unit" ? `bunx vitest run ${[...new Set(f.rerun.map((u) => u.file))].join(" ")}` : `bunx playwright test --grep "${f.rerun[0].title}"`;
  return { ...f, rootCause: top, severity, confidence, reproduce, suspects, rerun: undefined };
});
writeFileSync(path.join(OUT, "localise.json"), `${JSON.stringify(result, null, 2)}\n`);

const L = [];
for (const f of result) {
  L.push(`## ${f.check}: ${f.id}`, `Root cause: ${f.rootCause} · severity ${f.severity} · confidence ${f.confidence}`, `Reproduce: ${f.reproduce}`);
  for (const e of (f.errors ?? []).slice(0, 2)) L.push(`  error: ${e.slice(0, 200)}`);
  if (f.pixels) L.push(`  pixels: ${f.pixels.boxes.length} changed region(s), first at y=${f.pixels.firstRow}; image ${f.pixels.size.expected.join("×")} → ${f.pixels.size.actual.join("×")}`);
  for (const el of (f.elements ?? []).slice(0, 4)) L.push(`  element ${el.key.split(">").slice(-3).join(">")} “${(el.text ?? "").slice(0, 50)}”: ${(el.changes ?? []).map((c) => `${c.property} ${c.before} → ${c.after}`).join("; ")}${el.textAfter !== undefined ? ` text “${el.textBefore}” → “${el.textAfter}”` : ""}${el.note ? ` (${el.note})` : ""}`);
  for (const r of f.requirements ?? []) L.push(`  REQUIREMENT ${r.requirement} — “${r.text}”`);
  for (const d of (f.runtime ?? []).slice(0, 3)) L.push(`  runtime ${d.kind}: ${d.text.slice(0, 140)}${d.source ? ` @ ${d.source.file}:${d.source.line}` : ""}`);
  for (const s of f.suspects.slice(0, 4)) L.push(`  [${s.classification}] ${s.file}:${s.lines.join("-")} — ${s.evidence[0]} (${s.experiment})`);
}
writeFileSync(path.join(OUT, "localise.md"), `${L.join("\n")}\n`);
console.log(L.join("\n"));
