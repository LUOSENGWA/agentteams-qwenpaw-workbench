// 项目页右栏「工作流」= TopologyView 承载面（项目级图，initialLevel="project"）。
//
// 数据 = 全局快照 workflowEvents[runId]（零额外回源请求）+ 全局 events 快照
// （TopologyView 的 portfolio/group 级需要全量事件）：
// - 未选项目 → 诚实空态（不提供看板入口；看板唯一入口 = 首页快捷操作行）；
// - 选中项目 → TopologyView（房间作用域先经 scopeProjectWorkflow（F4 归属过滤，
//   语义在 lib/workflowScope.ts 原样保留）裁剪出 scopedProject 再传入；0 任务项目
//   画单项目节点 = 诚实，不再用任务行冒充 DAG）；
// - 朝向（窄屏状态色点阵倒置树 + 信息卡 / 宽屏节点卡拓扑）由 TopologyView 内部
//   useWbViewport() 判定（聊天同源容器宽），本面板不再实测宽（旧 ResizeObserver
//   panelW 度量已删）。
// 交互：点项目节点 = onOpenProject 下钻（切左栏选中项目）；点任务节点 =
// NodeDetailPanel 内联详情（元信息 + 事件流 + 产物→MFGraph 定位 + 动作；
// TaskInspectionDrawer / MetaEditorModal 原样复用，由面板内「任务巡检」/「元数据」
// 按钮触发；触发源 = TopologyView onSelectTask → detailTaskId）。
// beta9.43 P8：未选项目 + 团队 scope（teamScopeId）= 该团队「项目群」子图
//（group 级 TopologyView，events 按 team_id 过滤）；无项目且无 scope = 诚实空态。
// beta9.44 P1（spec line 项 8）：真实 DAG 路径复活——project.nodes 非空 =
// 恢复 beta9.26「nodes>0 → DagTopo（真实依赖图，workflowDagLayout 正源）」判定；
// nodes 空（D+ 派生代际）= TopologyView 子项目图（现状）。DagTopo 节点点击 =
// 同一 NodeDetailPanel 主面（TOPO-Q1 裁定，n.id 经 detailNode memo 命中真实节点）。
// 孤儿处置定稿：NodeDetailPanel（beta9.41 复活）+ DagTopo（本批复活）= 两孤儿
// 全部有消费者，不再有失联组件。

import {
  type WorkflowEvent,
  type WorkflowNode,
  type ProjectTransitionEvent,
  type ServiceTaskRow,
  type ProjectRoomsResponse,
  type TaskRoomBinding,
  fetchProjectTransitionEvents,
  fetchProjectServiceTasks,
  mergeServiceTaskRows,
} from "../api";
import { useT } from "../i18n";
import { useThemeColors } from "../theme";
import { statusMeta, fmtTime } from "../workflowboard/helpers";
import { TopologyView } from "../workflowboard/TopologyView";
import { NodeDetailPanel } from "../workflowboard/NodeDetailPanel";
import { DagTopo } from "../workflowboard/DagTopo";
import { TaskInspectionDrawer } from "../workflowboard/panels";
import MetaEditorModal from "./MetaEditorModal";
import { scopeProjectWorkflow } from "../lib/workflowScope";
import type { MfgraphLocator } from "../lib/nodeWorkflowDetail";

const host = window.QwenPaw.host;
const React = host.React;
const antd = host.antd;

export interface ProjectWorkflowPanelProps {
  /** 当前选中项目（null = 未选中 → 诚实空态）。 */
  project: WorkflowEvent | null;
  /** 全局工作流事件快照（TopologyView 的 portfolio/group 级需要全量 events）。 */
  events?: WorkflowEvent[];
  /** beta9.43 P8：团队 scope id（未选项目时渲染该团队「项目群」子图）。 */
  teamScopeId?: string;
  /** F4 房间作用域 id = 项目页当前打开且属于该项目的房间。 */
  scopeRoomId?: string;
  /** 作用域房间显示名（头部作用域行）。 */
  scopeRoomName?: string;
  /** beta9.49：项目权威房间列表（/api/v1/projects/{id}/rooms；WorkbenchPage
   * 选中即取 + 15s 缓存 = roomsByProject 同一数据源）。null = 端点未部署
   *（诚实无房间数据）；undefined = 尚未取（同样按无数据处理，不造数据）。
   * kind="task" 条目 = 服务域 tasks.origin_room_id 列的透出（任务房归属
   * join 键 task_id = 服务行 id），进 mergeServiceTaskRows 第三参。 */
  projectRooms?: ProjectRoomsResponse | null;
  /** 拓扑项目节点点击 = 下钻切换左栏选中项目。 */
  onOpenProject?: (runId: string) => void;
  /** 节点详情动作：打开任务房。 */
  onGotoRoom?: (roomId: string) => void;
  /** 节点详情 MFGraph 定位 → 切右栏「产物」面板。 */
  onOpenArtifacts?: (locator: MfgraphLocator) => void;
}

