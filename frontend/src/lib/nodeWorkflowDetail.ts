// 节点详情数据面（纯函数，beta9.30 T3）——零回源、零轮询：
// 数据全部来自项目快照 WorkflowEvent：
//   · 节点→任务归属 = WorkflowNode.task / id / name ↔ taskDetails[].task_id/title
//     （F4 同款归属逻辑）；
//   · 事件流 = 归属任务的 TaskDetail.history（转换引擎写入的状态转换审计）；
//   · 依赖 = WorkflowNode.dependsOn（上游）+ 反向扫描得下游；
//   · 产物 = TaskDetail.spec_path / result_path / deliverables[]（条目若带
//     mfgraph locator → 可跳「产物」面板）。
// 纯函数便于单测；组件层只做渲染/i18n。

import type { TaskDetail, WorkflowNode } from "../api";

/** 节点 → 任务明细归属（先按 node.task 精确匹配 task_id/title，再按
 * node.id/node.name 兜底；找不到 = undefined，详情面板据此诚实降级）。 */
export function matchTaskForNode(
  node: WorkflowNode,
  tasks: TaskDetail[] | undefined,
): TaskDetail | undefined {
  const list = tasks ?? [];
  const task = typeof node.task === "string" ? node.task.trim() : "";
  const id = typeof node.id === "string" ? node.id.trim() : "";
  const name = typeof node.name === "string" ? node.name.trim() : "";
  const byKey = (key: string): TaskDetail | undefined =>
    key
      ? list.find(
          (td) =>
            td.task_id === key ||
            (typeof td.title === "string" && td.title === key),
        )
      : undefined;
  return byKey(task) ?? byKey(id) ?? (name ? list.find((td) => td.title === name) : undefined);
}

/** 节点依赖上游/下游（按 node id 关系；显示标签用节点短名，组件层映射）。 */
export interface NodeDependencies {
  upstream: string[];
  downstream: string[];
}

export function nodeDependencies(
  node: WorkflowNode,
  nodes: WorkflowNode[] | undefined,
): NodeDependencies {
  const id = typeof node.id === "string" ? node.id : "";
  const upstream = (node.dependsOn ?? []).filter(
    (d): d is string => typeof d === "string" && d.trim() !== "",
  );
  const downstream: string[] = [];
  if (id) {
    for (const n of nodes ?? []) {
      const nid = typeof n.id === "string" ? n.id : "";
      if (!nid || nid === id) continue;
      const deps = (n.dependsOn ?? []).filter(
        (d): d is string => typeof d === "string" && d.trim() !== "",
      );
      if (deps.indexOf(id) >= 0) downstream.push(nid);
    }
  }
  return { upstream, downstream };
}

/** 节点作用域状态转换审计（TaskDetail.history；序=写入端旧→新，展示由组件反转）。 */
export interface NodeHistoryRow {
  ts: string;
  from?: string;
  to: string;
  action: string;
  actor?: string;
  note?: string;
  seq?: number;
}

export function nodeHistory(task: TaskDetail | undefined): NodeHistoryRow[] {
  const hist = task?.history;
  if (!Array.isArray(hist)) return [];
  return hist.map((h) => ({
    ts: h.ts,
    ...(h.from ? { from: h.from } : {}),
    to: h.to,
    action: h.action,
    ...(h.actor ? { actor: h.actor } : {}),
    ...(h.note ? { note: h.note } : {}),
    ...(typeof h.seq === "number" ? { seq: h.seq } : {}),
  }));
}

/** MFGraph 定位（形状同 components/ArtifactsShared.tsx 的 FileEntry.mfgraph）。 */
export interface MfgraphLocator {
  wsId: string;
  projectId: string;
  snapshotId: string;
  path: string;
}

/** 节点产物条目（spec/结果产物/交付物；交付物条目支持字符串或带路径/
 * MFGraph 定位的对象——形状以运行期数据为准，非法条目跳过）。 */
export type NodeArtifactKind = "spec" | "result" | "deliverable";

export interface NodeArtifactEntry {
  kind: NodeArtifactKind;
  path: string;
  /** 交付物条目绑定 MFGraph 时可跳「产物」面板导航。 */
  mfgraph?: MfgraphLocator;
}

function parseMfgraph(v: unknown): MfgraphLocator | undefined {
  if (!v || typeof v !== "object") return undefined;
  const o = v as Record<string, unknown>;
  const str = (k: string): string => (typeof o[k] === "string" ? (o[k] as string) : "");
  const wsId = str("wsId") || str("ws_id") || str("workspaceId") || str("workspace_id");
  const projectId = str("projectId") || str("project_id");
  const snapshotId = str("snapshotId") || str("snapshot_id");
  const path = str("path");
  if (!snapshotId || !path) return undefined;
  return { wsId, projectId, snapshotId, path };
}

function parseDeliverable(v: unknown): { path: string; mfgraph?: MfgraphLocator } | undefined {
  if (typeof v === "string") return v.trim() ? { path: v.trim() } : undefined;
  if (!v || typeof v !== "object") return undefined;
  const o = v as Record<string, unknown>;
  const path =
    (typeof o.path === "string" && o.path) ||
    (typeof o.file_path === "string" && o.file_path) ||
    (typeof o.filePath === "string" && o.filePath) ||
    (typeof o.name === "string" && o.name) ||
    "";
  const trimmed = path.trim();
  if (!trimmed) return undefined;
  const mfgraph = parseMfgraph(o.mfgraph) ?? parseMfgraph(o) ?? parseMfgraph(o.locator);
  return { path: trimmed, ...(mfgraph ? { mfgraph } : {}) };
}

export function nodeArtifactEntries(
  task: TaskDetail | undefined,
): NodeArtifactEntry[] {
  if (!task) return [];
  const out: NodeArtifactEntry[] = [];
  if (typeof task.spec_path === "string" && task.spec_path.trim()) {
    out.push({ kind: "spec", path: task.spec_path.trim() });
  }
  if (typeof task.result_path === "string" && task.result_path.trim()) {
    out.push({ kind: "result", path: task.result_path.trim() });
  }
  for (const d of Array.isArray(task.deliverables) ? task.deliverables : []) {
    const parsed = parseDeliverable(d);
    if (!parsed) continue;
    out.push({
      kind: "deliverable",
      path: parsed.path,
      ...(parsed.mfgraph ? { mfgraph: parsed.mfgraph } : {}),
    });
  }
  return out;
}
