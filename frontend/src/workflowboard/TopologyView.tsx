// 拓扑三级视图（项目总图 / 子项目图 / 项目群）：方向由画布比例决定，
// 点阵/卡片由容器尺寸 + zoom 语义决定；数据 = 现有 API 派生（topologyModel）。
// 真实 nodes/edges 存在时由 WorkflowBoard 走 DagTopo（本组件不接管）。
import type * as ReactNS from "react";
import type { WorkflowEvent } from "../api/domains/workflow";
import type { ThemeColors } from "../theme";
import { shortId, statusMeta } from "./helpers";
import type { GraphBounds, GraphFitAxis } from "./graphViewport";
import { useGraphViewport } from "./useGraphViewport";
import { useTopologySelection } from "./useTopologySelection";
import { useTopoWheelMode } from "./useTopoWheelMode";
import { buildRoundedPath } from "./topologyPath";
import { placeTopologyPopover } from "./topologyPopover";
import { routeTopoEdge } from "./topologyRouting";
import { TopologyFlow, TOPOLOGY_FLOW_STYLE } from "./TopologyFlow";
import { TopologyPopover } from "./TopologyPopover";
import { TopologyEdgePath } from "./TopologyEdge";
import { TopologyZoomBar } from "./TopologyZoomBar";
import { TopologyCanvasSurface } from "./TopologyCanvasSurface";
import {
  TOPOLOGY_DOT_VISUAL_SIZE,
  TOPOLOGY_FOCUS_CARD_METRICS,
  shiftTopologyLayout,
  topologyFocusCenterShift,
  topologyFocusDistances,
  topologyLayoutBounds,
  topologyMaxCrossForDetail,
  topologyMetrics,
  topologyNodeVisualBox,
} from "./topologyFocusLayout";
import { dotStatusGlyph } from "./topologyStatusGlyph";
import { isWideTopology, nextTopologyDetailMode } from "./topologyViewport";
import {
  buildGroupGraph,
  buildPortfolioGraph,
  buildProjectGraph,
  classifyStatus,
  layoutGraph,
  type TopoGraph,
  type TopoEdge,
  type TopoLevel,
  type TopoNode,
  type TopoOrientation,
} from "./topologyModel";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;


export type TopologyViewProps = {
  events: WorkflowEvent[];
  project?: WorkflowEvent | null;
  scope?: "all" | "team";
  /** 初始层级（缺省 "portfolio"；项目级承载面传 "project" 直入子项目图）。 */
  initialLevel?: TopoLevel;
  t: ThemeColors;
  tr: (key: string) => string;
  onSelectProject?: (runId: string) => void;
  onSelectTask?: (taskId: string) => void;
  /** 房间节点点击（Project room 聚合面）= 打开该房间。 */
  onSelectRoom?: (roomId: string) => void;
  /** P10：本上下文允许的层级（按钮只渲染允许项；项目页 B 面传 ["project","group"]
   * = 「项目总图」按钮不出现，反向导航只允许从总图面发起）。缺省 = 全三级。 */
  levels?: TopoLevel[];
  /** 项目节点单击是否展开内联拓扑（首页工作流页面 = true；项目页 group 面 = false，
   * 避免“项目群下面再出现工作流 DAG”的双图屎山）。 */
  expandProjects?: boolean;
  /** 画布空白点击清除节点选中（项目页同时关闭内联详情）。 */
  onClearSelection?: () => void;
};

type LevelDef = { id: TopoLevel; label: string };

function kindLabel(kind: TopoNode["kind"], tr: (k: string) => string): string {
  if (kind === "team") return tr("团队");
  if (kind === "project") return tr("项目");
  if (kind === "task") return tr("任务");
  if (kind === "room") return tr("房间");
  return tr("执行者");
}

/** beta9.49：Matrix 房间 id → 本地部分（`!room-name:server` → `room-name`；
 * 无前缀/无冒号 = 原样）。仅展示用（卡片房间行），寻址仍用原始值。 */
function roomLocalName(roomId: string): string {
  let s = roomId.trim();
  if (s.startsWith("!")) s = s.slice(1);
  const colon = s.indexOf(":");
  if (colon >= 0) s = s.slice(0, colon);
  return s || roomId;
}

/** Show the local part of a Matrix actor / executor id on compact cards. */
function actorDisplayName(id: string): string {
  let s = id.trim();
  if (s.startsWith("@")) s = s.slice(1);
  const colon = s.indexOf(":");
  if (colon > 0) s = s.slice(0, colon);
  return s || id;
}

const MORPH_BASE_DELAY_MS = 120;
const MORPH_WAVE_STEP_MS = 24;
const MORPH_WAVE_MAX_HOPS = 4;
const MORPH_DETAIL_EXTRA_MS = 240;

