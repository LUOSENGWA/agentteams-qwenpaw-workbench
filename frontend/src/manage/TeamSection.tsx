/**
 * TeamSection.tsx — 「管理」页团队管理域（P1：列表 + 拓扑）。
 *
 * 栏职责（方案 §4.1）：
 * - mid:   teamView==="list" → 团队列表（一个搜索框同时搜人/团队，
 *          匹配人时行内显「匹配成员」；按人排序 leader 名优先；
 *          「未分组」固定置底且同等管理）；
 *          否则 → 团队拓扑（节点 = 名字+头像+状态灯，细节进右栏；
 *          头部 = 团队名+成员数+团队设置齿轮；齿轮下 = 千锻入口卡）。
 * - right: teamView==="worker" → Worker 详情；
 * teamView==="settings" → 团队设置内联；
 *          列表态右栏留空（用户明确要求）
 * - full:  团队域不用（集群域专属覆盖栏）
 *
 * 头像源：data.rooms（team.room_id → room.members[mxid].avatar_url，
 * mxc 经 useAvatarUrl 的 host.fetch blob 链路；取不到落首字母兜底）。
 * 待决策徽章：data.attentionPendingByRoom（room_id → 条数；
 * 旧 controller 未部署 attention = undefined → 整列不显，诚实降级）。
 */
import type * as ReactNS from "react";

import { useThemeColors } from "../theme";
import { useT } from "../i18n";
import { workerDisplayName } from "../lib/workerDisplayName";
import { httpErrorStatus } from "../api";
import type {
  TeamInfo,
  TeamMember,
  WorkerSpawnGroup,
  WorkerTreeTeam,
} from "../api";
import {
  ensureWorkerReadyWithFallback,
  shouldShowEnsureReady,
} from "../api/domains/lifecycle";
import { useAvatarUrl } from "../useAvatar";
import {
  notifyTeamAvatarChanged,
  useSharedManagerAvatar,
  useSharedTeamAvatar,
  useSharedWorkerAvatar,
} from "../useWorkerAvatar";
import { invalidateTags } from "../requestCache";
import {
  PRIMARY,
  ROLE_BADGE,
  ROLE_COLOR,
  phaseMeta,
} from "../components/WorkerManageShared";
import {
  PictureIcon,
  PlayIcon,
  SearchIcon,
  SettingsIcon,
  TeamIcon,
} from "../components/icons";
import { SessionDot } from "../components/WorkerSessionDot";
import type { WorkerSessionState } from "../workerSessionState";
import MillforgeModal from "../millforge/MillforgeModal";
import MillforgeEntryCard from "./MillforgeEntryCard";
import { useCallerLevel } from "../hooks/useCallerLevel";
import { canControlResources } from "../lib/resourceControl";
import ManagerDetailPane from "./ManagerDetailPane";
import WorkerAvatarEditor from "./WorkerAvatarEditor";
import WorkerDetailPane from "./WorkerDetailPane";
import TeamSettingsPane from "./TeamSettingsPane";
import ResourceCreateModal, { type ResourceCreateKind } from "./ResourceCreateModal";
import DevelopmentSquadLauncher from "../components/DevelopmentSquadLauncher";
import { countSpawnNodes } from "./spawnModel";
import type { ManageSectionProps } from "./types";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;
const antd = host.antd;

/** 后端伪团队名（teams_api.py：无 team 的 Worker 聚合，非 Team CR）。 */
const UNGROUPED = "未分组";
/** 状态摘要口径：休眠 = Sleeping/Stopped；异常 = Failed/Error（PHASE_COLOR 红色集）。 */
const SLEEPING_PHASES = new Set(["Sleeping", "Stopped"]);
const ABNORMAL_PHASES = new Set(["Failed", "Error"]);

/** Worker/Leader 头像（mxc → host.fetch blob；加载中/失败 = 首字母兜底）。 */
function MgAvatar({
  url,
  workerName,
  teamName,
  name,
  icon,
  size = 28,
}: {
  url?: string;
  /** Worker whose shared Controller avatar should take priority over Matrix. */
  workerName?: string;
  /** Team whose shared Controller avatar takes priority over the Worker avatar. */
  teamName?: string;
  name: string;
  icon?: ReactNS.ReactNode;
  size?: number;
}) {
  const teamShared = useSharedTeamAvatar(teamName);
  const shared = useSharedWorkerAvatar(workerName);
  const obj = useAvatarUrl(url);
  return (
    <antd.Avatar
      size={size}
      src={teamShared || shared || obj}
      icon={icon}
      style={{ flexShrink: 0, fontSize: Math.round(size * 0.4) }}
    >
      {name ? name.slice(0, 1) : "?"}
    </antd.Avatar>
  );
}

