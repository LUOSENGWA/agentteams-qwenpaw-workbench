// 项目页左栏（0.5.1-beta1.5「项目→群」两级结构，布局权威 = 20261117 草图）：
// col1 = 项目列表（搜索 + 时间|名称|自定义排序 + 项目行 + 子任务展开）；
//   beta9.43 P8 = 团队 scope Select（「群」级作用域，"" = 全部团队）——选中时
//   col1 过滤到该团队项目（WorkbenchPage B 面未选项目态渲染该团队「项目群」图）；
//   beta9.43 P12 =「列表/图」形态 Segmented（与产物面板 树/图形 同构）：「图」形态
//   = 左栏内 portfolio/group 级缩略 TopologyView，点节点 = 同一 selectedProjectId 选择器。
//   排序/搜索/自定义排序状态跨形态保留（状态在组件级，形态只换内容区）。
// col2 = 选中项目的群/会话列表（ProjectRoomsColumn，权威 /rooms 端点数据；
//   未选中项目时 = 团队级房间列表（TeamRoomsPanel）——beta9.28 起不再摊开
//   全量会话列表：只展示能归属到团队/项目的房间，来源未知房间过滤不渲染）；
// 窄屏（<768）= 单窗 back-stack：本组件只渲染 col1，col2/聊天由
//   ProjectWorkspace 的返回栈接管（项目列表 → 项目群 → 聊天）。
// 点项目行 = 选中（col2 过滤到该项目房间）；再点 = 取消选中（返回全量）。
import type * as ReactNS from "react";
import {
  fetchProjectSummaries,
  type ProjectRoomsResponse,
  type TeamRoom,
  type WorkflowEvent,
} from "../api";
import { useT, translate } from "../i18n";
import {
  moveBefore,
  moveProjectWithinGroup,
  useProjectSortSettings,
  writeProjectCustomOrder,
  writeProjectSort,
  writeProjectGroupOrders,
  type ProjectSort,
} from "../lib/projectSort";
import { orderProjectDisplay } from "../lib/projectViewOrder";
import { tasksForEvent } from "../lib/workflowTasks.ts";
import { mergeRegistryProjects } from "../lib/projectRegistry.ts";
import { TASK_STATUS_LABEL } from "../kanban/types";
import { useThemeColors } from "../theme";
import { MessageIcon, RobotIcon, SearchIcon } from "./icons";
import { ProjectRoomsColumn } from "./ProjectRoomsColumn";
import { TopologyView } from "../workflowboard/TopologyView";
import {
  assignProjectGroup,
  createProjectGroup,
  effectiveProjectGroupOf,
  isProjectArchived,
  projectGroupBucketId,
  projectGroupBuckets,
  setProjectArchived,
  UNGROUPED_GROUP_ID,
  useProjectOrg,
} from "../lib/projectOrg";

const host = window.QwenPaw.host;
const React = host.React;
const antd = host.antd;

const activateOnKey = (e: ReactNS.KeyboardEvent<HTMLElement>) => {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.click();
  }
};
const icons = (host.antdIcons || {}) as Record<string, ReactNS.ComponentType>;
const EmptyIcon = (() => null) as unknown as ReactNS.FC<Record<string, unknown>>;
const pick = (name: string): ReactNS.FC<Record<string, unknown>> =>
  (icons[name] as ReactNS.FC<Record<string, unknown>>) || EmptyIcon;
const ChevronDownIcon = pick("DownOutlined");
const ChevronRightIcon = pick("RightOutlined");

/** 窗口宽 < 768 = 窄屏单窗（窗口模型断点，与聊天 800 阈值不同源）。 */
const NARROW_WIN = 1024;

// 自定义排序（用户教义 D-SEL-1：左栏项目列表「还有可以自定义排序」）：
// 拖拽重排项目行，顺序持久化于 localStorage；本 key 与 Artifacts 全局列表
// 的「自定义」排序共用 = 两端同一选择器语义（同一份用户顺序）。
const writeCustomOrder = writeProjectCustomOrder;

function fmtTime(ts?: number): string {
  if (!ts || !Number.isFinite(ts)) return "";
  const d = new Date(ts);
  return (
    String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0")
  );
}

