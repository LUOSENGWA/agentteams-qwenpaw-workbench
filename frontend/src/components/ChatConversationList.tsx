// col1「聊天」tab：dashboard 风格会话列表（beta9.544）。
//
// 用户要求（beta9.544）：不再把「团队 / DM」作用域列表塞在项目列表上方——
// col1 顶部改为「项目 | 聊天」连排 tab；聊天 tab 内是传统 dashboard 式会话
// 列表（头像 + 名称 + 最近一条消息 + 时间/未读），点会话直接打开该房间。
//
// 数据与归属口径复用 TeamRoomsPanel：rooms（agentteams-matrix /rooms 正源）
// → attributeRooms（项目/团队写入端归属索引）→ filterAttributableRooms
// （来源未知不展示）→ groupTeamLevelRooms（团队级群/DM 按团队分组）。

import type * as ReactNS from "react";

import type { TeamRoom, WorkflowEvent, WorkerTreeTeam } from "../api";
import { useT } from "../i18n";
import { useThemeColors } from "../theme";
import { MessageIcon, SearchIcon } from "./icons";
import {
  attributeRooms,
  buildProjectRoomIndex,
  buildTeamRoomIndex,
  filterAttributableRooms,
  groupTeamLevelRooms,
  type AttributedRoom,
} from "../lib/roomAttribution";
import { roomDisplayName } from "../lib/projectRooms";

const host = window.QwenPaw.host;
const React = host.React;
const antd = host.antd;

export interface ChatConversationListProps {
  /** 全量已加入房间（正源 = agentteams-matrix /rooms）。 */
  rooms: TeamRoom[];
  /** 项目快照（项目↔房间权威归属索引）。 */
  projects: WorkflowEvent[];
  /** 团队结构（团队↔房间/Worker MXID 归属索引）。 */
  teams: WorkerTreeTeam[];
  onOpenRoom: (roomId: string) => void;
}

function fmtConversationTime(ts?: number): string {
  if (!ts || !Number.isFinite(ts)) return "";
  const d = new Date(ts);
  const now = new Date();
  const hm =
    String(d.getHours()).padStart(2, "0") +
    ":" +
    String(d.getMinutes()).padStart(2, "0");
  return d.toDateString() === now.toDateString()
    ? hm
    : d.getMonth() + 1 + "/" + d.getDate();
}

/** 会话头像字符：取展示名首个可见字符（中英文/数字），空则回退 #。 */
function avatarLetter(name: string): string {
  const s = String(name || "").trim();
  if (!s) return "#";
  const first = Array.from(s)[0];
  return /[a-zA-Z0-9]/.test(first) ? first.toUpperCase() : first;
}

