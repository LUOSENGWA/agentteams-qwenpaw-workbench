// 项目页左栏（阶段 1「项目→群」导航）：
// 上 = 项目树（搜索 + 排序 + 展开：概览 + 该项目全部 rooms——权威数据源
//   /rooms 端点 > 快照派生（端点未部署，UI 标注）；L1 验收：展开即见全部
//   rooms，无项目归属的会话在下方会话区不回归）；
// 下 = 会话列表（children = TeamOverview embedded——其标题行隐藏、工具行保留）。
// 房间行的可点性 = 已加入（房间缓存命中）；未加入诚实置灰不可点。
import type * as ReactNS from "react";
import { type ProjectRoomsResponse, type TeamRoom, type WorkflowEvent } from "../api";
import { useT } from "../i18n";
import { useThemeColors } from "../theme";
import { deriveProjectRooms, sameRoomId } from "../lib/projectRooms";
import { MessageIcon, SearchIcon } from "./icons";

const host = window.QwenPaw.host;
const React = host.React;
const antd = host.antd;
const icons = (host.antdIcons || {}) as Record<string, ReactNS.ComponentType>;
const EmptyIcon = (() => null) as unknown as ReactNS.FC<Record<string, unknown>>;
const pick = (name: string): ReactNS.FC<Record<string, unknown>> =>
  (icons[name] as ReactNS.FC<Record<string, unknown>>) || EmptyIcon;
const ChevronDownIcon = pick("DownOutlined");
const ChevronRightIcon = pick("RightOutlined");

interface ProjectSidebarProps {
  /** 项目流（workflow 快照映射）——阶段 1 左栏一级 = 项目列表。 */
  projects: WorkflowEvent[];
  loading?: boolean;
  /** 房间缓存（房间名查找 + 已加入判定）。 */
  rooms: TeamRoom[];
  /** 当前选中（概览）项目 runId；"" = 未选中。 */
  selectedProjectId: string;
  /** 展开状态（session 内状态，不持久）。 */
  expanded: Record<string, boolean>;
  onToggleExpand: (runId: string) => void;
  /** 选中项目（主区显示概览）。 */
  onSelectProject: (runId: string) => void;
  onOpenRoom: (roomId: string) => void;
  /** runId → /rooms 端点数据：undefined = 尚未取；null = 端点未部署（404）；对象 = 权威。 */
  roomsByProject: Record<string, ProjectRoomsResponse | null | undefined>;
  /** 会话列表（TeamOverview embedded）。 */
  children?: ReactNS.ReactNode;
}

