import assert from "node:assert/strict";
import { test } from "node:test";

import {
  imagePullFailure,
  workerLifecycleFailure,
} from "../src/lib/workerLifecycle.ts";

test("imagePullFailure 只回显镜像名与 HTTP 状态", () => {
  assert.deepEqual(
    imagePullFailure("docker image pull registry.example/team/worker:v2 failed (status 403) because ..."),
    { image: "registry.example/team/worker:v2", status: "403" },
  );
  assert.equal(imagePullFailure("connection reset by peer"), null);
  assert.equal(imagePullFailure(undefined), null);
});

test("workerLifecycleFailure 对齐启动失败/重试/外部管理", () => {
  assert.equal(
    workerLifecycleFailure({ phase: "Running", containerManaged: false, retrying: true }),
    null,
  );
  assert.deepEqual(
    workerLifecycleFailure({
      phase: "Failed",
      containerState: "create_failed",
      message: "failed to pull image ghcr.io/a/b:v1 failed (status 500)",
    }),
    { labelKey: "启动失败", image: "ghcr.io/a/b:v1", pullStatus: "500" },
  );
  assert.deepEqual(
    workerLifecycleFailure({ phase: "Running", retrying: true, message: "runtime restarting" }),
    { labelKey: "运行异常", detail: "runtime restarting" },
  );
  assert.deepEqual(
    workerLifecycleFailure({ phase: "Running", retrying: true }),
    { labelKey: "运行异常", detail: "未上报可展示的错误详情" },
  );
  assert.deepEqual(
    workerLifecycleFailure({
      phase: "Failed",
      updating: true,
      message: "update failed",
    }),
    { labelKey: "更新失败", detail: "update failed" },
  );
  assert.equal(workerLifecycleFailure({ phase: "Running", message: "ok" }), null);
});
