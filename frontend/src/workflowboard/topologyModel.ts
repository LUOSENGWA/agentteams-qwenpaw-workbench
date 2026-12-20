// 拓扑派生模型：三级图（项目总图 / 子项目图 / 项目群）的纯数据装配 + 分层布局。
// 输入 = 现有 API 形状（WorkflowEvent / TaskDetail / WorkflowNode），不新增端点；
// 真实 nodes/edges 存在时由调用方走 DagTopo，本模型只服务派生面。
import type { WorkflowEvent } from "../api/domains/workflow";
import { translate } from "../i18n";
import { tasksForEvent } from "../lib/workflowTasks.ts";

export type TopoLevel = "portfolio" | "project" | "group";
export type TopoNodeKind = "team" | "project" | "task" | "executor" | "room";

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
  /** beta9.48 T3（D2，LangGraph runtime-aware 最小对应）：执行中任务
   * （assigned/running/active/executing）= 激活态描边「执行当前在哪」。 */
  active?: boolean;
  /** beta9.48 T3（D2，dashboard 卡住节点原义）：blocked/failed 或
   * assigned + 租约已过期 = 红点徽标。 */
  stuck?: boolean;
  /** beta9.49（指令②房间归属上图面）：任务房 Matrix 房间 id（TaskDetail.room_id
   * 正源 = 权威 /rooms 端点绑定 > metadata_json 三源 fallback；无 = 不渲染）。 */
  roomId?: string;
  /** beta9.49：任务房显示名（权威端点 title；缺 = 用房间 id 本地部分）。 */
  roomTitle?: string;
  /** 执行者（task 节点；compact 模式不画 executor 节点时仍可查看）。 */
  assignedTo?: string;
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

/** beta9.48 T3：卡住判定 = blocked/failed 关键词，或 assigned/running
 * + 租约已过期。Go zero time（0001-01-01T00:00:00Z = lease_until 未设）
 * 按「无租约」处理——2000-01-01 之前的时间戳视为未设，防误判全栈过期。 */
