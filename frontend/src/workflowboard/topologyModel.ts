// 拓扑派生模型：三级图（项目总图 / 子项目图 / 项目群）的纯数据装配 + 分层布局。
// 输入 = 现有 API 形状（WorkflowEvent / TaskDetail / WorkflowNode），不新增端点；
// 真实 nodes/edges 存在时由调用方走 DagTopo，本模型只服务派生面。
import type { WorkflowEvent } from "../api/domains/workflow";

export type TopoLevel = "portfolio" | "project" | "group";
export type TopoNodeKind = "team" | "project" | "task" | "executor";

export type TopoStatusCounts = {
  running: number;
  blocked: number;
  done: number;
  planned: number;
  total: number;
};

export type TopoNode = {
  id: string;
  kind: TopoNodeKind;
  label: string;
  sub?: string;
  status: string;
  counts?: TopoStatusCounts;
  teamId?: string;
  projectId?: string;
  taskId?: string;
};

export type TopoEdge = {
  id: string;
  from: string;
  to: string;
  kind: "belongs" | "depends" | "executes";
};

export type TopoGraph = {
  level: TopoLevel;
  nodes: TopoNode[];
  edges: TopoEdge[];
};

/** 状态归类（与看板 9 态口径对齐；未知归 planned）。 */
export function classifyStatus(status?: string): keyof Omit<TopoStatusCounts, "total"> {
  const s = (status || "").toLowerCase();
  if (s.indexOf("block") >= 0 || s.indexOf("paused") >= 0 || s.indexOf("fail") >= 0 || s.indexOf("cancel") >= 0) return "blocked";
  if (s.indexOf("complet") >= 0 || s.indexOf("done") >= 0 || s.indexOf("merged") >= 0 || s.indexOf("success") >= 0) return "done";
  if (s.indexOf("run") >= 0 || s.indexOf("progress") >= 0 || s.indexOf("active") >= 0 || s.indexOf("execut") >= 0 || s.indexOf("assign") >= 0) return "running";
  return "planned";
}

function emptyCounts(): TopoStatusCounts {
  return { running: 0, blocked: 0, done: 0, planned: 0, total: 0 };
}

export function countsOfTasks(tasks: Array<{ status?: string }> | undefined): TopoStatusCounts {
  const c = emptyCounts();
  (tasks || []).forEach((tk) => {
    const k = classifyStatus(tk.status);
    c[k] += 1;
    c.total += 1;
  });
  return c;
}

function mergeCounts(into: TopoStatusCounts, add: TopoStatusCounts): void {
  into.running += add.running;
  into.blocked += add.blocked;
  into.done += add.done;
  into.planned += add.planned;
  into.total += add.total;
}

function teamLabel(teamId?: string): string {
  return teamId || "未分团队";
}

/** 项目总图：团队分组 + 项目节点（counts = 该项目任务状态计数）。 */
export function buildPortfolioGraph(events: WorkflowEvent[]): TopoGraph {
  const nodes: TopoNode[] = [];
  const edges: TopoEdge[] = [];
  const teams = new Map<string, TopoNode>();
  events.forEach((ev) => {
    const tid = ev.team_id || "";
    if (!teams.has(tid)) {
      const tn: TopoNode = {
        id: "team:" + tid,
        kind: "team",
        label: teamLabel(ev.team_id),
        status: "active",
        counts: emptyCounts(),
      };
      teams.set(tid, tn);
      nodes.push(tn);
    }
    const counts = countsOfTasks(ev.taskDetails);
    mergeCounts(teams.get(tid)!.counts!, counts);
    const pid = "project:" + ev.runId;
    nodes.push({
      id: pid,
      kind: "project",
      label: ev.title || ev.runId,
      sub: ev.room_name || ev.runId,
      status: ev.status,
      counts,
      teamId: ev.team_id,
      projectId: ev.runId,
    });
    edges.push({ id: tid + "->" + pid, from: "team:" + tid, to: pid, kind: "belongs" });
  });
  return { level: "portfolio", nodes, edges };
}

/** 项目群图：团队节点承载聚合计数，项目作为子节点。 */
export function buildGroupGraph(events: WorkflowEvent[]): TopoGraph {
  const g = buildPortfolioGraph(events);
  return { level: "group", nodes: g.nodes, edges: g.edges };
}

