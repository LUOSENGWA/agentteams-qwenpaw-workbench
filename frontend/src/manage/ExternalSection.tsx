/**
 * ExternalSection.tsx — 管理页「外部 Agent」域（#1681 Phase 1 管理面）。
 *
 * 契约冻结 = 方案与设计/AgentTeams/1.2.6-1.2.9+/17-产品线/外部纳管Agent
 * 接入码-契约冻结-20261201.md「管理面」段：C-1 建 Agent / C-2 发码（明文
 * 仅此一次）/ C-3 列码（状态徽章）/ C-7 解绑——全部走既有通用 Controller
 * 代理（复用 admin-token 鉴权链，零新增后端路由）。
 *
 * 布局：全页域（FULL_PAGE_SECTIONS）——顶部本机绑定态横幅 + 左：Agent
 * 名册（本地 localStorage 便利层 + 逐 Agent 权威读）与创建表单；右：选中
 * Agent 的接入码面板（发码/列码/解绑）。
 *
 * 权限：L1 管理面（ManageRail adminOnly 行 + ManagePage 域守卫）；L2
 * 账号整行不渲染。
 */
import type * as ReactNS from "react";

import {
  createExternalAgent,
  externalAgentErrorText,
  fetchExternalAgent,
  fetchJoinStatus,
  issueJoinCode,
  listExternalAgents,
  listJoinCodes,
  loadExternalAgentRoster,
  deleteExternalAgent,
  revokeJoinCode,
  saveExternalAgentRoster,
  unbindExternalAgent,
  type ExternalAgentInfo,
  type JoinCodeItem,
  type JoinStatus,
} from "../api/domains/externalAgent";
import { fetchTeamsForAccess } from "../api/domains/workspaceAccess";
import type { HumanInfo } from "../api/domains/crd";
import { useThemeColors } from "../theme";
import { useT } from "../i18n";
import { copyText } from "../util";
import { RobotIcon, RefreshIcon, DoorIcon, TrashIcon, CheckIcon } from "../components/icons";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;

interface RosterRow {
  id: string;
  info: ExternalAgentInfo | null;
  loading: boolean;
}

