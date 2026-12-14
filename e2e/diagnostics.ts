import type { Page } from "@playwright/test";

/**
 * Runtime diagnostics for a page, in the style of collectProblems() in previewAgentStub.ts but
 * wider: uncaught exceptions, console errors, failed requests and HTTP errors from the dev server.
 * Console warnings are recorded and never fail a test. Validation messages the app shows on
 * purpose are DOM alerts, not console output, so they never appear here.
 */
export interface Diagnostic {
  readonly kind: "pageerror" | "console.error" | "console.warning" | "requestfailed" | "http";
  readonly text: string;
  /** First stack frame or request URL, with the dev server origin removed. */
  readonly where: string;
  /** For an exception: the original source line, resolved through the dev server's source map. */
  source?: { readonly file: string; readonly line: number; readonly column: number };
  /** Full URL and position of the first app frame, kept for source-map resolution. */
  readonly frame?: { readonly url: string; readonly line: number; readonly column: number };
}

export interface Diagnostics {
  readonly all: Diagnostic[];
  /** Everything except warnings: these are never expected in a captured state. */
  unexpected(): Diagnostic[];
  /** Maps exception frames to original source lines. Call before the page closes. */
  resolveSources(): Promise<void>;
}

export function collectDiagnostics(page: Page): Diagnostics {
  const all: Diagnostic[] = [];
  const origin = (url: string) => url.replace(/^https?:\/\/(localhost|127\.0\.0\.1):\d+/, "");
  page.on("pageerror", (error) => {
    const frame = error.stack?.split("\n").find((l) => l.includes("/src/") || l.includes("/site/")) ?? "";
    const m = frame.match(/(https?:\/\/[^\s)]+?):(\d+):(\d+)\)?\s*$/);
    all.push({
      kind: "pageerror",
      text: `${error.name}: ${error.message}`,
      where: origin(frame.trim()),
      ...(m ? { frame: { url: m[1], line: Number(m[2]), column: Number(m[3]) } } : {}),
    });
  });
  page.on("console", (message) => {
    const type = message.type();
    if (type !== "error" && type !== "warning") return;
    const loc = message.location();
    all.push({ kind: type === "error" ? "console.error" : "console.warning", text: message.text().slice(0, 500), where: `${origin(loc.url)}:${loc.lineNumber}` });
  });
  page.on("requestfailed", (request) => {
    all.push({ kind: "requestfailed", text: `${request.method()} ${request.failure()?.errorText ?? "failed"}`, where: origin(request.url()) });
  });
  page.on("response", (response) => {
    if (response.status() >= 400) all.push({ kind: "http", text: `${response.status()} ${response.request().method()}`, where: origin(response.url()) });
  });
  const resolveSources = async () => {
    for (const d of all) {
      if (!d.frame) continue;
      try {
        const code = await (await page.request.get(d.frame.url)).text();
        const inline = code.match(/\/\/# sourceMappingURL=data:application\/json;(?:charset=utf-8;)?base64,([A-Za-z0-9+/=]+)/);
        if (!inline) continue;
        const map = JSON.parse(Buffer.from(inline[1], "base64").toString("utf8")) as { sources: string[]; mappings: string };
        const hit = originalPosition(map, d.frame.line, d.frame.column);
        if (hit) {
          // Vite lists a module's source by bare file name; resolve it against the module's URL.
          const resolved = new URL(map.sources[hit.source], d.frame.url).pathname;
          d.source = { file: resolved.replace(/^.*?\/(src|site)\//, "$1/"), line: hit.line, column: hit.column };
        }
      } catch {
        // Resolution is best effort; the unresolved frame stays in `where`.
      }
    }
  };
  return { all, unexpected: () => all.filter((d) => d.kind !== "console.warning"), resolveSources };
}

const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

/** Source Map v3 lookup: the original position of a 1-based generated line and column. */
function originalPosition(map: { mappings: string }, line: number, column: number) {
  let source = 0, origLine = 0, origCol = 0, best: { source: number; line: number; column: number } | null = null;
  const lines = map.mappings.split(";");
  for (let l = 0; l < lines.length && l < line; l += 1) {
    let genCol = 0;
    for (const seg of lines[l].split(",")) {
      if (!seg) continue;
      const v: number[] = [];
      let value = 0, shift = 0;
      for (const ch of seg) {
        const digit = B64.indexOf(ch);
        value += (digit & 31) << shift;
        if (digit & 32) shift += 5;
        else { v.push(value & 1 ? -(value >> 1) : value >> 1); value = 0; shift = 0; }
      }
      genCol += v[0];
      if (v.length >= 4) { source += v[1]; origLine += v[2]; origCol += v[3]; }
      if (l === line - 1 && v.length >= 4 && genCol <= column - 1) best = { source, line: origLine + 1, column: origCol + 1 };
    }
  }
  return best;
}
