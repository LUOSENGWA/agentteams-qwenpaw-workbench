// 项目视图层：ProjectCard / PlanItemRow / ProjectPlanPreview /
// ProjectDagView / 双栏项目看板（左列表 + 右详情）。
// 移植 dashboard tasks-section 的项目视图（projects view 两栏：
// grid-cols-1 lg:grid-cols-3，左 1 列列表 / 右 2 列详情），React 面换
// 宿主桥 + antd，Tailwind 断点换容器宽断点（layout.ts kanbanLayout）。
// 治理面板复用 workflowboard/blocks 的 InterventionActions（暂停/恢复/
// 完成/重规划 + 中断渲染）——与右栏 workflow rail 同一干预面，不另起炉灶。

import type * as ReactNS from "react";
import { useThemeColors } from "../theme";
import { useT } from "../i18n";
import {
  CrownIcon,
  GridIcon,
  UsersIcon,
  WarnIcon,
} from "../components/icons";
import { buildWorkflowDag, WorkflowDagSvg, type DagNodeColor } from "../components/WorkflowDag";
import { dagNodeColors } from "../workflowboard/helpers";
import { InterventionActions } from "../workflowboard/blocks";
import { planProgress, shortId, sortProjects } from "./model";
import { gotoRoom, ProjectStatusBadge, TaskCard } from "./cards";
import { kanbanLayout } from "./layout";
import type { BoardProject, BoardTask, PlanItem } from "./types";
import { MARKER_LABEL } from "./types";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;
const antd = host.antd;

/** plan 条目行（dashboard PlanItemRow：marker 等宽色字 + 文案 + @ 负责人 +
 * taskId 短码；完成条目删除线）。marker 色 = 状态语义色（待办灰/进行中紫/
 * 完成绿/阻塞橙/需修订黄——dashboard marker 配色同款）。
 */
export function PlanItemRow({ item }: { item: PlanItem }) {
  const t = useThemeColors();
  const tr = useT();
  const markerColor = item.done
    ? "#52c41a"
    : item.inProgress
      ? "#722ed1"
      : item.blocked
        ? "#fa8c16"
        : item.marker === "→"
          ? "#faad14"
          : "#64748b";
  return (
    <div style={{ display: "flex", gap: 8, alignItems: "baseline", padding: "3px 0" }}>
      <span
        title={tr(MARKER_LABEL[item.marker] || item.marker)}
        style={{
          fontFamily: "monospace",
          width: 16,
          color: markerColor,
          fontWeight: 700,
          textAlign: "center",
          flexShrink: 0,
        }}
      >
        {item.marker}
      </span>
      <span
        style={{
          flex: 1,
          fontSize: 12,
          color: item.done ? t.textSecondary : t.text,
          textDecoration: item.done ? "line-through" : undefined,
        }}
      >
        {item.text}
      </span>
      {item.owner ? (
        <span style={{ fontSize: 11, color: t.textSecondary }}>@{item.owner}</span>
      ) : null}
      {item.taskId ? (
        <span
          style={{ fontFamily: "monospace", fontSize: 10, color: t.textSecondary, opacity: 0.7 }}
          title={item.taskId}
        >
          {shortId(item.taskId, 18)}
        </span>
      ) : null}
    </div>
  );
}

/** 项目计划预览（dashboard ProjectPlanPreview：阶段分组 + n/m 计数 +
 * PlanItemRow 逐条渲染；无 plan 阶段 → 诚实空态）。API 正源轨 phases
 * 恒空（plan.md 是 MinIO 专属数据面）——空态文案与 dashboard 一致。
 */
export function ProjectPlanPreview({ project }: { project: BoardProject }) {
  const t = useThemeColors();
  const tr = useT();
  const { done, total } = planProgress(project);
  if (total === 0) {
    return (
      <div style={{ fontSize: 12, color: t.textSecondary, padding: "8px 0" }}>
        {tr("暂无计划阶段（API 正源轨不携带 plan.md）")}
      </div>
    );
  }
  return (
    <div>
      {project.phases.map((p, i) => (
        <div key={i} style={{ marginBottom: 10 }}>
          <div
            style={{
              display: "flex",
              gap: 8,
              alignItems: "center",
              fontWeight: 600,
              fontSize: 12,
              marginBottom: 4,
            }}
          >
            <GridIcon size={13} style={{ color: t.textSecondary }} />
            {p.heading}
            <span style={{ color: t.textSecondary, fontWeight: 400 }}>
              {p.items.filter((x) => x.done).length}/{p.items.length}
            </span>
          </div>
          {p.items.map((item, j) => (
            <PlanItemRow key={j} item={item} />
          ))}
        </div>
      ))}
      <div style={{ fontSize: 11, color: t.textSecondary }}>
        {done}/{total} {tr("完成")}
      </div>
    </div>
  );
}

