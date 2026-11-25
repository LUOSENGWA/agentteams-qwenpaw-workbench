// 项目页右栏「工作流」= 作用域拓扑面（beta9.30 T2 重设计）。
//
// 用户指令（2026-11-25）：拓扑不再有项目列表；据左栏打开的项目/房间区分
// 内容与范围；任务看板页只留看板（首页入口），拓扑只在项目页右栏。
//
// 本组件三态（数据 = 全局快照 workflowEvents[runId]，零额外回源请求）：
// - 未选项目 → 诚实空态（顶栏「看板」按钮打开任务看板页）；
// - 选中项目 → 该项目任务 DAG（节点状态着色 + executes + depends 边 +
//   依赖统计条；点节点 = 图下内联节点详情）；
// - 打开该项目某任务房 → 房间作用域子图（F4 归属过滤，语义在
//   lib/workflowScope.ts 原样保留；归属链断回退全项目节点）。
// 无 nodes（planning 态）→ 诚实空态 + 任务行（点行 = 打开任务看板页）。
// 朝向：面板实测宽 <560px → 纵向流（vertical），否则横向（horizontal）；
// 宽度来源 = ResizeObserver 实测容器（右栏可拖宽，不能用窗口宽近似）。

import { type TaskDetail, type WorkflowEvent } from "../api";
import { useT } from "../i18n";
import { useThemeColors } from "../theme";
import {
  statusMeta,
  fmtTime,
  dagNodeColors,
} from "../workflowboard/helpers";
import { buildWorkflowDag, WorkflowDagSvg } from "./WorkflowDag";
import { NodeDetailPanel } from "../workflowboard/NodeDetailPanel";
import { TaskInspectionDrawer } from "../workflowboard/panels";
import MetaEditorModal from "./MetaEditorModal";
import { scopeProjectWorkflow } from "../lib/workflowScope";
import type { MfgraphLocator } from "../lib/nodeWorkflowDetail";
import { TopologyIcon } from "./icons";

const host = window.QwenPaw.host;
const React = host.React;
const antd = host.antd;

/** 纵向流阈值（用户：窄屏纵向/宽屏横向）。 */
export const TOPO_VERTICAL_MAX_W = 560;

export interface ProjectWorkflowPanelProps {
  /** 当前选中项目（null = 未选中 → 诚实空态）。 */
  project: WorkflowEvent | null;
  /** F4 房间作用域 id = 项目页当前打开且属于该项目的房间。 */
  scopeRoomId?: string;
  /** 作用域房间显示名（头部作用域行）。 */
  scopeRoomName?: string;
  /** 打开任务看板页（纯看板；语义已收窄，不再带拓扑/定位副作用）。 */
  onOpenBoard?: () => void;
  /** 节点详情动作：打开任务房。 */
  onGotoRoom?: (roomId: string) => void;
  /** 节点详情 MFGraph 定位 → 切右栏「产物」面板。 */
  onOpenArtifacts?: (locator: MfgraphLocator) => void;
}

export function ProjectWorkflowPanel(props: ProjectWorkflowPanelProps) {
  const { project } = props;
  const t = useThemeColors();
  const tr = useT();
  if (!project) {
    return (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          height: "100%",
          minHeight: 160,
          padding: 16,
          textAlign: "center",
          gap: 10,
        }}
      >
        <div style={{ fontSize: 26, opacity: 0.45 }}>⛓</div>
        <antd.Typography.Text style={{ fontSize: 12.5, color: t.textSecondary }}>
          {tr("选中左侧项目后，这里显示该项目的任务拓扑")}
        </antd.Typography.Text>
        {props.onOpenBoard ? (
          <antd.Button
            size="small"
            icon={<TopologyIcon size={12} />}
            onClick={() => props.onOpenBoard?.()}
          >
            {tr("打开任务看板")}
          </antd.Button>
        ) : null}
      </div>
    );
  }
  return <ProjectTopologyBody {...props} project={project} />;
}