export interface ProjectSidebarProps {
  /** 项目流（workflow 快照映射）——col1 一级 = 项目列表。 */
  projects: WorkflowEvent[];
  /** 项目注册表（由页面层共享拉取；缺省时侧栏自行 30s/60s 拉取）。 */
  registryProjects?: Record<string, unknown>[];
  loading?: boolean;
  /** 房间缓存（已加入判定 / col2 元数据）。 */
  rooms: TeamRoom[];
  /** 当前选中项目 runId；"" = 未选中。 */
  selectedProjectId: string;
  onSelectProject: (runId: string) => void;
  /** 取消选中（返回全量会话列表 / 窄屏返回项目列表）。 */
  onClearSelection: () => void;
  /** beta9.43 P8：团队 scope id = "" 全部团队。驱动 col1 过滤（本组件）+ B 面
   * 「项目群」图（WorkbenchPage → ProjectWorkflowPanel）。 */
  selectedTeamId?: string;
  /** 团队 scope 切换（"" = 全部团队）。 */
  onSelectTeam?: (teamId: string) => void;
  onOpenRoom: (roomId: string) => void;
  /** beta9.28：未加入项目房间的显式 Join 动作（Matrix join → 打开）。 */
  onJoinRoom: (roomId: string) => Promise<void>;
  /** 子任务展开状态（会话级，不持久）。 */
  expanded: Record<string, boolean>;
  onToggleExpand: (runId: string) => void;
  /** runId → /rooms 端点数据：undefined = 尚未取；null = 端点未部署；对象 = 权威。 */
  roomsByProject: Record<string, ProjectRoomsResponse | null | undefined>;
  /** 全量会话列表（TeamOverview embedded）——未选中项目时占 col2。 */
  children?: ReactNS.ReactNode;
  /** 显式窄屏模式（测试用）；缺省按窗口宽自动。 */
  narrowMode?: boolean;
  /** Registered Manager assistants (the same list the dashboard assistant
   * group shows). Rendered as a top group above the project groups. */
  managers?: Array<{
    name: string;
    matrixUserID?: string;
    roomID?: string;
    runtime?: string;
    phase?: string;
  }>;
  /** Open a DM with an assistant (Manager) room. */
  onDm?: (mxid: string, roomId?: string, name?: string) => Promise<void> | void;
}