export default function ExternalSection({
  isAdmin = true,
  currentHuman = "",
  humans = [],
}: {
  isAdmin?: boolean;
  /** 当前登录身份对应 Human CR 名（controller-auth.name）——owner 默认值。 */
  currentHuman?: string;
  /** L1 管理面可见的 Human 列表；空时 owner 退化为当前人类输入。 */
  humans?: HumanInfo[];
}) {
  const t = useThemeColors();
  const tr = useT();


  // #1681 EN parity（round-14 UI harness E2 根因）：状态标签在组件内用 tr()
  // 求值 = locale 切换响应式；模块级 const 是 import 时快照，切换后不更新。
  const CODE_STATE_META: Record<string, { label: string; color: string }> = {
    ISSUED: { label: tr("已签发"), color: "#2f9e44" },
    CONSUMED: { label: tr("已消费"), color: "#868e96" },
    EXPIRED: { label: tr("已过期"), color: "#e8590c" },
    REVOKED: { label: tr("已撤销"), color: "#c92a2a" },
  };
  const AGENT_STATUS_LABEL: Record<string, string> = {
    unbound: tr("未绑定"),
    bound: tr("已绑定"),
    UNBOUND: tr("未绑定"),
    BOUND: tr("已绑定"),
  };

  const [rows, setRows] = React.useState<RosterRow[]>([]);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [joinStatus, setJoinStatus] = React.useState<JoinStatus | null>(null);
  const [codes, setCodes] = React.useState<JoinCodeItem[]>([]);
  const [issuedCode, setIssuedCode] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [notice, setNotice] = React.useState<{
    kind: "ok" | "err" | "info";
    text: string;
  } | null>(null);
  const [copied, setCopied] = React.useState(false);

  // 创建表单
  const [fName, setFName] = React.useState("");
  const [fTeam, setFTeam] = React.useState("");
  const [fRole, setFRole] = React.useState<"" | "worker" | "assistant">("");
  const [fDisplay, setFDisplay] = React.useState("");
  const [fOwner, setFOwner] = React.useState(currentHuman);
  const [fDelegatedTeams, setFDelegatedTeams] = React.useState<string[]>([]);
  const [teamOptions, setTeamOptions] = React.useState<string[]>([]);
  const [teamsUnavailable, setTeamsUnavailable] = React.useState(false);
  const [rosterSource, setRosterSource] = React.useState<"controller" | "local">(
    "local",
  );
  const [rosterChecked, setRosterChecked] = React.useState(false);

  // 团队候选（GET /teams，既有代理）：必须显式选择，绝不默认 d41。
  // 端点不可用时退回无默认值的自由输入（仍必填）。
  React.useEffect(() => {
    let cancelled = false;
    fetchTeamsForAccess()
      .then((res) => {
        if (cancelled) return;
        setTeamOptions(res.teams);
        setTeamsUnavailable(res.unavailable);
      })
      .catch(() => {
        if (!cancelled) setTeamsUnavailable(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);
  React.useEffect(() => {
    if (!fOwner && currentHuman) setFOwner(currentHuman);
  }, [currentHuman, fOwner]);
  const ownerOptions = React.useMemo(() => {
    const names = new Map<string, string>();
    for (const h of humans) {
      if (h && typeof h.name === "string" && h.name) {
        names.set(h.name, h.displayName || h.name);
      }
    }
    if (currentHuman && !names.has(currentHuman)) {
      names.set(currentHuman, currentHuman);
    }
    return [...names.entries()].map(([name, label]) => ({ name, label }));
  }, [humans, currentHuman]);

  const setNotify = React.useCallback(
    (kind: "ok" | "err" | "info", text: string) =>
      setNotice({ kind, text }),
    [],
  );

  /** 刷新单个 Agent 权威数据（名册行数据源）。 */
  const refreshAgent = React.useCallback(
    async (id: string): Promise<ExternalAgentInfo | null> => {
      try {
        const info = await fetchExternalAgent(id);
        setRows((prev) =>
          prev.map((r) => (r.id === id ? { ...r, info, loading: false } : r)),
        );
        return info;
      } catch (err) {
        setRows((prev) =>
          prev.map((r) =>
            r.id === id
              ? { ...r, loading: false, info: r.info || { id, name: id } }
              : r,
          ),
        );
        setNotify("err", externalAgentErrorText(err));
        return null;
      }
    },
    [setNotify],
  );

  /** 初始化：优先尝试 Controller Agent 列表；无列表端点（404/405）→
   * 回退本地名册 + 逐 Agent 权威读（诚实降级，不伪造行）。 */
  React.useEffect(() => {
    let cancelled = false;
    const ids = loadExternalAgentRoster();
    if (ids.length > 0) {
      setRows(ids.map((id) => ({ id, info: null, loading: true })));
    }
    void (async () => {
      try {
        const listed = await listExternalAgents();
        if (cancelled) return;
        if (!listed.unavailable) {
          setRosterSource("controller");
          setRosterChecked(true);
          setRows(
            listed.items.map((info) => ({
              id: info.id || info.name,
              info,
              loading: false,
            })),
          );
          return;
        }
      } catch (err) {
        if (cancelled) return;
        setNotify(
          "info",
          tr("读取 Controller Agent 列表失败，回退本地名册：") +
            externalAgentErrorText(err),
        );
      }
      if (cancelled) return;
      setRosterSource("local");
      setRosterChecked(true);
      for (const id of ids) void refreshAgent(id);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const refreshRoster = React.useCallback(async () => {
    try {
      const listed = await listExternalAgents();
      if (!listed.unavailable) {
        setRosterSource("controller");
        setRosterChecked(true);
        setRows(
          listed.items.map((info) => ({
            id: info.id || info.name,
            info,
            loading: false,
          })),
        );
        return;
      }
    } catch (err) {
      setNotify(
        "info",
        tr("读取 Controller Agent 列表失败，使用本地名册：") +
          externalAgentErrorText(err),
      );
    }
    setRosterSource("local");
    setRosterChecked(true);
  }, [setNotify, tr]);

  /** 本机绑定态（join 域端点）。 */
  const refreshJoinStatus = React.useCallback(async () => {
    try {
      const st = await fetchJoinStatus();
      setJoinStatus(st);
    } catch {
      setJoinStatus(null);
    }
  }, []);
  React.useEffect(() => {
    void refreshJoinStatus();
  }, [refreshJoinStatus]);

  /** 选中 Agent → 拉码列表 + 权威数据。 */
  const selectAgent = React.useCallback(
    async (id: string) => {
      setSelectedId(id);
      setIssuedCode(null);
      setCodes([]);
      void refreshAgent(id);
      try {
        setCodes(await listJoinCodes(id));
      } catch (err) {
        setNotify("err", externalAgentErrorText(err));
      }
    },
    [refreshAgent, setNotify],
  );

  /** C-1：创建。 */
  const onCreate = React.useCallback(async () => {
    const name = fName.trim();
    if (!name || !fTeam.trim()) {
      setNotify("err", tr("Agent 名与团队名必填"));
      return;
    }
    if (!fRole) {
      setNotify("err", tr("请选择角色"));
      return;
    }
    if (!fOwner.trim()) {
      setNotify("err", tr("归属人（ownerHuman）必填"));
      return;
    }
    setBusy(true);
    try {
      const created = await createExternalAgent({
        name,
        team: fTeam.trim(),
        role: fRole,
        displayName: fDisplay.trim() || name,
        ownerHuman: fOwner.trim(),
        ...(fDelegatedTeams.length > 0
          ? { delegatedTeams: fDelegatedTeams }
          : {}),
      });
      const id = created.id || name;
      const roster = loadExternalAgentRoster();
      if (!roster.includes(id)) {
        saveExternalAgentRoster([id, ...roster]);
      }
      setRows((prev) => [
        { id, info: created, loading: false },
        ...prev,
      ]);
      setFName("");
      setFDisplay("");
      setFDelegatedTeams([]);
      setSelectedId(id);
      setIssuedCode(null);
      setCodes([]);
      setNotify("ok", tr("Agent 创建成功：") + id);
      try {
        setCodes(await listJoinCodes(id));
      } catch {
        /* 新 Agent 无码 = 空列表是正常态 */
      }
    } catch (err) {
      setNotify("err", externalAgentErrorText(err));
    } finally {
      setBusy(false);
    }
  }, [fName, fTeam, fRole, fDisplay, fOwner, fDelegatedTeams, setNotify]);

  /** C-2：发码（明文 code 仅此一次 = 展示 + 一键复制，不回后端）。 */
  const onIssueCode = React.useCallback(async () => {
    if (!selectedId) return;
    setBusy(true);
    try {
      const issued = await issueJoinCode(selectedId);
      if (issued && issued.code) {
        setIssuedCode(issued.code);
        setCopied(false);
        setNotify(
          "info",
          tr("接入码已签发（仅此一次明文展示，请立即复制并交付给目标 QwenPaw 宿主）"),
        );
        try {
          setCodes(await listJoinCodes(selectedId));
        } catch {
          /* 列表刷新失败不影响发码结果展示 */
        }
      } else {
        setNotify("err", tr("Controller 未返回接入码"));
      }
    } catch (err) {
      setNotify("err", externalAgentErrorText(err));
    } finally {
      setBusy(false);
    }
  }, [selectedId, setNotify]);

  /** C-7：解绑（破坏性 → confirm）。 */
  const onUnbind = React.useCallback(async () => {
    if (!selectedId) return;
    if (!window.confirm(tr("确认解绑该外部 Agent？其绑定凭证将立即失效。"))) return;
    setBusy(true);
    try {
      await unbindExternalAgent(selectedId);
      const info = await refreshAgent(selectedId);
      if (info) {
        setNotify("ok", tr("已解绑：") + info.name + " (status=" + (info.status || "?") + ")");
      } else {
        setNotify("ok", tr("解绑指令已送达"));
      }
    } catch (err) {
      setNotify("err", externalAgentErrorText(err));
    } finally {
      setBusy(false);
    }
  }, [selectedId, refreshAgent, setNotify]);

  const onDelete = React.useCallback(async () => {
    if (!selectedId) return;
    if (
      !window.confirm(
        tr(
          "确认删除该外部 Agent？将永久删除 CR 并撤销其 Matrix 身份（不可恢复）。",
        ),
      )
    ) {
      return;
    }
    const id = selectedId;
    setBusy(true);
    try {
      await deleteExternalAgent(id);
      saveExternalAgentRoster(
        loadExternalAgentRoster().filter((x) => x !== id),
      );
      setRows((prev) => prev.filter((r) => r.id !== id));
      setSelectedId(null);
      setIssuedCode(null);
      setCodes([]);
      setNotify("ok", tr("已删除：") + id);
      void refreshRoster();
    } catch (err) {
      setNotify("err", externalAgentErrorText(err));
    } finally {
      setBusy(false);
    }
  }, [selectedId, refreshRoster, setNotify, tr]);

  /** 刷新当前选中 Agent 的码列表。 */
  const onRefreshCodes = React.useCallback(async () => {
    if (!selectedId) return;
    try {
      setCodes(await listJoinCodes(selectedId));
      await refreshAgent(selectedId);
    } catch (err) {
      setNotify("err", externalAgentErrorText(err));
    }
  }, [selectedId, refreshAgent, setNotify]);

  /** C-4 扩展（#1811）：撤销单个未消费接入码。 */
  const onRevokeCode = React.useCallback(
    async (codeId: string) => {
      if (!selectedId) return;
      if (!window.confirm(tr("确认撤销该接入码？撤销后立即失效，不可再兑换。"))) {
        return;
      }
      setBusy(true);
      try {
        await revokeJoinCode(selectedId, codeId);
        setNotify("ok", tr("接入码已撤销"));
        try {
          setCodes(await listJoinCodes(selectedId));
        } catch {
          /* 列表刷新失败不影响撤销结果 */
        }
        await refreshAgent(selectedId);
      } catch (err) {
        setNotify("err", externalAgentErrorText(err));
      } finally {
        setBusy(false);
      }
    },
    [selectedId, refreshAgent, setNotify, tr],
  );

  if (!isAdmin) {
    return (
      <div style={{ padding: 24, color: t.textSecondary, fontSize: 13 }}>
        {tr("需要 L1 管理员身份才能管理外部 Agent")}
      </div>
    );
  }

  const cardStyle: ReactNS.CSSProperties = {
    border: "1px solid " + t.border,
    borderRadius: 10,
    background: t.cardBg,
    padding: 14,
  };
  const labelStyle: ReactNS.CSSProperties = {
    fontSize: 12,
    color: t.textSecondary,
    marginBottom: 4,
  };
  const inputStyle: ReactNS.CSSProperties = {
    width: "100%",
    boxSizing: "border-box",
    padding: "7px 10px",
    borderRadius: 6,
    border: "1px solid " + t.border,
    background: t.bg,
    color: t.text,
    fontSize: 13,
  };
  const btnBase: ReactNS.CSSProperties = {
    padding: "7px 14px",
    borderRadius: 6,
    border: "1px solid " + t.border,
    background: t.cardBg,
    color: t.text,
    fontSize: 13,
    cursor: "pointer",
  };
  const noticeColor =
    notice && notice.kind === "err"
      ? "#c92a2a"
      : notice && notice.kind === "ok"
        ? "#2f9e44"
        : t.textSecondary;

  const selRow = rows.find((r) => r.id === selectedId) || null;

  return (
    <div
      style={{
        height: "100%",
        overflow: "auto",
        display: "flex",
        flexDirection: "column",
        gap: 10,
        padding: 16,
      }}
    >
      {/* ── 本机绑定态横幅 ── */}
      <div style={cardStyle}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <DoorIcon size={15} style={{ color: t.textSecondary }} />
          <span style={{ fontSize: 13, fontWeight: 600 }}>
            {tr("本机绑定态（外部纳管 Agent 视角）")}
          </span>
          <button
            type="button"
            aria-label={tr("刷新绑定态")}
            onClick={() => void refreshJoinStatus()}
            style={{ ...btnBase, padding: "4px 8px", marginLeft: "auto" }}
          >
            <RefreshIcon size={13} />
          </button>
        </div>
        <div style={{ marginTop: 8, fontSize: 12.5, color: noticeColor === "#c92a2a" ? t.text : t.textSecondary, lineHeight: 1.7 }}>
          {!joinStatus ? (
            tr("读取中…")
          ) : joinStatus.bound ? (
            <span>
              {tr("本机已绑定为")}{" "}
              <b>
                {(joinStatus.agent && joinStatus.agent.name) || "?"}
              </b>{" "}
              （{joinStatus.team || "?"} / {joinStatus.role || "?"}），{tr("凭证有效期至")}{" "}
              {joinStatus.expiresAt || "?"}
            </span>
          ) : (
            <span>
              {tr("本机未绑定")}
              {joinStatus.reason ? "（" + joinStatus.reason + "）" : ""}
              {" —— "}
              {tr("在目标 QwenPaw 宿主聊天框输入 /join <接入码> 完成绑定")}
            </span>
          )}
        </div>
      </div>

      {/* ── 通知行 ── */}
      {notice ? (
        <div
          style={{
            fontSize: 12.5,
            color: noticeColor,
            padding: "6px 10px",
            borderRadius: 6,
            border: "1px dashed " + t.border,
          }}
        >
          {notice.text}
        </div>
      ) : null}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(320px, 5fr) minmax(360px, 7fr)",
          gap: 10,
          flex: 1,
          minHeight: 0,
        }}
      >
        {/* ── 左栏：名册 + 创建表单 ── */}
        <div style={{ display: "flex", flexDirection: "column", gap: 10, minHeight: 0 }}>
          <div style={cardStyle}>
            <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>
              <RobotIcon size={14} style={{ display: "inline", verticalAlign: "-2px", marginRight: 6 }} />
              {tr("外部 Agent 名册")}
              <span style={{ fontSize: 11, fontWeight: 400, color: t.textSecondary, marginLeft: 8 }}>
                {rosterSource === "controller"
                  ? tr("Controller Agent 列表（GET /api/v1/agents，权威）")
                  : tr("Controller 无 Agent 列表端点（GET /api/v1/agents → 404/405）= 本地名册（逐 Agent 权威读）")}
              </span>
              <button
                type="button"
                aria-label={tr("刷新外部 Agent 列表")}
                title={tr("刷新外部 Agent 列表")}
                onClick={() => void refreshRoster()}
                style={{ ...btnBase, padding: "4px 8px", marginLeft: 8 }}
              >
                <RefreshIcon size={13} />
              </button>
            </div>
            {rosterChecked && rosterSource === "local" ? (
              <div
                style={{
                  fontSize: 11.5,
                  color: t.textSecondary,
                  marginBottom: 6,
                }}
              >
                {tr("Controller 尚未提供 Agent 列表 API，已诚实回退本地名册；不显示未验证的 Agent。")}
              </div>
            ) : null}
            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              {rows.length === 0 ? (
                <div style={{ fontSize: 12.5, color: t.textSecondary, padding: 8 }}>
                  {tr("名册为空——先在下方创建外部 Agent")}
                </div>
              ) : (
                rows.map((row) => {
                  const active = row.id === selectedId;
                  const info = row.info;
                  return (
                    <button
                      key={row.id}
                      type="button"
                      onClick={() => void selectAgent(row.id)}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        padding: "8px 10px",
                        borderRadius: 8,
                        border: "none",
                        cursor: "pointer",
                        background: active ? t.accentBg : "transparent",
                        color: t.text,
                        textAlign: "left",
                        fontSize: 13,
                      }}
                    >
                      <span style={{ fontWeight: active ? 700 : 400 }}>{row.id}</span>
                      <span
                        style={{
                          marginLeft: "auto",
                          fontSize: 11.5,
                          color: t.textSecondary,
                        }}
                      >
                        {row.loading
                          ? tr("读取中…")
                          : AGENT_STATUS_LABEL[
                              (info && info.status) || ""
                            ] ||
                            (info && info.status) ||
                            "?"}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          <div style={cardStyle}>
            <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>
              {tr("创建外部 Agent（C-1）")}
            </div>
            <div
              style={{
                fontSize: 11.5,
                color: t.textSecondary,
                lineHeight: 1.6,
                marginBottom: 8,
              }}
            >
              {tr("外部纳管 Agent（owner=human，runtime=qwenpaw；role 必选：assistant=秘书（owner 绑定），worker=团队成员（归团队管））。")}
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <div>
                <div style={labelStyle}>{tr("Agent 名（id，小写字母/数字/-）")}</div>
                <input
                  aria-label={tr("Agent 名（id，小写字母/数字/-）")}
                  value={fName}
                  onChange={(e) => setFName(e.target.value)}
                  placeholder="e2e-ui-join"
                  style={inputStyle}
                />
              </div>
              <div>
                <div style={labelStyle}>{tr("归属人（Owner Human）")}</div>
                {ownerOptions.length > 0 ? (
                  <select
                    data-external-owner-select="1"
                    aria-label={tr("归属人（Owner Human）")}
                    value={fOwner}
                    onChange={(e) => setFOwner(e.target.value)}
                    style={inputStyle}
                  >
                    <option value="">{tr("请选择归属人")}</option>
                    {ownerOptions.map((o) => (
                      <option key={o.name} value={o.name}>
                        {o.label === o.name ? o.name : `${o.label} (${o.name})`}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    data-external-owner-input="1"
                    aria-label={tr("归属人（Owner Human）")}
                    value={fOwner}
                    onChange={(e) => setFOwner(e.target.value)}
                    placeholder={currentHuman || "admin"}
                    style={inputStyle}
                  />
                )}
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                <div>
                  <div style={labelStyle}>{tr("团队")}</div>
                  {teamOptions.length > 0 ? (
                    <select
                      data-external-team-select="1"
                      aria-label={tr("团队")}
                      value={fTeam}
                      onChange={(e) => setFTeam(e.target.value)}
                      style={inputStyle}
                    >
                      <option value="">{tr("请选择团队")}</option>
                      {teamOptions.map((name) => (
                        <option key={name} value={name}>
                          {name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      data-external-team-input="1"
                      aria-label={tr("团队")}
                      value={fTeam}
                      onChange={(e) => setFTeam(e.target.value)}
                      placeholder={
                        teamsUnavailable
                          ? tr("团队列表不可用，请手动输入团队名")
                          : tr("团队名")
                      }
                      style={inputStyle}
                    />
                  )}
                </div>
                <div>
                  <div style={labelStyle}>{tr("角色")}</div>
                  <select
                    data-external-role-select="1"
                    aria-label={tr("角色")}
                    value={fRole}
                    onChange={(e) =>
                      setFRole(e.target.value as "" | "worker" | "assistant")
                    }
                    style={inputStyle}
                  >
                    <option value="">{tr("请选择角色")}</option>
                    <option value="assistant">{tr("assistant（秘书）")}</option>
                    <option value="worker">{tr("worker（团队成员）")}</option>
                  </select>
                </div>
              </div>
              {teamOptions.length > 0 ? (
                <div>
                  <div style={labelStyle}>{tr("委托团队（可选）")}</div>
                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      gap: "4px 12px",
                      fontSize: 12,
                      color: t.text,
                    }}
                  >
                    {teamOptions.map((team) => (
                      <label key={team} style={{ display: "inline-flex", gap: 4 }}>
                        <input
                          type="checkbox"
                          aria-label={`${tr("委托团队（可选）")}: ${team}`}
                          checked={fDelegatedTeams.includes(team)}
                          onChange={(e) =>
                            setFDelegatedTeams((prev) =>
                              e.target.checked
                                ? [...prev, team]
                                : prev.filter((x) => x !== team),
                            )
                          }
                        />
                        {team}
                      </label>
                    ))}
                  </div>
                </div>
              ) : null}
              <div>
                <div style={labelStyle}>{tr("显示名（可选）")}</div>
                <input
                  aria-label={tr("显示名（可选）")}
                  value={fDisplay}
                  onChange={(e) => setFDisplay(e.target.value)}
                  style={inputStyle}
                />
              </div>
              <button
                type="button"
                disabled={
                  busy || !fName.trim() || !fTeam.trim() || !fOwner.trim()
                }
                onClick={() => void onCreate()}
                style={{
                  ...btnBase,
                  opacity:
                    busy || !fName.trim() || !fTeam.trim() || !fOwner.trim()
                      ? 0.6
                      : 1,
                  fontWeight: 600,
                }}
              >
                {busy ? tr("创建中…") : tr("创建")}
              </button>
            </div>
          </div>
        </div>

        {/* ── 右栏：选中 Agent 的接入码面板 ── */}
        <div style={{ display: "flex", flexDirection: "column", gap: 10, minHeight: 0 }}>
          {!selRow ? (
            <div style={{ ...cardStyle, color: t.textSecondary, fontSize: 12.5 }}>
              {tr("先在左侧选中一个外部 Agent，再发码 / 列码 / 解绑")}
            </div>
          ) : (
            <>
              <div style={cardStyle}>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    fontSize: 13,
                    fontWeight: 600,
                  }}
                >
                  <span>{selRow.id}</span>
                  <span
                    style={{
                      fontSize: 11.5,
                      fontWeight: 400,
                      color: t.textSecondary,
                    }}
                  >
                    {selRow.info
                      ? (selRow.info.team || "?") +
                        " / " +
                        (selRow.info.role || "?") +
                        " / " +
                        (AGENT_STATUS_LABEL[selRow.info.status || ""] ||
                          selRow.info.status ||
                          "?")
                      : tr("读取中…")}
                  </span>
                  <button
                    type="button"
                    aria-label={tr("刷新接入码")}
                    onClick={() => void onRefreshCodes()}
                    style={{
                      ...btnBase,
                      padding: "4px 8px",
                      marginLeft: "auto",
                    }}
                  >
                    <RefreshIcon size={13} />
                  </button>
                </div>
                {selRow.info?.ownerHuman ? (
                  <div
                    style={{
                      marginTop: 6,
                      fontSize: 11.5,
                      color: t.textSecondary,
                    }}
                  >
                    {tr("归属人")}：{selRow.info.ownerHuman}
                    {selRow.info.delegatedTeams &&
                    selRow.info.delegatedTeams.length > 0
                      ? ` · ${tr("委托团队")}：${selRow.info.delegatedTeams.join(", ")}`
                      : ""}
                  </div>
                ) : null}

                {issuedCode ? (
                  <div
                    style={{
                      marginTop: 10,
                      padding: 10,
                      borderRadius: 8,
                      border: "1px solid #2f9e44",
                      background: t.bg,
                    }}
                  >
                    <div
                      style={{
                        fontSize: 12,
                        color: "#2f9e44",
                        fontWeight: 600,
                        marginBottom: 6,
                      }}
                    >
                      <CheckIcon size={13} style={{ display: "inline", verticalAlign: "-2px", marginRight: 4 }} />
                      {tr("新接入码（仅此一次明文，复制后不可再查看）")}
                    </div>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                      }}
                    >
                      <code
                        style={{
                          flex: 1,
                          fontSize: 12.5,
                          fontFamily: "ui-monospace, monospace",
                          wordBreak: "break-all",
                          color: t.text,
                        }}
                      >
                        {issuedCode}
                      </code>
                      <button
                        type="button"
                        disabled={copied}
                        onClick={() => {
                          copyText(issuedCode, (ok) => setCopied(ok));
                        }}
                        style={{
                          ...btnBase,
                          opacity: copied ? 0.6 : 1,
                          whiteSpace: "nowrap",
                        }}
                      >
                        {copied ? tr("已复制") : tr("复制")}
                      </button>
                    </div>
                  </div>
                ) : null}

                <div
                  style={{
                    marginTop: 10,
                    display: "flex",
                    gap: 8,
                    flexWrap: "wrap",
                  }}
                >
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void onIssueCode()}
                    style={{
                      ...btnBase,
                      opacity: busy ? 0.6 : 1,
                      fontWeight: 600,
                    }}
                  >
                    {tr("签发接入码（C-2，默认 24h）")}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void onUnbind()}
                    style={{
                      ...btnBase,
                      opacity: busy ? 0.6 : 1,
                      color: "#c92a2a",
                    }}
                  >
                    <TrashIcon size={13} style={{ display: "inline", verticalAlign: "-2px", marginRight: 4 }} />
                    {tr("解绑（C-7）")}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void onDelete()}
                    style={{
                      ...btnBase,
                      opacity: busy ? 0.6 : 1,
                      color: "#c92a2a",
                    }}
                  >
                    {tr("删除")}
                  </button>
                </div>
              </div>

              <div style={{ ...cardStyle, flex: 1, minHeight: 0 }}>
                <div
                  style={{
                    fontSize: 13,
                    fontWeight: 600,
                    marginBottom: 8,
                  }}
                >
                  {tr("接入码列表（C-3，不含明文）")}
                </div>
                {codes.length === 0 ? (
                  <div style={{ fontSize: 12.5, color: t.textSecondary }}>
                    {tr("暂无接入码")}
                  </div>
                ) : (
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: 4,
                      overflow: "auto",
                    }}
                  >
                    {codes.map((c) => {
                      const meta =
                        CODE_STATE_META[c.state] ||
                        { label: c.state, color: t.textSecondary };
                      return (
                        <div
                          key={c.codeId}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 8,
                            padding: "6px 8px",
                            borderRadius: 6,
                            border: "1px solid " + t.border,
                            fontSize: 12,
                          }}
                        >
                          <code
                            style={{
                              fontSize: 11.5,
                              fontFamily: "ui-monospace, monospace",
                              color: t.textSecondary,
                            }}
                          >
                            {c.codeId}
                          </code>
                          <span
                            style={{
                              marginLeft: "auto",
                              fontSize: 11,
                              fontWeight: 600,
                              color: meta.color,
                            }}
                          >
                            {meta.label}
                          </span>
                          {c.expiresAt ? (
                            <span
                              style={{
                                fontSize: 11,
                                color: t.textSecondary,
                              }}
                            >
                              {tr("过期")} {c.expiresAt}
                            </span>
                          ) : null}
                          {c.state === "ISSUED" ? (
                            <button
                              type="button"
                              disabled={busy}
                              data-external-code-revoke={c.codeId}
                              onClick={() => void onRevokeCode(c.codeId)}
                              style={{
                                ...btnBase,
                                padding: "2px 8px",
                                fontSize: 11,
                                color: "#c92a2a",
                                opacity: busy ? 0.6 : 1,
                              }}
                            >
                              {tr("撤销")}
                            </button>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
