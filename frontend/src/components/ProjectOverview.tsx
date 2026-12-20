// 项目概览（阶段 1「项目→群」导航：选中项目的主区详情页）。
// 数据源：
// - project：WorkflowEvent（workflow 快照——标题/状态/计划/团队/更新/协调者）；
// - roomsData：权威 rooms 端点（/rooms）数据——undefined = 尚未取，
//   null = 端点未部署（404；此时从快照派生并标注），对象 = 权威；
// - rooms：房间缓存（名称查找 + 已加入判定）。
// 纯渲染组件：交互全走 props（onBack/onOpenRoom）。未加入房间显示诚实提示
// 不可点（openRoom 在缓存找不到该房间——点开了才是谎报）。
import type * as ReactNS from "react";
import { type ProjectRoomsResponse, type TaskDetail, type TeamRoom, type WorkflowEvent } from "../api";
import { useT } from "../i18n";
import { useThemeColors } from "../theme";
import { useWbViewport } from "../WbViewportContext";
import { deriveProjectRooms, normalizeRoomId, roomDisplayName, sameRoomId } from "../lib/projectRooms";
import { taskDisplayTitle } from "../lib/workflowTasks.ts";
import { fmtTime } from "../workflowboard/helpers";
import { MessageIcon } from "./icons";
import { useRoomJoin } from "./useRoomJoin";

const host = window.QwenPaw.host;
const React = host.React;
const antd = host.antd;
const icons = (host.antdIcons || {}) as Record<string, ReactNS.ComponentType>;
const EmptyIcon = (() => null) as unknown as ReactNS.FC<Record<string, unknown>>;
const pick = (name: string): ReactNS.FC<Record<string, unknown>> =>
  (icons[name] as ReactNS.FC<Record<string, unknown>>) || EmptyIcon;
const BackIcon = pick("ArrowLeftOutlined");

interface ProjectOverviewProps {
  project: WorkflowEvent;
  /** 房间缓存（名称/已加入判定）。 */
  rooms: TeamRoom[];
  /** 权威 rooms 端点数据：undefined = 尚未取；null = 端点未部署（派生展示）；对象 = 权威。 */
  roomsData: ProjectRoomsResponse | null | undefined;
  /** 返回项目列表（清除选中——窄屏下从概览退回列表的钻取返回键）。 */
  onBack: () => void;
  onOpenRoom: (roomId: string) => void;
  /** open the project members / ACL dialog (view is allowed for every member). */
  onOpenMembers: () => void;
  /** 打开右栏「历史」面（项目快照历史 + 任务转换事件）。 */
  onOpenHistory: () => void;
  /** beta9.28：未加入房间的显式 Join 动作（Matrix join → 打开；失败行内给原因）。 */
  onJoinRoom: (roomId: string) => Promise<void>;
}

type RoomRowData = { room_id: string; kind: string; task_id?: string; title?: string };

