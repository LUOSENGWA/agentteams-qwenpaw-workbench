// 项目页左栏 col2（0.5.1-beta1.5「项目→群」两级结构，布局权威 = 20261117 草图）：
// 选中项目后的群/会话列表——权威数据源 GET /api/v1/projects/{id}/rooms
// （ProjectRoomsResponse：kind=project/source/task）> 端点未部署时快照派生
// （deriveProjectRooms，来源仍是写入端字段，非名称推断）。
// 显示 = 归类分级段（项目主群/任务房/来源房，段头带数量——分级序与展示
// 语义见 lib/projectRooms 的 PROJECT_ROOM_KIND_ORDER）+ 人类房间名 + 最后消息
// 时间 + 未读徽标（kind 由行内标签升级为段分区，行内不再重复标注）；
// 任务房显示任务标题（无 TASK：前缀/短 id），名称自动换行，归属行不显示 team ULID。
// 全/群/私过滤与排序同 TeamOverview 判据（群 = member_count>2）；
// 项目无房间 → 空态（不回退旧全量会话列表——beta1.4 单栏结构的回归面）。
import { type ProjectRoomsResponse, type TaskDetail, type TeamRoom, type WorkflowEvent } from "../api";
import { useT } from "../i18n";
import { useThemeColors } from "../theme";
import {
  deriveProjectRooms,
  normalizeRoomId,
  partitionProjectRoomsByKind,
  roomDisplayName,
} from "../lib/projectRooms";
import { taskDisplayTitle } from "../lib/workflowTasks.ts";
import { MessageIcon } from "./icons";
import { PRIMARY } from "./RoomChatShared";
import { useRoomJoin } from "./useRoomJoin";

const host = window.QwenPaw.host;
const React = host.React;
const antd = host.antd;

function fmtRoomTime(ts?: number): string {
  if (!ts || !Number.isFinite(ts)) return "";
  const d = new Date(ts);
  const now = new Date();
  const hm =
    String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
  return d.toDateString() === now.toDateString()
    ? hm
    : d.getMonth() + 1 + "/" + d.getDate() + " " + hm;
}

type RoomCat = "all" | "group" | "dm";
type RoomSort = "recent" | "name";

/** 权威 rooms（snake_case）与快照派生（ProjectRoomRef）的统一行源。 */
type RoomRef = {
  roomId: string;
  kind: string;
  taskId?: string;
  title?: string;
};

interface RoomRow {
  roomId: string;
  kind: string;
  taskId?: string;
  name: string;
  lastTs: number;
  unread: number;
  memberCount: number;
  joined: boolean;
}

export interface ProjectRoomsColumnProps {
  /** 选中项目（提供标题 + 快照派生 fallback 源）。 */
  project: WorkflowEvent;
  rooms: TeamRoom[];
  /** 权威 /rooms 数据：undefined = 尚未取；null = 端点未部署（404）；对象 = 权威。 */
  data: ProjectRoomsResponse | null | undefined;
  onOpenRoom: (roomId: string) => void;
  /** beta9.28：未加入房间的显式 Join 动作（Matrix join → 打开；失败行内给原因）。 */
  onJoinRoom: (roomId: string) => Promise<void>;
  /** 返回（取消选中项目 → 团队级房间列表 / 窄屏返回项目列表）。 */
  onBackToAll: () => void;
}

