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
import { type ProjectRoomsResponse, type TeamRoom, type WorkflowEvent } from "../api";
import { useT, translate } from "../i18n";
import { readProjectCustomOrder, writeProjectCustomOrder, readProjectSort, writeProjectSort } from "../lib/projectSort";
import { TASK_STATUS_LABEL } from "../kanban/types";
import { useThemeColors } from "../theme";
import { MessageIcon, SearchIcon } from "./icons";
import { ProjectRoomsColumn } from "./ProjectRoomsColumn";
import ProjectGroupManager from "./ProjectGroupManager";
import { TopologyView } from "../workflowboard/TopologyView";
import {
  assignProjectGroup,
  createProjectGroup,
  deleteProjectGroup,
  isProjectArchived,
  moveProjectGroup,
  projectGroupOf,
  toggleProjectGroupPin,
  renameProjectGroup,
  setProjectArchived,
  useProjectOrg,
} from "../lib/projectOrg";

const host = window.QwenPaw.host;
const React = host.React;
const antd = host.antd;
const icons = (host.antdIcons || {}) as Record<string, ReactNS.ComponentType>;
const EmptyIcon = (() => null) as unknown as ReactNS.FC<Record<string, unknown>>;
const pick = (name: string): ReactNS.FC<Record<string, unknown>> =>
  (icons[name] as ReactNS.FC<Record<string, unknown>>) || EmptyIcon;
const ChevronDownIcon = pick("DownOutlined");
const ChevronRightIcon = pick("RightOutlined");

/** 窗口宽 < 768 = 窄屏单窗（窗口模型断点，与聊天 800 阈值不同源）。 */
const NARROW_WIN = 768;

// 自定义排序（用户教义 D-SEL-1：左栏项目列表「还有可以自定义排序」）：
// 拖拽重排项目行，顺序持久化于 localStorage；本 key 与 Artifacts 全局列表
// 的「自定义」排序共用 = 两端同一选择器语义（同一份用户顺序）。
const readCustomOrder = readProjectCustomOrder;
const writeCustomOrder = writeProjectCustomOrder;

function _unusedLegacyCustomOrderComment(order: string[]): void {
  try {
    window.localStorage.setItem("__never__", JSON.stringify(order));
  } catch {
    // 隐私模式 / 存储满 = 丢持久化不丢交互
  }
}

/** 把 fromId 移到 toId 之前（顺序数组）；toId 不在 = 移到末尾。 */
function moveBefore(list: string[], fromId: string, toId: string): string[] {
  const next = list.filter((x) => x !== fromId);
  const idx = next.indexOf(toId);
  if (idx >= 0) next.splice(idx, 0, fromId);
  else next.push(fromId);
  return next;
}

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
}

