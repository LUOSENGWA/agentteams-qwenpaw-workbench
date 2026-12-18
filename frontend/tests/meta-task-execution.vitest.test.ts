// #1651 任务执行 / 恢复记录解析纯逻辑测试：1.2.8 task_recovery.go 的
// taskExecution / taskCheckpoint 形状守卫（Manager 只读面，
// GET /tasks/{id}/meta 原文消费；形状不符 → null 保旧值纪律）。

import { describe, expect, it } from "vitest";

import {
  parseTaskCheckpoint,
  parseTaskExecution,
  parseTaskMetaExecution,
} from "../src/api/domains/meta";

const FULL_CHECKPOINT = {
  version: 7,
  completed_steps: ["a", "b"],
  remaining_steps: ["c"],
  operation: { id: "op-1", state: "verified", evidence: "ok" },
  artifacts: [{ key: "k1", sha256: "s1", size: 12 }],
  result: { key: "result.md", sha256: "s2", size: 99 },
  delivery: "pending",
  saved_at: "2026-11-19T12:00:00Z",
};

const base = () => ({
  generation: 3,
  instance_id: "inst-1",
  process_id: "proc-1",
  runtime: "openclaw",
  state: "needs_verification",
});

describe("parseTaskExecution", () => {
  it("parses a full execution + checkpoint", () => {
    const e = parseTaskExecution({
      ...base(),
      handoff_id: "wb-h1",
      checkpoint: FULL_CHECKPOINT,
    });
    expect(e).not.toBeNull();
    expect(e!.generation).toBe(3);
    expect(e!.instance_id).toBe("inst-1");
    expect(e!.process_id).toBe("proc-1");
    expect(e!.runtime).toBe("openclaw");
    expect(e!.state).toBe("needs_verification");
    expect(e!.handoff_id).toBe("wb-h1");
    const cp = e!.checkpoint!;
    expect(cp.version).toBe(7);
    expect(cp.completed_steps).toEqual(["a", "b"]);
    expect(cp.remaining_steps).toEqual(["c"]);
    expect(cp.operation).toEqual({
      id: "op-1",
      state: "verified",
      evidence: "ok",
    });
    expect(cp.artifacts).toEqual([{ key: "k1", sha256: "s1", size: 12 }]);
    expect(cp.result).toEqual({ key: "result.md", sha256: "s2", size: 99 });
    expect(cp.delivery).toBe("pending");
    expect(cp.saved_at).toBe("2026-11-19T12:00:00Z");
  });

  it("accepts a minimal execution (no checkpoint / handoff)", () => {
    const e = parseTaskExecution({ ...base(), state: "active" });
    expect(e).not.toBeNull();
    expect(e!.checkpoint).toBeUndefined();
    expect(e!.handoff_id).toBeUndefined();
  });

  it("rejects null / non-object / array", () => {
    expect(parseTaskExecution(null)).toBeNull();
    expect(parseTaskExecution("x")).toBeNull();
    expect(parseTaskExecution([1, 2])).toBeNull();
  });

  it("rejects missing or mistyped required scalars", () => {
    expect(parseTaskExecution({ ...base(), generation: "3" })).toBeNull();
    expect(parseTaskExecution({ ...base(), instance_id: 5 })).toBeNull();
    expect(parseTaskExecution({ ...base(), process_id: null })).toBeNull();
    const noState = { ...base() };
    delete (noState as Record<string, unknown>).state;
    expect(parseTaskExecution(noState)).toBeNull();
  });

  it("empty handoff_id is dropped; null handoff_id is a shape mismatch", () => {
    const e = parseTaskExecution({ ...base(), handoff_id: "" });
    expect(e).not.toBeNull();
    expect(e!.handoff_id).toBeUndefined();
    expect(parseTaskExecution({ ...base(), handoff_id: null })).toBeNull();
  });

  it("null checkpoint is a shape mismatch", () => {
    expect(parseTaskExecution({ ...base(), checkpoint: null })).toBeNull();
  });
});

describe("parseTaskCheckpoint", () => {
  it("normalizes Go nil slices (null) to empty arrays", () => {
    const cp = parseTaskCheckpoint({
      version: 1,
      completed_steps: null,
      remaining_steps: null,
      artifacts: null,
    });
    expect(cp).not.toBeNull();
    expect(cp!.completed_steps).toEqual([]);
    expect(cp!.remaining_steps).toEqual([]);
    expect(cp!.artifacts).toEqual([]);
    expect(cp!.operation).toBeUndefined();
    expect(cp!.result).toBeUndefined();
  });

  it("rejects mistyped version / steps", () => {
    expect(
      parseTaskCheckpoint({ ...FULL_CHECKPOINT, version: "7" }),
    ).toBeNull();
    expect(
      parseTaskCheckpoint({ ...FULL_CHECKPOINT, completed_steps: [1] }),
    ).toBeNull();
    expect(
      parseTaskCheckpoint({ ...FULL_CHECKPOINT, remaining_steps: "c" }),
    ).toBeNull();
  });

  it("rejects a bad artifacts element and a bad result", () => {
    expect(
      parseTaskCheckpoint({
        ...FULL_CHECKPOINT,
        artifacts: [{ key: "k", sha256: "s", size: "12" }],
      }),
    ).toBeNull();
    expect(
      parseTaskCheckpoint({
        ...FULL_CHECKPOINT,
        result: { key: "r", sha256: "s", size: null },
      }),
    ).toBeNull();
  });

  it("null result / delivery / saved_at / operation are shape mismatches (omitempty fields never emit null)", () => {
    expect(parseTaskCheckpoint({ ...FULL_CHECKPOINT, result: null })).toBeNull();
    expect(parseTaskCheckpoint({ ...FULL_CHECKPOINT, delivery: null })).toBeNull();
    expect(parseTaskCheckpoint({ ...FULL_CHECKPOINT, saved_at: null })).toBeNull();
    expect(
      parseTaskCheckpoint({ ...FULL_CHECKPOINT, operation: null }),
    ).toBeNull();
  });

  it("rejects an operation without state", () => {
    expect(
      parseTaskCheckpoint({
        version: 1,
        completed_steps: [],
        remaining_steps: [],
        artifacts: [],
        operation: { id: "op" },
      }),
    ).toBeNull();
  });
});

describe("parseTaskMetaExecution", () => {
  it("extracts the execution block from meta.json text", () => {
    const text = JSON.stringify({
      task_id: "t-1",
      status: "in_progress",
      execution: base(),
    });
    const e = parseTaskMetaExecution(text);
    expect(e).not.toBeNull();
    expect(e!.instance_id).toBe("inst-1");
  });

  it("returns null for invalid JSON / non-object / missing execution", () => {
    expect(parseTaskMetaExecution("{oops")).toBeNull();
    expect(parseTaskMetaExecution("[1]")).toBeNull();
    expect(parseTaskMetaExecution("null")).toBeNull();
    expect(parseTaskMetaExecution(JSON.stringify({ task_id: "t" }))).toBeNull();
    expect(parseTaskMetaExecution("")).toBeNull();
  });
});
