/**
 * PeopleSection.tsx — 「管理」页人员管理域（方案 §4.3，P5）。
 *
 * 栏职责（方案 §4.3，15.35 迭代）：
 * - mid:   人员列表（搜索：名字/MXID）；行 = 头像 + 名字 + 可访问团队数
 * - right: 选中人员 → 入口卡「访问与权限」（HumanAccessModal chips
 *          单模态：权限档位 + 可访问团队/Worker chips，一次保存全字段；
 *          旧团队访问矩阵与旧权限弹窗随 15.35 退役——两者同改
 *          accessibleTeams 的重叠已消除）+ 入口卡「工作区容量配额」（Q：
 *          用量展示 + 设置/清除（admin）；选中人员才拉 getQuota，不预取）
 * - full:  本域不用（竖屏右栏内容走 right variant 推二级页）
 *
 * 权限：本域整体是 L1 管理面——人员列表/访问与权限都依赖 admin
 * 数据，admin 只在有 Controller 管理员 token 时取数 → L2 身份（Matrix
 * token、无 admin token）显引导 Alert，写入口天然
 * 隐藏（不存在"有 admin 数据但无 token"的稳态）。
 *
 * 复用（零逻辑分叉）：
 * - useHumanCrd（入口锚点 permHuman/openPerm）+ HumanAccessModal 与 CRD
 *   域（ResourceCreateModal）、CrdManage 各持一份实例（state 局部化，同一组件实现）。
 * - 头像源 = data.rooms 房间成员表（mxid → avatar_url，取不到首字母兜底，
 *   与团队域同源）。
 */
import type * as ReactNS from "react";

import {
  deleteHuman,
  fetchHumanDetail,
  fetchSglangModels,
  getQuota,
  httpErrorDetail,
  resetHumanPassword,
  validateResetPassword,
  type AdminData,
  type HumanInfo,
  type QuotaResponse,
  type TeamMember,
  type TeamRoom,
} from "../api";
import {
  allSurfacesLocked,
  buildModelAccessPayload,
  findPairIssues,
  getHumanModelAccess,
  getModelAccessTable,
  listModelAccessTables,
  saveHumanModelAccess,
  type HumanModelAccess,
  type HumanModelAccessView,
} from "../api/domains/modelAccess";
import {
  fetchTeamsForAccess,
  getHumanWorkspaceAccess,
  saveWorkspaceAccess,
  validateAccess,
  verifyWorkspaceAccessSaved,
  type TeamsForAccessResult,
  type WorkspaceAccess,
} from "../api/domains/workspaceAccess";
import { useThemeColors, type ThemeColors } from "../theme";
import { useT } from "../i18n";
import { copyText } from "../util";
import HumanAccessModal, {
  computeStandaloneWorkers,
} from "../crdmanage/HumanAccessModal";
import { useHumanCrd } from "../crdmanage/useHumanCrd";
import { useModelCatalog } from "../crdmanage/useModelCatalog";
import { providerForModel } from "../modelUnion";
import { LEVEL_META } from "../crdmanage/types";
import { MxcAvatar } from "../MxcAvatar";
import TruncatedId from "../components/TruncatedId";
import ModelAccessEditor from "../components/ModelAccessEditor";
import WorkspaceAccessEditor from "../components/WorkspaceAccessEditor";
import { BrainIcon, BoxIcon, DoorIcon, SearchIcon, ShieldIcon, UsersIcon } from "../components/icons";
import { WbTooltip } from "../components/WbTooltip";
import { useCallerLevel } from "../hooks/useCallerLevel";
import { canControlResources, resourceControlDeniedHint } from "../lib/resourceControl";
import { hfErrorText } from "./FilesSection";
import QuotaEditDialog from "./files/QuotaEditDialog";
import { formatQuotaValue } from "./files/quotaEdit";
import ResourceCreateModal from "./ResourceCreateModal";
import type { ManageSectionProps } from "./types";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;
const antd = host.antd;

type SubProps = Omit<ManageSectionProps, "cols" | "variant"> & {
  t: ReturnType<typeof useThemeColors>;
  tr: (s: string, v?: Record<string, string | number>) => string;
};

/** 房间成员头像表（mxid → TeamMember）——与团队域 TeamSection 同源口径。 */
function buildRoomAvatars(rooms?: TeamRoom[]): Map<string, TeamMember> {
  const m = new Map<string, TeamMember>();
  for (const r of rooms ?? []) {
    for (const [mxid, mem] of Object.entries(r.members || {})) m.set(mxid, mem);
  }
  return m;
}

/** 右栏入口卡按钮样式（与 CRD 域入口卡同款）。 */
function entryStyle(t: ThemeColors): ReactNS.CSSProperties {
  return {
    display: "flex",
    alignItems: "center",
    gap: 10,
    width: "100%",
    minHeight: 44,
    padding: "10px 12px",
    textAlign: "left",
    border: `1px solid ${t.border}`,
    borderRadius: 8,
    background: t.cardBg,
    color: "inherit",
    cursor: "pointer",
    font: "inherit",
  };
}