export function ProjectSidebar({
  projects,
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
}: ProjectSidebarProps) {
  // beta9.43 P12：形态 = 列表（现状）| 图（portfolio/group 缩略 TopologyView）。
  // 会话级 UI 偏好（不持久化；排序/搜索/自定义顺序状态与本开关同在组件级，
  // 切形态不丢状态）。
  const [viewForm, setViewForm] = React.useState<"list" | "graph">("list");
  const t = useThemeColors();
  const tr = useT();
  const [query, setQuery] = React.useState("");
  const [sort, setSort] = React.useState<"recent" | "name" | "custom">("recent");
  // 自定义顺序（runId 数组，用户拖拽设定）；空 = 尚未重排 = custom 模式
  // 首次进入时按最近时间播种（下方 effect）。
  const [customOrder, setCustomOrder] = React.useState<string[]>(() => readCustomOrder());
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
  const [groupManagerOpen, setGroupManagerOpen] = React.useState(false);
  const [collapsedGroups, setCollapsedGroups] = React.useState<Record<string, boolean>>({});
  const orgScoped = React.useMemo(() => {
    return scopedProjects.filter((p) => {
      if (orgTab === "archived" !== isProjectArchived(p.runId)) return false;
      if (orgFilter === "all") return true;
      const gid = projectGroupOf(p.runId);
      return orgFilter === "__none__" ? !gid : gid === orgFilter;
    });
  }, [scopedProjects, orgTab, orgFilter, org]);
  const visible = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    const arr = orgScoped.filter(
      (ev) =>
        !q ||
        (ev.title || "").toLowerCase().includes(q) ||
        ev.runId.toLowerCase().includes(q),
    );
    if (sort === "custom") {
      // 用户顺序优先；未被排过的项（新登记项目）按最近时间尾随（1e9 占位
      // 避免 Infinity - Infinity = NaN 破坏稳定排序）。
      const rank = new Map(customOrder.map((id, i) => [id, i]));
      const r = (id: string) => {
        const i = rank.get(id);
        return i === undefined ? 1e9 : i;
      };
      arr.sort((a, b) => r(a.runId) - r(b.runId));
      return arr;
    }
    arr.sort((a, b) =>
      sort === "name"
        ? (a.title || a.runId).localeCompare(b.title || b.runId)
        : (b.ts || 0) - (a.ts || 0),
    );
    return arr;
  }, [orgScoped, query, sort, customOrder]);

  // 首次切到自定义排序且无已存顺序 = 按最近时间播种（给用户一个可重排的
  // 起点，而不是空白）。
  React.useEffect(() => {
    if (sort !== "custom" || customOrder.length > 0 || projects.length === 0)
      return;
    const seeded = projects
      .slice()
      .sort((a, b) => (b.ts || 0) - (a.ts || 0))
      .map((p) => p.runId);
    setCustomOrder(seeded);
    writeCustomOrder(seeded);
  }, [sort, customOrder.length, projects]);

  const groupedRows = React.useMemo(() => {
    if (org.groups.length === 0) {
      return visible.map((ev) => ({ kind: "project" as const, ev }));
    }
    const rows: Array<
      | { kind: "group"; id: string; name: string; count: number }
      | { kind: "project"; ev: (typeof visible)[number] }
    > = [];
    const append = (id: string, name: string, items: typeof visible) => {
      rows.push({ kind: "group", id, name, count: items.length });
      if (!collapsedGroups[id]) {
        for (const ev of items) rows.push({ kind: "project", ev });
      }
    };
    const orderedGroups = [...org.groups].sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned));
    for (const group of orderedGroups) {
      append(group.id, group.name, visible.filter((ev) => projectGroupOf(ev.runId) === group.id));
    }
    append("__none__", tr("未分组"), visible.filter((ev) => !projectGroupOf(ev.runId)));
    return rows;
  }, [org.groups, visible, collapsedGroups, tr]);

  const selectedEv =
    projects.find((p) => p.runId === selectedProjectId) ?? null;

  const col1 = (
    <div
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
          gap: 8,
          flexWrap: "wrap",
          padding: "10px 10px 4px",
          flexShrink: 0,
        }}
      >
        <span style={{ fontWeight: 600, fontSize: 12, color: t.text }}>
          {tr("项目")}
        </span>
        <span style={{ fontSize: 11, color: t.textSecondary }}>
          ({visible.length})
        </span>
        {/* beta9.43 P12：形态切换（与产物面板 树/图形 Segmented 同构）。
            「图」形态下排序无意义 = 不渲染排序段。 */}
        <antd.Segmented
          size="small"
          value={viewForm}
          onChange={(v: string | number) => setViewForm(v === "graph" ? "graph" : "list")}
          options={[
            { label: tr("列表"), value: "list" },
            { label: tr("图"), value: "graph" },
          ]}
        />
        <div style={{ flex: 1 }} />
        {teamOptions.length > 1 ? (
          // beta9.43 P8：团队 scope（"" = 全部团队）——≥2 团队才渲染（单团队无选择意义）。
          <antd.Select
            size="small"
            value={effTeamId}
            onChange={(v: unknown) => onSelectTeam?.(String(v))}
            style={{ width: 120 }}
            options={[
              { value: "", label: tr("全部团队") },
              ...teamOptions.map((tid) => ({
                value: tid,
                label: tid.slice(0, 12),
              })),
            ]}
          />
        ) : null}
        {viewForm === "list" ? (
          <antd.Segmented
            size="small"
            value={sort}
            onChange={(v: string | number) => setSort(v as "recent" | "name" | "custom")}
            options={[
              { label: tr("时间 ↓"), value: "recent" },
              { label: tr("名称 A-Z"), value: "name" },
              { label: tr("自定义"), value: "custom" },
            ]}
          />
        ) : null}
      </div>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 4,
          flexWrap: "wrap",
          padding: "4px 2px 2px",
        }}
      >
        <antd.Segmented
          size="small"
          value={orgTab}
          onChange={(v: string | number) => setOrgTab(v as "active" | "archived")}
          options={[
            { label: tr("活跃"), value: "active" },
            { label: tr("已归档"), value: "archived" },
          ]}
        />
        <antd.Select
          size="small"
          value={orgFilter}
          onChange={(v: unknown) => setOrgFilter(String(v))}
          style={{ width: 108 }}
          options={[
            { value: "all", label: tr("全部分组") },
            { value: "__none__", label: tr("未分组") },
            ...org.groups.map((g) => ({ value: g.id, label: g.name })),
          ]}
        />
        {newGroupName === null ? null : (
          <antd.Input
            size="small"
            autoFocus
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
        <antd.Dropdown
          trigger={["click"]}
          menu={{
            items: [
              { key: "new", label: tr("新建分组"), onClick: () => setNewGroupName("") },
              { key: "manage", label: tr("管理分组"), onClick: () => setGroupManagerOpen(true) },
            ],
          }}
        >
          <antd.Button size="small" title={tr("分组操作")}>⋯</antd.Button>
        </antd.Dropdown>
      </div>
      {viewForm === "graph" ? (
        // beta9.43 P12：图形态 = 左栏内 portfolio/group 级缩略 TopologyView
        // （点节点 = 同一 selectedProjectId 选择器）；团队 scope = 该团队子图
        // （group 级，levels=["group"]），无 scope = portfolio 级全量。
        <div style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: "2px 6px 8px" }}>
          <TopologyView
            events={scopedProjects}
            initialLevel={effTeamId ? "group" : "portfolio"}
            levels={effTeamId ? ["group"] : ["portfolio", "group"]}
            scope={effTeamId ? "team" : "all"}
            t={t}
            tr={tr}
            onSelectProject={(rid) => onSelectProject(rid)}
          />
        </div>
      ) : (
        <>
          <div style={{ padding: "4px 10px", flexShrink: 0 }}>
        <antd.Input
          size="small"
          allowClear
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
          {groupedRows.map((row) => {
            if (row.kind === "group") {
              const collapsed = !!collapsedGroups[row.id];
              return (
                <div
                  key={"group:" + row.id}
                  onClick={() =>
                    setCollapsedGroups((prev) => ({ ...prev, [row.id]: !prev[row.id] }))
                  }
                  onDragOver={(e) => {
                    if (!dragIdRef.current) return;
                    e.preventDefault();
                    e.dataTransfer.dropEffect = "move";
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const dragged = dragIdRef.current || e.dataTransfer.getData("text/plain");
                    if (!dragged) return;
                    assignProjectGroup(dragged, row.id === "__none__" ? null : row.id);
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
                  <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{row.name}</span>
                  <span>{row.count}</span>
                </div>
              );
            }
            const ev = row.ev;
            const isOpen = !!expanded[ev.runId];
            const selected = selectedProjectId === ev.runId;
            const tasks = ev.taskDetails ?? [];
            return (
              <div key={ev.runId}>
                {/* 项目行：点行 = 选中/取消（col2 过滤跟随）；chevron = 展开子任务 */}
                <div
                  onClick={() =>
                    selected ? onClearSelection() : onSelectProject(ev.runId)
                  }
                  draggable={sort === "custom" || org.groups.length > 0}
                  onDragStart={(e) => {
                    dragIdRef.current = ev.runId;
                    setDragId(ev.runId);
                    e.dataTransfer.effectAllowed = "move";
                    e.dataTransfer.setData("text/plain", ev.runId);
                  }}
                  onDragOver={(e) => {
                    // 自定义排序：悬停他行 = 拖动行移到该行之前（实时重排
                    // 预览）；moveBefore 幂等 + join 守卫防同位反复触发渲染。
                    if (!dragId || dragId === ev.runId) return;
                    e.preventDefault();
                    e.dataTransfer.dropEffect = "move";
                    const base =
                      customOrder.length > 0
                        ? customOrder
                        : visible.map((p) => p.runId);
                    const moved = moveBefore(base, dragId, ev.runId);
                    if (moved.join("\u0000") === base.join("\u0000")) return;
                    setCustomOrder(moved);
                    writeCustomOrder(moved);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const dragged = dragIdRef.current || e.dataTransfer.getData("text/plain");
                    if (!dragged || dragged === ev.runId) return;
                    const targetGroup = projectGroupOf(ev.runId) || null;
                    if ((projectGroupOf(dragged) || null) !== targetGroup) {
                      assignProjectGroup(dragged, targetGroup);
                      dragIdRef.current = null;
                      setDragId(null);
                    }
                  }}
                  onDragEnd={() => {
                    dragIdRef.current = null;
                    setDragId(null);
                  }}
                  style={{
                    display: "flex",
                    alignItems: "center",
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
                  {/* 长名自动换行（D-BUG-2 同类：列表卡片不截断，无空格长
                      token 由 overflowWrap:anywhere 兜底断行）。 */}
                  <span
                    style={{
                      flex: 1,
                      minWidth: 0,
                      fontSize: 13,
                      color: t.text,
                      fontWeight: selected ? 600 : 400,
                      overflowWrap: "anywhere",
                    }}
                    title={ev.title || ev.runId}
                  >
                    {ev.title || ev.runId}
                  </span>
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
                  <antd.Dropdown
                    trigger={["click"]}
                    menu={{
                      items: [
                        ...org.groups.map((g) => ({
                          key: "g:" + g.id,
                          label: <span data-testid={"row-move-group-" + g.id}>{g.name}</span>,
                          onClick: () => assignProjectGroup(ev.runId, g.id),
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
                        onClick={rid ? () => onOpenRoom(rid) : undefined}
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
          {visible.some((ev) => projectGroupOf(ev.runId)) ? (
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