export function ProjectOverview({
  project,
  rooms,
  roomsData,
  onBack,
  onOpenRoom,
  onOpenMembers,
  onOpenHistory,
  onJoinRoom,
}: ProjectOverviewProps) {
  const t = useThemeColors();
  const tr = useT();
  const { narrow } = useWbViewport();
  const joinState = useRoomJoin(onJoinRoom);

  // 权威房间列表：端点数据 > 快照派生（端点未部署 404 → null → 派生 + 标注）。
  const endpointRooms =
    roomsData && Array.isArray(roomsData.rooms) ? roomsData.rooms : null;
  const derivedRooms = React.useMemo(
    () =>
      deriveProjectRooms({
        projectRoomId: project.projectRoomId,
        sourceRoomId: project.room_id,
        taskRooms: (project.taskDetails ?? []).map((td) => ({
          taskId: td.task_id,
          roomId: td.room_id,
        })),
        title: project.title,
      }),
    [project],
  );
  const roomList: RoomRowData[] =
    endpointRooms ??
    derivedRooms.map((r) => ({
      room_id: r.roomId,
      kind: r.kind,
      ...(r.taskId ? { task_id: r.taskId } : {}),
      ...(r.title ? { title: r.title } : {}),
    }));

  const taskByKey = React.useMemo(() => {
    const m = new Map<string, TaskDetail>();
    for (const td of project.taskDetails ?? []) {
      for (const raw of [td.room_id, td.task_id]) {
        const key = normalizeRoomId(raw || "");
        if (key && !m.has(key)) m.set(key, td);
      }
    }
    return m;
  }, [project]);

  const nameOf = (room: RoomRowData): string => {
    const cached = rooms.find((r) => sameRoomId(r.room_id, room.room_id));
    const task =
      room.kind === "task"
        ? taskByKey.get(normalizeRoomId(room.task_id || "")) ||
          taskByKey.get(normalizeRoomId(room.room_id))
        : undefined;
    return roomDisplayName(
      room.kind,
      cached?.name || room.title || "",
      task ? taskDisplayTitle(task) : "",
    );
  };
  const isJoined = (roomId: string): boolean =>
    rooms.some((r) => sameRoomId(r.room_id, roomId));
  /** 成员数（未加入房间 = 0/未知 → 不误判 DM）。 */
  const memberCountOf = (roomId: string): number =>
    rooms.find((r) => sameRoomId(r.room_id, roomId))?.member_count || 0;

  const kindLabel = (kind: RoomRowData["kind"]): string =>
    kind === "project"
      ? tr("项目群")
      : kind === "source"
        ? tr("来源房")
        : tr("任务房");
  const kindColor = (kind: RoomRowData["kind"]): string =>
    kind === "project" ? "blue" : kind === "source" ? "geekblue" : "cyan";

  const meta: Array<[string, string]> = [
    [tr("状态"), project.status || "—"],
    [tr("计划类型"), project.plan_type || "—"],
    [tr("团队"), project.team_id || "—"],
    [tr("更新时间"), fmtTime(project.ts) || "—"],
    [tr("协调者"), project.coordinator || "—"],
  ];
  // Mobile keeps only real values: the five desktop cards become a compact
  // inline grid, so empty placeholders do not buy an extra row.
  const metaRows = narrow ? meta.filter(([, value]) => value && value !== "—") : meta;

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        overflow: "hidden",
        background: t.bg,
      }}
    >
      {/* 头部：返回 + 标题 + 状态 */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: narrow ? 6 : 8,
          padding: narrow ? "8px 10px" : "10px 14px",
          borderBottom: `1px solid ${t.border}`,
          flexShrink: 0,
        }}
      >
        <antd.Button
          type="text"
          size="small"
          icon={<BackIcon />}
          aria-label={tr("取消选中项目")}
          title={tr("取消选中项目")}
          onClick={onBack}
        >
          {!narrow ? tr("取消选中项目") : null}
        </antd.Button>
        <antd.Typography.Title
          level={narrow ? 5 : 4}
          style={{ margin: 0, flex: 1, minWidth: 0, fontSize: narrow ? 15 : undefined }}
          ellipsis={{ tooltip: project.title && project.title !== project.runId ? project.title : tr("未命名项目") }}
        >
          {project.title && project.title !== project.runId ? project.title : tr("未命名项目")}
        </antd.Typography.Title>
        {narrow ? (
          <antd.Dropdown
            trigger={["click"]}
            menu={{
              items: [
                {
                  key: "members",
                  label: tr("项目成员"),
                  onClick: onOpenMembers,
                },
                {
                  key: "history",
                  label: tr("项目历史"),
                  onClick: onOpenHistory,
                },
              ],
            }}
          >
            <antd.Button
              type="text"
              size="small"
              aria-label={tr("项目操作")}
              title={tr("项目操作")}
              style={{ padding: "0 6px", fontSize: 18 }}
            >
              ⋯
            </antd.Button>
          </antd.Dropdown>
        ) : (
          <>
            <antd.Button type="text" size="small" onClick={onOpenMembers}>
              {tr("项目成员")}
            </antd.Button>
            <antd.Button type="text" size="small" onClick={onOpenHistory}>
              {tr("项目历史")}
            </antd.Button>
          </>
        )}
        <antd.Tag style={{ marginRight: 0 }}>{project.status || "—"}</antd.Tag>
      </div>

      <div style={{ flex: 1, overflowY: "auto", padding: narrow ? 10 : 14 }}>
        {/* 元信息：桌面卡；手机压缩成两列紧凑键值，不占整屏高。 */}
        {narrow ? (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
              columnGap: 10,
              rowGap: 3,
              marginBottom: 10,
              fontSize: 11,
              lineHeight: "18px",
            }}
          >
            {metaRows.map(([k, v]) => (
              <div key={k} style={{ display: "flex", gap: 4, minWidth: 0 }}>
                <span style={{ color: t.textSecondary, flexShrink: 0 }}>{k}</span>
                <span
                  title={v}
                  style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
                >
                  {v}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))",
              gap: 10,
              marginBottom: 14,
            }}
          >
            {meta.map(([k, v]) => (
              <div
                key={k}
                style={{
                  background: t.cardBg,
                  border: `1px solid ${t.border}`,
                  borderRadius: 8,
                  padding: "8px 10px",
                  minWidth: 0,
                }}
              >
                <div style={{ fontSize: 11, color: t.textSecondary, marginBottom: 2 }}>{k}</div>
                <div
                  style={{
                    fontSize: 13,
                    color: t.text,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                  title={v}
                >
                  {v}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* 房间区（权威数据：端点 > 快照派生） */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 6,
            marginBottom: 8,
          }}
        >
          <span style={{ fontWeight: 600, fontSize: narrow ? 13 : 13, color: t.text }}>
            {tr("项目房间（{n}）").replace("{n}", String(roomList.length))}
          </span>
          {roomsData === null && roomList.length > 0 ? (
            <antd.Typography.Text type="secondary" style={{ fontSize: 11 }}>
              {tr("房间为快照派生（rooms 端点未部署）")}
            </antd.Typography.Text>
          ) : null}
          {roomsData === undefined ? (
            <antd.Spin size="small" />
          ) : null}
        </div>

        {roomList.length === 0 ? (
          <antd.Empty
            image={antd.Empty.PRESENTED_IMAGE_SIMPLE}
            description={tr(
              "该项目尚未登记房间——项目群/任务房创建后会出现在这里",
            )}
            style={{ margin: "18px 0" }}
          />
        ) : (
          roomList.map((room) => {
            const joined = isJoined(room.room_id);
            const memberCount = memberCountOf(room.room_id);
            const directDm = memberCount > 0 && memberCount <= 2;
            const joinErr = joinState.errors[room.room_id];
            const joining = joinState.joiningId === room.room_id;
            return (
              <div
                key={room.room_id}
                // beta9.28：行恒可操作——已加入 = 打开聊天；未加入 = 显式加入
                //（Matrix join 成功即打开；失败原因落行内，不留「一行字」死行）。
                onClick={() => {
                  if (joined) onOpenRoom(room.room_id);
                  else joinState.join(room.room_id);
                }}
                title={joined ? undefined : tr("未加入——点击加入后打开聊天")}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: narrow ? 6 : 8,
                  padding: narrow ? "6px 8px" : "8px 10px",
                  borderRadius: 8,
                  border: `1px solid ${t.border}`,
                  background: t.cardBg,
                  marginBottom: narrow ? 4 : 6,
                  cursor: "pointer",
                  opacity: joined ? 1 : 0.85,
                }}
              >
                <antd.Tag
                  color={kindColor(room.kind)}
                  style={{ marginRight: 0, flexShrink: 0 }}
                >
                  {kindLabel(room.kind)}
                </antd.Tag>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "flex-start", gap: 5, minWidth: 0 }}>
                    <div
                      style={{
                        flex: 1,
                        minWidth: 0,
                        fontSize: narrow ? 12.5 : 13,
                        lineHeight: "18px",
                        color: t.text,
                        overflowWrap: "anywhere",
                        wordBreak: "break-word",
                      }}
                    >
                      {nameOf(room) || (room.kind === "task" ? tr("未命名任务") : tr("未命名群"))}
                    </div>
                    {directDm ? (
                      <antd.Tag
                        color="magenta"
                        style={{ marginRight: 0, fontSize: 9.5, lineHeight: "14px", flexShrink: 0 }}
                      >
                        {tr("DM")}
                      </antd.Tag>
                    ) : null}
                  </div>
                  {/* 归属：只显示可读项目标题；团队 ULID 不进用户可见文案。 */}
                  {!narrow ? (
                    <div
                      style={{
                        fontSize: 10.5,
                        lineHeight: "14px",
                        color: t.textSecondary,
                        overflowWrap: "anywhere",
                      }}
                    >
                      {tr("归属：{project}", {
                        project:
                          project.title && project.title !== project.runId
                            ? project.title
                            : tr("未命名项目"),
                      })}
                    </div>
                  ) : null}
                  {joinErr ? (
                    <div style={{ fontSize: 10.5, color: "#f5222d", lineHeight: 1.4 }}>
                      {tr("加入失败：{e}", { e: joinErr })}
                    </div>
                  ) : null}
                </div>
                {!joined ? (
                  <antd.Button
                    type="primary"
                    size="small"
                    loading={joining}
                    style={{ flexShrink: 0, fontSize: 11 }}
                    onClick={(e: { stopPropagation: () => void }) => {
                      e.stopPropagation();
                      joinState.join(room.room_id);
                    }}
                  >
                    {tr("加入并打开")}
                  </antd.Button>
                ) : (
                  <MessageIcon size={13} style={{ color: t.textSecondary, flexShrink: 0 }} />
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
