// `page` fixture override: records Chromium JS coverage for the test and writes the app modules
// whose functions ran (beyond module evaluation) to E2E_COVERAGE_DIR.
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

export function withCoverage(base) {
  const out = process.env.E2E_COVERAGE_DIR;
  return base.extend({
    page: async ({ page }, use, testInfo) => {
      await page.coverage.startJSCoverage({ resetOnNavigation: false, reportAnonymousScripts: false });
      await use(page);
      let entries = [];
      try { entries = await page.coverage.stopJSCoverage(); } catch { /* page already closed */ }
      const files = new Set();
      for (const e of entries) {
        const m = e.url.match(/^https?:\/\/[^/]+\/((?:src|site)\/[^?#]+)/);
        if (!m) continue;
        // Every statically imported module evaluates at start-up, and the dev server's React
        // Refresh code calls $RefreshReg$/$RefreshSig$ in each one. Count a file only when one of
        // its own named functions ran (a component rendered, a helper was called).
        if (e.functions.some((f) => f.functionName !== "" && !f.functionName.startsWith("$Refresh") && f.ranges[0]?.count > 0)) files.add(m[1]);
      }
      if (!out) return;
      mkdirSync(out, { recursive: true });
      const title = testInfo.titlePath.slice(1).join(" › ");
      const file = path.relative(testInfo.config.rootDir, testInfo.file);
      writeFileSync(path.join(out, `${testInfo.testId}-${testInfo.repeatEachIndex}-${testInfo.retry}.json`), JSON.stringify({ id: `${testInfo.project.name}|${file}|${title}`, project: testInfo.project.name, file, title, line: testInfo.line, status: testInfo.status, files: [...files].sort() }));
    },
  });
}
