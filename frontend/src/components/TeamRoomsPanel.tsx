// 项目页左栏 col2「未选择项目」态（beta9.28）。
//
// 用户报告：不选择项目时左栏直接摊开全部房间（Group chat 20 / DMs 6），
// 群/DM 没有分类也没有归属——房间列表的语义是「项目→房间」，不是「全量房间」。
// 本组件因此只渲染**能归属到团队**的团队级房间（项目归属房间留给「选中项目」），
// 并用 lib/roomAttribution 把来源未知（项目/团队都归不上）的房间过滤掉。
// 邀请区保留：TeamOverview embedded 退役后，邀请接受/拒绝仍需入口。
//
// 未选择项目时的允许形态（用户要求）：中性提示 或 团队级房间——本组件
// 两者按数据共存：有团队级房间 → 分组列表；没有 → 中性空态。

import type * as ReactNS from "react";

import {
  type InviteRoom,
  type TeamRoom,
  type WorkflowEvent,
  type WorkerTreeTeam,
} from "../api";
import { useT } from "../i18n";
import { useThemeColors } from "../theme";
import { InviteSection } from "./TeamOverviewInvite";
import { MessageIcon } from "./icons";
import {
  attributeRooms,
  buildProjectRoomIndex,
  buildTeamRoomIndex,
  filterAttributableRooms,
  groupTeamLevelRooms,
  splitInvites,
  type AttributedRoom,
} from "../lib/roomAttribution";
import { roomDisplayName } from "../lib/projectRooms";
import { useRoomJoin } from "./useRoomJoin";

const host = window.QwenPaw.host;
const React = host.React;
const antd = host.antd;
const ReloadIcon =
  ((host.antdIcons || {}) as Record<string, ReactNS.FC<{ size?: number }>>)
    .ReloadOutlined || (() => null);

function fmtRoomTime(ts?: number): string {
  if (!ts || !Number.isFinite(ts)) return "";
  const d = new Date(ts);
  const now = new Date();
  const hm =
    String(d.getHours()).padStart(2, "0") +
    ":" +
    String(d.getMinutes()).padStart(2, "0");
  return d.toDateString() === now.toDateString()
    ? hm
    : d.getMonth() + 1 + "/" + d.getDate() + " " + hm;
}

/** 左栏「团队 / DM」分组作用域（beta9.543）：限定 col2 团队级房间的展示范围。 */
export type RoomScope =
  | { kind: "team"; teamName: string }
  | { kind: "dm"; mxid: string; name?: string };

export interface TeamRoomsPanelProps {
  /** 全量已加入房间（正源 = agentteams-matrix /rooms，本组件负责归属过滤）。 */
  rooms: TeamRoom[];
  /** 项目快照（项目↔房间权威归属索引）。 */
  projects: WorkflowEvent[];
  /** 团队结构（团队↔房间/Worker MXID 归属索引）。 */
  teams: WorkerTreeTeam[];
  invites?: InviteRoom[];
  loading?: boolean;
  onOpenRoom: (roomId: string) => void;
  onJoinRoom: (roomId: string) => Promise<void>;
  onInviteSettled?: () => void;
  /** 手动刷新房间列表（TeamOverview embedded 退役后保留刷新入口）。 */
  onRefresh?: () => void;
  /** beta9.543：左栏「团队 / DM」分组作用域（空 = 全部团队级房间）。 */
  scope?: RoomScope | null;
  /** 清除作用域。 */
  onClearScope?: () => void;
}

