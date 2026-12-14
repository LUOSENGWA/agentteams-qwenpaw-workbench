/**
 * JoinSection.tsx — user-facing 「接入/纳管」 top tab.
 *
 * This is the local QwenPaw assistant's own AgentTeams identity:
 * - token input + one-click exchange via the plugin's existing
 *   /agentteams-proxy/join/{exchange,status,revoke} endpoints;
 * - bound/unbound/revoked badge and the real identity (name/team/role/Matrix
 *   account) once bound;
 * - explicit note that this is NOT the human L1/L2 workbench login;
 * - task/progress entry: the external-agent task API does not exist yet
 *   (controller Team/Task/auth pending) so this renders an honest placeholder
 *   instead of fabricating task data.
 *
 * Secrets (join code, binding token, Matrix access token/password) are never
 * rendered, copied into localStorage, or logged. The exchange response is
 * reduced through joinStatusFromExchange() (display whitelist only).
 */
import type * as ReactNS from "react";

import {
  exchangeJoinCode,
  externalAgentErrorText,
  fetchJoinStatus,
  revokeJoinBinding,
  type JoinStatus,
} from "../api/domains/externalAgent";
import {
  joinBindingState,
  joinStatusFromExchange,
  safeJoinIdentity,
} from "../lib/joinEntry";
import { useTabActive } from "../tabActivity";
import { useThemeColors } from "../theme";
import { useT } from "../i18n";
import {
  CheckIcon,
  DoorIcon,
  RefreshIcon,
  RobotIcon,
  TargetIcon,
} from "./icons";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;

interface JoinSectionProps {
  /** Optional seeded status (SSR/tests); production always fetches /join/status. */
  initialStatus?: JoinStatus | null;
}

type Notice = { kind: "ok" | "err" | "info"; text: string } | null;

