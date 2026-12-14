#!/usr/bin/env node
// The visual reference manifest: one entry per reference image with the application, screen,
// state, scenario, viewport, locale, rendering environment and commit it was captured from.
//
//   # after capturing new references (an explicit, reviewed action), record what was captured:
//   PLAYWRIGHT_JSON_OUTPUT_FILE=visual.json bunx playwright test --config playwright.visual.config.ts \
//     --reporter=json --update-snapshots=missing
//   node tools/regression-bench/visual-manifest.mjs write visual.json
//   # before comparing, check every reference is described and unchanged:
//   node tools/regression-bench/visual-manifest.mjs check   # exit 1 broken, 3 unreviewed, 0 all reviewed
//
// "write" only describes images; it never approves them. New entries start with
// "reviewed": null, and a person sets the reviewer and date after looking at each image.
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const DIR = path.join(ROOT, "e2e/visual-baselines");
const FILE = path.join(DIR, "manifest.json");
const sha = (f) => createHash("sha256").update(readFileSync(f)).digest("hex");
const [mode, report] = process.argv.slice(2);

function images(dir = DIR, acc = []) {
  for (const n of readdirSync(dir)) {
    const p = path.join(dir, n);
    if (statSync(p).isDirectory()) images(p, acc);
    else if (n.endsWith(".png")) acc.push(path.relative(DIR, p));
  }
  return acc.sort();
}

const manifest = existsSync(FILE) ? JSON.parse(readFileSync(FILE, "utf8")) : { entries: {} };

if (mode === "write") {
  const data = JSON.parse(readFileSync(report, "utf8"));
  const walk = (s) => {
    for (const sp of s.specs ?? []) for (const t of sp.tests ?? []) for (const r of t.results ?? []) {
      const a = (r.attachments ?? []).find((x) => x.name === "visual-state.json");
      if (!a) continue;
      const meta = JSON.parse(a.body ? Buffer.from(a.body, "base64").toString("utf8") : readFileSync(a.path, "utf8"));
      const key = `${process.platform}/${meta.viewport}/${meta.snapshot}`;
      const file = path.join(DIR, key);
      if (!existsSync(file)) continue;
      const hash = sha(file);
      const old = manifest.entries[key];
      if (old && old.sha256 === hash) continue; // unchanged image keeps its record and review
      const { alerts, diagnostics, ...rest } = meta;
      manifest.entries[key] = { ...rest, sha256: hash, reviewed: null };
    }
    for (const c of s.suites ?? []) walk(c);
  };
  for (const s of data.suites ?? []) walk(s);
  manifest.entries = Object.fromEntries(Object.entries(manifest.entries).sort(([a], [b]) => a.localeCompare(b)));
  writeFileSync(FILE, `${JSON.stringify(manifest, null, 2)}\n`);
  const pending = Object.entries(manifest.entries).filter(([, e]) => !e.reviewed).map(([k]) => k);
  console.log(`${Object.keys(manifest.entries).length} entries; ${pending.length} awaiting review${pending.length ? `:\n  ${pending.join("\n  ")}` : ""}`);
} else if (mode === "check") {
  let bad = 0, unreviewed = 0;
  for (const img of images()) {
    const e = manifest.entries[img];
    if (!e) { console.log(`UNDESCRIBED ${img}`); bad += 1; continue; }
    if (e.sha256 !== sha(path.join(DIR, img))) { console.log(`CHANGED     ${img} (image differs from its manifest record)`); bad += 1; }
    if (!e.reviewed) { console.log(`UNREVIEWED  ${img} (${e.screen}/${e.state})`); unreviewed += 1; }
  }
  for (const k of Object.keys(manifest.entries)) if (!existsSync(path.join(DIR, k))) { console.log(`MISSING     ${k}`); bad += 1; }
  const renderers = new Set(Object.values(manifest.entries).map((e) => `${e.renderer.browser} ${e.renderer.platform}/${e.renderer.arch}`));
  console.log(`${images().length} references; renderers: ${[...renderers].join("; ") || "none recorded"}`);
  // 1: a reference is undescribed, changed or missing. 3: every reference is intact but some
  // await a person's review, so a passing comparison against them is not yet an approval.
  console.log(`${unreviewed} awaiting review`);
  process.exitCode = bad ? 1 : unreviewed ? 3 : 0;
} else {
  console.error("usage: visual-manifest.mjs write <playwright-json> | check");
  process.exitCode = 2;
}
