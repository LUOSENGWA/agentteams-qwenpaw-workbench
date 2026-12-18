// 聚合拓扑（beta9.128：首页工作流页与项目页工作流共用同一实现，替换
// HomeTopology + TopologyView 两套独立代码）：单一层级 = 项目 → 子项目/任务组
// → 群（房间）→ 工作流（任务）。默认展示 3 层；单击节点=选中+展开后续拓扑+
// 下方详情，再点取消；项目按 projectOrg 分组同步；连线=正交圆角+状态色+流光。
import type * as ReactNS from "react";
import { fetchProjectSignalEvents, fetchProjectTransitionEvents, fetchTaskTimeline, getCachedRooms, type ProjectSignalEvent, type ProjectTransitionEvent, type TaskTimelineEvent, type WorkflowEvent } from "../api";
import type { ThemeColors } from "../theme";
import { statusMeta } from "./helpers";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;
const antd = host.antd;

export type AggKind = "project" | "subproject" | "room" | "workflow";

export type AggNode = {
  id: string;
  kind: AggKind;
  label: string;
  sub?: string;
  status: string;
  parent?: string;
  children: string[];
  projectId: string;
  teamId?: string;
  taskId?: string;
  roomId?: string;
  assignedTo?: string;
  summary?: string;
  taskKind?: string;
};

export type AggregateTopologyProps = {
  events: WorkflowEvent[];
  orgGroups?: { id: string; name: string }[];
  projectGroupOf?: (pid: string) => string;
  t: ThemeColors;
  tr: (k: string) => string;
  onOpenProject?: (runId: string) => void;
  onOpenRoom?: (roomId: string) => void;
  onSelectTask?: (taskId: string) => void;
  /** 项目页作用域：不需要「群」层，任务组下直接挂工作流（隐藏房间节点）。 */
  hideRooms?: boolean;
  /** Project page / home share one persisted order; ids rank the project rows. */
  projectOrder?: string[];
};

const COL_W = 224;
const ROW_H = 54;
const PAD = 20;
const CARD_H = 40;
const CARD_W: Record<AggKind, number> = {
  project: 178,
  subproject: 170,
  room: 160,
  workflow: 156,
};

const EDGE_COLOR: Record<string, string> = {
  running: "#FF7F16",
  assigned: "#FF7F16",
  active: "#1668dc",
  executing: "#FF7F16",
  planned: "#8c8c8c",
  done: "#52c41a",
  completed: "#52c41a",
  blocked: "#ff4d4f",
  failed: "#ff4d4f",
  unknown: "#8c8c8c",
};

function edgeColor(status: string): string {
  return EDGE_COLOR[status] || "#8c8c8c";
}

// 卡片左侧状态条：与连线同一套状态色分类（进行中/已指派/计划/完成/异常）。
const BAR_COLOR: Record<string, string> = {
  running: "#FF7F16",
  active: "#1668dc",
  executing: "#FF7F16",
  in_progress: "#FF7F16",
  assigned: "#fa8c16",
  planned: "#8c8c8c",
  unknown: "#8c8c8c",
  done: "#52c41a",
  completed: "#52c41a",
  blocked: "#ff4d4f",
  failed: "#cf1322",
  cancelled: "#8c8c8c",
};
function barColor(status: string): string {
  return BAR_COLOR[status] || "#8c8c8c";
}

function isRunning(status: string): boolean {
  // 流光/呼吸只跟随「任务正在进行」；assigned(已指派未执行) 不流动不呼吸。
  return status === "running" || status === "active" || status === "executing" || status === "in_progress";
}

function kindLabel(kind: AggKind, tr: (k: string) => string): string {
  if (kind === "project") return tr("项目");
  if (kind === "subproject") return tr("任务组");
  if (kind === "room") return tr("群");
  return tr("工作流");
}

