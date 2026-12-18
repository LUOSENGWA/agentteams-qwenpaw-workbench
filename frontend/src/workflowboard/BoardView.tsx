// WorkflowBoard 巨石拆分 · 看板视图（第四视图）：看板卡（BoardCard）+ 看板容器
// （BoardColumnsView，0.5.2-beta7.1 缺陷5 起对齐 dashboard v1.4.x 两行分组
// 版式：「任务流程」行五列 + 「需要关注」行五列，列数按实测宽 floor(W/232)
// 自适应；竖屏 <500 保留 15.11 堆叠卡行横滚）。含搜索栏 + 卡级「移出」
// （replan 剔除目标任务）。
// 横竖屏断点判定仍走 boardMode.ts（boardModeForWidth）。

import type { WorkflowEvent } from "../api";
import { useThemeColors } from "../theme";
import { useT } from "../i18n";
import {
  ArchiveIcon,
  CloseIcon,
  CommentIcon,
  SearchIcon,
  UserIcon,
} from "../components/icons";
import { WbTooltip } from "../components/WbTooltip";
import { boardModeForWidth, type BoardMode } from "../boardMode";
import { useWbViewport } from "../WbViewportContext";
import {
  TERMINAL_NODE_STATUSES,
  nodeLabel,
  nodeLabelUi,
  BOARD_COLUMNS,
  BOARD_COLUMN_GROUPS,
  boardTasksFromEvents,
  filterBoardTasks,
  replanSeedTasks,
  OUTCOME_META,
  relativeTime,
  shortId,
  type BoardTask,
  type BoardCol,
  type BoardOutcome,
} from "./helpers";
import { TaskCancelModal, TaskMoveOutModal } from "./panels";
import { InterventionActions } from "./blocks";

const host = window.QwenPaw.host;
const React = host.React;
const antd = host.antd;

/** beta9.19 F3 · dashboard OutcomeBadge 等价物（task-detail-sheet.tsx L102-107
 * OUTCOME_LABEL + status-colors.ts OUTCOME_COLOR 颜色语义：SUCCESS=绿、
 * SUCCESS_WITH_NOTES=绿描边（带「附注」提示）、REVISION_NEEDED=橙、BLOCKED=红；
 * 未终态/无 result_status = 不显示，调用方条件渲染）。
 * 徽章 = 淡染底 + 同色描边 + 文本（dashboard statusBadgeClass 公式）；
 * outline 变体 = 透明底 + 绿描边（inline style 覆盖 antd.Tag 默认基底）。 */
function OutcomeBadge({ outcome }: { outcome: BoardOutcome }) {
  const tr = useT();
  const meta = OUTCOME_META[outcome];
  const label = tr(meta.label);
  return (
    <antd.Tag
      title={label}
      style={{
        margin: 0,
        fontSize: 10.5,
        lineHeight: "17px",
        color: meta.color,
        background: meta.bg,
        borderColor: meta.color,
      }}
    >
      {label}
    </antd.Tag>
  );
}

/** 看板任务卡：任务名 + 项目 + 负责人 + 依赖 badge + 非终态任务取消按钮。
 * 依赖不画跨列连线（与 dashboard 一致：看板列内 badge，依赖树走拓扑视图）。
 * 取消=任务级（tasks/{id}/cancel，reason 必填；终态任务 409 幂等收敛）。
 * 终态判定用上游归一化状态（completed/revision/blocked/cancelled 四态）。 */
