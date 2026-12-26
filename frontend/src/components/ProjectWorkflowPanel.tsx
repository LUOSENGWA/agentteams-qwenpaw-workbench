// 项目页右栏「工作流」：
// - 选中项目：与首页同一套 AggregateTopology 卡片/缩放/展开交互，只去掉项目根
//   层（项目名已在面板头），顶层是任务组；房间层保留，任务组→房间→任务全链路。
// - 未选项目 + 团队 scope：团队项目群 AggregateTopology；无 scope 走空态。
// - 数据用 workflowEvents[runId] 快照 + 权威 /rooms 绑定 + service task 行；
//   房间作用域先经 scopeProjectWorkflow 裁剪。
// - 任务组卡展开任务；任务的「任务巡检」→ 全站共用 TaskInspectionDrawer；
//   双击节点的轻量概览由 AggregateTopology 自己管理；本面板持有其他动作。

import {
  type WorkflowEvent,
  type ProjectTransitionEvent,
  type ServiceTaskRow,
  type ProjectRoomsResponse,
  type TaskRoomBinding,
  fetchProjectTransitionEvents,
  fetchProjectServiceTasks,
  fetchTemplateVersions,
  fetchTemplateDiff,
  restoreTemplateDraft,
  type TemplateVersionMeta,
  type TemplateDiff,
  mergeServiceTaskRows,
} from "../api";
import { useT } from "../i18n";
import { useThemeColors } from "../theme";
import { shortActor, statusMeta, taskActionLabel, fmtTime } from "../workflowboard/helpers";
import { AggregateTopology } from "../workflowboard/AggregateTopology";
import { tasksForEvent } from "../lib/workflowTasks.ts";
import { TaskInspectionDrawer } from "../workflowboard/panels";
import MetaEditorModal from "./MetaEditorModal";
import SubprojectTree from "./SubprojectTree";
import { scopeProjectWorkflow } from "../lib/workflowScope";
import type { MfgraphLocator } from "../lib/nodeWorkflowDetail";
import { useProjectSortSettings } from "../lib/projectSort";
import { useProjectOrg } from "../lib/projectOrg";
import { projectTopologyOrder } from "../lib/projectViewOrder";

const host = window.QwenPaw.host;
const React = host.React;
const antd = host.antd;