export function ProjectWorkflowPanel(props: ProjectWorkflowPanelProps) {
  const { project, teamScopeId, events, onOpenProject } = props;
  const t = useThemeColors();
  const tr = useT();
  if (!project) {
    // beta9.43 P8：团队 scope + 未选项目 = 该团队「项目群」子图（events 按
    // team_id 过滤；组内点项目节点 = 与选中项目同路径下钻 onOpenProject）。
    // 该团队无项目（过滤后 0）= 走下方诚实空态。
    const teamEvents = teamScopeId
      ? (events || []).filter((e) => (e.team_id || "") === teamScopeId)
      : [];
    if (teamScopeId && teamEvents.length > 0) {
      return (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            height: "100%",
            minHeight: 0,
          }}
        >
          <div
            style={{
              padding: "10px 12px 4px",
              fontSize: 11.5,
              color: t.textSecondary,
              flexShrink: 0,
            }}
          >
            {tr("团队范围")}：{teamScopeId} · {tr("项目 {n} 个", { n: teamEvents.length })}
          </div>
          <div style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: "0 12px 12px" }}>
            <TopologyView
              events={teamEvents}
              initialLevel="group"
              levels={["group"]}
              scope="team"
              t={t}
              tr={tr}
              onSelectProject={onOpenProject}
            />
          </div>
        </div>
      );
    }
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
      </div>
    );
  }
  return <ProjectTopologyBody {...props} project={project} />;
}