/** 项目卡（dashboard ProjectCard：role=button + aria-pressed +
 * Enter/Space 键盘激活；选中态 = 主题色描边 + 光环。徽章：状态 +
 * N 阶段 + N 任务；行：plan 进度条；chips：leader Crown / workers N /
 * 进行中 Spin / 阻塞 Warn。MetaEditorEntry 不移植——meta 编辑是团队
 * 级操作，归属右栏 workflow rail（见报告遗留项）。
 */
export function ProjectCard({
  project,
  taskCount,
  selected,
  onActivate,
}: {
  project: BoardProject;
  taskCount: number;
  selected: boolean;
  onActivate: () => void;
}) {
  const t = useThemeColors();
  const tr = useT();
  const { done, total, pct, inProgress, blocked } = planProgress(project);
  return (
    <div
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      onClick={onActivate}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onActivate();
        }
      }}
      style={{
        display: "block",
        width: "100%",
        textAlign: "left",
        cursor: "pointer",
        background: t.cardBg,
        border: selected ? "2px solid " + t.accentBg : "1px solid " + t.border,
        borderRadius: 8,
        padding: "8px 10px",
        outline: "none",
        boxShadow: selected ? "0 0 0 3px " + t.accentBg : undefined,
        transition: "border-color 120ms, box-shadow 120ms",
      }}
    >
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <ProjectStatusBadge status={project.status} />
        {total > 0 ? (
          <span style={{ fontSize: 11, color: t.textSecondary }}>{total} {tr("阶段")}</span>
        ) : null}
        <span style={{ fontSize: 11, color: t.textSecondary }}>{taskCount} {tr("任务")}</span>
      </div>
      <div
        style={{
          marginTop: 6,
          fontSize: 13,
          fontWeight: 600,
          color: t.text,
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
        }}
        title={project.name}
      >
        {project.name}
      </div>
      <div
        style={{
          marginTop: 2,
          fontFamily: "monospace",
          fontSize: 10,
          color: t.textSecondary,
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
        }}
        title={project.runId}
      >
        {shortId(project.runId, 22)}
      </div>
      {total > 0 ? (
        <div style={{ marginTop: 6 }}>
          <div style={{ display: "flex", gap: 8, fontSize: 11, color: t.textSecondary, marginBottom: 2 }}>
            <span>{done}/{total}</span>
            <span>{pct}%</span>
          </div>
          <antd.Progress
            percent={pct}
            size={4}
            showInfo={false}
            strokeColor={pct === 100 ? "#52c41a" : t.accentBg}
          />
        </div>
      ) : null}
      <div style={{ marginTop: 8, display: "flex", gap: 8, flexWrap: "wrap" }}>
        {project.leader ? (
          <span style={{ display: "inline-flex", gap: 3, alignItems: "center", fontSize: 11, color: t.textSecondary }}>
            <CrownIcon size={11} style={{ color: "#faad14" }} />
            {project.leader}
          </span>
        ) : null}
        {project.workers.length > 0 ? (
          <span style={{ display: "inline-flex", gap: 3, alignItems: "center", fontSize: 11, color: t.textSecondary }}>
            <UsersIcon size={11} />
            {project.workers.length}
          </span>
        ) : null}
        {inProgress > 0 ? (
          <span style={{ display: "inline-flex", gap: 3, alignItems: "center", fontSize: 11, color: "#722ed1" }}>
            <antd.Spin size="small" style={{ width: 11 }} />
            {inProgress}
          </span>
        ) : null}
        {blocked > 0 ? (
          <span style={{ display: "inline-flex", gap: 3, alignItems: "center", fontSize: 11, color: "#fa8c16" }}>
            <WarnIcon size={11} />
            {blocked}
          </span>
        ) : null}
      </div>
    </div>
  );
}

/** 项目 DAG 视图（dashboard ProjectDagView：overflow-x-auto 容器 +
 * WorkflowDagSvg 默认 190×40 gapY 64；0 节点不渲染；0 边且 ≤1 节点
 * 给「无依赖」提示）。节点点击 → 任务详情 Sheet。
 */