const EPOCH_2000_MS = 946684800000;
export function isStuckTask(
  tk: { status?: string; lease_until?: string },
): boolean {
  const s = (tk.status || "").toLowerCase();
  if (s.indexOf("block") >= 0 || s.indexOf("fail") >= 0) return true;
  const lu = tk.lease_until || "";
  const ts = Date.parse(lu);
  if (
    Number.isFinite(ts) &&
    ts > EPOCH_2000_MS &&
    ts < Date.now() &&
    (s === "assigned" || s === "running" || s === "in_progress")
  )
    return true;
  return false;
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
  return teamId || translate("未分团队");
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
    const tasks = tasksForEvent(ev);
    const counts = countsOfTasks(tasks);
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

/** 项目房间图（Project room 聚合）：项目 → 房间（项目房/来源房/任务房）→ 任务。
 * 与项目总图（团队→项目）和子项目图（项目→任务→执行者）三种聚合互补：
 * 房间维度聚合任务房归属（TaskDetail.room_id/room_title），未绑定 = 未绑定房间。 */
export function buildGroupGraph(events: WorkflowEvent[]): TopoGraph {
  const nodes: TopoNode[] = [];
  const edges: TopoEdge[] = [];
  const seenRooms = new Set<string>();
  events.forEach((ev) => {
    const pid = "project:" + ev.runId;
    nodes.push({
      id: pid,
      kind: "project",
      label: ev.title || ev.runId,
      sub: ev.room_name || ev.runId,
      status: ev.status,
      counts: countsOfTasks(tasksForEvent(ev)),
      teamId: ev.team_id,
      projectId: ev.runId,
    });
    const addRoom = (rid: string, title?: string): string => {
      const key = ev.runId + "|" + rid;
      const nodeId = "room:" + key;
      if (!seenRooms.has(key)) {
        seenRooms.add(key);
        nodes.push({
          id: nodeId,
          kind: "room",
          label: title || rid,
          sub: rid,
          status: "active",
          counts: emptyCounts(),
          teamId: ev.team_id,
          projectId: ev.runId,
          roomId: rid === "unassigned" ? undefined : rid,
        });
        edges.push({ id: pid + "->" + nodeId, from: pid, to: nodeId, kind: "belongs" });
      }
      return nodeId;
    };
    if (ev.projectRoomId) addRoom(ev.projectRoomId, ev.title);
    else if (ev.room_id) addRoom(ev.room_id, ev.room_name || ev.title);
    tasksForEvent(ev).forEach((tk) => {
      const rid = tk.room_id || "unassigned";
      const roomNode = addRoom(rid, rid === "unassigned" ? undefined : tk.room_title);
      const taskNode = "task:" + tk.task_id;
      nodes.push({
        id: taskNode,
        kind: "task",
        label: tk.title || tk.task_id,
        sub: tk.task_id,
        status: tk.status || "planned",
        taskId: tk.task_id,
        projectId: ev.runId,
        active: classifyStatus(tk.status) === "running",
        stuck: isStuckTask(tk),
        roomId: tk.room_id || undefined,
        roomTitle: tk.room_title || undefined,
      });
      edges.push({ id: roomNode + "->" + taskNode, from: roomNode, to: taskNode, kind: "belongs" });
    });
  });
  return { level: "group", nodes, edges };
}

/** 子项目图：项目 → 任务（状态着色）→ 执行者；有 depends_on 时叠加依赖边。 */
export function buildProjectGraph(
  ev: WorkflowEvent,
  includeExecutors = true,
): TopoGraph {
  const nodes: TopoNode[] = [];
  const edges: TopoEdge[] = [];
  const rootId = "project:" + ev.runId;
  nodes.push({
    id: rootId,
    kind: "project",
    label: ev.title || ev.runId,
    sub: ev.room_name || ev.runId,
    status: ev.status,
    counts: countsOfTasks(tasksForEvent(ev)),
    teamId: ev.team_id,
    projectId: ev.runId,
  });
  const tasks = tasksForEvent(ev);
  const executors = new Map<string, TopoNode>();
  const taskNodeIds = new Set(tasks.map((tk) => "task:" + tk.task_id));
  const incomingTasks = new Set<string>();
  const depEdges: TopoEdge[] = [];
  const seenDepEdges = new Set<string>();
  const addDependency = (sourceTaskId: string, targetTaskId: string) => {
    if (
      !sourceTaskId ||
      !targetTaskId ||
      sourceTaskId === targetTaskId ||
      !taskNodeIds.has("task:" + sourceTaskId) ||
      !taskNodeIds.has("task:" + targetTaskId)
    ) {
      return;
    }
    const id = "task:" + sourceTaskId + "=>task:" + targetTaskId;
    if (seenDepEdges.has(id)) return;
    seenDepEdges.add(id);
    depEdges.push({
      id,
      from: "task:" + sourceTaskId,
      to: "task:" + targetTaskId,
      kind: "depends",
    });
    incomingTasks.add(targetTaskId);
  };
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
      assignedTo: tk.assigned_to || undefined,
      // beta9.48 T3：执行高亮 + 卡住标记（纯数据面；项目页现由 AggregateTopology 隐藏项目根渲染）。
      active: classifyStatus(tk.status) === "running",
      stuck: isStuckTask(tk),
      // beta9.49（指令②房间归属上图面）：任务房归属（mergeServiceTaskRows
      // 注入的 TaskDetail.room_id/room_title；无 = undefined = 渲染零变化）。
      roomId: tk.room_id || undefined,
      roomTitle: tk.room_title || undefined,
    });
    const who = tk.assigned_to || "";
    if (includeExecutors && who) {
      const eid = "executor:" + who;
      if (!executors.has(who)) {
        const en: TopoNode = { id: eid, kind: "executor", label: who, status: "active", teamId: ev.team_id };
        executors.set(who, en);
        nodes.push(en);
      }
      edges.push({ id: taskNodeId + "->" + eid, from: taskNodeId, to: eid, kind: "executes" });
    }
  });
  // beta9.48 T3：任务→任务依赖边 = execution→main 任务正源（服务域
  // main_task_id；exec 节点依赖 main 节点，方向与 DAG 语义一致）。孤儿边
  // 直接丢弃（与上方 depends_on 分支同一纪律：两端节点都在图内才留边）。
  tasks.forEach((tk) => {
    const parentId = typeof tk.main_task_id === "string" ? tk.main_task_id.trim() : "";
    addDependency(parentId, tk.task_id);
    const raw = tk as { depends_on?: unknown; dependsOn?: unknown };
    const deps = Array.isArray(raw.depends_on)
      ? raw.depends_on
      : Array.isArray(raw.dependsOn)
        ? raw.dependsOn
        : [];
    deps.forEach((dep) => {
      if (typeof dep === "string") addDependency(dep.trim(), tk.task_id);
    });
  });
  (ev.nodes || []).forEach((n) => {
    const raw = n as { depends_on?: unknown; dependsOn?: unknown };
    const deps = Array.isArray(raw.depends_on)
      ? raw.depends_on
      : Array.isArray(raw.dependsOn)
        ? raw.dependsOn
        : [];
    const targetId = (n as { id?: string; task?: string }).id || (n as { task?: string }).task;
    if (!targetId) return;
    deps.forEach((dep) => {
      if (typeof dep === "string") addDependency(dep.trim(), targetId);
    });
  });
  // Project is the DAG entry, not a star hub: connect only dependency roots.
  // Tasks with main_task_id/depends_on are reached through their dependency
  // edges, so layer depth reflects execution order.
  tasks.forEach((tk) => {
    if (!incomingTasks.has(tk.task_id)) {
      edges.push({
        id: rootId + "->task:" + tk.task_id,
        from: rootId,
        to: "task:" + tk.task_id,
        kind: "belongs",
      });
    }
  });
  edges.push(...depEdges);
  return { level: "project", nodes, edges };
}

