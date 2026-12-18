// 看板卡片层：TaskCard（hover 预览）/ TaskPreview（Popover 内容）/
// TaskDetailSheet（antd Drawer 详情）/ 徽章族 / 子任务进度 / 协作房间操作。
// 逐件移植 dashboard tasks-section 同名组件，React 面换成宿主桥
// （window.QwenPaw.host.React + antd），Tailwind 类换内联样式 + 主题色。
//
// 为什么 hover 预览用手动 250/200ms 计时器而非 antd Popover 自带延时：
// dashboard 的语义是「指针进卡 250ms 后开预览、指针出卡 200ms 后关、
// 指针进预览区即续命」——antd 的 mouseEnterDelay/mouseLeaveDelay 只覆盖
// 卡→预览单向延时，且无「预览区驻留续命」语义（antd 的 open 由 onOpenChange
// 接管后延时失效）。手动计时器把 dashboard 行为逐条复现，包括触摸设备
// （pointerType === 'touch'）不触发 hover 预览（触屏误触防护，dashboard
// event.pointerType 守卫同款）。

import type * as ReactNS from "react";
import { useThemeColors } from "../theme";
import { useT } from "../i18n";
import {
  CheckIcon,
  DoorIcon,
  MessageIcon,
  TargetIcon,
  WarnIcon,
} from "../components/icons";
import {
  displayTime,
  shortId,
  subtaskProgress,
  subtasksOf,
} from "./model";
import type {
  BoardProject,
  BoardTask,
  KanbanColumnDef,
  ProjectStatus,
  TaskStatus,
} from "./types";
import {
  KANBAN_COLUMNS,
  OUTCOME_COLOR,
  OUTCOME_LABEL,
  PROJECT_STATUS_COLOR,
  PROJECT_STATUS_LABEL,
} from "./types";
import {
  fetchTaskFiles,
  fetchTaskTraces,
  useTaskMeta,
  type TaskFileEntry,
  type TaskTracesSummary,
} from "./api";
import { emitPendingNav, setPendingChatRoomId } from "../pending/store";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;
const antd = host.antd;

/** 主路由路径（index.tsx route.add 登记的同一路径——房间深链回跳用）。 */
const MAIN_ROUTE = "/plugin/agentteams-qwenpaw-workbench";
/** 跨页房间交接键（sessionStorage 一次性：刷新重放风险 = 0，消费后即删）。 */
const ROOM_HANDOFF_KEY = "agentteams-wb-room-handoff";

/** 进入协作房间/来源会话：写会话交接 + pending 指针（双保险：宿主 SPA 导航
 * 走内存指针，整页重载走 sessionStorage——两条路径 WorkbenchPage 挂载时
 * 各自消费其一）+ 跳主路由。 */
export function gotoRoom(roomId: string): void {
  if (!roomId) return;
  try {
    sessionStorage.setItem(ROOM_HANDOFF_KEY, roomId);
  } catch {
    // 隐私模式 sessionStorage 不可写——内存指针仍生效，不阻断跳转。
  }
  setPendingChatRoomId(roomId);
  emitPendingNav();
  window.location.assign(MAIN_ROUTE);
}

/** 状态徽标（dashboard StatusBadge：色点 + 文案，无边框胶囊——
 * 看板卡密度高，胶囊太占位）。 */
export function StatusBadge({ status }: { status: TaskStatus }) {
  const tr = useT();
  const col = KANBAN_COLUMNS.find((c) => c.key === status) as KanbanColumnDef;
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 4,
        fontSize: 11,
        lineHeight: "16px",
        color: col.color,
        whiteSpace: "nowrap",
      }}
    >
      <i
        style={{
          width: 6,
          height: 6,
          borderRadius: "50%",
          background: col.color,
          display: "inline-block",
        }}
      />
      {tr(col.zh)}
    </span>
  );
}

