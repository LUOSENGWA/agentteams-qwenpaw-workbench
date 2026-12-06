import type * as ReactNS from "react";
import { useT } from "../i18n";
import {
  layoutProjectDag as layoutDag,
  type DagOrientation,
} from "../lib/workflowDagLayout";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;

// ── 项目任务 DAG（移植 dashboard src/lib/project-dag + project-dag-svg，
// 适配插件数据面：workflow API 的 nodes[].dependsOn → 边；无 `next`
// 字段 → ready 走本地推导。算法与 dashboard 同源——拓扑视图观感一致）──

/** 插件 workflow 节点（api.ts WorkflowNode 的 DAG 投影）。
 * 补 subagent/task——Controller
 * workflow_run nodes 自带执行者字段，此前投影丢弃（节点只有名字，
 * 看不出谁在跑）。 */
interface WfNodeInput {
  id?: string;
  name?: string;
  status?: string;
  dependsOn?: string[];
  subagent?: string;
  task?: string;
}

interface DagNode {
  id: string;
  title: string;
  status: string;
  ready: boolean;
  /** 执行者（subagent 短名；无则不渲染第二行）。 */
  subagent?: string;
  /** 0-based 依赖深度（分层布局用）。 */
  layer: number;
}

interface DagEdge {
  source: string;
  target: string;
}

interface ProjectDag {
  nodes: DagNode[];
  edges: DagEdge[];
  /** 依赖了本项目之外 id 的边来源（展示用，不阻塞 ready 推导）。 */
  externalDeps: string[];
}

/** 节点状态 → 看板状态空间（revision 保留自身状态；
 * cancelled 独立态——此前折入 blocked 是状态映射
 * 不一致缺陷（报告：cancelled 任务显示成 blocked）。 */
const WORKFLOW_STATUS_MAP: Record<string, string> = {
  pending: "pending",
  planned: "pending",
  delegated: "assigned",
  assigned: "assigned",
  "in-progress": "in_progress",
  in_progress: "in_progress",
  submitted: "in_progress",
  completed: "completed",
  done: "completed",
  failed: "failed",
  error: "failed",
  revision: "revision",
  blocked: "blocked",
  cancelled: "cancelled",
  canceled: "cancelled",
  unknown: "unknown",
};

/** 终态集合（ready 推导排除——终态节点不再画「就绪」青虚线框）。 */
const DAG_TERMINAL_STATUSES = new Set([
  "completed",
  "failed",
  "revision",
  "blocked",
  "cancelled",
]);

/**
 * 从 workflow nodes（dependsOn 建边）构建 ProjectDag + 迭代分层
 * （layer = max(依赖 layer)+1；无依赖=0；pass 上限防环死循环）。
 * ready = 本项目内依赖全 completed 且自身非终态（无 controller `next`
 * 字段时的本地推导，与 dashboard 回退路径同语义）。
 */
