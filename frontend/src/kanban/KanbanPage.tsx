// 任务看板独立页（从主 dashboard 拆出——lead 任务：看板移出单独页面 +
// 移植 dashboard 全套看板 UI + 保留多形态屏幕适配）。
//
// 页面装配：header（搜索 + 看板/项目切换 + 刷新）→ 降级横幅 → 加载/空态 →
// 看板视图（两行列组）/ 项目视图（双栏）。深链：?project= hash + 主路由
// pending 指针（takePendingProjectKey）；房间反向深链走 cards.gotoRoom。
//
// 适配保留口径（lead 要求「不同形态屏幕的适配都要对」）：
//   ① 容器宽断点（layout.ts）= dashboard Tailwind 视口断点的容器化等价
//     （md 768 / lg 1024 / xl 1280），ResizeObserver 实测——手机横屏 376↔667
//     翻转不误判，workbench 全仓既定口径（boardMode.ts 同款）。
//   ② 列高 360px 固定 + 列内滚动（dashboard h-[360px] overflow-y-auto 同款）。
//   ③ hover 预览 pointerType touch 守卫 + 键盘 Enter/Space/Esc + aria-pressed
//     （TaskCard 内实现）。
//   ④ 卡片入场 0.16s 过渡 + prefers-reduced-motion 守卫（dashboard
//     AnimatePresence popLayout 的 CSS 降级——workbench 无 framer，见报告）。

import type * as ReactNS from "react";
import { useThemeColors } from "../theme";
import { useT } from "../i18n";
import { RefreshIcon, SearchIcon } from "../components/icons";
import { takePendingProjectKey } from "../pending/store";
import { useKanbanBoard } from "./api";
import { filterBoardTasks, isStaleProjectSelection } from "./model";
import type { BoardProject, BoardTask, KanbanColumnDef } from "./types";
import { KANBAN_COLUMNS, KANBAN_COLUMN_GROUPS } from "./types";
import { TaskCard, TaskDetailSheet } from "./cards";
import { ProjectBoardView } from "./projects";
import { kanbanLayout } from "./layout";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;
const antd = host.antd;

type WbView = "board" | "projects";
type WbSort = "time_desc" | "time_asc" | "name";
type KanbanLayoutT = ReturnType<typeof kanbanLayout>;
const VIEW_KEY = "agentteams-kanban-view";
const SORT_KEY = "agentteams-kanban-sort";

function readStored<T extends string>(key: string, fallback: T, allowed: readonly T[]): T {
  try {
    const v = localStorage.getItem(key);
    if (v && (allowed as readonly string[]).includes(v)) return v as T;
  } catch {
    // localStorage 不可用（隐私模式）→ 默认值。
  }
  return fallback;
}

