import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const source = readFileSync(
  new URL("../src/manage/WorkerDetailPane.tsx", import.meta.url),
  "utf8",
);

test("WorkerDetailPane 渲染生命周期失败、外部管理标记并禁用容器动作", () => {
  assert.match(source, /workerLifecycleFailure\(worker\)/);
  assert.match(source, /tr\("外部管理"\)/);
  assert.match(source, /disabled=\{acting != null \|\| externalManaged\}/);
  assert.match(source, /disabled=\{acting != null \|\| restarting \|\| externalManaged\}/);
});
