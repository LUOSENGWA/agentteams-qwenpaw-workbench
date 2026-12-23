// col2（聊天 tab）：按「团队 / Worker」作用域列房间。
// - 团队作用域 = 归属该团队的群（含该团队相关的项目群/任务房）
// - Worker 作用域 = 该 Worker 的房间（成员含其 MXID，或其个人房）
// 点房间 → 右侧聊天（onOpenRoom）。
import type * as ReactNS from "react";

import type { TeamRoom, WorkerTreeTeam, WorkflowEvent } from "../api";
import { useT } from "../i18n";
import { useThemeColors } from "../theme";
import { useSharedWorkerAvatar } from "../useWorkerAvatar";
import { avatarLetter } from "../lib/avatarLetter";
import { MessageIcon } from "./icons";
import {
  attributeRooms,
  buildProjectRoomIndex,
  buildTeamRoomIndex,
  type AttributedRoom,
} from "../lib/roomAttribution";
import { roomDisplayName } from "../lib/projectRooms";
import type { ChatScope } from "./ChatTeamNav";
import { workerDisplayName } from "./ChatTeamNav";

const host = window.QwenPaw.host;
const React = host.React;
const antd = host.antd;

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

export interface ChatScopeRoomsProps {
  scope: ChatScope | null;
  teams: WorkerTreeTeam[];
  rooms: TeamRoom[];
  projects: WorkflowEvent[];
  onOpenRoom: (roomId: string) => void;
  /** 窄屏单窗：返回团队列表（可选）。 */
  onBack?: () => void;
}

function ScopeRoomRow(props: {
  row: AttributedRoom;
  workerName?: string;
  onOpenRoom: (roomId: string) => void;
}) {
  const { row, workerName, onOpenRoom } = props;
  const t = useThemeColors();
  const tr = useT();
  const shared = useSharedWorkerAvatar(workerName);
  const displayName =
    roomDisplayName(row.className, row.room.name) || row.room.name;
  const kind = row.className === "dm" ? tr("DM") : tr("群聊");
  return (
    <div
      data-testid={"chat-scope-room-" + row.room.room_id}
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
          overflow: "hidden",
        }}
      >
        {shared ? (
          <img
            src={shared}
            alt=""
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        ) : (
          avatarLetter(displayName)
        )}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 5, minWidth: 0 }}>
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
          <span style={{ fontSize: 10, color: t.textSecondary, flexShrink: 0 }}>
            {kind}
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
          <MessageIcon size={10} style={{ color: t.textSecondary, flexShrink: 0 }} />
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
}

export function ChatScopeRooms(props: ChatScopeRoomsProps) {
  const { scope, teams, rooms, projects, onOpenRoom, onBack } = props;
  const t = useThemeColors();
  const tr = useT();

  const projectIndex = React.useMemo(
    () => buildProjectRoomIndex(projects),
    [projects],
  );
  const teamIndex = React.useMemo(() => buildTeamRoomIndex(teams), [teams]);
  const attributed = React.useMemo(
    () => attributeRooms(rooms, projectIndex, teamIndex),
    [rooms, projectIndex, teamIndex],
  );

  // mxid -> Worker 显示名（房间头像 / Worker 作用域房间判定共用）。
  const workerByMxid = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const team of teams || []) {
      for (const w of team.workers || []) {
        const name = workerDisplayName(w);
        if (name && w.mxid) map.set(w.mxid, name);
      }
    }
    return map;
  }, [teams]);

  const target = React.useMemo(() => {
    if (!scope?.worker) return null;
    for (const team of teams || []) {
      if (team.team_name !== scope.team) continue;
      for (const w of team.workers || []) {
        if (workerDisplayName(w) === scope.worker) return w;
      }
    }
    return null;
  }, [teams, scope]);

  const rows = React.useMemo(() => {
    if (!scope) return [];
    let matched: AttributedRoom[];
    // Chat 只列「项目外」会话：项目房间/任务房归 Projects tab。
    const outside = attributed.filter((row) => !row.owner);
    if (scope.worker) {
      const mxid = target?.mxid || "";
      const personal = target?.room_id || "";
      matched = outside.filter(
        (row) =>
          (!!personal && row.room.room_id === personal) ||
          (!!mxid && !!row.room.members && mxid in row.room.members),
      );
    } else {
      matched = outside.filter((row) => row.teamName === scope.team);
    }
    return [...matched].sort(
      (a, b) =>
        (b.room.last_ts || 0) - (a.room.last_ts || 0) ||
        a.room.name.localeCompare(b.room.name),
    );
  }, [attributed, scope, target]);

  if (!scope) {
    return (
      <div
        data-testid="chat-scope-rooms"
        style={{
          display: "flex",
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          padding: 16,
          textAlign: "center",
          fontSize: 12,
          color: t.textSecondary,
        }}
      >
        {tr("选择左侧团队或 Worker 查看房间")}
      </div>
    );
  }

  const mxid = target?.mxid || "";
  return (
    <div
      data-testid="chat-scope-rooms"
      style={{ display: "flex", flexDirection: "column", height: "100%", minHeight: 0 }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 6,
          padding: "8px 10px 4px",
          flexShrink: 0,
          fontSize: 12,
          fontWeight: 700,
          color: t.textSecondary,
        }}
      >
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            style={{
              border: "1px solid " + t.border,
              borderRadius: 6,
              background: "transparent",
              color: t.textSecondary,
              fontSize: 11,
              padding: "1px 6px",
              cursor: "pointer",
              flexShrink: 0,
            }}
          >
            {tr("返回")}
          </button>
        ) : null}
        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {scope.worker ? scope.team + " · " + scope.worker : scope.team}
        </span>
        <span style={{ fontWeight: 400 }}>({rows.length})</span>
      </div>
      {rows.length === 0 ? (
        <div style={{ padding: "12px", textAlign: "center", fontSize: 12, color: t.textSecondary }}>
          {scope.worker ? tr("该 Worker 暂无房间") : tr("该团队暂无房间")}
        </div>
      ) : (
        <div style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: "2px 6px 8px" }}>
          {rows.map((row) => {
            // 行头像：优先房间成员里能映射到的 Worker（DM/群里最相关的那位）。
            let rowWorker: string | undefined;
            if (mxid && row.room.members && mxid in row.room.members && scope.worker) {
              rowWorker = scope.worker;
            } else if (row.room.members) {
              for (const m of Object.keys(row.room.members)) {
                const hit = workerByMxid.get(m);
                if (hit) {
                  rowWorker = hit;
                  break;
                }
              }
            }
            return (
              <ScopeRoomRow
                key={row.room.room_id}
                row={row}
                workerName={rowWorker}
                onOpenRoom={onOpenRoom}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