export function ProjectDagView({
  tasks,
  projectId,
  teamId,
  onTaskClick,
}: {
  tasks: BoardTask[];
  projectId: string;
  teamId?: string;
  onTaskClick?: (task: BoardTask) => void;
}) {
  const t = useThemeColors();
  const tr = useT();
  const pool = tasks.filter(
    (x) => x.projectId === projectId && x.teamId === teamId,
  );
  const dag = React.useMemo(
    () =>
      buildWorkflowDag(
        pool.map((x) => ({
          id: x.runId,
          name: x.title,
          status: x.status,
          dependsOn: x.dependsOn,
          subagent: x.assignedTo || undefined,
        })),
      ),
    [pool],
  );
  const nodeColors = React.useMemo(
    () => dagNodeColors(t) as unknown as Record<string, DagNodeColor>,
    [t],
  );
  if (dag.nodes.length === 0) return null;
  return (
    <div style={{ overflowX: "auto" }}>
      {dag.edges.length === 0 && dag.nodes.length <= 1 ? (
        <div style={{ fontSize: 11, color: t.textSecondary, marginBottom: 6 }}>
          {tr("该任务暂无依赖关系")}
        </div>
      ) : null}
      <WorkflowDagSvg
        dag={dag}
        nodeColors={nodeColors}
        nodeWidth={190}
        nodeHeight={40}
        gapY={64}
        onNodeClick={(id) => {
          const task = pool.find((x) => x.runId === id);
          if (task) onTaskClick?.(task);
        }}
      />
    </div>
  );
}

/** 双栏项目看板（dashboard projects view 移植：左列表 + 右详情）。
 * lg(1024) 双栏（左 1/3 列表 / 右 2/3 详情）；<1024 上下堆叠（列表限高
 * 384px 滚动，详情限高 384px 滚动）——容器宽断点见 layout.ts。
 * effectiveProjectId = 选中 ?? 第一个项目（dashboard 同款自动选首项）。
 */