// hash 深链解析（dashboard #workbench/tasks?project= 同款语义；workbench
// 路由面是路径式，hash 仅作页面内寻址参数）。
function parseHashProject(): string | null {
  const h = window.location.hash || "";
  const m = h.match(/^#(?:board|tasks)\?project=(.+)$/);
  return m ? decodeURIComponent(m[1]) : null;
}

export default function KanbanPage() {
  const t = useThemeColors();
  const tr = useT();
  const { board, loading, error, refreshing, refresh } = useKanbanBoard();

  const [view, setView] = React.useState<WbView>(() =>
    readStored(VIEW_KEY, "board", ["board", "projects"] as const),
  );
  const [sortMode, setSortMode] = React.useState<WbSort>(() =>
    readStored(SORT_KEY, "time_desc", ["time_desc", "time_asc", "name"] as const),
  );
  const [query, setQuery] = React.useState("");
  const [selectedProjectId, setSelectedProjectId] = React.useState<string | null>(null);
  const [openTask, setOpenTask] = React.useState<BoardTask | null>(null);

  // 容器实测宽高（RO——页面不是视口，宿主控制台容器才是事实宽度）。
  const boxRef = React.useRef<HTMLDivElement | null>(null);
  const [box, setBox] = React.useState({ w: 0, h: 0 });
  React.useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const r = entries[0]?.contentRect;
      if (r) setBox({ w: r.width, h: r.height });
    });
    ro.observe(el);
    const r = el.getBoundingClientRect();
    setBox({ w: r.width, h: r.height });
    return () => ro.disconnect();
  }, []);

  const tasks = board?.tasks || [];
  const projects = board?.projects || [];
  const events = board?.events || [];
  const layout = React.useMemo(() => kanbanLayout(box.w, box.h), [box.w, box.h]);

  const filteredTasks = React.useMemo(
    () => filterBoardTasks(tasks, query),
    [tasks, query],
  );
  const filteredProjects = React.useMemo(() => {
    const s = query.trim().toLowerCase();
    if (!s) return projects;
    return projects.filter((p) =>
      [p.name, p.runId].join(" ").toLowerCase().includes(s),
    );
  }, [projects, query]);

  // 选中项目失效清理（dashboard isStaleProjectSelection 同款——项目中
  // 被删/重命名后落回首项自动选中）。
  React.useEffect(() => {
    if (isStaleProjectSelection(selectedProjectId, projects.map((p) => p.runId))) {
      setSelectedProjectId(null);
    }
  }, [projects, selectedProjectId]);

  // 深链：① 主路由 pending 指针（系统通知/其他页跳来）——挂载即消费；
  // ② hash ?project=——挂载 + hashchange（dashboard #tasks?project= 同款，
  // 守卫 hash 路径是 board/tasks 才响应，防宿主其他 hash 噪声误触发）。
  React.useEffect(() => {
    const pk = takePendingProjectKey();
    if (pk) {
      setView("projects");
      setSelectedProjectId(pk);
    }
    const hp = parseHashProject();
    if (hp) {
      setView("projects");
      setSelectedProjectId(hp);
    }
    const onHash = () => {
      const h = parseHashProject();
      if (h) {
        setView("projects");
        setSelectedProjectId(h);
      }
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const persistView = (v: WbView) => {
    setView(v);
    try {
      localStorage.setItem(VIEW_KEY, v);
    } catch {
    }
  };
  const persistSort = (m: WbSort) => {
    setSortMode(m);
    try {
      localStorage.setItem(SORT_KEY, m);
    } catch {
    }
  };

  const degradedBanner = board?.degraded
    ? board.failReason === "auth"
      ? tr("Controller 未认证（token 未配置或无效）——当前数据来自 Matrix 事件降级轨")
      : board.failReason === "not_deployed"
        ? tr("Controller 未部署（端点 404）——当前数据来自 Matrix 事件降级轨")
        : tr("Controller 不可用（网络或上游错误）——当前数据来自 Matrix 事件降级轨")
    : null;

  return (
    <div
      ref={boxRef}
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 12,
        height: "100%",
        minHeight: 0,
        padding: 12,
        background: t.bg,
        color: t.text,
      }}
    >
      {/* header：标题 + 搜索 + 视图切换 + 刷新 */}
      <div
        style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}
      >
        <span style={{ fontSize: 16, fontWeight: 700 }}>{tr("任务看板")}</span>
        <antd.Input
          allowClear
          placeholder={tr("搜索任务 / 项目 / 负责人 / RunID")}
          prefix={<SearchIcon size={13} style={{ color: t.textSecondary }} />}
          value={query}
          onChange={(e: ReactNS.ChangeEvent<HTMLInputElement>) => setQuery(e.target.value)}
          style={{ width: box.w >= 768 ? 384 : Math.max(140, box.w - 40) }}
        />
        <antd.Segmented
          value={view}
          onChange={(v: string) => persistView(v as WbView)}
          options={[
            { label: tr("看板"), value: "board" },
            { label: tr("项目"), value: "projects" },
          ]}
        />
        <antd.Button icon={<RefreshIcon size={14} />} onClick={refresh} loading={refreshing}>
          {tr("刷新")}
        </antd.Button>
      </div>
      {degradedBanner ? (
        <div
          style={{
            background: t.toolBg,
            border: "1px solid " + t.border,
            borderRadius: 8,
            padding: "6px 10px",
            fontSize: 12,
            color: t.text,
          }}
        >
          {degradedBanner}
          {board?.failDetail ? " " + board.failDetail : ""}
        </div>
      ) : null}
      {loading ? (
        <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <antd.Spin />
        </div>
      ) : error ? (
        <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <antd.Empty description={error}>
            <antd.Button type="primary" onClick={refresh}>{tr("重试")}</antd.Button>
          </antd.Empty>
        </div>
      ) : view === "board" ? (
        <KanbanColumns
          tasks={filteredTasks}
          projects={filteredProjects}
          layout={layout}
          onOpenTask={setOpenTask}
        />
      ) : (
        <ProjectBoardView
          projects={filteredProjects}
          tasks={tasks}
          events={events}
          selectedProjectId={selectedProjectId}
          onSelectProject={setSelectedProjectId}
          sortMode={sortMode}
          onSortModeChange={persistSort}
          onOpenTask={setOpenTask}
          width={box.w}
          height={box.h}
        />
      )}
      <TaskDetailSheet
        task={openTask}
        tasks={tasks}
        open={openTask !== null}
        onClose={() => setOpenTask(null)}
        onOpenProject={(pid) => {
          persistView("projects");
          setSelectedProjectId(pid);
          setOpenTask(null);
        }}
      />
    </div>
  );
}

