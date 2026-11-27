// 拓扑三级视图（项目总图 / 子项目图 / 项目群）：窄屏 = 状态色点阵倒置树 +
// 信息卡；宽屏 = 节点卡详细拓扑；数据 = 现有 API 派生（topologyModel）。
// 真实 nodes/edges 存在时由 WorkflowBoard 走 DagTopo（本组件不接管）。
import type * as ReactNS from "react";
import type { WorkflowEvent } from "../api/domains/workflow";
import type { ThemeColors } from "../theme";
import { useWbViewport } from "../WbViewportContext";
import { statusMeta } from "./helpers";
import {
  buildGroupGraph,
  buildPortfolioGraph,
  buildProjectGraph,
  layoutGraph,
  type TopoGraph,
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
  /** P10：本上下文允许的层级（按钮只渲染允许项；项目页 B 面传 ["project","group"]
   * = 「项目总图」按钮不出现，反向导航只允许从总图面发起）。缺省 = 全三级。 */
  levels?: TopoLevel[];
};

type LevelDef = { id: TopoLevel; label: string };

function kindLabel(kind: TopoNode["kind"], tr: (k: string) => string): string {
  if (kind === "team") return tr("团队");
  if (kind === "project") return tr("项目");
  if (kind === "task") return tr("任务");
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

export function TopologyView(props: TopologyViewProps) {
  const { events, project, scope, t, tr, initialLevel, onSelectProject, onSelectTask, levels } = props;
  const { narrow } = useWbViewport();
  // 初值取 initialLevel（useState 仅首次渲染读取）；未传 = "portfolio"，行为不变。
  const [level, setLevel] = React.useState<TopoLevel>(initialLevel ?? "portfolio");
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [hoverId, setHoverId] = React.useState<string | null>(null);
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  // P3：朝向判定 = useWbViewport().narrow（viewport <800 = 恒纵向流）+ 本容器宽
  // <560 → 纵向流（beta9.30 560px 语义恢复）；否则 = 横向流（层自左而右流动，
  // TOPO-Q5 用户确认）。容器宽由 ResizeObserver 实测 containerRef（初值 0 =
  // 按纵向流处理 = 与现状零视觉跳变）。
  const [containerW, setContainerW] = React.useState(0);
  React.useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver((entries) => {
      for (const en of entries) setContainerW(Math.round(en.contentRect.width));
    });
    ro.observe(el);
    setContainerW(el.clientWidth);
    return () => ro.disconnect();
  }, []);
  const orientation: TopoOrientation =
    narrow || containerW < 560 ? "vertical-flow" : "horizontal-flow";

  // P10：levels prop 限制本上下文允许层级（按钮只渲染允许项）；缺省 = 全三级。
  const levelDefs: LevelDef[] = React.useMemo(() => {
    const all: LevelDef[] = [
      { id: "portfolio", label: tr("项目总图") },
      { id: "project", label: tr("子项目图") },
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
    if (effLevel === "project" && project) return buildProjectGraph(project);
    if (effLevel === "group") return buildGroupGraph(events);
    return buildPortfolioGraph(events);
  }, [effLevel, project, events]);

  const metrics = narrow
    ? { nodeW: 30, nodeH: 30, gapX: 20, gapY: 52 }
    : { nodeW: 172, nodeH: 80, gapX: 26, gapY: 88 };
  const layout = React.useMemo(
    () => layoutGraph(graph, metrics, orientation),
    [graph, narrow, orientation],
  );

  const byId = React.useMemo(() => {
    const m = new Map<string, TopoNode>();
    graph.nodes.forEach((n) => m.set(n.id, n));
    return m;
  }, [graph]);
  const selected = selectedId ? byId.get(selectedId) || null : null;
  const activeId = hoverId || selectedId;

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
  // beta9.48 T4（D2）：真实边型存在（依赖或执行）才渲染图例。
  const hasRealEdgeTypes =
    hasDepends || graph.edges.some((e) => e.kind === "executes");

  const onNodeClick = (n: TopoNode) => {
    setSelectedId(n.id);
    if (n.kind === "project" && n.projectId) {
      onSelectProject?.(n.projectId);
    }
    if (n.kind === "task" && n.taskId) {
      onSelectTask?.(n.taskId);
    }
  };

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
        border: "1px solid " + t.border,
        borderRadius: 10,
        background: t.popoverBg,
        padding: "10px 12px",
        marginTop: 10,
        fontSize: 12,
        color: t.text,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <span style={{ fontSize: 11, color: t.textSecondary }}>{kindLabel(selected.kind, tr)}</span>
        <strong style={{ fontSize: 13 }}>{selected.label}</strong>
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
      </div>
      {selected.sub ? <div style={{ color: t.textSecondary, marginTop: 2 }}>{selected.sub}</div> : null}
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
              onClick={() => { if (!disabled) { setLevel(lv.id); setSelectedId(null); } }}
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
          <span style={{ display: "inline-flex", alignItems: "center", gap: 3 }}>
            <span style={{ width: 14, borderTop: "2px solid #1677ff", display: "inline-block" }} />{tr("依赖")}
          </span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 3 }}>
            <span style={{ width: 14, borderTop: "2px solid var(--app-accent, #FF7F16)", display: "inline-block" }} />{tr("执行")}
          </span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 3 }}>
            <span style={{ width: 14, borderTop: "2px dashed " + t.border, display: "inline-block" }} />{tr("归属")}
          </span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 3 }}>
            <span style={{ width: 7, height: 7, borderRadius: 999, background: "#ff4d4f", display: "inline-block" }} />{tr("卡住")}
          </span>
        </span>
      ) : null}
    </div>
  );

  if (!graph.nodes.length) {
    return (
      <div style={{ color: t.textSecondary, fontSize: 12, padding: "12px 2px" }}>
        {tr("暂无拓扑数据——项目/任务登记后自动出现")}
      </div>
    );
  }

  // beta9.48 T4（D6）：0 任务项目 = 明确空态（图标 + 指引），不再是旧的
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

  const svgW = Math.max(layout.width, 40);
  const svgH = Math.max(layout.height, 40);
  const nodeW = metrics.nodeW;
  const nodeH = metrics.nodeH;
  const posById = new Map(layout.nodes.map((n) => [n.id, n]));

  return (
    <div>
      {header}
      <div
        ref={containerRef}
        style={{
          position: "relative",
          overflowX: "auto",
          overflowY: "hidden",
          border: "1px solid " + t.border,
          borderRadius: 10,
          background: t.cardBg,
          padding: narrow ? 8 : 14,
        }}
      >
        <div style={{ position: "relative", width: svgW, height: svgH, minWidth: "100%" }}>
          <svg
            width={svgW}
            height={svgH}
            style={{ position: "absolute", left: 0, top: 0, overflow: "visible", pointerEvents: "none" }}
          >
            {layout.edges.map((e) => {
              const a = posById.get(e.from);
              const b = posById.get(e.to);
              if (!a || !b) return null;
              // P3：边锚点随流向——纵向流 = from 底边中点 → to 顶边中点（现状）；
              // 横向流 = from 右边中点 → to 左边中点。
              const horizontalFlow = orientation === "horizontal-flow";
              const x1 = horizontalFlow ? a.x + nodeW : a.x + nodeW / 2;
              const y1 = horizontalFlow ? a.y + nodeH / 2 : a.y + nodeH;
              const x2 = horizontalFlow ? b.x : b.x + nodeW / 2;
              const y2 = horizontalFlow ? b.y + nodeH / 2 : b.y;
              const hot = activeId && (e.from === activeId || e.to === activeId);
              // beta9.48 T4（D2）：边三型（LangGraph Edge.conditional 三分对应）=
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
                      : t.border;
              const midX = (x1 + x2) / 2;
              const midY = (y1 + y2) / 2;
              return (
                <path
                  key={e.id}
                  d={
                    horizontalFlow
                      ? "M " + x1 + " " + y1 + " C " + midX + " " + y1 + ", " + midX + " " + y2 + ", " + x2 + " " + y2
                      : "M " + x1 + " " + y1 + " C " + x1 + " " + midY + ", " + x2 + " " + midY + ", " + x2 + " " + y2
                  }
                  fill="none"
                  stroke={stroke}
                  strokeWidth={e.kind === "depends" || e.kind === "executes" ? (hot ? 1.8 : 1.4) : hot ? 1.6 : 1}
                  strokeDasharray={e.kind === "belongs" ? "4 4" : "0"}
                  opacity={hot ? 1 : 0.6}
                />
              );
            })}
          </svg>
          {layout.nodes.map((n) => {
            const sm = statusMeta(n.status);
            const isSel = selectedId === n.id;
            const isHot = activeId === n.id;
            if (narrow) {
              const d = 18;
              // beta9.48 T4（D2）：激活态 = 主色描边（执行当前在哪）；卡住 =
              // 红色光环（dashboard 卡住节点原义）；选中态优先于两者。
              return (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => onNodeClick(n)}
                  onMouseEnter={() => setHoverId(n.id)}
                  onMouseLeave={() => setHoverId((v) => (v === n.id ? null : v))}
                  title={n.label + (n.stuck ? ("（" + tr("卡住") + "）") : "") + (n.active ? ("（" + tr("执行中") + "）") : "")}
                  style={{
                    position: "absolute",
                    left: n.x + (nodeW - d) / 2,
                    top: n.y + (nodeH - d) / 2,
                    width: d,
                    height: d,
                    borderRadius: 999,
                    background: sm.color,
                    border: isSel ? "2px solid " + t.text : n.active ? "2px solid var(--app-accent, #FF7F16)" : isHot ? "2px solid " + t.textSecondary : "2px solid transparent",
                    boxShadow: isSel ? "0 0 0 4px " + t.accentBg : n.stuck ? "0 0 0 3px rgba(255,77,79,0.4)" : "none",
                    padding: 0,
                    cursor: "pointer",
                  }}
                />
              );
            }
            return (
              <button
                key={n.id}
                type="button"
                onClick={() => onNodeClick(n)}
                onMouseEnter={() => setHoverId(n.id)}
                onMouseLeave={() => setHoverId((v) => (v === n.id ? null : v))}
                style={{
                  position: "absolute",
                  left: n.x,
                  top: n.y,
                  width: nodeW,
                  minHeight: nodeH,
                  textAlign: "left",
                  padding: "8px 10px",
                  borderRadius: 10,
                  border: "1px solid " + (isSel ? sm.color : n.active ? "var(--app-accent, #FF7F16)" : t.border),
                  borderLeft: "3px solid " + sm.color,
                  background: isSel ? t.accentBg : t.popoverBg,
                  color: t.text,
                  cursor: "pointer",
                  boxShadow: isHot || isSel ? "0 2px 8px rgba(0,0,0,0.10)" : "none",
                }}
              >
                {/* beta9.48 T4（D2）：卡住节点红点徽标（dashboard 原义）。 */}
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
                <div style={{ fontSize: 11, color: t.textSecondary }}>{kindLabel(n.kind, tr)}</div>
                <div style={{ fontSize: 12, fontWeight: 600, lineHeight: "16px", maxHeight: 32, overflow: "hidden" }}>{n.label}</div>
                {n.counts && n.counts.total > 0 ? (
                  <div style={{ fontSize: 11, color: t.textSecondary, marginTop: 2 }}>
                    {tr("任务")} {n.counts.total} · {tr("进行中")} {n.counts.running} · {tr("阻塞")} {n.counts.blocked} · {tr("完成")} {n.counts.done}
                  </div>
                ) : n.sub ? (
                  <div style={{ fontSize: 11, color: t.textSecondary, marginTop: 2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{n.sub}</div>
                ) : null}
                {/* beta9.49（指令②房间归属上图面）：任务房归属行——仅
                    kind="task" 且 mergeServiceTaskRows 注入了 room_id
                    （权威 /rooms 绑定 > metadata_json fallback）时渲染；
                    无数据 = 零变化（诚实空态语义同现有 sub 行）。 */}
                {n.kind === "task" && n.roomId ? (
                  <div
                    title={"⌂ " + (n.roomTitle || n.roomId)}
                    style={{ fontSize: 10.5, color: t.textSecondary, marginTop: 2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}
                  >
                    ⌂ {n.roomTitle || roomLocalName(n.roomId)}
                  </div>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>
      {infoCard}
      <div style={{ fontSize: 11, color: t.textSecondary, marginTop: 6 }}>
        {narrow ? tr("点击圆点查看该点：状态 / 计数 / 关系") : tr("点击节点卡片查看状态 / 计数 / 关系")}
      </div>
    </div>
  );
}