export function buildAggTree(
  events: WorkflowEvent[],
  orgGroups: { id: string; name: string }[] = [],
  projectGroupOf?: (pid: string) => string,
  hideRooms = false,
  projectOrder: string[] = [],
): Map<string, AggNode> {
  const nodes = new Map<string, AggNode>();
  const groupRank = new Map<string, number>();
  orgGroups.forEach((g, i) => groupRank.set(g.id, i));
  const projectRank = new Map<string, number>();
  projectOrder.forEach((id, i) => projectRank.set(id, i));
  // Room labels come from the synced room cache when the workflow event itself
  // carries no room name (authoritative name over the task-group fallback).
  const roomNameById = new Map<string, string>();
  const cachedRooms = getCachedRooms();
  if (cachedRooms?.rooms?.length) {
    for (const room of cachedRooms.rooms) {
      if (room.room_id && room.name) roomNameById.set(room.room_id, room.name);
    }
  }
  const ordered = [...(events || [])].sort((a, b) => {
    const pa = projectRank.get(a.runId);
    const pb = projectRank.get(b.runId);
    if (pa !== undefined && pb !== undefined && pa !== pb) return pa - pb;
    if ((pa !== undefined) !== (pb !== undefined)) return pa !== undefined ? -1 : 1;
    const ga = projectGroupOf ? (groupRank.get(projectGroupOf(a.runId)) ?? 999) : 0;
    const gb = projectGroupOf ? (groupRank.get(projectGroupOf(b.runId)) ?? 999) : 0;
    if (ga !== gb) return ga - gb;
    return String(a.title || a.runId).localeCompare(String(b.title || b.runId), "zh");
  });
  ordered.forEach((ev) => {
    const projId = "p:" + ev.runId;
    nodes.set(projId, {
      id: projId,
      kind: "project",
      label: ev.title || ev.runId,
      sub: ev.runId,
      status: ev.status || "active",
      children: [],
      projectId: ev.runId,
      teamId: ev.team_id,
    });
    const tasks = ev.taskDetails || [];
    const mains = tasks.filter((tk) => {
      const mid = (tk as { main_task_id?: string }).main_task_id || "";
      return !mid || mid === tk.task_id;
    });
    const groups: { key: string; title: string; list: typeof tasks }[] = [];
    if (mains.length === 0) {
      groups.push({ key: "__all__", title: ev.title || ev.runId, list: tasks });
    } else {
      mains.forEach((m) => {
        const kids = tasks.filter(
          (tk) => (tk as { main_task_id?: string }).main_task_id === m.task_id && tk.task_id !== m.task_id,
        );
        groups.push({ key: m.task_id, title: m.title || m.task_id, list: [m, ...kids] });
      });
      const orphan = tasks.filter((tk) => {
        const mid = (tk as { main_task_id?: string }).main_task_id || "";
        return mid && mid !== tk.task_id && !mains.some((m) => m.task_id === mid);
      });
      if (orphan.length) groups.push({ key: "__orphan__", title: "未归属主任务", list: orphan });
    }
    groups.forEach((g) => {
      const subId = "s:" + ev.runId + ":" + g.key;
      nodes.set(subId, {
        id: subId,
        kind: "subproject",
        label: g.title,
        sub: g.key,
        status: g.list[0]?.status || "planned",
        parent: projId,
        children: [],
        projectId: ev.runId,
      });
      nodes.get(projId)!.children.push(subId);
      const addWorkflow = (parentId: string, tk: (typeof tasks)[number]) => {
        const wfId = "w:" + ev.runId + ":" + tk.task_id;
        nodes.set(wfId, {
          id: wfId,
          kind: "workflow",
          label: tk.title || tk.task_id,
          sub: tk.task_id,
          status: tk.status || "planned",
          parent: parentId,
          children: [],
          projectId: ev.runId,
          taskId: tk.task_id,
          assignedTo: (tk as { assigned_to?: string }).assigned_to,
          summary: (tk as { summary?: string }).summary,
          taskKind: (tk as { task_kind?: string }).task_kind,
        });
        nodes.get(parentId)!.children.push(wfId);
      };
      // 任务组自己的「项目群」：一个群节点承载本组全部任务（主任务+执行任务），
      // 不再按任务房拆成多个节点、不再出现「未绑定」标签；项目页 hideRooms 时
      // 任务直接挂任务组（相邻列，短连线）。
      const groupRoomId =
        ev.projectRoomId ||
        ev.room_id ||
        g.list.find((tk) => (tk as { room_id?: string }).room_id)?.room_id ||
        "";
      const groupRoomName = ev.room_name || (groupRoomId ? roomNameById.get(groupRoomId) : "") || g.title || "项目群";
      if (hideRooms) {
        g.list.forEach((tk) => addWorkflow(subId, tk));
      } else {
        const roomNodeId = "r:" + ev.runId + ":" + g.key + ":__group__";
        nodes.set(roomNodeId, {
          id: roomNodeId,
          kind: "room",
          label: groupRoomName,
          sub: groupRoomId ? String(groupRoomId).slice(0, 18) : undefined,
          status: "active",
          parent: subId,
          children: [],
          projectId: ev.runId,
          roomId: groupRoomId || undefined,
        });
        nodes.get(subId)!.children.push(roomNodeId);
        g.list.forEach((tk) => addWorkflow(roomNodeId, tk));
      }
    });
  });
  return nodes;
}

type Pos = { x: number; y: number };

/** 分层树布局：横向 = 层级从左到右、叶子按 y 顺序排；纵向 = 层级从上到下、
 * 叶子按 x 顺序排。屏幕比例由调用方决定方向，边只在层间空隙走线。 */
export function layoutAggTree(
  nodes: Map<string, AggNode>,
  visible: Set<string>,
  orientation: "horizontal" | "vertical" = "horizontal",
): { pos: Map<string, Pos>; edges: { from: string; to: string }[]; width: number; height: number } {
  const pos = new Map<string, Pos>();
  const edges: { from: string; to: string }[] = [];
  const roots: string[] = [];
  nodes.forEach((n) => {
    if (!n.parent && visible.has(n.id)) roots.push(n.id);
  });
  const vertical = orientation === "vertical";
  const rowStep = vertical ? CARD_H + 36 : ROW_H;
  const colStep = vertical ? CARD_W.workflow + 24 : COL_W;
  let cursor = 0;
  const place = (id: string, depth: number): number => {
    const n = nodes.get(id)!;
    const kids = n.children.filter((c) => visible.has(c));
    let lane: number;
    if (kids.length === 0) {
      lane = PAD + cursor * (vertical ? colStep : ROW_H);
      cursor += 1;
      pos.set(id, vertical ? { x: lane, y: PAD + depth * rowStep } : { x: PAD + depth * COL_W, y: lane });
      return lane;
    }
    const lanes: number[] = [];
    kids.forEach((c) => {
      edges.push({ from: id, to: c });
      lanes.push(place(c, depth + 1));
    });
    lane = (lanes[0] + lanes[lanes.length - 1]) / 2;
    pos.set(id, vertical ? { x: lane, y: PAD + depth * rowStep } : { x: PAD + depth * COL_W, y: lane });
    return lane;
  };
  if (vertical) {
    let nextRootY = PAD;
    let maxX = PAD;
    roots.forEach((root) => {
      let laneCursor = 0;
      let blockBottom = nextRootY + CARD_H;
      const placeRoot = (id: string, depth: number): number => {
        const n = nodes.get(id)!;
        const kids = n.children.filter((c) => visible.has(c));
        let lane: number;
        if (kids.length === 0) {
          lane = PAD + laneCursor * colStep;
          laneCursor += 1;
          maxX = Math.max(maxX, lane + CARD_W.workflow);
          pos.set(id, { x: lane, y: nextRootY + depth * rowStep });
          blockBottom = Math.max(blockBottom, nextRootY + depth * rowStep + CARD_H);
          return lane;
        }
        const lanes: number[] = [];
        kids.forEach((c) => {
          edges.push({ from: id, to: c });
          lanes.push(placeRoot(c, depth + 1));
        });
        lane = (lanes[0] + lanes[lanes.length - 1]) / 2;
        pos.set(id, { x: lane, y: nextRootY + depth * rowStep });
        blockBottom = Math.max(blockBottom, nextRootY + depth * rowStep + CARD_H);
        return lane;
      };
      placeRoot(root, 0);
      nextRootY = blockBottom + 28;
    });
    return { pos, edges, width: Math.max(PAD * 2, maxX + PAD), height: nextRootY };
  }
  // Horizontal layout only: the vertical branch above owns its own edge pass.
  roots.forEach((r) => {
    cursor += 0.35;
    place(r, 0);
  });
  const maxDepth = 3;
  const height = PAD * 2 + Math.max(1, cursor) * ROW_H;
  const width = PAD * 2 + maxDepth * COL_W + CARD_W.workflow;
  return { pos, edges, width, height };
}

