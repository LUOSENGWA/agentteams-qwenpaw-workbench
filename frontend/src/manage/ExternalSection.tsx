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
  listJoinCodes,
  loadExternalAgentRoster,
  saveExternalAgentRoster,
  unbindExternalAgent,
  type ExternalAgentInfo,
  type JoinCodeItem,
  type JoinStatus,
} from "../api/domains/externalAgent";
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
}: {
  isAdmin?: boolean;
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
  const [fTeam, setFTeam] = React.useState("d41");
  const [fRole, setFRole] = React.useState<"worker" | "assistant">("worker");
  const [fDisplay, setFDisplay] = React.useState("");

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

  /** 初始化：本地名册 → 行（占位）→ 逐行权威读。 */
  React.useEffect(() => {
    const ids = loadExternalAgentRoster();
    if (ids.length === 0) {
      setRows([]);
      return;
    }
    setRows(ids.map((id) => ({ id, info: null, loading: true })));
    for (const id of ids) void refreshAgent(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
    setBusy(true);
    try {
      const created = await createExternalAgent({
        name,
        team: fTeam.trim(),
        role: fRole,
        displayName: fDisplay.trim() || name,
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
  }, [fName, fTeam, fRole, fDisplay, setNotify]);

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
                {tr("Controller 无列表端点 = 本页维护的本地名册（逐 Agent 权威读）")}
              </span>
            </div>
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
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <div>
                <div style={labelStyle}>{tr("Agent 名（id，小写字母/数字/-）")}</div>
                <input
                  value={fName}
                  onChange={(e) => setFName(e.target.value)}
                  placeholder="e2e-ui-join"
                  style={inputStyle}
                />
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                <div>
                  <div style={labelStyle}>{tr("团队")}</div>
                  <input
                    value={fTeam}
                    onChange={(e) => setFTeam(e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <div style={labelStyle}>{tr("角色")}</div>
                  <select
                    value={fRole}
                    onChange={(e) =>
                      setFRole(e.target.value as "worker" | "assistant")
                    }
                    style={inputStyle}
                  >
                    <option value="worker">worker</option>
                    <option value="assistant">assistant</option>
                  </select>
                </div>
              </div>
              <div>
                <div style={labelStyle}>{tr("显示名（可选）")}</div>
                <input
                  value={fDisplay}
                  onChange={(e) => setFDisplay(e.target.value)}
                  style={inputStyle}
                />
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => void onCreate()}
                style={{
                  ...btnBase,
                  opacity: busy ? 0.6 : 1,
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
