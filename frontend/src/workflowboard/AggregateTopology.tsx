// 聚合拓扑（beta9.128：首页工作流页与项目页工作流共用同一实现，替换
// HomeTopology + TopologyView 两套独立代码）：单一层级 = 项目 → 子项目/任务组
// → 群（房间）→ 工作流（任务）。默认展示 3 层；单击节点=选中+展开后续拓扑+
// 画布内浮层详情，再点取消；项目按 projectOrg 分组同步；连线=避障圆角+状态色+流光。
import type * as ReactNS from "react";
import { fetchProjectSignalEvents, fetchProjectTransitionEvents, fetchTaskTimeline, getCachedRooms, type ProjectSignalEvent, type ProjectTransitionEvent, type TaskTimelineEvent, type WorkflowEvent } from "../api";
import type { ThemeColors } from "../theme";
import { statusMeta } from "./helpers";
import { tasksForEvent } from "../lib/workflowTasks.ts";
import type { GraphBounds, GraphFitAxis } from "./graphViewport";
import { CARD_H, CARD_W, CARD_W_COMPACT, PAD, layoutAggGroupLabels, layoutAggTree, type AggKind, type AggNode } from "./aggregateLayout";
import { useGraphViewport } from "./useGraphViewport";
import { useTopologySelection } from "./useTopologySelection";
import { useTopoWheelMode } from "./useTopoWheelMode";
import { buildRoundedPath, type TopoPathPoint } from "./topologyPath";
import { placeTopologyPopover } from "./topologyPopover";
import { routeTopoEdge, type RouteNode } from "./topologyRouting";
import { TopologyFlow, TOPOLOGY_FLOW_STYLE } from "./TopologyFlow";
import { TopologyPopover } from "./TopologyPopover";
import { TopologyEdgePath } from "./TopologyEdge";
import { isWideTopology } from "./topologyViewport";
export type { AggKind, AggNode };
export { layoutAggTree };

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;
const antd = host.antd;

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

