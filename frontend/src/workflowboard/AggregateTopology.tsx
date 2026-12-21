// Aggregate topology: Home overview, team scope and the project rail all use
// this one hierarchy — project → task group → (room) → workflow/task. The
// project page passes hideProject only (rooms retained); Home passes neither.
// True task dependency edges are drawn on top of the containment edges. Node cards
// come from AggregateNodeCard, the pure data builder from aggregateModel, the
// layout from aggregateLayout and viewport/gesture handling from
// useGraphViewport. Cards show kind (shape icon), state (bar + word), title,
// and secondary content for the current density; raw IDs belong to technical
// details, never the glance layer.
import type * as ReactNS from "react";
import { getCachedRooms, type WorkflowEvent } from "../api";
import type { ThemeColors } from "../theme";
import { shortActor, statusMeta, taskKindLabel } from "./helpers";
import type { GraphBounds, GraphFitAxis } from "./graphViewport";
import { CARD_H, CARD_H_COMPACT, CARD_W, CARD_W_COMPACT, PAD, PAD_COMPACT, layoutAggGroupLabels, layoutAggTree } from "./aggregateLayout";
import { AggregateNodeCard } from "./AggregateNodeCard";
import { buildAggDependencyEdges, buildAggTree, type AggKind, type AggNode } from "./aggregateModel";
import { useGraphViewport } from "./useGraphViewport";
import { useTopologySelection } from "./useTopologySelection";
import { useTopoWheelMode } from "./useTopoWheelMode";
import { buildRoundedPath, type TopoPathPoint } from "./topologyPath";
import { placeTopologyPopover } from "./topologyPopover";
import { routeTopoEdge, type RouteNode } from "./topologyRouting";
import { planAggVerticalRoutes, type AggRouteBox } from "./aggregateVerticalRouting";
import { TopologyFlow, TOPOLOGY_FLOW_STYLE } from "./TopologyFlow";
import { TopologyPopover } from "./TopologyPopover";
import { TopologyEdgePath } from "./TopologyEdge";
import { TopologyZoomBar } from "./TopologyZoomBar";
import { TopologyCanvasSurface } from "./TopologyCanvasSurface";
import { isWideTopology } from "./topologyViewport";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;
const antd = host.antd;

// Module-level empty defaults: inline empty-array defaults in the destructuring
// would allocate a new array on every render, invalidating the node/layout
// memos for every parent re-render (SSE, polls, typing).
const EMPTY_ORG_GROUPS: { id: string; name: string }[] = [];
const EMPTY_PROJECT_ORDER: string[] = [];
// Vertical mode uses compact cards for every kind except the project root:
// the root title needs a little more room to stay readable while leaf cards
// keep the narrow width that fits five siblings per wrapped band.
const VERTICAL_CARD_W: Record<AggKind, number> = { ...CARD_W_COMPACT, project: 160 };

export type AggregateTopologyProps = {
  events: WorkflowEvent[];
  orgGroups?: { id: string; name: string }[];
  projectGroupOf?: (pid: string) => string;
  t: ThemeColors;
  tr: (k: string, vars?: Record<string, string | number>) => string;
  onOpenProject?: (runId: string) => void;
  onOpenRoom?: (roomId: string) => void;
  onSelectTask?: (taskId: string) => void;
  /** Optional overview collapsing: hide the room layer (team-scope overview
   * uses this); the project page keeps rooms. */
  hideRooms?: boolean;
  /** 项目页右栏：项目名已在面板头，图里不再重复项目根节点；顶层是任务组。 */
  hideProject?: boolean;
  /** Project page / home share one persisted order; ids rank the project rows. */
  projectOrder?: string[];
  /** Authoritative room labels from /projects/{id}/rooms; takes precedence over
   * the ambient Matrix cache so a project-page room card does not flicker
   * between two names while the cache warms up. */
  roomNames?: Map<string, string>;
};