export type LayoutMetrics = { nodeW: number; nodeH: number; gapX: number; gapY: number };

/** P3（TOPO-Q5 用户确认）：布局朝向，以用户语义命名，避开 workflowDagLayout 的命名陷阱
 *（该函数的 "horizontal" = 层→y = 视觉自上而下，与直觉相反）：
 * "vertical-flow" = 层→y、自上而下（窄屏语义；缺省 = 现状行为，零影响既有调用方）；
 * "horizontal-flow" = 层→x、自左而右（宽屏语义）。 */
export type TopoOrientation = "vertical-flow" | "horizontal-flow";
export type PositionedNode = TopoNode & { x: number; y: number; layer: number };
export type TopoLayout = { nodes: PositionedNode[]; edges: TopoEdge[]; width: number; height: number };

/** 分层布局：BFS 深度定层，层内按出现序均分。vertical-flow = 根在顶部向下
 * 展开（现状）；horizontal-flow = 层自左而右流动（P3 宽屏语义）。 */
export function layoutGraph(
  graph: TopoGraph,
  m: LayoutMetrics,
  orientation: TopoOrientation = "vertical-flow",
  maxCross?: number,
): TopoLayout {
  const byId = new Map(graph.nodes.map((n) => [n.id, n]));
  // Longest-path layering: a node's layer is one more than its deepest
  // dependency. BFS shortest-depth would flatten a task with both a direct
  // project edge and a deep dependency edge; project edges now only target
  // dependency roots, so this also gives the project DAG meaningful layers.
  const layer = new Map<string, number>();
  graph.nodes.forEach((n) => layer.set(n.id, 0));
  const maxPasses = graph.nodes.length + 1;
  for (let pass = 0; pass < maxPasses; pass++) {
    let changed = false;
    for (const e of graph.edges) {
      if (!byId.has(e.from) || !byId.has(e.to)) continue;
      const next = Math.min(maxPasses, (layer.get(e.from) || 0) + 1);
      if (next > (layer.get(e.to) || 0)) {
        layer.set(e.to, next);
        changed = true;
      }
    }
    if (!changed) break;
  }
  const layers = new Map<number, TopoNode[]>();
  graph.nodes.forEach((n) => {
    const d = layer.get(n.id) ?? 0;
    if (!layers.has(d)) layers.set(d, []);
    layers.get(d)!.push(n);
  });
  const depths = [...layers.keys()].sort((a, b) => a - b);

  // Sugiyama-style crossing reduction: alternate barycenter sweeps over the
  // layered DAG. The input order comes from the API and often interleaves
  // independent subtrees; without this, a 2-column narrow layout produces a
  // visible web of crossing dependency edges. Node positions within a layer
  // are all that change, so existing layer assignment/focus semantics hold.
  const incoming = new Map<string, string[]>();
  const outgoing = new Map<string, string[]>();
  graph.edges.forEach((e) => {
    if (!byId.has(e.from) || !byId.has(e.to)) return;
    if (!outgoing.has(e.from)) outgoing.set(e.from, []);
    if (!incoming.has(e.to)) incoming.set(e.to, []);
    outgoing.get(e.from)!.push(e.to);
    incoming.get(e.to)!.push(e.from);
  });
  const originalIndex = new Map(graph.nodes.map((n, i) => [n.id, i]));
  const orderInLayer = new Map<string, number>();
  const refreshOrder = () => {
    for (const d of depths) {
      (layers.get(d) || []).forEach((n, i) => orderInLayer.set(n.id, i));
    }
  };
  const normalizedOrder = (id: string, rowLength: number) => {
    const oi = orderInLayer.get(id) ?? 0;
    return rowLength <= 1 ? 0 : oi / (rowLength - 1);
  };
  const neighborBarycenter = (
    node: TopoNode,
    neighbors: Map<string, string[]>,
  ): number | null => {
    const ids = neighbors.get(node.id) || [];
    if (!ids.length) return null;
    let total = 0;
    for (const id of ids) {
      const target = byId.get(id);
      if (!target) continue;
      const ld = layer.get(id) ?? 0;
      total += normalizedOrder(id, (layers.get(ld) || []).length);
    }
    return total / ids.length;
  };
  refreshOrder();
  for (let pass = 0; pass < 4; pass += 1) {
    const down = pass % 2 === 0;
    const order = down ? depths.slice(1) : depths.slice(0, -1).reverse();
    for (const d of order) {
      const row = layers.get(d) || [];
      if (row.length < 2) continue;
      const sorted = [...row].sort((a, b) => {
        const ba = neighborBarycenter(a, down ? incoming : outgoing);
        const bb = neighborBarycenter(b, down ? incoming : outgoing);
        // Nodes without neighbours keep their relative order by falling back
        // to their current layer index.
        const va = ba ?? normalizedOrder(a.id, row.length);
        const vb = bb ?? normalizedOrder(b.id, row.length);
        if (va !== vb) return va - vb;
        return (originalIndex.get(a.id) ?? 0) - (originalIndex.get(b.id) ?? 0);
      });
      layers.set(d, sorted);
      refreshOrder();
    }
  }
  // 主轴 = 层轴（horizontal-flow → x / vertical-flow → y）；副轴 = 层内轴
  // （horizontal-flow → y / vertical-flow → x）。未指定 maxCross 时保留
  // 旧的单行/单列层布局；指定后同层节点按副轴可用尺寸换行（vertical-flow
  // 换行成多行、horizontal-flow 换行成多列），避免窄容器里长距离横拖。
  const horizontal = orientation === "horizontal-flow";
  const crossNode = horizontal ? m.nodeH : m.nodeW;
  const crossGap = horizontal ? m.gapY : m.gapX;
  const mainNode = horizontal ? m.nodeW : m.nodeH;
  const mainGap = horizontal ? m.gapX : m.gapY;
  const crossStep = crossNode + crossGap;
  const mainStep = mainNode + mainGap;
  const perChunk =
    maxCross && maxCross > 0 && Number.isFinite(maxCross)
      ? Math.max(1, Math.floor((maxCross + crossGap) / crossStep))
      : Number.POSITIVE_INFINITY;
  const chunksByDepth = depths.map((d) => {
    const row = layers.get(d) || [];
    const chunks: TopoNode[][] = [];
    for (let i = 0; i < row.length; i += perChunk) chunks.push(row.slice(i, i + perChunk));
    return chunks.length ? chunks : [[]];
  });
  let crossExtent = crossNode;
  chunksByDepth.forEach((chunks) => {
    chunks.forEach((chunk) => {
      const extent =
        chunk.length * crossNode +
        Math.max(0, chunk.length - 1) * crossGap;
      crossExtent = Math.max(crossExtent, extent);
    });
  });
  const nodes: PositionedNode[] = [];
  let mainCursor = 0;
  depths.forEach((_, layerIdx) => {
    const chunks = chunksByDepth[layerIdx];
    const blockMain =
      chunks.length * mainNode + Math.max(0, chunks.length - 1) * mainGap;
    chunks.forEach((chunk, chunkIdx) => {
      const chunkCross =
        chunk.length * crossNode + Math.max(0, chunk.length - 1) * crossGap;
      const startCross = (crossExtent - chunkCross) / 2;
      const mainBase = mainCursor + chunkIdx * mainStep;
      chunk.forEach((n, i) => {
        const crossPos = startCross + i * crossStep;
        nodes.push(
          horizontal
            ? { ...n, layer: layerIdx, x: mainBase, y: crossPos }
            : { ...n, layer: layerIdx, x: crossPos, y: mainBase },
        );
      });
    });
    mainCursor += blockMain + (layerIdx < depths.length - 1 ? mainGap : 0);
  });
  return {
    nodes,
    edges: graph.edges,
    width: horizontal ? mainCursor : crossExtent,
    height: horizontal ? crossExtent : mainCursor,
  };
}
