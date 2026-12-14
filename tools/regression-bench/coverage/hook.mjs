// Loaded with NODE_OPTIONS="--import <this file>" while building the e2e coverage map only.
// Redirects "@playwright/test" imported from e2e/ to a generated wrapper whose `test` records
// which app modules each test executed. No spec file changes; normal runs never load this.
import { mkdtempSync, writeFileSync } from "node:fs";
import { createRequire, registerHooks } from "node:module";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

const real = path.join(path.dirname(createRequire(path.join(process.cwd(), "package.json")).resolve("@playwright/test")), "index.mjs");
const fixture = pathToFileURL(path.join(import.meta.dirname, "fixture.mjs")).href;
const wrapper = path.join(mkdtempSync(path.join(os.tmpdir(), "agely-cov-hook-")), "playwright-test.mjs");
// Explicit exports take precedence over `export *`, so only `test` and the default change.
writeFileSync(wrapper, `export * from ${JSON.stringify(pathToFileURL(real).href)};
import { test as base } from ${JSON.stringify(pathToFileURL(real).href)};
import { withCoverage } from ${JSON.stringify(fixture)};
export const test = withCoverage(base);
export default test;
`);
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "@playwright/test" && context.parentURL && /\/e2e\/[^/?#]+\.ts(\?.*)?$/.test(context.parentURL)) {
      return { url: pathToFileURL(wrapper).href, shortCircuit: true, format: "module" };
    }
    return nextResolve(specifier, context);
  },
});