export function BoardCard(props: {
  task: BoardTask;
  t: ReturnType<typeof useThemeColors>;
  onTaskDone?: () => void;
  /** #1230：卡标题点击 → 任务巡检 Drawer（runId 显式传——看板列跨项目混排）。 */
  onOpenDetail?: (taskId: string, runId: string) => void;
  /** R13：卡上「备注」直达 meta 编辑器（端点 405 时父级不传=隐藏）。 */
  onOpenNotes?: (taskId: string, runId: string) => void;
  /** P0 人工介入闭环：所属项目事件——paused / 有 interrupts 时项目名行
   * 挂事件级干预操作（暂停/恢复/完成/重规划），看板视图也可达。 */
  ev?: WorkflowEvent;
}) {
  const { task, t, onTaskDone, onOpenDetail, onOpenNotes, ev } = props;
  const tr = useT();
  const { node } = task;
  const [cancelOpen, setCancelOpen] = React.useState(false);
  // 0.5.2-beta7.1 缺陷5：「移出」——从项目任务图删除（replan 提交剩余种子）。
  // 与取消不同：终态任务也可移出（清理已完成/失败卡），无原因字段。
  const [moveOutOpen, setMoveOutOpen] = React.useState(false);
  const assignee =
    (typeof node.subagent === "string" && node.subagent.trim()) ||
    (typeof node.assignee === "string" && (node.assignee as string).trim()) ||
    "";
  const deps = (node.dependsOn || []).filter(Boolean);
  const taskId = typeof node.id === "string" ? node.id.trim() : "";
  const canCancel =
    taskId !== "" &&
    !TERMINAL_NODE_STATUSES.includes(String(node.status || ""));
  // 移出需要节点 ID（replan 按 taskId 剔除）；有 ev 才能构造剩余种子。
  const canMoveOut = taskId !== "" && !!ev;
  const moveOutSeed = React.useMemo(
    () => (ev ? replanSeedTasks(ev, taskId) : []),
    [ev, taskId],
  );

  return (
    <div
      style={{
        border: `1px solid ${t.border}`,
        borderRadius: 8,
        padding: 12,
        background: t.cardBg,
        display: "grid",
        gap: 8,
        minWidth: 0,
        // 15.14 根因：卡容器 overflow:hidden + display:grid → grid 项
        // min-height:auto 塌 0（CSS 规范：overflow≠visible 时 min-height
        // 自动尺寸归零）。真盘实证：Chromium 154 下 20 卡列每卡塌 18px
        // 细条（标题/项目名行 0 高，只剩 tag 行）= 真机「挤在一起」。
        // 去掉容器 overflow——标题/项目名各自的 clamp div 自带
        // overflow:hidden 限高，tag 行 flexWrap，无需容器再兜底；
        // 横向由 grid 单列 232px + minWidth:0 钳制，不会撑破。
        // flexShrink:0——看板卡区（flex column）内卡高恒=内容高。
        flexShrink: 0,
      }}
    >
      <button
        type="button"
        // 15.14：clamp 走全局标准类（.wb-clamp-2）；15.20 该类已补
        // -webkit-box 三件套真 clamp（旧版 block+max-height 半行泄漏已修）。
        // 标题=节点短名，两行封顶足够，全文走 title 悬停。
        // R4 a11y：原 div onClick 键盘不可达 → 真按钮（纯文本按钮样式复位，
        // 不影响 clamp 布局：display 仍由 .wb-clamp-2 接管）。
        className="wb-clamp-2"
        disabled={!(taskId && onOpenDetail)}
        style={{
          fontWeight: 500,
          fontSize: 13.5,
          lineHeight: 1.45,
          color: t.text,
          background: "transparent",
          border: "none",
          padding: 0,
          textAlign: "start",
          fontFamily: "inherit",
          width: "100%",
          cursor: taskId && onOpenDetail ? "pointer" : "default",
        }}
        // 15.14 命名约定：正文显示短名（nodeLabelUi，MXID→localpart），
        // 完整 MXID/原文走 title 悬停（nodeLabel 原值），不丢信息。
        title={
          taskId && onOpenDetail
            ? tr("{l}（点击巡检：明细/依赖/状态转换/tracing）", { l: nodeLabel(node) })
            : nodeLabel(node)
        }
        onClick={
          taskId && onOpenDetail ? () => onOpenDetail(taskId, task.runId) : undefined
        }
      >
        {nodeLabelUi(node)}
      </button>
      <div
        // 15.20：项目名全文展示（原 wb-clamp-2 两行封顶=「卡片被纵向
        // 压缩遮挡」主诉）——卡高随内容动态长，列卡区限高+列内纵滚兜底；
        // 列宽变化时行尾自然回折。
        // P0 人工介入闭环：paused / 有 interrupts 的项目，项目名行右挂
        // 事件级干预操作（同拓扑详情，任意视图可达）。
        style={{
          display: "flex",
          alignItems: "flex-start",
          gap: 6,
          fontSize: 12,
          color: t.textSecondary,
          whiteSpace: "normal",
          wordBreak: "break-word",
          lineHeight: 1.4,
        }}
      >
        <span
          style={{ flex: "1 1 auto", minWidth: 0 }}
          title={task.projectTitle}
        >
          {task.projectTitle}
        </span>
        {ev &&
        (ev.status === "paused" || (ev.interrupts || []).length > 0) ? (
          <span
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 4,
              justifyContent: "flex-end",
              flex: "0 1 auto",
              minWidth: 0,
            }}
          >
            <InterventionActions ev={ev} onDone={onTaskDone} />
          </span>
        ) : null}
      </div>
      <div style={{ display: "flex", gap: 4, flexWrap: "wrap", minWidth: 0 }}>
        {/* beta9.19 F3：dashboard OutcomeBadge——验收结果角标（行首；
         * 终态真值才渲染，未终态/无 result_status = 不显示）。 */}
        {task.outcome ? <OutcomeBadge outcome={task.outcome} /> : null}
        {assignee ? (
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 2,
              fontSize: 10.5,
              color: t.textSecondary,
              maxWidth: "100%",
              whiteSpace: "normal",
              wordBreak: "break-word",
            }}
          >
            <UserIcon size={11} />
            {assignee.split(":")[0].replace(/^@/, "")}
            {task.teamId ? (
              <span style={{ fontSize: 10, opacity: 0.75 }}>· {task.teamId}</span>
            ) : null}
          </span>
        ) : null}
        {deps.length > 0 ? (
          <antd.Tag
            color="geekblue"
            style={{ margin: 0, fontSize: 10.5 }}
            title={deps.join(", ")}
          >
            {tr("依赖 {n} 项", { n: deps.length })}
          </antd.Tag>
        ) : null}
        {(taskId && onOpenNotes) || canCancel || canMoveOut ? (
          <span style={{ marginLeft: "auto", display: "flex", gap: 2 }}>
            {taskId && onOpenNotes ? (
              <WbTooltip title={tr("备注")}>
                <antd.Button
                  size="small"
                  type="text"
                  aria-label={tr("备注")}
                  style={{ padding: "0 4px", height: 20 }}
                  onClick={() => onOpenNotes(taskId, task.runId)}
                >
                  <CommentIcon size={12} />
                </antd.Button>
              </WbTooltip>
            ) : null}
            {canMoveOut ? (
              <WbTooltip title={tr("移出看板（从项目任务图删除，经 replan 提交，不可恢复）")}>
                <antd.Button
                  size="small"
                  type="text"
                  danger
                  aria-label={tr("移出看板（从项目任务图删除，经 replan 提交，不可恢复）")}
                  style={{ padding: "0 4px", height: 20, fontSize: 10.5 }}
                  onClick={() => setMoveOutOpen(true)}
                >
                  <ArchiveIcon size={12} />
                </antd.Button>
              </WbTooltip>
            ) : null}
            {canCancel ? (
              <WbTooltip title={tr("取消此任务（须填原因，不可恢复）")}>
                <antd.Button
                  size="small"
                  type="text"
                  danger
                  aria-label={tr("取消此任务（须填原因，不可恢复）")}
                  style={{ padding: "0 4px", height: 20 }}
                  onClick={() => setCancelOpen(true)}
                >
                  <CloseIcon size={12} />
                </antd.Button>
              </WbTooltip>
            ) : null}
          </span>
        ) : null}
      </div>
      {/* ── beta9.19 F3 · dashboard 卡体富信息行（tasks-section.tsx TaskCard
       * 卡体语义：SubtaskProgress / 来源会话行 / 相对时间行 / runId 短码）──
       * 全部按数据有无条件渲染（无数据 = 不显示该行，只加不减）；
       * 窄卡（232px）适配：来源行 truncate 单行 + title 属性全值，
       * runId 短码 monospace（shortId(runId, 14)）+ title 全 runId。 */}
      {task.subtasks && task.subtasks.total > 0 ? (
        /* dashboard SubtaskProgress（task-detail-sheet.tsx）：「子任务 x/y 完成」
         * + 右侧 percent + 细进度条（自绘 div 条——宿主环境无 tailwind，
         * 观感与 LoopBlock 进度条同一轨）。 */
        <div style={{ minWidth: 0 }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              gap: 6,
              fontSize: 11,
              color: t.textSecondary,
            }}
          >
            <span
              style={{
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
                minWidth: 0,
              }}
            >
              {tr("子任务 {c}/{t} 完成", {
                c: task.subtasks.completed,
                t: task.subtasks.total,
              })}
            </span>
            <span style={{ flexShrink: 0 }}>{task.subtasks.percent}%</span>
          </div>
          <div
            style={{
              height: 4,
              borderRadius: 2,
              background: t.hoverBg,
              overflow: "hidden",
              marginTop: 2,
            }}
          >
            <div
              style={{
                height: "100%",
                width: `${task.subtasks.percent}%`,
                background: "#52c41a",
                borderRadius: 2,
              }}
            />
          </div>
        </div>
      ) : null}
      {task.sourceRoomName ? (
        /* dashboard「来源会话」dl 行 = 「来源：<room_name>」（WorkflowEvent.room_name，
         * enrichWorkflowRoomNames 已填；降级轨空值 = 不显示该行）。
         * truncate 单行，title 悬停全值。 */
        <div
          title={task.sourceRoomName}
          style={{
            display: "flex",
            gap: 4,
            fontSize: 11,
            color: t.textSecondary,
            minWidth: 0,
          }}
        >
          <span style={{ flexShrink: 0 }}>{tr("来源:")}</span>
          <span
            style={{
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
              minWidth: 0,
            }}
          >
            {task.sourceRoomName}
          </span>
        </div>
      ) : null}
      {/* 相对时间行（dashboard displayTime 语义：刚刚/N 分钟前/N 小时前/MM-DD）
       * + runId 短码（dashboard tasks-section.tsx L279-281 runId 行语义，
       * monospace 小字；短 runId 不截断）。 */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 6,
          fontSize: 10.5,
          color: t.textSecondary,
          minWidth: 0,
        }}
      >
        <span style={{ flexShrink: 0 }}>
          {task.ts ? relativeTime(task.ts) : ""}
        </span>
        <span
          title={task.runId}
          style={{
            fontFamily:
              "'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace",
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
            minWidth: 0,
          }}
        >
          {shortId(task.runId, 14)}
        </span>
      </div>
      <TaskCancelModal
        open={cancelOpen}
        title={nodeLabel(node)}
        taskId={taskId}
        onClose={() => setCancelOpen(false)}
        onDone={onTaskDone}
      />
      <TaskMoveOutModal
        open={moveOutOpen}
        title={nodeLabel(node)}
        runId={task.runId}
        taskId={taskId}
        seedTasks={moveOutSeed}
        onClose={() => setMoveOutOpen(false)}
        onDone={onTaskDone}
      />
    </div>
  );
}

