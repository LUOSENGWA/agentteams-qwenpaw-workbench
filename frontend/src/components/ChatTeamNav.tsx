// col1「聊天」tab：团队分组（可折叠）→ 每个团队下是 Worker 卡片（含 Leader）。
// 选中团队 / Worker 后由 col2（ChatScopeRooms）列出对应房间，再点房间进右侧聊天。
import type { TeamRoom, WorkerSpawnGroup, WorkerTreeTeam, WorkflowEvent } from "../api";
import { useT } from "../i18n";
import { useThemeColors } from "../theme";
import {
  notifyTeamAvatarChanged,
  notifyWorkerAvatarChanged,
  useSharedTeamAvatar,
  useSharedWorkerAvatar,
} from "../useWorkerAvatar";
import { avatarLetter } from "../lib/avatarLetter";
import WorkerAvatarEditor from "../manage/WorkerAvatarEditor";
import { PictureIcon, SearchIcon } from "./icons";
import {
  attributeRooms,
  buildProjectRoomIndex,
  buildTeamRoomIndex,
} from "../lib/roomAttribution";

const host = window.QwenPaw.host;
const React = host.React;
const antd = host.antd;

/** 聊天页作用域：团队（不含 worker）或某团队下的 Worker。 */
export interface ChatScope {
  team: string;
  /** Worker 显示名（workerName || worker_name）；省略 = 团队作用域。 */
  worker?: string;
}

export interface ChatTeamNavProps {
  teams: WorkerTreeTeam[];
  rooms: TeamRoom[];
  /** 项目快照（房间归属索引；团队房间数 = 归属到该团队的房间数）。 */
  projects: WorkflowEvent[];
  scope: ChatScope | null;
  onSelect: (scope: ChatScope) => void;
  /** L1 admin or an L2 human: show the per-team "change avatar" entry (the
   * Controller still enforces per-team ownership on the write). */
  canEditAvatars?: boolean;
}

export function workerDisplayName(worker: WorkerSpawnGroup): string {
  return String(worker.workerName || worker.worker_name || "").trim();
}

function roleLabel(role: WorkerSpawnGroup["role"], tr: (k: string) => string): string {
  if (role === "leader") return tr("Leader");
  if (role === "critic") return tr("Critic");
  return tr("Worker");
}

function WorkerCard(props: {
  teamName: string;
  worker: WorkerSpawnGroup;
  active: boolean;
  onSelect: (scope: ChatScope) => void;
  canEditAvatar?: boolean;
  onEditAvatar?: (name: string) => void;
}) {
  const { teamName, worker, active, onSelect, canEditAvatar, onEditAvatar } = props;
  const t = useThemeColors();
  const tr = useT();
  const name = workerDisplayName(worker);
  const shared = useSharedWorkerAvatar(name);
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 2 }}>
    <button
      type="button"
      data-testid={"chat-team-worker-" + name}
      aria-pressed={active}
      onClick={() => onSelect({ team: teamName, worker: name })}
      title={name}
      style={{
        display: "flex",
        alignItems: "center",
        gap: 8,
        flex: 1,
        minWidth: 0,
        padding: "5px 8px 5px 22px",
        border: "none",
        borderRadius: 8,
        background: active ? t.accentBg : "transparent",
        color: t.text,
        cursor: "pointer",
        textAlign: "left",
      }}
    >
      <span
        aria-hidden="true"
        style={{
          width: 26,
          height: 26,
          borderRadius: 13,
          background: t.accentBg,
          color: t.text,
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: 11,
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
          avatarLetter(name)
        )}
      </span>
      <span
        style={{
          flex: 1,
          minWidth: 0,
          fontSize: 12.5,
          fontWeight: active ? 700 : 500,
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
        }}
      >
        {name}
      </span>
      <span style={{ fontSize: 10, color: t.textSecondary, flexShrink: 0 }}>
        {roleLabel(worker.role, tr)}
        {worker.is_self ? " · " + tr("我") : ""}
      </span>
    </button>
    {canEditAvatar && onEditAvatar ? (
      <button
        type="button"
        title={tr("更换 Worker 头像")}
        aria-label={tr("更换 Worker 头像")}
        data-testid={"chat-worker-avatar-edit-" + name}
        onClick={() => onEditAvatar(name)}
        style={{
          width: 24,
          height: 24,
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          border: "none",
          background: "transparent",
          color: t.textSecondary,
          borderRadius: 6,
          cursor: "pointer",
          flexShrink: 0,
        }}
      >
        <PictureIcon size={12} />
      </button>
    ) : null}
    </div>
  );
}

/** Team 头像（Controller 共享存储）；未设置回退 Leader 的 Worker 头像，再回落团队名首字母。 */
function TeamAvatar({ name, leaderName }: { name: string; leaderName?: string }) {
  const t = useThemeColors();
  const shared = useSharedTeamAvatar(name);
  const leader = useSharedWorkerAvatar(leaderName);
  const src = shared || leader;
  return (
    <span
      aria-hidden="true"
      style={{
        width: 22,
        height: 22,
        borderRadius: 11,
        background: t.accentBg,
        color: t.text,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: 10,
        fontWeight: 700,
        flexShrink: 0,
        overflow: "hidden",
      }}
    >
      {src ? (
        <img
          src={src}
          alt=""
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
        />
      ) : (
        avatarLetter(name)
      )}
    </span>
  );
}