export function ProjectStatusBadge({ status }: { status: ProjectStatus }) {
  const tr = useT();
  const label = PROJECT_STATUS_LABEL[status] ?? status;
  const color = PROJECT_STATUS_COLOR[status] ?? "#8c8c8c";
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 4,
        fontSize: 11,
        lineHeight: "16px",
        color,
        whiteSpace: "nowrap",
      }}
    >
      <i
        style={{
          width: 6,
          height: 6,
          borderRadius: "50%",
          background: color,
          display: "inline-block",
        }}
      />
      {tr(label)}
    </span>
  );
}

export function OutcomeBadge({ task }: { task: BoardTask }) {
  const tr = useT();
  if (!task.outcome) return null;
  const color = OUTCOME_COLOR[task.outcome];
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 4,
        fontSize: 11,
        lineHeight: "16px",
        color,
        whiteSpace: "nowrap",
      }}
    >
      {task.outcome === "SUCCESS" || task.outcome === "SUCCESS_WITH_NOTES" ? (
        <CheckIcon size={11} style={{ color }} />
      ) : (
        <WarnIcon size={11} style={{ color }} />
      )}
      {tr(OUTCOME_LABEL[task.outcome])}
    </span>
  );
}

export function SubtaskProgress({
  task,
  tasks,
}: {
  task: BoardTask;
  tasks: BoardTask[];
}) {
  const { total, completed, percent } = subtaskProgress(task, tasks);
  if (total === 0) return null;
  return (
    <div style={{ marginTop: 6, display: "flex", alignItems: "center", gap: 6 }}>
      <antd.Progress
        type="circle"
        size={14}
        percent={percent}
        strokeColor={completed === total ? "#52c41a" : "#722ed1"}
        strokeWidth={4}
        format={(p: number) => String(p)}
        style={{ margin: 0, fontSize: 8, lineHeight: "14px" }}
      />
      <span style={{ fontSize: 11, color: "rgba(127,127,127,0.6)" }}>
        {completed}/{total}
      </span>
    </div>
  );
}

function OverflowText({
  text,
  lines = 2,
  style,
}: {
  text: string;
  lines?: number;
  style?: ReactNS.CSSProperties;
}) {
  if (!text) return null;
  return (
    <span
      title={text}
      style={{
        display: "-webkit-box",
        WebkitLineClamp: lines,
        WebkitBoxOrient: "vertical",
        overflow: "hidden",
        ...style,
      }}
    >
      {text}
    </span>
  );
}

/** 协作房间操作（dashboard TaskRoomActions：进入协作房间 / 查看来源会话）。
 * 工作台的「进入房间」= 深链回主路由 + 房间指针（工作台无房间成员校验面，
 * dashboard 的 useChatRoomAccess「尚未加入协作房间」门控降级为：跳转后由
 * 主路由的房间列表兜底——未加入的房间不会出现在聊天列表，用户自行可见）。
 * awaitingDispatch（pending 且无 executionRoomId）→ 只给来源会话入口，
 * 协作房间入口置灰「等待派发」。compact = 卡内紧凑行（icon + 文案）；
 * 非 compact = 详情区按钮行。
 */
export function TaskRoomActions({
  task,
  tasks,
  compact = true,
}: {
  task: BoardTask;
  tasks: BoardTask[];
  compact?: boolean;
}) {
  const tr = useT();
  // dashboard executionTask 同款：取带 executionRoomId 的子任务，否则取
  // 非 pending 子任务，否则任务自身——协作房间入口指向真正在跑的房间。
  const children = subtasksOf(task, tasks);
  const executionTask =
    children.find((c) => c.executionRoomId) ||
    children.find((c) => c.status !== "pending") ||
    task;
  const awaitingDispatch =
    task.status === "pending" && !executionTask.executionRoomId;
  const btnStyle: ReactNS.CSSProperties = compact
    ? { fontSize: 11, height: 22, paddingInline: 6 }
    : { fontSize: 12, height: 28, paddingInline: 10 };
  return (
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
      <antd.Button
        size="small"
        icon={<DoorIcon size={12} />}
        disabled={awaitingDispatch}
        style={btnStyle}
        onClick={() => gotoRoom(executionTask.executionRoomId)}
        title={awaitingDispatch ? tr("等待派发后创建协作房间") : executionTask.executionRoomId}
      >
        {awaitingDispatch ? tr("等待派发") : tr("进入协作房间")}
      </antd.Button>
      {task.roomId ? (
        <antd.Button
          size="small"
          type="text"
          icon={<MessageIcon size={12} />}
          style={btnStyle}
          onClick={() => gotoRoom(task.roomId)}
          title={task.roomId}
        >
          {tr("查看来源会话")}
        </antd.Button>
      ) : null}
    </div>
  );
}

