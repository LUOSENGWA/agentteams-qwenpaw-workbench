#!/usr/bin/env node
// run-ui-live-data.mjs — UI 级组件测试通道（jsdom + esbuild + node）。
// 独立于 vitest-gate.mjs（该门 = 纯逻辑通道，无 jsdom / 无 vi.mock）。
// 运行：cd frontend && node scripts/run-ui-live-data.mjs
import { build } from "esbuild";
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import path from "node:path";

const here = path.dirname(new URL(import.meta.url).pathname);
const root = path.join(here, "..");
const entry = path.join(root, "tests/ui-live-data/entry-dsh.tsx");
// bundle 必须落在 frontend/ 内（require("jsdom") 经 frontend/node_modules 解析）。
const outDir = path.join(root, ".ui-test-out");
mkdirSync(outDir, { recursive: true });
const outfile = path.join(outDir, "bundle-dsh.cjs");

await build({
  entryPoints: [entry],
  bundle: true,
  outfile,
  platform: "node",
  format: "cjs",
  target: "node24",
  jsx: "automatic",
  external: ["jsdom"],
  // WorkerDetailPane 依赖链含 svg（OpenClawIcon）——Vite 应用里 svg import = URL；
  // 单文件 bundle 用 dataurl 内联（jsdom 不真取图，占位字符串即可）。
  loader: { ".svg": "dataurl", ".png": "dataurl", ".css": "empty" },
  define: { "process.env.NODE_ENV": "\"development\"" },
  logLevel: "warning",
});

console.log("[ui-live-data] bundle ok -> " + outfile);
try {
  const out = execFileSync(process.execPath, [outfile], {
    cwd: root,
    encoding: "utf-8",
    timeout: 120000,
    env: { ...process.env, NODE_ENV: "development" },
  });
  process.stdout.write(out);
  console.log("[ui-live-data] EXIT 0");
} catch (e) {
  if (e.stdout) process.stdout.write(String(e.stdout));
  if (e.stderr) process.stderr.write(String(e.stderr));
  console.log("[ui-live-data] EXIT " + (e.status ?? "?"));
  process.exit(e.status ?? 1);
}