export function buildWorkflowDag(nodes: WfNodeInput[]): ProjectDag {
  const valid = nodes.filter((n) => typeof n.id === "string" && n.id.trim() !== "");
  const byId = new Map<string, WfNodeInput>(valid.map((n) => [String(n.id), n]));

  const edges: DagEdge[] = [];
  const externalDeps = new Set<string>();
  for (const n of valid) {
    const deps = (n.dependsOn || []).filter(
      (d): d is string => typeof d === "string" && d.trim() !== "",
    );
    for (const dep of deps) {
      if (byId.has(dep)) edges.push({ source: dep, target: String(n.id) });
      else externalDeps.add(dep);
    }
  }

  const layerOf = new Map<string, number>();
  const maxPasses = valid.length + 1;
  for (let pass = 0; pass < maxPasses; pass++) {
    let changed = false;
    for (const n of valid) {
      const id = String(n.id);
      const deps = (n.dependsOn || []).filter(
        (d): d is string => typeof d === "string" && byId.has(d),
      );
      if (deps.length === 0) {
        if (layerOf.get(id) !== 0) {
          layerOf.set(id, 0);
          changed = true;
        }
        continue;
      }
      let maxDep = -1;
      for (const d of deps) {
        const l = layerOf.get(d);
        if (l === undefined) {
          maxDep = -1;
          break;
        }
        if (l > maxDep) maxDep = l;
      }
      if (maxDep >= 0) {
        const next = maxDep + 1;
        if (layerOf.get(id) !== next) {
          layerOf.set(id, next);
          changed = true;
        }
      }
    }
    if (!changed) break;
  }

  const completedSet = new Set(
    valid
      .filter((n) => WORKFLOW_STATUS_MAP[String(n.status ?? "")] === "completed")
      .map((n) => String(n.id)),
  );
  const dagNodes: DagNode[] = valid.map((n) => {
    const id = String(n.id);
    const deps = (n.dependsOn || []).filter(
      (d): d is string => typeof d === "string" && byId.has(d),
    );
    const allDepsDone = deps.every((d) => completedSet.has(d));
    const status = WORKFLOW_STATUS_MAP[String(n.status ?? "")] ?? "unknown";
    const subagent =
      typeof n.subagent === "string" && n.subagent.trim() !== ""
        ? n.subagent.trim()
        : undefined;
    return {
      id,
      title:
        typeof n.name === "string" && n.name.trim() !== ""
          ? n.name.trim()
          : id,
      status,
      // 终态（completed/failed/revision/blocked/
      // cancelled）不画 ready 青框——此前只排 completed，cancelled 节点
      // 依赖全绿时误显「就绪」。
      ready: allDepsDone && !DAG_TERMINAL_STATUSES.has(status),
      subagent,
      layer: layerOf.get(id) ?? 0,
    };
  });

  return {
    nodes: dagNodes,
    edges,
    externalDeps: Array.from(externalDeps),
  };
}

// 分层布局算法已抽到 lib/workflowDagLayout.ts（纯函数可单测；beta9.30 T4
// 新增 orientation：horizontal=现状层行 / vertical=层列纵向流）。

// ── SVG 渲染（移植 dashboard project-dag-svg：bezier 边 + 箭头 +
// ready 青虚线框；配色表主题感知，与插件 STATUS_COLOR 同源）──────

export interface DagNodeColor {
  fill: string;
  stroke: string;
  text: string;
}

/** CJK 标签换行：≤2 行（SVG <text> 不换行——长标题此前 14 字截断丢信息；
超出的文字自动换行）。per=每行字数，超出 2 行截断+…（全量走 <title>）。 */
function wrapLabel2(text: string, per = 14): string[] {
  if (text.length <= per) return [text];
  if (text.length <= per * 2) return [text.slice(0, per), text.slice(per)];
  return [text.slice(0, per), `${text.slice(per, per * 2 - 1)}…`];
}