/** 任务卡（dashboard TaskCard 移植：hover 预览 + 键盘 + 点击开详情）。
 * showStatus=false = 看板列内（列头已表明状态，卡上不再重复状态徽标，
 * 只留进行中 spinner）；showStatus=true = 项目详情主任务网格（需要状态）。
 */
export function TaskCard({
  task,
  tasks,
  projects = [],
  showStatus = false,
  onOpenDetails,
}: {
  task: BoardTask;
  tasks: BoardTask[];
  projects?: BoardProject[];
  showStatus?: boolean;
  onOpenDetails?: (task: BoardTask) => void;
}) {
  const t = useThemeColors();
  const tr = useT();
  const [previewOpen, setPreviewOpen] = React.useState(false);
  const openTimerRef = React.useRef<number | null>(null);
  const closeTimerRef = React.useRef<number | null>(null);

  const clearTimers = React.useCallback(() => {
    if (openTimerRef.current !== null) {
      window.clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const schedulePreview = React.useCallback(
    (open: boolean) => {
      clearTimers();
      if (open) {
        openTimerRef.current = window.setTimeout(() => setPreviewOpen(true), 250);
      } else {
        closeTimerRef.current = window.setTimeout(() => setPreviewOpen(false), 200);
      }
    },
    [clearTimers],
  );

  React.useEffect(() => clearTimers, [clearTimers]);

  const onPointerEnter = (e: ReactNS.PointerEvent) => {
    if (e.pointerType === "touch") return;
    schedulePreview(true);
  };
  const onPointerLeave = () => schedulePreview(false);

  const openDetails = () => {
    clearTimers();
    setPreviewOpen(false);
    onOpenDetails?.(task);
  };

  // 键盘：Enter/Space 开详情、Escape 关预览（dashboard handleActivate 同款）。
  const onKeyDown = (e: ReactNS.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      openDetails();
    } else if (e.key === "Escape") {
      clearTimers();
      setPreviewOpen(false);
    }
  };

  // 焦点进卡自身 = 键盘导航到达 → 开预览（dashboard onFocus self 守卫同款）。
  const onFocus = (e: ReactNS.FocusEvent) => {
    if (e.target === e.currentTarget) schedulePreview(true);
  };
  const onBlur = (e: ReactNS.FocusEvent) => {
    if (!(e.relatedTarget instanceof Node && e.currentTarget.contains(e.relatedTarget))) {
      schedulePreview(false);
    }
  };

  const content = (
    <div
      role="button"
      tabIndex={0}
      aria-pressed={previewOpen}
      style={{
        display: "block",
        width: "100%",
        textAlign: "left",
        background: t.cardBg,
        border: `1px solid ${t.border}`,
        borderRadius: 8,
        padding: "8px 10px",
        cursor: "pointer",
        transition: "border-color 120ms, box-shadow 120ms",
        boxShadow: previewOpen ? `0 0 0 2px ${t.accentBg}` : undefined,
        outline: "none",
      }}
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
      onFocus={onFocus}
      onBlur={onBlur}
      onClick={openDetails}
      onKeyDown={onKeyDown}
    >
      <div style={{ display: "flex", alignItems: "flex-start", gap: 6 }}>
        {task.status === "in_progress" && !showStatus ? (
          <antd.Spin size="small" style={{ marginTop: 2 }} />
        ) : null}
        <OverflowText
          text={task.title}
          style={{ fontSize: 13, fontWeight: 500, color: t.text, flex: 1 }}
        />
      </div>
      <div style={{ marginTop: 6, display: "flex", gap: 8, alignItems: "center" }}>
        {showStatus ? <StatusBadge status={task.status} /> : null}
        <OutcomeBadge task={task} />
        {task.dependsOn.length > 0 ? (
          <span style={{ fontSize: 11, color: "#faad14" }}>
            {tr("依赖")} {task.dependsOn.length}
          </span>
        ) : null}
      </div>
      <div
        style={{
          marginTop: 6,
          fontFamily: "monospace",
          fontSize: 10,
          color: t.textSecondary,
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
        }}
        title={task.runId}
      >
        {shortId(task.runId, 22)}
      </div>
      {task.assignedTo ? (
        <OverflowText
          text={task.assignedTo}
          lines={1}
          style={{ display: "block", marginTop: 4, fontSize: 11, color: t.textSecondary }}
        />
      ) : null}
      {task.createdAt ? (
        <div style={{ marginTop: 4, fontSize: 10, color: t.textSecondary, opacity: 0.7 }}>
          {displayTime(task.createdAt)}
        </div>
      ) : null}
      <div style={{ marginTop: 8 }}>
        <SubtaskProgress task={task} tasks={tasks} />
      </div>
      <div style={{ marginTop: 8 }}>
        <TaskRoomActions task={task} tasks={tasks} compact />
      </div>
    </div>
  );

  return (
    <antd.Popover
      open={previewOpen}
      onOpenChange={() => undefined}
      placement="right"
      arrow={false}
      overlayInnerStyle={{
        width: 600,
        maxWidth: "calc(100vw - 32px)",
        maxHeight: "calc(100vh - 80px)",
        overflowY: "auto",
        padding: 16,
        background: t.popoverBg,
        color: t.text,
      }}
      onPointerEnter={clearTimers}
      onPointerLeave={() => schedulePreview(false)}
      content={
        <TaskPreview task={task} tasks={tasks} projects={projects} onOpenDetails={openDetails} />
      }
    >
      {content}
    </antd.Popover>
  );
}

import { buildWorkflowDag, WorkflowDagSvg, type DagNodeColor } from "../components/WorkflowDag";
import { dagNodeColors } from "../workflowboard/helpers";

export function TaskPreview({
  task,
  tasks,
  projects = [],
  onOpenDetails,
}: {
  task: BoardTask;
  tasks: BoardTask[];
  projects?: BoardProject[];
  onOpenDetails: (task: BoardTask) => void;
}) {
  const t = useThemeColors();
  const tr = useT();
  const descendants = subtasksOf(task, tasks);
  const needMeta =
    descendants.length === 0 &&
    (task.status !== "pending" || task.executionRoomId !== "");
  const { meta, loading, error } = useTaskMeta(
    needMeta ? task.runId : null,
    task.teamId,
  );
  // 当前进展 = 最后一条 report_progress 的 note（dashboard 同款——
  // 状态转换审计里的进展上报，比 summary 字段更新）。
  const latestProgress =
    (meta?.history || [])
      .filter((h) => h.action === "report_progress" && h.note)
      .pop()?.note || null;
  // 预览 DAG：有子任务 = 任务 + 后代（依赖裁剪到集合内，集合外的
  // 依赖成 externalDeps 不影响布局）；无子任务 = 同项目全任务 DAG。
  const dag = React.useMemo(() => {
    const pool =
      descendants.length > 0
        ? [task, ...descendants]
        : tasks.filter(
            (x) => x.projectId === task.projectId && x.teamId === task.teamId,
          );
    const ids = new Set(pool.map((x) => x.runId));
    return buildWorkflowDag(
      pool.map((x) => ({
        id: x.runId,
        name: x.title,
        status: x.status,
        dependsOn: (x.dependsOn || []).filter((d) => ids.has(d)),
        subagent: x.assignedTo || undefined,
      })),
    );
  }, [task, tasks, descendants]);
  const nodeColors = React.useMemo(
    () => dagNodeColors(t) as unknown as Record<string, DagNodeColor>,
    [t],
  );
  const proj = projects.find((p) => p.runId === task.projectId) || null;
  const dl: Array<[string, ReactNS.ReactNode]> = [
    [tr("创建时间"), task.createdAt ? displayTime(task.createdAt) : "—"],
    [tr("负责团队"), task.teamId || "—"],
    [
      task.assignedTo ? tr("负责人") : tr("Worker 成员"),
      task.assignedTo || "—",
    ],
    [
      tr("来源会话"),
      task.roomId ? (
        <span
          style={{ borderBottom: "1px dotted " + t.textSecondary, cursor: "pointer" }}
          onClick={() => gotoRoom(task.roomId)}
        >
          {shortId(task.roomId, 18)}
        </span>
      ) : (
        "—"
      ),
    ],
  ];
  return (
    <div style={{ fontSize: 12 }}>
      <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 8 }}>
        <StatusBadge status={task.status} />
        <OverflowText text={task.title} style={{ fontSize: 14, fontWeight: 600, color: t.text, flex: 1 }} />
      </div>
      <SubtaskProgress task={task} tasks={tasks} />
      <dl
        style={{
          display: "grid",
          gridTemplateColumns: "auto 1fr",
          gap: "4px 12px",
          margin: "10px 0",
          fontSize: 12,
        }}
      >
        {dl.map(([k, v], i) => (
          <React.Fragment key={i}>
            <dt style={{ color: t.textSecondary }}>{k}</dt>
            <dd style={{ margin: 0, color: t.text }}>{v}</dd>
          </React.Fragment>
        ))}
      </dl>
      <div style={{ margin: "10px 0" }}>
        <div style={{ fontWeight: 600, color: t.text, marginBottom: 4 }}>{tr("当前进展")}</div>
        {loading ? (
          <antd.Spin size="small" />
        ) : error ? (
          <div style={{ color: t.fail, display: "flex", gap: 8, alignItems: "center" }}>
            <span>{tr("进展加载失败")}</span>
            <antd.Button size="small" type="link">{tr("重试")}</antd.Button>
          </div>
        ) : latestProgress ? (
          <OverflowText text={latestProgress} style={{ color: t.text }} />
        ) : (
          <span style={{ color: t.textSecondary }}>{tr("暂无进展")}</span>
        )}
      </div>
      <div style={{ margin: "10px 0" }}>
        <div style={{ fontWeight: 600, color: t.text, marginBottom: 4 }}>{tr("子任务分工与依赖")}</div>
        {descendants.length > 0 || dag.nodes.length > 1 ? (
          <div style={{ border: "1px solid " + t.border, borderRadius: 8, padding: 8, overflowX: "auto" }}>
            {proj ? (
              <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 6, fontSize: 11 }}>
                <span style={{ fontWeight: 600 }}>{proj.name}</span>
                <ProjectStatusBadge status={proj.status} />
              </div>
            ) : null}
            <WorkflowDagSvg
              dag={dag}
              nodeColors={nodeColors}
              nodeWidth={190}
              nodeHeight={40}
              gapY={64}
              onNodeClick={(id) => {
                const child = poolOf(id, [task, ...descendants, ...tasks]);
                if (child) onOpenDetails(child);
              }}
            />
          </div>
        ) : (
          <span style={{ color: t.textSecondary }}>{tr("该任务暂无项目分工信息")}</span>
        )}
      </div>
      <div style={{ marginTop: 12, display: "flex", gap: 8, alignItems: "center" }}>
        <TaskRoomActions task={task} tasks={tasks} compact={false} />
        <antd.Button size="small" type="primary" onClick={() => onOpenDetails(task)}>
          {tr("查看完整详情")}
        </antd.Button>
      </div>
    </div>
  );
}


