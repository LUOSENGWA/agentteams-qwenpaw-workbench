// 项目页左栏（0.5.1-beta1.5「项目→群」两级结构，布局权威 = 20261117 草图）：
// col1 = 项目列表（搜索 + 时间|名称排序 + 项目行 + 子任务展开）；
// col2 = 选中项目的群/会话列表（ProjectRoomsColumn，权威 /rooms 端点数据；
//   未选中项目时 = 团队级房间列表（TeamRoomsPanel）——beta9.28 起不再摊开
//   全量会话列表：只展示能归属到团队/项目的房间，来源未知房间过滤不渲染）；
// 窄屏（<768）= 单窗 back-stack：本组件只渲染 col1，col2/聊天由
//   ProjectWorkspace 的返回栈接管（项目列表 → 项目群 → 聊天）。
// 点项目行 = 选中（col2 过滤到该项目房间）；再点 = 取消选中（返回全量）。
import type * as ReactNS from "react";
import { type ProjectRoomsResponse, type TeamRoom, type WorkflowEvent } from "../api";
import { useT } from "../i18n";
import { useThemeColors } from "../theme";
import { MessageIcon, SearchIcon } from "./icons";
import { ProjectRoomsColumn } from "./ProjectRoomsColumn";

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
}: ProjectSidebarProps) {
  const t = useThemeColors();
  const tr = useT();
  const [query, setQuery] = React.useState("");
  const [sort, setSort] = React.useState<"recent" | "name">("recent");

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

  const visible = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    const arr = projects.filter(
      (ev) =>
        !q ||
        (ev.title || "").toLowerCase().includes(q) ||
        ev.runId.toLowerCase().includes(q),
    );
    arr.sort((a, b) =>
      sort === "name"
        ? (a.title || a.runId).localeCompare(b.title || b.runId)
        : (b.ts || 0) - (a.ts || 0),
    );
    return arr;
  }, [projects, query, sort]);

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
        <div style={{ flex: 1 }} />
        <antd.Segmented
          size="small"
          value={sort}
          onChange={(v: string | number) => setSort(v as "recent" | "name")}
          options={[
            { label: tr("时间 ↓"), value: "recent" },
            { label: tr("名称 A-Z"), value: "name" },
          ]}
        />
      </div>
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
          {visible.map((ev) => {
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
                  <antd.Typography.Text
                    style={{
                      flex: 1,
                      minWidth: 0,
                      fontSize: 13,
                      color: t.text,
                      fontWeight: selected ? 600 : 400,
                    }}
                    ellipsis={{ tooltip: ev.title || ev.runId }}
                  >
                    {ev.title || ev.runId}
                  </antd.Typography.Text>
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
                          {td.status || "—"}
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
        </div>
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