/** 团队行聚合（排序键 + 状态摘要 + 待决策数）。 */
interface TeamRow {
  key: string;
  name: string;
  team: WorkerTreeTeam;
  leader: WorkerSpawnGroup | null;
  sleeping: number;
  abnormal: number;
  pending: number;
}

function buildTeamRows(
  teams: WorkerTreeTeam[],
  attentionByRoom: Record<string, number> | undefined,
): TeamRow[] {
  const rows: TeamRow[] = teams.map((team) => {
    const name = team.team_name || UNGROUPED;
    const leader = team.workers.find((w) => w.role === "leader") ?? null;
    let sleeping = 0;
    let abnormal = 0;
    for (const w of team.workers) {
      const phase = w.phase || "";
      if (SLEEPING_PHASES.has(phase)) sleeping += 1;
      else if (ABNORMAL_PHASES.has(phase)) abnormal += 1;
    }
    return {
      key: name,
      name,
      team,
      leader,
      sleeping,
      abnormal,
      pending: team.room_id ? attentionByRoom?.[team.room_id] ?? 0 : 0,
    };
  });
  // 按人排序：leader 名优先（无 leader 取首个成员名）；「未分组」固定置底。
  rows.sort((a, b) => {
    const aU = a.name === UNGROUPED ? 1 : 0;
    const bU = b.name === UNGROUPED ? 1 : 0;
    if (aU !== bU) return aU - bU;
    const ka = (
      a.leader?.worker_name ||
      a.team.workers[0]?.worker_name ||
      a.name
    ).toLowerCase();
    const kb = (
      b.leader?.worker_name ||
      b.team.workers[0]?.worker_name ||
      b.name
    ).toLowerCase();
    return ka.localeCompare(kb, "zh");
  });
  return rows;
}