/** 子项目图：项目 → 任务（状态着色）→ 执行者；有 depends_on 时叠加依赖边。 */
export function buildProjectGraph(ev: WorkflowEvent): TopoGraph {
  const nodes: TopoNode[] = [];
  const edges: TopoEdge[] = [];
  const rootId = "project:" + ev.runId;
  nodes.push({
    id: rootId,
    kind: "project",
    label: ev.title || ev.runId,
    sub: ev.room_name || ev.runId,
    status: ev.status,
    counts: countsOfTasks(ev.taskDetails),
    teamId: ev.team_id,
    projectId: ev.runId,
  });
  const tasks = ev.taskDetails || [];
  const executors = new Map<string, TopoNode>();
  tasks.forEach((tk) => {
    const taskNodeId = "task:" + tk.task_id;
    nodes.push({
      id: taskNodeId,
      kind: "task",
      label: tk.title || tk.task_id,
      sub: tk.task_id,
      status: tk.status || "planned",
      taskId: tk.task_id,
      projectId: ev.runId,
    });
    edges.push({ id: rootId + "->" + taskNodeId, from: rootId, to: taskNodeId, kind: "belongs" });
    const who = tk.assigned_to || "";
    if (who) {
      const eid = "executor:" + who;
      if (!executors.has(who)) {
        const en: TopoNode = { id: eid, kind: "executor", label: who, status: "active", teamId: ev.team_id };
        executors.set(who, en);
        nodes.push(en);
      }
      edges.push({ id: taskNodeId + "->" + eid, from: taskNodeId, to: eid, kind: "executes" });
    }
  });
  (ev.nodes || []).forEach((n) => {
    const deps = Array.isArray((n as { depends_on?: unknown }).depends_on)
      ? ((n as { depends_on?: string[] }).depends_on || [])
      : [];
    const targetId = (n as { id?: string; task?: string }).id || (n as { task?: string }).task;
    if (!targetId) return;
    deps.forEach((dep) => {
      const fromId = "task:" + dep;
      const toId = "task:" + targetId;
      if (nodes.some((x) => x.id === fromId) && nodes.some((x) => x.id === toId)) {
        edges.push({ id: fromId + "=>" + toId, from: fromId, to: toId, kind: "depends" });
      }
    });
  });
  return { level: "project", nodes, edges };
}

export type LayoutMetrics = { nodeW: number; nodeH: number; gapX: number; gapY: number };
export type PositionedNode = TopoNode & { x: number; y: number; layer: number };
export type TopoLayout = { nodes: PositionedNode[]; edges: TopoEdge[]; width: number; height: number };

/** 分层布局：BFS 深度定层，层内按出现序均分；倒置树 = 根在顶部向下展开。 */
export function layoutGraph(graph: TopoGraph, m: LayoutMetrics): TopoLayout {
  const byId = new Map(graph.nodes.map((n) => [n.id, n]));
  const incoming = new Map<string, number>();
  graph.nodes.forEach((n) => incoming.set(n.id, 0));
  graph.edges.forEach((e) => { if (incoming.has(e.to)) incoming.set(e.to, (incoming.get(e.to) || 0) + 1); });
  const layer = new Map<string, number>();
  const roots = graph.nodes.filter((n) => (incoming.get(n.id) || 0) === 0).map((n) => n.id);
  const queue: Array<{ id: string; depth: number }> = roots.map((id) => ({ id, depth: 0 }));
  if (!queue.length && graph.nodes.length) queue.push({ id: graph.nodes[0].id, depth: 0 });
  while (queue.length) {
    const item = queue.shift()!;
    const prev = layer.get(item.id);
    if (prev !== undefined && prev <= item.depth) continue;
    layer.set(item.id, item.depth);
    graph.edges.filter((e) => e.from === item.id).forEach((e) => {
      if (byId.has(e.to)) queue.push({ id: e.to, depth: item.depth + 1 });
    });
  }
  const layers = new Map<number, TopoNode[]>();
  graph.nodes.forEach((n) => {
    const d = layer.get(n.id) ?? 0;
    if (!layers.has(d)) layers.set(d, []);
    layers.get(d)!.push(n);
  });
  const depths = [...layers.keys()].sort((a, b) => a - b);
  const widest = Math.max(1, ...depths.map((d) => (layers.get(d) || []).length));
  const width = widest * m.nodeW + (widest - 1) * m.gapX;
  const nodes: PositionedNode[] = [];
  depths.forEach((d, rowIdx) => {
    const row = layers.get(d) || [];
    const rowW = row.length * m.nodeW + (row.length - 1) * m.gapX;
    const startX = (width - rowW) / 2;
    row.forEach((n, i) => {
      nodes.push({
        ...n,
        layer: rowIdx,
        x: startX + i * (m.nodeW + m.gapX),
        y: rowIdx * (m.nodeH + m.gapY),
      });
    });
  });
  const height = depths.length * m.nodeH + Math.max(0, depths.length - 1) * m.gapY;
  return { nodes, edges: graph.edges, width, height };
}
