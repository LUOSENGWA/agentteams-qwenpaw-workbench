// #1651 P1-③ 运行时诊断解析纯逻辑测试：v1.2.8 monitoring 端点形状守卫
//（GET /monitoring 快照 + /monitoring/{kind}/{name}/logs；Manager/Admin 只读面，
// 无写动作；形状不符 → null 保旧值纪律）。

import { describe, expect, it } from "vitest";

import {
  buildMonitoringQuery,
  classifyDiagnosticsError,
  DiagnosticsApiError,
  parseContainerMetrics,
  parseMonitoringLogs,
  parseMonitoringSnapshot,
  parseMonitoringTarget,
} from "../src/api/domains/diagnostics";

const FULL_METRICS = {
  state: "running",
  startedAt: "2026-11-19T10:00:00Z",
  restartCount: 2,
  oomKilled: false,
  exitCode: 0,
  cpuPercent: 12.5,
  memoryUsageBytes: 536870912,
  memoryLimitBytes: 2147483648,
  sampledAt: "2026-11-19T10:00:30Z",
};

const row = (over: Record<string, unknown> = {}) => ({
  kind: "worker",
  name: "w1",
  runtime: "qwenpaw",
  phase: "Running",
  agentStatus: "running",
  lastActiveAt: "2026-11-19T10:00:00Z",
  runningTaskCount: 1,
  availability: "available",
  metrics: FULL_METRICS,
  ...over,
});

describe("parseContainerMetrics", () => {
  it("parses a full metrics object", () => {
    const m = parseContainerMetrics(FULL_METRICS);
    expect(m).not.toBeNull();
    expect(m!.state).toBe("running");
    expect(m!.restartCount).toBe(2);
    expect(m!.oomKilled).toBe(false);
    expect(m!.cpuPercent).toBe(12.5);
    expect(m!.memoryUsageBytes).toBe(536870912);
    expect(m!.sampledAt).toBe("2026-11-19T10:00:30Z");
  });

  it("accepts null pointers (no omitempty on *time.Time) and null gauges", () => {
    const m = parseContainerMetrics({
      state: "running",
      startedAt: null,
      restartCount: 0,
      oomKilled: true,
      exitCode: 137,
      cpuPercent: null,
      memoryUsageBytes: null,
      memoryLimitBytes: null,
      sampledAt: null,
    });
    expect(m).not.toBeNull();
    expect(m!.startedAt).toBeNull();
    expect(m!.cpuPercent).toBeNull();
  });

  it("rejects mistyped required fields and null usageError", () => {
    expect(parseContainerMetrics(null)).toBeNull();
    expect(parseContainerMetrics([FULL_METRICS])).toBeNull();
    expect(parseContainerMetrics({ ...FULL_METRICS, state: 5 })).toBeNull();
    expect(parseContainerMetrics({ ...FULL_METRICS, restartCount: "2" })).toBeNull();
    expect(parseContainerMetrics({ ...FULL_METRICS, oomKilled: "yes" })).toBeNull();
    expect(parseContainerMetrics({ ...FULL_METRICS, startedAt: 123 })).toBeNull();
    expect(parseContainerMetrics({ ...FULL_METRICS, usageError: null })).toBeNull();
  });
});

describe("parseMonitoringTarget", () => {
  it("parses a full row", () => {
    const p = parseMonitoringTarget(row());
    expect(p).not.toBeNull();
    expect(p!.kind).toBe("worker");
    expect(p!.name).toBe("w1");
    expect(p!.runtime).toBe("qwenpaw");
    expect(p!.runningTaskCount).toBe(1);
    expect(p!.metrics).not.toBeNull();
  });

  it("accepts an unsupported row with null metrics (reader absent)", () => {
    const p = parseMonitoringTarget({
      kind: "worker",
      name: "w2",
      availability: "unsupported",
      reason: "Externally managed Worker has no container data source",
      metrics: null,
    });
    expect(p).not.toBeNull();
    expect(p!.metrics).toBeNull();
    expect(p!.runtime).toBeUndefined();
    expect(p!.runningTaskCount).toBeUndefined();
  });

  it("rejects unknown availability / empty name / null omitempty fields", () => {
    expect(parseMonitoringTarget(row({ availability: "weird" }))).toBeNull();
    expect(parseMonitoringTarget(row({ name: "" }))).toBeNull();
    expect(parseMonitoringTarget(row({ runtime: null }))).toBeNull();
    expect(parseMonitoringTarget(row({ runningTaskCount: 1.5 }))).toBeNull();
    expect(parseMonitoringTarget(row({ lastActiveAt: 5 }))).toBeNull();
  });
});

