/**
 * runtimeHandoff 域单测（0.5.2-beta2，#263/#1655）：
 * - 快照映射（ETag 剥引号 / 缺省 null；kind、schema_version 形状守卫）；
 * - request_id 生成恒满足上游 validHandoffID（^[A-Za-z0-9][A-Za-z0-9._-]*$ ≤128）；
 * - POST 条件头二选一（etag→If-Match 带引号；null→If-None-Match: *）+
 *   body 恰两键（服务端 DisallowUnknownFields）+ 路径/方法固定；
 * - 目标运行时 6 值（无 copaw）/ phase 全集 9 值（含 source_lost、completed 终态）。
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const { fullMock } = vi.hoisted(() => ({ fullMock: vi.fn() }));

vi.mock("../src/api/shared", () => ({ requestJsonFull: fullMock }));

import {
  HANDOFF_TARGET_RUNTIMES,
  RUNTIME_HANDOFF_PHASES,
  fetchRuntimeHandoff,
  isHandoffInProgress,
  newHandoffRequestId,
  startRuntimeHandoff,
} from "../src/api/domains/runtimeHandoff";

const PATH = "/agentteams-proxy/controller/api/v1/workers/w1/runtime-handoff";

function resp(payload: unknown, etag?: string | null) {
  const headers = new Headers();
  if (etag) headers.set("ETag", '"' + etag + '"');
  return { payload, response: { ok: true, status: 200, headers } };
}

beforeEach(() => {
  fullMock.mockReset();
});

describe("fetchRuntimeHandoff", () => {
  it("GET 固定路径；ETag 头剥引号 + 字段映射", async () => {
    fullMock.mockResolvedValue(
      resp(
        {
          schema_version: 1,
          kind: "WorkerRuntimeState",
          member_prefix: "workers/w1",
          active_start: { instance_id: "i1", process_id: "p1", runtime: "qwenpaw" },
          handoff: null,
        },
        "a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4",
      ),
    );
    const s = await fetchRuntimeHandoff("w1");
    expect(fullMock).toHaveBeenCalledWith(PATH, undefined, 30000);
    expect(s.etag).toBe("a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4");
    expect(s.active_start?.runtime).toBe("qwenpaw");
    expect(s.handoff).toBeNull();
    expect(s.target_failure).toBeUndefined();
  });

  it("无 ETag 头（新 worker 无状态文件）→ etag null", async () => {
    fullMock.mockResolvedValue(resp({ schema_version: 1, kind: "WorkerRuntimeState" }));
    const s = await fetchRuntimeHandoff("w1");
    expect(s.etag).toBeNull();
  });

  it("worker 名 URL 编码", async () => {
    fullMock.mockResolvedValue(resp({ schema_version: 1, kind: "WorkerRuntimeState" }));
    await fetchRuntimeHandoff("a/b");
    const called = fullMock.mock.calls[0][0] as string;
    expect(called).toContain("workers/a%2Fb/runtime-handoff");
  });

  it("kind 不符 → 抛错（不支持的状态格式，不渲染半懂数据）", async () => {
    fullMock.mockResolvedValue(resp({ schema_version: 1, kind: "SomethingElse" }));
    await expect(fetchRuntimeHandoff("w1")).rejects.toThrow("unsupported handoff state kind");
  });

  it("schema_version 非 1 → 抛错", async () => {
    fullMock.mockResolvedValue(resp({ schema_version: 2, kind: "WorkerRuntimeState" }));
    await expect(fetchRuntimeHandoff("w1")).rejects.toThrow("unsupported handoff schema_version");
  });

  it("payload 非对象（null/脏数据）→ 空快照不抛", async () => {
    fullMock.mockResolvedValue({ payload: null, response: { ok: true, status: 200, headers: new Headers() } });
    const s = await fetchRuntimeHandoff("w1");
    expect(s.active_start).toBeNull();
    expect(s.handoff).toBeNull();
    expect(s.etag).toBeNull();
  });
});

describe("startRuntimeHandoff", () => {
  it("有 etag → If-Match 带引号、无 If-None-Match；body 恰两键；POST 固定路径", async () => {
    fullMock.mockResolvedValue(
      resp(
        {
          schema_version: 1,
          kind: "WorkerRuntimeState",
          handoff: { id: "wb-h1", phase: "stopping", source: { instance_id: "i1", process_id: "p1", runtime: "qwenpaw" }, target_runtime: "codex" },
        },
        "newetag00000000000000000000000000",
      ),
    );
    const s = await startRuntimeHandoff("w1", "codex", "a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4", "wb-h1");
    const [path, init] = fullMock.mock.calls[0];
    expect(path).toBe(PATH);
    expect(init.method).toBe("POST");
    expect(init.headers["If-Match"]).toBe('"a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4"');
    expect(init.headers["If-None-Match"]).toBeUndefined();
    expect(JSON.parse(init.body)).toEqual({ request_id: "wb-h1", target_runtime: "codex" });
    expect(s.etag).toBe("newetag00000000000000000000000000");
    expect(s.handoff?.phase).toBe("stopping");
  });

  it("etag null（无状态文件）→ If-None-Match: *、无 If-Match", async () => {
    fullMock.mockResolvedValue(resp({ schema_version: 1, kind: "WorkerRuntimeState" }, "e2"));
    await startRuntimeHandoff("w1", "openhuman", null, "wb-h2");
    const init = fullMock.mock.calls[0][1];
    expect(init.headers["If-None-Match"]).toBe("*");
    expect(init.headers["If-Match"]).toBeUndefined();
  });
});

describe("newHandoffRequestId", () => {
  const UPSTREAM_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
  it("恒满足上游 validHandoffID（正则 + ≤128）且前缀稳定", () => {
    for (let i = 0; i < 200; i++) {
      const id = newHandoffRequestId();
      expect(id).toMatch(UPSTREAM_RE);
      expect(id.length).toBeLessThanOrEqual(128);
      expect(id.startsWith("wb-h")).toBe(true);
    }
  });

  it("唯一（2000 次无碰撞）", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 2000; i++) seen.add(newHandoffRequestId());
    expect(seen.size).toBe(2000);
  });
});

describe("phase / 目标运行时常量", () => {
  it("phase 全集 9 值（1.2.8 service 校验分支实读；completed 终态收尾）", () => {
    expect(RUNTIME_HANDOFF_PHASES).toEqual([
      "preflight", "draining", "checkpointed", "source_lost", "stopping",
      "stopped", "creating", "recovering", "completed",
    ]);
  });

  it("目标运行时 6 值 = ValidRuntime 全集 − copaw", () => {
    expect([...HANDOFF_TARGET_RUNTIMES].sort()).toEqual(
      ["codex", "deepseek-harness", "hermes", "openclaw", "openhuman", "qwenpaw"],
    );
    expect(HANDOFF_TARGET_RUNTIMES).not.toContain("copaw");
  });

  it("isHandoffInProgress：completed=终态；在途/未知 phase 均算在途", () => {
    expect(isHandoffInProgress(null)).toBe(false);
    expect(isHandoffInProgress({ id: "1", phase: "completed", source: {} as never, target_runtime: "x" })).toBe(false);
    expect(isHandoffInProgress({ id: "1", phase: "stopping", source: {} as never, target_runtime: "x" })).toBe(true);
    expect(isHandoffInProgress({ id: "1", phase: "unknown-future", source: {} as never, target_runtime: "x" })).toBe(true);
  });
});