function ProjectTopologyBody(
  props: ProjectWorkflowPanelProps & { project: WorkflowEvent },
) {
  const { project, events, scopeRoomId, scopeRoomName, projectRooms, onOpenProject, onGotoRoom, onOpenArtifacts } = props;
  const t = useThemeColors();
  const tr = useT();

  // beta9.48 T1（双源合并，WORKFLOW-GRAV-REDESIGN D1）：服务域任务行 = 旧代际
  // controller 下任务数据面的正源（/workflow 回 nodes:0/tasks_detail:0，服务行
  // 携带 status/room_id/history/spec/main_task_id）。面板级取数 = 仅选中项目
  // 一次往返（fetchProjectServiceTasks 30s 缓存），未选项目零额外请求；失败/空
  // = 静默回退 legacy 投影（诚实，不造数据）。baseProject = 下游全部消费方
  // （F4 作用域 / TopologyView / NodeDetailPanel / TaskInspectionDrawer）的
  // 单一数据源 = room_id 进 tasks_detail 后 F4 房间作用域自动复活（D4）。
  const [serviceRows, setServiceRows] = React.useState<ServiceTaskRow[] | null>(null);
  React.useEffect(() => {
    let dead = false;
    setServiceRows(null);
    void fetchProjectServiceTasks(project.runId)
      .then((rows) => {
        if (!dead) setServiceRows(rows);
      })
      .catch(() => {
        if (!dead) setServiceRows(null);
      });
    return () => {
      dead = true;
    };
  }, [project.runId]);
  // beta9.49：权威任务房绑定表（/rooms 端点 kind="task" 条目；join key =
  // task_id = 服务行 id 同空间）。null（端点未部署）与 undefined（尚未取）
  // 均 = 空表 = merge 退回 metadata_json 三源 fallback（诚实降级，不造数据）。
  const taskRoomMap = React.useMemo<Map<string, TaskRoomBinding> | undefined>(() => {
    const rooms = (projectRooms && Array.isArray(projectRooms.rooms)) ? projectRooms.rooms : [];
    const m = new Map<string, TaskRoomBinding>();
    rooms.forEach((r) => {
      if (r.kind === "task" && r.task_id && r.room_id) {
        m.set(r.task_id, r.title ? { room_id: r.room_id, title: r.title } : { room_id: r.room_id });
      }
    });
    return m.size > 0 ? m : undefined;
  }, [projectRooms]);
  const baseProject = React.useMemo<WorkflowEvent>(
    () =>
      serviceRows && serviceRows.length > 0
        ? {
            ...project,
            taskDetails: mergeServiceTaskRows(project.taskDetails, serviceRows, taskRoomMap),
          }
        : project,
    [project, serviceRows, taskRoomMap],
  );

  // F4 作用域裁剪（纯函数，未选/房间/全项目三态语义在 lib 内固化）。
  const scoped = React.useMemo(
    () => scopeProjectWorkflow(baseProject, scopeRoomId),
    [baseProject, scopeRoomId],
  );
  const { tasksScoped, nodesScoped, isTaskRoomScope } = scoped;
  // 任务房作用域 → 给 TopologyView 传裁剪子集（项目级图只画该房间任务/节点）。
  const scopedProject = React.useMemo(
    () =>
      isTaskRoomScope
        ? { ...baseProject, taskDetails: tasksScoped, nodes: nodesScoped }
        : baseProject,
    [baseProject, isTaskRoomScope, tasksScoped, nodesScoped],
  );
  // beta9.44 P1：真实 DAG 判定（恢复 beta9.26「nodes>0 → DagTopo else D+」）。scopedProject
  // = F4 房间作用域已裁剪（任务房 scope 下 nodes 已过滤 = 该房间真实节点）。
  const hasRealDag = (scopedProject.nodes || []).length > 0;
  // 真实 DAG 面的 level 切换（P1.1 TopoSurface 契约的 level 维 = 两态）：
  // "dag" = DagTopo 真实依赖图（默认）；"group" = 事件派生项目群图（drill-up 同语义）。
  const [dagFace, setDagFace] = React.useState<"dag" | "group">("dag");
  const meta = statusMeta(project.status || "unknown");

  // beta9.41 P4（TOPO-Q1 裁定）：点任务节点 = NodeDetailPanel 内联详情（面板 = 节点
  // 点击主面；巡检 Drawer 降为面板内「任务巡检」按钮的次级下钻）。节点输入优先取
  // nodes 快照中的真实节点（DAG 代际，携带 dependsOn）；nodes 为空（D+ 派生代际）
  // = 由 task_id 合成最小节点（matchTaskForNode 按 node.task 精确匹配 taskDetail）。
  const [detailTaskId, setDetailTaskId] = React.useState<string | null>(null);
  const detailNode = React.useMemo<WorkflowNode | null>(() => {
    if (!detailTaskId) return null;
    const real = (scopedProject.nodes || []).find(
      (n) =>
        (typeof n.task === "string" && n.task === detailTaskId) ||
        (typeof n.id === "string" && n.id === detailTaskId),
    );
    if (real) return real;
    return { id: detailTaskId, task: detailTaskId };
  }, [detailTaskId, scopedProject]);

  // beta9.40 B-4：项目转换事件流 = 服务侧 F1 `GET /projects/{uid}/events`
  // （B25/B26 双面暴露；controller 面 = /api/v1/projects/{id}/events，上游 #1233）。
  // NodeDetailPanel 的任务级事件流 = TaskDetail.history（快照字段，task/v1 代际
  // 缺省）；本节 = 当前栈转换引擎实际写入的项目级事件流（任务状态变化 = 一条）。
  // 404 = 端点未部署 = 诚实占位；空数组 = 无事件（诚实空态，非错误）。
  const [transState, setTransState] = React.useState<
    | { status: "pending" }
    | { status: "absent" }
    | { status: "ok"; events: ProjectTransitionEvent[] }
  >({ status: "pending" });
  React.useEffect(() => {
    setTransState({ status: "pending" });
    let dead = false;
    void fetchProjectTransitionEvents(project.runId, project.team_id).then((r) => {
      if (dead) return;
      setTransState(
        r === null ? { status: "absent" } : { status: "ok", events: r.events },
      );
    });
    return () => {
      dead = true;
    };
  }, [project.runId, project.team_id]);

  // T3 动作：任务巡检 Drawer / 元数据 Modal（既有组件复用；触发源 =
  // TopologyView onSelectTask / MetaEditorModal）。
  const [inspectTaskId, setInspectTaskId] = React.useState<string | null>(null);
  const [metaTarget, setMetaTarget] = React.useState<{
    id: string;
    title: string;
  } | null>(null);
  const [metaSupported, setMetaSupported] = React.useState(true);

  // 切项目 / 切作用域房间 = 节点级选中态全部失效（防跨项目残留：旧 beta9.41
  // 遗留 = detailTaskId 不随项目切换重置，B 项目面会合成渲染 A 项目的任务面板）。
  React.useEffect(() => {
    setDetailTaskId(null);
    setInspectTaskId(null);
    setMetaTarget(null);
    setDagFace("dag");
  }, [project.runId, scopeRoomId]);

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
      style={{ display: "flex", flexDirection: "column", height: "100%", minHeight: 0 }}
    >
      {/* 项目头：标题 + 状态 + 任务数 + 时间 + 作用域标签。 */}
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
        </div>
        {scopeTag}
      </div>

      <div style={{ flex: "1 1 auto", minHeight: 0, overflow: "auto", padding: 8 }}>
        {hasRealDag ? (
          // beta9.44 P1：真实 nodes 非空 = DagTopo 真实依赖图（正源；workflowDagLayout
          // + WorkflowDagSvg，含缩放/捏合/平移手势与外部依赖注记）。level 行 = 真实
          // DAG ↔ 项目群（事件派生）两态切换，drill-up 语义与 D+ 路径一致。
          <>
            <div style={{ display: "flex", gap: 6, marginBottom: 6 }}>
              <antd.Button
                size="small"
                type={dagFace === "dag" ? "primary" : "default"}
                onClick={() => setDagFace("dag")}
              >
                {tr("真实 DAG")}
              </antd.Button>
              <antd.Button
                size="small"
                type={dagFace === "group" ? "primary" : "default"}
                onClick={() => setDagFace("group")}
              >
                {tr("项目群")}
              </antd.Button>
            </div>
            {dagFace === "dag" ? (
              <DagTopo
                ev={scopedProject}
                t={t}
                onNodeClick={(nodeId: string) => setDetailTaskId(nodeId)}
              />
            ) : (
              <TopologyView
                events={events ?? []}
                initialLevel="group"
                levels={["group"]}
                scope="all"
                t={t}
                tr={tr}
                onSelectProject={onOpenProject}
              />
            )}
          </>
        ) : (
          /* D+ 派生代际（nodes 空）：项目级拓扑（TopologyView）；0 任务项目画
             单项目节点 = 诚实。 */
          <TopologyView
            events={events ?? []}
            project={scopedProject}
            initialLevel="project"
            scope="all"
            t={t}
            tr={tr}
            levels={["project", "group"]}
            onSelectProject={onOpenProject}
            onSelectTask={(taskId: string) => setDetailTaskId(taskId)}
          />
        )}

        {/* P4：选中任务节点的内联详情（元信息 + 事件流 + 产物→MFGraph + 动作）。 */}
        {detailNode ? (
          <NodeDetailPanel
            node={detailNode}
            project={scopedProject}
            onClose={() => setDetailTaskId(null)}
            onGotoRoom={onGotoRoom}
            onInspect={(taskId) => setInspectTaskId(taskId)}
            onOpenMeta={(taskId, title) => setMetaTarget({ id: taskId, title })}
            onOpenArtifacts={onOpenArtifacts}
          />
        ) : null}

        {/* beta9.40 B-4：项目转换事件流（服务侧 F1 API；当前栈唯一有真实数据的
            事件面——任务状态变化 = 转换引擎写入一条；倒序 = 最新在前）。 */}
        {transState.status !== "pending" && (
          <div
            style={{
              marginTop: 10,
              borderTop: `1px solid ${t.border}`,
              paddingTop: 8,
            }}
          >
            <div style={{ fontSize: 11, color: t.textSecondary, marginBottom: 6 }}>
              {transState.status === "ok"
                ? tr("转换事件（{n}）", { n: transState.events.length })
                : tr("转换事件读取端点未部署")}
            </div>
            {transState.status === "ok" && transState.events.length === 0 && (
              <div style={{ fontSize: 11, color: t.textSecondary }}>
                {tr("暂无转换事件——任务状态变化写入后自动出现")}
              </div>
            )}
            {transState.status === "ok" &&
              [...transState.events].reverse().map((ev, i) => (
                <div
                  key={`${ev.seq ?? "n"}-${i}`}
                  style={{ fontSize: 11, lineHeight: "17px" }}
                >
                  <span style={{ color: t.textSecondary }}>
                    {fmtTime(Date.parse(ev.ts) || 0)}
                  </span>{" "}
                  <span style={{ fontWeight: 500 }}>{ev.action}</span>{" "}
                  <span style={{ color: t.textSecondary }}>
                    {ev.from} → {ev.to}
                  </span>
                  {ev.actor ? (
                    <span style={{ color: t.textSecondary }}> · {ev.actor}</span>
                  ) : null}
                  {ev.note ? (
                    <div style={{ color: t.textSecondary, fontSize: 10.5 }}>
                      {ev.note}
                    </div>
                  ) : null}
                </div>
              ))}
          </div>
        )}
      </div>

      <TaskInspectionDrawer
        ev={baseProject}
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