export function ProjectRoomsColumn({
  project,
  rooms,
  data,
  onOpenRoom,
  onJoinRoom,
  onBackToAll,
}: ProjectRoomsColumnProps) {
  const t = useThemeColors();
  const tr = useT();
  const joinState = useRoomJoin(onJoinRoom);
  const [cat, setCat] = React.useState<RoomCat>("all");
  const [sort, setSort] = React.useState<RoomSort>("recent");

  const roomByNorm = React.useMemo(() => {
    const m = new Map<string, TeamRoom>();
    for (const r of rooms) {
      const k = normalizeRoomId(r.room_id);
      if (k && !m.has(k)) m.set(k, r);
    }
    return m;
  }, [rooms]);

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

  const allRows = React.useMemo<RoomRow[]>(() => {
    const refs: RoomRef[] = data
      ? data.rooms.map((r) => ({
          roomId: r.room_id,
          kind: r.kind,
          ...(r.task_id ? { taskId: r.task_id } : {}),
          ...(r.title ? { title: r.title } : {}),
        }))
      : deriveProjectRooms({
          projectRoomId: project.projectRoomId,
          sourceRoomId: project.room_id,
          taskRooms: (project.taskDetails ?? []).map((td) => ({
            taskId: td.task_id,
            roomId: td.room_id,
          })),
          title: project.title,
        });
    return refs.map((room) => {
      const cached = roomByNorm.get(normalizeRoomId(room.roomId));
      const task =
        room.kind === "task"
          ? taskByKey.get(normalizeRoomId(room.taskId || "")) ||
            taskByKey.get(normalizeRoomId(room.roomId))
          : undefined;
      const rawName = cached?.name || room.title || "";
      const name = roomDisplayName(
        room.kind,
        rawName,
        task ? taskDisplayTitle(task) : "",
      );
      return {
        roomId: room.roomId,
        kind: room.kind,
        ...(room.taskId ? { taskId: room.taskId } : {}),
        name,
        lastTs: cached?.last_ts ?? 0,
        unread: cached?.unread ?? 0,
        memberCount: cached?.member_count ?? 0,
        joined: !!cached,
      };
    });
  }, [data, roomByNorm, taskByKey, project]);

  // beta9.28 分类修正：成员数未知（未加入房间 member_count=0）不按私聊算
  //——此前 <=2 的判定把未加入的项目群/任务房全归进「私聊」（DM（3）误导），
  //现在只有已知 1–2 人的房间才是私聊，其余（含未知）归群聊。
  const isDirectDmRow = (r: RoomRow): boolean =>
    r.memberCount > 0 && r.memberCount <= 2;
  const visible = React.useMemo(() => {
    const arr = allRows.filter((r) =>
      cat === "all" ? true : cat === "group" ? !isDirectDmRow(r) : isDirectDmRow(r),
    );
    arr.sort((a, b) =>
      sort === "name" ? a.name.localeCompare(b.name) : (b.lastTs || 0) - (a.lastTs || 0),
    );
    return arr;
  }, [allRows, cat, sort]);

  // 归类分级：按 kind 把可见行分成段（项目主群 → 任务房 → 来源房，分级序
  // 与展示语义见 lib/projectRooms 的 PROJECT_ROOM_KIND_ORDER 注释）。kind
  // 从行内小标签升级为段分区（归类分级的载体），段头展示 kind + 数量；
  // 段内保持 roomSort 排序（recent/name 由 visible 负责，此处不重排）。
  const sections = React.useMemo(
    () => partitionProjectRoomsByKind(visible),
    [visible],
  );

  const kindCountLabel = (kind: string, n: number): string =>
    kind === "project"
      ? tr("项目群（{n}）", { n })
      : kind === "source"
        ? tr("来源房（{n}）", { n })
        : tr("任务房（{n}）", { n });

  const header = (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 6,
        padding: "8px 10px 4px",
        flexShrink: 0,
      }}
    >
      <button
        type="button"
        onClick={onBackToAll}
        title={tr("取消选中项目")}
        style={{
          border: "none",
          background: "transparent",
          color: t.textSecondary,
          cursor: "pointer",
          fontSize: 13,
          padding: "0 2px",
          lineHeight: "18px",
        }}
      >
        ‹
      </button>
      <antd.Typography.Text
        style={{ flex: 1, minWidth: 0, fontSize: 12, color: t.textSecondary }}
        ellipsis={{ tooltip: project.title && project.title !== project.runId ? project.title : tr("未命名项目") }}
      >
        {tr("项目房间（{n}）", { n: allRows.length })}
      </antd.Typography.Text>
    </div>
  );

  const catCounts = React.useMemo(
    () => ({
      all: allRows.length,
      group: allRows.filter((r) => !isDirectDmRow(r)).length,
      dm: allRows.filter((r) => isDirectDmRow(r)).length,
    }),
    [allRows],
  );
  // beta9.28：窄栏（col2 ~270px）下 antd.Segmented block 会把分类标签截成
  // "Groups…"——改为可换行的轻量 pill 按钮（分类 + 计数），排序留在右侧。
  const catBtn = (key: RoomCat, label: string) => (
    <button
      key={key}
      type="button"
      onClick={() => setCat(key)}
      style={{
        border: "none",
        background:
          cat === key
            ? "color-mix(in srgb, var(--app-accent, #FF7F16) 12%, transparent)"
            : "transparent",
        color: cat === key ? PRIMARY : t.textSecondary,
        fontWeight: cat === key ? 700 : 400,
        fontSize: 11,
        padding: "2px 7px",
        borderRadius: 9,
        cursor: "pointer",
        whiteSpace: "nowrap",
      }}
    >
      {label}
    </button>
  );
  const filters = (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 2,
        padding: "0 10px 4px",
        flexShrink: 0,
        flexWrap: "wrap",
        rowGap: 2,
      }}
    >
      {catBtn("all", tr("全部（{n}）", { n: catCounts.all }))}
      {catBtn("group", tr("群聊（{n}）", { n: catCounts.group }))}
      {catBtn("dm", tr("私聊（{n}）", { n: catCounts.dm }))}
      <div style={{ flex: 1 }} />
      <antd.Segmented
        size="small"
        value={sort}
        onChange={(v: string | number) => setSort(v as RoomSort)}
        options={[
          { label: tr("时间 ↓"), value: "recent" },
          { label: tr("名称 A-Z"), value: "name" },
        ]}
      />
    </div>
  );

  const body =
    data === undefined ? (
      <div style={{ padding: 10, display: "flex", justifyContent: "center" }}>
        <antd.Spin size="small" />
      </div>
    ) : visible.length === 0 ? (
      <div style={{ padding: "14px 10px", fontSize: 12, color: t.textSecondary, lineHeight: 1.7 }}>
        <div>{tr("尚未登记房间")}</div>
        <div style={{ fontSize: 11 }}>
          {tr("该项目尚未登记房间——项目群/任务房创建后会出现在这里")}
        </div>
        {data === null ? (
          <div style={{ fontSize: 10, marginTop: 4 }}>
            {tr("房间为快照派生（rooms 端点未部署）")}
          </div>
        ) : null}
      </div>
    ) : (
      <div style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: "0 6px 8px" }}>
        {sections.map((sec, i) => (
          <div key={sec.kind} style={{ marginTop: i > 0 ? 8 : 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 4, padding: "2px 6px 4px" }}>
              <span style={{ fontSize: 11, fontWeight: 700, color: t.textSecondary }}>
                {kindCountLabel(sec.kind, sec.rooms.length)}
              </span>
            </div>
            {sec.rooms.map((r) => {
              const directDm = r.memberCount > 0 && r.memberCount <= 2;
              const joinErr = joinState.errors[r.roomId];
              const joining = joinState.joiningId === r.roomId;
              const rowName = r.name || (r.kind === "task" ? tr("未命名任务") : tr("未命名群"));
              const projectName =
                project.title && project.title !== project.runId
                  ? project.title
                  : tr("未命名项目");
              return (
                <div
                  key={r.roomId}
                  // beta9.28：行恒可操作——已加入 = 打开聊天；未加入 = 显式加入
                  //（Matrix join 成功即打开；失败原因落行内，不留死行）。
                  onClick={() => {
                    if (r.joined) onOpenRoom(r.roomId);
                    else joinState.join(r.roomId);
                  }}
                  title={
                    r.joined
                      ? rowName
                      : tr("未加入——点击加入后打开聊天")
                  }
                  style={{
                    display: "flex",
                    alignItems: "flex-start",
                    gap: 6,
                    padding: "5px 6px",
                    borderRadius: 6,
                    cursor: "pointer",
                    opacity: r.joined ? 1 : 0.85,
                  }}
                >
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: "flex", alignItems: "flex-start", gap: 4, minWidth: 0 }}>
                      <div
                        style={{
                          flex: 1,
                          minWidth: 0,
                          fontSize: 13,
                          color: t.text,
                          lineHeight: "18px",
                          overflowWrap: "anywhere",
                          wordBreak: "break-word",
                        }}
                      >
                        {rowName}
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
                    <div
                      style={{
                        fontSize: 10,
                        lineHeight: "14px",
                        color: t.textSecondary,
                        overflowWrap: "anywhere",
                      }}
                    >
                      {tr("归属：{project}", { project: projectName })}
                    </div>
                    {joinErr ? (
                      <div style={{ fontSize: 10, color: "#f5222d", lineHeight: 1.4 }}>
                        {tr("加入失败：{e}", { e: joinErr })}
                      </div>
                    ) : null}
                  </div>
                  {!r.joined ? (
                    <antd.Button
                      type="link"
                      size="small"
                      loading={joining}
                      style={{ padding: 0, height: 18, fontSize: 11, flexShrink: 0 }}
                      onClick={(e: { stopPropagation: () => void }) => {
                        e.stopPropagation();
                        joinState.join(r.roomId);
                      }}
                    >
                      {tr("加入")}
                    </antd.Button>
                  ) : r.unread > 0 ? (
                    <antd.Badge
                      count={r.unread}
                      size="small"
                      style={{ flexShrink: 0 }}
                    />
                  ) : (
                    <span style={{ fontSize: 11, color: t.textSecondary, flexShrink: 0 }}>
                      {fmtRoomTime(r.lastTs)}
                    </span>
                  )}
                  {r.joined ? (
                    <MessageIcon size={11} style={{ color: t.textSecondary, flexShrink: 0 }} />
                  ) : null}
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
      {filters}
      {body}
    </div>
  );
}