/** 中栏 A：团队列表（方案 §4.1.1）。搜索态由父组件持有（matched 同源）。 */
function TeamListPane({
  rows,
  teams,
  matched,
  roomAvatars,
  query,
  onQueryChange,
  treeLoading,
  treeSource,
  hasToken,
  onOpen,
  canCreate,
  onCreateTeam,
  onCreateWorker,
  activeKey = null,
  standaloneWorkers = [],
  workerSessionByName,
  onOpenWorker,
}: {
  rows: TeamRow[];
  teams: WorkerTreeTeam[];
  /** 搜索命中：row.key → 匹配成员（[] = 团队名命中；无搜索 = 空 Map）。 */
  matched: Map<string, WorkerSpawnGroup[]>;
  roomAvatars: Map<string, TeamMember>;
  query: string;
  onQueryChange: (q: string) => void;
  treeLoading?: boolean;
  treeSource?: string;
  hasToken?: boolean;
  onOpen: (row: TeamRow) => void;
  /** L1 admin token + resource-control permission. */
  canCreate?: boolean;
  onCreateTeam: () => void;
  onCreateWorker: () => void;
  /** 当前选中团队（四栏 L1 列常驻列表的行高亮）。 */
  activeKey?: string | null;
  /** 未归属任何团队的 Worker 名（列表底部折叠行；空 = 不渲染）。 */
  standaloneWorkers?: string[];
  /** worker_name → 会话态（团队行显 leader、独立 Worker 行显自身）。 */
  workerSessionByName?: Record<string, WorkerSessionState>;
  onOpenWorker?: (name: string) => void;
}) {
  const t = useThemeColors();
  const tr = useT();
  const visible = query.trim() ? rows.filter((row) => matched.has(row.key)) : rows;
  const noTeams = teams.length === 0;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8, padding: 4 }}>
      <antd.Input
        allowClear
        prefix={<SearchIcon size={14} />}
        placeholder={tr("搜索团队 / 成员…")}
        value={query}
        onChange={(e: ReactNS.ChangeEvent<HTMLInputElement>) =>
          onQueryChange(e.target.value)
        }
        style={{ borderRadius: 8 }}
        aria-label={tr("搜索团队 / 成员")}
      />
      {canCreate ? (
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          <antd.Button size="small" type="primary" onClick={onCreateTeam}>
            {tr("创建团队")}
          </antd.Button>
          <antd.Button size="small" onClick={onCreateWorker}>
            {tr("新建 Worker")}
          </antd.Button>
        </div>
      ) : null}
      {treeSource === "room-fallback" ? (
        <antd.Alert
          type="warning"
          showIcon
          message={tr("团队数据未接通——以下为房间聚合（群聊），不是真实团队结构")}
        />
      ) : null}
      <antd.Spin spinning={!!treeLoading}>
        {visible.length ? (
          <div style={{ display: "grid", gap: 4 }}>
            {visible.map((row) => {
              const hits = matched.get(row.key);
              const sel = activeKey != null && row.key === activeKey;
              // 团队行指示灯 = leader 的会话态（无 leader / 未派生 → 不渲染）。
              const leaderState = row.leader
                ? workerSessionByName?.[row.leader.worker_name]
                : undefined;
              return (
                <button
                  key={row.key}
                  type="button"
                  onClick={() => onOpen(row)}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    minHeight: 48,
                    padding: "6px 10px",
                    border: sel ? `1px solid ${t.border}` : "1px solid transparent",
                    borderRadius: 8,
                    cursor: "pointer",
                    background: sel ? t.hoverBg : "transparent",
                    textAlign: "left",
                    width: "100%",
                  }}
                  onMouseEnter={(e) => {
                    if (!sel) e.currentTarget.style.background = t.hoverBg;
                  }}
                  onMouseLeave={(e) => {
                    if (!sel) e.currentTarget.style.background = "transparent";
                  }}
                >
                  <MgAvatar
                    url={
                      row.leader?.mxid
                        ? roomAvatars.get(row.leader.mxid)?.avatar_url
                        : undefined
                    }
                    workerName={row.leader?.worker_name}
                    teamName={row.name}
                    name={row.leader ? workerDisplayName(row.leader) : row.name}
                    icon={row.leader ? undefined : <TeamIcon size={14} />}
                    size={30}
                  />
                  <span
                    style={{
                      minWidth: 0,
                      flex: 1,
                      display: "flex",
                      flexDirection: "column",
                      gap: 2,
                    }}
                  >
                    <span
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                        minWidth: 0,
                      }}
                    >
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          minWidth: 0,
                        }}
                      >
                        <span
                          style={{
                            fontWeight: 600,
                            fontSize: 13,
                            color: t.text,
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {tr(row.name)}
                        </span>
                        <SessionDot state={leaderState} />
                      </span>
                      {row.pending > 0 ? (
                        <antd.Tag
                          color="orange"
                          style={{ margin: 0, flexShrink: 0 }}
                        >
                          {tr("待决策")} {row.pending}
                        </antd.Tag>
                      ) : null}
                    </span>
                    <span
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        flexWrap: "wrap",
                        fontSize: 11,
                        color: t.textSecondary,
                        minWidth: 0,
                      }}
                    >
                      <span>
                        {tr("成员")} {row.team.workers.length}
                      </span>
                      {row.sleeping > 0 ? (
                        <antd.Tag color="default" style={{ margin: 0 }}>
                          {tr("休眠")} {row.sleeping}
                        </antd.Tag>
                      ) : null}
                      {row.abnormal > 0 ? (
                        <antd.Tag color="red" style={{ margin: 0 }}>
                          {tr("异常")} {row.abnormal}
                        </antd.Tag>
                      ) : null}
                      {hits && hits.length ? (
                        <span style={{ color: PRIMARY }}>
                          {tr("匹配成员")}：
                          {hits.map((w) => workerDisplayName(w)).join("、")}
                        </span>
                      ) : null}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        ) : noTeams ? (
          <antd.Empty
            image={antd.Empty.PRESENTED_IMAGE_SIMPLE}
            description={tr("暂无团队")}
            style={{ margin: "24px 0" }}
          >
            {canCreate ? (
              <antd.Button size="small" type="primary" onClick={onCreateTeam}>
                {tr("创建团队")}
              </antd.Button>
            ) : !hasToken ? (
              <span style={{ fontSize: 12, color: t.textSecondary }}>
                {tr("加入团队房间后这里显示你的团队结构")}
              </span>
            ) : null}
          </antd.Empty>
        ) : (
          <antd.Empty
            image={antd.Empty.PRESENTED_IMAGE_SIMPLE}
            description={tr("无匹配团队 / 成员")}
            style={{ margin: "24px 0" }}
          />
        )}
      </antd.Spin>
      {standaloneWorkers.length && onOpenWorker ? (
        <StandaloneWorkersRow
          names={standaloneWorkers}
          workerSessionByName={workerSessionByName}
          onOpenWorker={onOpenWorker}
        />
      ) : null}
    </div>
  );
}