// 15.15 布局模式（横屏回归修复）：判定收敛进纯模块 boardMode.ts
// （断点回归护栏——横屏被搞烂的根因是断点误判：横屏手机 667px 曾因 <800
// 恒 narrow 落进竖屏堆叠）。0.5.2-beta7.1 缺陷5：消费方式变更——mode 仅
// 区分 stacked（<500 竖屏：一列 + 165px 卡行横滚）与非 stacked（两行分组
// 网格，列数=floor(实测宽/232) 自适应，上限=该组列数）；原 grid2/grid3
// 定档网格退役（jira 横滚档自 15.19 已退役，不再恢复）。
export function BoardColumnsView(props: {
  events: WorkflowEvent[];
  t: ReturnType<typeof useThemeColors>;
  onTaskDone?: () => void;
  onOpenDetail?: (taskId: string, runId: string) => void;
  /** R13：卡上「备注」直达 meta 编辑器（不传=不渲染，405 静默隐藏）。 */
  onOpenNotes?: (taskId: string, runId: string) => void;
}) {
  const { events, t, onTaskDone, onOpenDetail, onOpenNotes } = props;
  const tr = useT();
  // WbViewport 容器宽快照（翻转时刻值）——仅作 mode 初值；正源=wrapRef
  // 实测宽（手机旋转 376↔667 不触发 narrow 翻转，快照会过期）。
  const { width: vw } = useWbViewport();
  // P0 人工介入闭环：runId → 项目事件（看板列跨项目混排，卡按项目
  // 找回上下文——paused/interrupts 门控与干预操作都用它）。
  const evByRunId = React.useMemo(() => {
    const m = new Map<string, WorkflowEvent>();
    for (const e of events) m.set(e.runId, e);
    return m;
  }, [events]);
  // 0.5.2-beta7.1 缺陷5：看板搜索（对齐 dashboard v1.4.x：任务标题/项目/
  // 负责人/ID 任一命中）。
  const [search, setSearch] = React.useState("");
  // 列内时间序：先按搜索过滤，再按 (项目 ts 新→旧, 原节点序) 稳定排序。
  const tasksByCol = React.useMemo(() => {
    const tsOf = new Map(events.map((e) => [e.runId, e.ts || 0]));
    const m = new Map<BoardCol, BoardTask[]>();
    for (const col of BOARD_COLUMNS) m.set(col.key, []);
    const filtered = filterBoardTasks(boardTasksFromEvents(events), search);
    filtered.forEach((tk, idx) => {
      m.get(tk.col)?.push(tk);
      tk.__seq = idx; // 原节点序（同项目内保序）
    });
    for (const list of m.values()) {
      list.sort(
        (a, b) =>
          (tsOf.get(b.runId) || 0) - (tsOf.get(a.runId) || 0) ||
          (a.__seq || 0) - (b.__seq || 0),
      );
    }
    return m;
  }, [events, search]);
  const shownCount = React.useMemo(
    () => [...tasksByCol.values()].reduce((n, l) => n + l.length, 0),
    [tasksByCol],
  );
  const totalTasks = React.useMemo(
    () => boardTasksFromEvents(events).length,
    [events],
  );

  // 布局容器（RO 实测宽正源）。15.19 起列高等高测量退役（仅 jira 档消费，
  // jira 已退）——列高=内容高（卡区限高 min(42vh,380px) 内滚）。
  const wrapRef = React.useRef<HTMLDivElement | null>(null);
  // 布局模式：初值取 WbViewport 快照，RO 回调按实测宽纠偏（0 宽早退防误翻）。
  const [mode, setMode] = React.useState<BoardMode>(() =>
    boardModeForWidth(vw),
  );
  // 0.5.2-beta7.1 缺陷5：实测宽另存——两行分组版式按 232px 列宽自适应
  // 每行列数（dashboard 同款响应式语义）。
  const [wrapW, setWrapW] = React.useState(0);
  React.useEffect(() => {
    const compute = () => {
      const wrap = wrapRef.current;
      if (!wrap) return;
      const rect = wrap.getBoundingClientRect();
      // keep-alive 隐藏 tab（0 宽）不测量——RO 会在再次可见（0→N 尺寸
      // 变化）时重触发，届时拿到正确布局。
      if (rect.width <= 0) return;
      // 模式随实测宽切换（正源；旋转不触发 narrow 翻转，快照会过期）。
      const m = boardModeForWidth(rect.width);
      setMode((prev) => (prev === m ? prev : m));
      setWrapW((prev) => (prev === Math.round(rect.width) ? prev : Math.round(rect.width)));
    };
    compute();
    window.addEventListener("resize", compute);
    let ro: ResizeObserver | null = null;
    try {
      if (typeof ResizeObserver !== "undefined" && wrapRef.current) {
        ro = new ResizeObserver(() => compute());
        ro.observe(wrapRef.current);
      }
    } catch {
      /* 环境无 ResizeObserver：仅 resize 监听兜底 */
    }
    return () => {
      window.removeEventListener("resize", compute);
      ro?.disconnect();
    };
  }, []);

  // ── 0.5.2-beta7.1 缺陷5：两行分组版式（对齐 dashboard v1.4.x 任务看板）──
  // 「任务流程」行 = 待办/已派发/进行中/待验收/已完成（正向生命周期）；
  // 「需要关注」行 = 阻塞/需修订/失败/已取消/未知（异常/等待态；unknown
  // 仅非空时显示，与 dashboard 一致）。列数按实测容器宽自适应：
  // stacked（W<500 竖屏）= 1 列（移动竖排，列内 165px 卡行横滚 + snap
  // 保留 15.11 调校）；非 stacked = floor(W/232) 列（下限 1、上限=该组列
  // 数）——宽屏一行铺满 5 列，中间宽度自动降列（dashboard md:3/xl:5 同款
  // 响应式语义；初值 WbViewport 快照，RO 回调实测宽纠偏）。
  const colsFor = (n: number) =>
    mode === "stacked"
      ? 1
      : Math.max(1, Math.min(n, Math.floor((wrapW || 1200) / 232)));

  // 单列渲染（两组共用同一列结构：色点+列名+计数头 + 卡区；stacked=横向
  // 卡行、否则列内纵滚限高 min(42vh,380px)——列等高感对齐 dashboard 的
  // 360px 固定列高，卡高=内容高不压卡）。
  const renderCol = (key: BoardCol) => {
    const col = BOARD_COLUMNS.find((c) => c.key === key)!;
    const colTasks = tasksByCol.get(key) || [];
    return (
      <div
        key={key}
        style={{
          border: `1px solid ${t.border}`,
          borderRadius: 12,
          background: t.cardBg,
          padding: 10,
          boxSizing: "border-box",
          minWidth: 0,
          height: mode === "stacked" ? undefined : 360,
          display: "flex",
          flexDirection: "column",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 6,
            fontWeight: 600,
            fontSize: 12,
            color: col.color,
            flexShrink: 0,
            margin: -10,
            marginBottom: 8,
            padding: "8px 10px",
            borderBottom: `1px solid ${t.border}`,
            background: `${col.color}14`,
            borderTopLeftRadius: 12,
            borderTopRightRadius: 12,
          }}
        >
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: "50%",
              background: col.color,
              flexShrink: 0,
            }}
          />
          <span>{tr(col.zh)}</span>
          <span
            style={{
              marginLeft: "auto",
              borderRadius: 6,
              background: t.cardBg,
              padding: "1px 6px",
              fontFamily: "monospace",
              fontSize: 11,
              color: t.textSecondary,
            }}
          >
            {colTasks.length}
          </span>
        </div>
        {colTasks.length === 0 ? (
          <div
            style={{
              flex: 1,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 12,
              color: t.textSecondary,
            }}
          >
            {tr("暂无任务")}
          </div>
        ) : mode === "stacked" ? (
          // 堆叠卡行：固定卡宽 165px（~2 张半可见=滚动暗示），
          // snap 对齐（proximity=轻扫不锁死，与原生列表手感一致）。
          <div
            style={{
              display: "flex",
              gap: 8,
              minWidth: 0,
              overflowX: "auto",
              overflowY: "hidden",
              paddingBottom: 2,
              scrollSnapType: "x proximity",
            }}
          >
            {colTasks.map((task) => (
              <div
                key={`${task.runId}-${String(task.node.id || nodeLabel(task.node))}`}
                style={{
                  flex: "0 0 165px",
                  width: 165,
                  minWidth: 0,
                  scrollSnapAlign: "start",
                }}
              >
                <BoardCard
                  task={task}
                  t={t}
                  onTaskDone={onTaskDone}
                  onOpenDetail={
                    onOpenDetail
                      ? (tid) => onOpenDetail(tid, task.runId)
                      : undefined
                  }
                  onOpenNotes={
                    onOpenNotes
                      ? (tid) => onOpenNotes(tid, task.runId)
                      : undefined
                  }
                  ev={evByRunId.get(task.runId)}
                />
              </div>
            ))}
          </div>
        ) : (
          // 卡区：限高 min(42vh,380px)≈3-4 卡、超出列内纵向滚。卡高=
          // 内容高（flexShrink:0 + 项目名全文展示），列限高只控「一屏几卡」。
          <div
            style={{
              display: "grid",
              gap: 8,
              minWidth: 0,
              flex: 1,
              minHeight: 0,
              overflowY: "auto",
              overflowX: "hidden",
            }}
          >
            {colTasks.map((task) => (
              <BoardCard
                key={`${task.runId}-${String(task.node.id || nodeLabel(task.node))}`}
                task={task}
                t={t}
                onTaskDone={onTaskDone}
                onOpenDetail={
                  onOpenDetail
                    ? (tid) => onOpenDetail(tid, task.runId)
                    : undefined
                }
                onOpenNotes={
                  onOpenNotes
                    ? (tid) => onOpenNotes(tid, task.runId)
                    : undefined
                }
                ev={evByRunId.get(task.runId)}
              />
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div ref={wrapRef} style={{ minWidth: 0 }}>
      {/* 缺陷5：搜索栏（对齐 dashboard 任务看板头部搜索）+ 计数。 */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          marginBottom: 8,
          minWidth: 0,
        }}
      >
        <antd.Input
          allowClear
          size="small"
          prefix={<SearchIcon size={12} style={{ color: t.textSecondary }} />}
          placeholder={tr("搜索任务标题 / 项目 / 负责人 / ID…")}
          aria-label={tr("搜索任务标题 / 项目 / 负责人 / ID…")}
          value={search}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
            setSearch(e.target.value)
          }
          style={{ maxWidth: 340, flex: "0 1 auto" }}
        />
        <span
          style={{
            fontSize: 11,
            color: t.textSecondary,
            whiteSpace: "nowrap",
          }}
        >
          {tr("{shown}/{total}", { shown: shownCount, total: totalTasks })}
        </span>
      </div>
      {shownCount === 0 ? (
        // 单一安静空态（dashboard 同款：不渲染满屏空列）。
        <div
          style={{
            border: `1px dashed ${t.border}`,
            borderRadius: 10,
            padding: "18px 12px",
            textAlign: "center",
            fontSize: 12,
            color: t.textSecondary,
          }}
        >
          {search.trim() ? tr("未找到匹配任务") : tr("暂无任务")}
        </div>
      ) : (
        <div style={{ display: "grid", gap: 12, minWidth: 0 }}>
          {BOARD_COLUMN_GROUPS.map((g) => {
            const keys = g.keys.filter(
              (k) =>
                k !== "unknown" ||
                (tasksByCol.get("unknown") || []).length > 0,
            );
            if (!keys.length) return null;
            return (
              <section key={g.zh} aria-label={tr(g.zh)} style={{ minWidth: 0 }}>
                <div
                  style={{
                    fontSize: 11.5,
                    fontWeight: 600,
                    color: t.textSecondary,
                    marginBottom: 6,
                  }}
                >
                  {tr(g.zh)}
                </div>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: `repeat(${colsFor(keys.length)}, minmax(0, 1fr))`,
                    gap: 8,
                    minWidth: 0,
                  }}
                >
                  {keys.map(renderCol)}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