export function TeamRoomsPanel(props: TeamRoomsPanelProps) {
  const {
    rooms,
    projects,
    teams,
    invites,
    loading,
    onOpenRoom,
    onJoinRoom,
    onInviteSettled,
    onRefresh,
    scope,
    onClearScope,
  } = props;
  const t = useThemeColors();
  const tr = useT();
  const join = useRoomJoin(onJoinRoom);

  const projectIndex = React.useMemo(
    () => buildProjectRoomIndex(projects),
    [projects],
  );
  const teamIndex = React.useMemo(() => buildTeamRoomIndex(teams), [teams]);
  const attributed = React.useMemo(
    () => attributeRooms(rooms, projectIndex, teamIndex),
    [rooms, projectIndex, teamIndex],
  );
  const attributable = React.useMemo(
    () => filterAttributableRooms(attributed),
    [attributed],
  );
  // 邀请只展示有归属的（已归属项目房间 / 初始团队群）；未归属隐藏并计数
  // （用户硬规则：没有归属的邀请不得出现）。索引与房间列表同一套权威源。
  const inviteSplit = React.useMemo(
    () => splitInvites(invites || [], projectIndex, teamIndex),
    [invites, projectIndex, teamIndex],
  );
  const filteredCount = attributed.length - attributable.length;
  // beta9.543：左栏「团队 / DM」分组 → 只展示该团队 / 该 Worker 的 DM 房间。
  const scoped = React.useMemo(() => {
    if (!scope) return attributable;
    if (scope.kind === "team") {
      return attributable.filter((row) => row.teamName === scope.teamName);
    }
    const want = (scope.mxid || "").toLowerCase();
    return attributable.filter((row) => {
      if (row.className !== "dm") return false;
      const keys =
        row.room.members && typeof row.room.members === "object"
          ? Object.keys(row.room.members)
          : [];
      return keys.some((key) => key.toLowerCase() === want);
    });
  }, [attributable, scope]);
  const groups = React.useMemo(() => {
    const out = groupTeamLevelRooms(scoped).map((g) => ({
      ...g,
      rooms: [...g.rooms].sort(
        (a, b) =>
          (b.room.last_ts || 0) - (a.room.last_ts || 0) ||
          a.room.name.localeCompare(b.room.name),
      ),
    }));
    return out;
  }, [scoped]);
  const total = groups.reduce((n, g) => n + g.rooms.length, 0);
  const scopeLabel = !scope
    ? ""
    : scope.kind === "team"
      ? scope.teamName
      : scope.name || scope.mxid;

  const classLabel = (row: AttributedRoom): string => {
    if (row.className === "project") return tr("项目群");
    if (row.className === "task") return tr("任务房");
    if (row.className === "source") return tr("来源房");
    if (row.className === "dm") return tr("DM（私聊）");
    // 非项目归属的多人会话 = 群 DM（用户要求的「DM(群 or 私聊)」口径）。
    // 注意不要用键「群」：kanban 域把它翻成 rooms（项目行房间数徽标在用）。
    return tr("DM（群）");
  };
  const classColor = (row: AttributedRoom): string => {
    if (row.className === "project") return "blue";
    if (row.className === "task") return "cyan";
    if (row.className === "source") return "geekblue";
    if (row.className === "dm") return "magenta";
    return "default";
  };

  const header = (
    <div
      style={{
        padding: "10px 10px 6px",
        flexShrink: 0,
        borderBottom: `1px solid ${t.border}`,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
        <div style={{ fontSize: 12, fontWeight: 700, color: t.text, flex: 1, minWidth: 0 }}>
          {tr("团队级房间（{n}）", { n: total })}
        </div>
        {scope ? (
          <button
            type="button"
            onClick={() => onClearScope?.()}
            title={tr("清除范围")}
            style={{
              border: "none",
              background: t.accentBg,
              color: t.text,
              borderRadius: 6,
              fontSize: 10.5,
              padding: "1px 6px",
              cursor: "pointer",
              flexShrink: 0,
              maxWidth: 170,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {tr("范围")}：{scopeLabel} ✕
          </button>
        ) : null}
        {onRefresh ? (
          <antd.Button
            type="text"
            size="small"
            title={tr("刷新")}
            aria-label={tr("刷新")}
            style={{ padding: "0 2px", height: 18, fontSize: 10.5, flexShrink: 0 }}
            onClick={onRefresh}
          >
            <ReloadIcon size={11} />
          </antd.Button>
        ) : null}
      </div>
      <div style={{ fontSize: 10.5, color: t.textSecondary, marginTop: 2, lineHeight: 1.5 }}>
        {tr("未选择项目——先选择左侧项目查看该项目房间（项目群 / 任务房 / 源房 / DM）")}
      </div>
    </div>
  );

  const inviteEl =
    inviteSplit.visible.length > 0 || inviteSplit.hidden.length > 0 ? (
      <div style={{ flexShrink: 0, padding: "6px 6px 0" }}>
        {inviteSplit.visible.length > 0 ? (
          <InviteSection
            invites={inviteSplit.visible}
            onSettled={onInviteSettled}
          />
        ) : null}
        {inviteSplit.hidden.length > 0 ? (
          <div
            style={{
              fontSize: 10,
              color: t.textSecondary,
              padding: "4px 6px 0",
              lineHeight: 1.5,
            }}
          >
            {tr("已隐藏 {n} 条未归属房间的邀请", { n: inviteSplit.hidden.length })}
          </div>
        ) : null}
      </div>
    ) : null;

  const body =
    loading && rooms.length === 0 ? (
      <div style={{ padding: 10, display: "flex", justifyContent: "center" }}>
        <antd.Spin size="small" />
      </div>
    ) : groups.length === 0 ? (
      <div style={{ padding: "20px 12px", textAlign: "center" }}>
        <antd.Empty
          image={antd.Empty.PRESENTED_IMAGE_SIMPLE}
          description={
            <span style={{ fontSize: 12, color: t.textSecondary }}>
              {tr("暂无团队级房间——选择左侧项目查看该项目房间")}
            </span>
          }
          style={{ margin: 0 }}
        />
      </div>
    ) : (
      <div style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: "4px 6px 8px" }}>
        {groups.map((g) => (
          <div key={g.teamName} style={{ marginBottom: 8 }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 4,
                padding: "4px 6px 4px",
              }}
            >
              <span style={{ fontSize: 11, fontWeight: 700, color: t.textSecondary }}>
                {tr("团队：{team}", { team: g.teamName })}
              </span>
              <span style={{ fontSize: 10.5, color: t.textSecondary }}>
                ({g.rooms.length})
              </span>
            </div>
            {g.rooms.map((row) => {
              const joinErr = join.errors[row.room.room_id];
              const displayName = roomDisplayName(row.className, row.room.name) || row.room.name;
              return (
                <div
                  key={row.room.room_id}
                  onClick={() => onOpenRoom(row.room.room_id)}
                  title={displayName}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 5,
                    padding: "5px 6px",
                    borderRadius: 6,
                    cursor: "pointer",
                  }}
                >
                  <antd.Tag
                    color={classColor(row)}
                    style={{ marginRight: 0, fontSize: 10, lineHeight: "15px", flexShrink: 0 }}
                  >
                    {classLabel(row)}
                  </antd.Tag>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div
                      style={{
                        display: "block",
                        fontSize: 12.5,
                        lineHeight: "17px",
                        color: t.text,
                        overflowWrap: "anywhere",
                        wordBreak: "break-word",
                      }}
                    >
                      {displayName}
                    </div>
                    <div
                      style={{
                        fontSize: 10,
                        color: t.textSecondary,
                        overflowWrap: "anywhere",
                      }}
                    >
                      {tr("归属：{team}", { team: row.teamName || "" })}
                    </div>
                    {joinErr ? (
                      <div style={{ fontSize: 10, color: "#f5222d" }}>
                        {tr("加入失败：{e}", { e: joinErr })}
                      </div>
                    ) : null}
                  </div>
                  {row.room.unread && row.room.unread > 0 ? (
                    <antd.Badge count={row.room.unread} size="small" style={{ flexShrink: 0 }} />
                  ) : (
                    <span style={{ fontSize: 10.5, color: t.textSecondary, flexShrink: 0 }}>
                      {fmtRoomTime(row.room.last_ts)}
                    </span>
                  )}
                  <MessageIcon size={11} style={{ color: t.textSecondary, flexShrink: 0 }} />
                </div>
              );
            })}
          </div>
        ))}
      </div>
    );

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", minHeight: 0 }}>
      {header}
      {inviteEl}
      {body}
      <div
        style={{
          flexShrink: 0,
          borderTop: `1px solid ${t.border}`,
          padding: "5px 10px",
          fontSize: 10,
          color: t.textSecondary,
          lineHeight: 1.5,
        }}
      >
        {tr("按项目/团队归属过滤：未归属房间不展示")}
        {filteredCount > 0 ? ` · ${tr("已隐藏 {n} 个来源未知房间", { n: filteredCount })}` : ""}
      </div>
    </div>
  );
}