const snap = (over: Record<string, unknown> = {}) => ({
  mode: "embedded",
  sampledAt: "2026-11-19T10:00:30Z",
  items: [row()],
  total: 1,
  page: 1,
  limit: 12,
  totalPages: 1,
  ...over,
});

describe("parseMonitoringSnapshot", () => {
  it("parses a full snapshot", () => {
    const s = parseMonitoringSnapshot(snap());
    expect(s).not.toBeNull();
    expect(s!.mode).toBe("embedded");
    expect(s!.items).toHaveLength(1);
    expect(s!.total).toBe(1);
    expect(s!.totalPages).toBe(1);
  });

  it("accepts an empty items list (total 0)", () => {
    const s = parseMonitoringSnapshot(snap({ items: [], total: 0 }));
    expect(s).not.toBeNull();
    expect(s!.items).toEqual([]);
    expect(s!.total).toBe(0);
  });

  it("rejects invalid JSON shapes / mistyped counters / one bad row", () => {
    expect(parseMonitoringSnapshot(null)).toBeNull();
    expect(parseMonitoringSnapshot("x")).toBeNull();
    expect(parseMonitoringSnapshot(snap({ items: "nope" }))).toBeNull();
    expect(parseMonitoringSnapshot(snap({ total: -1 }))).toBeNull();
    expect(parseMonitoringSnapshot(snap({ page: 0 }))).toBeNull();
    expect(parseMonitoringSnapshot(snap({ totalPages: 0 }))).toBeNull();
    expect(parseMonitoringSnapshot(snap({ items: [row(), { kind: "worker" }] }))).toBeNull();
  });
});

describe("parseMonitoringLogs", () => {
  it("parses a full logs body", () => {
    const l = parseMonitoringLogs({
      kind: "component",
      name: "controller",
      tail: 300,
      sampledAt: "2026-11-19T10:00:31Z",
      text: "line1\nline2",
      truncated: true,
    });
    expect(l).not.toBeNull();
    expect(l!.text).toBe("line1\nline2");
    expect(l!.truncated).toBe(true);
    expect(l!.since).toBeUndefined();
  });

  it("rejects mistyped fields and null since", () => {
    const base = {
      kind: "component",
      name: "controller",
      tail: 300,
      sampledAt: "2026-11-19T10:00:31Z",
      text: "",
      truncated: false,
    };
    expect(parseMonitoringLogs(null)).toBeNull();
    expect(parseMonitoringLogs({ ...base, tail: 0 })).toBeNull();
    expect(parseMonitoringLogs({ ...base, truncated: "yes" })).toBeNull();
    expect(parseMonitoringLogs({ ...base, since: null })).toBeNull();
    expect(parseMonitoringLogs({ ...base, since: "2026-11-19T09:00:00Z" })).not.toBeNull();
  });
});

describe("buildMonitoringQuery", () => {
  it("omits absent/empty params and encodes search", () => {
    expect(buildMonitoringQuery({})).toBe("");
    expect(buildMonitoringQuery({ search: "  " })).toBe("");
    expect(buildMonitoringQuery({ search: "qwenpaw w1" })).toBe("search=qwenpaw%20w1");
    expect(buildMonitoringQuery({ search: "a", page: 2, limit: 50 })).toBe("search=a&page=2&limit=50");
  });
});

describe("classifyDiagnosticsError", () => {
  it("maps status codes to kinds", () => {
    expect(classifyDiagnosticsError(new DiagnosticsApiError("x", 405))).toBe("unsupported");
    expect(classifyDiagnosticsError(new DiagnosticsApiError("x", 501, "no source"))).toBe("unsupported");
    expect(classifyDiagnosticsError(new DiagnosticsApiError("x", 404))).toBe("not_found");
    expect(classifyDiagnosticsError(new DiagnosticsApiError("x", 403))).toBe("forbidden");
    expect(classifyDiagnosticsError(new DiagnosticsApiError("x", 400))).toBe("bad_request");
    expect(classifyDiagnosticsError(new DiagnosticsApiError("x", 502))).toBe("other");
    expect(classifyDiagnosticsError(new Error("HTTP 405: method not allowed"))).toBe("unsupported");
    expect(classifyDiagnosticsError(new Error("boom"))).toBe("other");
  });
});