export default function PeopleSection({ nav, cols, data, variant }: ManageSectionProps) {
  const t = useThemeColors();
  const tr = useT();
  // L1 门控（人员域整体 = L1 管理面，见头注）。
  // 0.5.1-beta1.3：L2（hasToken=false）整域不渲染（不再显「需要 L1」引导；
  // rail 行已隐藏 + ManagePage 域守卫兜底深链误入）。
  if (!data.hasToken) return null;
  // L1 内管理数据未就绪瞬态（沿用原提示，L1 行为不变）。
  if (!data.admin) {
    return (
      <div style={{ display: "grid", gap: 8, padding: 12 }}>
        <antd.Alert
          type="info"
          showIcon
          message={tr("人员管理需要 Controller 管理员 token（L1）")}
          description={tr("到设置页填 Controller 地址 + 管理员 token 后可查看人员列表、配置团队访问与权限。")}
        />
      </div>
    );
  }
  if (variant === "l1") {
    // 四栏 L1：人员列表常驻（选中行高亮 = PeopleList 既有 sel 态）。
    return <PeopleList nav={nav} data={data} t={t} tr={tr} />;
  }
  if (variant === "mid") {
    // 四栏 mid：详情（列表已移 L1 列）；2/3 栏 mid = 列表。
    if (cols === 4) {
      if (nav.selectedHuman) {
        return <PeopleDetail nav={nav} data={data} t={t} tr={tr} />;
      }
      return (
        <div style={{ display: "grid", gap: 8, padding: 12, textAlign: "center" }}>
          <span style={{ fontSize: 13, fontWeight: 600, color: t.text }}>
            {tr("选择人员")}
          </span>
          <span style={{ fontSize: 12, color: t.textSecondary }}>
            {tr("点左侧列表中的人员配置团队访问与权限")}
          </span>
        </div>
      );
    }
    return <PeopleList nav={nav} data={data} t={t} tr={tr} />;
  }
  if (variant === "right") {
    // 四栏 right：无更深一层（详情在中栏，访问与权限弹窗打开）。
    if (cols === 4) {
      return (
        <div style={{ display: "grid", gap: 8, padding: 12, textAlign: "center" }}>
          <span style={{ fontSize: 13, fontWeight: 600, color: t.text }}>
            {tr("无更深一层")}
          </span>
          <span style={{ fontSize: 12, color: t.textSecondary }}>
            {tr("人员详情在中栏（访问与权限弹窗打开）")}
          </span>
        </div>
      );
    }
    return <PeopleDetail nav={nav} data={data} t={t} tr={tr} />;
  }
  return null;
}

// ── mid：人员列表（搜索：名字/显示名/MXID；行 = 头像+名字+可访问团队数）──