export function ChatTeamNav(props: ChatTeamNavProps) {
  const { teams, rooms, projects, scope, onSelect, canEditAvatars } = props;
  const t = useThemeColors();
  const tr = useT();
  const [query, setQuery] = React.useState("");
  const [expanded, setExpanded] = React.useState<Record<string, boolean>>(() =>
    scope?.team ? { [scope.team]: true } : {},
  );
  const [avatarTeam, setAvatarTeam] = React.useState<string | null>(null);
  const [avatarWorker, setAvatarWorker] = React.useState<string | null>(null);

  const projectIndex = React.useMemo(
    () => buildProjectRoomIndex(projects),
    [projects],
  );
  const teamIndex = React.useMemo(() => buildTeamRoomIndex(teams), [teams]);
  const attributed = React.useMemo(
    () => attributeRooms(rooms, projectIndex, teamIndex),
    [rooms, projectIndex, teamIndex],
  );

  const teamRows = React.useMemo(() => {
    const byName = new Map<string, WorkerTreeTeam>();
    for (const team of teams || []) {
      if (team.team_name) byName.set(team.team_name, team);
    }
    for (const row of attributed) {
      if (row.teamName && !byName.has(row.teamName)) {
        byName.set(row.teamName, { team_name: row.teamName, workers: [] });
      }
    }
    // 计数 = 项目外（团队级/DM）会话数：项目房间归 Projects tab。
    const counts = new Map<string, number>();
    for (const row of attributed) {
      if (row.teamName && !row.owner) counts.set(row.teamName, (counts.get(row.teamName) || 0) + 1);
    }
    return Array.from(byName.values())
      .map((team) => ({ team, count: counts.get(team.team_name) || 0 }))
      .sort((a, b) => a.team.team_name.localeCompare(b.team.team_name));
  }, [teams, attributed]);

  const needle = query.trim().toLowerCase();
  const visible = teamRows.filter(({ team, count }) => {
    const teamMatch = !needle || team.team_name.toLowerCase().includes(needle);
    const workers = team.workers || [];
    const workerMatch =
      !!needle &&
      workers.some((w) => workerDisplayName(w).toLowerCase().includes(needle));
    return teamMatch || workerMatch || (!!needle && String(count).includes(needle) && false);
  });

  return (
    <div
      data-testid="chat-team-nav"
      style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}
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
      {visible.length === 0 ? (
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
          style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: "2px 6px 8px" }}
        >
          {visible.map(({ team, count }) => {
            const name = team.team_name;
            const isOpen = !!needle || (expanded[name] ?? false);
            const teamActive = scope?.team === name && !scope?.worker;
            const workers = [...(team.workers || [])].sort((a, b) => {
              if (a.role === "leader" && b.role !== "leader") return -1;
              if (b.role === "leader" && a.role !== "leader") return 1;
              return workerDisplayName(a).localeCompare(workerDisplayName(b));
            });
            const leader = workers.find((w) => w.role === "leader");
            return (
              <div key={name} style={{ marginBottom: 6 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 2 }}>

                <button
                  type="button"
                  data-testid={"chat-team-group-" + name}
                  aria-expanded={isOpen}
                  aria-pressed={teamActive}
                  onClick={() => {
                    setExpanded((prev) => ({ ...prev, [name]: !isOpen }));
                    onSelect({ team: name });
                  }}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 4,
                    flex: 1,
                    minWidth: 0,
                    padding: "5px 6px",
                    border: "none",
                    borderRadius: 8,
                    background: teamActive ? t.accentBg : "transparent",
                    color: t.textSecondary,
                    fontSize: 11,
                    fontWeight: 700,
                    cursor: "pointer",
                    textAlign: "left",
                  }}
                >
                  <span aria-hidden="true">{isOpen ? "▾" : "▸"}</span>
                  <TeamAvatar name={name} leaderName={leader ? workerDisplayName(leader) : undefined} />
                  <span
                    style={{
                      flex: 1,
                      minWidth: 0,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {name}
                  </span>
                  <span style={{ fontWeight: 400 }}>({count})</span>
                </button>
                  {canEditAvatars && name !== "未分组" ? (
                    <button
                      type="button"
                      title={tr("更换团队头像")}
                      aria-label={tr("更换团队头像")}
                      data-testid={"chat-team-avatar-edit-" + name}
                      onClick={() => setAvatarTeam(name)}
                      style={{
                        width: 24,
                        height: 24,
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        border: "none",
                        background: "transparent",
                        color: t.textSecondary,
                        borderRadius: 6,
                        cursor: "pointer",
                        flexShrink: 0,
                      }}
                    >
                      <PictureIcon size={12} />
                    </button>
                  ) : null}
                </div>
                {isOpen ? (
                  <div>
                    {workers.map((w) => (
                      <WorkerCard
                        key={workerDisplayName(w)}
                        teamName={name}
                        worker={w}
                        active={
                          scope?.team === name &&
                          scope?.worker === workerDisplayName(w)
                        }
                        onSelect={onSelect}
                        canEditAvatar={canEditAvatars}
                        onEditAvatar={setAvatarWorker}
                      />
                    ))}
                    {workers.length === 0 ? (
                      <div
                        style={{
                          padding: "3px 8px 3px 22px",
                          fontSize: 11,
                          color: t.textSecondary,
                        }}
                      >
                        {tr("暂无 Worker")}
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
      {avatarTeam ? (
        <WorkerAvatarEditor
          key={avatarTeam}
          teamName={avatarTeam}
          displayName={avatarTeam}
          onClose={() => setAvatarTeam(null)}
          onSaved={() => notifyTeamAvatarChanged(avatarTeam)}
        />
      ) : null}
      {avatarWorker ? (
        <WorkerAvatarEditor
          key={avatarWorker}
          workerName={avatarWorker}
          displayName={avatarWorker}
          onClose={() => setAvatarWorker(null)}
          onSaved={() => notifyWorkerAvatarChanged(avatarWorker)}
        />
      ) : null}
    </div>
  );
}