export function ProjectSidebar({
  projects: workflowProjects,
  registryProjects,
  loading,
  rooms,
  selectedProjectId,
  onSelectProject,
  onClearSelection,
  onOpenRoom,
  onJoinRoom,
  expanded,
  onToggleExpand,
  roomsByProject,
  children,
  narrowMode,
  selectedTeamId,
  onSelectTeam,
  managers,
  onDm,
}: ProjectSidebarProps) {
  // beta9.43 P12：形态 = 列表（现状）| 图（portfolio/group 缩略 TopologyView）。
  // 会话级 UI 偏好（不持久化；排序/搜索/自定义顺序状态与本开关同在组件级，
  // 切形态不丢状态）。
  const [viewForm, setViewForm] = React.useState<"list" | "graph">("list");
  const [graphOpen, setGraphOpen] = React.useState(false);
  const t = useThemeColors();
  const tr = useT();
  // The registry is authoritative for "which projects exist"; the workflow
  // snapshot only covers projects that already have DAG data. Merge the
  // registry so a newly created (still empty) project appears in the sidebar.
  const [localProjectSummaries, setLocalProjectSummaries] = React.useState<
    Record<string, unknown>[]
  >([]);
  React.useEffect(() => {
    if (registryProjects !== undefined) return;
    let alive = true;
    const load = () => {
      fetchProjectSummaries()
        .then((rows) => {
          if (alive) setLocalProjectSummaries(rows);
        })
        .catch(() => {
          /* sidebar keeps the workflow rows when the registry endpoint is down */
        });
    };
    load();
    const timer = setInterval(load, 60_000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [registryProjects]);
  const projectSummaries = registryProjects ?? localProjectSummaries;
  const projects = React.useMemo(
    () => mergeRegistryProjects(workflowProjects, projectSummaries),
    [workflowProjects, projectSummaries],
  );
  const [query, setQuery] = React.useState("");
  // 排序/自定义顺序/组内顺序 = 与首页工作流总图、产物面板共用的持久化设置
  //（同页写盘事件 + 跨标签页 storage 事件驱动刷新）。
  const { sort, customOrder, groupOrders } = useProjectSortSettings();
  const [dragId, setDragId] = React.useState<string | null>(null);
  const dragIdRef = React.useRef<string | null>(null);

  // 窗口宽追踪（rAF 合并，同 ProjectWorkspace 模式）→ 窄屏自动切换。
  const [winW, setWinW] = React.useState(() => window.innerWidth);
  React.useEffect(() => {
    let raf = 0;
    const on = () => {
      if (raf) return;
      raf = window.requestAnimationFrame(() => {
        raf = 0;
        setWinW(window.innerWidth);
      });
    };
    window.addEventListener("resize", on);
    return () => {
      window.removeEventListener("resize", on);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, []);
  const narrow = narrowMode ?? winW < NARROW_WIN;
  // The project column can be only ~200px even at desktop because the shell
  // keeps project list + rooms side by side. Tie the compact toolbar to its
  // own width, not to the window width.
  const [col1W, setCol1W] = React.useState(0);
  const col1Ref = React.useRef<HTMLDivElement | null>(null);
  React.useEffect(() => {
    const el = col1Ref.current;
    if (!el) return;
    const update = () => setCol1W(Math.round(el.clientWidth));
    update();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", update);
      return () => window.removeEventListener("resize", update);
    }
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [narrow]);
  const compactToolbar = narrow || (col1W > 0 && col1W < 420);
  // Very narrow project columns can't fit count + List/Graph + a text button.
  // Keep the primary structure (title, view switch, filter icon) visible.
  const compactTitle = compactToolbar && col1W > 0 && col1W < 250;
  const iconOnlyFilter = compactToolbar && col1W > 0 && col1W < 320;

  // beta9.43 P8：团队列表 = 项目流去重 team_id（展示原样 = 与拓扑图团队节点
  // teamLabel 同口径）。"" = 未 scope（全部团队）。
  const teamOptions = React.useMemo(() => {
    const s: string[] = [];
    projects.forEach((p) => {
      const tid = p.team_id || "";
      if (tid && !s.includes(tid)) s.push(tid);
    });
    return s;
  }, [projects]);
  const effTeamId = selectedTeamId || "";
  // 团队 scope 过滤先于搜索/排序（先 scope，再过滤，再排序）。
  const scopedProjects = React.useMemo(
    () =>
      effTeamId
        ? projects.filter((p) => (p.team_id || "") === effTeamId)
        : projects,
    [projects, effTeamId],
  );

  // 项目分组 / 归档（参照 QwenPaw 会话：分组非团队；归档可切回）。
  const org = useProjectOrg();
  const [orgTab, setOrgTab] = React.useState<"active" | "archived">("active");
  const [orgFilter, setOrgFilter] = React.useState<string>("all");
  const [newGroupName, setNewGroupName] = React.useState<string | null>(null);
  const [collapsedGroups, setCollapsedGroups] = React.useState<Record<string, boolean>>({});
  // 项目来源索引（固定来源分组 = project meta source 分类；快照已有字段，
  // 零新增请求）。分组桶 id 一把尺 = projectGroupBucketId（手动/固定/未分组同源）。
  const sourceByProject = React.useMemo(() => {
    const m = new Map<string, string | undefined>();
    projects.forEach((p) => m.set(p.runId, p.source));
    return m;
  }, [projects]);
  const bucketIdOf = React.useCallback(
    (pid: string) => projectGroupBucketId(pid, sourceByProject.get(pid), org.projectGroup),
    [sourceByProject, org.projectGroup],
  );
  const scopeBuckets = React.useMemo(
    () => projectGroupBuckets(scopedProjects, org),
    [scopedProjects, org],
  );
  const orgScoped = React.useMemo(() => {
    return scopedProjects.filter((p) => {
      if (orgTab === "archived" !== isProjectArchived(p.runId)) return false;
      if (orgFilter === "all") return true;
      const gid = effectiveProjectGroupOf(p.runId, p.source);
      return orgFilter === UNGROUPED_GROUP_ID ? !gid : gid === orgFilter;
    });
  }, [scopedProjects, orgTab, orgFilter, org]);
  const searched = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return orgScoped.filter(
      (ev) =>
        !q ||
        (ev.title || "").toLowerCase().includes(q) ||
        ev.runId.toLowerCase().includes(q),
    );
  }, [orgScoped, query]);
  // 显示顺序 = 排序模式 + 分组桶顺序 + 组内顺序的唯一实现（projectViewOrder），
  // 首页工作流总图/项目页拓扑用同一 helper 投影 projectOrder。
  const display = React.useMemo(
    () =>
      orderProjectDisplay(
        searched,
        sort,
        customOrder,
        groupOrders,
        org,
      ),
    [searched, sort, customOrder, groupOrders, org],
  );
  const visible = display.order;
  // 无分组时列表保持平铺 = 拖拽仍走既有「全局自定义序」路径；
  // 有分组时才渲染分组头并走组内序（与 display.grouped 同一判据）。
  const groupHeaderMode = display.grouped;

  // 首次切到自定义排序且无已存顺序 = 按最近时间播种（给用户一个可重排的
  // 起点，而不是空白）。
  React.useEffect(() => {
    if (sort !== "custom" || customOrder.length > 0 || projects.length === 0)
      return;
    const seeded = projects
      .slice()
      .sort((a, b) => (b.ts || 0) - (a.ts || 0))
      .map((p) => p.runId);
    writeCustomOrder(seeded);
  }, [sort, customOrder.length, projects]);

  // 分组桶显示顺序 = 用户组 → 固定来源组 → 未分组；组内顺序 overlay：
  // 自定义排序下先按该组显式组内序（未排项保持全局 customOrder 尾随），
  // 其他排序模式保持时间/名称序（组内序不在用户选择的排序下硬插）。
  const groupedRows = React.useMemo(() => {
    if (!groupHeaderMode) {
      return visible.map((ev) => ({ kind: "project" as const, ev }));
    }
    const rows: Array<
      | { kind: "group"; id: string; name: string; count: number; fixed?: boolean }
      | { kind: "project"; ev: (typeof visible)[number] }
    > = [];
    for (const bucket of display.groups) {
      rows.push({
        kind: "group",
        id: bucket.id,
        name: bucket.name,
        count: bucket.projects.length,
        ...(bucket.fixed ? { fixed: true } : {}),
      });
      if (collapsedGroups[bucket.id]) continue;
      for (const ev of bucket.projects) {
        rows.push({ kind: "project", ev });
      }
    }
    return rows;
  }, [display, visible, collapsedGroups, groupHeaderMode]);

  // 组内拖拽基线 = 该组当前显示顺序（仅自定义排序下有可见重排语义；
  // recent/name 下拖拽只做跨组分配）。
  const groupDisplayIds = React.useCallback(
    (bucketId: string) => {
      return (
        display.groups.find((group) => group.id === bucketId)?.projects.map(
          (ev) => ev.runId,
        ) ?? []
      );
    },
    [display],
  );

  const selectedEv =
    projects.find((p) => p.runId === selectedProjectId) ?? null;

  const col1 = (
    <div
      ref={col1Ref}
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        minHeight: 0,
        flexShrink: 0,
        width: narrow ? "100%" : "48%",
        minWidth: narrow ? undefined : 170,
        borderRight: narrow ? undefined : `1px solid ${t.border}`,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 4,
          flexWrap: compactToolbar ? "nowrap" : "wrap",
          overflowX: compactToolbar ? "auto" : "visible",
          scrollbarWidth: "none",
          padding: "6px 8px 2px",
          flexShrink: 0,
        }}
      >
        <span style={{ fontWeight: 600, fontSize: 12, color: t.text }}>
          {tr("项目")}
        </span>
        {compactTitle ? null : (
          <span style={{ fontSize: 11, color: t.textSecondary }}>
            ({visible.length})
          </span>
        )}
        {/* beta9.43 P12：形态切换（与产物面板 树/图形 Segmented 同构）。
            「图」形态下排序无意义 = 不渲染排序段。 */}
        <antd.Segmented
          size="small"
          aria-label={tr("项目视图")}
          value={viewForm}
          onChange={(v: string | number) => setViewForm(v === "graph" ? "graph" : "list")}
          options={[
            { label: tr("列表"), value: "list" },
            { label: tr("图"), value: "graph" },
          ]}
        />
        <div style={{ flex: 1 }} />
        {!compactToolbar && teamOptions.length > 1 ? (
          // beta9.43 P8：团队 scope（"" = 全部团队）——≥2 团队才渲染（单团队无选择意义）。
          <antd.Select
            size="small"
            aria-label={tr("团队范围")}
            value={effTeamId}
            onChange={(v: unknown) => onSelectTeam?.(String(v))}
            style={{ width: 96 }}
            options={[
              { value: "", label: tr("全部团队") },
              ...teamOptions.map((tid) => ({
                value: tid,
                label: tid.slice(0, 12),
              })),
            ]}
          />
        ) : null}
        {compactToolbar ? (
          <antd.Dropdown
            trigger={["click"]}
            menu={{
              items: [
                ...(teamOptions.length > 1
                  ? [
                      {
                        key: "team",
                        label: tr("团队范围"),
                        children: [
                          {
                            key: "team:",
                            label: (effTeamId === "" ? "✓ " : "") + tr("全部团队"),
                            onClick: () => onSelectTeam?.(""),
                          },
                          ...teamOptions.map((tid) => ({
                            key: "team:" + tid,
                            label: (effTeamId === tid ? "✓ " : "") + tid.slice(0, 20),
                            onClick: () => onSelectTeam?.(tid),
                          })),
                        ],
                      },
                    ]
                  : []),
                ...(viewForm === "list"
                  ? [
                      {
                        key: "sort",
                        label: tr("项目排序"),
                        children: [
                          {
                            key: "sort:recent",
                            label: (sort === "recent" ? "✓ " : "") + tr("时间 ↓"),
                            onClick: () => writeProjectSort("recent"),
                          },
                          {
                            key: "sort:name",
                            label: (sort === "name" ? "✓ " : "") + tr("名称 A-Z"),
                            onClick: () => writeProjectSort("name"),
                          },
                          {
                            key: "sort:custom",
                            label: (sort === "custom" ? "✓ " : "") + tr("自定义"),
                            onClick: () => writeProjectSort("custom"),
                          },
                        ],
                      },
                    ]
                  : []),
                {
                  key: "archive",
                  label: tr("项目归档状态"),
                  children: [
                    {
                      key: "archive:active",
                      label: (orgTab === "active" ? "✓ " : "") + tr("活跃"),
                      onClick: () => setOrgTab("active"),
                    },
                    {
                      key: "archive:archived",
                      label: (orgTab === "archived" ? "✓ " : "") + tr("已归档"),
                      onClick: () => setOrgTab("archived"),
                    },
                  ],
                },
                {
                  key: "group",
                  label: tr("项目分组"),
                  children: [
                    {
                      key: "group:all",
                      label: (orgFilter === "all" ? "✓ " : "") + tr("全部分组"),
                      onClick: () => setOrgFilter("all"),
                    },
                    {
                      key: "group:" + UNGROUPED_GROUP_ID,
                      label:
                        (orgFilter === UNGROUPED_GROUP_ID ? "✓ " : "") +
                        tr("未分组"),
                      onClick: () => setOrgFilter(UNGROUPED_GROUP_ID),
                    },
                    ...scopeBuckets
                      .filter((b) => !b.fixed && b.id !== UNGROUPED_GROUP_ID)
                      .map((b) => ({
                        key: "group:" + b.id,
                        label: (orgFilter === b.id ? "✓ " : "") + b.name,
                        onClick: () => setOrgFilter(b.id),
                      })),
                    ...scopeBuckets
                      .filter((b) => b.fixed)
                      .map((b) => ({
                        key: "group:" + b.id,
                        label:
                          (orgFilter === b.id ? "✓ " : "") + tr(b.name),
                        onClick: () => setOrgFilter(b.id),
                      })),
                  ],
                },
                { type: "divider" },
                {
                  key: "new",
                  label: tr("新建分组"),
                  onClick: () => setNewGroupName(""),
                },
              ],
            }}
          >
            <antd.Button
              size="small"
              aria-label={tr("筛选与排序")}
              title={tr("筛选与排序")}
            >
              {iconOnlyFilter ? "⋯" : tr("筛选")}
            </antd.Button>
          </antd.Dropdown>
        ) : null}
        {!compactToolbar && viewForm === "list" ? (
          <div data-testid="project-sort-control">
            <antd.Segmented
              size="small"
              aria-label={tr("项目排序")}
              value={sort}
              onChange={(v: string | number) => writeProjectSort(v as ProjectSort)}
              options={[
                { label: tr("时间 ↓"), value: "recent" },
                { label: tr("名称 A-Z"), value: "name" },
                { label: tr("自定义"), value: "custom" },
              ]}
            />
          </div>
        ) : null}
      </div>
      <div
        style={{
          display: compactToolbar && newGroupName === null ? "none" : "flex",
          alignItems: "center",
          gap: 4,
          flexWrap: compactToolbar ? "nowrap" : "wrap",
          overflowX: compactToolbar ? "auto" : "visible",
          scrollbarWidth: "none",
          padding: "2px 2px 1px",
        }}
      >
        {!compactToolbar ? (
        <antd.Segmented
          size="small"
          aria-label={tr("项目归档状态")}
          value={orgTab}
          onChange={(v: string | number) => setOrgTab(v as "active" | "archived")}
          options={[
            { label: tr("活跃"), value: "active" },
            { label: tr("已归档"), value: "archived" },
          ]}
        />
        ) : null}
        {!compactToolbar ? (
        <antd.Select
          size="small"
          aria-label={tr("项目分组")}
          value={orgFilter}
          onChange={(v: unknown) => setOrgFilter(String(v))}
          style={{ width: 96 }}
          options={[
            { value: "all", label: tr("全部分组") },
            { value: UNGROUPED_GROUP_ID, label: tr("未分组") },
            ...scopeBuckets
              .filter((b) => !b.fixed && b.id !== UNGROUPED_GROUP_ID)
              .map((b) => ({ value: b.id, label: b.name })),
            ...scopeBuckets
              .filter((b) => b.fixed)
              .map((b) => ({ value: b.id, label: tr(b.name) })),
          ]}
        />
        ) : null}
        {newGroupName === null ? null : (
          <antd.Input
            size="small"
            autoFocus
            aria-label={tr("分组名称")}
            style={{ width: 100 }}
            placeholder={tr("分组名称")}
            value={newGroupName}
            onChange={(e: { target: { value: string } }) => setNewGroupName(e.target.value)}
            onPressEnter={() => {
              createProjectGroup(newGroupName);
              setNewGroupName(null);
            }}
            onBlur={() => {
              if (newGroupName.trim()) createProjectGroup(newGroupName);
              setNewGroupName(null);
            }}
          />
        )}
        {!compactToolbar ? (
          <antd.Dropdown
            trigger={["click"]}
            menu={{
              items: [
                { key: "new", label: tr("新建分组"), onClick: () => setNewGroupName("") },
              ],
            }}
          >
            <antd.Button size="small" title={tr("分组操作")}>⋯</antd.Button>
          </antd.Dropdown>
        ) : null}
      </div>
      {viewForm === "graph" ? (
        // beta9.43 P12：图形态 = 左栏内 portfolio/group 级缩略 TopologyView
        // （点节点 = 同一 selectedProjectId 选择器）；团队 scope = 该团队子图
        // （group 级，levels=["group"]），无 scope = portfolio 级全量。
        <div style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: "2px 6px 8px" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              padding: "2px 2px 4px",
            }}
          >
            <span style={{ fontSize: 11, color: t.textSecondary }}>
              {tr("项目关系图")}
            </span>
            <span style={{ flex: 1 }} />
            <antd.Button
              size="small"
              onClick={() => setGraphOpen(true)}
              title={tr("全屏项目关系图")}
            >
              {tr("全屏")}
            </antd.Button>
          </div>
          {graphOpen ? null : (
            <TopologyView
              events={scopedProjects}
              initialLevel={effTeamId ? "group" : "portfolio"}
              levels={effTeamId ? ["group"] : ["portfolio", "group"]}
              scope={effTeamId ? "team" : "all"}
              t={t}
              tr={tr}
              onSelectProject={(rid) => onSelectProject(rid)}
            />
          )}
          {graphOpen ? (
            <antd.Drawer
              open
              onClose={() => setGraphOpen(false)}
              placement="right"
              width="92vw"
              title={tr("项目关系图")}
            >
              <TopologyView
                events={scopedProjects}
                initialLevel={effTeamId ? "group" : "portfolio"}
                levels={effTeamId ? ["group"] : ["portfolio", "group"]}
                scope={effTeamId ? "team" : "all"}
                t={t}
                tr={tr}
                onSelectProject={(rid) => {
                  onSelectProject(rid);
                  setGraphOpen(false);
                }}
              />
            </antd.Drawer>
          ) : null}
        </div>
      ) : (
        <>
          <div style={{ padding: "4px 10px", flexShrink: 0 }}>
        <antd.Input
          size="small"
          allowClear
          aria-label={tr("搜索项目")}
          prefix={<SearchIcon size={12} style={{ color: t.textSecondary }} />}
          placeholder={tr("搜索项目")}
          value={query}
          onChange={(e: { target: { value: string } }) => setQuery(e.target.value)}
        />
      </div>

      {visible.length === 0 ? (
        <div style={{ padding: 10 }}>
          {loading ? (
            <antd.Spin size="small" />
          ) : (
            <antd.Typography.Text type="secondary" style={{ fontSize: 12 }}>
              {tr("暂无项目——项目经 projectflow 登记后显示")}
            </antd.Typography.Text>
          )}
        </div>
      ) : (
        <div style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: "0 6px 8px" }}>
          {managers && managers.length > 0 ? (
            <div data-testid="project-assistants-group" style={{ marginBottom: 4 }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 5,
                  padding: "5px 6px 3px",
                  fontSize: 11.5,
                  color: t.textSecondary,
                }}
              >
                {tr("助手")}
              </div>
              {managers.map((mgr) => (
                <div
                  key={"assistant:" + mgr.name}
                  data-testid={"project-assistant-" + mgr.name}
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    void onDm?.(mgr.matrixUserID || mgr.name, mgr.roomID, mgr.name);
                  }}
                  onKeyDown={activateOnKey}
                  title={mgr.name + " · " + tr("与助手私聊")}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "6px 8px",
                    borderRadius: 6,
                    cursor: "pointer",
                    fontSize: 12,
                    color: t.text,
                  }}
                >
                  <RobotIcon size={14} style={{ color: t.textSecondary, flexShrink: 0 }} />
                  <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {managers.length > 1 ? `${tr("AT 助手")} · ${mgr.name}` : tr("AT 助手")}
                  </span>
                </div>
              ))}
            </div>
          ) : null}
          {groupedRows.map((row) => {
            if (row.kind === "group") {
              const collapsed = !!collapsedGroups[row.id];
              return (
                <div
                  key={"group:" + row.id}
                  data-testid={"project-group-" + row.id}
                  role="button"
                  tabIndex={0}
                  onClick={() =>
                    setCollapsedGroups((prev) => ({ ...prev, [row.id]: !prev[row.id] }))
                  }
                  onKeyDown={activateOnKey}
                  onDragOver={(e) => {
                    if (!dragIdRef.current) return;
                    e.preventDefault();
                    e.dataTransfer.dropEffect = "move";
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const dragged = dragIdRef.current || e.dataTransfer.getData("text/plain");
                    if (!dragged) return;
                    assignProjectGroup(
                      dragged,
                      row.id === UNGROUPED_GROUP_ID ? null : row.id,
                    );
                    dragIdRef.current = null;
                    setDragId(null);
                  }}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 5,
                    padding: "5px 6px 3px",
                    marginTop: 4,
                    borderRadius: 6,
                    cursor: "pointer",
                    background: t.border,
                    color: t.textSecondary,
                    fontSize: 11.5,
                  }}
                >
                  {collapsed ? <ChevronRightIcon size={11} /> : <ChevronDownIcon size={11} />}
                  <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {row.fixed || row.id === UNGROUPED_GROUP_ID ? tr(row.name) : row.name}
                  </span>
                  <span>{row.count}</span>
                </div>
              );
            }
            const ev = row.ev;
            const isOpen = !!expanded[ev.runId];
            const selected = selectedProjectId === ev.runId;
            const tasks = tasksForEvent(ev);
            return (
              <div key={ev.runId}>
                {/* 项目行：点行 = 选中/取消（col2 过滤跟随）；chevron = 展开子任务 */}
                <div
                  data-project-id={ev.runId}
                  role="button"
                  tabIndex={0}
                  onClick={() =>
                    selected ? onClearSelection() : onSelectProject(ev.runId)
                  }
                  onKeyDown={activateOnKey}
                  draggable={sort === "custom" || groupHeaderMode}
                  onDragStart={(e) => {
                    dragIdRef.current = ev.runId;
                    setDragId(ev.runId);
                    e.dataTransfer.effectAllowed = "move";
                    e.dataTransfer.setData("text/plain", ev.runId);
                  }}
                  onDragOver={(e) => {
                    // 组内排序（）：同组悬停他行 = 拖动行移到该行
                    // 之前（实时预览，只写本组桶）；跨组悬停不重排（drop 时
                    // 分配 + 插入目标组），其他组顺序零变化。
                    if (!dragId || dragId === ev.runId) return;
                    e.preventDefault();
                    e.dataTransfer.dropEffect = "move";
                    if (sort !== "custom") return;
                    if (!groupHeaderMode) {
                      // 平铺模式（无分组）= 既有全局自定义序拖拽（行为不变）。
                      const base =
                        customOrder.length > 0
                          ? customOrder
                          : visible.map((p) => p.runId);
                      const moved = moveBefore(base, dragId, ev.runId);
                      if (moved.join("\u0000") === base.join("\u0000")) return;
                      writeCustomOrder(moved);
                      return;
                    }
                    const gid = bucketIdOf(ev.runId);
                    if (bucketIdOf(dragId) !== gid) return;
                    const next = moveProjectWithinGroup(
                      groupOrders,
                      gid,
                      groupDisplayIds(gid),
                      dragId,
                      ev.runId,
                    );
                    if (next !== groupOrders) writeProjectGroupOrders(next);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const dragged = dragIdRef.current || e.dataTransfer.getData("text/plain");
                    if (!dragged || dragged === ev.runId) return;
                    const targetBucket = bucketIdOf(ev.runId);
                    if (bucketIdOf(dragged) === targetBucket) return;
                    // 跨组 drop：手动分配到目标组（固定来源组也可手动钉入 =
                    // 手动权威），自定义排序下同时插入该组顺序的悬停行之前。
                    assignProjectGroup(
                      dragged,
                      targetBucket === UNGROUPED_GROUP_ID ? null : targetBucket,
                    );
                    if (sort === "custom") {
                      const next = moveProjectWithinGroup(
                        groupOrders,
                        targetBucket,
                        groupDisplayIds(targetBucket),
                        dragged,
                        ev.runId,
                      );
                      if (next !== groupOrders) writeProjectGroupOrders(next);
                    }
                    dragIdRef.current = null;
                    setDragId(null);
                  }}
                  onDragEnd={() => {
                    dragIdRef.current = null;
                    setDragId(null);
                  }}
                  style={{
                    display: "flex",
                    alignItems: "flex-start",
                    gap: 4,
                    padding: "5px 6px",
                    borderRadius: 6,
                    cursor: "pointer",
                    background: selected ? t.accentBg : "transparent",
                    border: selected
                      ? `1px solid ${t.border}`
                      : "1px solid transparent",
                    opacity: dragId === ev.runId ? 0.5 : 1,
                  }}
                >
                  {tasks.length > 0 ? (
                    <button
                      type="button"
                      title={isOpen ? tr("收起子任务") : tr("展开子任务")}
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleExpand(ev.runId);
                      }}
                      style={{
                        border: "none",
                        background: "transparent",
                        cursor: "pointer",
                        padding: 0,
                        color: t.textSecondary,
                        display: "inline-flex",
                        flexShrink: 0,
                        marginTop: 3,
                      }}
                    >
                      {isOpen ? (
                        <ChevronDownIcon size={11} />
                      ) : (
                        <ChevronRightIcon size={11} />
                      )}
                    </button>
                  ) : (
                    <span style={{ width: 11, flexShrink: 0 }} />
                  )}
                  {/* 标题独占上行：元信息（群数/时间/状态）下移到第二行，
                      避免长项目名与四个 flexShrink:0 的元信息争宽，被压成
                      逐字换行。长名继续自动换行，无空格 token 由
                      overflowWrap:anywhere 兜底断行，不截断。 */}
                  <div
                    style={{
                      flex: 1,
                      minWidth: 0,
                      display: "grid",
                      gap: 2,
                    }}
                  >
                    <span
                      style={{
                        minWidth: 0,
                        fontSize: 13,
                        lineHeight: "18px",
                        color: t.text,
                        fontWeight: selected ? 600 : 400,
                        overflowWrap: "anywhere",
                      }}
                      title={ev.title || ev.runId}
                    >
                      {ev.title || ev.runId}
                    </span>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 4,
                        flexWrap: "wrap",
                        minWidth: 0,
                        lineHeight: "16px",
                      }}
                    >
                      {(() => {
                        const rd = roomsByProject[ev.runId];
                        const rc = rd && Array.isArray(rd.rooms) ? rd.rooms.length : 0;
                        // beta9.17：房间数徽标——项目行归属可感知；仅权威 /rooms
                        // 数据已取到时显示（未取 = 不标，诚实不谎报）。
                        return rc > 0 ? (
                          <span
                            style={{
                              fontSize: 10.5,
                              color: t.textSecondary,
                              flexShrink: 0,
                            }}
                          >
                            {rc} {tr("群")}
                          </span>
                        ) : null;
                      })()}
                      {tasks.length > 0 ? (
                        <span
                          title={tr("任务数")}
                          style={{
                            fontSize: 10.5,
                            color: t.textSecondary,
                            flexShrink: 0,
                          }}
                        >
                          {tasks.length} {tr("任务")}
                        </span>
                      ) : null}
                      <span
                        style={{
                          fontSize: 11,
                          color: t.textSecondary,
                          flexShrink: 0,
                        }}
                      >
                        {fmtTime(ev.ts)}
                      </span>
                      <antd.Tag
                        style={{
                          fontSize: 10,
                          lineHeight: "16px",
                          marginRight: 0,
                          flexShrink: 0,
                        }}
                      >
                        {ev.status || "—"}
                      </antd.Tag>
                    </div>
                  </div>
                  <antd.Dropdown
                    trigger={["click"]}
                    menu={{
                      items: [
                        ...org.groups.map((g) => ({
                          key: "g:" + g.id,
                          label: <span data-testid={"row-move-group-" + g.id}>{g.name}</span>,
                          onClick: () => assignProjectGroup(ev.runId, g.id),
                        })),
                        ...scopeBuckets
                          .filter((b) => b.fixed)
                          .map((b) => ({
                            key: "g:" + b.id,
                            label: (
                              <span data-testid={"row-move-group-" + b.id}>
                                {tr(b.name)}
                              </span>
                            ),
                            onClick: () => assignProjectGroup(ev.runId, b.id),
                          })),
                        {
                          key: "__none__",
                          label: <span data-testid="row-move-none">{tr("未分组")}</span>,
                          onClick: () => assignProjectGroup(ev.runId, null),
                        },
                        { type: "divider" as const },
                        {
                          key: "archive",
                          label: (
                            <span data-testid="row-archive">
                              {orgTab === "active" ? tr("归档") : tr("取消归档")}
                            </span>
                          ),
                          onClick: () => setProjectArchived(ev.runId, orgTab === "active"),
                        },
                      ],
                    }}
                  >
                    <button
                      type="button"
                      data-testid={"project-actions-" + ev.runId}
                      onClick={(e) => e.stopPropagation()}
                      title={tr("项目操作")}
                      style={{
                        border: "none",
                        background: "transparent",
                        cursor: "pointer",
                        color: t.textSecondary,
                        padding: "0 2px",
                        flexShrink: 0,
                      }}
                    >
                      ⋯
                    </button>
                  </antd.Dropdown>
                </div>
                {isOpen ? (
                  <div style={{ paddingLeft: 14 }}>
                    {tasks.map((td) => {
                      const rid = td.room_id;
                      return (
                      <div
                        key={td.task_id}
                        role="button"
                        tabIndex={rid ? 0 : -1}
                        onClick={rid ? () => onOpenRoom(rid) : undefined}
                        onKeyDown={rid ? activateOnKey : undefined}
                        title={td.room_id ? tr("打开任务房") : tr("子任务")}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 5,
                          padding: "3px 6px",
                          borderRadius: 6,
                          cursor: td.room_id ? "pointer" : "default",
                          fontSize: 12,
                        }}
                      >
                        <span
                          style={{
                            color: t.textSecondary,
                            flexShrink: 0,
                            fontSize: 10,
                          }}
                        >
                          ▸
                        </span>
                        <antd.Typography.Text
                          style={{
                            flex: 1,
                            minWidth: 0,
                            fontSize: 12,
                            color: t.text,
                          }}
                          ellipsis={{ tooltip: td.task_id }}
                        >
                          {td.task_id}
                        </antd.Typography.Text>
                        <antd.Tag
                          style={{
                            fontSize: 10,
                            lineHeight: "15px",
                            marginRight: 0,
                            flexShrink: 0,
                          }}
                        >
                          {td.status ? translate(TASK_STATUS_LABEL[td.status] || td.status) : "—"}
                        </antd.Tag>
                        {td.room_id ? (
                          <MessageIcon
                            size={11}
                            style={{ color: t.textSecondary, flexShrink: 0 }}
                          />
                        ) : null}
                      </div>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            );
          })}
          {visible.some((ev) => effectiveProjectGroupOf(ev.runId, ev.source)) ? (
            <div
              data-testid="ungroup-drop-zone"
              onDragOver={(e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
              }}
              onDrop={(e) => {
                e.preventDefault();
                const dragged = dragIdRef.current || e.dataTransfer.getData("text/plain");
                if (!dragged) return;
                assignProjectGroup(dragged, null);
                dragIdRef.current = null;
                setDragId(null);
              }}
              style={{
                margin: "6px 2px",
                padding: "8px 10px",
                border: "1px dashed " + t.border,
                borderRadius: 6,
                color: t.textSecondary,
                fontSize: 12,
                textAlign: "center",
              }}
            >
              {tr("拖到这里移出分组")}
            </div>
          ) : null}
        </div>
      )}
        </>
      )}
    </div>
  );

  if (narrow) return col1;

  return (
    <div style={{ display: "flex", height: "100%", minHeight: 0, overflow: "hidden" }}>
      {col1}
      <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", minHeight: 0 }}>
        {selectedEv ? (
          <ProjectRoomsColumn
            project={selectedEv}
            rooms={rooms}
            data={roomsByProject[selectedEv.runId]}
            onOpenRoom={onOpenRoom}
            onJoinRoom={onJoinRoom}
            onBackToAll={onClearSelection}
          />
        ) : (
          children
        )}
      </div>
    </div>
  );
}
