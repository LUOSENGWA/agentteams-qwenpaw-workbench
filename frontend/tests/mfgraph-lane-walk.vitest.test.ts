// beta9.31 T7：MFGraph git 风格图 lane-walk 纯函数单测（vitest shim 通道）。
// 运行：cd frontend && node scripts/vitest-gate.mjs tests/mfgraph-lane-walk.vitest.test.ts
// 合成 fixture：3 workspace × 多事件、乱序插入（occurred_at 与插入顺序不一致），
// 验证行序 desc / lane 分配稳定 / 同 lane 线性边 / 8 色循环 / 快照与标题推导。
import { describe, expect, it } from "vitest";

import type { MfEvent } from "../src/api";
import {
  buildMfGitGraph,
  MF_LANE_COLORS,
  MF_UNKNOWN_WORKSPACE,
  sortMfEventsDesc,
} from "../src/lib/mfgraphLaneWalk.ts";

/** 显式构造 MfEvent（合成 fixture，形状对齐 api/domains/mfgraph.ts）。 */
function ev(
  eventId: string,
  kind: string,
  occurredAt: string,
  data: Record<string, unknown> = {},
  actorId = "@agent:hs",
): MfEvent {
  return {
    eventId,
    kind,
    projectId: "p1",
    occurredAt,
    actorType: "agent",
    actorId,
    createdAt: occurredAt,
    data,
  };
}

// 3 个 workspace、乱序插入（W2 最新事件最先插、W1 中间事件最后插）。
const fixture: MfEvent[] = [
  ev("e6", "commit_created", "2026-11-24T10:04:00Z", { workspace_id: "w2", snapshot_id: "s6", message: "w2 third" }),
  ev("e2", "commit_created", "2026-11-24T10:01:00Z", { workspace_id: "w1", snapshot_id: "s2", message: "w1 second" }),
  ev("e9", "branch_updated", "2026-11-24T10:06:00Z", { workspace_id: "w3", head_snapshot_id: "s9", ref_name: "main" }),
  ev("e1", "workspace_created", "2026-11-24T10:00:00Z", { workspace_id: "w1" }),
  ev("e5", "workspace_created", "2026-11-24T10:03:00Z", { workspace_id: "w2" }),
  ev("e4", "branch_created", "2026-11-24T10:02:30Z", { workspace_id: "w2", ref_name: "feature" }),
  ev("e8", "commit_created", "2026-11-24T10:05:30Z", { workspace_id: "w3", snapshot_id: "s8" }),
  ev("e7", "workspace_created", "2026-11-24T10:05:00Z", { workspace_id: "w3" }),
  ev("e3", "commit_created", "2026-11-24T10:02:00Z", { workspace_id: "w1", snapshot_id: "s3", message: "w1 third" }),
];