export function ChatConversationList(props: ChatConversationListProps) {
  const { rooms, projects, teams, onOpenRoom } = props;
  const t = useThemeColors();
  const tr = useT();
  const [query, setQuery] = React.useState("");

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

  const classLabel = React.useCallback(
    (row: AttributedRoom): string => {
      if (row.className === "dm") return tr("DM");
      if (row.className === "group") return tr("群");
      return tr("团队");
    },
    [tr],
  );

  const groups = React.useMemo(() => {
    const needle = query.trim().toLowerCase();
    const match = (row: AttributedRoom): boolean => {
      if (!needle) return true;
      const name = roomDisplayName(row.className, row.room.name) || row.room.name || "";
      return (
        name.toLowerCase().includes(needle) ||
        String(row.teamName || "").toLowerCase().includes(needle) ||
        String(row.room.last_body || "").toLowerCase().includes(needle)
      );
    };
    return groupTeamLevelRooms(attributable)
      .map((g) => ({ ...g, rooms: g.rooms.filter(match) }))
      .filter((g) => g.rooms.length > 0)
      .map((g) => ({
        ...g,
        rooms: [...g.rooms].sort(
          (a, b) =>
            (b.room.last_ts || 0) - (a.room.last_ts || 0) ||
            a.room.name.localeCompare(b.room.name),
        ),
      }));
  }, [attributable, query]);

  const total = groups.reduce((n, g) => n + g.rooms.length, 0);

  return (
    <div
      data-testid="chat-conversation-list"
      style={{
        flex: 1,
        minHeight: 0,
        display: "flex",
        flexDirection: "column",
      }}
    >
      <div style={{ padding: "4px 10px 2px", flexShrink: 0 }}>
        <antd.Input
          size="small"
          allowClear
          aria-label={tr("搜索会话")}
          prefix={<SearchIcon size={12} style={{ color: t.textSecondary }} />}
          placeholder={tr("搜索会话")}
          value={query}
          onChange={(e: { target: { value: string } }) => setQuery(e.target.value)}
        />
      </div>
      {total === 0 ? (
        <div style={{ padding: "20px 12px", textAlign: "center" }}>
          <antd.Empty
            image={antd.Empty.PRESENTED_IMAGE_SIMPLE}
            description={
              <span style={{ fontSize: 12, color: t.textSecondary }}>
                {query.trim()
                  ? tr("没有匹配的会话")
                  : tr("暂无会话——团队群 / DM 出现后显示")}
              </span>
            }
            style={{ margin: 0 }}
          />
        </div>
      ) : (
        <div
          style={{
            flex: 1,
            minHeight: 0,
            overflowY: "auto",
            padding: "2px 6px 8px",
          }}
        >
          {groups.map((g) => (
            <div key={g.teamName} style={{ marginBottom: 6 }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 4,
                  padding: "5px 6px 2px",
                  fontSize: 11,
                  fontWeight: 700,
                  color: t.textSecondary,
                }}
              >
                <span>{tr("团队 · {team}", { team: g.teamName })}</span>
                <span style={{ fontWeight: 400 }}>({g.rooms.length})</span>
              </div>
              {g.rooms.map((row) => {
                const displayName =
                  roomDisplayName(row.className, row.room.name) || row.room.name;
                return (
                  <div
                    key={row.room.room_id}
                    data-testid={"chat-conversation-" + row.room.room_id}
                    role="button"
                    tabIndex={0}
                    onClick={() => onOpenRoom(row.room.room_id)}
                    onKeyDown={(e: ReactNS.KeyboardEvent) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onOpenRoom(row.room.room_id);
                      }
                    }}
                    title={displayName}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      padding: "6px 8px",
                      borderRadius: 8,
                      cursor: "pointer",
                    }}
                  >
                    <div
                      aria-hidden="true"
                      style={{
                        width: 30,
                        height: 30,
                        borderRadius: 15,
                        background: t.accentBg,
                        color: t.text,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: 12,
                        fontWeight: 600,
                        flexShrink: 0,
                      }}
                    >
                      {avatarLetter(displayName)}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 5,
                          minWidth: 0,
                        }}
                      >
                        <span
                          style={{
                            fontSize: 12.5,
                            fontWeight: 600,
                            color: t.text,
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {displayName}
                        </span>
                        <span
                          style={{
                            fontSize: 10,
                            color: t.textSecondary,
                            flexShrink: 0,
                          }}
                        >
                          {classLabel(row)}
                        </span>
                      </div>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 4,
                          fontSize: 11,
                          color: t.textSecondary,
                          minWidth: 0,
                        }}
                      >
                        <MessageIcon
                          size={10}
                          style={{ color: t.textSecondary, flexShrink: 0 }}
                        />
                        <span
                          style={{
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {row.room.last_body || tr("暂无消息")}
                        </span>
                      </div>
                    </div>
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "flex-end",
                        gap: 2,
                        flexShrink: 0,
                      }}
                    >
                      <span style={{ fontSize: 10, color: t.textSecondary }}>
                        {fmtConversationTime(row.room.last_ts)}
                      </span>
                      {row.room.unread && row.room.unread > 0 ? (
                        <antd.Badge count={row.room.unread} size="small" />
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
