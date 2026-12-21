// WorkflowBoard 巨石拆分 · 面板层：任务取消 Modal（TaskCancelModal）/ 任务巡检
// Drawer（TaskInspectionDrawer）。
// 逐字自 components/WorkflowBoard.tsx 搬移；仅加 `export`。
// 10/26：EventCard（card 视图单事件卡）随 card 视图退役删除；其独占的
// ProjectTimeline（timeline.tsx）/WorkflowEventsTimeline/干预三块引用一并移除。

import type * as ReactNS from "react";
import {
  type WorkflowEvent,
  type TaskExecutionMeta,
  cancelTask,
  classifyMetaError,
  getCachedRooms,
  getTaskMeta,
  httpErrorStatus,
  parseTaskMetaExecution,
  replanProject,
  reworkTask,
} from "../api";
import ArtifactLines from "../components/ArtifactLines";
import MdText from "../components/MdText";
import TruncatedId from "../components/TruncatedId";
import { RUNTIME_LABELS } from "../components/WorkerManageShared";
import { useThemeColors } from "../theme";
import { useT } from "../i18n";
import { canEditTaskMeta } from "../lib/metaEntry";
import TaskFileTraceSections from "../components/TaskFileTraceSections";
import { TaskHandoffRetry } from "../components/TaskHandoffRetry";
import { TaskReviewSection } from "./TaskReviewSection";
import { UserIcon } from "../components/icons";
import {
  shortActor,
  statusMeta,
  taskActionLabel,
  taskKindLabel,
  TERMINAL_NODE_STATUSES,
  nodeLabel,
  workflowStatusToTaskStatus,
} from "./helpers";
import { tasksForEvent } from "../lib/workflowTasks.ts";
import { OUTCOME_LABEL } from "../kanban/types";
import { nodeArtifactEntries, type MfgraphLocator } from "../lib/nodeWorkflowDetail";
import { roomDisplayName } from "../lib/projectRooms";

const host = window.QwenPaw.host;
const React = host.React;
const antd = host.antd;