describe("MFGraph lane-walk（buildMfGitGraph）", () => {
  const layout = buildMfGitGraph(fixture);

  it("行序 = occurred_at desc（与插入顺序无关）", () => {
    const times = layout.rows.map((r) => r.event.occurredAt);
    const sorted = sortMfEventsDesc(fixture).map((e) => e.occurredAt);
    expect(times).toEqual(sorted);
    expect(layout.rows.map((r) => r.event.eventId)).toEqual([
      "e9", "e8", "e7", "e6", "e5", "e4", "e3", "e2", "e1",
    ]);
    expect(layout.rows.map((r) => r.row)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it("lane 分配 = workspace 首次出现顺序；同 workspace 恒同列，刷新稳定", () => {
    expect(layout.columns).toBe(3);
    expect(layout.workspaceOrder).toEqual(["w3", "w2", "w1"]);
    for (const r of layout.rows) {
      if (r.workspaceId === "w3") expect(r.column).toBe(0);
      if (r.workspaceId === "w2") expect(r.column).toBe(1);
      if (r.workspaceId === "w1") expect(r.column).toBe(2);
    }
    // 乱序再喂一次（输入顺序不同）→ 同一布局（lane 与行序稳定）。
    const shuffled = [...fixture].reverse();
    const again = buildMfGitGraph(shuffled);
    expect(again.rows.map((r) => r.event.eventId)).toEqual(layout.rows.map((r) => r.event.eventId));
    expect(again.rows.map((r) => r.column)).toEqual(layout.rows.map((r) => r.column));
  });

  it("边 = 同 lane 相邻行的线性时序（无跨 lane 汇合边）", () => {
    // 每 lane 事件数：w3=3, w2=3, w1=3 → 每 lane 2 条边，共 6 条。
    expect(layout.edges).toHaveLength(6);
    const lanes = new Map<number, number[]>();
    for (const r of layout.rows) {
      const rows = lanes.get(r.column) || [];
      rows.push(r.row);
      lanes.set(r.column, rows);
    }
    for (const [col, laneRows] of lanes) {
      // 每条 lane 的边 = 相邻行对（线性时序、无跳行/无跨 lane）。
      const laneEdges = layout.edges
        .filter((e) => e.column === col)
        .sort((a, b) => a.fromRow - b.fromRow);
      expect(laneEdges).toHaveLength(laneRows.length - 1);
      for (let i = 0; i < laneEdges.length; i++) {
        expect(laneEdges[i].fromRow).toBe(laneRows[i]);
        expect(laneEdges[i].toRow).toBe(laneRows[i + 1]);
        expect(layout.rows[laneEdges[i].fromRow].column).toBe(col);
        expect(layout.rows[laneEdges[i].toRow].column).toBe(col);
      }
    }
    expect(layout.edges.every((e) => e.fromRow < e.toRow)).toBe(true);
  });

  it("颜色 = lane 序 % 8（8 色循环）", () => {
    for (const r of layout.rows) {
      expect(r.color).toBe(r.column % MF_LANE_COLORS);
    }
    const many = Array.from({ length: 9 }, (_, i) =>
      ev("x" + i, "commit_created", "2026-11-24T10:0" + i + ":00Z", {
        workspace_id: "ws" + i,
        snapshot_id: "snap" + i,
      }),
    );
    const l9 = buildMfGitGraph(many);
    expect(l9.columns).toBe(9);
    expect(l9.rows[0].color).toBe(0);
    expect(l9.rows[8].color).toBe(0); // 第 9 条 lane 回到 0（8 色循环）
  });

  it("快照/ref/标题推导 + 无快照事件", () => {
    const byId = new Map(layout.rows.map((r) => [r.event.eventId, r]));
    expect(byId.get("e9")?.snapshotId).toBe("s9"); // branch_updated head_snapshot_id
    expect(byId.get("e9")?.refName).toBe("main");
    expect(byId.get("e6")?.snapshotId).toBe("s6"); // commit_created snapshot_id
    expect(byId.get("e6")?.subject).toBe("w2 third"); // data.message
    expect(byId.get("e8")?.subject).toBe("s8"); // message 缺 → snapshot_id
    expect(byId.get("e1")?.subject).toBe("e1"); // 全缺 → eventId
    expect(byId.get("e1")?.snapshotId).toBeUndefined();
  });

  it("同刻事件按 eventId 降序稳定；空输入 = 空布局", () => {
    const tie = [
      ev("b", "commit_created", "2026-11-24T10:00:00Z", { workspace_id: "w1" }),
      ev("a", "commit_created", "2026-11-24T10:00:00Z", { workspace_id: "w1" }),
    ];
    const l = buildMfGitGraph(tie);
    expect(l.rows.map((r) => r.event.eventId)).toEqual(["b", "a"]);
    const empty = buildMfGitGraph([]);
    expect(empty.rows).toEqual([]);
    expect(empty.edges).toEqual([]);
    expect(empty.columns).toBe(0);
    expect(empty.eventCount).toBe(0);
  });

  it("缺 workspace_id 的事件归入占位 lane（不丢事件、不一事件一 lane）", () => {
    const l = buildMfGitGraph([
      ev("u1", "branch_created", "2026-11-24T10:00:00Z", { ref_name: "main" }),
      ev("u2", "branch_updated", "2026-11-24T10:01:00Z", { head_snapshot_id: "s2" }),
      ev("e", "commit_created", "2026-11-24T10:02:00Z", { workspace_id: "w1", snapshot_id: "s3" }),
    ]);
    expect(l.columns).toBe(2);
    // desc 行序：e(10:02,w1) → u2(10:01,unknown) → u1(10:00,unknown)
    expect(l.workspaceOrder).toEqual(["w1", MF_UNKNOWN_WORKSPACE]);
    expect(l.rows.filter((r) => r.workspaceId === MF_UNKNOWN_WORKSPACE)).toHaveLength(2);
  });
});
