import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";

it("keeps the SQLite migration, historical rows and Worker batch rollback in sync", () => {
  const fixture = fileURLToPath(new URL("./calendar-sqlite.mjs", import.meta.url));
  const result = spawnSync("bun", [fixture], { encoding: "utf8" });
  expect(result.status, result.stderr || result.error?.message).toBe(0);
});