function verticalPath(x1: number, y1: number, x2: number, y2: number): string {
  // Keep the horizontal branch close to the parent. With compact row heights the
  // midpoint leaves only ~4px before the child, which is shorter than the arrow
  // marker; the marker then straddles the branch line and reads as a funnel.
  const midY = y1 + Math.min(8, Math.max(2, (y2 - y1) / 3));
  return "M " + x1 + " " + y1 + " L " + x1 + " " + midY + " L " + x2 + " " + midY + " L " + x2 + " " + (y2 - 7);
}

function orthPath(x1: number, y1: number, x2: number, y2: number, r = 12, off = 7): string {
  // 竖直段落在两列之间的空隙（子列左侧 26px），不会穿过同列其它节点。
  const xm = x2 - 26;
  const sx = x2 >= x1 ? 1 : -1;
  const sy = y2 >= y1 ? 1 : -1;
  if (Math.abs(y2 - y1) < 1) {
    return "M " + x1 + " " + y1 + " L " + (x2 - off) + " " + y2;
  }
  const rr = Math.min(r, Math.abs(x2 - x1) / 2, Math.abs(y2 - y1) / 2);
  return [
    "M " + x1 + " " + y1,
    "L " + (xm - rr) + " " + y1,
    "Q " + xm + " " + y1 + ", " + xm + " " + (y1 + sy * rr),
    "L " + xm + " " + (y2 - sy * rr),
    "Q " + xm + " " + y2 + ", " + (xm + sx * rr) + " " + y2,
    "L " + (x2 - off) + " " + y2,
  ].join(" ");
}

