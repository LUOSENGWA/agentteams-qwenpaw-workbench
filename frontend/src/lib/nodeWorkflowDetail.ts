// Task artifact projection (pure; zero network):
//   · spec/result paths + deliverables from TaskDetail;
//   · entries with an mfgraph locator can jump to the Artifacts panel.
// The task inspection drawer reuses this; topology cards/details do not parse
// paths themselves.

import type { TaskDetail } from "../api";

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