function poolOf(id: string, pool: BoardTask[]): BoardTask | undefined {
  return pool.find((x) => x.runId === id);
}

/** 任务详情 Sheet（dashboard TaskDetailSheet：右抽屉，子任务 + meta +
 * 任务说明 + 执行结果 + 交付文件）。antd Drawer 替代 shadcn Sheet
 * （workbench 无 Radix 栈，antd Drawer 侧边抽屉同款语义）；宽度 480 =
 * dashboard sm:max-w-lg。
 */
export function TaskDetailSheet({
  task,
  tasks,
  open,
  onClose,
  onOpenProject,
}: {
  task: BoardTask | null;
  tasks: BoardTask[];
  open: boolean;
  onClose: () => void;
  onOpenProject?: (projectId: string) => void;
}) {
  const t = useThemeColors();
  const tr = useT();
  const descendants = task ? subtasksOf(task, tasks) : [];
  const { meta } = useTaskMeta(task?.runId ?? null, task?.teamId);
  // 任务文件 / Trace（Controller 1.2.9+ 新读面；失败诚实降级为空/不可用）。
  const [files, setFiles] = React.useState<TaskFileEntry[] | null>(null);
  const [traces, setTraces] = React.useState<TaskTracesSummary | null>(null);
  React.useEffect(() => {
    if (!task?.runId) {
      setFiles(null);
      setTraces(null);
      return;
    }
    let alive = true;
    void (async () => {
      const [f, tr] = await Promise.all([
        fetchTaskFiles(task.runId, task.teamId),
        fetchTaskTraces(task.runId, task.teamId),
      ]);
      if (!alive) return;
      setFiles(f);
      setTraces(tr);
    })();
    return () => {
      alive = false;
    };
  }, [task?.runId, task?.teamId]);
  const description =
    meta?.description || meta?.summary || task?.spec || "";
  const result = meta?.result_summary || meta?.result_path || "";
  const deliverables: string[] = (meta?.deliverables || []).map(
    (d) => (typeof d === "string" ? d : JSON.stringify(d)),
  );
  return (
    <antd.Drawer
      open={open}
      onClose={onClose}
      placement="right"
      width={480}
      styles={{
        body: { background: t.cardBg, color: t.text, padding: 16 },
        header: { background: t.cardBg, color: t.text },
      }}
      title={
        task ? (
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <StatusBadge status={task.status} />
            <span style={{ fontWeight: 600 }}>{task.title}</span>
          </div>
        ) : (
          ""
        )
      }
    >
      {task ? (
        <div>
          {descendants.length > 0 ? (
            <div style={{ marginBottom: 12 }}>
              <div style={{ fontWeight: 600, marginBottom: 6 }}>{tr("子任务")}</div>
              {descendants.map((c) => (
                <div
                  key={c.runId}
                  style={{
                    display: "flex",
                    gap: 8,
                    alignItems: "center",
                    padding: "4px 0",
                    borderBottom: "1px solid " + t.border,
                    fontSize: 12,
                  }}
                >
                  <OverflowText text={c.title} lines={1} style={{ flex: 1 }} />
                  <StatusBadge status={c.status} />
                </div>
              ))}
            </div>
          ) : null}
          <dl
            style={{
              display: "grid",
              gridTemplateColumns: "auto 1fr",
              gap: "4px 12px",
              margin: "8px 0",
              fontSize: 12,
            }}
          >
            <dt style={{ color: t.textSecondary }}>{tr("创建时间")}</dt>
            <dd style={{ margin: 0 }}>
              {task.createdAt ? displayTime(task.createdAt) : "—"}
            </dd>
            <dt style={{ color: t.textSecondary }}>{tr("负责团队")}</dt>
            <dd style={{ margin: 0 }}>{task.teamId || "—"}</dd>
            <dt style={{ color: t.textSecondary }}>
              {task.assignedTo ? tr("负责人") : tr("Worker 成员")}
            </dt>
            <dd style={{ margin: 0 }}>{task.assignedTo || "—"}</dd>
            <dt style={{ color: t.textSecondary }}>{tr("来源会话")}</dt>
            <dd style={{ margin: 0 }}>{task.roomId || "—"}</dd>
          </dl>
          {description ? (
            <div style={{ margin: "10px 0" }}>
              <div style={{ fontWeight: 600, marginBottom: 4 }}>{tr("任务说明")}</div>
              <div style={{ fontSize: 12, whiteSpace: "pre-wrap", color: t.text }}>
                {description}
              </div>
            </div>
          ) : null}
          {result ? (
            <div style={{ margin: "10px 0" }}>
              <div style={{ fontWeight: 600, marginBottom: 4 }}>{tr("执行结果")}</div>
              <div style={{ fontSize: 12, whiteSpace: "pre-wrap", color: t.text }}>
                {result}
              </div>
            </div>
          ) : null}
          {deliverables.length > 0 ? (
            <div style={{ margin: "10px 0" }}>
              <div style={{ fontWeight: 600, marginBottom: 4 }}>{tr("交付文件")}</div>
              {deliverables.map((d, i) => (
                <div key={i} style={{ fontSize: 12, padding: "2px 0", fontFamily: "monospace" }}>
                  {d}
                </div>
              ))}
            </div>
          ) : null}
          <div style={{ margin: "10px 0" }}>
            <div style={{ fontWeight: 600, marginBottom: 4 }}>{tr("任务文件")}</div>
            {files === null ? (
              <div style={{ fontSize: 12, color: t.textSecondary }}>
                {tr("任务文件不可用（旧 Controller 或服务不可达）")}
              </div>
            ) : files.length === 0 ? (
              <div style={{ fontSize: 12, color: t.textSecondary }}>
                {tr("暂无任务文件")}
              </div>
            ) : (
              files.map((f, i) => (
                <div key={i} style={{ fontSize: 12, padding: "2px 0" }}>
                  {f.name}
                  {f.kind ? ` · ${f.kind}` : ""}
                  {typeof f.size === "number" ? ` · ${f.size} B` : ""}
                  {f.sensitive ? ` · ${tr("敏感")}` : ""}
                </div>
              ))
            )}
          </div>
          <div style={{ margin: "10px 0" }}>
            <div style={{ fontWeight: 600, marginBottom: 4 }}>{tr("任务 Trace")}</div>
            {traces === null ? (
              <div style={{ fontSize: 12, color: t.textSecondary }}>
                {tr("Trace 不可用（旧 Controller / 未配置 Langfuse / 非主任务）")}
              </div>
            ) : (
              <div style={{ fontSize: 12 }}>
                {tr("traces {n} · evidence {e} · links {l} · gaps {g}", {
                  n: String(traces.traces),
                  e: String(traces.evidence),
                  l: String(traces.links),
                  g: String(traces.gaps.length),
                })}
                {traces.gaps.length > 0 ? (
                  <div style={{ color: t.textSecondary }}>
                    {traces.gaps.slice(0, 3).join("; ")}
                  </div>
                ) : null}
              </div>
            )}
          </div>
          <div style={{ marginTop: 16, display: "flex", gap: 8, flexWrap: "wrap" }}>
            <TaskRoomActions task={task} tasks={tasks} compact={false} />
            {onOpenProject && task.projectId ? (
              <antd.Button
                size="small"
                icon={<TargetIcon size={12} />}
                onClick={() => onOpenProject(task.projectId as string)}
              >
                {tr("打开项目")}
              </antd.Button>
            ) : null}
          </div>
        </div>
      ) : null}
    </antd.Drawer>
  );
}