function edgeColor(status: string): string {
  return statusMeta(status).color;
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

/** Curved dependency edge between two node boxes. Unlike containment bus
 * edges this may point sideways or upward; choose the dominant axis and use a
 * simple C-curve so cross-group dependencies remain readable. */
function dependencyCurve(source: RouteNode, target: RouteNode): string {
  const sw = source.w ?? CARD_W.workflow;
  const sh = source.h ?? CARD_H;
  const tw = target.w ?? CARD_W.workflow;
  const th = target.h ?? CARD_H;
  const ax = source.x + sw / 2;
  const ay = source.y + sh / 2;
  const bx = target.x + tw / 2;
  const by = target.y + th / 2;
  if (Math.abs(bx - ax) > Math.abs(by - ay)) {
    const right = bx >= ax;
    const sx = right ? source.x + sw : source.x;
    const tx = right ? target.x : target.x + tw;
    const c1 = sx + (tx - sx) * 0.45;
    const c2 = sx + (tx - sx) * 0.55;
    return `M ${sx} ${ay} C ${c1} ${ay}, ${c2} ${by}, ${tx} ${by}`;
  }
  const down = by >= ay;
  const sy = down ? source.y + sh : source.y;
  const ty = down ? target.y : target.y + th;
  const c1 = sy + (ty - sy) * 0.45;
  const c2 = sy + (ty - sy) * 0.55;
  return `M ${ax} ${sy} C ${ax} ${c1}, ${bx} ${c2}, ${bx} ${ty}`;
}

function kindLabel(kind: AggKind, tr: (k: string) => string): string {
  if (kind === "project") return tr("项目");
  if (kind === "subproject") return tr("任务组");
  if (kind === "room") return tr("群");
  return tr("工作流");
}

function nodeKindLabel(n: AggNode, tr: (k: string) => string): string {
  if (n.kind === "workflow" && n.taskKind) {
    const kind = taskKindLabel(n.taskKind);
    if (kind) return kind;
  }
  return kindLabel(n.kind, tr);
}

export function AggregateTopology(props: AggregateTopologyProps) {
  const {
    events,
    orgGroups = EMPTY_ORG_GROUPS,
    projectGroupOf,
    t,
    tr,
    onOpenProject,
    onOpenRoom,
    onSelectTask,
  } = props;
  const {
    hideRooms,
    hideProject,
    projectOrder = EMPTY_PROJECT_ORDER,
    roomNames,
  } = props;
  const nodes = React.useMemo(() => {
    const roomNameById = new Map<string, string>();
    const cachedRooms = getCachedRooms();
    if (cachedRooms?.rooms?.length) {
      for (const room of cachedRooms.rooms) {
        if (room.room_id && room.name) roomNameById.set(room.room_id, room.name);
      }
    }
    roomNames?.forEach((name, id) => {
      if (id && name) roomNameById.set(id, name);
    });
    return buildAggTree(
      events,
      orgGroups,
      projectGroupOf,
      hideRooms,
      projectOrder,
      hideProject,
      roomNameById,
    );
  }, [events, orgGroups, projectGroupOf, hideRooms, projectOrder, hideProject, roomNames]);
  const [expanded, setExpanded] = React.useState<Set<string>>(() => new Set());
  const {
    selectedId: selected,
    closingId,
    select: selectNode,
    clear: clearSelection,
  } = useTopologySelection();
  const [entering, setEntering] = React.useState<Set<string>>(new Set());
  const [wheelMode, setWheelMode] = useTopoWheelMode();
  const touchOnly = React.useMemo(() => {
    try {
      return Boolean(window.matchMedia?.("(hover: none) and (pointer: coarse)").matches);
    } catch {
      return false;
    }
  }, []);
  const hasFinePointer = React.useMemo(() => {
    try {
      const pointer = window.matchMedia?.("(any-pointer: fine)");
      if (pointer) return pointer.matches;
    } catch {
      /* matchMedia unavailable */
    }
    return !touchOnly;
  }, [touchOnly]);
  const prevVisibleRef = React.useRef<Set<string> | null>(null);
  const pendingFocusRef = React.useRef<string | null>(null);
  const [hoverId, setHoverId] = React.useState<string | null>(null);
  const [hoverEdgeId, setHoverEdgeId] = React.useState<string | null>(null);
  const [infoId, setInfoId] = React.useState<string | null>(null);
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
  const depMarkerId = "dep-" + React.useId().replace(/[^a-zA-Z0-9_-]/g, "");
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
    const update = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      // ResizeObserver reports layout, not state: keep the previous object
      // when the size is unchanged so React bails out instead of re-rendering.
      setCanvasBox((prev) => (prev && prev.w === w && prev.h === h ? prev : { w, h }));
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [nodes.size]);
  // Narrow rails get compact cards and a shallower default so sibling task
  // groups can sit in two columns instead of collapsing into one chain.
  // Vertical modes also take compact cards: two-line titles read better and
  // the narrower card fits more siblings per wrapped band (5 vs 3 at 836px),
  // which keeps the rooted tree much shorter.
  const vertical = canvasBox
    ? !isWideTopology(canvasBox.w, canvasBox.h, 720)
    : window.innerWidth < 900 || window.innerHeight > window.innerWidth * 1.05;
  const narrowRail = Boolean(canvasBox && canvasBox.w < 420);
  const compactCards = narrowRail || Boolean(canvasBox && vertical);
  const cardH = compactCards ? CARD_H_COMPACT : CARD_H;
  const cardWidths = compactCards
    ? (vertical && canvasBox && canvasBox.w >= 420 ? VERTICAL_CARD_W : CARD_W_COMPACT)
    : CARD_W;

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
    const maxDefaultDepth = rootCount > 12 ? 0 : narrowRail ? 1 : 2;
    nodes.forEach((n) => {
      if (depthOf(n.id) <= maxDefaultDepth || ancestorExpanded(n.id)) set.add(n.id);
    });
    return set;
  }, [nodes, expanded, narrowRail]);
  const dependencyEdges = React.useMemo(
    () => buildAggDependencyEdges(nodes, visible),
    [nodes, visible],
  );
  const fitAxis: GraphFitAxis = vertical ? "width" : "height";
  const minWrapWidth = compactCards ? CARD_W_COMPACT.workflow * 2 + 8 : 0;
  const layoutPad = compactCards ? PAD_COMPACT : PAD;
  const wrapWidth = canvasBox
    ? Math.max(cardWidths.project, minWrapWidth, Math.min(1160, canvasBox.w - layoutPad * 2))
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
      maxY = Math.max(maxY, p.y + cardH);
    });
    if (!Number.isFinite(minX) || !Number.isFinite(minY)) return null;
    const routePad = compactCards ? 6 : 32;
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
      out.push({ id, x: p.x, y: p.y, w: cardWidths[n.kind], h: cardH });
    });
    return out;
  }, [layout, nodes, cardWidths]);
  const routeById = React.useMemo(
    () => new Map(routeNodes.map((n) => [n.id, n])),
    [routeNodes],
  );
  // Vertical containment edges need band-aware routing: wrapped sibling rows
  // hang off a left rail and stacked leaf children use left stems, otherwise a
  // parent link drops through unrelated cards and the tree reads as a chain.
  const verticalRoutes = React.useMemo(() => {
    if (!vertical) return null;
    const boxes = new Map<string, AggRouteBox>();
    routeById.forEach((n, id) => boxes.set(id, { id, x: n.x, y: n.y, w: n.w ?? 0, h: n.h ?? 0 }));
    return planAggVerticalRoutes(layout.edges, boxes, {
      compact: compactCards,
      gap: compactCards ? 12 : 24,
      bandGap: compactCards ? 8 : 12,
    });
  }, [vertical, routeById, layout.edges, compactCards]);
  const routedEdges = React.useMemo(() => {
    const out: { edge: { from: string; to: string }; d: string }[] = [];
    layout.edges.forEach((edge) => {
      const ra = routeById.get(edge.from);
      const rb = routeById.get(edge.to);
      if (!ra || !rb) return;
      const gap = compactCards ? 12 : 24;
      const planned = verticalRoutes?.get(edge.from + "->" + edge.to);
      const points =
        planned ||
        routeAggBusEdge({ source: ra, target: rb, vertical, gap }) ||
        routeTopoEdge({
          source: ra,
          target: rb,
          nodes: routeNodes,
          nodeW: CARD_W.workflow,
          nodeH: cardH,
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
  }, [compactCards, layout, routeById, routeNodes, vertical, verticalRoutes]);
  const dependencyPaths = React.useMemo(() => {
    const out: { edge: (typeof dependencyEdges)[number]; d: string }[] = [];
    dependencyEdges.forEach((edge) => {
      const a = routeById.get(edge.from);
      const b = routeById.get(edge.to);
      if (!a || !b) return;
      out.push({ edge, d: dependencyCurve(a, b) });
    });
    return out;
  }, [dependencyEdges, routeById]);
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
    fitPadding: compactCards ? 4 : 24,
    // Touch-only layouts keep cards at least ~44px tall even in a large
    // portfolio overview; users can pan/pinch instead of getting tiny targets.
    minFitZoom: touchOnly ? 0.95 : 0,
  });
  const { fitTo, hasUserMoved, resetUserMoved } = viewport;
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
    const lastVisibleSize = lastVisibleSizeRef.current;
    // Expanding a node can make the subtree wider than the fitted view. Keep
    // the fitted overview in place until the user pans/zooms themselves,
    // otherwise the new columns are clipped off the right edge on narrow
    // canvases (e.g. a project root opening a two-column task-group band at
    // 390px). The first root expansion still refits even after a manual move.
    const visibleGrew =
      lastVisibleSize > 0 && visibleSize > lastVisibleSize &&
      (vertical ? (!hasUserMoved() || lastVisibleSize <= 1) : lastVisibleSize <= 1);
    if (
      !didInitialFitRef.current ||
      identityChanged ||
      visibleGrew ||
      ((sizeChanged || verticalChanged) && !hasUserMoved())
    ) {
      if (identityChanged) resetUserMoved();
      fitTo(visibleBounds, { interactive: false, axis: fitAxis });
      didInitialFitRef.current = true;
    }
    lastVerticalRef.current = vertical;
    lastCanvasSizeRef.current = size;
    fitIdentityRef.current = fitIdentity;
    lastVisibleSizeRef.current = visibleSize;
  }, [
    visibleBounds,
    vertical,
    fitAxis,
    canvasBox,
    canvasBox?.w,
    canvasBox?.h,
    fitTo,
    hasUserMoved,
    resetUserMoved,
    fitIdentity,
    visible.size,
  ]);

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
    if (n.kind === "workflow" && n.taskId && onSelectTask) {
      onSelectTask(n.taskId);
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
            viewport.pan.y + (selectedPos.y + cardH / 2) * viewport.zoom,
          nodeScreenHeight: cardH * viewport.zoom,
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
  const dependencyHint = tr("蓝色虚线箭头 = 任务依赖");
  const instruction = hideProject
    ? tr("任务组 → 房间 → 任务；单击展开；") + " " + dependencyHint
    : tr("项目 → 任务组 → 房间 → 任务；单击选中看信息，双击项目进项目页、其他节点看详情；▸ 展开子拓扑；") + " " + dependencyHint;
  const wheelZoom = wheelMode === "zoom";
  const wheelHelp = wheelZoom
    ? tr("鼠标滚轮：缩放；Ctrl/⌘+滚轮仍缩放；Shift+滚轮横向滚动")
    : tr("鼠标滚轮：纵向滚动；Ctrl/⌘+滚轮缩放；Shift+滚轮横向滚动");
  const trackpadHelp = tr("触控板：双指滑动平移；捏合缩放");
  const sharedHelp = tr("拖动空白处平移；触屏单指平移、双指捏合；键盘 +/− 缩放、方向键平移、F 适应画布、0 回到 100%");
  const browserWheelNote = tr("浏览器可能无法区分鼠标滚轮与触控板双指滑动；个别设备行为可能不同。");
  const legend = (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 10, fontSize: 10.5, color: t.textSecondary, flexWrap: "wrap" }}>
      <span>{tr("图例")}:</span>
      <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
        <span style={{ width: 18, height: 2, background: t.textSecondary, borderRadius: 2, opacity: 0.55 }} />{tr("包含")}
      </span>
      <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
        <span style={{ width: 18, height: 0, borderTop: "2px dashed #1677ff" }} />{tr("任务依赖")}
      </span>
      <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
        <span style={{ width: 18, height: 3, background: "#FF7F16", borderRadius: 2 }} />{tr("执行中")}
      </span>
      <span>{tr("节点左条 = 状态")}</span>
    </span>
  );
  const wheelZoomControl = (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
      <span style={{ fontSize: 10.5, color: t.textSecondary }}>{tr("鼠标滚轮缩放")}</span>
      <antd.Switch
        size="small"
        checked={wheelZoom}
        onChange={(checked: boolean) => setWheelMode(checked ? "zoom" : "scroll")}
        aria-label={tr("鼠标滚轮缩放")}
        title={wheelHelp}
      />
    </span>
  );
  const infoContent = (
    <div style={{ maxWidth: 360, fontSize: 11, lineHeight: 1.5, color: t.text }}>
      <div>{instruction}</div>
      <div style={{ marginTop: 6 }}>{legend}</div>
      {hasFinePointer ? <div style={{ marginTop: 6, color: t.textSecondary }}>{wheelHelp}</div> : null}
      <div style={{ marginTop: 6, color: t.textSecondary }}>{trackpadHelp}</div>
      <div style={{ marginTop: 6, color: t.textSecondary }}>{sharedHelp}</div>
      {hasFinePointer ? (
        <div style={{ marginTop: 6, fontSize: 10, color: t.textSecondary }}>{browserWheelNote}</div>
      ) : null}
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
          {(() => {
            const k = nodeKindLabel(selectedNode, tr);
            const s = statusOf(selectedNode).label;
            return k === s ? k : k + " · " + s;
          })()}
        </span>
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
      {selectedNode.assignedTo ||
      selectedNode.children.length > 0 ||
      (selectedNode.taskCount ?? 0) > 0 ||
      (selectedNode.dependsOn?.length ?? 0) > 0 ? (
        <div style={{ marginTop: 4, fontSize: 11, color: t.textSecondary }}>
          {[
            selectedNode.assignedTo ? tr("执行者") + ": " + shortActor(selectedNode.assignedTo) : "",
            selectedNode.children.length > 0 ? tr("下级") + ": " + selectedNode.children.length : "",
            selectedNode.taskCount ? tr("任务") + ": " + selectedNode.taskCount : "",
            selectedNode.dependsOn && selectedNode.dependsOn.length > 0
              ? tr("依赖") + ": " + selectedNode.dependsOn.length
              : "",
          ]
            .filter(Boolean)
            .join(" · ")}
        </div>
      ) : null}
    </div>
  ) : null;

  return (
    <div>
      <style>{TOPOLOGY_FLOW_STYLE + "html[data-wb-fx=\"off\"] .agg-node { transition: none !important; animation: none !important; } @media (prefers-reduced-motion: reduce) { .agg-breath { opacity: 0.9 } } .agg-canvas:focus-visible { outline: 2px solid var(--app-accent, #FF7F16); outline-offset: 2px; } .agg-node:focus-visible { outline: 2px solid var(--app-accent, #FF7F16); outline-offset: 2px; } @media (any-pointer: coarse) { .topo-zoom-btn, .agg-ctl { min-width: 44px; min-height: 44px; padding: 6px 8px; } .topo-popover button { min-width: 44px; min-height: 44px; padding: 6px 8px; } }"}</style>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6, flexWrap: "wrap" }}>
        {compactChrome ? null : (
          <span style={{ fontSize: 11.5, color: t.textSecondary }}>
            {instruction}
          </span>
        )}
        <span style={{ flex: 1 }} />
        {compactChrome ? null : legend}
        <TopologyZoomBar
          t={t}
          tr={tr}
          zoom={viewport.zoom}
          onZoomOut={() => viewport.zoomBy(1 / 1.25)}
          onZoomIn={() => viewport.zoomBy(1.25)}
          onFit={() => viewport.fitTo(visibleBounds, { axis: fitAxis })}
          onReset={() => viewport.reset()}
          variant="inline"
          resetLabel={tr("重置视图")}
        />
        {compactChrome && hasFinePointer ? wheelZoomControl : null}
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
          {hasFinePointer ? wheelZoomControl : null}
          <span style={{ fontSize: 10.5, color: t.textSecondary }}>
            {hasFinePointer
              ? `${wheelHelp} · ${trackpadHelp} · ${sharedHelp}`
              : `${trackpadHelp} · ${sharedHelp}`}
          </span>
        </div>
      )}
      <TopologyCanvasSurface
        canvasRef={contentRef}
        className="agg-canvas"
        ariaLabel={tr("工作流拓扑画布")}
        height={canvasH}
        borderColor={t.border}
        cardBg={t.cardBg}
        panning={viewport.panning}
        viewportBind={viewport.bind}
        onClick={onCanvasClick}
        onPointerLeave={() => {
          setHoverId(null);
          setHoverEdgeId(null);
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
            <defs>
              <marker
                id={depMarkerId}
                viewBox="0 0 6 6"
                markerWidth="6"
                markerHeight="6"
                refX="5.2"
                refY="3"
                orient="auto"
                markerUnits="strokeWidth"
              >
                <path d="M0,0 L6,3 L0,6 z" fill="#1677ff" />
              </marker>
            </defs>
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
                  width={(edgeHovered ? 2.2 : running ? 1.6 : 1.15) / Math.max(viewport.zoom, 0.01)}
                  opacity={edgeHovered ? 1 : dimmed ? 0.18 : running ? 0.78 : 0.55}
                  haloColor={dimmed || !running ? undefined : t.cardBg}
                  zoom={viewport.zoom}
                  onPointerEnter={(pt) => {
                    if (pt !== "touch") setHoverEdgeId(edgeKey);
                  }}
                  onPointerLeave={() => setHoverEdgeId((v) => (v === edgeKey ? null : v))}
                >
                  {running && !dimmed ? (
                    <TopologyFlow d={d} color={color} zoom={viewport.zoom} reduceMotion={reduceMotion} />
                  ) : null}
                </TopologyEdgePath>
              );
            })}
            {dependencyPaths.map(({ edge, d }) => (
              <TopologyEdgePath
                key={edge.id}
                edgeId={edge.id}
                d={d}
                stroke="#1677ff"
                width={1.25 / Math.max(viewport.zoom, 0.01)}
                dash="6 4"
                opacity={0.9}
                markerEnd={`url(#${depMarkerId})`}
                zoom={viewport.zoom}
              />
            ))}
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
              <AggregateNodeCard
                key={n.id}
                node={n}
                width={w}
                height={cardH}
                left={p.x}
                top={p.y}
                status={sm}
                kindLabel={nodeKindLabel(n, tr)}
                compact={compactCards}
                selected={isSel}
                hovered={isHover}
                entering={entering.has(n.id)}
                reduceMotion={reduceMotion}
                childrenVisible={childrenVisible}
                t={t}
                tr={tr}
                onActivate={() => clickNode(n)}
                onDoubleClick={() => dblNode(n)}
                onHover={(id) => setHoverId(id)}
                onFocusVisible={(el) => {
                  try {
                    if (!el.matches(":focus-visible")) return;
                  } catch {
                    return;
                  }
                  viewport.ensureContentBoxVisible({
                    minX: p.x,
                    minY: p.y,
                    maxX: p.x + w,
                    maxY: p.y + cardH,
                  }, 24);
                }}
              />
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
              <div style={{ color: t.textSecondary, marginTop: 2 }}>{nodeKindLabel(hn, tr)} · {hm.label}</div>
              {hn.assignedTo ? (
                <div style={{ color: t.textSecondary, marginTop: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {tr("执行者")}: {shortActor(hn.assignedTo)}
                </div>
              ) : null}
              {hn.children.length > 0 ? (
                <div style={{ color: t.textSecondary, marginTop: 1 }}>{tr("下级")}: {hn.children.length}</div>
              ) : null}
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
      </TopologyCanvasSurface>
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
              <span style={{ fontWeight: 600 }}>{nodeKindLabel(infoNode, tr)}</span>
              <span style={{ color: t.textSecondary }}>· {statusOf(infoNode).label}</span>
            </div>
            {infoNode.assignedTo ? (
              <div style={{ color: t.textSecondary }}>{tr("执行者")}: {shortActor(infoNode.assignedTo)}</div>
            ) : null}
            {infoNode.summary ? <div style={{ color: t.textSecondary }}>{tr("摘要")}: {infoNode.summary.slice(0, 260)}</div> : null}
            {infoNode.children.length > 0 ? (
              <div style={{ color: t.textSecondary }}>{tr("下级")}: {infoNode.children.length}</div>
            ) : null}
            {infoNode.children.length > 0 ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                {infoNode.children.slice(0, 12).map((cid) => {
                  const cn = nodes.get(cid);
                  if (!cn) return null;
                  return (
                    <div key={cid} style={{ display: "flex", alignItems: "center", gap: 6, overflow: "hidden" }}>
                      <span style={{ width: 6, height: 6, borderRadius: 3, background: statusOf(cn).color, flexShrink: 0 }} />
                      <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{cn.label}</span>
                      <span style={{ color: t.textSecondary, fontSize: 10.5 }}>{nodeKindLabel(cn, tr)}</span>
                    </div>
                  );
                })}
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