/** Shared-trunk tree route: one parent bus, then branches per child. */
function routeAggBusEdge(input: {
  source: RouteNode;
  target: RouteNode;
  vertical: boolean;
  gap: number;
}): TopoPathPoint[] | null {
  const { source, target, vertical, gap } = input;
  const sw = source.w ?? 0;
  const sh = source.h ?? CARD_H;
  if (vertical) {
    const sx = source.x + sw / 2;
    const sy = source.y + sh;
    const tx = target.x + (target.w ?? 0) / 2;
    const ty = target.y - 2;
    const busY = sy + Math.max(6, gap / 2);
    if (ty <= busY) return null;
    return [
      { x: sx, y: sy },
      { x: sx, y: busY },
      { x: tx, y: busY },
      { x: tx, y: ty },
    ];
  }
  const sx = source.x + sw;
  const sy = source.y + sh / 2;
  const tx = target.x - 2;
  const ty = target.y + (target.h ?? CARD_H) / 2;
  const busX = sx + Math.max(6, gap / 2);
  if (tx <= busX) return null;
  return [
    { x: sx, y: sy },
    { x: busX, y: sy },
    { x: busX, y: ty },
    { x: tx, y: ty },
  ];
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
    const tasks = tasksForEvent(ev);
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
  const {
    selectedId: selected,
    closingId,
    select: selectNode,
    clear: clearSelection,
  } = useTopologySelection();
  const [entering, setEntering] = React.useState<Set<string>>(new Set());
  const [wheelMode, setWheelMode] = useTopoWheelMode();
  const prevVisibleRef = React.useRef<Set<string> | null>(null);
  const pendingFocusRef = React.useRef<string | null>(null);
  const [hoverId, setHoverId] = React.useState<string | null>(null);
  const [hoverEdgeId, setHoverEdgeId] = React.useState<string | null>(null);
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
  const [canvasH, setCanvasH] = React.useState<number>(() => {
    try {
      const saved = Number(window.localStorage.getItem("wb.homeTopoH") || "");
      if (Number.isFinite(saved) && saved >= 240) return saved;
    } catch {
      /* localStorage 不可用：用默认高度 */
    }
    return 560;
  });
  const canvasHRef = React.useRef(canvasH);
  canvasHRef.current = canvasH;
  const contentRef = React.useRef<HTMLDivElement | null>(null);
  const [reduceMotion, setReduceMotion] = React.useState<boolean>(() => {
    try {
      return Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
    } catch {
      return false;
    }
  });
  React.useEffect(() => {
    let media: MediaQueryList | null = null;
    try {
      media = window.matchMedia?.("(prefers-reduced-motion: reduce)") || null;
    } catch {
      media = null;
    }
    if (!media) return;
    const onChange = () => setReduceMotion(media!.matches);
    media.addEventListener?.("change", onChange);
    return () => media?.removeEventListener?.("change", onChange);
  }, []);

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
  }, [nodes.size]);
  // Narrow rails get compact cards and a shallower default so sibling task
  // groups can sit in two columns instead of collapsing into one chain.
  const compactCards = Boolean(canvasBox && canvasBox.w < 620);
  const cardWidths = compactCards ? CARD_W_COMPACT : CARD_W;

  // 可见集：默认前 3 层（窄栏 compact 时 2 层）；更深层 = 有任意祖先展开。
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
    const maxDefaultDepth = rootCount > 12 ? 0 : compactCards ? 1 : 2;
    nodes.forEach((n) => {
      if (depthOf(n.id) <= maxDefaultDepth || ancestorExpanded(n.id)) set.add(n.id);
    });
    return set;
  }, [nodes, expanded, compactCards]);
  const vertical = canvasBox
    ? !isWideTopology(canvasBox.w, canvasBox.h, 720)
    : window.innerWidth < 900 || window.innerHeight > window.innerWidth * 1.05;
  const fitAxis: GraphFitAxis = vertical ? "width" : "height";
  const minWrapWidth = compactCards ? CARD_W_COMPACT.workflow * 2 + 12 : 0;
  const wrapWidth = canvasBox
    ? Math.max(cardWidths.project, minWrapWidth, Math.min(1160, canvasBox.w - PAD * 2))
    : 1160;
  const layout = React.useMemo(
    () => layoutAggTree(nodes, visible, vertical ? "vertical" : "horizontal", wrapWidth, cardWidths),
    [nodes, visible, vertical, wrapWidth, cardWidths],
  );
  const visibleBounds = React.useMemo<GraphBounds | null>(() => {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    visible.forEach((id) => {
      const n = nodes.get(id);
      const p = layout.pos.get(id);
      if (!n || !p) return;
      minX = Math.min(minX, p.x);
      minY = Math.min(minY, p.y);
      maxX = Math.max(maxX, p.x + cardWidths[n.kind]);
      maxY = Math.max(maxY, p.y + CARD_H);
    });
    if (!Number.isFinite(minX) || !Number.isFinite(minY)) return null;
    const routePad = 32;
    return {
      minX: minX - routePad,
      minY: minY - routePad,
      maxX: maxX + routePad,
      maxY: maxY + routePad,
    };
  }, [layout, nodes, visible, cardWidths]);
  const routeNodes = React.useMemo<RouteNode[]>(() => {
    const out: RouteNode[] = [];
    layout.pos.forEach((p, id) => {
      const n = nodes.get(id);
      if (!n) return;
      out.push({ id, x: p.x, y: p.y, w: cardWidths[n.kind], h: CARD_H });
    });
    return out;
  }, [layout, nodes, cardWidths]);
  const routeById = React.useMemo(
    () => new Map(routeNodes.map((n) => [n.id, n])),
    [routeNodes],
  );
  const routedEdges = React.useMemo(() => {
    const out: { edge: { from: string; to: string }; d: string }[] = [];
    layout.edges.forEach((edge) => {
      const ra = routeById.get(edge.from);
      const rb = routeById.get(edge.to);
      if (!ra || !rb) return;
      const gap = compactCards ? 12 : 24;
      const points =
        routeAggBusEdge({ source: ra, target: rb, vertical, gap }) ||
        routeTopoEdge({
          source: ra,
          target: rb,
          nodes: routeNodes,
          nodeW: CARD_W.workflow,
          nodeH: CARD_H,
          gapX: gap,
          gapY: 36,
          orientation: vertical ? "vertical-flow" : "horizontal-flow",
          laneOffset: 0,
          layoutWidth: layout.width,
          layoutHeight: layout.height,
        });
      out.push({ edge, d: buildRoundedPath(points, 12) });
    });
    return out;
  }, [compactCards, layout, routeById, routeNodes, vertical]);
  const activeHoverEdgeId =
    hoverEdgeId &&
    routedEdges.some(({ edge }) => edge.from + "->" + edge.to === hoverEdgeId)
      ? hoverEdgeId
      : null;
  const fitIdentity = React.useMemo(() => {
    const ids: string[] = [];
    nodes.forEach((n) => {
      if (!n.parent && visible.has(n.id)) ids.push(n.id);
    });
    return ids.join("|");
  }, [nodes, visible]);
  const viewport = useGraphViewport({
    viewportRef: contentRef,
    attachKey: `${layout.width}:${layout.height}:${visible.size}`,
    getFitBounds: () => visibleBounds,
    onEscape: clearSelection,
    wheelMode,
  });
  const didInitialFitRef = React.useRef(false);
  const lastVerticalRef = React.useRef<boolean | null>(null);
  const lastCanvasSizeRef = React.useRef<{ w: number; h: number } | null>(null);
  const fitIdentityRef = React.useRef<string | null>(null);
  const lastVisibleSizeRef = React.useRef(0);
  React.useLayoutEffect(() => {
    const el = contentRef.current;
    if (
      !el ||
      !visibleBounds ||
      el.clientWidth <= 0 ||
      el.clientHeight <= 0 ||
      !canvasBox ||
      canvasBox.w <= 0
    ) {
      if (!el || !visibleBounds || !canvasBox || canvasBox.w <= 0) didInitialFitRef.current = false;
      return;
    }
    const size = { w: el.clientWidth, h: el.clientHeight };
    const lastSize = lastCanvasSizeRef.current;
    const sizeChanged = !lastSize || lastSize.w !== size.w || lastSize.h !== size.h;
    const verticalChanged = lastVerticalRef.current !== vertical;
    const identityChanged = fitIdentityRef.current !== fitIdentity;
    const visibleSize = visible.size;
    const visibleGrewFromRoot =
      lastVisibleSizeRef.current > 0 && lastVisibleSizeRef.current <= 1 && visibleSize > 1;
    if (
      !didInitialFitRef.current ||
      identityChanged ||
      visibleGrewFromRoot ||
      ((sizeChanged || verticalChanged) && !viewport.hasUserMoved())
    ) {
      if (identityChanged) viewport.resetUserMoved();
      viewport.fitTo(visibleBounds, { interactive: false, axis: fitAxis });
      didInitialFitRef.current = true;
    }
    lastVerticalRef.current = vertical;
    lastCanvasSizeRef.current = size;
    fitIdentityRef.current = fitIdentity;
    lastVisibleSizeRef.current = visibleSize;
  }, [visibleBounds, vertical, fitAxis, canvasBox, canvasBox?.w, canvasBox?.h, viewport, fitIdentity, visible.size]);

  // 单击 = 选择（画布内浮层）/展开，再点取消；双击 = 打开信息抽屉。
  // 单击 = 选中 + 展开子拓扑；再点同一节点 = 取消选中并收起。
  const clickNode = (n: AggNode) => {
    if (selected === n.id) {
      clearSelection();
      setExpanded((prev) => {
        const next = new Set(prev);
        next.delete(n.id);
        return next;
      });
      return;
    }
    selectNode(n.id);
    if (n.children.length > 0) {
      pendingFocusRef.current = n.children[0];
      setExpanded((prev) => {
        const next = new Set(prev);
        next.add(n.id);
        return next;
      });
    }
  };
  const dblNode = (n: AggNode) => {
    if (n.kind === "project" && onOpenProject) {
      onOpenProject(n.projectId);
      return;
    }
    setInfoId(n.id);
  };
  const onCanvasClick = (e: ReactNS.MouseEvent<HTMLDivElement>) => {
    const target = e.target as Element | null;
    if (!target || target.closest("button, .agg-node, .topo-popover, .topo-controls")) return;
    clearSelection();
  };
  const toggleExpand = (id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  React.useEffect(() => {
    const prev = prevVisibleRef.current;
    prevVisibleRef.current = new Set(visible);
    if (!prev) {
      setEntering(new Set());
      return;
    }
    const added = new Set<string>();
    visible.forEach((id) => {
      if (!prev.has(id)) added.add(id);
    });
    setEntering((current) => {
      if (added.size === 0 && current.size === 0) return current;
      return added;
    });
  }, [visible]);

  React.useEffect(() => {
    const id = pendingFocusRef.current;
    if (!id || !visible.has(id)) return;
    pendingFocusRef.current = null;
    const raf = requestAnimationFrame(() => {
      const target = Array.from(
        contentRef.current?.querySelectorAll<HTMLButtonElement>(".agg-node") || [],
      ).find((el) => el.getAttribute("data-node-id") === id);
      target?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(raf);
  }, [visible]);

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

  // Hook-order guard: all hooks must stay above this empty-state return.
  if (nodes.size === 0) {
    return (
      <div style={{ color: t.textSecondary, fontSize: 12, padding: 12 }}>
        {tr("暂无拓扑数据——项目/任务登记后自动出现")}
      </div>
    );
  }

  const selectedNode = selected ? nodes.get(selected) : undefined;
  const selectedPos = selectedNode ? layout.pos.get(selectedNode.id) : undefined;
  const selectedPlacement =
    selectedNode && selectedPos
      ? placeTopologyPopover({
          nodeScreenX:
            viewport.pan.x +
            (selectedPos.x + cardWidths[selectedNode.kind] / 2) * viewport.zoom,
          nodeScreenY:
            viewport.pan.y + (selectedPos.y + CARD_H / 2) * viewport.zoom,
          nodeScreenHeight: CARD_H * viewport.zoom,
          canvasW: canvasBox?.w ?? 304,
          canvasH: canvasBox?.h ?? canvasH,
        })
      : null;
  const infoNode = infoId ? nodes.get(infoId) : undefined;
  // 组标签只在调用方提供分组投影时出现（首页总图/项目页团队范围图）；
  // 未分组/单项目等无投影场景不再画一个误导性的「未分组」标签。
  const groupLabels = projectGroupOf
    ? layoutAggGroupLabels(nodes, visible, layout.pos, projectGroupOf, orgGroups, tr("未分组"))
    : [];
  const compactChrome = !canvasBox || canvasBox.w < 620;
  const instruction = tr("项目 → 任务组 → 群 → 工作流；单击选中看信息，双击项目进项目页、其他节点看详情；▸ 展开子拓扑");
  const wheelHelp = tr(
    wheelMode === "zoom"
      ? "滚轮缩放（光标锚定）；Shift+滚轮或横向触控板平移；Ctrl/⌘ + 滚轮与捏合缩放；拖动空白处平移；触屏单指平移、双指捏合；键盘 +/-、方向键、F 适应、0 100%"
      : "触控板模式：双指滑动平移；Ctrl/⌘ + 滚轮与捏合缩放；Shift+滚轮或横向触控板平移；拖动空白处平移；触屏单指平移、双指捏合；键盘 +/-、方向键、F 适应、0 100%",
  );
  const legend = (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 10, fontSize: 10.5, color: t.textSecondary, flexWrap: "wrap" }}>
      <span>{tr("图例")}:</span>
      <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
        <span style={{ width: 18, height: 2, background: t.textSecondary, borderRadius: 2, opacity: 0.55 }} />{tr("包含")}
      </span>
      <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
        <span style={{ width: 18, height: 3, background: "#FF7F16", borderRadius: 2 }} />{tr("执行中（流光）")}
      </span>
      <span>{tr("节点左条 = 状态")}</span>
    </span>
  );
  const wheelModeButton = (
    <button
      type="button"
      onClick={() => setWheelMode(wheelMode === "zoom" ? "pan" : "zoom")}
      title={tr(
        wheelMode === "zoom"
          ? "切换为触控板模式（双指平移）"
          : "切换为鼠标模式（滚轮缩放）",
      )}
      aria-label={tr(
        wheelMode === "zoom"
          ? "当前滚轮缩放，切换为触控板模式"
          : "当前触控板平移，切换为鼠标模式",
      )}
      style={{
        border: "1px solid " + t.border,
        background: "transparent",
        borderRadius: 6,
        cursor: "pointer",
        fontSize: 10.5,
        color: t.textSecondary,
        padding: "1px 6px",
      }}
    >
      {tr(wheelMode === "zoom" ? "滚轮缩放" : "触控板平移")}
    </button>
  );
  const infoContent = (
    <div style={{ maxWidth: 360, fontSize: 11, lineHeight: 1.5, color: t.text }}>
      <div>{instruction}</div>
      <div style={{ marginTop: 6 }}>{legend}</div>
      <div style={{ marginTop: 6, color: t.textSecondary }}>{wheelHelp}</div>
    </div>
  );
  const selectedPopoverContent = selectedNode ? (
    <div
      style={{
        border: "none",
        borderRadius: 10,
        background: "transparent",
        padding: "8px 10px",
        fontSize: 12,
      }}
    >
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
        <button
          type="button"
          onClick={() => clearSelection()}
          aria-label={tr("关闭")}
          title={tr("关闭")}
          style={{ border: "none", background: "transparent", color: t.textSecondary, cursor: "pointer", fontSize: 15, lineHeight: "18px", padding: "0 2px" }}
        >
          ×
        </button>
        <button type="button" onClick={() => setInfoId(selectedNode.id)} style={{ border: "1px solid " + t.border, background: "transparent", borderRadius: 6, cursor: "pointer", fontSize: 11, color: t.text, padding: "2px 8px" }}>
          {tr("详情")}
        </button>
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
  ) : null;

  return (
    <div>
      <style>{TOPOLOGY_FLOW_STYLE + "@keyframes agg-breath { 0%,100% { opacity: 0.35 } 50% { opacity: 1 } } .agg-breath { animation: agg-breath 1.3s ease-in-out infinite } @media (prefers-reduced-motion: reduce) { .agg-breath { animation: none; opacity: 0.9 } } .agg-canvas:focus-visible { outline: 2px solid var(--app-accent, #FF7F16); outline-offset: 2px; } .agg-node:focus-visible { outline: 2px solid var(--app-accent, #FF7F16); outline-offset: 2px; }"}</style>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6, flexWrap: "wrap" }}>
        {compactChrome ? null : (
          <span style={{ fontSize: 11.5, color: t.textSecondary }}>
            {instruction}
          </span>
        )}
        <span style={{ flex: 1 }} />
        {compactChrome ? null : legend}
        <button type="button" aria-label={tr("缩小")} title={tr("缩小")} onClick={() => viewport.zoomBy(1 / 1.25)} style={{ border: "1px solid " + t.border, background: "transparent", borderRadius: 6, cursor: "pointer", fontSize: 12, color: t.textSecondary, padding: "0 7px", lineHeight: "20px" }}>−</button>
        <span style={{ fontSize: 11, color: t.textSecondary, minWidth: 34, textAlign: "center" }}>{Math.round(viewport.zoom * 100)}%</span>
        <button type="button" aria-label={tr("放大")} title={tr("放大")} onClick={() => viewport.zoomBy(1.25)} style={{ border: "1px solid " + t.border, background: "transparent", borderRadius: 6, cursor: "pointer", fontSize: 12, color: t.textSecondary, padding: "0 7px", lineHeight: "20px" }}>+</button>
        <button
          type="button"
          aria-label={tr("适应画布")}
          title={tr("适应画布")}
          onClick={() => viewport.fitTo(visibleBounds, { axis: fitAxis })}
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
          {tr("适应画布")}
        </button>
        <button
          type="button"
          aria-label={tr("重置视图")}
          title={tr("重置视图")}
          onClick={() => viewport.reset()}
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
        {compactChrome ? wheelModeButton : null}
        {compactChrome ? (
          <antd.Popover
            trigger="click"
            placement="bottomRight"
            title={tr("图例与操作")}
            content={infoContent}
          >
            <button
              type="button"
              aria-label={tr("查看图例与操作")}
              title={tr("查看图例与操作")}
              style={{
                border: "1px solid " + t.border,
                background: "transparent",
                borderRadius: "50%",
                width: 20,
                height: 20,
                padding: 0,
                cursor: "pointer",
                color: t.textSecondary,
                fontSize: 11,
                lineHeight: "18px",
              }}
            >
              ?
            </button>
          </antd.Popover>
        ) : null}
      </div>
      {compactChrome ? null : (
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 6 }}>
          <span style={{ fontSize: 10.5, color: t.textSecondary }}>{wheelHelp}</span>
          {wheelModeButton}
        </div>
      )}
      <div
        ref={contentRef}
        className="agg-canvas"
        role="region"
        aria-label={tr("工作流拓扑画布")}
        tabIndex={0}
        {...viewport.bind}
        onClick={onCanvasClick}
        style={{
          position: "relative",
          height: canvasH,
          overflow: "hidden",
          border: "1px solid " + t.border,
          borderRadius: 10,
          background: t.cardBg,
          cursor: viewport.panning ? "grabbing" : "grab",
          userSelect: "none",
          touchAction: "none",
        }}
      >
        <div
          style={{
            position: "relative",
            width: layout.width,
            height: layout.height,
            transform: "translate(" + viewport.pan.x + "px, " + viewport.pan.y + "px) scale(" + viewport.zoom + ")",
            transformOrigin: "0 0",
          }}
        >
          <svg width={layout.width} height={layout.height} style={{ position: "absolute", left: 0, top: 0, pointerEvents: "none" }}>
            {routedEdges.map(({ edge: e, d }) => {
              const parent = nodes.get(e.from);
              const child = nodes.get(e.to);
              if (!parent || !child) return null;
              const color = edgeColor(child.status);
              const running = isRunning(child.status);
              const edgeKey = e.from + "->" + e.to;
              const edgeHovered = activeHoverEdgeId === edgeKey;
              const dimmed = Boolean(activeHoverEdgeId) && !edgeHovered;
              return (
                <TopologyEdgePath
                  key={edgeKey}
                  edgeId={edgeKey}
                  d={d}
                  stroke={t.textSecondary}
                  width={edgeHovered ? 2.2 : running ? 1.6 : 1.15}
                  opacity={edgeHovered ? 1 : dimmed ? 0.18 : running ? 0.78 : 0.55}
                  haloColor={dimmed || !running ? undefined : t.cardBg}
                  onPointerEnter={(pt) => {
                    if (pt !== "touch") setHoverEdgeId(edgeKey);
                  }}
                  onPointerLeave={() => setHoverEdgeId((v) => (v === edgeKey ? null : v))}
                >
                  {running && !dimmed ? (
                    <TopologyFlow d={d} color={color} reduceMotion={reduceMotion} />
                  ) : null}
                </TopologyEdgePath>
              );
            })}
          </svg>
          {groupLabels.map((g) => (
            <div
              key={"g" + g.id}
              data-group-id={g.id}
              data-testid={"agg-group-" + g.id}
              title={g.name}
              style={{
                position: "absolute",
                left: Math.max(0, g.x),
                top: Math.max(0, g.y - 18),
                maxWidth: CARD_W.project,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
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
            const w = cardWidths[n.kind];
            const childrenVisible = n.children.length > 0
              ? n.children.some((childId) => visible.has(childId))
              : undefined;
            return (
              <button
                key={n.id}
                type="button"
                className={
                  "agg-node" +
                  (entering.has(n.id) && !reduceMotion ? " wb-topo-in" : "")
                }
                data-node-id={n.id}
                data-node-kind={n.kind}
                aria-label={`${tr(n.label)} · ${kindLabel(n.kind, tr)} · ${sm.label}`}
                aria-expanded={childrenVisible}
                aria-pressed={isSel}
                onClick={() => clickNode(n)}
                onDoubleClick={() => dblNode(n)}
                onMouseEnter={() => setHoverId(n.id)}
                onMouseLeave={() => setHoverId((v) => (v === n.id ? null : v))}
                onFocus={(e) => {
                  try {
                    if (!e.currentTarget.matches(":focus-visible")) return;
                  } catch {
                    return;
                  }
                  viewport.ensureContentBoxVisible({
                    minX: p.x,
                    minY: p.y,
                    maxX: p.x + w,
                    maxY: p.y + CARD_H,
                  }, 24);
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
                  display: "block",
                  appearance: "none",
                  fontFamily: "inherit",
                  padding: "4px 8px 4px 12px",
                  fontSize: 12,
                  overflow: "hidden",
                  transition: reduceMotion
                    ? undefined
                    : "left 180ms ease, top 180ms ease, opacity 180ms ease",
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
                  {childrenVisible !== undefined ? (
                    <span
                      aria-hidden="true"
                      style={{ fontSize: 9, color: t.textSecondary, flexShrink: 0, lineHeight: "10px" }}
                    >
                      {childrenVisible ? "▾" : "▸"}
                    </span>
                  ) : null}
                </div>
                <div style={{ fontSize: 10.5, color: t.textSecondary, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  <span style={{ color: sm.color }}>{sm.label}</span>
                  {" · "}
                  {kindLabel(n.kind, tr)}
                </div>
              </button>
            );
          })}
        </div>
        {hoverId && hoverId !== selected && nodes.get(hoverId) && layout.pos.get(hoverId) ? (() => {
          const hn = nodes.get(hoverId)!;
          const hp = layout.pos.get(hoverId)!;
          const hm = statusOf(hn);
          const rawLeft = viewport.pan.x + (hp.x + cardWidths[hn.kind] + 10) * viewport.zoom;
          const rawTop = viewport.pan.y + hp.y * viewport.zoom;
          const left = Math.min(
            Math.max(8, rawLeft),
            Math.max(8, (canvasBox?.w ?? 0) - 236),
          );
          const top = Math.min(
            Math.max(8, rawTop),
            Math.max(8, (canvasBox?.h ?? 0) - 96),
          );
          return (
            <div
              style={{
                position: "absolute",
                left,
                top,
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
              <div style={{ color: t.textSecondary, marginTop: 2 }}>
                {hn.kind === "project" && onOpenProject
                  ? tr("双击打开项目页")
                  : tr("双击查看详情")}
              </div>
            </div>
          );
        })() : null}
        {selectedNode && selectedPlacement && selectedPopoverContent ? (
          <TopologyPopover
            key={selectedNode.id}
            placement={selectedPlacement}
            closing={closingId === selectedNode.id}
            label={selectedNode.label}
            surface={t.popoverBg}
            borderColor={t.border}
          >
            {selectedPopoverContent}
          </TopologyPopover>
        ) : null}
      </div>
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
