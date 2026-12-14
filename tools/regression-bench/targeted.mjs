// Change-aware selection for a fast local loop. It narrows which visual states, unit test files
// and e2e journeys run; it never decides that a change is safe, and CI still runs every check.
//
// Full verification is chosen instead whenever the selection could be wrong:
//   - impact.mjs is uncertain (a file with no mapping rule, a global CSS selector, a token
//     nobody maps)
//   - a test, CI or config file changed (the gate files /gstack-review Step 4 lists)
//   - a shared dependency changed: a file that reaches at least half of the states, or that at
//     least half of the e2e journeys execute
//   - there is no e2e coverage map for this exact base commit
//   - a changed app file is executed by no recorded journey (the map cannot see it)
import { existsSync, readFileSync, writeFileSync } from "node:fs";

export const SHARED_SHARE = 0.5;

export function plan({ impact, map, base }) {
  const reasons = [];
  const changed = impact.files;
  const app = changed.filter((f) => /^(src|site)\//.test(f.file) && f.rule !== "outside-web-app");
  if (impact.uncertain) reasons.push("impact mapping is uncertain");
  const gates = changed.filter((f) => f.rule === "gate");
  if (gates.length) reasons.push(`test or config changed: ${gates.map((f) => f.file).join(", ")}`);
  if (!map) reasons.push("no e2e coverage map");
  else if (map.base !== base) reasons.push(`coverage map is for ${map.base.slice(0, 7)}, not ${base.slice(0, 7)}`);
  const shared = app.filter((f) => f.states.length >= SHARED_SHARE * impact.states);
  if (shared.length) reasons.push(`shared dependency: ${shared.map((f) => `${f.file} (${f.states.length}/${impact.states} states)`).join(", ")}`);

  // Files whose execution identifies an affected journey: changed scripts themselves, and for
  // CSS and tokens the components that render the changed classes.
  const touch = new Set();
  for (const f of app) {
    if (f.rule === "import-graph") touch.add(f.file);
    for (const c of f.components ?? []) touch.add(c);
  }
  let tests = [];
  if (map && !reasons.length) {
    const users = (file) => map.tests.filter((t) => t.files.includes(file));
    for (const file of touch) {
      const u = users(file);
      if (u.length >= SHARED_SHARE * map.tests.length) reasons.push(`shared dependency: ${file} runs in ${u.length}/${map.tests.length} journeys`);
      if (!u.length && /\.(tsx?|jsx?|mjs)$/.test(file)) reasons.push(`no recorded journey executes ${file}`);
    }
    tests = map.tests.filter((t) => t.files.some((f) => touch.has(f)));
  }
  const full = reasons.length > 0;
  return {
    mode: full ? "full" : "targeted",
    reasons,
    states: full ? null : Object.keys(impact.selected),
    stateTitles: full ? null : Object.keys(impact.selected).map((s) => impact.titles[s]),
    unitFiles: full ? null : impact.unitTests,
    e2e: full ? null : tests.map((t) => ({ project: t.project, file: t.file, title: t.title })),
    touched: [...touch],
  };
}

export function readMap(file) {
  return file && existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null;
}

/** A Playwright --test-list file: one "[project] › file › title" line per test. */
export function writeTestList(file, tests) {
  writeFileSync(file, `${tests.map((t) => `[${t.project}] › ${t.file} › ${t.title}`).join("\n")}\n`);
}