export function WorkflowDagSvg(props: {
  dag: ProjectDag;
  nodeColors: Record<string, DagNodeColor>;
  nodeWidth?: number;
  nodeHeight?: number;
  gapY?: number;
  title?: string;
  /** ：缩放（工具条 +/-/复位驱动）。 */
  scale?: number;
  /** 节点点击 → 节点详情（beta9.30 拓扑面；看板任务卡走 Drawer）。 */
  onNodeClick?: (id: string) => void;
  /** 布局内容尺寸就绪/变化（父级窄屏 auto-fit 缩放用；回调须 useCallback 稳定）。 */
  onContentSize?: (w: number, h: number) => void;
  /** beta9.30 T4：朝向（默认 horizontal=现状层行；vertical=层列纵向流，
   * 窄面板 <560px 使用）。 */
  orientation?: DagOrientation;
  /** beta9.30 T3：当前选中节点（详情面板展开时高亮描边）。 */
  selectedId?: string;
}) {
  const {
    dag,
    nodeColors,
    nodeWidth = 200,
    nodeHeight = 44,
    gapY = 64,
    scale = 1,
    onNodeClick,
    onContentSize,
    orientation = "horizontal",
    selectedId,
  } = props;
  const W = nodeWidth;
  const H = nodeHeight;
  const GY = gapY;
  const tr = useT();

  // hover 高亮——旧版节点无 hover 反馈，
  // 看不出可点；悬停加粗描边 + 阴影提示交互（仅可点模式启用）。
  const [hoverId, setHoverId] = React.useState<string | null>(null);

  // 每实例唯一 marker id（同页可能渲染多个 DAG，共享 document id 会让
  // url(#...) 恒指向第一个实例——dashboard 同款注释）。
  const markerId = React.useId();
  const layout = React.useMemo(
    () =>
      layoutDag(
        dag.nodes,
        { nodeWidth: W, nodeHeight: H, gapY: GY },
        orientation,
      ),
    [dag.nodes, W, H, GY, orientation],
  );
  const { width, height, positions } = layout;

  // 内容尺寸上抛——窄屏 auto-fit（DagTopo 按容器宽算初始 zoom）。
  React.useEffect(() => {
    if (dag.nodes.length > 0) onContentSize?.(width, height);
  }, [dag.nodes.length, width, height, onContentSize]);

  if (dag.nodes.length === 0) return null;

  return (
    <svg
      width={width * scale}
      height={height * scale}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={props.title ?? tr("项目任务依赖图")}
      style={{ display: "block", maxWidth: "none" }}
    >
      <style>{"@keyframes dag-flow { from { stroke-dashoffset: 0; } to { stroke-dashoffset: -100; } } .dag-flow-line { animation: dag-flow 1.8s linear infinite; }"}</style>
      {dag.edges.map((e, i) => {
        const a = positions.get(e.source);
        const b = positions.get(e.target);
        if (!a || !b) return null;
        const target = dag.nodes.find((n) => n.id === e.target);
        const colors = (target && nodeColors[target.status]) || nodeColors.unknown;
        const running =
          !!target &&
          (target.status === "running" ||
            target.status === "assigned" ||
            target.status === "active" ||
            target.status === "executing");
        const x1 = orientation === "vertical" ? a.x + W : a.x + W / 2;
        const y1 = orientation === "vertical" ? a.y + H / 2 : a.y + H;
        const x2 = orientation === "vertical" ? b.x : b.x + W / 2;
        const y2 = orientation === "vertical" ? b.y + H / 2 : b.y;
        const r = 10;
        const off = 6;
        let d: string;
        if (orientation === "vertical") {
          const mx = (x1 + x2) / 2;
          const sy = y2 >= y1 ? 1 : -1;
          const rr = Math.min(r, Math.abs(x2 - x1) / 2, Math.abs(y2 - y1) / 2);
          d =
            "M " + x1 + " " + y1 +
            " L " + (mx - rr) + " " + y1 +
            " Q " + mx + " " + y1 + ", " + mx + " " + (y1 + sy * rr) +
            " L " + mx + " " + (y2 - sy * rr) +
            " Q " + mx + " " + y2 + ", " + (mx + sy * rr) + " " + y2 +
            " L " + (x2 - off) + " " + y2;
        } else {
          const my = (y1 + y2) / 2;
          const sx = x2 >= x1 ? 1 : -1;
          const rr = Math.min(r, Math.abs(x2 - x1) / 2, Math.abs(my - y1) / 2);
          d =
            "M " + x1 + " " + y1 +
            " L " + x1 + " " + (my - rr) +
            " Q " + x1 + " " + my + ", " + (x1 + sx * rr) + " " + my +
            " L " + (x2 - sx * rr) + " " + my +
            " Q " + x2 + " " + my + ", " + x2 + " " + (my + rr) +
            " L " + x2 + " " + (y2 - off);
        }
        return (
          <g key={`edge-${i}`}>
            <path d={d} fill="none" stroke={colors.stroke} strokeOpacity={0.6} strokeWidth={1.4} markerEnd={`url(#${markerId})`} />
            {running ? (
              <path d={d} fill="none" stroke={colors.stroke} strokeWidth={2.4} strokeLinecap="round" pathLength={100} strokeDasharray="7 93" className="dag-flow-line" opacity={0.95} />
            ) : null}
          </g>
        );
      })}
      <defs>
        <marker
          id={markerId}
          markerWidth="5"
          markerHeight="5"
          refX="6"
          refY="3"
          orient="auto"
        >
          <path d="M0,0 L7,3 L0,6 Z" fill="context-stroke" />
        </marker>
      </defs>
      {dag.nodes.map((n) => {
        const p = positions.get(n.id);
        if (!p) return null;
        const colors = nodeColors[n.status] ?? nodeColors.unknown;
        // ~14 个 CJK 字形在 11px 下放得进默认 190px 节点宽。
        // ~14 个 CJK 字形/行放得进默认 190px 节点宽；无 sub 节点自动换 2 行
        // （超出的文字自动换行），有 sub 节点=标题 1 行+subagent 1 行。
        const labelLines = wrapLabel2(n.title, 14);
        const sub = n.subagent ? (n.subagent.length > 16 ? `${n.subagent.slice(0, 16)}…` : n.subagent) : null;
        const hovered = hoverId === n.id;
        return (
          <g
            key={n.id}
            onClick={onNodeClick ? () => onNodeClick(n.id) : undefined}
            onMouseEnter={onNodeClick ? () => setHoverId(n.id) : undefined}
            onMouseLeave={
              onNodeClick
                ? () => setHoverId((prev) => (prev === n.id ? null : prev))
                : undefined
            }
            style={onNodeClick ? { cursor: "pointer" } : undefined}
          >
            <title>{sub ? `${n.title} — ${n.subagent}` : n.title}</title>
            <rect
              x={p.x}
              y={p.y}
              width={W}
              height={H}
              rx={7}
              fill={colors.fill}
              stroke={
                selectedId === n.id
                  ? "#FF7F16"
                  : n.ready
                    ? "#22d3ee"
                    : colors.stroke
              }
              strokeWidth={selectedId === n.id ? 2.6 : hovered ? 2 : n.ready ? 1.8 : 1}
              strokeDasharray={n.ready ? "5 3" : undefined}
              style={{
                transition: "stroke-width .12s",
                filter: hovered ? "drop-shadow(0 0 4px rgba(0,0,0,0.35))" : undefined,
              }}
            />
            {n.ready ? (
              <circle cx={p.x + 10} cy={p.y + H / 2} r={3} fill="#22d3ee" />
            ) : null}
            {sub ? (
              <>
                <text
                  x={p.x + 18}
                  y={p.y + H / 2 - 3}
                  fontSize={11}
                  fontWeight={600}
                  fill={colors.text}
                  fontFamily="inherit"
                >
                  {labelLines[0]}
                </text>
                <text
                  x={p.x + 18}
                  y={p.y + H / 2 + 11}
                  fontSize={9.5}
                  fill={colors.text}
                  opacity={0.7}
                  fontFamily="inherit"
                >
                  {sub}
                </text>
              </>
            ) : (
              <>
                {/* 无 sub：标题自动换 2 行（单行时长短标题保持原垂直居中）。 */}
                <text
                  x={p.x + 18}
                  y={labelLines.length > 1 ? p.y + H / 2 - 3 : p.y + H / 2 + 4}
                  fontSize={11}
                  fill={colors.text}
                  fontFamily="inherit"
                >
                  {labelLines[0]}
                </text>
                {labelLines[1] ? (
                  <text
                    x={p.x + 18}
                    y={p.y + H / 2 + 11}
                    fontSize={11}
                    fill={colors.text}
                    fontFamily="inherit"
                  >
                    {labelLines[1]}
                  </text>
                ) : null}
              </>
            )}
          </g>
        );
      })}
    </svg>
  );
}