function PeopleList({ nav, data, t, tr }: SubProps) {
  const [query, setQuery] = React.useState("");
  const [createOpen, setCreateOpen] = React.useState(false);
  const humans = data.admin?.humans ?? [];
  const roomAvatars = React.useMemo(
    () => buildRoomAvatars(data.rooms),
    [data.rooms],
  );

  const q = query.trim().toLowerCase();
  const rows = React.useMemo(
    () =>
      q
        ? humans.filter(
            (h) =>
              h.name.toLowerCase().includes(q) ||
              (h.displayName || "").toLowerCase().includes(q) ||
              (h.matrixUserID || "").toLowerCase().includes(q),
          )
        : humans,
    [humans, q],
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8, padding: 4 }}>
      <antd.Input
        allowClear
        prefix={<SearchIcon size={14} />}
        placeholder={tr("搜索人员 / MXID…")}
        value={query}
        onChange={(e: ReactNS.ChangeEvent<HTMLInputElement>) =>
          setQuery(e.target.value)
        }
        style={{ borderRadius: 8 }}
        aria-label={tr("搜索人员 / MXID")}
      />
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{ fontSize: 11, color: t.textSecondary }}>
          {tr("共 {n} 人", { n: humans.length })}
        </span>
        <div style={{ flex: 1 }} />
        <antd.Button size="small" type="primary" onClick={() => setCreateOpen(true)}>
          {tr("新建用户")}
        </antd.Button>
      </div>
      {rows.length ? (
        <div style={{ display: "grid", gap: 4 }}>
          {rows.map((h) => {
            const sel = nav.selectedHuman === h.name;
            return (
              <button
                key={h.name}
                type="button"
                onClick={() => nav.selectHuman(h.name)}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  minHeight: 48,
                  padding: "6px 10px",
                  border: sel
                    ? `1px solid ${t.border}`
                    : "1px solid transparent",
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
                <MxcAvatar
                  url={roomAvatars.get(h.matrixUserID)?.avatar_url}
                  size={30}
                >
                  {h.name ? h.name.slice(0, 1) : "?"}
                </MxcAvatar>
                <span
                  style={{
                    minWidth: 0,
                    flex: 1,
                    display: "grid",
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
                        fontWeight: 600,
                        fontSize: 13,
                        color: t.text,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {h.name}
                    </span>
                    {h.displayName ? (
                      <span
                        style={{
                          fontSize: 11,
                          color: t.textSecondary,
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {h.displayName}
                      </span>
                    ) : null}
                  </span>
                  <span
                    style={{
                      fontSize: 11,
                      color: t.textSecondary,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {h.matrixUserID || "—"}
                  </span>
                </span>
                <antd.Tag style={{ margin: 0, flexShrink: 0 }}>
                  {tr("可访问 {n} 团队", { n: h.accessibleTeams?.length ?? 0 })}
                </antd.Tag>
              </button>
            );
          })}
        </div>
      ) : (
        <div
          style={{
            padding: "18px 8px",
            textAlign: "center",
            fontSize: 12,
            color: t.textSecondary,
          }}
        >
          {q ? tr("无匹配人员") : tr("暂无人员记录")}
        </div>
      )}
      {createOpen ? (
        <ResourceCreateModal
          open
          kind="human"
          data={data}
          onClose={() => setCreateOpen(false)}
        />
      ) : null}
    </div>
  );
}

// ── right：选中人员 → 入口卡（「访问与权限」打开 HumanAccessModal；
// 「工作区容量配额」用量展示 + 设置/清除（admin，Q 从文件区迁入））──

function PeopleDetail({ nav, data, t, tr }: SubProps) {
  const humans = data.admin?.humans ?? [];
  const teams = data.admin?.teams ?? [];
  const workers = data.admin?.workers ?? [];
  const onRefresh = data.onRefreshAdmin ?? (() => undefined);
  // #1536：资源控制（删除人员 / 访问与权限保存）只对 L1 调用者
  // （permissionLevel === 1；未知 → fail closed）。
  const canControl = canControlResources(
    useCallerLevel({ admin: data.admin, myUserId: data.myUserId, hasToken: data.hasToken }),
  );
  const deniedHint = resourceControlDeniedHint(tr);

  // 弹窗状态源（仅本域 active 时挂载；useHumanCrd 无挂载拨号，
  // HumanAccessModal 自持草稿/保存/命令，human=null 时渲染 null）。
  const crd = useHumanCrd({ onRefresh, tr });

  // 删除人员（危险区）——两步确认：Modal 内输入 human 名才放行。
  // hooks 必须在下方 early-return 之前声明（react-hooks/rules）。
  const [delOpen, setDelOpen] = React.useState(false);
  const [delName, setDelName] = React.useState("");
  const [delBusy, setDelBusy] = React.useState(false);

  const roomAvatars = React.useMemo(
    () => buildRoomAvatars(data.rooms),
    [data.rooms],
  );

  const human = nav.selectedHuman
    ? (humans.find((h) => h.name === nav.selectedHuman) ?? null)
    : null;

  // ── 工作区容量配额（Q：设置入口从文件区迁入人员详情）──
  // 选中人员才拉 getQuota（一次；不预取全部人员、无 N+1）；human 切换重置。
  // hooks 必须在下方 early-return 之前声明（react-hooks/rules）。
  const [quota, setQuotaState] = React.useState<QuotaResponse | null>(null);
  const [quotaFailed, setQuotaFailed] = React.useState(false);
  const [quotaOpen, setQuotaOpen] = React.useState(false);
  const quotaReqRef = React.useRef(0);
  // 模型授权弹窗（C2b）——按需挂载（maOpen 才拨号，不预取）。
  const [maOpen, setMaOpen] = React.useState(false);
  // 工作区访问弹窗（H2 #1502）——按需挂载（waOpen 才拨号，不预取）。
  const [waOpen, setWaOpen] = React.useState(false);
  // 重置密码（1.2.8 #1665）：入口显隐 = passwordResetAvailable（服务端列表行
  // omitempty：部署已启用 且 账号可重置）+ canControl；权限由服务端
  // 独立核（平台 Admin），403 照实呈现。换人即关弹窗、清草稿。
  const [resetOpen, setResetOpen] = React.useState(false);
  const [resetPw, setResetPw] = React.useState("");
  const [resetBusy, setResetBusy] = React.useState(false);
  const [resetErr, setResetErr] = React.useState("");
  const selectedName = human ? human.name : null;

  const refreshQuota = React.useCallback(async () => {
    if (!selectedName) return;
    const req = ++quotaReqRef.current;
    try {
      const q = await getQuota(selectedName);
      if (req !== quotaReqRef.current) return; // 过期响应（人员已切换）
      setQuotaState(q);
      setQuotaFailed(false);
    } catch {
      if (req !== quotaReqRef.current) return;
      setQuotaFailed(true);
    }
  }, [selectedName]);

  React.useEffect(() => {
    // human 切换（含取消选中）→ 重置配额态并收起模态框；选中才拉一次。
    setQuotaState(null);
    setQuotaFailed(false);
    setQuotaOpen(false);
    setResetOpen(false);
    setResetPw("");
    setResetErr("");
    if (selectedName) void refreshQuota();
  }, [selectedName, refreshQuota]);

  // 初始密码（#1481：列表响应剥离 initialPassword，仅详情端点返回）——
  // 选中人员即自动拉一次详情（不逐行预取、无 N+1）；空值=由 SSO/AppService
  // 管理，不报错。密码属敏感信息：只存组件内存，不落 localStorage、不打印日志。
  const [pwLoading, setPwLoading] = React.useState(false);
  const [pwValue, setPwValue] = React.useState<string | null>(null);
  const [pwError, setPwError] = React.useState("");
  const pwReqRef = React.useRef(0);
  const loadInitialPassword = React.useCallback(async () => {
    if (!selectedName) return;
    const req = ++pwReqRef.current;
    setPwLoading(true);
    setPwError("");
    setPwValue(null);
    try {
      const detail = await fetchHumanDetail(selectedName);
      if (req !== pwReqRef.current) return; // 过期响应（人员已切换）
      setPwValue(detail.initialPassword || "");
    } catch (e) {
      if (req !== pwReqRef.current) return;
      setPwError(e instanceof Error ? e.message : String(e));
    } finally {
      if (req === pwReqRef.current) setPwLoading(false);
    }
  }, [selectedName]);
  // 换人 → 作废在途请求、重置状态，并自动读取一次（不预取全表）。
  React.useEffect(() => {
    pwReqRef.current += 1;
    setPwLoading(false);
    setPwValue(null);
    setPwError("");
    if (selectedName) void loadInitialPassword();
  }, [selectedName, loadInitialPassword]);

  // 未选中（或选中项已不在最新数据）→ 占位。
  if (!human) {
    return (
      <div style={{ display: "grid", gap: 8, padding: 12, textAlign: "center" }}>
        <UsersIcon
          size={20}
          style={{ color: t.textSecondary, margin: "0 auto" }}
        />
        <span style={{ fontSize: 13, fontWeight: 600, color: t.text }}>
          {tr("选择人员")}
        </span>
        <span style={{ fontSize: 12, color: t.textSecondary }}>
          {nav.selectedHuman
            ? tr("所选人员已不在最新数据中——回中栏人员列表重选")
            : tr("点中栏人员行后，这里可配置团队访问与权限")}
        </span>
      </div>
    );
  }

  const level = human.permissionLevel ?? 2;
  const levelMeta = LEVEL_META[level] ?? { label: `L${level}`, color: "default" };

  // 删除 = DELETE /humans/{name}（204）。Controller 侧语义：Matrix 账号
  // 停用 + 强离全部房间；文件区对象保留；不可撤销 → 输入名字二次确认。
  const doDeleteHuman = async () => {
    if (delName.trim() !== human.name) return;
    setDelBusy(true);
    try {
      await deleteHuman(human.name);
      antd.message.success(tr("人员 {name} 已删除", { name: human.name }));
      setDelOpen(false);
      nav.clearPeople();
      void onRefresh(true, true);
    } catch (e) {
      antd.message.error(
        tr("删除失败：{msg}", {
          msg: (e instanceof Error ? e.message : String(e)).slice(0, 200),
        }),
      );
    } finally {
      setDelBusy(false);
    }
  };

  // 重置密码（1.2.8 #1665）：POST /humans/{name}/reset-password {newPassword}
  // 8–128 字符（validateResetPassword 预检镜像服务端 rune 规则）；204 = 成功
  // （服务端清 Matrix initialPassword + 记审计 human_password_reset）。
  const doResetPassword = async () => {
    if (!human) return;
    if (validateResetPassword(resetPw) !== null) return;
    setResetBusy(true);
    setResetErr("");
    try {
      await resetHumanPassword(human.name, resetPw);
      antd.message.success(tr("人员 {name} 的密码已重置", { name: human.name }));
      setResetOpen(false);
      setResetPw("");
      void onRefresh(true, true);
    } catch (e) {
      setResetErr(
        httpErrorDetail(e) || (e instanceof Error ? e.message : String(e)),
      );
    } finally {
      setResetBusy(false);
    }
  };

  // admin 门（与 FilesSection 同源：hasToken = 已配置 Controller 管理员 token）。
  const isAdmin = !!data.hasToken;

  // 打开配额模态框（admin；点开 = 重试——失败副标题「可点开重试」）。
  // 表单/保存/清除全在共享 QuotaEditDialog（文件管理同一份实现）。
  const openQuota = () => {
    if (!isAdmin) return;
    setQuotaOpen(true);
    void refreshQuota();
  };

  // 入口卡副标题：有上限 → 已用/上限；无限制；加载中；失败（可点开重试）。
  const quotaSub = quotaFailed
    ? tr("配额读取失败（可点开重试）")
    : quota
      ? quota.quotaBytes
        ? tr("已用 {a} / 上限 {b}", {
            a: formatQuotaValue(quota.usedBytes),
            b: formatQuotaValue(quota.quotaBytes),
          })
        : tr("无限制 · 已用 {a}", { a: formatQuotaValue(quota.usedBytes) })
      : tr("读取中…");

  // #1536 收敛的两张卡本体（非 L1 时 disabled；L1 路径 DOM 不变）。
  const permCard = (
    <button
      type="button"
      disabled={!canControl}
      onClick={() => crd.openPerm(human)}
      style={{
        ...entryStyle(t),
        cursor: canControl ? "pointer" : "not-allowed",
        opacity: canControl ? 1 : 0.65,
      }}
    >
      <ShieldIcon size={16} style={{ color: t.textSecondary, flexShrink: 0 }} />
      <span style={{ flex: 1, minWidth: 0, display: "grid", gap: 2 }}>
        <span style={{ fontSize: 12.5, fontWeight: 600, color: t.text }}>
          {tr("访问与权限")}
        </span>
        <span
          style={{
            fontSize: 11,
            color: t.textSecondary,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {tr("权限档位 / 可访问团队 / 可访问 Worker，一次保存；旧版 Controller 回落生成命令")}
        </span>
      </span>
      <span style={{ color: t.textSecondary, fontSize: 15, flexShrink: 0 }}>
        ›
      </span>
    </button>
  );
  const delHumanCard = (
    <antd.Button
      danger
      disabled={!canControl}
      style={{ minHeight: 44, justifyContent: "flex-start" }}
      onClick={() => {
        setDelName("");
        setDelOpen(true);
      }}
    >
      {tr("删除人员")}
    </antd.Button>
  );

  return (
    <div style={{ display: "grid", gap: 10, padding: 4 }}>
      {/* 人员头卡 */}
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <MxcAvatar
          url={roomAvatars.get(human.matrixUserID)?.avatar_url}
          size={36}
        >
          {human.name ? human.name.slice(0, 1) : "?"}
        </MxcAvatar>
        <div
          style={{
            minWidth: 0,
            flex: 1,
            display: "grid",
            gap: 2,
          }}
        >
          <span
            style={{
              fontWeight: 700,
              fontSize: 14,
              color: t.text,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {human.name}
          </span>
          {human.displayName ? (
            <span
              style={{
                fontSize: 11,
                color: t.textSecondary,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {human.displayName}
            </span>
          ) : null}
          <span style={{ fontSize: 11, color: t.textSecondary }}>
            <TruncatedId value={human.matrixUserID} label="MXID" />
          </span>
        </div>
      </div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        <antd.Tag color={levelMeta.color}>{tr(levelMeta.label)}</antd.Tag>
        <antd.Tag>
          {tr("可访问 {n} 团队", { n: human.accessibleTeams?.length ?? 0 })}
        </antd.Tag>
      </div>

      {/* 入口卡（15.35：原「团队访问配置 + 权限设置」两卡合并；Q：+ 工作区容量配额） */}
      <div style={{ display: "grid", gap: 8 }}>
        {/* #1536：保存权限档位 = 资源控制，非 L1 disabled + 统一提示。 */}
        {canControl ? (
          permCard
        ) : (
          <WbTooltip title={deniedHint} tap={false}>
            <span style={{ display: "block" }}>{permCard}</span>
          </WbTooltip>
        )}
        {/* 第二张入口卡：工作区容量配额（Q：用量展示 + 设置/清除；非 admin 只显用量） */}
        <button
          type="button"
          onClick={isAdmin ? openQuota : undefined}
          style={isAdmin ? entryStyle(t) : { ...entryStyle(t), cursor: "default" }}
        >
          <BoxIcon size={16} style={{ color: t.textSecondary, flexShrink: 0 }} />
          <span style={{ flex: 1, minWidth: 0, display: "grid", gap: 2 }}>
            <span style={{ fontSize: 12.5, fontWeight: 600, color: t.text }}>
              {tr("工作区容量配额")}
            </span>
            <span
              style={{
                fontSize: 11,
                color: t.textSecondary,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {quotaSub}
            </span>
          </span>
          {isAdmin ? (
            <span style={{ color: t.textSecondary, fontSize: 15, flexShrink: 0 }}>
              ›
            </span>
          ) : null}
        </button>
        {/* 第三张入口卡：模型授权（C2b #1513 管理员面；点开才拉人 CR） */}
        <button
          type="button"
          onClick={() => setMaOpen(true)}
          style={entryStyle(t)}
        >
          <BrainIcon size={16} style={{ color: t.textSecondary, flexShrink: 0 }} />
          <span style={{ flex: 1, minWidth: 0, display: "grid", gap: 2 }}>
            <span style={{ fontSize: 12.5, fontWeight: 600, color: t.text }}>
              {tr("模型授权")}
            </span>
            <span
              style={{
                fontSize: 11,
                color: t.textSecondary,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {tr("主模型 / spawn / Coding CLI（Human CR spec.modelAccess，L1）")}
            </span>
          </span>
          <span style={{ color: t.textSecondary, fontSize: 15, flexShrink: 0 }}>
            ›
          </span>
        </button>
        {/* 第四张入口卡：工作区访问（H2 #1502；点开才拉人 CR + /teams） */}
        <button
          type="button"
          onClick={() => setWaOpen(true)}
          style={entryStyle(t)}
        >
          <DoorIcon size={16} style={{ color: t.textSecondary, flexShrink: 0 }} />
          <span style={{ flex: 1, minWidth: 0, display: "grid", gap: 2 }}>
            <span style={{ fontSize: 12.5, fontWeight: 600, color: t.text }}>
              {tr("工作区访问")}
            </span>
            <span
              style={{
                fontSize: 11,
                color: t.textSecondary,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {tr("files/** 团队访问（grants/restrictions，L1）")}
            </span>
          </span>
          <span style={{ color: t.textSecondary, fontSize: 15, flexShrink: 0 }}>
            ›
          </span>
        </button>
        {/* 第五张卡：初始密码（详情端点按需返回；选中即自动读取，无二次点击） */}
        <div
          style={{
            display: "grid",
            gap: 8,
            padding: "10px 12px",
            border: `1px solid ${t.border}`,
            borderRadius: 8,
            background: t.cardBg,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <ShieldIcon
              size={16}
              style={{ color: t.textSecondary, flexShrink: 0 }}
            />
            <span
              style={{
                flex: 1,
                minWidth: 0,
                fontSize: 12.5,
                fontWeight: 600,
                color: t.text,
              }}
            >
              {tr("初始密码")}
            </span>
          </div>
          {pwLoading ? (
            <span style={{ fontSize: 11, color: t.textSecondary }}>
              {tr("读取中…")}
            </span>
          ) : pwError ? (
            <div
              style={{
                display: "flex",
                gap: 8,
                alignItems: "center",
                flexWrap: "wrap",
              }}
            >
              <span
                style={{
                  flex: 1,
                  minWidth: 0,
                  fontSize: 11,
                  color: t.mode === "dark" ? "#ff7875" : "#cf1322",
                }}
              >
                {tr("读取失败：{err}", { err: pwError })}
              </span>
              <antd.Button
                size="small"
                onClick={() => void loadInitialPassword()}
              >
                {tr("重试")}
              </antd.Button>
            </div>
          ) : pwValue ? (
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <code
                style={{
                  flex: 1,
                  minWidth: 0,
                  padding: "6px 8px",
                  background:
                    t.mode === "dark" ? "rgba(255,255,255,0.08)" : "#f5f5f5",
                  borderRadius: 6,
                  fontSize: 13,
                  userSelect: "all",
                  overflowWrap: "anywhere",
                }}
              >
                {pwValue}
              </code>
              <antd.Button
                size="small"
                onClick={() =>
                  copyText(pwValue, (ok) =>
                    ok
                      ? antd.message.success(tr("已复制到剪贴板"))
                      : antd.message.error(tr("复制失败——请手动全选复制")),
                  )
                }
              >
                {tr("复制")}
              </antd.Button>
            </div>
          ) : (
            <span style={{ fontSize: 11, color: t.textSecondary }}>
              {tr("未保存/由 SSO 或 AppService 管理")}
            </span>
          )}
          <span
            style={{ fontSize: 11, color: t.textSecondary, lineHeight: 1.6 }}
          >
            {tr(
              "这是入职时生成的初始密码，可能已因改密而失效；敏感信息，请勿转发或写入工单。修改后的密码不在此处。",
            )}
          </span>
        </div>
        {/* 第六张卡：重置密码（1.2.8 #1665）——显隐门 = 服务端列表行
            passwordResetAvailable（部署已启用 且 账号可重置：非系统管理员 /
            非外部身份源 / Matrix 账号已建）+ canControl（L1）；有值才渲染，
            旧 Controller 无字段 = 不显。 */}
        {canControl && human.systemAdmin ? (
          <div style={{ fontSize: 11, color: t.textSecondary, lineHeight: 1.6 }}>
            {tr("系统管理员密码请在「设置」→「入口管理员与 HTTPS」中修改；人员列表不提供密码重置。")}
          </div>
        ) : null}

        {canControl && human.passwordResetAvailable === true ? (
          <button
            type="button"
            onClick={() => {
              setResetErr("");
              setResetOpen(true);
            }}
            style={entryStyle(t)}
          >
            <ShieldIcon
              size={16}
              style={{ color: t.textSecondary, flexShrink: 0 }}
            />
            <span style={{ flex: 1, minWidth: 0, display: "grid", gap: 2 }}>
              <span style={{ fontSize: 12.5, fontWeight: 600, color: t.text }}>
                {tr("重置密码")}
              </span>
              <span
                style={{
                  fontSize: 11,
                  color: t.textSecondary,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {tr("新密码 8–128 字符；成功后旧初始密码即失效（仅平台 Admin）")}
              </span>
            </span>
            <span style={{ color: t.textSecondary, fontSize: 15, flexShrink: 0 }}>
              ›
            </span>
          </button>
        ) : null}
      </div>

      {/* 危险区：删除人员（L1；Controller 仅 admin 放行）——输入名字确认。
          #1536：非 L1 调用者 disabled + 统一提示（不隐藏）。 */}
      <div style={{ display: "grid", gap: 6 }}>
        <span style={{ fontSize: 11, fontWeight: 600, color: "red" }}>
          {tr("危险区")}
        </span>
        {canControl ? (
          delHumanCard
        ) : (
          <WbTooltip title={deniedHint} tap={false}>
            <span style={{ display: "inline-block" }}>{delHumanCard}</span>
          </WbTooltip>
        )}
        <span style={{ fontSize: 11, color: t.textSecondary }}>
          {tr("删除 Human CR：Matrix 账号停用并离开全部房间；文件区保留。不可撤销。")}
        </span>
      </div>

      <antd.Modal
        open={delOpen}
        title={tr("删除人员 {name}", { name: human.name })}
        okText={tr("删除")}
        cancelText={tr("取消")}
        okButtonProps={{
          danger: true,
          disabled: delName.trim() !== human.name,
          loading: delBusy,
        }}
        onCancel={() => {
          if (!delBusy) setDelOpen(false);
        }}
        onOk={() => void doDeleteHuman()}
        destroyOnClose
      >
        <div style={{ display: "grid", gap: 8, fontSize: 12.5 }}>
          <span>
            {tr("删除 Human CR「{name}」？Matrix 账号将停用并离开全部房间；其文件区对象保留。此操作不可撤销。", {
              name: human.name,
            })}
          </span>
          <span style={{ fontSize: 11, color: t.textSecondary }}>
            {tr("输入 {name} 以确认删除", { name: human.name })}
          </span>
          <antd.Input
            value={delName}
            onChange={(e: ReactNS.ChangeEvent<HTMLInputElement>) =>
              setDelName(e.target.value)
            }
            placeholder={human.name}
            onPressEnter={() => void doDeleteHuman()}
            aria-label={tr("输入 {name} 以确认删除", { name: human.name })}
          />
        </div>
      </antd.Modal>

      {/* 重置密码模态框（1.2.8 #1665）：单输入 + 预检（8–128 字符、非全空白）；
          204 成功；错误（403 非平台 Admin / 409 账号不可重置 / 502 / 503）
          照实显形。密码只存组件内存，不落 localStorage、不打印日志。 */}
      <antd.Modal
        open={resetOpen}
        title={tr("重置密码 — {name}", { name: human.name })}
        okText={tr("确认重置")}
        cancelText={tr("取消")}
        okButtonProps={{
          disabled: validateResetPassword(resetPw) !== null,
          loading: resetBusy,
        }}
        onCancel={() => setResetOpen(false)}
        onOk={() => void doResetPassword()}
      >
        <div style={{ display: "grid", gap: 8 }}>
          <span style={{ fontSize: 12, color: t.textSecondary }}>
            {tr(
              "新密码 8–128 个字符。重置后该人员下次登录须用新密码；此前生成的初始密码立即失效。操作记入审计日志。",
            )}
          </span>
          <antd.Input.Password
            value={resetPw}
            onChange={(e: ReactNS.ChangeEvent<HTMLInputElement>) => {
              setResetPw(e.target.value);
              setResetErr("");
            }}
            onPressEnter={() => void doResetPassword()}
            placeholder={tr("新密码")}
            aria-label={tr("新密码")}
          />
          {validateResetPassword(resetPw) === "too_short" ||
          validateResetPassword(resetPw) === "too_long" ? (
            <span style={{ fontSize: 11, color: "red" }}>
              {tr("密码需为 8–128 个字符")}
            </span>
          ) : validateResetPassword(resetPw) === "blank" ? (
            <span style={{ fontSize: 11, color: "red" }}>
              {tr("密码不能全为空白字符")}
            </span>
          ) : null}
          {resetErr ? (
            <antd.Alert type="error" showIcon message={resetErr} />
          ) : null}
        </div>
      </antd.Modal>

      {/* 工作区容量配额模态框：共享 files/QuotaEditDialog（与文件管理同一份
          UI/语义：十进制 MB/GB + 文件数 + 清除 + 403 文案）；admin only。 */}
      <QuotaEditDialog
        open={quotaOpen}
        humanName={human.name}
        quota={quota}
        t={t}
        tr={tr}
        onClose={() => setQuotaOpen(false)}
        onSaved={() => void refreshQuota()}
      />

      {/* 初始密码已内联在人员详情卡（选中即读），不再有二次弹窗 */}

      {/* 访问与权限弹窗（chips 单模态；human=null 渲染 null = 零后台负载） */}
      <HumanAccessModal
        human={crd.permHuman}
        teamNames={teams.map((x) => x.name)}
        standaloneWorkers={computeStandaloneWorkers(teams, workers)}
        tr={tr}
        t={t}
        onClose={() => crd.setPermHuman(null)}
        onSaved={() => void onRefresh(true)}
      />

      {/* 模型授权弹窗（C2b；按需挂载 = maOpen 才拉人 CR + 共享表清单） */}
      {maOpen ? (
        <HumanModelAccessModal
          human={human}
          workers={workers}
          isAdmin={isAdmin}
          tr={tr}
          t={t}
          onClose={() => setMaOpen(false)}
          onSaved={() => void onRefresh(true, true)}
        />
      ) : null}

      {/* 工作区访问弹窗（H2 #1502；按需挂载 = waOpen 才拉人 CR + /teams） */}
      {waOpen ? (
        <HumanWorkspaceAccessModal
          human={human}
          isAdmin={isAdmin}
          tr={tr}
          t={t}
          onClose={() => setWaOpen(false)}
          onSaved={() => void onRefresh(true, true)}
        />
      ) : null}
    </div>
  );
}

// ── 模型授权弹窗（C2b #1513 管理员面）────────────────────────────────
// 读人 CR（含 ?resolve=1 生效值授权）→ ModelAccessEditor 编辑 →
// 读-改-写保存（只改 spec.modelAccess，其余字段原样带回，见
// api/domains/modelAccess.saveHumanModelAccess）。保存后刷新管理数据
// （strong = 写后立即读强一致）。只读条件：非 admin / 全 surface 锁定。
function HumanModelAccessModal({
  human,
  workers,
  isAdmin,
  tr,
  t,
  onClose,
  onSaved,
}: {
  human: HumanInfo;
  workers: AdminData["workers"];
  isAdmin: boolean;
  tr: (s: string, v?: Record<string, string | number>) => string;
  t: ThemeColors;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [view, setView] = React.useState<HumanModelAccessView | null>(null);
  const [loadErr, setLoadErr] = React.useState("");
  const [draft, setDraft] = React.useState<HumanModelAccess>({ scopes: [] });
  const [dirty, setDirty] = React.useState(false);
  const [tableNames, setTableNames] = React.useState<string[] | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [saveErr, setSaveErr] = React.useState("");

  // 模型候选（复用 useModelCatalog：挂载即拉网关 alias；SGLang 一次性
  // seed——ref guard 防 hook 新引用引发 effect 重跑；候选空 = 自由输入）。
  const catalog = useModelCatalog({ workers, tr });
  // 模型 → provider 归属（复用 providerForModel，不在本地重写映射规则）。
  const modelsByProvider = React.useMemo(() => {
    const out: Record<string, string[]> = {};
    for (const m of catalog.modelCandidates) {
      const p = providerForModel(catalog.gatewayOpts ?? [], m);
      if (!p) continue;
      (out[p] ??= []).push(m);
    }
    return out;
  }, [catalog.modelCandidates, catalog.gatewayOpts]);
  const setModelOptsRef = React.useRef(catalog.setModelOpts);
  setModelOptsRef.current = catalog.setModelOpts;
  React.useEffect(() => {
    void fetchSglangModels()
      .then((m) => setModelOptsRef.current(m))
      .catch(() => undefined);
  }, []);

  // 打开即读：人 CR + 共享表清单（并行；表 404 = 正常降级 hidden）。
  React.useEffect(() => {
    let alive = true;
    setView(null);
    setLoadErr("");
    setDraft({ scopes: [] });
    setDirty(false);
    setSaveErr("");
    setTableNames(null);
    (async () => {
      try {
        const [v, tb] = await Promise.all([
          getHumanModelAccess(human.name),
          listModelAccessTables(),
        ]);
        if (!alive) return;
        setView(v);
        setDraft(v.modelAccess ?? { scopes: [] });
        setTableNames(tb.supported && tb.tables.length ? tb.tables : null);
      } catch (e) {
        if (alive) setLoadErr(hfErrorText(e, tr));
      }
    })();
    return () => {
      alive = false;
    };
  }, [human.name, tr]);

  const caps = view?.capabilities ?? null;
  const allLocked = allSurfacesLocked(caps);
  const scopes = draft.scopes ?? [];
  const pairIssues = scopes.flatMap((s) => findPairIssues(s));
  const canSave = isAdmin && !allLocked && dirty && !busy && pairIssues.length === 0;

  const doSave = React.useCallback(async () => {
    if (pairIssues.length) {
      antd.message.warning(tr("部分 entries 缺 provider 或 model——补全或删除后再保存"));
      return;
    }
    setBusy(true);
    setSaveErr("");
    try {
      await saveHumanModelAccess(human.name, buildModelAccessPayload(draft));
      antd.message.success(tr("模型授权已保存"));
      onSaved();
      onClose();
    } catch (e) {
      setSaveErr(hfErrorText(e, tr));
    } finally {
      setBusy(false);
    }
  }, [draft, human.name, onSaved, onClose, pairIssues.length, tr]);

  return (
    <antd.Modal
      open
      title={tr("模型授权（{name}）", { name: human.name })}
      width={760}
      okText={tr("保存")}
      cancelText={tr("取消")}
      confirmLoading={busy}
      okButtonProps={{ disabled: !canSave }}
      onOk={() => void doSave()}
      onCancel={() => {
        if (!busy) onClose();
      }}
    >
      <div style={{ display: "grid", gap: 10, paddingTop: 8 }}>
        {loadErr ? (
          <antd.Alert
            type="error"
            showIcon
            message={tr("读取模型授权失败")}
            description={loadErr}
          />
        ) : null}
        {!loadErr && !view ? (
          <span style={{ fontSize: 12, color: t.textSecondary }}>
            {tr("读取人 CR…")}
          </span>
        ) : null}
        {view ? (
          <div style={{ display: "grid", gap: 10 }}>
            {catalog.catalogUnavailable ? (
              <antd.Alert
                type="warning"
                showIcon
                message={tr("模型目录暂不可用：无法校验或新增 Provider/模型，仅可保留或移除现有授权")}
              />
            ) : null}
            {!isAdmin ? (
              <antd.Alert
                type="info"
                showIcon
                message={tr("修改模型授权需 L1 管理权限（Controller 管理员 token）")}
              />
            ) : null}
            {allLocked ? (
              <antd.Alert
                type="warning"
                showIcon
                message={tr("只读：当前授权由上游继承或策略限制（各分区有原因提示）")}
              />
            ) : null}
            {scopes.length === 0 ? (
              <antd.Alert
                type="warning"
                showIcon
                message={tr("未配置模型授权（fail-closed）：该人员名下的 Worker 默认全部模型锁定")}
                description={tr(
                  "添加作用域并授权 (provider, model) 对后保存；role 留空 = 默认作用域。无值 = fail-closed 全锁。",
                )}
              />
            ) : null}
            {saveErr ? (
              <antd.Alert type="error" showIcon message={tr("保存失败")} description={saveErr} />
            ) : null}
            <ModelAccessEditor
              value={draft}
              capabilities={caps}
              tables={tableNames}
              catalog={{
                providers: catalog.providers.map((p) => p.name),
                models: catalog.modelCandidates,
                // 网关 alias → provider 归属（选完 provider 后模型下拉只列
                // 该 provider 的模型；无会话时为空 → 不过滤）。
                modelsByProvider: modelsByProvider,
              }}
              onChange={(next) => {
                setDraft(next);
                setDirty(true);
              }}
              tr={tr}
              t={t}
              readOnly={!isAdmin || allLocked}
              getTablePreview={(nm) => getModelAccessTable(nm).then((d) => d.entries)}
            />
          </div>
        ) : null}
      </div>
    </antd.Modal>
  );
}

// ── 工作区访问弹窗（H2 #1502 管理员面）───────────────────────────────
// 读人 CR（spec.workspaceAccess；#1502 快照 GET 不回显 → 通常空态）+
// /teams 清单（404/403 → 团队降级自由输入）→ WorkspaceAccessEditor 编辑
// → 读-改-写保存（只动 spec.workspaceAccess，其余字段原样带回，PUT
// 404/405 → PATCH merge-patch 兜底，见 api/domains/workspaceAccess
// .saveWorkspaceAccess）→ 保存后 re-GET 验证（silent-drop 检测：未回读
// 到所存内容 = 「当前控制器版本不支持工作区访问（保存未生效）」告警，
// 弹窗保留供用户查看，不关窗）。只读条件：非 admin。
function HumanWorkspaceAccessModal({
  human,
  isAdmin,
  tr,
  t,
  onClose,
  onSaved,
}: {
  human: HumanInfo;
  isAdmin: boolean;
  tr: (s: string, v?: Record<string, string | number>) => string;
  t: ThemeColors;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [access, setAccess] = React.useState<WorkspaceAccess | null>(null);
  const [teamsRes, setTeamsRes] = React.useState<TeamsForAccessResult | null>(null);
  const [loadErr, setLoadErr] = React.useState("");
  const [draft, setDraft] = React.useState<WorkspaceAccess>({ grants: [], restrictions: [] });
  const [dirty, setDirty] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [saveErr, setSaveErr] = React.useState("");
  const [saveWarn, setSaveWarn] = React.useState("");

  // 打开即读：人 CR + /teams（并行；/teams 404/403 = 正常降级，不阻主读）。
  React.useEffect(() => {
    let alive = true;
    setAccess(null);
    setLoadErr("");
    setDraft({ grants: [], restrictions: [] });
    setDirty(false);
    setSaveErr("");
    setSaveWarn("");
    (async () => {
      try {
        const [v, tm] = await Promise.all([
          getHumanWorkspaceAccess(human.name),
          fetchTeamsForAccess(),
        ]);
        if (!alive) return;
        setAccess(v.access);
        setTeamsRes(tm);
        setDraft(v.access ?? { grants: [], restrictions: [] });
      } catch (e) {
        if (alive) setLoadErr(hfErrorText(e, tr));
      }
    })();
    return () => {
      alive = false;
    };
  }, [human.name, tr]);

  // defaultTeams = accessibleTeams ∪ { humanMembers 含该人员的团队 }（只读展示）。
  const defaultTeams = React.useMemo(() => {
    const fromMembership: string[] = [];
    for (const [team, names] of Object.entries(teamsRes?.membership ?? {})) {
      if (names.includes(human.name)) fromMembership.push(team);
    }
    return [...new Set([...(human.accessibleTeams ?? []), ...fromMembership])];
  }, [teamsRes, human.name, human.accessibleTeams]);

  // /teams 不可用（404/403）→ 候选 null = 团队降级自由输入 + 跳过不存在校验。
  const teamOptions = teamsRes && !teamsRes.unavailable ? teamsRes.teams : null;
  const issues = validateAccess(draft, teamOptions);
  const canSave = isAdmin && dirty && !busy && issues.length === 0;

  const doSave = React.useCallback(async () => {
    if (issues.length) {
      antd.message.warning(tr("工作区访问存在校验错误——先修正红色提示"));
      return;
    }
    setBusy(true);
    setSaveErr("");
    setSaveWarn("");
    try {
      await saveWorkspaceAccess(human.name, draft);
      const v = await verifyWorkspaceAccessSaved(human.name, draft);
      if (v.verified) {
        antd.message.success(tr("工作区访问已保存"));
        onSaved();
        onClose();
      } else {
        // silent-drop 检测：re-GET 未含所存内容 → 控制器未重建 #1502
        // （PUT/PATCH 静默丢弃未知字段），或新控制器不回显（同口径告警）。
        setSaveWarn(tr("当前控制器版本不支持工作区访问（保存未生效）"));
      }
    } catch (e) {
      setSaveErr(hfErrorText(e, tr));
    } finally {
      setBusy(false);
    }
  }, [draft, human.name, issues.length, onSaved, onClose, tr]);

  const loaded = access !== null || teamsRes !== null;

  return (
    <antd.Modal
      open
      title={tr("工作区访问（{name}）", { name: human.name })}
      width={720}
      okText={tr("保存")}
      cancelText={tr("取消")}
      confirmLoading={busy}
      okButtonProps={{ disabled: !canSave }}
      onOk={() => void doSave()}
      onCancel={() => {
        if (!busy) onClose();
      }}
    >
      <div style={{ display: "grid", gap: 10, paddingTop: 8 }}>
        {loadErr ? (
          <antd.Alert
            type="error"
            showIcon
            message={tr("读取工作区访问失败")}
            description={loadErr}
          />
        ) : null}
        {!loadErr && !loaded ? (
          <span style={{ fontSize: 12, color: t.textSecondary }}>
            {tr("读取工作区访问…")}
          </span>
        ) : null}
        {loaded ? (
          <div style={{ display: "grid", gap: 10 }}>
            {!isAdmin ? (
              <antd.Alert
                type="info"
                showIcon
                message={tr("修改工作区访问需 L1 管理权限（Controller 管理员 token）")}
              />
            ) : null}
            {teamsRes?.unavailable ? (
              <antd.Alert
                type="warning"
                showIcon
                message={tr("团队列表不可用——团队名降级为自由输入")}
              />
            ) : null}
            {saveWarn ? (
              <antd.Alert type="warning" showIcon message={saveWarn} />
            ) : null}
            {saveErr ? (
              <antd.Alert type="error" showIcon message={tr("保存失败")} description={saveErr} />
            ) : null}
            <WorkspaceAccessEditor
              value={draft}
              defaultTeams={defaultTeams}
              teams={teamOptions}
              humanName={human.name}
              onChange={(next) => {
                setDraft(next);
                setDirty(true);
              }}
              tr={tr}
              t={t}
              readOnly={!isAdmin}
            />
          </div>
        ) : null}
      </div>
    </antd.Modal>
  );
}
