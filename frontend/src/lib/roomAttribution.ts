// 房间归属与分类（客户端过滤层，正源 = agentteams-matrix 的房间列表）。
//
// 数据面：GET /agentteams-proxy/teams/rooms（agentteams-matrix 插件输出的
// rooms 数组，目前只有 room_id/name/members 等 Matrix 侧字段，没有
// project_id/team_id 归属字段）。工作台侧的归属只能由两条**写入端正源**反推：
//   ① 项目↔房间：workflow 快照的 project_room_id / source_room_id /
//      taskDetails[].room_id（沿用 lib/projectRooms 的权威匹配，不做名称推断）；
//   ② 团队↔房间：teams/structure 的团队/ Worker 个人房间 room_id，以及
//      房间成员 MXID 与团队 Worker MXID 的交集。
//
// 两条正源都命中不了 = 来源未知（unattributed）——本模块显式标记，
// UI 层过滤不渲染（用户要求：不能把 agentteams-matrix 全量房间直接摊开）。
// 后续可改造 agentteams-matrix：/rooms 响应直接携带 project_id/team_id，
// 届时本客户端过滤层可退化为纯校验（本任务不做该插件改造）。
//
// 纯函数模块（node --test 直跑，见 frontend/tests/room-attribution.test.mts）。

import type { TeamRoom, WorkflowEvent, WorkerTreeTeam } from "../api";
import {
  authoritativeRoomIds,
  normalizeRoomId,
  type ProjectRoomRef,
} from "./projectRooms.ts";

/** 写入端权威房间类别（项目群 / 任务房 / 源房）。 */
export type ProjectRoomKind = ProjectRoomRef["kind"];

/** 展示分类：项目群 / 任务房 / 源房 / DM（群）/ DM（私聊）。
 *  - project/task/source 来自写入端权威字段；
 *  - group = 无项目归属的多人会话（群）；
 *  - dm    = 无项目归属的双人会话（私聊）。 */
export type RoomClass = ProjectRoomKind | "group" | "dm";

/** 项目归属（命中写入端项目房间字段时）。 */
export interface ProjectRoomOwner {
  runId: string;
  title: string;
  teamId?: string;
  kind: ProjectRoomKind;
}

/** 项目房间索引（逐项目预计算，避免 rooms × events 重复派生）。 */
export interface ProjectRoomIndexEntry {
  runId: string;
  title: string;
  teamId?: string;
  /** 归一化后的权威房间 id 集合。 */
  ids: string[];
  /** 归一化 room id → 写入端类别。 */
  kindById: Record<string, ProjectRoomKind>;
}

/** 团队房间索引（团队房 + Worker 个人房 + Worker MXID 集合）。 */
export interface TeamRoomIndexEntry {
  teamName: string;
  /** 归一化后的团队房/Worker 个人房 id。 */
  ids: string[];
  /** 该团队 Worker 的 MXID（房间成员交集 → 团队归属）。 */
  memberMxids: string[];
}

/** 归属结果（一个房间一条；未归属行同样保留，便于调用方统计/标记）。 */
export interface AttributedRoom {
  room: TeamRoom;
  /** 项目归属；null = 未关联任何项目。 */
  owner: ProjectRoomOwner | null;
  /** 团队归属；null = 未关联任何团队。 */
  teamName: string | null;
  /** 展示分类。 */
  className: RoomClass;
  /** 双人会话（私聊/DM）；成员数未知（未加入房间）按非私聊处理。 */
  isDirectDm: boolean;
  /** 来源未知：项目/团队都归不上——内部标记，UI 过滤不渲染。 */
  unattributed: boolean;
}

/** 双人会话判定（member_count 已知且 ≤ 2；0/未知 = 未知，不误判）。 */
export function isDirectDmCount(memberCount: number | undefined | null): boolean {
  return typeof memberCount === "number" && memberCount > 0 && memberCount <= 2;
}

/** 从 workflow 快照构建项目房间索引（只采用写入端权威字段）。 */
export function buildProjectRoomIndex(
  events: WorkflowEvent[],
): ProjectRoomIndexEntry[] {
  const out: ProjectRoomIndexEntry[] = [];
  for (const ev of events) {
    const ids = authoritativeRoomIds({
      projectRoomId: ev.projectRoomId,
      sourceRoomId: ev.room_id,
      taskRooms: (ev.taskDetails ?? []).map((td) => ({
        taskId: td.task_id,
        roomId: td.room_id,
      })),
    });
    // null = 该项目快照没有任何权威房间字段（旧 Controller / planning 态）
    // → 无法归属，跳过（不做名称推断，保证过滤不误伤）。
    if (!ids || ids.length === 0) continue;
    const kindById: Record<string, ProjectRoomKind> = {};
    const add = (raw: string | undefined, kind: ProjectRoomKind): void => {
      const n = normalizeRoomId(raw);
      if (!n || n in kindById) return;
      kindById[n] = kind;
    };
    add(ev.projectRoomId, "project");
    add(ev.room_id, "source");
    for (const td of ev.taskDetails ?? []) add(td.room_id, "task");
    out.push({
      runId: ev.runId,
      title: ev.title || ev.runId,
      ...(ev.team_id ? { teamId: ev.team_id } : {}),
      ids,
      kindById,
    });
  }
  return out;
}

