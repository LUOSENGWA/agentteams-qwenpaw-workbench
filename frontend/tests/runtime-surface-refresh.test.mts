// Headless runtime config surface wiring tests (node --test).
// Run: cd frontend && node --test tests/runtime-surface-refresh.test.mts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { faceBucket } from "../src/lib/configSectionModel.ts";

const here = path.dirname(fileURLToPath(import.meta.url));
const read = (rel: string): string =>
  readFileSync(path.join(here, "..", rel), "utf8");

test("Pi v10 faces map to the generic runtime-config buckets", () => {
  assert.equal(faceBucket("pi", "model"), "config");
  assert.equal(faceBucket("pi", "settings"), "config");
  assert.equal(faceBucket("pi", "mcp"), "mcp");
  assert.equal(faceBucket("pi", "runtime"), "config");
});

test("plugin/package writes re-probe the runtime surface", () => {
  const resourceCards = read("src/manage/ResourceCards.tsx");
  assert.match(
    resourceCards,
    /const \[surfaceTick, setSurfaceTick\] = React\.useState\(0\)/,
  );
  assert.match(resourceCards, /\[nonQwenpawRuntime, worker\.runtime, surfaceTick\]/);
  assert.equal((resourceCards.match(/onChanged=\{refreshSurface\}/g) ?? []).length, 3);

  const packages = read("src/components/WorkerPackagesPanel.tsx");
  const dshPlugins = read("src/components/WorkerDshPluginsPanel.tsx");
  assert.match(packages, /onChanged\?: \(\) => void/);
  assert.match(packages, /if \(ok\) onChanged\?\.\(\);/);
  assert.match(dshPlugins, /onChanged\?: \(\) => void/);
  assert.match(dshPlugins, /onChanged\?\.\(\);/);
});

test("stale Pi config card and allowlist leftovers stay removed", () => {
  assert.equal(read("src/manage/ResourceCards.tsx").includes("PiConfigCard"), false);
  const workerI18n = read("src/i18n/domains/worker.ts");
  for (const key of [
    "Pi 运行时配置",
    "打开 Worker 设置",
    "打开 Pi 包配置",
    "打开环境变量",
    "个人房",
  ]) {
    assert.equal(workerI18n.includes(`"${key}"`), false);
  }
  assert.equal(
    read("src/api/domains/worker.ts").includes("allowlist?: string[]"),
    false,
  );
});