export function AggregateTopology(props: AggregateTopologyProps) {
  const {
    events,
    orgGroups = [],
    projectGroupOf,
    t,
    tr,
    onOpenProject,
    onOpenRoom,
    onSelectTask,
  } = props;
  const { hideRooms, projectOrder } = props;
  const nodes = React.useMemo(
    () => buildAggTree(events, orgGroups, projectGroupOf, hideRooms, projectOrder),
    [events, orgGroups, projectGroupOf, hideRooms, projectOrder],
  );
  const [expanded, setExpanded] = React.useState<Set<string>>(() => new Set());
  const [selected, setSelected] = React.useState<string | null>(null);
  const [hoverId, setHoverId] = React.useState<string | null>(null);
  const [infoId, setInfoId] = React.useState<string | null>(null);
  // 详情抽屉的「事件流」：双击项目节点时拉取 controller 项目转换事件
  // （GET /api/v1/projects/{id}/events，service-first，来自 work.task_events）。
  const [projEvents, setProjEvents] = React.useState<ProjectTransitionEvent[] | null>(null);
  const [signalEvents, setSignalEvents] = React.useState<ProjectSignalEvent[] | null>(null);
  const [signalLoading, setSignalLoading] = React.useState(false);
  const [signalErr, setSignalErr] = React.useState("");
  const [projEvLoading, setProjEvLoading] = React.useState(false);
  const [projEvErr, setProjEvErr] = React.useState("");
  const [taskEvents, setTaskEvents] = React.useState<TaskTimelineEvent[] | null>(null);
  const [taskEvLoading, setTaskEvLoading] = React.useState(false);
  const [taskEvErr, setTaskEvErr] = React.useState("");
  React.useEffect(() => {
    const n = infoId ? nodes.get(infoId) : undefined;
    if (!n) {
      setProjEvents(null);
      setProjEvErr("");
      setTaskEvents(null);
      setTaskEvErr("");
      return;
    }
    let dead = false;
    if (n.kind === "workflow" && n.taskId) {
      setSignalEvents(null);
      setSignalErr("");
      setTaskEvLoading(true);
      fetchTaskTimeline(n.taskId, { limit: 20 })
        .then((res) => {
          if (dead) return;
          setTaskEvents(res?.events || []);
          setTaskEvErr("");
        })
        .catch((e: unknown) => {
          if (dead) return;
          setTaskEvErr(String(e).slice(0, 120));
        })
        .finally(() => {
          if (!dead) setTaskEvLoading(false);
        });
      return () => {
        dead = true;
      };
    }
    setTaskEvents(null);
    setTaskEvErr("");
    if (n.kind !== "project") {
      setSignalEvents(null);
      setSignalErr("");

      setProjEvents(null);
      setProjEvErr("");
      return;
    }
    setProjEvLoading(true);
    setSignalLoading(true);
    fetchProjectSignalEvents(n.projectId, n.teamId, { limit: 10 })
      .then((res) => {
        if (dead) return;
        setSignalEvents(res?.events || []);
        setSignalErr("");
      })
      .catch((e: unknown) => {
        if (dead) return;
        setSignalErr(String(e).slice(0, 120));
      })
      .finally(() => {
        if (!dead) setSignalLoading(false);
      });
    fetchProjectTransitionEvents(n.projectId, n.teamId, { limit: 20 })
      .then((res) => {
        if (dead) return;
        setProjEvents(res?.events || []);
        setProjEvErr("");
      })
      .catch((e: unknown) => {
        if (dead) return;
        setProjEvErr(String(e).slice(0, 120));
      })
      .finally(() => {
        if (!dead) setProjEvLoading(false);
      });
    return () => {
      dead = true;
    };
  }, [infoId, nodes]);
  const [zoom, setZoom] = React.useState(1);
  const [pan, setPan] = React.useState({ x: 0, y: 0 });
  const [canvasH, setCanvasH] = React.useState<number>(() => {
    try {
      const saved = Number(window.localStorage.getItem("wb.homeTopoH") || "");
      if (Number.isFinite(saved) && saved >= 240) return saved;
    } catch {
      /* localStorage 不可用：用默认高度 */
    }
    return 560;
  });
  const zoomRef = React.useRef(1);
  zoomRef.current = zoom;
  const panRef = React.useRef(pan);
  panRef.current = pan;
  const canvasHRef = React.useRef(canvasH);
  canvasHRef.current = canvasH;
  const dragRef = React.useRef<{ x: number; y: number } | null>(null);
  const contentRef = React.useRef<HTMLDivElement | null>(null);

  // 可见集：默认前 3 层；更深层 = 有任意祖先展开。
  const visible = React.useMemo(() => {
    const set = new Set<string>();
    const parentOf = new Map<string, string | undefined>();
    nodes.forEach((n) => parentOf.set(n.id, n.parent));
    const depthOf = (id: string): number => {
      let d = 0;
      let p = parentOf.get(id);
      while (p) {
        d += 1;
        p = parentOf.get(p);
      }
      return d;
    };
    const ancestorExpanded = (id: string): boolean => {
      let p = parentOf.get(id);
      while (p) {
        if (expanded.has(p)) return true;
        p = parentOf.get(p);
      }
      return false;
    };
    // Large portfolios default to a collapsed overview (project roots only):
    // expanding a root reveals its subtree through the existing expanded set.
    let rootCount = 0;
    nodes.forEach((n) => {
      if (!n.parent) rootCount += 1;
    });
    const maxDefaultDepth = rootCount > 12 ? 0 : 2;
    nodes.forEach((n) => {
      if (depthOf(n.id) <= maxDefaultDepth || ancestorExpanded(n.id)) set.add(n.id);
    });
    return set;
  }, [nodes, expanded]);

  // Orientation follows the actual canvas viewport (not the window), so a
  // resized/dragged canvas flips as soon as its own aspect ratio does.
  const [canvasBox, setCanvasBox] = React.useState<{ w: number; h: number } | null>(null);
  React.useEffect(() => {
    const el = contentRef.current;
    if (!el) return;
    const update = () => setCanvasBox({ w: el.clientWidth, h: el.clientHeight });
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const vertical = canvasBox
    ? canvasBox.w < 720 || canvasBox.w / Math.max(1, canvasBox.h) < 1.1
    : window.innerWidth < 900 || window.innerHeight > window.innerWidth * 1.05;
  const layout = React.useMemo(
    () => layoutAggTree(nodes, visible, vertical ? "vertical" : "horizontal"),
    [nodes, visible, vertical],
  );

  React.useEffect(() => {
    const el = contentRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const prev = zoomRef.current;
      const next = Math.min(2.4, Math.max(0.35, prev * Math.exp(-e.deltaY * 0.0015)));
      const p = panRef.current;
      const ratio = next / prev;
      // Keep the content point under the pointer fixed in the canvas viewport;
      // this stays correct after the canvas is resized or scrolled.
      setPan({ x: mx - (mx - p.x) * ratio, y: my - (my - p.y) * ratio });
      setZoom(next);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  // 单击 = 选择（信息显示在画布下方），再点取消；双击 = 打开信息抽屉。
  // 单击 = 选中 + 展开子拓扑；再点同一节点 = 取消选中并收起。
  const clickNode = (n: AggNode) => {
    if (selected === n.id) {
      setSelected(null);
      setExpanded((prev) => {
        const next = new Set(prev);
        next.delete(n.id);
        return next;
      });
      return;
    }
    setSelected(n.id);
    if (n.children.length > 0) {
      setExpanded((prev) => {
        const next = new Set(prev);
        next.add(n.id);
        return next;
      });
    }
  };
  const dblNode = (n: AggNode) => {
    setInfoId(n.id);
  };
  const toggleExpand = (id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  // 以画布中心为锚缩放（工具栏 +/-）；滚轮缩放仍以光标为锚。
  const zoomAtCenter = (factor: number) => {
    const content = contentRef.current;
    if (!content) return;
    const boxRect = content.getBoundingClientRect();
    const mx = boxRect.width / 2 - panRef.current.x;
    const my = boxRect.height / 2 - panRef.current.y;
    const prev = zoomRef.current;
    const next = Math.min(2.4, Math.max(0.35, prev * factor));
    const p = panRef.current;
    setPan({ x: p.x + mx * (1 - next / prev), y: p.y + my * (1 - next / prev) });
    setZoom(next);
  };

  // 适应画布：按画布视口计算缩放并居中（缩放锚点可选：光标/中心/适配）。
  const zoomToFit = () => {
    const content = contentRef.current;
    if (!content) return;
    const bw = content.clientWidth;
    const bh = content.clientHeight;
    if (!bw || !bh) return;
    // Keep the automatic fit readable on tall/narrow canvases: below this
    // floor the user scrolls instead of shrinking the graph further.
    const next = Math.min(2.4, Math.max(0.7, Math.min(bw / Math.max(1, layout.width), bh / Math.max(1, layout.height))));
    setZoom(next);
    setPan({
      x: Math.max(0, (bw - layout.width * next) / 2),
      y: Math.max(0, (bh - layout.height * next) / 2),
    });
  };

  React.useEffect(() => {
    // Fit the canvas when the responsive orientation flips; a user zoom after
    // that is preserved until the next flip.
    const id = window.requestAnimationFrame(() => zoomToFit());
    return () => window.cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vertical]);

  const startHResize = React.useCallback((ev: ReactNS.MouseEvent) => {
    ev.preventDefault();
    const startY = ev.clientY;
    const startH = canvasHRef.current;
    const move = (e: MouseEvent) =>
      setCanvasH(Math.round(Math.min(960, Math.max(240, startH + (e.clientY - startY)))));
    const up = () => {
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", up);
      try {
        window.localStorage.setItem("wb.homeTopoH", String(canvasHRef.current));
      } catch {
        /* 忽略持久化失败 */
      }
    };
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", up);
  }, []);

  const statusOf = (n: AggNode): { label: string; color: string } => {
    if (n.kind === "room") return { label: tr("房间"), color: "#8c8c8c" };
    const m = statusMeta(n.status);
    return { label: m.label, color: m.color };
  };

  if (nodes.size === 0) {
    return (
      <div style={{ color: t.textSecondary, fontSize: 12, padding: 12 }}>
        {tr("暂无拓扑数据——项目/任务登记后自动出现")}
      </div>
    );
  }

  const selectedNode = selected ? nodes.get(selected) : undefined;
  const infoNode = infoId ? nodes.get(infoId) : undefined;
  // 组标签只在调用方提供分组投影时出现（首页总图/项目页团队范围图）；
  // 未分组/单项目等无投影场景不再画一个误导性的「未分组」标签。
  const groupLabels: { id: string; name: string; y: number }[] = [];
  if (projectGroupOf) {
    const seen = new Set<string>();
    nodes.forEach((n) => {
      if (n.kind !== "project" || !visible.has(n.id)) return;
      const gid = projectGroupOf(n.projectId) || "__none__";
      if (seen.has(gid)) return;
      seen.add(gid);
      const name =
        gid === "__none__"
          ? tr("未分组")
          : orgGroups.find((g) => g.id === gid)?.name || gid;
      const p = layout.pos.get(n.id);
      if (p) groupLabels.push({ id: gid, name, y: p.y });
    });
  }

  return (
    <div>
      <style>{"@keyframes agg-breath { 0%,100% { opacity: 0.35 } 50% { opacity: 1 } } .agg-breath { animation: agg-breath 1.3s ease-in-out infinite } @media (prefers-reduced-motion: reduce) { .agg-breath { animation: none; opacity: 0.9 } }"}</style>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6, flexWrap: "wrap" }}>
        <span style={{ fontSize: 11.5, color: t.textSecondary }}>
          {tr("项目 → 任务组 → 群 → 工作流；单击选中看信息，双击打开详情；▸ 展开子拓扑")}
        </span>
        <span style={{ flex: 1 }} />
        <span style={{ display: "inline-flex", alignItems: "center", gap: 10, fontSize: 10.5, color: t.textSecondary, flexWrap: "wrap" }}>
          <span>{tr("图例")}:</span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}><span style={{ width: 18, height: 3, background: "#FF7F16", borderRadius: 2 }} />{tr("执行中（流光）")}</span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}><span style={{ width: 18, height: 3, background: "#FF7F16", borderRadius: 2, opacity: 0.65 }} />{tr("已指派")}</span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}><span style={{ width: 18, height: 0, borderTop: "2px dashed #8c8c8c" }} />{tr("计划")}</span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}><span style={{ width: 18, height: 3, background: "#52c41a", borderRadius: 2 }} />{tr("已完成")}</span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}><span style={{ width: 18, height: 0, borderTop: "2px dashed #ff4d4f" }} />{tr("阻塞/失败")}</span>
        </span>
        <button type="button" onClick={() => zoomAtCenter(1 / 1.25)} title={tr("缩小")} style={{ border: "1px solid " + t.border, background: "transparent", borderRadius: 6, cursor: "pointer", fontSize: 12, color: t.textSecondary, padding: "0 7px", lineHeight: "20px" }}>−</button>
        <span style={{ fontSize: 11, color: t.textSecondary, minWidth: 34, textAlign: "center" }}>{Math.round(zoom * 100)}%</span>
        <button type="button" onClick={() => zoomAtCenter(1.25)} title={tr("放大")} style={{ border: "1px solid " + t.border, background: "transparent", borderRadius: 6, cursor: "pointer", fontSize: 12, color: t.textSecondary, padding: "0 7px", lineHeight: "20px" }}>+</button>
        <button
          type="button"
          onClick={() => {
            setZoom(1);
            setPan({ x: 0, y: 0 });
          }}
          style={{
            border: "1px solid " + t.border,
            background: "transparent",
            borderRadius: 6,
            cursor: "pointer",
            fontSize: 11,
            color: t.textSecondary,
            padding: "1px 6px",
          }}
        >
          {tr("重置视图")}
        </button>
      </div>
      <div
        ref={contentRef}
        style={{
          position: "relative",
          height: canvasH,
          overflow: "auto",
          border: "1px solid " + t.border,
          borderRadius: 10,
          background: t.cardBg,
          cursor: "grab",
          userSelect: "none",
          touchAction: "none",
          overscrollBehavior: "contain",
        }}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          const target = e.target as HTMLElement;
          if (target.closest("button") || target.closest("[role=button]")) return;
          e.preventDefault();
          dragRef.current = { x: e.clientX - pan.x, y: e.clientY - pan.y };
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!dragRef.current) return;
          setPan({ x: e.clientX - dragRef.current.x, y: e.clientY - dragRef.current.y });
        }}
        onPointerUp={(e) => {
          dragRef.current = null;
          try {
            (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
          } catch {
            /* 指针已释放 */
          }
        }}
      >
        <div
          style={{
            position: "relative",
            width: layout.width,
            height: layout.height,
            transform: "translate(" + pan.x + "px, " + pan.y + "px) scale(" + zoom + ")",
            transformOrigin: "0 0",
          }}
        >
          <svg width={layout.width} height={layout.height} style={{ position: "absolute", left: 0, top: 0, pointerEvents: "none" }}>
            <defs>
              <marker id="agg-arrow" viewBox="0 0 8 8" refX="7.2" refY="4" markerWidth="5" markerHeight="5" orient="auto">
                <path d="M 0.6 1 L 7.4 4 L 0.6 7 z" fill="context-stroke" />
              </marker>
              <filter id="agg-glow" x="-60%" y="-60%" width="220%" height="220%">
                <feGaussianBlur stdDeviation="1.8" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>
            {layout.edges.map((e, i) => {
              const a = layout.pos.get(e.from);
              const b = layout.pos.get(e.to);
              const parent = nodes.get(e.from);
              const child = nodes.get(e.to);
              if (!a || !b || !parent || !child) return null;
              const x1 = vertical ? a.x + CARD_W[parent.kind] / 2 : a.x + CARD_W[parent.kind];
              const y1 = vertical ? a.y + CARD_H : a.y + CARD_H / 2;
              const x2 = vertical ? b.x + CARD_W[child.kind] / 2 : b.x;
              const y2 = vertical ? b.y : b.y + CARD_H / 2;
              const color = edgeColor(child.status);
              const running = isRunning(child.status);
              const stopped = child.status === "blocked" || child.status === "failed";
              const done = child.status === "done" || child.status === "completed";
              const planned = child.status === "planned" || child.status === "unknown";
              const d = vertical ? verticalPath(x1, y1, x2, y2) : orthPath(x1, y1, x2, y2);
              return (
                <g key={"e" + i}>
                  <path
                    d={d}
                    fill="none"
                    stroke={color}
                    strokeWidth={running ? 2.4 : stopped ? 2 : done ? 1.8 : 1.5}
                    strokeDasharray={running ? undefined : planned ? "5 4" : stopped ? "3 3" : undefined}
                    strokeLinecap="round"
                    markerEnd="url(#agg-arrow)"
                    opacity={planned ? 0.75 : 0.95}
                  />
                  {running ? (
                    /* Single normalized comet: pathLength=100 plus one 8-unit
                     * dash (rest gap) keeps exactly one continuous light on
                     * the whole orthogonal edge instead of repeating small
                     * dashes that read as disjoint animated segments. */
                    <path
                      d={d}
                      fill="none"
                      stroke={color}
                      strokeWidth={2.8}
                      strokeLinecap="round"
                      pathLength={100}
                      strokeDasharray="8 92"
                      opacity={1}
                      filter="url(#agg-glow)"
                    >
                      <animate
                        attributeName="stroke-dashoffset"
                        from="0"
                        to="-100"
                        dur="1.8s"
                        repeatCount="indefinite"
                        calcMode="linear"
                      />
                    </path>
                  ) : null}
                </g>
              );
            })}
          </svg>
          {groupLabels.map((g) => (
            <div
              key={"g" + g.id}
              data-group-id={g.id}
              data-testid={"agg-group-" + g.id}
              style={{
                position: "absolute",
                left: PAD - 8,
                top: Math.max(0, g.y - 18),
                fontSize: 11,
                fontWeight: 700,
                color: t.textSecondary,
                letterSpacing: 0.3,
              }}
            >
              {g.name}
            </div>
          ))}
          {Array.from(visible).map((id) => {
            const n = nodes.get(id);
            const p = layout.pos.get(id);
            if (!n || !p) return null;
            const sm = statusOf(n);
            const isSel = selected === n.id;
            const isHover = hoverId === n.id;
            const w = CARD_W[n.kind];
            return (
              <div
                key={n.id}
                role="button"
                tabIndex={0}
                data-node-id={n.id}
                data-node-kind={n.kind}
                onClick={() => clickNode(n)}
                onDoubleClick={() => dblNode(n)}
                onMouseEnter={() => setHoverId(n.id)}
                onMouseLeave={() => setHoverId((v) => (v === n.id ? null : v))}
                onKeyDown={(e) => {
                  if (e.key === "Enter") clickNode(n);
                }}
                title={n.label + (n.sub ? " · " + n.sub : "")}
                style={{
                  position: "absolute",
                  left: p.x,
                  top: p.y,
                  width: w,
                  height: CARD_H,
                  borderRadius: 9,
                  border: "1px solid " + (isSel ? "#FF7F16" : isHover ? t.textSecondary : t.border),
                  background: isSel ? t.accentBg : t.popoverBg,
                  color: t.text,
                  cursor: "pointer",
                  textAlign: "left",
                  padding: "4px 8px 4px 12px",
                  fontSize: 12,
                  overflow: "hidden",
                  boxShadow: isSel ? "0 0 0 2px rgba(255,127,22,0.25)" : isHover ? "0 2px 8px rgba(0,0,0,0.16)" : "none",
                  userSelect: "none",
                }}
              >
                <span
                  className={n.kind === "workflow" && isRunning(n.status) ? "agg-breath" : undefined}
                  style={{
                    position: "absolute",
                    left: 0,
                    top: 0,
                    bottom: 0,
                    width: 4,
                    background: barColor(n.status),
                    borderTopLeftRadius: 9,
                    borderBottomLeftRadius: 9,
                  }}
                />
                <div style={{ display: "flex", alignItems: "center", gap: 5, minWidth: 0 }}>
                  <span style={{ width: 7, height: 7, borderRadius: 4, background: barColor(n.status), flexShrink: 0 }} />
                  <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontWeight: n.kind === "project" ? 700 : 500 }}>
                    {tr(n.label)}
                  </span>
                </div>
                <div style={{ fontSize: 10.5, color: t.textSecondary, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  <span style={{ color: sm.color }}>{sm.label}</span>
                  {" · "}
                  {kindLabel(n.kind, tr)}
                </div>
              </div>
            );
          })}
          {hoverId && hoverId !== selected && nodes.get(hoverId) && layout.pos.get(hoverId) ? (() => {
            const hn = nodes.get(hoverId)!;
            const hp = layout.pos.get(hoverId)!;
            const hm = statusOf(hn);
            return (
              <div
                style={{
                  position: "absolute",
                  left: hp.x + CARD_W[hn.kind] + 10,
                  top: hp.y,
                  width: 220,
                  zIndex: 30,
                  pointerEvents: "none",
                  border: "1px solid " + t.border,
                  borderRadius: 8,
                  background: t.popoverBg,
                  padding: "6px 8px",
                  fontSize: 11.5,
                  boxShadow: "0 4px 14px rgba(0,0,0,0.18)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <span style={{ width: 7, height: 7, borderRadius: 4, background: hm.color }} />
                  <span style={{ fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{hn.label}</span>
                </div>
                <div style={{ color: t.textSecondary, marginTop: 2 }}>{kindLabel(hn.kind, tr)} · {hm.label}</div>
                {hn.sub ? <div style={{ color: t.textSecondary, fontFamily: "monospace", fontSize: 10.5, marginTop: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{hn.sub}</div> : null}
                <div style={{ color: t.textSecondary, marginTop: 2 }}>{tr("双击查看详情")}</div>
              </div>
            );
          })() : null}
        </div>
      </div>
      {selectedNode ? (
        <div style={{ marginTop: 8, border: "1px solid " + t.border, borderRadius: 10, background: t.cardBg, padding: "8px 10px", fontSize: 12 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <span style={{ width: 9, height: 9, borderRadius: 5, background: statusOf(selectedNode).color }} />
            <span style={{ fontWeight: 700 }}>{selectedNode.label}</span>
            <span style={{ fontSize: 11, color: t.textSecondary }}>
              {kindLabel(selectedNode.kind, tr) + " · " + statusOf(selectedNode).label}
            </span>
            {selectedNode.sub ? (
              <span style={{ fontSize: 10.5, color: t.textSecondary, fontFamily: "monospace" }}>{selectedNode.sub}</span>
            ) : null}
            <span style={{ flex: 1 }} />
            {selectedNode.kind === "project" ? (
              <button type="button" onClick={() => onOpenProject?.(selectedNode.projectId)} style={{ border: "1px solid " + t.border, background: "transparent", borderRadius: 6, cursor: "pointer", fontSize: 11, color: t.text, padding: "2px 8px" }}>
                {tr("打开项目")}
              </button>
            ) : null}
            {selectedNode.kind === "room" && selectedNode.roomId ? (
              <button type="button" onClick={() => onOpenRoom?.(selectedNode.roomId!)} style={{ border: "1px solid " + t.border, background: "transparent", borderRadius: 6, cursor: "pointer", fontSize: 11, color: t.text, padding: "2px 8px" }}>
                {tr("打开房间")}
              </button>
            ) : null}
            {selectedNode.kind === "workflow" && selectedNode.taskId ? (
              <button type="button" onClick={() => onSelectTask?.(selectedNode.taskId!)} style={{ border: "1px solid " + t.border, background: "transparent", borderRadius: 6, cursor: "pointer", fontSize: 11, color: t.text, padding: "2px 8px" }}>
                {tr("任务巡检")}
              </button>
            ) : null}
          </div>
          <div style={{ marginTop: 4, fontSize: 11, color: t.textSecondary }}>
            {tr("所属项目") + ": " + selectedNode.projectId}
            {selectedNode.roomId ? " · " + tr("房间") + ": " + selectedNode.roomId : ""}
            {selectedNode.children.length > 0 ? " · " + tr("下级") + ": " + selectedNode.children.length : ""}
          </div>
        </div>
      ) : null}
      {infoNode ? (
        <antd.Drawer
          open
          onClose={() => setInfoId(null)}
          width={420}
          title={infoNode.label}
          extra={<antd.Button size="small" onClick={() => setInfoId(null)}>{tr("关闭")}</antd.Button>}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 8, fontSize: 12.5 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <span style={{ width: 9, height: 9, borderRadius: 5, background: statusOf(infoNode).color }} />
              <span style={{ fontWeight: 600 }}>{kindLabel(infoNode.kind, tr)}</span>
              <span style={{ color: t.textSecondary }}>· {statusOf(infoNode).label}</span>
            </div>
            <div style={{ color: t.textSecondary }}>{tr("所属项目")}: <span style={{ fontFamily: "monospace" }}>{infoNode.projectId}</span></div>
            {infoNode.roomId ? <div style={{ color: t.textSecondary }}>{tr("房间")}: <span style={{ fontFamily: "monospace" }}>{infoNode.roomId}</span></div> : null}
            {infoNode.taskId ? <div style={{ color: t.textSecondary }}>{tr("任务")}: <span style={{ fontFamily: "monospace" }}>{infoNode.taskId}</span>{infoNode.taskKind ? " · " + infoNode.taskKind : ""}</div> : null}
            {infoNode.assignedTo ? <div style={{ color: t.textSecondary }}>{tr("执行者")}: <span style={{ fontFamily: "monospace" }}>{infoNode.assignedTo}</span></div> : null}
            {infoNode.summary ? <div style={{ color: t.textSecondary }}>{tr("摘要")}: {infoNode.summary.slice(0, 220)}</div> : null}
            {infoNode.sub ? <div style={{ color: t.textSecondary }}>{tr("标识")}: <span style={{ fontFamily: "monospace" }}>{infoNode.sub}</span></div> : null}
            {infoNode.children.length > 0 ? <div style={{ color: t.textSecondary }}>{tr("下级")}: {infoNode.children.length}</div> : null}
            {infoNode.children.length > 0 ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                {infoNode.children.slice(0, 12).map((cid) => {
                  const cn = nodes.get(cid);
                  if (!cn) return null;
                  return (
                    <div key={cid} style={{ display: "flex", alignItems: "center", gap: 6, overflow: "hidden" }}>
                      <span style={{ width: 6, height: 6, borderRadius: 3, background: statusOf(cn).color, flexShrink: 0 }} />
                      <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{cn.label}</span>
                      <span style={{ color: t.textSecondary, fontSize: 10.5 }}>{kindLabel(cn.kind, tr)}</span>
                    </div>
                  );
                })}
              </div>
            ) : null}
            <div style={{ marginTop: 4, borderTop: "1px solid " + t.border, paddingTop: 6 }}>
              <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 4 }}>{tr("事件流")}</div>
              {(infoNode.kind === "project" ? projEvLoading : taskEvLoading) ? (
                <div style={{ fontSize: 11, color: t.textSecondary }}>{tr("加载中…")}</div>
              ) : null}
              {(infoNode.kind === "project" ? projEvErr : taskEvErr) ? (
                <div style={{ fontSize: 11, color: "#ff4d4f" }}>{infoNode.kind === "project" ? projEvErr : taskEvErr}</div>
              ) : null}
              {(() => {
                const rows = infoNode.kind === "project"
                  ? (projEvents || []).map((ev) => ({ ts: ev.ts, action: ev.action, from: ev.from, to: ev.to, taskId: ev.task_id, actor: ev.actor || "" }))
                  : (taskEvents || []).map((ev) => ({ ts: ev.CreatedAt, action: ev.Action, from: ev.FromStatus, to: ev.ToStatus, taskId: infoNode.taskId || "", actor: ev.ActorID || ev.ActorType || "" }));
                if (rows.length === 0) {
                  return <div style={{ fontSize: 11, color: t.textSecondary }}>{tr("暂无事件")}</div>;
                }
                return (
                  <div style={{ display: "flex", flexDirection: "column", gap: 3, maxHeight: 180, overflow: "auto" }}>
                    {rows.slice(0, 20).map((row, i) => (
                      <div key={row.action + i + row.ts} style={{ display: "flex", gap: 8, fontSize: 10.5, color: t.textSecondary, fontFamily: "monospace" }}>
                        <span style={{ whiteSpace: "nowrap" }}>{(row.ts || "").replace("T", " ").replace("Z", "")}</span>
                        <span style={{ color: t.text }}>{row.action}</span>
                        <span>{row.from || "-"}→{row.to || "-"}</span>
                        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{(row.taskId || "").slice(0, 18)}</span>
                        {row.actor ? <span>{row.actor}</span> : null}
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>
            {infoNode.kind === "project" ? (
              <div style={{ marginTop: 4, borderTop: "1px solid " + t.border, paddingTop: 6 }}>
                <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 4 }}>{tr("信号事件")}</div>
                {signalLoading ? <div style={{ fontSize: 11, color: t.textSecondary }}>{tr("加载中…")}</div> : null}
                {signalErr ? <div style={{ fontSize: 11, color: "#ff4d4f" }}>{signalErr}</div> : null}
                {!signalLoading && !signalErr && signalEvents && signalEvents.length === 0 ? (
                  <div style={{ fontSize: 11, color: t.textSecondary }}>{tr("暂无信号事件")}</div>
                ) : null}
                {signalEvents && signalEvents.length > 0 ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: 3, maxHeight: 140, overflow: "auto" }}>
                    {signalEvents.slice(0, 10).map((ev) => (
                      <div key={ev.event_id} style={{ display: "flex", gap: 8, fontSize: 10.5, color: t.textSecondary, fontFamily: "monospace" }}>
                        <span style={{ whiteSpace: "nowrap" }}>{(ev.occurred_at || "").replace("T", " ").replace("Z", "")}</span>
                        <span style={{ color: t.text }}>{ev.event_type}</span>
                        <span>{(ev.task_id || "").slice(0, 18)}</span>
                        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{ev.ref}</span>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : null}
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
              {infoNode.children.length > 0 ? (
                <antd.Button size="small" onClick={() => toggleExpand(infoNode.id)}>{expanded.has(infoNode.id) ? tr("收起子拓扑") : tr("展开子拓扑")}</antd.Button>
              ) : null}
              {infoNode.kind === "project" ? (
                <antd.Button size="small" onClick={() => { onOpenProject?.(infoNode.projectId); setInfoId(null); }}>{tr("打开项目")}</antd.Button>
              ) : null}
              {infoNode.roomId ? (
                <antd.Button size="small" onClick={() => { onOpenRoom?.(infoNode.roomId as string); setInfoId(null); }}>{tr("打开群")}</antd.Button>
              ) : null}
              {infoNode.kind === "workflow" && infoNode.taskId ? (
                <antd.Button size="small" onClick={() => { onSelectTask?.(infoNode.taskId as string); setInfoId(null); }}>{tr("任务巡检")}</antd.Button>
              ) : null}
            </div>
          </div>
        </antd.Drawer>
      ) : null}
      <div
        onMouseDown={startHResize}
        title={tr("拖动调整高度")}
        style={{ height: 6, marginTop: 6, cursor: "ns-resize", borderRadius: 3, background: t.border, opacity: 0.7 }}
      />
    </div>
  );
}
