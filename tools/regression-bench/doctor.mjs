#!/usr/bin/env node
// Checks that this machine can reproduce the verification pipeline from the repository's own
// pins: Bun from package.json, JavaScript packages from bun.lock, Chromium from the locked
// Playwright, Rust for the desktop checks. It installs nothing; it prints what to run.
//
//   node tools/regression-bench/doctor.mjs        # exit 1 if a required tool is missing or wrong
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(process.argv[2] ?? path.join(path.dirname(fileURLToPath(import.meta.url)), "../.."));
const read = (f) => readFileSync(path.join(ROOT, f), "utf8");
const run = (cmd, args) => {
  const r = spawnSync(cmd, args, { cwd: ROOT, encoding: "utf8" });
  return r.error ? null : `${r.stdout}${r.stderr}`.trim();
};
let failed = false;
const line = (status, what, detail, fix) => {
  if (status === "FAIL") failed = true;
  console.log(`${status.padEnd(4)} ${what}: ${detail}${fix ? `\n     fix: ${fix}` : ""}`);
};

// Bun: package.json "packageManager" is the pin; CI's BUN_VERSION must agree.
const wantBun = JSON.parse(read("package.json")).packageManager.replace(/^bun@/, "");
const ciBun = read(".github/workflows/ci.yml").match(/BUN_VERSION:\s*([\d.]+)/)?.[1];
const bun = run("bun", ["--version"]);
if (ciBun !== wantBun) line("FAIL", "Bun pin", `package.json says ${wantBun}, ci.yml says ${ciBun}`);
if (!bun) line("FAIL", "Bun", "not on PATH", `curl -fsSL https://bun.sh/install | bash -s "bun-v${wantBun}"`);
else if (bun !== wantBun) line("FAIL", "Bun", `${bun}, repository pins ${wantBun}`, `bun upgrade --version ${wantBun} (or reinstall ${wantBun})`);
else line("OK", "Bun", bun);

// Packages: installed versions must be the locked ones.
const lock = read("bun.lock");
const locked = (name) => lock.match(new RegExp(`"${name.replace("/", "\\/")}": \\["${name.replace("/", "\\/")}@([^"]+)"`))?.[1];
for (const pkg of ["@playwright/test", "playwright-core", "vite", "vitest", "typescript", "@axe-core/playwright"]) {
  const file = path.join(ROOT, "node_modules", pkg, "package.json");
  const want = locked(pkg);
  if (!existsSync(file)) { line("FAIL", pkg, "not installed", "bun install --frozen-lockfile"); continue; }
  const have = JSON.parse(readFileSync(file, "utf8")).version;
  line(have === want ? "OK" : "FAIL", pkg, have === want ? have : `${have}, bun.lock has ${want}`, have === want ? null : "bun install --frozen-lockfile");
}

// Chromium: the revision the locked Playwright expects, in its normal cache location.
const browsersEnv = process.env.PLAYWRIGHT_BROWSERS_PATH;
const browsersDir = browsersEnv ?? path.join(os.homedir(), process.platform === "darwin" ? "Library/Caches/ms-playwright" : ".cache/ms-playwright");
const browsersJson = path.join(ROOT, "node_modules/playwright-core/browsers.json");
if (existsSync(browsersJson)) {
  const shell = JSON.parse(readFileSync(browsersJson, "utf8")).browsers.find((b) => b.name === "chromium-headless-shell");
  const dir = path.join(browsersDir, `chromium_headless_shell-${shell.revision}`);
  if (!existsSync(dir)) line("FAIL", "Chromium headless shell", `revision ${shell.revision} (${shell.browserVersion}) missing in ${browsersDir}`, "bunx playwright install chromium");
  else line("OK", "Chromium headless shell", `revision ${shell.revision} (${shell.browserVersion})`);
  if (browsersEnv && /^\/(private\/)?tmp\//.test(browsersEnv)) line("WARN", "PLAYWRIGHT_BROWSERS_PATH", `${browsersEnv} is temporary and is cleared on restart`, "unset it and run bunx playwright install chromium");
}

// Visual references are exact only on the renderer that made them.
const doc = existsSync(path.join(ROOT, "docs/tooling/visual-regression.md")) ? read("docs/tooling/visual-regression.md") : "";
if (process.platform !== "darwin" || process.arch !== "arm64") line("WARN", "Visual references", `recorded on darwin/arm64; this is ${process.platform}/${process.arch}, so screenshot comparisons are not expected to match`);
else line("OK", "Visual references", `platform darwin/arm64 matches${/macOS 15\.6/.test(doc) && !os.release().startsWith("24.") ? " (OS version differs from the documented 15.6)" : ""}`);

// Rust: desktop checks only. No toolchain file is pinned in the repository; CI uses stable.
const cargo = run("cargo", ["--version"]);
if (!cargo) line("WARN", "Rust", "cargo not on PATH (needed only for the desktop checks)", "curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- --profile minimal -c rustfmt,clippy");
else line("OK", "Rust", `${cargo}; the repository does not pin a version (CI uses stable)`);
const deny = run("cargo", ["deny", "--version"]);
const denyOk = deny !== null && /^cargo-deny \d/m.test(deny);
line(denyOk ? "OK" : "WARN", "cargo-deny", denyOk ? deny.split("\n")[0] : "not installed (CI runs it)", denyOk ? null : "cargo install --locked cargo-deny");

for (const [name, value] of Object.entries({ CARGO_HOME: process.env.CARGO_HOME, RUSTUP_HOME: process.env.RUSTUP_HOME })) {
  if (value && /^\/(private\/)?tmp\//.test(value)) line("WARN", name, `${value} is temporary`, "install Rust with rustup into your home directory");
}
const bunPath = run("sh", ["-c", "command -v bun"]);
if (bunPath && /^\/(private\/)?tmp\//.test(bunPath)) line("WARN", "Bun location", `${bunPath} is temporary`, `install Bun ${wantBun} into your home directory`);

process.exitCode = failed ? 1 : 0;
