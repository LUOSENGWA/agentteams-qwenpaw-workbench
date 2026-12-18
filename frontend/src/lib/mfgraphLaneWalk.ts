// MFGraph 事件 → git 风格 lane 图布局（beta9.31 T7；纯函数可单测）。
//
// 算法出处 = GitHub iii-hq/workers "github/ui/src/page/graph-layout.ts"
// （Sourcetree/gitk 风格的经典 git-log lane walk：lanes[] 每个槽位一条活跃
// 分支线；每行取「等待该提交的最低 lane / 最低空槽」，父指针决定边）。
//
// 本数据面的适配（技术事实，非等价移植）：
// - MFGraph events 没有 parent 指针（d41 全项目 events 为空，形状无法实测）；
//   因此边语义 = lane 内线性时序：每个 workspace_id 恒占一条 lane，
//   行按 occurred_at desc 排，边 = 同 lane 相邻两行之间的竖直线段 ——
//   不画跨 lane 汇合边；待真实 commit_created.data 出现 parent 指针后
//   再升级为父边汇入（接口预留 edges 数组，不改行/lane 分配语义）。
// - lane = data.workspace_id（一个 workspace 一条分支线；缺失 workspace_id
//   的事件归入占位 lane "__unknown"）；8 色调色板循环。
// - 行序 = occurred_at desc（ISO 串直接比较；同刻按 eventId 降序稳定）。

import type { MfEvent } from "../api";

/** 8 色调色板（lane 颜色 = column % 8；与插件主题色系一致）。 */
export const MF_LANE_PALETTE = [
  "#1677ff",
  "#52c41a",
  "#fa8c16",
  "#722ed1",
  "#13c2c2",
  "#eb2f96",
  "#faad14",
  "#a0d911",
] as const;
export const MF_LANE_COLORS = MF_LANE_PALETTE.length;

/** 无 workspace_id 事件的占位 lane（诚实归组，不丢事件）。 */
export const MF_UNKNOWN_WORKSPACE = "__unknown";

export interface MfGraphRow {
  event: MfEvent;
  /** 0-based 行号（desc 序：0 = 最新）。 */
  row: number;
  /** lane 列号（= workspace 首次出现的顺序）。 */
  column: number;
  /** 颜色索引 = column % MF_LANE_COLORS。 */
  color: number;
  workspaceId: string;
  kind: string;
  /** 分支 ref 名（data.ref_name / refName / branch_name；无则 undefined）。 */
  refName?: string;
  /** 行点击详情用的快照 id（commit_created.snapshot_id 优先，
   * branch_updated.head_snapshot_id 退路；无则行不可出快照详情）。 */
  snapshotId?: string;
  /** 行标题（data.message/subject/title/ref_name/snapshot_id → eventId 兜底）。 */
  subject: string;
  actorId?: string;
  occurredAt: string;
}

export interface MfGraphEdge {
  /** 上端行号（desc 序，行号小 = 新）。 */
  fromRow: number;
  /** 下端行号。 */
  toRow: number;
  column: number;
  color: number;
}

export interface MfGraphLayout {
  rows: MfGraphRow[];
  edges: MfGraphEdge[];
  /** lane 总数（= workspace 数，含 __unknown）。 */
  columns: number;
  /** lane 序（首次出现顺序的 workspace id）。 */
  workspaceOrder: string[];
  eventCount: number;
}

function str(v: unknown): string {
  return typeof v === "string" ? v : typeof v === "number" ? String(v) : "";
}

/** occurred_at desc 稳定排序（同刻按 eventId 降序，防抖刷新行序不跳）。 */
export function sortMfEventsDesc(events: MfEvent[]): MfEvent[] {
  return [...events].sort((a, b) => {
    const byTime = str(b.occurredAt).localeCompare(str(a.occurredAt));
    return byTime !== 0 ? byTime : str(b.eventId).localeCompare(str(a.eventId));
  });
}

function workspaceOf(e: MfEvent): string {
  const d = e.data || {};
  return (
    str(d.workspace_id) ||
    str(d.workspaceId) ||
    str(d.workspace) ||
    MF_UNKNOWN_WORKSPACE
  );
}

function snapshotOf(e: MfEvent): string {
  const d = e.data || {};
  if (e.kind === "branch_updated") {
    const head = str(d.head_snapshot_id) || str(d.headSnapshotId);
    if (head) return head;
  }
  return (
    str(d.snapshot_id) ||
    str(d.snapshotId) ||
    str(d.head_snapshot_id) ||
    str(d.headSnapshotId)
  );
}

function refOf(e: MfEvent): string {
  const d = e.data || {};
  return str(d.ref_name) || str(d.refName) || str(d.branch_name);
}

function subjectOf(e: MfEvent): string {
  const d = e.data || {};
  return (
    str(d.message) ||
    str(d.subject) ||
    str(d.title) ||
    str(d.ref_name) ||
    str(d.refName) ||
    str(d.snapshot_id) ||
    str(d.snapshotId) ||
    str(e.eventId)
  );
}

/**
 * 构建 lane 图布局。输入可乱序（内部按 occurred_at desc 排序）；
 * lane 分配 = workspace 首次出现顺序（稳定：同一组 workspace 刷新后列序不变，
 * 新增 workspace 只会追加到末尾）。
 */
export function buildMfGitGraph(events: MfEvent[]): MfGraphLayout {
  const sorted = sortMfEventsDesc(events || []);
  const laneOwners: string[] = [];
  const rows: MfGraphRow[] = [];

  for (let i = 0; i < sorted.length; i++) {
    const e = sorted[i];
    const workspaceId = workspaceOf(e);
    // lane walk：已有同 workspace 的 lane 直接复用；否则取最低空槽/追加。
    let column = laneOwners.indexOf(workspaceId);
    if (column === -1) {
      // 占位 lane（__unknown）不与其他 workspace 混用：给独立空槽。
      column = laneOwners.length;
      laneOwners.push(workspaceId);
    }
    rows.push({
      event: e,
      row: i,
      column,
      color: column % MF_LANE_COLORS,
      workspaceId,
      kind: e.kind,
      ...(refOf(e) ? { refName: refOf(e) } : {}),
      ...(snapshotOf(e) ? { snapshotId: snapshotOf(e) } : {}),
      subject: subjectOf(e),
      ...(e.actorId ? { actorId: e.actorId } : {}),
      occurredAt: e.occurredAt,
    });
  }

  // 边 = lane 内相邻行的竖直线段（desc 序上一行 → 下一行同 lane）。
  const lastRowByLane = new Map<number, number>();
  const edges: MfGraphEdge[] = [];
  for (const r of rows) {
    const prev = lastRowByLane.get(r.column);
    if (prev !== undefined) {
      edges.push({
        fromRow: prev,
        toRow: r.row,
        column: r.column,
        color: r.color,
      });
    }
    lastRowByLane.set(r.column, r.row);
  }

  return {
    rows,
    edges,
    columns: laneOwners.length,
    workspaceOrder: laneOwners,
    eventCount: rows.length,
  };
}