export function ProjectBoardView({
  projects,
  tasks,
  events,
  selectedProjectId,
  onSelectProject,
  sortMode,
  onSortModeChange,
  onOpenTask,
  width,
  height,
}: {
  projects: BoardProject[];
  tasks: BoardTask[];
  events: Array<import("../api").WorkflowEvent>;
  selectedProjectId: string | null;
  onSelectProject: (runId: string) => void;
  sortMode: "time_desc" | "time_asc" | "name";
  onSortModeChange: (m: "time_desc" | "time_asc" | "name") => void;
  onOpenTask: (task: BoardTask) => void;
  width: number;
  height: number;
}) {
  const t = useThemeColors();
  const tr = useT();
  const layout = React.useMemo(() => kanbanLayout(width, height), [width, height]);
  const sorted = React.useMemo(
    () => sortProjects(projects, sortMode),
    [projects, sortMode],
  );
  const effectiveId =
    selectedProjectId &&
    projects.some((p) => p.runId === selectedProjectId)
      ? selectedProjectId
      : sorted[0]?.runId ?? null;
  const selected = projects.find((p) => p.runId === effectiveId) || null;
  const projectTasks = selected
    ? tasks.filter((x) => x.projectId === selected.runId && x.teamId === selected.teamId)
    : [];
  const projectEvent = selected
    ? events.find((e) => e.runId === selected.runId) || null
    : null;
  const taskGridCols = width >= 768 ? 2 : 1;
  const sortOptions = [
    { value: "time_desc", label: tr("时间 新→旧") },
    { value: "time_asc", label: tr("时间 旧→新") },
    { value: "name", label: tr("名称") },
  ];
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: layout.projectTwoPane ? "1fr 2fr" : "1fr",
        gap: 16,
        height: layout.projectTwoPane ? layout.projectViewHeight : undefined,
      }}
    >
      <div
        style={{
          background: t.cardBg,
          border: "1px solid " + t.border,
          borderRadius: 10,
          overflow: "hidden",
          display: "flex",
          flexDirection: "column",
          minWidth: 0,
        }}
      >
        <div
          style={{
            display: "flex",
            gap: 8,
            alignItems: "center",
            padding: "8px 12px",
            borderBottom: "1px solid " + t.border,
          }}
        >
          <span style={{ fontSize: 13, fontWeight: 600, color: t.text, flex: 1 }}>
            {tr("选择项目")} {projects.length}
          </span>
          <antd.Select
            size="small"
            value={sortMode}
            onChange={(v: string) => onSortModeChange(v as "time_desc" | "time_asc" | "name")}
            options={sortOptions}
            style={{ width: 116 }}
          />
        </div>
        <div
          style={{
            flex: 1,
            overflowY: "auto",
            overscrollBehavior: "contain",
            padding: 12,
            display: "flex",
            flexDirection: "column",
            gap: 8,
            maxHeight: layout.projectListMaxH,
          }}
        >
          {sorted.map((p) => (
            <ProjectCard
              key={p.runId}
              project={p}
              taskCount={tasks.filter(
                (x) => x.projectId === p.runId && x.teamId === p.teamId,
              ).length}
              selected={p.runId === effectiveId}
              onActivate={() => onSelectProject(p.runId)}
            />
          ))}
          {projects.length === 0 ? (
            <antd.Empty
              image={antd.Empty.PRESENTED_IMAGE_SIMPLE}
              description={tr("暂无项目")}
              style={{ margin: "auto" }}
            />
          ) : null}
        </div>
      </div>
      <div
        style={{
          background: t.cardBg,
          border: "1px solid " + t.border,
          borderRadius: 10,
          overflow: "hidden",
          display: "flex",
          flexDirection: "column",
          minWidth: 0,
        }}
      >
        {selected ? (
          <div
            style={{
              flex: 1,
              overflowY: "auto",
              overscrollBehavior: "contain",
              padding: 16,
              maxHeight: layout.projectDetailMaxH,
            }}
          >
            <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
              <span style={{ fontSize: 16, fontWeight: 700, color: t.text }}>
                {selected.name}
              </span>
              <ProjectStatusBadge status={selected.status} />
            </div>
            <div
              style={{
                marginTop: 4,
                fontFamily: "monospace",
                fontSize: 11,
                color: t.textSecondary,
              }}
            >
              {shortId(selected.runId, 28)}
            </div>
            {selected.roomId ? (
              <div style={{ marginTop: 6, fontSize: 12 }}>
                <span style={{ color: t.textSecondary }}>{tr("项目群")} </span>
                <span
                  style={{
                    borderBottom: "1px dotted " + t.textSecondary,
                    cursor: "pointer",
                    color: t.text,
                  }}
                  onClick={() => gotoRoom(selected.roomId)}
                >
                  {shortId(selected.roomId, 24)}
                </span>
              </div>
            ) : null}
            <div style={{ marginTop: 16 }}>
              <div style={{ fontWeight: 600, fontSize: 13, color: t.text, marginBottom: 8 }}>
                {tr("执行计划")}
              </div>
              <ProjectPlanPreview project={selected} />
            </div>
            <div style={{ marginTop: 16 }}>
              <div style={{ fontWeight: 600, fontSize: 13, color: t.text, marginBottom: 8 }}>
                {tr("任务依赖")}
              </div>
              <ProjectDagView
                tasks={tasks}
                projectId={selected.runId}
                teamId={selected.teamId}
                onTaskClick={onOpenTask}
              />
            </div>
            <div style={{ marginTop: 16 }}>
              <div style={{ fontWeight: 600, fontSize: 13, color: t.text, marginBottom: 8 }}>
                {tr("主任务")} ({projectTasks.length})
              </div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: `repeat(${taskGridCols}, minmax(0, 1fr))`,
                  gap: 8,
                }}
              >
                {projectTasks.map((tk) => (
                  <TaskCard
                    key={tk.runId}
                    task={tk}
                    tasks={tasks}
                    projects={projects}
                    showStatus
                    onOpenDetails={onOpenTask}
                  />
                ))}
              </div>
            </div>
            {projectEvent ? (
              <div style={{ marginTop: 16 }}>
                <div style={{ fontWeight: 600, fontSize: 13, color: t.text, marginBottom: 8 }}>
                  {tr("项目管理")}
                </div>
                <InterventionActions ev={projectEvent} onDone={() => undefined} />
              </div>
            ) : null}
          </div>
        ) : (
          <antd.Empty
            image={antd.Empty.PRESENTED_IMAGE_SIMPLE}
            description={tr("暂无项目")}
            style={{ margin: "auto" }}
          />
        )}
      </div>
    </div>
  );
}