/** 列表底部：「未归属团队的 Worker」可折叠行（独立 Worker 可见性；
点开列名字，点名字进 Worker 详情——复用 nav.openWorker，不做新页面）。 */
function StandaloneWorkersRow({
  names,
  workerSessionByName,
  onOpenWorker,
}: {
  names: string[];
  /** worker_name → 会话态（每行名字前显灯；未派生 → 不渲染）。 */
  workerSessionByName?: Record<string, WorkerSessionState>;
  onOpenWorker: (name: string) => void;
}) {
  const t = useThemeColors();
  const tr = useT();
  const [open, setOpen] = React.useState(false);
  return (
    <div style={{ border: `1px dashed ${t.border}`, borderRadius: 8, padding: "6px 10px" }}>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        style={{
          display: "flex",
          alignItems: "center",
          gap: 6,
          width: "100%",
          padding: 0,
          border: "none",
          background: "transparent",
          cursor: "pointer",
          fontSize: 12,
          fontWeight: 600,
          color: t.textSecondary,
          textAlign: "left",
        }}
      >
        {tr("未归属团队的 Worker")}（{names.length}） {open ? "▾" : "▸"}
      </button>
      {open ? (
        <div style={{ display: "grid", gap: 4, marginTop: 6 }}>
          <div style={{ fontSize: 11, color: t.textSecondary }}>
            {tr("独立 Worker——能运行、能被私聊，不参与团队任务；点名字看详情，在团队设置里可加进团队。")}
          </div>
          {names.map((n) => {
            const st = workerSessionByName?.[n];
            return (
              <button
                key={n}
                type="button"
                onClick={() => onOpenWorker(n)}
                style={{
                  display: "flex",
                  alignItems: "center",
                  width: "100%",
                  padding: "4px 8px",
                  border: "1px solid transparent",
                  borderRadius: 6,
                  background: "transparent",
                  cursor: "pointer",
                  fontSize: 12,
                  color: t.text,
                  textAlign: "left",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = t.hoverBg;
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = "transparent";
                }}
              >
                {/* 灯在名字前；灯自带 marginLeft 6 作左缘缩进，名字再留 6px
                    保证灯—名字间距（无 state 时不留空位）。 */}
                <SessionDot state={st} />
                <span
                  style={{
                    marginLeft: st ? 6 : 0,
                    minWidth: 0,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {n}
                </span>
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

/** 中栏：选中独立 Worker（未归属任何团队）时的上下文卡——
替代「所选团队已不在最新数据中」空态；详情走既有右栏 WorkerDetailPane。 */
function StandaloneWorkerContextCard({
  name,
  onBack,
}: {
  name: string;
  onBack: () => void;
}) {
  const t = useThemeColors();
  const tr = useT();
  return (
    <div style={{ display: "grid", gap: 10, padding: 12 }}>
      <antd.Card size="small">
        <div style={{ display: "grid", gap: 8 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ fontWeight: 700, fontSize: 14, color: t.text, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {name}
            </span>
            <antd.Tag color="blue" style={{ margin: 0, flexShrink: 0 }}>
              {tr("未归属团队")}
            </antd.Tag>
          </div>
          <antd.Alert
            type="info"
            showIcon
            style={{ fontSize: 11 }}
            message={tr("该 Worker 未归属任何团队（独立 Worker）：能运行、能被私聊，但不参与团队任务。")}
          />
          <div style={{ fontSize: 11, color: t.textSecondary }}>
            {tr("加进团队：打开目标团队 → 团队设置 →「加入 Worker」一键加入。")}
          </div>
          <antd.Button size="small" onClick={onBack}>
            {tr("回团队列表")}
          </antd.Button>
        </div>
      </antd.Card>
    </div>
  );
}

/** 中栏 B：团队拓扑（方案 §4.1.2——节点只显 名字+头像+状态灯）。 */
function TeamTopologyPane({
  nav,
  team,
  roomAvatars,
  data,
  onOpenMillforge,
}: {
  nav: ManageSectionProps["nav"];
  team: WorkerTreeTeam;
  roomAvatars: Map<string, TeamMember>;
  data: ManageSectionProps["data"];
  onOpenMillforge: (teamInfo: TeamInfo) => void;
}) {
  const t = useThemeColors();
  const tr = useT();
  const teamName = team.team_name || UNGROUPED;
  const [avatarOpen, setAvatarOpen] = React.useState(false);
  // 千锻注入目标 = 同名 Team CR（未分组/CRD 列表缺此团队 = 无注入目标）。
  const adminTeam = React.useMemo(
    () => (data.admin?.teams ?? []).find((x) => x.name === teamName) ?? null,
    [data.admin, teamName],
  );
  // 千锻注入 = L1 操作：L2 整卡隐藏（见下方 MillforgeEntryCard 门控），
  // 此 reason 只服务 L1 内的目标缺失/数据瞬态。
  const mfDisabledReason = !data.admin
      ? tr("管理数据未就绪")
      : !adminTeam
        ? tr("该团队不是 Team CR（如「未分组」），千锻注入需要团队目标")
        : "";
  // leader 置顶（其余保序）。
  const ordered = React.useMemo(() => {
    const arr = [...team.workers];
    arr.sort((a, b) => {
      const al = a.role === "leader" ? 0 : 1;
      const bl = b.role === "leader" ? 0 : 1;
      return al - bl;
    });
    return arr;
  }, [team.workers]);

  // 行内「拉起就绪」（L1-only；phase 非 Running/Ready 才显）：ensure-ready
  // 任意失败回落 ready（旧控制器版本门）；双 404 → 该 worker 隐藏按钮。
  const l1 = !!data.hasToken;
  const [ensuring, setEnsuring] = React.useState<Record<string, boolean>>({});
  const [ensureUnsupported, setEnsureUnsupported] =
    React.useState<Record<string, boolean>>({});
  const handleEnsureReady = React.useCallback(
    async (name: string) => {
      if (team.workers.find((w) => w.worker_name === name)?.containerManaged === false) {
        return;
      }
      setEnsuring((m) => ({ ...m, [name]: true }));
      try {
        await ensureWorkerReadyWithFallback(name);
        antd.message.success(tr("已请求拉起 {name}", { name }));
        invalidateTags(["teams", "admin"]);
        void data.onRefreshAdmin?.();
      } catch (e) {
        if (httpErrorStatus(e) === 404) {
          setEnsureUnsupported((m) => ({ ...m, [name]: true }));
        } else {
          antd.message.error(e instanceof Error ? e.message : tr("操作失败"));
        }
      } finally {
        setEnsuring((m) => ({ ...m, [name]: false }));
      }
    },
    [data.onRefreshAdmin, tr, team.workers],
  );
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10, padding: 4 }}>
      {/* 头部：团队名 + 成员数 + 团队设置齿轮（→ 右栏内联设置，P3） */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          minHeight: 44,
        }}
      >
        <MgAvatar
          teamName={teamName}
          name={teamName}
          icon={<TeamIcon size={14} />}
          size={26}
        />
        <span
          style={{
            fontWeight: 700,
            fontSize: 14,
            color: t.text,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
            minWidth: 0,
          }}
        >
          {tr(teamName)}
        </span>
        <span style={{ fontSize: 12, color: t.textSecondary, flexShrink: 0 }}>
          {tr("成员")} {team.workers.length}
        </span>
        <div style={{ flex: 1 }} />
        {/* 团队设置 = L1 管理面（CrdCfgForm）：L2（!hasToken）不渲染入口
            （0.5.1-beta1.3）——避免 L2 点入后落在「管理数据未就绪」提示。 */}
        {/* 换头像 = 团队所有者即可（L1 admin 或 L2 自己团队；canManage），
            与 Controller /teams/{name}/avatar 的写权限一致。 */}
        {data.hasToken || data.canManage ? (
          <button
            type="button"
            onClick={() => setAvatarOpen(true)}
            title={tr("更换团队头像")}
            aria-label={tr("更换团队头像")}
            data-testid="team-avatar-edit"
            style={{
              width: 44,
              height: 44,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              border: "none",
              background: "transparent",
              color: t.textSecondary,
              borderRadius: 8,
              cursor: "pointer",
              flexShrink: 0,
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = t.hoverBg;
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = "transparent";
            }}
          >
            <PictureIcon size={16} />
          </button>
        ) : null}
        {data.hasToken ? (
          <button
            type="button"
            onClick={() => nav.openTeamSettings()}
            title={tr("团队设置")}
            aria-label={tr("团队设置")}
            style={{
              width: 44,
              height: 44,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              border: "none",
              background: "transparent",
              color: t.textSecondary,
              borderRadius: 8,
              cursor: "pointer",
              flexShrink: 0,
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = t.hoverBg;
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = "transparent";
            }}
          >
            <SettingsIcon size={16} />
          </button>
        ) : null}
      </div>
      {/* 千锻入口卡（整卡按钮 → 注入 / 自定义团队 / 模块更新 / 注入历史）。
          千锻注入 = L1 操作：L2（!hasToken）整卡不渲染（0.5.1-beta1.3，
          不再显「需 L1 管理 token」禁用态）。 */}
      {avatarOpen ? (
        <WorkerAvatarEditor
          key={teamName}
          teamName={teamName}
          displayName={teamName}
          onClose={() => setAvatarOpen(false)}
          onSaved={() => {
            notifyTeamAvatarChanged(teamName);
            invalidateTags(["teams", "admin"]);
            void data.onRefreshAdmin?.(true, true);
          }}
        />
      ) : null}
      {data.hasToken ? (
        <MillforgeEntryCard
          t={t}
          tr={tr}
          disabledReason={mfDisabledReason}
          onClick={() => adminTeam && onOpenMillforge(adminTeam)}
        />
      ) : null}
      {/* 节点列表：名字 + 头像 + 状态灯（点节点 → 右栏详情，P2） */}
      <div style={{ display: "grid", gap: 4 }}>
        {ordered.map((w) => {
          const meta = phaseMeta(w.phase || "");
          // 子会话数量徽标（数据来自 /teams/structure 已合并的 spawns，
          // 零额外请求；0 = 不显示）。
          const spawnCount = countSpawnNodes(w.spawns);
          const showReady =
            l1 &&
            w.containerManaged !== false &&
            shouldShowEnsureReady(w.phase) &&
            !ensureUnsupported[w.worker_name];
          return (
            // 行 = div[role=button]（原 button）：行内「拉起就绪」是嵌套
            // 按钮，HTML 不允许 button 套 button。
            <div
              key={w.worker_name}
              role="button"
              tabIndex={0}
              onClick={() => nav.openWorker(w.worker_name)}
              onKeyDown={(e: ReactNS.KeyboardEvent) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  nav.openWorker(w.worker_name);
                }
              }}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                minHeight: 44,
                padding: "0 10px",
                border: "none",
                borderRadius: 8,
                cursor: "pointer",
                background: "transparent",
                textAlign: "left",
                width: "100%",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = t.hoverBg;
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = "transparent";
              }}
            >
              <MgAvatar
                url={roomAvatars.get(w.mxid)?.avatar_url}
                workerName={w.worker_name}
                name={workerDisplayName(w)}
                size={30}
              />
              <span
                style={{
                  fontWeight: w.role === "leader" ? 700 : 400,
                  fontSize: 13,
                  color: t.text,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {workerDisplayName(w)}
              </span>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  color: ROLE_COLOR[w.role] || t.textSecondary,
                  flexShrink: 0,
                }}
              >
                {tr(ROLE_BADGE[w.role])}
              </span>
              {spawnCount > 0 ? (
                <antd.Tag
                  style={{ margin: 0, fontSize: 10.5, flexShrink: 0 }}
                  color="blue"
                >
                  {tr("{n} 个子会话", { n: spawnCount })}
                </antd.Tag>
              ) : null}
              <div style={{ flex: 1 }} />
              <span
                title={tr("Worker 状态")}
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: "50%",
                  background: meta.color,
                  flexShrink: 0,
                }}
              />
              <span style={{ fontSize: 11, color: t.textSecondary, flexShrink: 0 }}>
                {meta.label}
              </span>
              {showReady ? (
                <button
                  type="button"
                  title={tr("拉起就绪")}
                  aria-label={tr("拉起就绪")}
                  disabled={!!ensuring[w.worker_name]}
                  onClick={(e) => {
                    e.stopPropagation();
                    void handleEnsureReady(w.worker_name);
                  }}
                  style={{
                    width: 26,
                    height: 26,
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    border: `1px solid ${t.border}`,
                    borderRadius: 6,
                    background: t.cardBg,
                    color: t.textSecondary,
                    cursor: ensuring[w.worker_name] ? "wait" : "pointer",
                    opacity: ensuring[w.worker_name] ? 0.5 : 1,
                    flexShrink: 0,
                  }}
                >
                  <PlayIcon size={12} />
                </button>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ManagerAvatarBadge({ name }: { name: string }) {
  const shared = useSharedManagerAvatar(name);
  return (
    <div style={{
      width: 28, height: 28, borderRadius: 6,
      background: "linear-gradient(135deg, #722ed1, #9254de)",
      display: "flex", alignItems: "center", justifyContent: "center",
      color: "#fff", fontWeight: 700, fontSize: 13,
      overflow: "hidden", flexShrink: 0,
    }}>
      {shared ? (
        <img src={shared} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
      ) : "M"}
    </div>
  );
}

export default function TeamSection({ nav, cols, data, variant }: ManageSectionProps) {
  const t = useThemeColors();
  const tr = useT();
  // 列表搜索态（父持有——命中表 matched 与列表同源）。
  const [query, setQuery] = React.useState("");
  // 千锻注入对话框目标（null = 关闭）。
  const [mfTeam, setMfTeam] = React.useState<TeamInfo | null>(null);
  const [createKind, setCreateKind] = React.useState<ResourceCreateKind | null>(null);

  // 房间成员头像表（mxid → TeamMember）。
  const roomAvatars = React.useMemo(() => {
    const m = new Map<string, TeamMember>();
    for (const r of data.rooms ?? []) {
      for (const [mxid, mem] of Object.entries(r.members || {})) m.set(mxid, mem);
    }
    return m;
  }, [data.rooms]);

  const teamRows = React.useMemo(
    () => buildTeamRows(data.teams, data.attentionPendingByRoom),
    [data.teams, data.attentionPendingByRoom],
  );

  // 搜索命中表（row.key → 匹配成员）：团队名命中 或 成员名命中；
  // 行内「匹配成员」提示只在成员名命中时显（团队名命中整行已自明）。
  const q = query.trim().toLowerCase();
  const matched = React.useMemo(() => {
    const m = new Map<string, WorkerSpawnGroup[]>();
    if (!q) return m;
    for (const row of teamRows) {
      const teamHit = row.name.toLowerCase().includes(q);
      if (teamHit) {
        m.set(row.key, []);
        continue;
      }
      const hits = row.team.workers.filter((w) =>
        w.worker_name.toLowerCase().includes(q) ||
        workerDisplayName(w).toLowerCase().includes(q),
      );
      if (hits.length) m.set(row.key, hits);
    }
    return m;
  }, [teamRows, q]);

  const selectedTeam = React.useMemo(
    () =>
      nav.selectedTeam
        ? data.teams.find((tm) => (tm.team_name || UNGROUPED) === nav.selectedTeam) ??
          null
        : null,
    [nav.selectedTeam, data.teams],
  );

  // Worker 详情数据源（右栏/竖屏 L2）：按名查 admin。
  const workerInfo = React.useMemo(
    () =>
      nav.selectedWorker
        ? (data.admin?.workers ?? []).find((w) => w.name === nav.selectedWorker) ?? null
        : null,
    [nav.selectedWorker, data.admin],
  );

  // 独立 Worker（未分组）——从团队树本身派生（team_name=未分组 的
  // team.workers），不再依赖 data.admin：L2（adminData 走 fetchL2AdminData
  // 且可能为空）下不再静默丢 worker。
  const standaloneWorkers = React.useMemo(
    () => {
      const ungrouped = data.teams.find(
        (tm) => (tm.team_name || UNGROUPED) === UNGROUPED,
      );
      return ungrouped ? ungrouped.workers.map((w) => w.worker_name) : [];
    },
    [data.teams],
  );

  // #1536：资源控制（删除 Worker / 删除团队）只对 L1 调用者开放
  // （permissionLevel === 1；未知 → fail closed）。团队设置 pane
  // 自行同数据源计算删除团队门控，口径 = 同一纯函数。
  const canControl = canControlResources(
    useCallerLevel({ admin: data.admin, myUserId: data.myUserId, hasToken: data.hasToken }),
  );

  // ── Manager zone (team management top) ──



  // Manager 详情：复用 WorkerDetailPane（ManagerInfo → WorkerInfo 适配）
  const mgrDetailPane = React.useMemo(() => {
    if (!nav.selectedManager) return null;
    const mgr = (data.admin?.managers ?? []).find(
      (m: any) => m.name === nav.selectedManager
    );
    if (!mgr) return <antd.Empty description={tr("Manager not found")} />;
    return (
      <ManagerDetailPane
        key={`mdp-${mgr.name}`}
        manager={mgr}
        hasToken={data.hasToken}
        onRefreshAdmin={data.onRefreshAdmin}
        onDm={data.onDm}
      />
    );
  }, [nav.selectedManager, data.admin, data.onRefreshAdmin, data.hasToken, data.onDm]);

  // 列表态右栏留空（用户明确要求）——四栏下右栏改显引导不留空。
  // 注意：必须在全部 hooks 之后提前返回（P0-5 四 tab 壳下 ManagePage 容器
  // 测量由 2 栏→4 栏切换会翻转本条件；若在 useMemo 前 return 会触发
  // React #300「Rendered more hooks than during the previous render」——旧
  // 壳下该 bug 潜伏未显，四 tab 实测复现）。
  if (variant === "right" && nav.teamView === "list" && cols !== 4) return null;

  // Manager 行：和团队并列在列表里（"一个等级"）。


  const managerRows = (data.admin?.managers ?? []) as Array<{
    name: string;
    runtime?: string;
    state?: string;
    model?: string;
  }>;

  const listPane = (
    <>
      {data.canManage ? (
        <DevelopmentSquadLauncher
          managers={data.admin?.managers}
          rooms={data.rooms}
          onRequested={(result) => {
            const manager = (data.admin?.managers ?? []).find(
              (item) => item.name === result.managerName,
            );
            if (manager) data.onDm?.(manager.matrixUserID, manager.roomID);
          }}
        />
      ) : null}
      {managerRows.length > 0 && (
        <div style={{ padding: "4px 8px" }}>
          <div style={{ fontSize: 11, fontWeight: 600, color: t.textSecondary, padding: "2px 4px" }}>
            {tr("Managers")}
          </div>
          {managerRows.map((m) => (
            <div
              key={m.name}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: "10px 12px",
                borderRadius: 8,
                cursor: "pointer",
                fontSize: 12,
                background: nav.selectedManager === m.name ? "rgba(114,46,209,0.08)" : t.cardBg,
                border: "1px solid " + (nav.selectedManager === m.name ? "#722ed1" : t.border),
                borderLeft: "3px solid #722ed1",
                marginBottom: 4,
              }}
              onClick={() => nav.openManager(m.name)}
            >
              <ManagerAvatarBadge name={m.name} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 600, color: t.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{tr("Manager")}</div>
                <div style={{ fontSize: 10, color: t.textSecondary }}>{m.runtime ?? "qwenpaw"} · {m.model || "-"}</div>
              </div>
              <span style={{
                width: 8, height: 8, borderRadius: "50%",
                background: m.state === "Running" ? "#52c41a" : m.state === "Sleeping" ? "#faad14" : "#999",
              }} />
            </div>
          ))}
        </div>
      )}
      <TeamListPane
      rows={teamRows}
      teams={data.teams}
      matched={matched}
      roomAvatars={roomAvatars}
      query={query}
      onQueryChange={setQuery}
      treeLoading={data.treeLoading}
      treeSource={data.treeSource}
      hasToken={data.hasToken}
      onOpen={(row) => nav.openTeam(row.key)}
      canCreate={canControl && !!data.hasToken}
      onCreateTeam={() => setCreateKind("team")}
      onCreateWorker={() => setCreateKind("worker")}
      activeKey={variant === "l1" ? nav.selectedTeam : null}
      standaloneWorkers={standaloneWorkers}
      workerSessionByName={data.workerSessionByName}
      onOpenWorker={(n) => nav.openWorker(n)}
    />


    </>
  );
  const topologyPane = selectedTeam ? (
    <TeamTopologyPane
      nav={nav}
      team={selectedTeam}
      roomAvatars={roomAvatars}
      data={data}
      onOpenMillforge={setMfTeam}
    />
  ) : nav.selectedWorker ? (
    // 选中独立 Worker（列表底部折叠行进入）→ 独立上下文卡
    // （详情在右栏；不显「团队不存在」空态）。
    <StandaloneWorkerContextCard name={nav.selectedWorker} onBack={() => nav.backTeam()} />
  ) : (
    // 选中团队已从数据中消失（刷新后改名/删除）→ 回列表引导。
    <div style={{ padding: 24, textAlign: "center" }}>
      <antd.Empty
        image={antd.Empty.PRESENTED_IMAGE_SIMPLE}
        description={tr("所选团队已不在最新数据中")}
      >
        <antd.Button size="small" onClick={() => nav.backTeam()}>
          {tr("回团队列表")}
        </antd.Button>
      </antd.Empty>
    </div>
  );
  // 四栏 mid：列表已移 L1 列 → 未选团队时显引导。
  const mid4Guide = (
    <div style={{ display: "grid", gap: 8, padding: 12, textAlign: "center" }}>
      <span style={{ fontSize: 13, fontWeight: 600, color: t.text }}>{tr("选择团队")}</span>
      <span style={{ fontSize: 12, color: t.textSecondary }}>
        {tr("点列表中的团队查看其拓扑")}
      </span>
    </div>
  );

  const body =
    variant === "l1" ? (
      // 四栏 L1：团队列表常驻（选中行高亮）。
      listPane
    ) : variant === "mid" ? (
      cols === 4 ? (
        nav.selectedManager ? <>{mgrDetailPane}</> : nav.teamView === "list" ? mid4Guide : topologyPane
      ) : nav.selectedManager ? <>{mgrDetailPane}</> : nav.teamView === "list" ? (
        listPane
      ) : (
        topologyPane
      )
    ) : variant === "right" ? (
      nav.teamView === "worker" ? (
        workerInfo ? (
          <WorkerDetailPane
            key={`wdp-${workerInfo.name}`}
            worker={workerInfo}
            avatarUrl={roomAvatars.get(workerInfo.matrixUserID)?.avatar_url}
            hasToken={data.hasToken}
            canManage={data.canManage}
            canControl={canControl}
            sessionState={data.workerSessionByName?.[workerInfo.name]}
            onRefreshAdmin={data.onRefreshAdmin}
            onOpenSettings={data.onOpenSettings}
            onDm={data.onDm}
            dashboardUrl={data.dashboardUrl}
            onDeleted={() => nav.backTeam()}
          />
        ) : (
          // 选中 Worker 已从数据中消失（刷新后改名/删除）→ 回拓扑。
          <div style={{ padding: 24, textAlign: "center" }}>
            <antd.Empty
              image={antd.Empty.PRESENTED_IMAGE_SIMPLE}
              description={tr("所选 Worker 已不在最新数据中")}
            >
              <antd.Button size="small" onClick={() => nav.backTeam()}>
                {tr("回团队拓扑")}
              </antd.Button>
            </antd.Empty>
          </div>
        )
      ) : nav.teamView === "settings" ? (
        // 团队设置内联：真 Team CR → CrdCfgForm；未分组 → 引导+弹窗。
        <TeamSettingsPane
          teamName={nav.selectedTeam ?? ""}
          data={data}
          onBack={() => nav.backTeam()}
        />
      ) : (
        <div style={{ display: "grid", gap: 8, padding: 12, textAlign: "center" }}>
          <span style={{ fontSize: 13, fontWeight: 600, color: t.text }}>
            {tr("选择 Worker / 团队")}
          </span>
          <span style={{ fontSize: 12, color: t.textSecondary }}>
            {tr("点中栏 Worker 节点后这里显示详情")}
          </span>
        </div>
      )
    ) : null;

  return (
    <>
      {body}
      <MillforgeModal
        team={mfTeam}
        workers={data.admin?.workers ?? []}
        onRefresh={() => void data.onRefreshAdmin?.(true)}
        onClose={() => setMfTeam(null)}
        t={t}
      />
      <ResourceCreateModal
        open={createKind !== null}
        kind={createKind}
        data={data}
        onClose={() => setCreateKind(null)}
      />
    </>
  );
}