/** Rework an accepted execution step and its downstream consumers. */
export function TaskReworkModal(props: {
  open: boolean;
  title: string;
  taskId: string;
  teamId?: string;
  submissionId: string;
  onClose: () => void;
  onDone?: () => void;
}) {
  const tr = useT();
  const [spec, setSpec] = React.useState("");
  const [note, setNote] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const ok = async () => {
    const s = spec.trim();
    const n = note.trim();
    if (!s || !n) return;
    setBusy(true);
    try {
      await reworkTask(props.taskId, props.teamId, props.submissionId, s, n);
      antd.message.success(tr("已提交返工"));
      setSpec("");
      setNote("");
      props.onClose();
      props.onDone?.();
    } catch (e) {
      antd.message.error(
        `${tr("返工失败")}${e instanceof Error ? `：${e.message}` : ""}`,
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <antd.Modal
      open={props.open}
      title={`${tr("返工")} — ${props.title}`}
      okText={tr("确认返工")}
      cancelText={tr("返回")}
      okButtonProps={{ disabled: !spec.trim() || !note.trim() }}
      confirmLoading={busy}
      onOk={() => void ok()}
      onCancel={() => {
        setSpec("");
        setNote("");
        props.onClose();
      }}
      width={460}
    >
      <div style={{ fontSize: 12, color: "#999", marginBottom: 8, lineHeight: 1.6 }}>
        {tr("将重新打开该执行步骤及依赖它的下游；上游和并行任务的结果保留。")}
      </div>
      <antd.Input.TextArea
        value={spec}
        onChange={(e: ReactNS.ChangeEvent<HTMLTextAreaElement>) =>
          setSpec(e.target.value)
        }
        aria-label={tr("返工要求（必填）")}
        placeholder={tr("返工要求（必填）")}
        rows={3}
        style={{ marginBottom: 8 }}
      />
      <antd.Input.TextArea
        value={note}
        onChange={(e: ReactNS.ChangeEvent<HTMLTextAreaElement>) =>
          setNote(e.target.value)
        }
        aria-label={tr("返工原因（必填，将通知团队）")}
        placeholder={tr("返工原因（必填，将通知团队）")}
        rows={2}
        maxLength={200}
      />
    </antd.Modal>
  );
}

/** 任务级取消 Modal（dashboard TaskDetailRow CancelTaskButton 同款语义：
 * reason 必填、非终态门控、上游 409 幂等收敛）。（P3
 * 对齐）：看板卡 + 任务巡检 Drawer 共用——此前只有看板卡有取消入口，
 * 拓扑/卡片视图点开任务详情后取消功能「消失」（dashboard 任务行始终可
 * 取消）。 */
export function TaskCancelModal(props: {
  open: boolean;
  title: string;
  taskId: string;
  onClose: () => void;
  onDone?: () => void;
}) {
  const tr = useT();
  const [reason, setReason] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const ok = async () => {
    const r = reason.trim();
    if (!r) return;
    setBusy(true);
    try {
      await cancelTask(props.taskId, r);
      antd.message.success(tr("任务已取消"));
      setReason("");
      props.onClose();
      props.onDone?.();
    } catch (e) {
      antd.message.error(
        `${tr("取消任务失败")}${e instanceof Error ? `：${e.message}` : ""}`,
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <antd.Modal
      open={props.open}
      title={`${tr("取消任务")} — ${props.title}`}
      okText={tr("确认取消")}
      cancelText={tr("返回")}
      okButtonProps={{ disabled: !reason.trim() }}
      confirmLoading={busy}
      onOk={() => void ok()}
      onCancel={() => {
        setReason("");
        props.onClose();
      }}
      width={440}
    >
      <div style={{ fontSize: 12, color: "#999", marginBottom: 8, lineHeight: 1.6 }}>
        {tr("取消将写入项目任务图并通知项目群；依赖此任务的任务将保持阻塞。")}
      </div>
      <antd.Input.TextArea
        value={reason}
        onChange={(e: ReactNS.ChangeEvent<HTMLTextAreaElement>) =>
          setReason(e.target.value)
        }
        aria-label={tr("取消原因（必填，将通知团队）")}
        placeholder={tr("取消原因（必填，将通知团队）")}
        rows={3}
        maxLength={200}
      />
    </antd.Modal>
  );
}

/** 0.5.2-beta7.1 缺陷5：看板卡「移出」——把任务移出项目任务板（从项目
 * 任务 DAG 删除，经 replan 提交剩余任务清单）。
 *
 * 语义边界（服务端 replan 契约，勿绕过）：
 * - 仅 active 项目 + dag 计划 + 无 in_progress/submitted 任务可 replan，
 *   否则 409——409 时给出可读错误（不静默）；
 * - 与「取消」的区别：取消=任务级终态（留已取消列、留痕）；移出=从项目
 *   任务图删除（项目 replan，不留任务节点）。
 * seedTasks = 调用方按当前项目节点剔除目标后的 replan 种子（taskId/
 * title/assignedTo/dependsOn；已存在 taskId 省略字段继承旧值）。
 */
export function TaskMoveOutModal(props: {
  open: boolean;
  title: string;
  runId: string;
  taskId: string;
  seedTasks: unknown[];
  onClose: () => void;
  onDone?: () => void;
}) {
  const tr = useT();
  const [busy, setBusy] = React.useState(false);
  const ok = async () => {
    setBusy(true);
    try {
      await replanProject(props.runId, props.seedTasks);
      antd.message.success(tr("已移出看板"));
      props.onClose();
      props.onDone?.();
    } catch (e) {
      const st = httpErrorStatus(e);
      if (st === 409) {
        antd.message.error(
          tr("移出失败：项目当前有进行中/待验收任务，或计划非 DAG/项目非 active——请等任务完成（或先取消）后再移出"),
        );
      } else {
        antd.message.error(
          `${tr("移出失败")}${e instanceof Error ? `：${e.message}` : ""}`,
        );
      }
    } finally {
      setBusy(false);
    }
  };
  return (
    <antd.Modal
      open={props.open}
      title={`${tr("移出看板")} — ${props.title}`}
      okText={tr("确认移出")}
      cancelText={tr("返回")}
      okButtonProps={{ danger: true }}
      confirmLoading={busy}
      onOk={() => void ok()}
      onCancel={props.onClose}
      width={440}
    >
      <div style={{ fontSize: 12, color: "#999", marginBottom: 8, lineHeight: 1.6 }}>
        {tr("将把该任务从项目任务图中删除（经 replan 提交剩余任务清单）；依赖它的任务将失去该前置依赖。与「取消」不同，移出不保留任务节点，操作不可恢复。")}
      </div>
    </antd.Modal>
  );
}

/** #1230 任务巡检 Drawer：任务级明细（正源 tasks_detail 强类型 taskDetails）
 * + 依赖（nodes 反推 dependsOn）+ tracing 过滤提示。
 * 入口 = 看板/卡片视图任务卡点击。数据边界：Matrix 降级轨事件无 taskDetails
 * → 显式提示，不编造。tracing 提示语义=过滤提示（值匹配 worker entry span
 * 的 agentteams.project.id / agentteams.task.id 属性，不构造 URL）。
 * 补 result_path 查看/下载（此前
 * 类型有字段、UI 不渲染）+ 任务级取消（走共享 TaskCancelModal）。 */
function fmtHistoryTime(ts: string): string {
  if (!ts) return "";
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return ts;
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function TaskInspectionDrawer(props: {
  ev: WorkflowEvent | null;
  taskId: string | null;
  onClose: () => void;
  /** 取消成功后父组件静默刷新（对齐看板卡 onTaskDone 语义）。 */
  onDone?: () => void;
  /** #1540 meta 编辑入口可见性（首次 GET 405/404 后父置 false 隐藏）。 */
  metaSupported?: boolean;
  /** #1540 打开任务 meta 编辑（同一共享弹窗；父组件持有目标态）。 */
  onOpenMeta?: (taskId: string, title: string) => void;
  /** Optional navigation actions shared with the project rail. */
  onOpenRoom?: (roomId: string) => void;
  onOpenArtifacts?: (locator: MfgraphLocator) => void;
}) {
  const t = useThemeColors();
  const tr = useT();
  const { ev, taskId, metaSupported, onOpenMeta, onOpenRoom, onOpenArtifacts } = props;
  // spec/结果产物/交付物的查看/下载/预览 = 共享
  // ArtifactLines（与拓扑任务详情行同一组件——预览态随组件内聚，
  // 本 Drawer 不再自持 preview/downloading）。
  // 任务级取消——与看板卡同一门控/同一共享 Modal。
  const [cancelOpen, setCancelOpen] = React.useState(false);
  const [reworkOpen, setReworkOpen] = React.useState(false);
  const open = ev !== null && taskId !== null;
  const tasks = ev ? tasksForEvent(ev) : [];
  const detail = taskId ? tasks.find((d) => d.task_id === taskId) : undefined;
  const node =
    ev && taskId ? (ev.nodes || []).find((n) => n.id === taskId) : undefined;
  const taskTitleOf = (id: string | undefined): string =>
    id ? tasks.find((td) => td.task_id === id)?.title || "" : "";
  const title =
    detail?.title ||
    (typeof node?.name === "string" && node.name.trim()) ||
    (node ? nodeLabel(node) : "") ||
    taskId ||
    tr("任务巡检");
  const deps = Array.from(
    new Set([
      ...(detail?.depends_on || []),
      ...(node?.dependsOn || []),
    ]),
  ).filter(Boolean);
  const depTitles = deps.map((id) => taskTitleOf(String(id))).filter(Boolean);
  const parentTitle =
    detail?.main_task_id && detail.main_task_id !== taskId
      ? taskTitleOf(detail.main_task_id)
      : "";
  const history = Array.isArray(detail?.history) ? detail.history : [];
  const deliverables = (
    Array.isArray(detail?.deliverables) ? detail.deliverables : []
  ).filter((d): d is string => typeof d === "string");
  const assignee =
    (typeof node?.subagent === "string" && node.subagent.trim()) ||
    detail?.assigned_to ||
    "";
  const status = String(node?.status || detail?.status || "");
  const meta = statusMeta(status);
  const kindName = taskKindLabel(detail?.task_kind);
  const specText = typeof detail?.spec === "string" ? detail.spec.trim() : "";
  const summaryText = typeof detail?.summary === "string" ? detail.summary.trim() : "";
  // Task rows often carry the spec as summary too; avoid rendering the same
  // markdown twice. Keep summary only when it adds information.
  const showSummary =
    Boolean(summaryText) &&
    (!specText || (!specText.includes(summaryText) && !summaryText.includes(specText)));
  const rawRoomName =
    detail?.room_title ||
    (detail?.room_id
      ? getCachedRooms()?.rooms?.find((r) => r.room_id === detail.room_id)?.name || ""
      : "");
  const roomName = roomDisplayName("task", rawRoomName, detail?.title || "");
  const artifactEntries = nodeArtifactEntries(detail);
  const deliverableCount = artifactEntries.filter(
    (entry) => entry.kind === "deliverable",
  ).length;
  const canCancel =
    !!taskId && status !== "" && !TERMINAL_NODE_STATUSES.includes(status);
  // Failed first handoff is only meaningful for a pending main task.
  const pendingMain =
    open &&
    workflowStatusToTaskStatus(status) === "pending" &&
    detail?.task_kind === "main";
  // R13：备注入口（复用 16.113 meta 编辑器；端点 405 → metaSupported=false 隐藏）。
  const canEditMeta = canEditTaskMeta(metaSupported, !!onOpenMeta);
  const canRework =
    !!taskId &&
    workflowStatusToTaskStatus(status) === "completed" &&
    detail?.task_kind === "execution" &&
    !!detail?.submission_id;
  // #1651（1.2.8 恢复围栏）：任务执行 / 恢复记录 = 任务 meta 的 execution 块，
  // Manager 只读面（写侧 POST /tasks/{id}/execution 要求 worker/team-leader
  // 服务账号身份——Manager 403，本面板无手动续跑动作）。按 open/taskId/team
  // 变化重取（ev 对象身份随看板每次渲染变化，不入依赖）。
  const teamId = ev?.team_id;
  const [execState, setExecState] = React.useState<
    { exec: TaskExecutionMeta | null; error: string | null } | null
  >(null);
  React.useEffect(() => {
    if (!open || !taskId) {
      setExecState(null);
      return;
    }
    let cancelled = false;
    setExecState(null);
    (async () => {
      try {
        const res = await getTaskMeta(taskId, teamId);
        if (!cancelled)
          setExecState({
            exec: parseTaskMetaExecution(res.text),
            error: null,
          });
      } catch (err) {
        if (cancelled) return;
        const kind = classifyMetaError(err);
        // 405（老控制器无路由）/ 404（TaskMeta 未落盘）= 无数据不显；其余诚实显形。
        setExecState(
          kind === "unsupported" || kind === "not_found"
            ? { exec: null, error: null }
            : {
                exec: null,
                error: err instanceof Error ? err.message : String(err),
              },
        );
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, taskId, teamId]);
  const ex = execState?.exec ?? null;
  const cp = ex?.checkpoint;
  const cpTotal = cp ? cp.completed_steps.length + cp.remaining_steps.length : 0;
  const cpPct =
    cp && cpTotal > 0
      ? Math.round((cp.completed_steps.length / cpTotal) * 100)
      : 0;
  return (
    <antd.Drawer
      open={open}
      onClose={props.onClose}
      width="min(480px, 100vw)"
      title={
        <span
          style={{
            fontSize: 14.5,
            fontWeight: 600,
            lineHeight: 1.4,
            overflowWrap: "anywhere",
          }}
        >
          {title}
        </span>
      }
    >
      {!ev || !taskId ? null : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "minmax(0, 1fr)",
            gap: 12,
            fontSize: 12.5,
            minWidth: 0,
            overflowWrap: "anywhere",
          }}
        >
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
            <antd.Tag color={meta.color} style={{ margin: 0 }}>
              {meta.label}
            </antd.Tag>
            {kindName ? <antd.Tag style={{ margin: 0 }}>{kindName}</antd.Tag> : null}
            {assignee ? (
              <antd.Tag style={{ margin: 0, maxWidth: "100%", overflow: "hidden" }}>
                <UserIcon size={11} style={{ verticalAlign: "-1px", marginRight: 2 }} /> {tr("执行者")}: {shortActor(assignee)}
              </antd.Tag>
            ) : null}
            {roomName ? (
              onOpenRoom && detail?.room_id ? (
                <antd.Button
                  size="small"
                  type="link"
                  style={{
                    padding: 0,
                    height: "auto",
                    maxWidth: "100%",
                    minWidth: 0,
                    whiteSpace: "normal",
                    textAlign: "left",
                    lineHeight: 1.5,
                    overflowWrap: "anywhere",
                  }}
                  onClick={() => onOpenRoom(detail.room_id as string)}
                >
                  {tr("房间")}: {roomName}
                </antd.Button>
              ) : (
                <span style={{ color: t.textSecondary, fontSize: 12 }}>{tr("房间")}: {roomName}</span>
              )
            ) : null}
            {/* #1540：任务 meta 编辑入口 + 取消——同一右对齐操作区。 */}
            {canEditMeta || canCancel || canRework ? (
              <span style={{ marginLeft: "auto", display: "flex", gap: 4, flexWrap: "wrap" }}>
                {canEditMeta ? (
                  <antd.Button
                    size="small"
                    type="text"
                    title={tr("打开任务备注（meta.json）")}
                    onClick={() => onOpenMeta?.(taskId, title)}
                  >
                    {tr("备注")}
                  </antd.Button>
                ) : null}
                {canRework ? (
                  <antd.Button
                    size="small"
                    type="text"
                    title={tr("重新打开该执行步骤及依赖它的下游")}
                    onClick={() => setReworkOpen(true)}
                  >
                    {tr("返工")}
                  </antd.Button>
                ) : null}
                {canCancel ? (
                  <antd.Button
                    size="small"
                    danger
                    onClick={() => setCancelOpen(true)}
                  >
                    {tr("取消任务")}
                  </antd.Button>
                ) : null}
              </span>
            ) : null}
          </div>
          {ev.title || ev.runId ? (
            <div style={{ fontSize: 12, color: t.textSecondary }}>
              {tr("所属项目")}: {ev.title || ev.runId}
            </div>
          ) : null}
          {parentTitle ? (
            <div style={{ fontSize: 12, color: t.textSecondary }}>
              {tr("上级任务")}: {parentTitle}
            </div>
          ) : null}
          {detail ? (
            <div
              style={{
                display: "flex",
                gap: 10,
                flexWrap: "wrap",
                alignItems: "center",
                minWidth: 0,
                fontSize: 11,
                color: t.textSecondary,
              }}
            >
              {detail.creator_id ? (
                <span>{tr("创建者")}: {shortActor(detail.creator_id)}</span>
              ) : null}
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 4,
                  minWidth: 0,
                }}
              >
                {tr("任务 ID")}: <TruncatedId value={taskId} label={tr("任务 ID")} />
              </span>
            </div>
          ) : null}
          {taskId && pendingMain ? (
            <TaskHandoffRetry
              taskId={taskId}
              teamId={ev.team_id}
              active={open}
            />
          ) : null}
          {!detail ? (
            <div style={{ color: t.textSecondary, fontSize: 12 }}>
              {tr("无任务级明细——正源任务图有该任务，但 TaskMeta 未落盘（或 Matrix 降级轨无 tasks_detail）")}
            </div>
          ) : (
            <>
              <div>
                <div style={{ color: t.textSecondary, fontSize: 11, marginBottom: 5 }}>
                  {tr("概览")}
                </div>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(94px, 1fr))",
                    gap: 6,
                  }}
                >
                  {[
                    { label: tr("依赖任务"), value: deps.length },
                    { label: tr("交付物"), value: deliverableCount },
                    { label: tr("状态历史"), value: history.length },
                  ].map((item) => (
                    <div
                      key={item.label}
                      style={{
                        border: `1px solid ${t.border}`,
                        borderRadius: 6,
                        padding: "6px 8px",
                        background: t.cardBg,
                      }}
                    >
                      <div style={{ fontSize: 10.5, color: t.textSecondary }}>
                        {item.label}
                      </div>
                      <div style={{ fontSize: 17, fontWeight: 600, lineHeight: 1.3 }}>
                        {item.value}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              {showSummary ? (
                <div>
                  <div style={{ color: t.textSecondary, fontSize: 11, marginBottom: 3 }}>{tr("摘要")}</div>
                  <div style={{ lineHeight: 1.6, fontSize: 12.5 }}>
                    <MdText text={summaryText} compact maxLength={500} />
                  </div>
                </div>
              ) : null}
              {specText ? (
                <div>
                  <div style={{ color: t.textSecondary, fontSize: 11, marginBottom: 3 }}>{tr("任务说明")}</div>
                  <div style={{ lineHeight: 1.6, fontSize: 12.5, padding: 8, border: `1px solid ${t.border}`, borderRadius: 6, background: t.popoverBg }}>
                    <MdText text={specText} compact maxLength={900} />
                  </div>
                </div>
              ) : null}
              {detail.result_status ? (
                <div>
                  <div style={{ color: t.textSecondary, fontSize: 11, marginBottom: 3 }}>{tr("验收结果")}</div>
                  <div>{tr(OUTCOME_LABEL[detail.result_status as keyof typeof OUTCOME_LABEL] || detail.result_status)}</div>
                </div>
              ) : null}
              <TaskReviewSection
                taskId={taskId}
                teamId={ev.team_id}
                enabled={workflowStatusToTaskStatus(status) === "submitted"}
                onDone={props.onDone}
              />
              {detail.cancel_reason ? (
                <div>
                  <div style={{ color: t.textSecondary, fontSize: 11, marginBottom: 3 }}>{tr("取消原因")}</div>
                  <div>{detail.cancel_reason}</div>
                </div>
              ) : null}
              {/* #1651（1.2.8 恢复围栏）：任务执行 / 恢复记录——task meta 的
               execution 块只读显形。无数据 / 形状不符 / 老控制器 → 本节不显。 */}
              {execState && execState.error ? (
                <div style={{ fontSize: 11, color: t.textSecondary }}>
                  {tr("读取任务执行状态失败")}:{" "}
                  <span style={{ fontFamily: "monospace" }}>{execState.error}</span>
                </div>
              ) : null}
              {ex ? (
                <div>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                    <span style={{ color: t.textSecondary, fontSize: 11 }}>{tr("运行时执行")}</span>
                    <antd.Tag
                      color={
                        ex.state === "needs_verification"
                          ? "orange"
                          : ex.state === "released"
                            ? "green"
                            : ex.state === "cancelled"
                              ? "default"
                              : "blue"
                      }
                      style={{ margin: 0 }}
                    >
                      {ex.state === "active"
                        ? tr("执行中")
                        : ex.state === "needs_verification"
                          ? tr("待核验")
                          : ex.state === "released"
                            ? tr("已释放")
                            : ex.state === "cancelled"
                              ? tr("已取消")
                              : ex.state}
                    </antd.Tag>
                    {!TERMINAL_NODE_STATUSES.includes(status) ? (
                      <antd.Tag color="volcano" style={{ margin: 0 }}>{tr("可恢复任务")}</antd.Tag>
                    ) : null}
                    {ex.handoff_id ? (
                      <antd.Tag color="purple" style={{ margin: 0, maxWidth: "100%", overflow: "hidden" }}>
                        {tr("运行时交接恢复")} · {ex.handoff_id}
                      </antd.Tag>
                    ) : null}
                  </div>
                  <div style={{ fontSize: 11.5, display: "grid", gap: 2, marginTop: 4 }}>
                    <div>
                      {tr("运行时")}: {RUNTIME_LABELS[ex.runtime] ?? ex.runtime} · {tr("代")}:{" "}
                      <span style={{ fontFamily: "monospace" }}>{ex.generation}</span>
                    </div>
                    <div>
                      {tr("实例")}: <span style={{ fontFamily: "monospace", overflowWrap: "anywhere" }}>{ex.instance_id}</span>
                    </div>
                    <div>
                      {tr("进程")}: <span style={{ fontFamily: "monospace", overflowWrap: "anywhere" }}>{ex.process_id}</span>
                    </div>
                  </div>
                  {cp ? (
                    <div style={{ marginTop: 6, display: "grid", gap: 4 }}>
                      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                        <antd.Progress percent={cpPct} size="small" style={{ width: 130, margin: 0 }} />
                        <span style={{ fontSize: 11, color: t.textSecondary }}>
                          {tr("检查点 v{v} · 已完成 {n} / 剩余 {m}", { v: cp.version, n: cp.completed_steps.length, m: cp.remaining_steps.length })}
                        </span>
                      </div>
                      {cp.operation || cp.delivery ? (
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                          {cp.operation ? (
                            <antd.Tag
                              color={cp.operation.state === "verified" ? "green" : cp.operation.state === "unknown" ? "orange" : "blue"}
                              style={{ margin: 0, maxWidth: "100%", overflow: "hidden" }}
                            >
                              {tr("核验操作：{s}", {
                                s:
                                  cp.operation.state === "verified"
                                    ? tr("已核验")
                                    : cp.operation.state === "started"
                                      ? tr("已启动")
                                      : cp.operation.state === "unknown"
                                        ? tr("未知")
                                        : cp.operation.state,
                              })}
                            </antd.Tag>
                          ) : null}
                          {cp.delivery ? (
                            <antd.Tag color={cp.delivery === "delivered" ? "green" : "gold"} style={{ margin: 0 }}>
                              {cp.delivery === "delivered" ? tr("已投递") : cp.delivery === "pending" ? tr("待投递") : cp.delivery}
                            </antd.Tag>
                          ) : null}
                        </div>
                      ) : null}
                      {cp.result ? (
                        <div style={{ fontSize: 11 }}>
                          {tr("结果产物")}: <span style={{ fontFamily: "monospace", overflowWrap: "anywhere" }}>{cp.result.key}</span>
                        </div>
                      ) : null}
                      {cp.saved_at ? (
                        <div style={{ fontSize: 10.5, color: t.textSecondary }}>
                          {tr("保存于")}: {cp.saved_at}
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                  <div style={{ color: t.textSecondary, fontSize: 10.5, marginTop: 5, lineHeight: 1.5 }}>
                    {tr("恢复由 worker 自动认领：实例重启或交接完成后，该实例的 worker 重新认领并续跑（worker 侧恢复协议；本面板只读，无手动续跑动作）")}
                  </div>
                </div>
              ) : null}
              {/* 共享 ArtifactLines（与拓扑任务详情行
 同一组件——monospace 路径 + 查看内联预览 + 下载）。 */}
              <ArtifactLines
                runId={ev.runId}
                taskId={taskId}
                lines={[
                  ...(detail.spec_path
                    ? [{ label: tr("任务规格"), path: detail.spec_path }]
                    : []),
                  ...(detail.result_path
                    ? [{ label: tr("结果产物"), path: detail.result_path }]
                    : []),
                  ...deliverables.map((d) => ({
                    label: tr("交付物"),
                    path: d,
                  })),
                ]}
              />
              {onOpenArtifacts && artifactEntries.some((a) => a.mfgraph) ? (
                <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                  {artifactEntries
                    .filter((a) => a.mfgraph)
                    .map((a) => (
                      <antd.Button
                        key={a.path}
                        size="small"
                        type="link"
                        style={{ padding: 0, height: "auto", fontSize: 12 }}
                        onClick={() => onOpenArtifacts(a.mfgraph as MfgraphLocator)}
                      >
                        {tr("在产物中打开")}
                      </antd.Button>
                    ))}
                </div>
              ) : null}
              {depTitles.length > 0 ? (
                <div>
                  <div style={{ color: t.textSecondary, fontSize: 11, marginBottom: 3 }}>{tr("依赖任务")}</div>
                  <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                    {depTitles.map((label) => (
                      <antd.Tag key={label} color="geekblue" style={{ margin: 0, whiteSpace: "normal", height: "auto", padding: "0 6px", lineHeight: "20px" }}>
                        {label}
                      </antd.Tag>
                    ))}
                  </div>
                </div>
              ) : null}
              {history.length > 0 ? (
                <div>
                  <div style={{ color: t.textSecondary, fontSize: 11, marginBottom: 6 }}>
                    {tr("状态转换（{n}，新→旧）", { n: history.length })}
                  </div>
                  <antd.Timeline
                    items={[...history].reverse().map((h, i) => {
                      const from = h.from ? statusMeta(h.from) : null;
                      const to = statusMeta(h.to);
                      return {
                        key: h.seq ?? i,
                        color: to.color,
                        children: (
                          <div style={{ fontSize: 12, lineHeight: 1.5, paddingBottom: 2 }}>
                            <div>
                              {from ? <span style={{ color: t.textSecondary }}>{from.label} → </span> : null}
                              <span style={{ fontWeight: 600, color: to.color }}>{to.label}</span>
                              {h.action ? <span style={{ color: t.textSecondary }}> · {taskActionLabel(h.action)}</span> : null}
                              {h.actor ? <span style={{ color: t.textSecondary }}> · {shortActor(h.actor)}</span> : null}
                            </div>
                            <div style={{ color: t.textSecondary, fontSize: 11 }}>
                              {fmtHistoryTime(h.ts)}
                              {h.note ? ` · ${h.note}` : ""}
                            </div>
                          </div>
                        ),
                      };
                    })}
                  />
                </div>
              ) : null}
            </>
          )}
          <TaskFileTraceSections taskId={taskId} />
          <details style={{ fontSize: 12 }}>
            <summary style={{ cursor: "pointer", color: t.textSecondary, fontSize: 11 }}>
              {tr("技术信息")}
            </summary>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "minmax(0, 1fr)",
                gap: 6,
                marginTop: 8,
                minWidth: 0,
              }}
            >
              <div style={{ display: "flex", gap: 8, alignItems: "center", minWidth: 0 }}>
                <span style={{ color: t.textSecondary, minWidth: 62 }}>{tr("任务 ID")}</span>
                <TruncatedId value={taskId} label={tr("任务 ID")} />
              </div>
              {detail?.room_id ? (
                <div style={{ display: "flex", gap: 8, alignItems: "center", minWidth: 0 }}>
                  <span style={{ color: t.textSecondary, minWidth: 62 }}>{tr("房间 ID")}</span>
                  <TruncatedId value={detail.room_id} label={tr("房间 ID")} />
                </div>
              ) : null}
              {ev.runId ? (
                <div style={{ display: "flex", gap: 8, alignItems: "center", minWidth: 0 }}>
                  <span style={{ color: t.textSecondary, minWidth: 62 }}>{tr("项目")}</span>
                  <TruncatedId value={ev.runId} label={tr("项目")} />
                </div>
              ) : null}
              <div style={{ fontSize: 11, color: t.textSecondary }}>
                {tr("tracing 过滤提示")}:{" "}
                <antd.Typography.Text
                  copyable={{ text: `agentteams.project.id=${ev.runId} · agentteams.task.id=${taskId}` }}
                  style={{ fontFamily: "monospace", fontSize: 11, wordBreak: "break-all" }}
                >
                  agentteams.project.id={ev.runId} · agentteams.task.id={taskId}
                </antd.Typography.Text>
              </div>
            </div>
          </details>
        </div>
      )}
      {ev && taskId ? (
        <TaskCancelModal
          open={cancelOpen}
          title={title}
          taskId={taskId}
          onClose={() => setCancelOpen(false)}
          onDone={props.onDone}
        />
      ) : null}
      {ev && taskId && detail?.submission_id ? (
        <TaskReworkModal
          open={reworkOpen}
          title={title}
          taskId={taskId}
          teamId={ev.team_id}
          submissionId={detail.submission_id}
          onClose={() => setReworkOpen(false)}
          onDone={props.onDone}
        />
      ) : null}
    </antd.Drawer>
  );
}