/** 从团队结构构建团队房间索引。 */
export function buildTeamRoomIndex(
  teams: WorkerTreeTeam[],
): TeamRoomIndexEntry[] {
  const out: TeamRoomIndexEntry[] = [];
  for (const team of teams || []) {
    const teamName = (team.team_name || "").trim();
    if (!teamName) continue;
    const ids: string[] = [];
    const addId = (raw: string | undefined): void => {
      const n = normalizeRoomId(raw);
      if (n && ids.indexOf(n) < 0) ids.push(n);
    };
    addId(team.room_id);
    const memberMxids: string[] = [];
    for (const w of team.workers || []) {
      addId(w.room_id);
      if (w.mxid && memberMxids.indexOf(w.mxid) < 0) memberMxids.push(w.mxid);
    }
    out.push({ teamName, ids, memberMxids });
  }
  return out;
}

/** 单房间归属/分类。 */
export function attributeRoom(
  room: TeamRoom,
  projectIndex: ProjectRoomIndexEntry[],
  teamIndex: TeamRoomIndexEntry[],
): AttributedRoom {
  const norm = normalizeRoomId(room.room_id);
  let owner: ProjectRoomOwner | null = null;
  if (norm) {
    for (const p of projectIndex) {
      if (p.ids.indexOf(norm) < 0) continue;
      owner = {
        runId: p.runId,
        title: p.title,
        ...(p.teamId ? { teamId: p.teamId } : {}),
        kind: p.kindById[norm] || "source",
      };
      break;
    }
  }

  // 团队归属：先房间 id 直连（团队房 / Worker 个人房），再按成员 MXID 交集
  // 取命中最多的团队（一个房间可能有多团队 Worker，取交集最大者）。
  let teamName: string | null = null;
  if (norm) {
    for (const t of teamIndex) {
      if (t.ids.indexOf(norm) >= 0) {
        teamName = t.teamName;
        break;
      }
    }
  }
  if (!teamName) {
    const members = room.members && typeof room.members === "object" ? Object.keys(room.members) : [];
    if (members.length > 0) {
      let best = 0;
      for (const t of teamIndex) {
        let hit = 0;
        for (const m of members) if (t.memberMxids.indexOf(m) >= 0) hit += 1;
        if (hit > best) {
          best = hit;
          teamName = t.teamName;
        }
      }
    }
  }

  const direct = isDirectDmCount(room.member_count);
  const className: RoomClass = owner
    ? owner.kind
    : direct
      ? "dm"
      : "group";
  return {
    room,
    owner,
    teamName,
    className,
    isDirectDm: direct,
    unattributed: !owner && !teamName,
  };
}

/** 批量归属（输入顺序 = rooms 顺序）。 */
export function attributeRooms(
  rooms: TeamRoom[],
  projectIndex: ProjectRoomIndexEntry[],
  teamIndex: TeamRoomIndexEntry[],
): AttributedRoom[] {
  return (rooms || []).map((room) => attributeRoom(room, projectIndex, teamIndex));
}

/** 过滤掉来源未知的房间（用户要求：agentteams-matrix 全量房间不直接展示）。 */
export function filterAttributableRooms(rows: AttributedRoom[]): AttributedRoom[] {
  return (rows || []).filter((r) => !r.unattributed);
}

/** 团队级房间（无项目归属、但有团队归属）按团队分组；team 序按名称，
 * 组内保持输入顺序（排序归调用方）。 */
export function groupTeamLevelRooms(
  rows: AttributedRoom[],
): Array<{ teamName: string; rooms: AttributedRoom[] }> {
  const buckets = new Map<string, AttributedRoom[]>();
  for (const row of rows || []) {
    if (row.owner || !row.teamName) continue;
    const list = buckets.get(row.teamName) || [];
    list.push(row);
    buckets.set(row.teamName, list);
  }
  return Array.from(buckets.keys())
    .sort((a, b) => a.localeCompare(b))
    .map((teamName) => ({ teamName, rooms: buckets.get(teamName)! }));
}