export interface ProjectWorkflowPanelProps {
  /** 当前选中项目（null = 未选中 → 诚实空态）。 */
  project: WorkflowEvent | null;
  /** 全局工作流事件快照（团队 scope / 宽栏拓扑使用）。 */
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
  const { project, teamScopeId, events, onOpenProject, onGotoRoom } = props;
  const t = useThemeColors();
  const tr = useT();
  // 团队范围「项目群」图与项目页左栏/首页总图共用排序 + 分组 + 组内顺序。
  const sortSettings = useProjectSortSettings();
  const org = useProjectOrg();
  // Keep the team-scope topology inputs referentially stable. Rebuilding
  // teamEvents / topologyOrder (including projectGroupOf) on every parent
  // render invalidated every AggregateTopology memo even when nothing changed.
  const teamEvents = React.useMemo(
    () =>
      teamScopeId
        ? (events || []).filter((e) => (e.team_id || "") === teamScopeId)
        : [],
    [events, teamScopeId],
  );
  const teamTopologyOrder = React.useMemo(
    () =>
      projectTopologyOrder(
        teamEvents,
        sortSettings.sort,
        sortSettings.customOrder,
        sortSettings.groupOrders,
        org,
        tr,
      ),
    [
      teamEvents,
      sortSettings.sort,
      sortSettings.customOrder,
      sortSettings.groupOrders,
      org,
      tr,
    ],
  );
  if (!project) {
    // beta9.43 P8：团队 scope + 未选项目 = 该团队「项目群」子图（events 按
    // team_id 过滤；组内点项目节点 = 与选中项目同路径下钻 onOpenProject）。
    // 该团队无项目（过滤后 0）= 走下方诚实空态。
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
            <AggregateTopology
              events={teamEvents}
              projectOrder={teamTopologyOrder.projectOrder}
              orgGroups={teamTopologyOrder.orgGroups}
              projectGroupOf={teamTopologyOrder.projectGroupOf}
              hideRooms
              t={t}
              tr={tr}
              onOpenProject={onOpenProject}
              onOpenRoom={onGotoRoom}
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
  const { project, scopeRoomId, scopeRoomName, projectRooms, onGotoRoom, onOpenArtifacts } = props;
  const t = useThemeColors();
  const tr = useT();

  // beta9.48 T1（双源合并，WORKFLOW-GRAV-REDESIGN D1）：服务域任务行 = 旧代际
  // controller 下任务数据面的正源（/workflow 回 nodes:0/tasks_detail:0，服务行
  // 携带 status/room_id/history/spec/main_task_id）。面板级取数 = 仅选中项目
  // 一次往返；未选项目零额外请求；失败/空 = 静默回退 legacy 投影（诚实，
  // 不造数据）。baseProject = 下游全部消费方（F4 作用域 / 拓扑 /
  // TaskInspectionDrawer）的单一数据源。
  const [serviceRows, setServiceRows] = React.useState<ServiceTaskRow[] | null>(null);
  const [serviceNonce, setServiceNonce] = React.useState(0);
  const servicePidRef = React.useRef("");
  const serviceSigRef = React.useRef("");
  const refreshServiceRows = React.useCallback(
    () => setServiceNonce((n) => n + 1),
    [],
  );
  React.useEffect(() => {
    let dead = false;
    if (servicePidRef.current !== project.runId) {
      servicePidRef.current = project.runId;
      serviceSigRef.current = "";
      setServiceRows(null);
    }
    void fetchProjectServiceTasks(project.runId)
      .then((rows) => {
        if (dead) return;
        // The 36s workflow poll can hand us a new project object with the same
        // task rows. Keep the previous array identity when content is equal so
        // the right-rail graph does not rebuild/re-fit for an unchanged poll.
        const sig = JSON.stringify(rows);
        if (sig === serviceSigRef.current) return;
        serviceSigRef.current = sig;
        setServiceRows(rows);
      })
      .catch(() => {
        if (dead) return;
        // Failure = no authoritative rows. Reset the signature too, otherwise
        // the next successful fetch with the same rows is dropped as equal.
        serviceSigRef.current = "";
        setServiceRows(null);
      });
    return () => {
      dead = true;
    };
  }, [project, project.runId, serviceNonce]);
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
  const eventTasks = React.useMemo(() => tasksForEvent(project), [project]);
  const baseProject = React.useMemo<WorkflowEvent>(() => {
    const merged =
      serviceRows && serviceRows.length > 0
        ? mergeServiceTaskRows(eventTasks, serviceRows, taskRoomMap)
        : eventTasks;
    return { ...project, taskDetails: merged };
  }, [project, eventTasks, serviceRows, taskRoomMap]);

  // F4 作用域裁剪（纯函数，未选/房间/全项目三态语义在 lib 内固化）。
  const scoped = React.useMemo(
    () => scopeProjectWorkflow(baseProject, scopeRoomId),
    [baseProject, scopeRoomId],
  );
  const { tasksScoped, nodesScoped, isTaskRoomScope } = scoped;
  // 任务房作用域 → 给拓扑传裁剪子集（只画该房间任务/节点）。
  const scopedProject = React.useMemo(
    () =>
      isTaskRoomScope
        ? { ...baseProject, taskDetails: tasksScoped, nodes: nodesScoped }
        : baseProject,
    [baseProject, isTaskRoomScope, tasksScoped, nodesScoped],
  );
  const roomNames = React.useMemo(() => {
    const m = new Map<string, string>();
    for (const r of projectRooms?.rooms ?? []) {
      if (r.room_id && r.title) m.set(r.room_id, r.title);
    }
    return m;
  }, [projectRooms]);
  const projectEvents = React.useMemo(() => [scopedProject], [scopedProject]);
  const meta = statusMeta(project.status || "unknown");

  // 模板版本面板（9.588，T-59）：版本列表 / 与当前绑定版本的差异摘要 / 恢复为草稿。
  const [verOpen, setVerOpen] = React.useState(false);
  const [verList, setVerList] = React.useState<TemplateVersionMeta[] | null>(null);
  const [verDiff, setVerDiff] = React.useState<{ v: number; diff: TemplateDiff } | null>(null);
  const [verBusy, setVerBusy] = React.useState(false);
  const [verNote, setVerNote] = React.useState("");
  const projectTplId = project.templateId || "";
  const projectTplVer = project.templateVersion || 0;
  React.useEffect(() => {
    setVerList(null);
    setVerDiff(null);
    setVerNote("");
    setVerOpen(false);
    if (!projectTplId) return undefined;
    let dead = false;
    void fetchTemplateVersions(projectTplId).then((list) => {
      if (!dead) setVerList(list);
    });
    return () => {
      dead = true;
    };
  }, [projectTplId]);
  const inspectVersion = React.useCallback((v: number) => {
    if (!projectTplId || !projectTplVer || v === projectTplVer) {
      setVerDiff(null);
      return;
    }
    setVerBusy(true);
    void fetchTemplateDiff(projectTplId, v, projectTplVer)
      .then((diff) => setVerDiff({ v, diff }))
      .catch(() => setVerDiff(null))
      .finally(() => setVerBusy(false));
  }, [projectTplId, projectTplVer]);
  const restoreDraft = React.useCallback((v: number) => {
    setVerBusy(true);
    setVerNote("");
    void restoreTemplateDraft(projectTplId, v)
      .then((res) => {
        setVerNote(tr("已生成草稿 v{n}", { n: res.version }));
        return fetchTemplateVersions(projectTplId);
      })
      .then((list) => setVerList(list))
      .catch(() => setVerNote(tr("恢复草稿失败")))
      .finally(() => setVerBusy(false));
  }, [projectTplId, tr]);


  // beta9.40 B-4：项目转换事件流 = 服务侧 F1 `GET /projects/{uid}/events`
  // （B25/B26 双面暴露；controller 面 = /api/v1/projects/{id}/events，上游 #1233）。
  // 任务级历史在 TaskInspectionDrawer 中展示（TaskDetail.history）；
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

  // T3 动作：任务巡检 Drawer / 元数据 Modal（触发源 =
  // 拓扑 onSelectTask / MetaEditorModal）。
  const [inspectTaskId, setInspectTaskId] = React.useState<string | null>(null);
  const [metaTarget, setMetaTarget] = React.useState<{
    id: string;
    title: string;
  } | null>(null);
  const [metaSupported, setMetaSupported] = React.useState(true);

  // 切项目 / 切作用域房间 = 任务巡检与 meta 目标全部失效，避免跨项目残留。
  React.useEffect(() => {
    setInspectTaskId(null);
    setMetaTarget(null);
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
      {scopeRoomName && scoped.scopeRoomN && isTaskRoomScope ? (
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
          {project.templateVersion ? (
            <antd.Tag style={{ fontSize: 10, lineHeight: "16px", marginRight: 0, flexShrink: 0 }}>
              {tr("模板 v{n}", { n: project.templateVersion })}
            </antd.Tag>
          ) : null}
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
          {projectTplId ? (
            <span
              role="button"
              onClick={() => setVerOpen((x) => !x)}
              style={{ cursor: "pointer", textDecoration: "underline", flexShrink: 0 }}
            >
              {verOpen ? tr("收起模板版本") : tr("模板版本")}
            </span>
          ) : null}
        </div>
        {verOpen && projectTplId ? (
          <div
            style={{
              borderTop: `1px solid ${t.border}`,
              marginTop: 6,
              paddingTop: 6,
              fontSize: 11,
              color: t.textSecondary,
            }}
          >
            {verList === null ? (
              <span>{tr("加载模板版本中…")}</span>
            ) : verList.length === 0 ? (
              <span>{tr("暂无模板版本记录")}</span>
            ) : (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 4, alignItems: "center" }}>
                {verList.map((v) => (
                  <antd.Tag
                    key={v.version}
                    color={v.version === projectTplVer ? "blue" : undefined}
                    style={{ marginRight: 0, cursor: "pointer" }}
                    onClick={() => inspectVersion(v.version)}
                  >
                    {tr("v{n}", { n: v.version })} · {v.status}
                  </antd.Tag>
                ))}
              </div>
            )}
            {verBusy ? <div style={{ marginTop: 4 }}>{tr("处理中…")}</div> : null}
            {verDiff ? (
              <div style={{ marginTop: 4 }}>
                {tr("v{from} → v{to}：节点 +{na} −{nr} ~{nc}，边 +{ea} −{er}", {
                  from: verDiff.v,
                  to: projectTplVer,
                  na: verDiff.diff.nodes_added.length,
                  nr: verDiff.diff.nodes_removed.length,
                  nc: verDiff.diff.nodes_changed.length,
                  ea: verDiff.diff.edges_added.length,
                  er: verDiff.diff.edges_removed.length,
                })}
              </div>
            ) : null}
            {verDiff ? (
              <antd.Button
                size="small"
                loading={verBusy}
                onClick={() => restoreDraft(verDiff.v)}
                style={{ marginTop: 4 }}
              >
                {tr("恢复为草稿")}
              </antd.Button>
            ) : null}
            {verNote ? <div style={{ marginTop: 4 }}>{verNote}</div> : null}
          </div>
        ) : null}
        {scopeTag}
      </div>

      <div
        style={{
          flex: "1 1 auto",
          minHeight: 0,
          overflow: "auto",
          padding: 8,
          // The topology header chrome toggles with the measured canvas width.
          // Without a reserved gutter, showing/hiding that chrome changes the
          // scrollable height, which shows/hides the scrollbar, which changes
          // the width again — an endless ResizeObserver ↔ scrollbar loop when
          // the rail is near the inline-chrome threshold (640 rail, 1920x1200
          // produced canvas widths 609↔624 every ~16ms). Reserve the gutter so
          // scrollbar visibility can never feed back into layout width.
          scrollbarGutter: "stable",
        }}
      >
        {/* 项目页图 = 首页 AggregateTopology 去掉项目根：任务组为顶层，展开见任务。 */}
        <SubprojectTree projectId={project.runId} />
        <AggregateTopology
          events={projectEvents}
          hideProject
          roomNames={roomNames}
          t={t}
          tr={tr}
          onSelectTask={(taskId: string) =>
            setInspectTaskId((cur) => (cur === taskId ? null : taskId))
          }
          onOpenRoom={onGotoRoom}
        />
        {/* P4：选中任务节点的内联详情（元信息 + 事件流 + 产物→MFGraph + 动作）。 */}


        {/* beta9.40 B-4：项目转换事件流（服务侧 F1 API；当前栈唯一有真实数据的
            事件面——任务状态变化 = 转换引擎写入一条；倒序 = 最新在前）。 */}
        {transState.status !== "pending" && (
          <details
            style={{
              marginTop: 10,
              borderTop: `1px solid ${t.border}`,
              paddingTop: 8,
            }}
          >
            <summary style={{ fontSize: 11, color: t.textSecondary, cursor: "pointer" }}>
              {transState.status === "ok"
                ? tr("转换事件（{n}）", { n: transState.events.length })
                : tr("转换事件读取端点未部署")}
            </summary>
            {transState.status === "ok" && transState.events.length === 0 && (
              <div style={{ fontSize: 11, color: t.textSecondary, marginTop: 6 }}>
                {tr("暂无转换事件——任务状态变化写入后自动出现")}
              </div>
            )}
            {transState.status === "ok" &&
              [...transState.events].reverse().map((ev, i) => {
                const from = statusMeta(ev.from || "");
                const to = statusMeta(ev.to || "");
                return (
                  <div
                    key={`${ev.seq ?? "n"}-${i}`}
                    style={{ fontSize: 11.5, lineHeight: "18px", marginTop: 5 }}
                  >
                    <span style={{ color: t.textSecondary }}>
                      {fmtTime(Date.parse(ev.ts) || 0)}
                    </span>{" "}
                    <span style={{ fontWeight: 500 }}>{taskActionLabel(ev.action)}</span>{" "}
                    <span style={{ color: t.textSecondary }}>
                      {from.label} → <span style={{ color: to.color }}>{to.label}</span>
                    </span>
                    {ev.actor ? (
                      <span style={{ color: t.textSecondary }}> · {shortActor(ev.actor)}</span>
                    ) : null}
                    {ev.note ? (
                      <div style={{ color: t.textSecondary, fontSize: 11 }}>
                        {ev.note}
                      </div>
                    ) : null}
                  </div>
                );
              })}
          </details>
        )}
      </div>

      <TaskInspectionDrawer
        ev={baseProject}
        taskId={inspectTaskId}
        onClose={() => setInspectTaskId(null)}
        onDone={refreshServiceRows}
        metaSupported={metaSupported}
        onOpenMeta={(taskId, title) => setMetaTarget({ id: taskId, title })}
        onOpenArtifacts={onOpenArtifacts}
        onOpenRoom={onGotoRoom}
      />
      <MetaEditorModal
        open={!!metaTarget}
        kind="task"
        id={metaTarget?.id ?? ""}
        title={metaTarget?.title ?? ""}
        teamId={project.team_id}
        onClose={() => setMetaTarget(null)}
        onSaved={refreshServiceRows}
        onUnsupported={() => {
          setMetaSupported(false);
          setMetaTarget(null);
        }}
      />
    </div>
  );
}