function ProjectTopologyBody(
  props: ProjectWorkflowPanelProps & { project: WorkflowEvent },
) {
  const {
    project,
    scopeRoomId,
    scopeRoomName,
    onOpenBoard,
    onGotoRoom,
    onOpenArtifacts,
  } = props;
  const t = useThemeColors();
  const tr = useT();

  // 容器实测宽：右侧栏可拖宽（280–640），展开大窗口可更大 →
  // 朝向判定必须用面板实际宽，不能用窗口宽/全局 tier。
  const rootRef = React.useRef<HTMLDivElement | null>(null);
  const [panelW, setPanelW] = React.useState(0);
  React.useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const measure = () => setPanelW(el.clientWidth);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const vertical = panelW > 0 && panelW < TOPO_VERTICAL_MAX_W;

  // F4 作用域裁剪（纯函数，未选/房间/全项目三态语义在 lib 内固化）。
  const scoped = React.useMemo(
    () => scopeProjectWorkflow(project, scopeRoomId),
    [project, scopeRoomId],
  );
  const { tasksScoped, nodesScoped, isTaskRoomScope } = scoped;
  const meta = statusMeta(project.status || "unknown");
  const dag = React.useMemo(
    () =>
      nodesScoped.length > 0
        ? buildWorkflowDag(nodesScoped as never[])
        : null,
    [nodesScoped],
  );
  const [selectedNodeId, setSelectedNodeId] = React.useState<string>("");
  // 换项目/换作用域 → 清空选中节点（避免残留别的项目的节点详情）。
  React.useEffect(() => {
    setSelectedNodeId("");
  }, [project.runId, scopeRoomId]);
  const selectedNode = React.useMemo(
    () =>
      nodesScoped.find((n) => String(n.id ?? "") === selectedNodeId) ?? null,
    [nodesScoped, selectedNodeId],
  );

  // DAG 自然尺寸 → 面板窄时 auto-fit（只缩不放大；朝向已按窄宽切换）。
  const [dagSize, setDagSize] = React.useState<{ w: number; h: number } | null>(
    null,
  );
  const handleDagSize = React.useCallback((w: number, h: number) => {
    setDagSize({ w, h });
  }, []);
  const dagScale =
    dagSize && panelW > 0
      ? Math.min(1, Math.max(0.4, (panelW - 24) / dagSize.w))
      : 1;

  // T3 动作：任务巡检 Drawer / 元数据 Modal（既有组件复用，不重复实现）。
  const [inspectTaskId, setInspectTaskId] = React.useState<string | null>(null);
  const [metaTarget, setMetaTarget] = React.useState<{
    id: string;
    title: string;
  } | null>(null);
  const [metaSupported, setMetaSupported] = React.useState(true);

  const scopeTag = (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 4,
        marginTop: 3,
        minWidth: 0,
      }}
    >
      <antd.Tag
        color={isTaskRoomScope ? "blue" : "default"}
        style={{ fontSize: 10, lineHeight: "16px", marginRight: 0, flexShrink: 0 }}
      >
        {isTaskRoomScope ? tr("房间作用域") : tr("全项目")}
      </antd.Tag>
      {scopeRoomName && scoped.scopeRoomN ? (
        <span
          style={{
            fontSize: 11,
            color: t.textSecondary,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
            minWidth: 0,
          }}
        >
          {scopeRoomName}
        </span>
      ) : null}
    </div>
  );

  return (
    <div
      ref={rootRef}
      style={{ display: "flex", flexDirection: "column", height: "100%", minHeight: 0 }}
    >
      {/* 项目头：标题 + 状态 + 任务数 + 作用域标签 + 看板入口。 */}
      <div
        style={{
          padding: "8px 10px",
          borderBottom: `1px solid ${t.border}`,
          flexShrink: 0,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}>
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: 4,
              background: meta.color,
              flexShrink: 0,
            }}
          />
          <antd.Typography.Text
            strong
            style={{ fontSize: 12.5, flex: 1, minWidth: 0 }}
            ellipsis={{ tooltip: project.title || project.runId }}
          >
            {project.title || project.runId}
          </antd.Typography.Text>
          <antd.Tag style={{ fontSize: 10, lineHeight: "16px", marginRight: 0, flexShrink: 0 }}>
            {meta.label}
          </antd.Tag>
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 6,
            fontSize: 11,
            color: t.textSecondary,
            marginTop: 3,
          }}
        >
          <span>
            {tr("任务 {n} 个", { n: tasksScoped.length })}
            {project.ts ? " · " + fmtTime(project.ts) : ""}
          </span>
          {onOpenBoard ? (
            <antd.Button
              type="link"
              size="small"
              style={{ padding: 0, height: 16, fontSize: 11 }}
              onClick={() => onOpenBoard()}
            >
              <TopologyIcon size={11} /> {tr("看板")}
            </antd.Button>
          ) : null}
        </div>
        {scopeTag}
      </div>

      <div style={{ flex: "1 1 auto", minHeight: 0, overflow: "auto", padding: 8 }}>
        {/* 有 nodes：作用域拓扑（DAG + 依赖统计 + 点节点 = 详情）。
            无 nodes：诚实空态 + 任务行（不画派生图冒充 DAG）。 */}
        {dag && dag.nodes.length > 0 ? (
          <>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                fontSize: 11,
                color: t.textSecondary,
                marginBottom: 6,
                flexWrap: "wrap",
              }}
            >
              <span style={{ fontWeight: 600 }}>{tr("依赖图")}</span>
              <span>
                {dag.nodes.length} {tr("任务")} · {dag.edges.length} {tr("依赖")}
              </span>
              <span style={{ flex: 1 }} />
              <span>{vertical ? tr("纵向") : tr("横向")}</span>
            </div>
            <div
              style={{
                width: "100%",
                overflow: "auto",
                border: `1px solid ${t.border}`,
                borderRadius: 8,
                padding: 4,
                boxSizing: "border-box",
              }}
            >
              <WorkflowDagSvg
                dag={dag}
                nodeColors={dagNodeColors(t)}
                orientation={vertical ? "vertical" : "horizontal"}
                scale={dagScale}
                selectedId={selectedNodeId}
                onNodeClick={(id) =>
                  setSelectedNodeId((cur) => (cur === id ? "" : id))
                }
                onContentSize={handleDagSize}
                title={`${project.title || project.runId} — ${tr("项目任务依赖图")}`}
              />
            </div>
            {dag.externalDeps.length > 0 ? (
              <div style={{ marginTop: 6, fontSize: 11, color: t.textSecondary }}>
                {tr("外部依赖（非本项目）：{list}", {
                  list: dag.externalDeps.join(", "),
                })}
              </div>
            ) : null}
            {selectedNode ? (
              <NodeDetailPanel
                node={selectedNode}
                project={project}
                taskDetails={tasksScoped}
                nodes={nodesScoped}
                onClose={() => setSelectedNodeId("")}
                onGotoRoom={onGotoRoom}
                onInspect={(taskId) => setInspectTaskId(taskId)}
                onOpenMeta={(id, title) => setMetaTarget({ id, title })}
                onOpenArtifacts={onOpenArtifacts}
              />
            ) : (
              <div style={{ marginTop: 6, fontSize: 11, color: t.textSecondary }}>
                {tr("点击节点查看该任务的详情")}
              </div>
            )}
          </>
        ) : nodesScoped.length === 0 && tasksScoped.length === 0 ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 8, alignItems: "flex-start" }}>
            <antd.Typography.Text style={{ fontSize: 12, color: t.textSecondary }}>
              {isTaskRoomScope
                ? tr("该房间暂无工作流任务")
                : tr("该项目暂无任务——任务在群聊中登记或经 projectflow 创建后显示")}
            </antd.Typography.Text>
            {onOpenBoard ? (
              <antd.Button
                size="small"
                icon={<TopologyIcon size={12} />}
                onClick={() => onOpenBoard()}
              >
                {tr("打开任务看板")}
              </antd.Button>
            ) : null}
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            {tasksScoped.map((td: TaskDetail, i: number) => {
              const tm = statusMeta(td.status || "unknown");
              return (
                <div
                  key={td.task_id || i}
                  onClick={() => onOpenBoard?.()}
                  title={tr("打开任务看板")}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "5px 8px",
                    borderRadius: 6,
                    border: `1px solid ${t.border}`,
                    background: t.cardBg,
                    minWidth: 0,
                    cursor: onOpenBoard ? "pointer" : "default",
                  }}
                >
                  <span
                    style={{
                      width: 7,
                      height: 7,
                      borderRadius: 4,
                      background: tm.color,
                      flexShrink: 0,
                    }}
                  />
                  <antd.Typography.Text
                    style={{ flex: 1, minWidth: 0, fontSize: 12 }}
                    ellipsis={{ tooltip: td.title || td.task_id || "" }}
                  >
                    {td.title || td.task_id || tr("未命名任务")}
                  </antd.Typography.Text>
                  {td.assigned_to ? (
                    <span style={{ fontSize: 10.5, color: t.textSecondary, flexShrink: 0 }}>
                      {td.assigned_to}
                    </span>
                  ) : null}
                  <antd.Tag style={{ fontSize: 10, lineHeight: "15px", marginRight: 0, flexShrink: 0 }}>
                    {tm.label}
                  </antd.Tag>
                </div>
              );
            })}
            {tasksScoped.length === 0 && nodesScoped.length > 0 ? (
              <antd.Typography.Text
                style={{ fontSize: 11.5, color: t.textSecondary, padding: "2px 4px" }}
              >
                {tr("任务明细暂缺——DAG 节点见上图")}
              </antd.Typography.Text>
            ) : null}
          </div>
        )}
      </div>

      <TaskInspectionDrawer
        ev={project}
        taskId={inspectTaskId}
        onClose={() => setInspectTaskId(null)}
        metaSupported={metaSupported}
        onOpenMeta={(taskId, title) => setMetaTarget({ id: taskId, title })}
      />
      <MetaEditorModal
        open={!!metaTarget}
        kind="task"
        id={metaTarget?.id ?? ""}
        title={metaTarget?.title ?? ""}
        teamId={project.team_id}
        onClose={() => setMetaTarget(null)}
        onUnsupported={() => {
          setMetaSupported(false);
          setMetaTarget(null);
        }}
      />
    </div>
  );
}