export function TopologyView(props: TopologyViewProps) {
  const { events, project, scope, t, tr, initialLevel, onSelectProject, onSelectTask, onSelectRoom, levels, expandProjects, onClearSelection } = props;
  // 初值取 initialLevel（useState 仅首次渲染读取）；未传 = "portfolio"，行为不变。
  const [level, setLevel] = React.useState<TopoLevel>(initialLevel ?? "portfolio");
  const {
    selectedId,
    closingId,
    select: selectNode,
    clear: clearSelection,
  } = useTopologySelection(onClearSelection);
  // beta9.112：项目节点单击 = 展开/收起该项目拓扑；双击 = 跳转项目页。
  const [expandedProjectId, setExpandedProjectId] = React.useState<string | null>(null);
  const [hoverId, setHoverId] = React.useState<string | null>(null);
  const [hoverEdgeId, setHoverEdgeId] = React.useState<string | null>(null);
  const [zoomMode, setZoomMode] = React.useState<"dot" | "card" | null>(null);
  const [focusCardId, setFocusCardId] = React.useState<string | null>(null);
  // Executor nodes/edges are detail, not part of the task DAG's default story.
  // Keep task cards' "执行者 · name" line as the compact representation and make
  // the full executor constellation an explicit opt-in.
  const [showExecutors, setShowExecutors] = React.useState(false);
  const [hiddenEdgeKinds, setHiddenEdgeKinds] = React.useState<{
    depends: boolean;
    executes: boolean;
    belongs: boolean;
  }>({ depends: false, executes: false, belongs: false });
  const [morphEdges, setMorphEdges] = React.useState<{ edge: TopoEdge; d: string }[] | null>(null);
  const [layoutShift, setLayoutShift] = React.useState({ x: 0, y: 0 });
  const [focusNodeId, setFocusNodeId] = React.useState<string | null>(null);
  const [morphing, setMorphing] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const nestedRef = React.useRef<HTMLDivElement | null>(null);
  const [wheelMode, setWheelMode] = useTopoWheelMode();
  // beta9.118：画布高度可调（拖底缘；localStorage 记忆）。固定高度后拖宽不再把图压扁。
  const [canvasH, setCanvasH] = React.useState<number>(() => {
    try {
      const saved = Number(window.localStorage.getItem("wb.topoCanvasH") || "");
      if (Number.isFinite(saved) && saved >= 220) return saved;
    } catch {
      /* localStorage 不可用：用默认高度 */
    }
    return 420;
  });
  const canvasHRef = React.useRef(canvasH);
  canvasHRef.current = canvasH;
  const startHResize = React.useCallback((ev: ReactNS.MouseEvent) => {
    ev.preventDefault();
    const startY = ev.clientY;
    const startH = canvasHRef.current;
    const move = (e: MouseEvent) => {
      const h = Math.min(960, Math.max(220, startH + (e.clientY - startY)));
      setCanvasH(Math.round(h));
    };
    const up = () => {
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", up);
      try {
        window.localStorage.setItem("wb.topoCanvasH", String(canvasHRef.current));
      } catch {
        /* 忽略持久化失败 */
      }
    };
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", up);
  }, []);
  // 方向由画布比例决定；点阵/卡片由尺寸 + zoom 语义决定，两者解耦。
  const [containerW, setContainerW] = React.useState(0);
  const sizeDense = containerW === 0 || containerW < 560;
  // The 304px rail cannot host a full 2D card graph: cards are 172px before
  // zoom, so even two columns overflow. Narrow canvases keep the dot layout
  // and use the single focus card below; the all-card tier is for wide views.
  const compact = sizeDense ? true : zoomMode ? zoomMode === "dot" : false;
  const prevCompactRef = React.useRef(compact);
  const orientation: TopoOrientation = isWideTopology(containerW, canvasH, 560)
    ? "horizontal-flow"
    : "vertical-flow";

  // P10：levels prop 限制本上下文允许层级（按钮只渲染允许项）；缺省 = 全三级。
  const levelDefs: LevelDef[] = React.useMemo(() => {
    const all: LevelDef[] = [
      { id: "portfolio", label: tr("项目总图") },
      { id: "project", label: tr("任务 DAG") },
      { id: "group", label: tr("项目群") },
    ];
    return levels ? all.filter((x) => levels.includes(x.id)) : all;
  }, [levels, tr]);

  // 当前 level 不在允许列表（levels prop 限制）时回落首个允许项（契约防御）。
  const effLevel: TopoLevel = (() => {
    const base: TopoLevel = level === "project" && !project ? "portfolio" : level;
    return levelDefs.some((l) => l.id === base) ? base : (levelDefs[0]?.id ?? base);
  })();
  const graph: TopoGraph = React.useMemo(() => {
    if (effLevel === "project" && project) {
      return buildProjectGraph(project, !compact && showExecutors);
    }
    if (effLevel === "group") return buildGroupGraph(events);
    return buildPortfolioGraph(events);
  }, [effLevel, project, events, compact, showExecutors]);
  const focusDistances = React.useMemo(
    () => topologyFocusDistances(graph.nodes, graph.edges, focusNodeId),
    [graph.nodes, graph.edges, focusNodeId],
  );
  React.useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver((entries) => {
      for (const en of entries) setContainerW(Math.round(en.contentRect.width));
    });
    ro.observe(el);
    setContainerW(el.clientWidth);
    return () => ro.disconnect();
  }, [graph.nodes.length, graph.edges.length]);

  const metrics = topologyMetrics(compact);
  // Dots fit both axes so a dense rail shows the complete DAG. Cards fit the
  // cross axis and let the flow axis scroll; users can still zoom/pan.
  const fitAxis: GraphFitAxis = compact
    ? "both"
    : orientation === "vertical-flow"
      ? "width"
      : "height";
  const maxCross = topologyMaxCrossForDetail(
    metrics,
    orientation,
    containerW,
    canvasH,
    compact,
  );
  const rawLayout = React.useMemo(
    () => layoutGraph(graph, metrics, orientation, maxCross),
    [graph, compact, orientation, maxCross],
  );
  // The semantic tier switch translates the new layout around the same focus
  // object the zoom gesture used (node centre when over a node, otherwise the
  // pointer point). The camera pan does not change at the switch.
  const layout = React.useMemo(
    () => shiftTopologyLayout(rawLayout, layoutShift, metrics),
    [rawLayout, layoutShift, metrics],
  );
  const bounds = React.useMemo<GraphBounds | null>(() => {
    if (!layout.nodes.length) return null;
    // Outer gutters are part of the routed DAG (see topologyRouting.ts), so
    // fit bounds must include them instead of clipping those detours.
    return topologyLayoutBounds(layout, metrics);
  }, [layout, metrics]);
  // Object focus for zoom gestures: a pointer/pinch midpoint over a node
  // pivots at that node's centre, so the node the user is looking at cannot
  // slide while the wheel/pinch changes scale. Empty-space zooms keep the raw
  // pointer/midpoint pivot. Locks the node for the gesture so a shrinking dot
  // does not hand focus to a neighbour between wheel events.
  const zoomLayoutRef = React.useRef(layout);
  zoomLayoutRef.current = layout;
  const zoomCompactRef = React.useRef(compact);
  zoomCompactRef.current = compact;
  const focusCardIdRef = React.useRef<string | null>(null);
  focusCardIdRef.current = focusCardId;
  const zoomFocusLockRef = React.useRef<{
    nodeId: string;
    pointer: { x: number; y: number };
    ts: number;
  } | null>(null);
  const resolveZoomAnchor = React.useCallback(
    (
      pointer: { x: number; y: number },
      _gesture: "wheel" | "pinch",
      viewportNow: { zoom: number; pan: { x: number; y: number } },
    ) => {
      const now = performance.now();
      const currentCompact = zoomCompactRef.current;
      const currentMetrics = topologyMetrics(currentCompact);
      const nodes = zoomLayoutRef.current.nodes;
      const locked = zoomFocusLockRef.current;
      if (
        locked &&
        now - locked.ts < 1200 &&
        Math.hypot(pointer.x - locked.pointer.x, pointer.y - locked.pointer.y) < 10
      ) {
        const node = nodes.find((n) => n.id === locked.nodeId);
        if (node) {
          locked.ts = now;
          return {
            x: viewportNow.pan.x + (node.x + currentMetrics.nodeW / 2) * viewportNow.zoom,
            y: viewportNow.pan.y + (node.y + currentMetrics.nodeH / 2) * viewportNow.zoom,
          };
        }
        zoomFocusLockRef.current = null;
      }
      const focusedId = focusCardIdRef.current;
      if (focusedId) {
        const focusedNode = nodes.find((n) => n.id === focusedId);
        if (focusedNode) {
          const fw = TOPOLOGY_FOCUS_CARD_METRICS.nodeW;
          const fh = TOPOLOGY_FOCUS_CARD_METRICS.nodeH;
          const fx = focusedNode.x + (currentMetrics.nodeW - fw) / 2;
          const fy = focusedNode.y + (currentMetrics.nodeH - fh) / 2;
          const fwup = (pointer.x - viewportNow.pan.x) / viewportNow.zoom;
          const fyup = (pointer.y - viewportNow.pan.y) / viewportNow.zoom;
          const fmargin = 6 / Math.max(viewportNow.zoom, 0.01);
          if (
            fwup >= fx - fmargin &&
            fwup <= fx + fw + fmargin &&
            fyup >= fy - fmargin &&
            fyup <= fy + fh + fmargin
          ) {
            zoomFocusLockRef.current = { nodeId: focusedId, pointer: { ...pointer }, ts: now };
            return {
              x: viewportNow.pan.x + (focusedNode.x + currentMetrics.nodeW / 2) * viewportNow.zoom,
              y: viewportNow.pan.y + (focusedNode.y + currentMetrics.nodeH / 2) * viewportNow.zoom,
            };
          }
        }
      }
      const world = {
        x: (pointer.x - viewportNow.pan.x) / viewportNow.zoom,
        y: (pointer.y - viewportNow.pan.y) / viewportNow.zoom,
      };
      const margin = 6 / Math.max(viewportNow.zoom, 0.01);
      let best: { id: string; distance: number } | null = null;
      for (const node of nodes) {
        const box = topologyNodeVisualBox(node, currentCompact, currentMetrics);
        const cx = box.x + box.w / 2;
        const cy = box.y + box.h / 2;
        if (
          world.x >= box.x - margin &&
          world.x <= box.x + box.w + margin &&
          world.y >= box.y - margin &&
          world.y <= box.y + box.h + margin
        ) {
          const distance = Math.hypot(world.x - cx, world.y - cy);
          if (!best || distance < best.distance) best = { id: node.id, distance };
        }
      }
      if (!best) {
        zoomFocusLockRef.current = null;
        return null;
      }
      zoomFocusLockRef.current = { nodeId: best.id, pointer: { ...pointer }, ts: now };
      const node = nodes.find((n) => n.id === best!.id)!;
      return {
        x: viewportNow.pan.x + (node.x + currentMetrics.nodeW / 2) * viewportNow.zoom,
        y: viewportNow.pan.y + (node.y + currentMetrics.nodeH / 2) * viewportNow.zoom,
      };
    },
    [],
  );
  const viewport = useGraphViewport({
    viewportRef: containerRef,
    attachKey: `${layout.width}:${layout.height}:${graph.nodes.length}:${graph.edges.length}`,
    getFitBounds: () => bounds,
    onEscape: clearSelection,
    wheelMode,
    resolveZoomAnchor,
  });
  const viewportLiveRef = React.useRef(viewport);
  viewportLiveRef.current = viewport;
  React.useEffect(() => {
    setZoomMode(null);
    setHoverEdgeId(null);
    setLayoutShift({ x: 0, y: 0 });
    setFocusNodeId(null);
    setFocusCardId(null);
  }, [effLevel, project?.runId]);
  React.useEffect(() => {
    if (!sizeDense) return;
    // Entering the narrow rail must not retain a prior wide-card translation
    // or focus wave.
    setLayoutShift({ x: 0, y: 0 });
    setFocusNodeId(null);
    setMorphing(false);
  }, [sizeDense]);
  // Narrow rail focus+context: never re-layout all nodes into cards. Above the
  // compact->card threshold one focused node expands in place; the focused
  // node's centre stays fixed and the other nodes remain dots. This keeps the
  // useful semantic zoom without the one-card-per-row collapse.
  React.useEffect(() => {
    if (containerW <= 0 || !sizeDense) {
      setFocusCardId(null);
      return;
    }
    const currentMode = focusCardId ? "card" : "dot";
    const next = nextTopologyDetailMode(currentMode, viewport.zoom, true);
    if (next === "dot") {
      setFocusCardId(null);
      return;
    }
    if (!next && !focusCardId) return;
    const ids = new Set(layout.nodes.map((n) => n.id));
    let target: string | null =
      hoverId && ids.has(hoverId) ? hoverId : null;
    const now = performance.now();
    const locked = zoomFocusLockRef.current;
    if (!target && locked && now - locked.ts < 1200 && ids.has(locked.nodeId)) {
      target = locked.nodeId;
    }
    const anchor = viewport.lastZoomAnchorRef.current;
    if (
      !target &&
      anchor &&
      now - anchor.ts < 900 &&
      anchor.source !== "center"
    ) {
      const ax = (anchor.x - viewport.pan.x) / Math.max(viewport.zoom, 0.01);
      const ay = (anchor.y - viewport.pan.y) / Math.max(viewport.zoom, 0.01);
      let best = Infinity;
      for (const n of layout.nodes) {
        const d = Math.hypot(
          n.x + metrics.nodeW / 2 - ax,
          n.y + metrics.nodeH / 2 - ay,
        );
        if (d < best) {
          best = d;
          target = n.id;
        }
      }
    }
    if (!target && selectedId && ids.has(selectedId)) target = selectedId;
    if (!target) {
      const cx = (containerW / 2 - viewport.pan.x) / Math.max(viewport.zoom, 0.01);
      const cy = (canvasH / 2 - viewport.pan.y) / Math.max(viewport.zoom, 0.01);
      let best = Infinity;
      for (const n of layout.nodes) {
        const d = Math.hypot(
          n.x + metrics.nodeW / 2 - cx,
          n.y + metrics.nodeH / 2 - cy,
        );
        if (d < best) {
          best = d;
          target = n.id;
        }
      }
    }
    if (target !== focusCardId) setFocusCardId(target);
  }, [
    containerW,
    sizeDense,
    viewport.zoom,
    viewport.pan.x,
    viewport.pan.y,
    viewport.lastZoomAnchorRef,
    hoverId,
    selectedId,
    focusCardId,
    layout.nodes,
    metrics.nodeW,
    metrics.nodeH,
    canvasH,
  ]);

  React.useEffect(() => {
    if (!morphing) return;
    const id = window.setTimeout(() => setMorphing(false), 760);
    return () => window.clearTimeout(id);
  }, [morphing]);

  // Semantic tier switch is object-centric, not content-centric:
  // wheel/pinch may pivot at a focused node centre (resolveZoomAnchor); the
  // semantic switch keeps that same node centre and expands the card in place.
  // Preserving the pointer's local fraction would move the card centre by up
  // to half a card width (measured ~40px on a 172px card) when the cursor is
  // off-centre, which is seen as the focused node jumping sideways. Empty-space
  // focus stays pointer-anchored until the switch, then uses the nearest node
  // centre as the reflow origin.
  React.useEffect(() => {
    // Narrow canvases use the focus-card effect; this tier switch only owns
    // the all-card layouts of wide canvases.
    if (containerW <= 0 || sizeDense) return;
    const next = nextTopologyDetailMode(
      compact ? "dot" : "card",
      viewport.zoom,
      sizeDense,
    );
    if (!next) return;
    const targetCompact = next === "dot";
    const targetMetrics = topologyMetrics(targetCompact);
    let targetGraph = graph;
    if (effLevel === "project" && project) {
      targetGraph = buildProjectGraph(project, !targetCompact && showExecutors);
    }
    const targetLayout = layoutGraph(
      targetGraph,
      targetMetrics,
      orientation,
      topologyMaxCrossForDetail(
        targetMetrics,
        orientation,
        containerW,
        canvasH,
        targetCompact,
      ),
    );
    if (!targetLayout.nodes.length) return;

    const now = performance.now();
    const zoomAnchor = viewport.lastZoomAnchorRef.current;
    // Real pointer/pinch focus wins over a possibly far-away selection. Button
    // and keyboard zoom have a synthetic centre anchor, so selection still
    // wins there.
    const recentPointerFocus = Boolean(
      zoomAnchor &&
        now - zoomAnchor.ts < 900 &&
        (zoomAnchor.source === "pointer" ||
          zoomAnchor.source === "pinch" ||
          zoomAnchor.source === "node"),
    );
    let focusWorld: { x: number; y: number } | null = null;
    let preferredNodeId: string | null = null;

    if (recentPointerFocus && zoomAnchor) {
      focusWorld = {
        x: (zoomAnchor.x - viewport.pan.x) / viewport.zoom,
        y: (zoomAnchor.y - viewport.pan.y) / viewport.zoom,
      };
    } else {
      let activeId = selectedId || hoverId || null;
      let activeNode = activeId
        ? layout.nodes.find((n) => n.id === activeId)
        : undefined;
      if (activeNode) {
        const sx = viewport.pan.x + (activeNode.x + metrics.nodeW / 2) * viewport.zoom;
        const sy = viewport.pan.y + (activeNode.y + metrics.nodeH / 2) * viewport.zoom;
        if (sx < -24 || sx > containerW + 24 || sy < -24 || sy > canvasH + 24) {
          activeNode = undefined;
          activeId = null;
        }
      }
      if (activeNode) {
        preferredNodeId = activeNode.id;
        focusWorld = {
          x: activeNode.x + metrics.nodeW / 2,
          y: activeNode.y + metrics.nodeH / 2,
        };
      } else {
        focusWorld = {
          x: (containerW / 2 - viewport.pan.x) / viewport.zoom,
          y: (canvasH / 2 - viewport.pan.y) / viewport.zoom,
        };
      }
    }
    if (!focusWorld) return;

    // Pick the node whose centre is nearest the focus point. This handles both
    // an off-centre pointer inside a node and pointer-empty-space focus without
    // inventing a per-node content anchor.
    let anchorId = preferredNodeId;
    let anchorNode = anchorId
      ? layout.nodes.find((n) => n.id === anchorId)
      : undefined;
    if (!anchorNode) {
      let best = Infinity;
      for (const candidate of layout.nodes) {
        const d = Math.hypot(
          candidate.x + metrics.nodeW / 2 - focusWorld.x,
          candidate.y + metrics.nodeH / 2 - focusWorld.y,
        );
        if (d < best) {
          best = d;
          anchorNode = candidate;
          anchorId = candidate.id;
        }
      }
    }
    if (!anchorNode) return;
    const oldCx = anchorNode.x + metrics.nodeW / 2;
    const oldCy = anchorNode.y + metrics.nodeH / 2;

    // If an executor node disappears in compact mode, anchor the nearest
    // remaining target node at the same world centre instead of giving up.
    let targetFocusId = anchorId;
    let targetFocus = targetLayout.nodes.find((n) => n.id === anchorId);
    if (!targetFocus) {
      let best = Infinity;
      for (const candidate of targetLayout.nodes) {
        const d = Math.hypot(
          candidate.x + targetMetrics.nodeW / 2 - oldCx,
          candidate.y + targetMetrics.nodeH / 2 - oldCy,
        );
        if (d < best) {
          best = d;
          targetFocus = candidate;
          targetFocusId = candidate.id;
        }
      }
    }
    if (!targetFocus || !targetFocusId) return;
    setLayoutShift(
      topologyFocusCenterShift(
        { x: oldCx, y: oldCy },
        {
          x: targetFocus.x + targetMetrics.nodeW / 2,
          y: targetFocus.y + targetMetrics.nodeH / 2,
        },
      ),
    );
    setFocusNodeId(targetFocusId);
    setMorphing(true);
    setZoomMode(next);
  }, [
    compact,
    containerW,
    sizeDense,
    viewport.zoom,
    viewport.pan.x,
    viewport.pan.y,
    layout,
    metrics,
    orientation,
    canvasH,
    selectedId,
    hoverId,
    showExecutors,
    effLevel,
    project,
    graph,
  ]);
  const fitIdentity = React.useMemo(() => {
    if (effLevel === "project" && project) {
      // Executor nodes/edges appear only in card detail; keep the fit identity
      // stable across dot↔card so a zoom-triggered semantic switch does not
      // bounce the viewport back through the auto-fit path.
      const nodeIds = graph.nodes
        .filter((n) => n.kind !== "executor")
        .map((n) => n.id)
        .join("|");
      const edgeIds = graph.edges
        .filter((e) => e.kind !== "executes")
        .map((e) => e.id)
        .join("|");
      return `${effLevel}:${project.runId}:${nodeIds}:${edgeIds}`;
    }
    return `${effLevel}:${project?.runId ?? ""}:${graph.nodes.length}:${graph.edges.length}:${graph.nodes.map((n) => n.id).join("|")}`;
  }, [effLevel, project, graph]);
  const didInitialFitRef = React.useRef(false);
  const lastOrientationRef = React.useRef<string | null>(null);
  const lastCanvasSizeRef = React.useRef<{ w: number; h: number } | null>(null);
  const fitIdentityRef = React.useRef<string | null>(null);
  React.useLayoutEffect(() => {
    const el = containerRef.current;
    if (
      !el ||
      !bounds ||
      el.clientWidth <= 0 ||
      el.clientHeight <= 0 ||
      containerW <= 0
    ) {
      if (!el || !bounds || containerW <= 0) didInitialFitRef.current = false;
      return;
    }
    const size = { w: el.clientWidth, h: el.clientHeight };
    const lastSize = lastCanvasSizeRef.current;
    const sizeChanged = !lastSize || lastSize.w !== size.w || lastSize.h !== size.h;
    const orientationChanged = lastOrientationRef.current !== orientation;
    const identityChanged = fitIdentityRef.current !== fitIdentity;
    if (
      !didInitialFitRef.current ||
      identityChanged ||
      ((sizeChanged || orientationChanged) && !viewport.hasUserMoved())
    ) {
      if (identityChanged) viewport.resetUserMoved();
      viewport.fitTo(bounds, { interactive: false, axis: fitAxis });
      didInitialFitRef.current = true;
    }
    lastOrientationRef.current = orientation;
    lastCanvasSizeRef.current = size;
    fitIdentityRef.current = fitIdentity;
  }, [bounds, orientation, fitAxis, viewport, containerW, canvasH, fitIdentity]);

  const byId = React.useMemo(() => {
    const m = new Map<string, TopoNode>();
    graph.nodes.forEach((n) => m.set(n.id, n));
    return m;
  }, [graph]);
  const selected = selectedId ? byId.get(selectedId) || null : null;
  const activeId = hoverId || selectedId;
  const linkedIds = React.useMemo(() => {
    if (!activeId) return null;
    const ids = new Set<string>([activeId]);
    graph.edges.forEach((e) => {
      if (e.from === activeId) ids.add(e.to);
      if (e.to === activeId) ids.add(e.from);
    });
    return ids;
  }, [activeId, graph]);

  const relations = React.useMemo(() => {
    if (!selected) return { parents: [] as TopoNode[], children: [] as TopoNode[] };
    const parents: TopoNode[] = [];
    const children: TopoNode[] = [];
    graph.edges.forEach((e) => {
      if (e.to === selected.id) {
        const p = byId.get(e.from);
        if (p) parents.push(p);
      }
      if (e.from === selected.id) {
        const c = byId.get(e.to);
        if (c) children.push(c);
      }
    });
    return { parents, children };
  }, [selected, graph, byId]);

  const hasDepends = graph.edges.some((e) => e.kind === "depends");
  const hasExecutes = graph.edges.some((e) => e.kind === "executes");
  const hasBelongs = graph.edges.some((e) => e.kind === "belongs");
  // beta9.48 T4：真实边型存在（依赖或执行）才渲染图例。
  const hasRealEdgeTypes = hasDepends || hasExecutes;

  const onNodeClick = (n: TopoNode) => {
    // 再次点击已选中节点 = 取消选择（用户要求）。
    if (selectedId === n.id) {
      clearSelection();
      if (n.kind === "project" && expandedProjectId === n.projectId) setExpandedProjectId(null);
      return;
    }
    selectNode(n.id);
    if (n.kind === "project" && n.projectId) {
      const projectId = n.projectId;
      if (expandProjects) {
        // 首页工作流页面：单击 = 展开/收起项目拓扑；双击 = 跳转项目页。
        setExpandedProjectId((prev) => (prev === projectId ? null : projectId));
      } else {
        // 项目页 group 面：不再内联展开（避免双图），单击 = 下钻项目。
        onSelectProject?.(n.projectId);
      }
      return;
    }
    if (n.kind === "task" && n.taskId) {
      onSelectTask?.(n.taskId);
    }
    if (n.kind === "room" && n.roomId) {
      onSelectRoom?.(n.roomId);
    }
  };

  React.useEffect(() => {
    if (!expandProjects || !expandedProjectId) return;
    const root = nestedRef.current;
    if (!root) return;
    const raf = requestAnimationFrame(() => {
      root.scrollIntoView({ block: "nearest" });
      const first = root.querySelector<HTMLButtonElement>(".topo-node");
      (first || root).focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(raf);
  }, [expandProjects, expandedProjectId]);

  const chip = (label: string, value: number, color: string) => (
    <span
      key={label}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 4,
        padding: "1px 8px",
        borderRadius: 999,
        border: "1px solid " + t.border,
        fontSize: 11,
        lineHeight: "18px",
        color: t.textSecondary,
        whiteSpace: "nowrap",
      }}
    >
      <span style={{ width: 7, height: 7, borderRadius: 999, background: color, display: "inline-block" }} />
      {label} {value}
    </span>
  );

  const infoCard = selected ? (
    <div
      style={{
        border: "none",
        borderRadius: 10,
        background: "transparent",
        padding: "10px 12px",
        marginTop: 0,
        fontSize: 12,
        color: t.text,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <span style={{ fontSize: 11, color: t.textSecondary }}>{kindLabel(selected.kind, tr)}</span>
        <strong title={selected.label} style={{ fontSize: 13 }}>
          {selected.kind === "executor" ? actorDisplayName(selected.label) : selected.label}
        </strong>
        <span
          style={{
            fontSize: 11,
            padding: "0 8px",
            borderRadius: 999,
            color: "#fff",
            background: statusMeta(selected.status).color,
          }}
        >
          {statusMeta(selected.status).label}
        </span>
        <button
          type="button"
          onClick={() => clearSelection()}
          aria-label={tr("关闭")}
          title={tr("关闭")}
          style={{
            marginLeft: "auto",
            border: "none",
            background: "transparent",
            color: t.textSecondary,
            cursor: "pointer",
            fontSize: 16,
            lineHeight: "18px",
            padding: "0 2px",
          }}
        >
          ×
        </button>
      </div>
      {selected.sub ? (
        <div style={{ color: t.textSecondary, marginTop: 2 }}>
          {selected.kind === "task" ? "ID " : ""}
          {selected.sub}
        </div>
      ) : null}
      {selected.kind === "task" && selected.assignedTo ? (
        <div title={selected.assignedTo} style={{ color: t.textSecondary, marginTop: 2 }}>
          {tr("执行者")}：{actorDisplayName(selected.assignedTo)}
        </div>
      ) : null}
      {selected.roomId ? (
        <div title={selected.roomId} style={{ color: t.textSecondary, marginTop: 2 }}>
          {tr("房间")}：{selected.roomTitle || roomLocalName(selected.roomId)}
        </div>
      ) : null}
      {selected.counts && selected.counts.total > 0 ? (
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
          {chip(tr("进行中"), selected.counts.running, "#1677ff")}
          {chip(tr("阻塞"), selected.counts.blocked, "#ff4d4f")}
          {chip(tr("完成"), selected.counts.done, "#52c41a")}
          {chip(tr("待办"), selected.counts.planned, "#8c8c8c")}
        </div>
      ) : null}
      {relations.parents.length || relations.children.length ? (
        <div style={{ marginTop: 6, color: t.textSecondary, lineHeight: "20px" }}>
          {relations.parents.length ? <div>{tr("所属")}：{relations.parents.map((p) => p.label).join("、")}</div> : null}
          {relations.children.length ? (
            <div>
              {tr("包含")} {relations.children.length} {tr("项")}：
              {relations.children.slice(0, 6).map((c) => c.label).join("、")}
              {relations.children.length > 6 ? " …" : ""}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  ) : null;

  const canToggleExecutors =
    effLevel === "project" &&
    Boolean(project && (project.taskDetails || []).some((td) => td.assigned_to));
  const toggleEdgeKind = (kind: "depends" | "executes" | "belongs") => {
    setHiddenEdgeKinds((prev) => ({ ...prev, [kind]: !prev[kind] }));
  };
  const legendBtn = (kind: "depends" | "executes" | "belongs", label: string, sample: ReactNS.ReactNode) => {
    const hidden = hiddenEdgeKinds[kind];
    return (
      <button
        type="button"
        aria-pressed={!hidden}
        onClick={() => toggleEdgeKind(kind)}
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 3,
          border: "none",
          background: "transparent",
          padding: 0,
          cursor: "pointer",
          fontSize: 11,
          color: t.textSecondary,
          opacity: hidden ? 0.45 : 1,
          textDecoration: hidden ? "line-through" : "none",
        }}
      >
        {sample}
        {label}
      </button>
    );
  };

  const header = (
    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
      <div style={{ display: "inline-flex", border: "1px solid " + t.border, borderRadius: 8, overflow: "hidden" }}>
        {levelDefs.map((lv) => {
          const active = effLevel === lv.id;
          const disabled = lv.id === "project" && !project;
          return (
            <button
              key={lv.id}
              type="button"
              disabled={disabled}
              onClick={() => { if (!disabled) { setLevel(lv.id); clearSelection(); } }}
              style={{
                padding: "5px 12px",
                fontSize: 12,
                border: "none",
                cursor: disabled ? "not-allowed" : "pointer",
                background: active ? t.accentBg : "transparent",
                color: disabled ? t.textSecondary : active ? t.text : t.textSecondary,
                fontWeight: active ? 600 : 400,
              }}
            >
              {lv.label}
            </button>
          );
        })}
      </div>
      <span style={{ fontSize: 11, color: t.textSecondary }}>
        {scope === "team" ? tr("团队范围（ACL）") : tr("全部可见（ACL）")}
        {" · "}
        {graph.nodes.length} {tr("节点")} / {graph.edges.length} {tr("关系")}
      </span>
      {!hasDepends ? (
        <span style={{ fontSize: 11, color: t.textSecondary, border: "1px dashed " + t.border, borderRadius: 999, padding: "0 8px" }}>
          {tr("归属视图（非依赖关系）")}
        </span>
      ) : null}
      {/* beta9.48 T4（D2）：图例 = 边三型 + 卡住红点（仅在依赖/执行边真实存在时
          渲染，纯归属视图不挂图例 = 不误导）。 */}
      {hasRealEdgeTypes ? (
        <span style={{ display: "inline-flex", alignItems: "center", gap: 10, fontSize: 11, color: t.textSecondary }}>
          {hasDepends
            ? legendBtn(
                "depends",
                tr("依赖"),
                <span style={{ width: 14, borderTop: "2px solid #1677ff", display: "inline-block" }} />,
              )
            : null}
          {hasBelongs
            ? legendBtn(
                "belongs",
                tr("归属"),
                <span style={{ width: 14, borderTop: "2px dashed " + t.textSecondary, display: "inline-block" }} />,
              )
            : null}
          <span style={{ display: "inline-flex", alignItems: "center", gap: 3 }}>
            <span style={{ width: 7, height: 7, borderRadius: 999, background: "#ff4d4f", display: "inline-block" }} />{tr("卡住")}
          </span>
        </span>
      ) : null}
    </div>
  );

  const svgW = Math.max(layout.width, 40);
  const svgH = Math.max(layout.height, 40);
  const nodeW = metrics.nodeW;
  const nodeH = metrics.nodeH;
  const posById = React.useMemo(
    () => new Map(layout.nodes.map((n) => [n.id, n])),
    [layout],
  );
  // Routing uses the visible node border, not the compact 30px slot. This is
  // the same box the DOM-based transition feeds into the router, so endpoints
  // no longer snap by 3px when the transition ends.
  const routeNodes = React.useMemo(
    () =>
      layout.nodes.map((n) => {
        const focusedCard = compact && n.id === focusCardId;
        if (focusedCard) {
          return {
            ...n,
            x: n.x + (metrics.nodeW - TOPOLOGY_FOCUS_CARD_METRICS.nodeW) / 2,
            y: n.y + (metrics.nodeH - TOPOLOGY_FOCUS_CARD_METRICS.nodeH) / 2,
            w: TOPOLOGY_FOCUS_CARD_METRICS.nodeW,
            h: TOPOLOGY_FOCUS_CARD_METRICS.nodeH,
          };
        }
        const box = topologyNodeVisualBox(n, compact, metrics);
        return { ...n, x: box.x, y: box.y, w: box.w, h: box.h };
      }),
    [layout, compact, metrics, focusCardId],
  );
  const routeById = React.useMemo(
    () => new Map(routeNodes.map((n) => [n.id, n])),
    [routeNodes],
  );
  const selectedPos = selected ? posById.get(selected.id) : null;
  const popoverPlacement =
    selected && selectedPos
      ? placeTopologyPopover({
          nodeScreenX: viewport.pan.x + (selectedPos.x + nodeW / 2) * viewport.zoom,
          nodeScreenY: viewport.pan.y + (selectedPos.y + nodeH / 2) * viewport.zoom,
          nodeScreenHeight: nodeH * viewport.zoom,
          canvasW: containerW || 304,
          canvasH,
        })
      : null;
  const visibleEdges = React.useMemo(
    () => layout.edges.filter((e) => !hiddenEdgeKinds[e.kind]),
    [layout, hiddenEdgeKinds],
  );
  const orderedEdges = React.useMemo(() => {
    const edgeRank = { belongs: 0, executes: 1, depends: 2 } as const;
    return [...visibleEdges].sort(
      (a, b) => edgeRank[a.kind] - edgeRank[b.kind],
    );
  }, [visibleEdges]);
  // Give multi-edge nodes separate ports along their side. Without ports, every
  // outgoing line leaves the same pixel and three+ edges read as one thick
  // smear even when their mid lanes differ.
  const edgePorts = React.useMemo(() => {
    const ports = new Map<string, { sourceOffset: number; targetOffset: number }>();
    const groups = new Map<string, TopoEdge[]>();
    const add = (side: "source" | "target") => {
      groups.clear();
      for (const e of orderedEdges) {
        const nodeId = side === "source" ? e.from : e.to;
        const list = groups.get(nodeId) || [];
        list.push(e);
        groups.set(nodeId, list);
      }
      for (const [nodeId, edges] of groups) {
        if (edges.length < 2) continue;
        const node = routeById.get(nodeId);
        if (!node) continue;
        const cross = (e: TopoEdge) => {
          const other = routeById.get(side === "source" ? e.to : e.from);
          if (!other) return 0;
          const ow = other.w ?? nodeW;
          const oh = other.h ?? nodeH;
          return orientation === "horizontal-flow"
            ? other.y + oh / 2
            : other.x + ow / 2;
        };
        const sorted = [...edges].sort((a, b) => cross(a) - cross(b));
        const spread = compact
          ? 6
          : orientation === "horizontal-flow"
            ? Math.max(8, Math.min(24, nodeH / 2 - 12))
            : Math.max(8, Math.min(40, nodeW / 2 - 24));
        sorted.forEach((e, i) => {
          const offset =
            sorted.length <= 1 ? 0 : (i / (sorted.length - 1) - 0.5) * 2 * spread;
          const cur = ports.get(e.id) || { sourceOffset: 0, targetOffset: 0 };
          if (side === "source") cur.sourceOffset = offset;
          else cur.targetOffset = offset;
          ports.set(e.id, cur);
        });
      }
    };
    add("source");
    add("target");
    return ports;
  }, [compact, nodeH, nodeW, orderedEdges, orientation, routeById]);
  const routedEdges = React.useMemo(() => {
    const out: { edge: TopoEdge; d: string }[] = [];
    orderedEdges.forEach((e, edgeIndex) => {
      const a = routeById.get(e.from);
      const b = routeById.get(e.to);
      if (!a || !b) return;
      const laneBias = e.kind === "belongs" ? -9 : e.kind === "executes" ? 9 : 0;
      const port = edgePorts.get(e.id);
      const laneStep = compact ? 2 : 4;
      const points = routeTopoEdge({
        source: a,
        target: b,
        nodes: routeNodes,
        nodeW: compact ? TOPOLOGY_DOT_VISUAL_SIZE : nodeW,
        nodeH: compact ? TOPOLOGY_DOT_VISUAL_SIZE : nodeH,
        gapX: metrics.gapX,
        gapY: metrics.gapY,
        orientation,
        compact,
        laneOffset: laneBias + ((edgeIndex % 7) - 3) * laneStep,
        layoutWidth: layout.width,
        layoutHeight: layout.height,
        sourceOffset: port?.sourceOffset ?? 0,
        targetOffset: port?.targetOffset ?? 0,
      });
      out.push({ edge: e, d: buildRoundedPath(points, compact ? 8 : 12) });
    });
    return out;
  }, [
    compact,
    edgePorts,
    layout,
    metrics.gapX,
    metrics.gapY,
    nodeH,
    nodeW,
    orderedEdges,
    orientation,
    posById,
    routeNodes,
    routeById,
  ]);
  // A zoom-driven card↔dot switch can remove executor edges while the
  // pointer is still over one; ignore a stale hover instead of dimming all edges.
  const activeHoverEdgeId =
    hoverEdgeId && routedEdges.some(({ edge }) => edge.id === hoverEdgeId)
      ? hoverEdgeId
      : null;
  // During a semantic mode flip, node boxes are CSS-transitioning. Re-route
  // edges each frame from the real DOM boxes so endpoints and obstacles follow
  // the moving nodes instead of snapping to the new layout on frame one.
  React.useEffect(() => {
    if (prevCompactRef.current === compact) {
      prevCompactRef.current = compact;
      return;
    }
    prevCompactRef.current = compact;
    let reduced = false;
    try {
      reduced = Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
    } catch {
      reduced = false;
    }
    if (reduced) {
      setMorphEdges(null);
      return;
    }
    let raf = 0;
    const started = performance.now();
    const duration = 560;
    // Node elements are stable across the compact/card switch (keyed React
    // children), so collect them once instead of querying the canvas every
    // frame. Only geometry is re-read while CSS animates.
    const domById = new Map<string, HTMLElement>();
    containerRef.current?.querySelectorAll<HTMLElement>("[data-node-id]").forEach((el) => {
      const id = el.getAttribute("data-node-id");
      if (id) domById.set(id, el);
    });
    const tick = () => {
      const canvas = containerRef.current;
      if (!canvas) {
        setMorphEdges(null);
        return;
      }
      const cr = canvas.getBoundingClientRect();
      const live = viewportLiveRef.current;
      const liveNodes = layout.nodes.map((n) => {
        const el = domById.get(n.id);
        if (!el) return { ...n, w: metrics.nodeW, h: metrics.nodeH };
        const r = el.getBoundingClientRect();
        const x = (r.left - (cr.left + canvas.clientLeft) - live.pan.x) / live.zoom;
        const y = (r.top - (cr.top + canvas.clientTop) - live.pan.y) / live.zoom;
        return {
          ...n,
          x,
          y,
          w: r.width / live.zoom,
          h: r.height / live.zoom,
        };
      });
      const byId = new Map(liveNodes.map((n) => [n.id, n]));
      const next: { edge: TopoEdge; d: string }[] = [];
      orderedEdges.forEach((e, edgeIndex) => {
        const a = byId.get(e.from);
        const b = byId.get(e.to);
        if (!a || !b) return;
        const laneBias = e.kind === "belongs" ? -9 : e.kind === "executes" ? 9 : 0;
        const port = edgePorts.get(e.id);
        const laneStep = compact ? 2 : 4;
        const points = routeTopoEdge({
          source: a,
          target: b,
          nodes: liveNodes,
          nodeW: metrics.nodeW,
          nodeH: metrics.nodeH,
          gapX: metrics.gapX,
          gapY: metrics.gapY,
          orientation,
          compact,
          laneOffset: laneBias + ((edgeIndex % 7) - 3) * laneStep,
          layoutWidth: layout.width,
          layoutHeight: layout.height,
          sourceOffset: port?.sourceOffset ?? 0,
          targetOffset: port?.targetOffset ?? 0,
        });
        next.push({ edge: e, d: buildRoundedPath(points, compact ? 8 : 12) });
      });
      setMorphEdges(next);
      if (performance.now() - started < duration) {
        raf = requestAnimationFrame(tick);
      } else {
        raf = 0;
        setMorphEdges(null);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      setMorphEdges(null);
    };
  }, [compact]);


  // Hook-order guard: all hooks must stay above these empty-state returns.
  if (!graph.nodes.length) {
    return (
      <div style={{ color: t.textSecondary, fontSize: 12, padding: "12px 2px" }}>
        {tr("暂无拓扑数据——项目/任务登记后自动出现")}
      </div>
    );
  }

  // beta9.48 T4：0 任务项目 = 明确空态（图标 + 指引），不再是旧的
  // 「1 个孤点 / 1 条线」（用户原话「这么小一条给谁看啊」= 本空态的靶子）。
  const onlyProjectRoot =
    graph.nodes.length === 1 &&
    graph.nodes[0].kind === "project" &&
    graph.edges.length === 0;
  if (onlyProjectRoot) {
    return (
      <div style={{ color: t.textSecondary, fontSize: 12, padding: "16px 2px", textAlign: "center" }}>
        <div style={{ fontSize: 22, opacity: 0.45, marginBottom: 6 }}>⛓</div>
        {tr("该项目还没有任务")}
        <div style={{ fontSize: 11, marginTop: 4 }}>
          {tr("服务域任务行 / DAG 节点登记后自动出现")}
        </div>
      </div>
    );
  }

  const edgeList = morphEdges ?? routedEdges;
  const renderEdges = activeHoverEdgeId
    ? [
        ...edgeList.filter(({ edge }) => edge.id !== activeHoverEdgeId),
        ...edgeList.filter(({ edge }) => edge.id === activeHoverEdgeId),
      ]
    : edgeList;
  const onCanvasClick = (e: ReactNS.MouseEvent<HTMLDivElement>) => {
    const target = e.target as Element | null;
    if (!target || target.closest("button, .topo-controls, .topo-popover")) return;
    clearSelection();
  };

  return (
    <div>
      <style>{
        TOPOLOGY_FLOW_STYLE +
        ".topo-node { transition: left 260ms cubic-bezier(0.2,0.8,0.2,1), top 260ms cubic-bezier(0.2,0.8,0.2,1), width 260ms cubic-bezier(0.2,0.8,0.2,1), height 260ms cubic-bezier(0.2,0.8,0.2,1), border-radius 240ms ease, background-color 180ms ease, border-color 180ms ease, box-shadow 180ms ease; }" +
        ".topo-node-detail { transition: opacity 140ms ease 70ms, transform 140ms ease 70ms; }" +
        ".topo-node-glyph { transition: opacity 110ms ease; }" +
        "@media (pointer: coarse) { .topo-dot { position: absolute; } .topo-dot::after { content: ''; position: absolute; inset: -16px; border-radius: inherit; } }" +
        "@media (prefers-reduced-motion: reduce) { .topo-node, .topo-node-detail, .topo-node-glyph { transition: none !important; } }"
      }</style>
      {header}
      <TopologyCanvasSurface
        canvasRef={containerRef}
        className="topo-canvas"
        ariaLabel={tr("工作流拓扑画布")}
        height={canvasH}
        borderColor={t.border}
        cardBg={t.cardBg}
        panning={viewport.panning}
        viewportBind={viewport.bind}
        onClick={onCanvasClick}
        dataDetail={compact ? "dot" : "card"}
        dataOrientation={orientation}
      >
        <div
          className="topo-controls"
          style={{
            position: "absolute",
            top: 6,
            right: 8,
            zIndex: 5,
            display: "inline-flex",
            gap: 4,
            alignItems: "center",
            background: t.popoverBg,
            border: "1px solid " + t.border,
            borderRadius: 8,
            padding: "2px 4px",
          }}
        >
          {!compact && canToggleExecutors ? (
            <button
              type="button"
              aria-pressed={showExecutors}
              onClick={() => setShowExecutors((v) => !v)}
              title={tr("显示执行者节点与执行关系")}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
                border: `1px solid ${showExecutors ? "var(--app-accent, #FF7F16)" : "transparent"}`,
                background: showExecutors ? t.accentBg : "transparent",
                color: showExecutors ? t.text : t.textSecondary,
                borderRadius: 6,
                padding: "2px 6px",
                fontSize: 11,
                cursor: "pointer",
                whiteSpace: "nowrap",
              }}
            >
              <span style={{ width: 12, borderTop: "2px solid var(--app-accent, #FF7F16)", display: "inline-block" }} />
              {tr("执行者")}
            </button>
          ) : null}
          <TopologyZoomBar
            t={t}
            tr={tr}
            zoom={viewport.zoom}
            onZoomOut={() => viewport.zoomBy(1 / 1.2)}
            onZoomIn={() => viewport.zoomBy(1.2)}
            onFit={() => viewport.fitTo(bounds, { axis: fitAxis })}
            onReset={() => {
              setLayoutShift({ x: 0, y: 0 });
              setFocusNodeId(null);
              viewport.reset();
            }}
            variant="overlay"
          />
        </div>
        <div style={{ position: "relative", width: "100%", height: "100%" }}>
        <div
          style={{
            position: "relative",
            width: svgW,
            height: svgH,
            minWidth: "100%",
            transform: "translate(" + viewport.pan.x + "px, " + viewport.pan.y + "px) scale(" + viewport.zoom + ")",
            transformOrigin: "0 0",
          }}
        >
          <svg
            width={svgW}
            height={svgH}
            style={{ position: "absolute", left: 0, top: 0, overflow: "visible", pointerEvents: "none" }}
          >
            {/* 小箭头只给有方向的依赖边；执行/归属靠线型区分，避免箭头噪声。 */}
            <defs>
              <marker id="topo-arrow-depends" viewBox="0 0 8 8" refX="8" refY="4" markerWidth={3.6 / Math.max(viewport.zoom, 0.25)} markerHeight={3.6 / Math.max(viewport.zoom, 0.25)} markerUnits="userSpaceOnUse" orient="auto-start-reverse">
                <path d="M 0 0 L 8 4 L 0 8 z" fill="#1677ff" />
              </marker>
            </defs>
            {renderEdges.map(({ edge: e, d }) => {
              const edgeHovered = activeHoverEdgeId === e.id;
              const nodeHot = Boolean(activeId) && (e.from === activeId || e.to === activeId);
              const hot = nodeHot || edgeHovered;
              const dimmed =
                (Boolean(activeId) && !nodeHot) ||
                (Boolean(activeHoverEdgeId) && !edgeHovered);
              const sourceNode = byId.get(e.from);
              const targetNode = byId.get(e.to);
              const flow =
                (e.kind === "depends" &&
                  classifyStatus(targetNode?.status) === "running" &&
                  classifyStatus(sourceNode?.status) === "done") ||
                (e.kind === "executes" && classifyStatus(sourceNode?.status) === "running") ||
                (e.kind === "belongs" &&
                  sourceNode?.kind === "project" &&
                  classifyStatus(targetNode?.status) === "running");
              const showFlow = flow && !dimmed;
              // beta9.48 T4：边三型（LangGraph Edge.conditional 三分对应）=
              // depends 实线蓝（依赖）/ executes 实线主色（任务→执行者）/
              // belongs 灰虚线（归属）；hover 高亮语义不变。
              const stroke =
                e.kind === "depends"
                  ? "#1677ff"
                  : e.kind === "executes"
                    ? hot
                      ? t.text
                      : "var(--app-accent, #FF7F16)"
                    : hot
                      ? t.text
                      : t.textSecondary;
              const markerId =
                e.kind === "depends" ? "url(#topo-arrow-depends)" : undefined;
              const flowStroke = e.kind === "belongs" ? "#1677ff" : stroke;
              return (
                <TopologyEdgePath
                  key={e.id}
                  edgeId={e.id}
                  d={d}
                  stroke={stroke}
                  width={
                    edgeHovered
                      ? Math.max(2.2, e.kind === "belongs" ? 1.8 : 2.2)
                      : e.kind === "depends" || e.kind === "executes"
                        ? hot
                          ? 1.8
                          : 1.4
                        : hot
                          ? 1.6
                          : 1
                  }
                  dash={e.kind === "belongs" ? "4 4" : "0"}
                  markerEnd={markerId}
                  opacity={
                    edgeHovered
                      ? 1
                      : dimmed
                        ? 0.18
                        : hot
                          ? 1
                          : e.kind === "belongs"
                            ? 0.42
                            : e.kind === "executes"
                              ? 0.68
                              : 0.74
                  }
                  haloColor={e.kind === "belongs" || dimmed ? undefined : t.cardBg}
                  onPointerEnter={(pt) => {
                    if (pt !== "touch") setHoverEdgeId(e.id);
                  }}
                  onPointerLeave={() => setHoverEdgeId((v) => (v === e.id ? null : v))}
                >
                  {showFlow ? (
                    <TopologyFlow d={d} color={flowStroke} hot={Boolean(hot)} />
                  ) : null}
                </TopologyEdgePath>
              );
            })}
          </svg>
          {layout.nodes.map((n) => {
            const sm = statusMeta(n.status);
            const isSel = selectedId === n.id;
            const isHot = activeId === n.id;
            const dimmed = Boolean(activeId) && !linkedIds?.has(n.id);
            const focusDistance = focusDistances.get(n.id) ?? 0;
            const nodeDelay =
              !focusNodeId || n.id === focusNodeId
                ? 0
                : MORPH_BASE_DELAY_MS +
                  Math.min(focusDistance, MORPH_WAVE_MAX_HOPS) * MORPH_WAVE_STEP_MS;
            const cardSub =
              n.kind === "task" && n.assignedTo
                ? tr("执行者") + " · " + actorDisplayName(n.assignedTo)
                : n.kind === "task" && n.sub
                  ? shortId(n.sub, 10)
                  : n.sub;
            const displayLabel = n.kind === "executor" ? actorDisplayName(n.label) : n.label;
            const compactShape = n.kind === "project" ? 6 : n.kind === "executor" ? 4 : 999;
            const nodeTitle = [
              n.label,
              n.kind === "task" && n.sub ? "ID " + n.sub : "",
              n.assignedTo ? tr("执行者") + ": " + n.assignedTo : "",
              n.roomId ? tr("房间") + ": " + (n.roomTitle || n.roomId) : "",
            ]
              .filter(Boolean)
              .join("\n");
            const focusBox = {
              minX: n.x,
              minY: n.y,
              maxX: n.x + nodeW,
              maxY: n.y + nodeH,
            };
            const onNodeFocus = (e: ReactNS.FocusEvent<HTMLButtonElement>) => {
              try {
                if (!e.currentTarget.matches(":focus-visible")) return;
              } catch {
                return;
              }
              viewport.ensureContentBoxVisible(focusBox, 24);
            };
            const dotD = TOPOLOGY_DOT_VISUAL_SIZE;
            const focusedCard = compact && n.id === focusCardId;
            const isCard = !compact || focusedCard;
            const visualW = focusedCard
              ? TOPOLOGY_FOCUS_CARD_METRICS.nodeW
              : compact
                ? dotD
                : nodeW;
            const visualH = focusedCard
              ? TOPOLOGY_FOCUS_CARD_METRICS.nodeH
              : compact
                ? dotD
                : nodeH;
            return (
              <button
                key={n.id}
                data-node-id={n.id}
                type="button"
                className={
                  "topo-node" +
                  (compact && !focusedCard ? " topo-dot" : "") +
                  (focusedCard ? " topo-focus-card" : "")
                }
                aria-label={`${n.label} · ${kindLabel(n.kind, tr)} · ${sm.label}`}
                onClick={() => onNodeClick(n)}
                onDoubleClick={() => {
                  if (n.kind === "project" && n.projectId) onSelectProject?.(n.projectId);
                }}
                onMouseEnter={() => setHoverId(n.id)}
                onMouseLeave={() => setHoverId((v) => (v === n.id ? null : v))}
                onFocus={onNodeFocus}
                title={
                  nodeTitle +
                  (n.stuck ? "（" + tr("卡住") + "）" : "") +
                  (n.active ? "（" + tr("执行中") + "）" : "")
                }
                style={{
                  position: "absolute",
                  // A dot is centered in its 30px slot; the card is top-left at
                  // the slot. Both are the same DOM node, so CSS can interpolate
                  // position, size, radius, border and background on mode flips.
                  left: compact
                    ? n.x +
                      (nodeW - (focusedCard ? TOPOLOGY_FOCUS_CARD_METRICS.nodeW : dotD)) / 2
                    : n.x,
                  top: compact
                    ? n.y +
                      (nodeH - (focusedCard ? TOPOLOGY_FOCUS_CARD_METRICS.nodeH : dotD)) / 2
                    : n.y,
                  width: visualW,
                  height: visualH,
                  minWidth: 0,
                  minHeight: 0,
                  padding: 0,
                  boxSizing: "border-box",
                  overflow: "hidden",
                  textAlign: "left",
                  borderRadius: isCard ? 10 : compactShape,
                  display: "block",
                  background: isCard ? (isSel ? t.accentBg : t.popoverBg) : sm.color,
                  border: isCard
                    ? `1px solid ${isSel ? sm.color : n.active ? "var(--app-accent, #FF7F16)" : t.border}`
                    : `2px solid ${
                        isSel ? t.text : n.active ? "var(--app-accent, #FF7F16)" : isHot ? t.textSecondary : "transparent"
                      }`,
                  borderLeft: isCard ? "3px solid " + sm.color : undefined,
                  boxShadow: isCard
                    ? isHot || isSel
                      ? "0 2px 8px rgba(0,0,0,0.10)"
                      : n.active
                        ? "0 0 0 2px rgba(255,127,22,0.18)"
                        : "none"
                    : isSel
                      ? "0 0 0 4px " + t.accentBg
                      : n.stuck
                        ? "0 0 0 3px rgba(255,77,79,0.4)"
                        : n.active
                          ? "0 0 0 3px rgba(255,127,22,0.22)"
                          : "none",
                  opacity: dimmed ? 0.35 : 1,
                  // Focus node expands immediately; context nodes reflow after
                  // a short beat so the user's eye is not dragged everywhere.
                  transitionDelay: morphing && !focusedCard ? `${nodeDelay}ms` : undefined,
                  cursor: "pointer",
                  zIndex: focusedCard ? 3 : isSel || isHot ? 2 : 1,
                }}
              >
                {/* Dot-only state glyph: fades out as the card body arrives. */}
                <span
                  className="topo-node-glyph"
                  aria-hidden={isCard}
                  style={{
                    position: "absolute",
                    inset: 0,
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "#fff",
                    fontSize: 11,
                    fontWeight: 700,
                    lineHeight: 1,
                    opacity: isCard ? 0 : 0.95,
                    transitionDelay: morphing
                      ? compact
                        ? `${
                            n.id === focusNodeId
                              ? 70
                              : nodeDelay + MORPH_DETAIL_EXTRA_MS
                          }ms`
                        : "0ms"
                      : undefined,
                    pointerEvents: "none",
                  }}
                >
                  {n.kind === "task" ? dotStatusGlyph(n.status) : null}
                </span>
                {/* Card body is always mounted; geometry expands first and
                    information fades in after the node has a card-sized shape. */}
                <div
                  className="topo-node-detail"
                  aria-hidden={!isCard}
                  style={{
                    position: "absolute",
                    inset: 0,
                    padding: "8px 10px",
                    opacity: isCard ? 1 : 0,
                    transform: isCard ? "translateY(0)" : "translateY(2px)",
                    pointerEvents: isCard ? "auto" : "none",
                    transitionDelay: morphing
                      ? compact
                        ? "0ms"
                        : `${
                            n.id === focusNodeId
                              ? 70
                              : nodeDelay + MORPH_DETAIL_EXTRA_MS
                          }ms`
                      : undefined,
                    overflow: "hidden",
                  }}
                >
                  {n.stuck ? (
                    <span
                      title={tr("卡住")}
                      style={{
                        position: "absolute",
                        top: 6,
                        right: 6,
                        width: 8,
                        height: 8,
                        borderRadius: 999,
                        background: "#ff4d4f",
                        border: "1px solid " + t.cardBg,
                      }}
                    />
                  ) : null}
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 4 }}>
                    <span style={{ fontSize: 11, color: t.textSecondary }}>{kindLabel(n.kind, tr)}</span>
                    <span style={{ fontSize: 10, color: sm.color }}>{sm.label}</span>
                  </div>
                  <div style={{ fontSize: 12, fontWeight: 600, lineHeight: "16px", maxHeight: 32, overflow: "hidden" }}>{displayLabel}</div>
                  {n.counts && n.counts.total > 0 ? (
                    <div style={{ fontSize: 11, color: t.textSecondary, marginTop: 2 }}>
                      {tr("任务")} {n.counts.total} · {tr("进行中")} {n.counts.running} · {tr("阻塞")} {n.counts.blocked} · {tr("完成")} {n.counts.done}
                    </div>
                  ) : cardSub ? (
                    <div style={{ fontSize: 11, color: t.textSecondary, marginTop: 2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{cardSub}</div>
                  ) : null}
                  {n.kind === "task" && n.roomTitle ? (
                    <div
                      title={"⌂ " + n.roomTitle}
                      style={{ fontSize: 10.5, color: t.textSecondary, marginTop: 2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}
                    >
                      ⌂ {n.roomTitle}
                    </div>
                  ) : null}
                </div>
              </button>
            );
          })}
        </div>
        </div>
        {selected && popoverPlacement ? (
          <TopologyPopover
            key={selected.id}
            placement={popoverPlacement}
            closing={closingId === selected.id}
            label={selected.label}
            surface={t.popoverBg}
            borderColor={t.border}
          >
            {infoCard}
          </TopologyPopover>
        ) : null}
      </TopologyCanvasSurface>
      <div
        onMouseDown={startHResize}
        title={tr("拖动调整高度")}
        style={{
          height: 6,
          marginTop: 6,
          cursor: "ns-resize",
          borderRadius: 3,
          background: t.border,
          opacity: 0.7,
        }}
      />
      {expandProjects && expandedProjectId
        ? (() => {
            const ev = (events || []).find((e) => e.runId === expandedProjectId);
            if (!ev) return null;
            return (
              <div
                ref={nestedRef}
                tabIndex={-1}
                className="wb-topo-expand"
                style={{
                  marginTop: 10,
                  border: "1px solid " + t.border,
                  borderRadius: 10,
                  padding: 10,
                  background: t.cardBg,
                }}
              >
                <div style={{ fontSize: 11.5, color: t.textSecondary, marginBottom: 8 }}>
                  {tr("当前项目拓扑")} · {ev.title || ev.runId}
                </div>
                <TopologyView
                  events={[ev]}
                  project={ev}
                  initialLevel="project"
                  levels={["project"]}
                  t={t}
                  tr={tr}
                  onSelectTask={onSelectTask}
                />
              </div>
            );
          })()
        : null}
      <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
        <span style={{ fontSize: 11, color: t.textSecondary }}>
          {compact && !focusCardId ? tr("点击圆点查看该点：状态 / 计数 / 关系") : tr("点击节点卡片查看状态 / 计数 / 关系")}
        </span>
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
            fontSize: 10,
            color: t.textSecondary,
            padding: "1px 5px",
          }}
        >
          {tr(wheelMode === "zoom" ? "滚轮缩放" : "触控板平移")}
        </button>
      </div>
    </div>
  );
}