export function ProjectSidebar({
  projects,
  loading,
  rooms,
  selectedProjectId,
  expanded,
  onToggleExpand,
  onSelectProject,
  onOpenRoom,
  roomsByProject,
  children,
}: ProjectSidebarProps) {
  const t = useThemeColors();
  const tr = useT();
  const [query, setQuery] = React.useState("");
  const [sort, setSort] = React.useState<"recent" | "name">("recent");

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

  const nameOf = (roomId: string): string =>
    rooms.find((r) => sameRoomId(r.room_id, roomId))?.name || roomId;
  const isJoined = (roomId: string): boolean =>
    rooms.some((r) => sameRoomId(r.room_id, roomId));

  const kindLabel = (kind: string): string =>
    kind === "project"
      ? tr("项目群")
      : kind === "source"
        ? tr("来源房")
        : tr("任务房");
  const kindColor = (kind: string): string =>
    kind === "project" ? "blue" : kind === "source" ? "geekblue" : "cyan";

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        overflow: "hidden",
      }}
    >
      {/* 项目树区（上，限高滚动） */}
      <div
        style={{
          flexShrink: 0,
          maxHeight: "46%",
          overflowY: "auto",
          display: "flex",
          flexDirection: "column",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "10px 10px 4px",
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
            onChange={(v: string | number) =>
              setSort(v as "recent" | "name")
            }
            options={[
              { label: tr("时间 ↓"), value: "recent" },
              { label: tr("名称 A-Z"), value: "name" },
            ]}
          />
        </div>
        <div style={{ padding: "4px 10px" }}>
          <antd.Input
            size="small"
            allowClear
            prefix={<SearchIcon size={12} style={{ color: t.textSecondary }} />}
            placeholder={tr("搜索项目")}
            value={query}
            onChange={(e: { target: { value: string } }) =>
              setQuery(e.target.value)
            }
          />
        </div>

        {visible.length === 0 ? (
          <div style={{ padding: 10 }}>
            {loading ? (
              <antd.Spin size="small" />
            ) : (
              <antd.Typography.Text
                type="secondary"
                style={{ fontSize: 12 }}
              >
                {tr("暂无项目——项目经 projectflow 登记后显示")}
              </antd.Typography.Text>
            )}
          </div>
        ) : (
          visible.map((ev) => {
            const isOpen = !!expanded[ev.runId];
            const data = roomsByProject[ev.runId];
            const endpointRooms = data ? data.rooms : null;
            const derived =
              endpointRooms ??
              deriveProjectRooms({
                projectRoomId: ev.projectRoomId,
                sourceRoomId: ev.room_id,
                taskRooms: (ev.taskDetails ?? []).map((td) => ({
                  taskId: td.task_id,
                  roomId: td.room_id,
                })),
                title: ev.title,
              }).map((r) => ({
                room_id: r.roomId,
                kind: r.kind,
                ...(r.taskId ? { task_id: r.taskId } : {}),
                ...(r.title ? { title: r.title } : {}),
              }));
            const selected = selectedProjectId === ev.runId;
            return (
              <div key={ev.runId}>
                {/* 项目行：点行=展开/收起；点标题=选中概览 */}
                <div
                  onClick={() => onToggleExpand(ev.runId)}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 4,
                    padding: "5px 6px",
                    borderRadius: 6,
                    cursor: "pointer",
                    background: selected ? t.cardBg : "transparent",
                    border: selected
                      ? `1px solid ${t.border}`
                      : "1px solid transparent",
                  }}
                >
                  {isOpen ? (
                    <ChevronDownIcon
                      size={11}
                      style={{ color: t.textSecondary, flexShrink: 0 }}
                    />
                  ) : (
                    <ChevronRightIcon
                      size={11}
                      style={{ color: t.textSecondary, flexShrink: 0 }}
                    />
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
                    onClick={(e: ReactNS.MouseEvent) => {
                      e.stopPropagation();
                      onSelectProject(ev.runId);
                    }}
                  >
                    {ev.title || ev.runId}
                  </antd.Typography.Text>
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
                    {/* 概览行 */}
                    <div
                      onClick={() => onSelectProject(ev.runId)}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                        padding: "4px 6px",
                        borderRadius: 6,
                        cursor: "pointer",
                        fontSize: 12,
                        background: selected ? t.accentBg : undefined,
                        color: t.text,
                        fontWeight: selected ? 600 : 400,
                      }}
                    >
                      {tr("概览")}
                    </div>
                    {/* 权威房间列表：端点 > 快照派生 */}
                    {data === null && derived.length > 0 ? (
                      <div
                        style={{
                          fontSize: 10,
                          color: t.textSecondary,
                          padding: "0 6px 2px",
                        }}
                      >
                        {tr("房间为快照派生（rooms 端点未部署）")}
                      </div>
                    ) : null}
                    {data === undefined ? (
                      <div style={{ padding: "2px 6px" }}>
                        <antd.Spin size="small" />
                      </div>
                    ) : (
                      derived.map((room) => {
                        const joined = isJoined(room.room_id);
                        return (
                          <div
                            key={room.room_id}
                            onClick={
                              joined
                                ? () => onOpenRoom(room.room_id)
                                : undefined
                            }
                            title={
                              joined
                                ? nameOf(room.room_id)
                                : tr("未加入——暂无法打开聊天")
                            }
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 5,
                              padding: "3px 6px",
                              borderRadius: 6,
                              cursor: joined ? "pointer" : "default",
                              opacity: joined ? 1 : 0.65,
                            }}
                          >
                            <antd.Tag
                              color={kindColor(room.kind)}
                              style={{
                                fontSize: 10,
                                lineHeight: "15px",
                                marginRight: 0,
                                flexShrink: 0,
                              }}
                            >
                              {kindLabel(room.kind)}
                            </antd.Tag>
                            <antd.Typography.Text
                              style={{
                                flex: 1,
                                minWidth: 0,
                                fontSize: 12,
                                color: t.text,
                              }}
                              ellipsis={{ tooltip: nameOf(room.room_id) }}
                            >
                              {nameOf(room.room_id)}
                            </antd.Typography.Text>
                            {joined ? (
                              <MessageIcon
                                size={11}
                                style={{
                                  color: t.textSecondary,
                                  flexShrink: 0,
                                }}
                              />
                            ) : null}
                          </div>
                        );
                      })
                    )}
                    {data !== undefined && derived.length === 0 ? (
                      <div
                        style={{
                          fontSize: 11,
                          color: t.textSecondary,
                          padding: "2px 6px",
                        }}
                      >
                        {tr("尚未登记房间")}
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>
            );
          })
        )}
      </div>

      {/* 分隔线 + 会话列表（TeamOverview embedded 作为 children） */}
      <div style={{ height: 1, background: t.border, flexShrink: 0 }} />
      <div
        style={{
          flex: 1,
          minHeight: 0,
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
        }}
      >
        {children}
      </div>
    </div>
  );
}