export default function JoinSection({ initialStatus }: JoinSectionProps = {}) {
  const t = useThemeColors();
  const tr = useT();
  const active = useTabActive("join");

  const [status, setStatus] = React.useState<JoinStatus | null>(
    initialStatus ?? null,
  );
  const [token, setToken] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [refreshing, setRefreshing] = React.useState(false);
  const [notice, setNotice] = React.useState<Notice>(null);

  const notify = React.useCallback(
    (kind: "ok" | "err" | "info", text: string) =>
      setNotice({ kind, text }),
    [],
  );

  const refreshStatus = React.useCallback(async () => {
    setRefreshing(true);
    try {
      const st = await fetchJoinStatus();
      setStatus(st);
    } catch (err) {
      notify("err", externalAgentErrorText(err));
    } finally {
      setRefreshing(false);
    }
  }, [notify]);

  // Entering the tab refreshes the binding state. Seeded SSR/test status skips
  // the network call.
  React.useEffect(() => {
    if (!active) return;
    if (initialStatus !== undefined) return;
    void refreshStatus();
  }, [active, initialStatus, refreshStatus]);

  const onJoin = React.useCallback(async () => {
    const code = token.trim();
    if (!code) {
      notify("err", tr("请输入接入码"));
      return;
    }
    setBusy(true);
    try {
      const result = await exchangeJoinCode(code);
      const safe = joinStatusFromExchange(result);
      setStatus(safe);
      notify("ok", tr("绑定成功：本机 QwenPaw 助手已接入 AgentTeams"));
      // Authoritative status includes the local safe Matrix identity. Keep the
      // exchange-derived display state if this secondary read fails.
      try {
        const st = await fetchJoinStatus();
        if (st && st.bound) {
          setStatus(st);
        }
      } catch {
        /* keep the exchange-derived display state */
      }
    } catch (err) {
      notify("err", externalAgentErrorText(err));
    } finally {
      // Join codes are one-time secrets: clear the input after every submit.
      setToken("");
      setBusy(false);
    }
  }, [token, notify, tr]);

  const onRevoke = React.useCallback(async () => {
    if (!window.confirm(tr("确认解除本机绑定？本机助手的绑定凭证将立即失效。"))) {
      return;
    }
    setBusy(true);
    try {
      await revokeJoinBinding();
      setStatus({ bound: false, reason: "revoked", state: "revoked" });
      notify("ok", tr("已解除本机绑定（已撤销）"));
      try {
        const st = await fetchJoinStatus();
        if (st && !st.bound) {
          setStatus(st);
        }
      } catch {
        /* optimistic revoked state is already truthful after revoke success */
      }
    } catch (err) {
      notify("err", externalAgentErrorText(err));
    } finally {
      setBusy(false);
    }
  }, [notify, tr]);

  const state = joinBindingState(status);
  const identity = safeJoinIdentity(status);
  const stateLabel =
    state === "bound"
      ? tr("已绑定")
      : state === "revoked"
        ? tr("已撤销")
        : tr("未绑定");
  const stateColor =
    state === "bound"
      ? "#2f9e44"
      : state === "revoked"
        ? "#c92a2a"
        : t.textSecondary;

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
    flex: 1,
    minWidth: 0,
    boxSizing: "border-box",
    padding: "8px 10px",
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
    whiteSpace: "nowrap",
  };
  const noticeColor =
    notice && notice.kind === "err"
      ? "#c92a2a"
      : notice && notice.kind === "ok"
        ? "#2f9e44"
        : t.textSecondary;

  const rows: { key: string; label: string; value: string }[] = [
    { key: "name", label: tr("助手名称"), value: identity.agentName || "—" },
    { key: "team", label: tr("团队"), value: identity.team || "—" },
    { key: "role", label: tr("角色"), value: identity.role || "—" },
    {
      key: "matrix",
      label: tr("Matrix 账号"),
      value: identity.matrixUserId || "—",
    },
    {
      key: "homeserver",
      label: tr("Homeserver"),
      value: identity.homeserverUrl || "—",
    },
    {
      key: "expires",
      label: tr("凭证有效期至"),
      value: identity.expiresAt || "—",
    },
  ];
  if (identity.channelAgentId) {
    rows.push({
      key: "channel",
      label: tr("本机 Matrix 频道 Agent"),
      value: identity.channelAgentId,
    });
  }
  if (identity.rooms.length > 0) {
    rows.push({
      key: "rooms",
      label: tr("已加入房间"),
      value: String(identity.rooms.length),
    });
  }

  return (
    <div
      style={{
        height: "100%",
        overflow: "auto",
        padding: 16,
        boxSizing: "border-box",
      }}
    >
      <div
        style={{
          maxWidth: 960,
          margin: "0 auto",
          display: "flex",
          flexDirection: "column",
          gap: 12,
        }}
      >
        <div style={{ ...cardStyle, borderStyle: "dashed" }}>
          <div
            style={{
              fontSize: 12.5,
              lineHeight: 1.7,
              color: t.textSecondary,
            }}
          >
            {tr(
              "此入口绑定的是本机 QwenPaw 助手的 AgentTeams 身份（外部纳管 Agent），不是人类管理员/用户登录；人类 L1/L2 登录在「配置」页单独管理，两套凭证互不混用。",
            )}
          </div>
        </div>

        {notice ? (
          <div
            data-join-notice={notice.kind}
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

        <div style={cardStyle}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              fontSize: 14,
              fontWeight: 700,
              marginBottom: 8,
            }}
          >
            <DoorIcon size={16} style={{ color: t.textSecondary }} />
            {tr("接入/纳管")}
          </div>
          <div
            style={{
              fontSize: 12.5,
              color: t.textSecondary,
              lineHeight: 1.7,
              marginBottom: 10,
            }}
          >
            {tr(
              "输入接入码并一键入群，把本机 QwenPaw 助手接入 AgentTeams（也可在聊天框输入 /join <接入码>）。接入码只提交给本机插件，不在页面或日志回显。",
            )}
          </div>
          <div style={labelStyle}>{tr("接入码（Token）")}</div>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <input
              id="wb-join-token"
              data-join-token="1"
              type="password"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder={tr("JN-…")}
              autoComplete="off"
              spellCheck={false}
              aria-label={tr("接入码（Token）")}
              style={inputStyle}
            />
            <button
              type="button"
              data-join-submit="1"
              disabled={busy || !token.trim()}
              onClick={() => void onJoin()}
              style={{
                ...btnBase,
                opacity: busy || !token.trim() ? 0.6 : 1,
                fontWeight: 600,
              }}
            >
              {busy ? tr("入群中…") : tr("一键入群")}
            </button>
          </div>
        </div>

        <div style={cardStyle} data-join-status-card="1">
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              fontSize: 14,
              fontWeight: 700,
              marginBottom: 8,
            }}
          >
            <RobotIcon size={16} style={{ color: t.textSecondary }} />
            {tr("本机助手绑定态")}
            <span
              data-join-state={state}
              style={{
                marginLeft: "auto",
                fontSize: 11.5,
                fontWeight: 700,
                color: stateColor,
                border: "1px solid " + stateColor,
                borderRadius: 10,
                padding: "1px 8px",
              }}
            >
              {stateLabel}
            </span>
            <button
              type="button"
              data-join-refresh="1"
              aria-label={tr("刷新绑定态")}
              title={tr("刷新绑定态")}
              disabled={refreshing}
              onClick={() => void refreshStatus()}
              style={{
                ...btnBase,
                padding: "4px 8px",
                opacity: refreshing ? 0.6 : 1,
              }}
            >
              <RefreshIcon size={13} />
            </button>
          </div>

          {state === "bound" ? (
            <div data-join-identity="1">
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
                  gap: 8,
                }}
              >
                {rows.map((row) => (
                  <div key={row.key} style={{ minWidth: 0 }}>
                    <div style={labelStyle}>{row.label}</div>
                    <div
                      style={{
                        fontSize: 13,
                        color: t.text,
                        wordBreak: "break-all",
                      }}
                    >
                      {row.value}
                    </div>
                  </div>
                ))}
              </div>
              <div style={{ marginTop: 10 }}>
                <button
                  type="button"
                  data-join-revoke="1"
                  disabled={busy}
                  onClick={() => void onRevoke()}
                  style={{
                    ...btnBase,
                    opacity: busy ? 0.6 : 1,
                    color: "#c92a2a",
                  }}
                >
                  {tr("解除绑定（撤销）")}
                </button>
              </div>
            </div>
          ) : state === "revoked" ? (
            <div style={{ fontSize: 12.5, color: t.textSecondary, lineHeight: 1.7 }}>
              {tr(
                "本机绑定已撤销或已失效；可重新输入接入码完成绑定（同一 Agent 身份保留，无需重新创建）。",
              )}
            </div>
          ) : (
            <div style={{ fontSize: 12.5, color: t.textSecondary, lineHeight: 1.7 }}>
              {tr(
                "本机尚未绑定。输入接入码完成绑定，或在 QwenPaw 聊天框输入 /join <接入码>。",
              )}
            </div>
          )}
        </div>

        <div style={cardStyle} data-join-task-placeholder="1">
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              fontSize: 14,
              fontWeight: 700,
              marginBottom: 8,
            }}
          >
            <TargetIcon size={16} style={{ color: t.textSecondary }} />
            {tr("团队与任务")}
          </div>
          {state === "bound" ? (
            <div style={{ fontSize: 12.5, color: t.textSecondary, lineHeight: 1.8 }}>
              <div>
                <CheckIcon
                  size={12}
                  style={{
                    display: "inline",
                    verticalAlign: "-1px",
                    marginRight: 4,
                    color: "#2f9e44",
                  }}
                />
                {tr("团队")}：<b>{identity.team || "—"}</b> · {tr("角色")}：
                <b>{identity.role || "—"}</b>
              </div>
              <div style={{ marginTop: 8 }} data-join-task-placeholder-text="1">
                {tr(
                  "助手任务/进度接口尚未就绪（等待 controller 的 Team/Task/auth 支持）；当前只展示真实绑定身份，不伪造任务数据。",
                )}
              </div>
            </div>
          ) : (
            <div style={{ fontSize: 12.5, color: t.textSecondary, lineHeight: 1.7 }}>
              {tr("绑定后在这里显示本机助手的团队与任务。")}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