// 看板列组（dashboard 两行网格移植：任务流程 grid-cols-1 md:3 xl:5 /
// 需要关注 grid-cols-1 md:3，列 h-360 + 列内滚动）。列头：彩色圆点 +
// 中文名 + 等宽计数；in_progress 列非空时圆点呼吸脉冲（dashboard
// in_progress 列头 pulse 同款）。unknown 列只在非空时渲染（dashboard
// 隐藏空 unknown 列同款）。
//
// 卡片入场过渡：CSS opacity/transform 0.16s + prefers-reduced-motion
// 守卫——dashboard AnimatePresence popLayout 的降级实现（workbench 无
// framer，见报告遗留项）；退出动画不做（无 unmount 保活，留档）。
function KanbanColumns({
  tasks,
  projects,
  layout,
  onOpenTask,
}: {
  tasks: BoardTask[];
  projects: BoardProject[];
  layout: KanbanLayoutT;
  onOpenTask: (task: BoardTask) => void;
}) {
  const t = useThemeColors();
  const tr = useT();
  const byStatus = React.useMemo(() => {
    const out: Record<string, BoardTask[]> = {};
    for (const col of KANBAN_COLUMNS) out[col.key] = [];
    for (const task of tasks) {
      const key = groupStatusOf(task.status);
      (out[key] || (out[key] = [])).push(task);
    }
    return out;
  }, [tasks]);
  const reduceMotion = React.useMemo(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    [],
  );
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16, flex: 1, minHeight: 0 }}>
      {KANBAN_COLUMN_GROUPS.map((group, gi) => {
        const cols = group.keys.filter((k) => k !== "unknown" || (byStatus["unknown"] || []).length > 0);
        const nCols = gi === 0 ? layout.flowCols : layout.attentionCols;
        return (
          <div key={gi} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: t.textSecondary }}>{tr(group.zh)}</div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(" + nCols + ", minmax(0, 1fr))",
                gap: 12,
                alignItems: "start",
              }}
            >
              {cols.map((key) => {
                const col = KANBAN_COLUMNS.find((c) => c.key === key) as KanbanColumnDef;
                const list = byStatus[key] || [];
                return (
                  <div
                    key={key}
                    style={{
                      background: t.cardBg,
                      border: "1px solid " + t.border,
                      borderRadius: 10,
                      overflow: "hidden",
                      height: layout.columnHeight,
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
                        flexShrink: 0,
                      }}
                    >
                      <span
                        style={{
                          width: 8,
                          height: 8,
                          borderRadius: "50%",
                          background: col.color,
                          display: "inline-block",
                          animation:
                            key === "in_progress" && list.length > 0 && !reduceMotion
                              ? "kanbanPulse 1.6s ease-in-out infinite"
                              : undefined,
                        }}
                      />
                      <span style={{ fontSize: 12, fontWeight: 600, color: t.text }}>{tr(col.zh)}</span>
                      <span style={{ fontSize: 11, fontFamily: "monospace", color: t.textSecondary, marginLeft: "auto" }}>
                        {list.length}
                      </span>
                    </div>
                    <div
                      style={{
                        flex: 1,
                        minHeight: 0,
                        overflowY: "auto",
                        overscrollBehavior: "contain",
                        padding: 10,
                        display: "flex",
                        flexDirection: "column",
                        gap: 8,
                      }}
                    >
                      {list.map((task) => (
                        <div
                          key={task.runId}
                          style={{
                            opacity: reduceMotion ? 1 : 0,
                            transform: reduceMotion ? undefined : "translateY(6px)",
                            transition: reduceMotion ? undefined : "opacity 160ms ease, transform 160ms ease",
                            animation: reduceMotion ? undefined : "kanbanEnter 160ms ease forwards",
                          }}
                        >
                          <TaskCard
                            task={task}
                            tasks={tasks}
                            projects={projects}
                            onOpenDetails={onOpenTask}
                          />
                        </div>
                      ))}
                      {list.length === 0 ? (
                        <div style={{ textAlign: "center", color: t.textSecondary, fontSize: 12, marginTop: 16 }}>
                          {tr("暂无任务")}
                        </div>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
      <style>{
        "@keyframes kanbanEnter { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }"
        + " @keyframes kanbanPulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.35; } }"
      }</style>
    </div>
  );
}

// unknown 列只收 unknown 任务（dashboard 列定义含 unknown，但空时不渲染；
// 非空时归入独立列而非并入需要关注——groupTasksByStatus 的同款 fallback）。
function groupStatusOf(status: BoardTask["status"]): string {
  return status;
}