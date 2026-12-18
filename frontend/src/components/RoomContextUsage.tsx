// 会话上下文用量 / 压缩 / 取消（Controller 1.3.0、Dashboard #380/#390）。
//
// 环放在输入框左侧：阈值 <50% 绿 / ≥50% 黄 / ≥65% 橙 / ≥80% 红；群聊取
// 房间内已知 Agent 的最大占比 + people glyph。刷新时机 = 进房、回复完成
// （sending true→false）、手动刷新、排队/压缩中（仅面板可见时轮询）；空闲不轮询。
import type * as ReactNS from "react";
import {
  fetchChatContext,
  compactChatContext,
  cancelChatContext,
  listRoomAgentIdentities,
  httpErrorDetail,
  type ChatContextUsage,
  type RoomAgentIdentity,
  type TeamRoom,
} from "../api";
import {
  compactContextTokens,
  contextNeedsPoll,
  contextPercentLabel,
  contextRatio,
  contextRingColor,
  contextStatusKey,
  pickRoomAgents,
  shouldRetryUnavailableContext,
} from "../lib/chatContext";
import { useT } from "../i18n";
import { useThemeColors } from "../theme";
import { UsersIcon } from "./icons";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;
const antd = host.antd;

interface Row {
  agent: RoomAgentIdentity;
  usage: ChatContextUsage | null;
  error: string;
}

function ContextRing({
  ratio,
  color,
  size = 16,
}: {
  ratio: number | null;
  color: string;
  size?: number;
}) {
  const r = 6.5;
  const c = 2 * Math.PI * r;
  const pct = ratio == null ? 0 : Math.max(0, Math.min(1, ratio));
  return (
    <svg width={size} height={size} viewBox="0 0 18 18" aria-hidden focusable="false">
      <circle
        cx="9"
        cy="9"
        r={r}
        fill="none"
        stroke="currentColor"
        strokeOpacity="0.22"
        strokeWidth="2.4"
      />
      {ratio != null ? (
        <circle
          cx="9"
          cy="9"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="2.4"
          strokeDasharray={`${pct * c} ${c}`}
          strokeLinecap="round"
          transform="rotate(-90 9 9)"
        />
      ) : null}
    </svg>
  );
}

export default function RoomContextUsage({
  room,
  sending,
}: {
  room: TeamRoom | null;
  sending?: boolean;
}) {
  const t = useThemeColors();
  const tr = useT();
  const roomId = room?.room_id || "";
  const memberKey = React.useMemo(
    () => Object.keys(room?.members || {}).sort().join(","),
    [room?.members],
  );
  const [rows, setRows] = React.useState<Row[]>([]);
  const [open, setOpen] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [confirmId, setConfirmId] = React.useState("");
  const [actionError, setActionError] = React.useState("");
  const genRef = React.useRef(0);
  const rowsRef = React.useRef<Row[]>([]);
  rowsRef.current = rows;
  const replyRetryRef = React.useRef<number | null>(null);
  const clearReplyRetry = React.useCallback(() => {
    if (replyRetryRef.current !== null) {
      window.clearTimeout(replyRetryRef.current);
      replyRetryRef.current = null;
    }
  }, []);

  const loadUsages = React.useCallback(
    async (agents: RoomAgentIdentity[], gen: number): Promise<Row[] | null> => {
      if (!roomId || agents.length === 0) return null;
      const results = await Promise.all(
        agents.map(async (agent): Promise<Row> => {
          try {
            return {
              agent,
              usage: await fetchChatContext(roomId, agent.id),
              error: "",
            };
          } catch (e) {
            return {
              agent,
              usage: null,
              error: httpErrorDetail(e) || String(e),
            };
          }
        }),
      );
      if (gen !== genRef.current) return null;
      setRows(results);
      return results;
    },
    [roomId],
  );

  const refresh = React.useCallback(async () => {
    const gen = genRef.current;
    setActionError("");
    await loadUsages(
      rowsRef.current.map((r) => r.agent),
      gen,
    );
  }, [loadUsages]);

  // 进房：身份清单 ∩ 房间成员 → 逐个 GET 上下文；离开/换房用代次丢弃旧结果。
  React.useEffect(() => {
    genRef.current += 1;
    const gen = genRef.current;
    clearReplyRetry();
    setRows([]);
    setConfirmId("");
    setActionError("");
    if (!roomId) return;
    let alive = true;
    void (async () => {
      const identities = await listRoomAgentIdentities();
      if (!alive || gen !== genRef.current) return;
      const members = new Set(memberKey ? memberKey.split(",") : []);
      const agents = pickRoomAgents(identities, members);
      if (agents.length === 0) return;
      setRows(agents.map((agent) => ({ agent, usage: null, error: "" })));
      await loadUsages(agents, gen);
    })();
    return () => {
      alive = false;
    };
  }, [roomId, memberKey, loadUsages, clearReplyRetry]);

  React.useEffect(() => () => clearReplyRetry(), [clearReplyRetry]);

  // 回复完成（sending true→false）后刷新一次。
  const prevSending = React.useRef(!!sending);
  React.useEffect(() => {
    const was = prevSending.current;
    prevSending.current = !!sending;
    if (sending) {
      clearReplyRetry();
      return;
    }
    if (!was || !roomId || rowsRef.current.length === 0) return;
    const gen = genRef.current;
    const agents = rowsRef.current.map((r) => r.agent);
    void loadUsages(agents, gen).then((results) => {
      if (!results || gen !== genRef.current) return;
      if (!shouldRetryUnavailableContext(results)) return;
      clearReplyRetry();
      replyRetryRef.current = window.setTimeout(() => {
        replyRetryRef.current = null;
        if (gen !== genRef.current) return;
        void loadUsages(
          rowsRef.current.map((r) => r.agent),
          gen,
        );
      }, 1000);
    });
  }, [sending, roomId, loadUsages, clearReplyRetry]);

  const pending = rows.some((r) => contextNeedsPoll(r.usage?.status));
  React.useEffect(() => {
    if (!open || !pending) return;
    const timer = window.setInterval(() => {
      void loadUsages(
        rowsRef.current.map((r) => r.agent),
        genRef.current,
      );
    }, 3000);
    return () => window.clearInterval(timer);
  }, [open, pending, loadUsages]);

  const doCompact = async (agent: RoomAgentIdentity) => {
    setBusy(true);
    setActionError("");
    try {
      await compactChatContext(roomId, agent.id);
      setConfirmId("");
      await loadUsages(
        rowsRef.current.map((r) => r.agent),
        genRef.current,
      );
    } catch (e) {
      setActionError(
        tr("压缩失败：{e}", { e: httpErrorDetail(e) || String(e) }),
      );
    } finally {
      setBusy(false);
    }
  };

  const doCancel = async (agent: RoomAgentIdentity) => {
    setBusy(true);
    setActionError("");
    try {
      await cancelChatContext(roomId, agent.id);
      await loadUsages(
        rowsRef.current.map((r) => r.agent),
        genRef.current,
      );
    } catch (e) {
      setActionError(
        tr("取消失败：{e}", { e: httpErrorDetail(e) || String(e) }),
      );
    } finally {
      setBusy(false);
    }
  };

  const ratio = rows.reduce<number | null>((max, row) => {
    const x = contextRatio(row.usage);
    if (x == null) return max;
    return max == null ? x : Math.max(max, x);
  }, null);
  const color = contextRingColor(ratio);
  const multi = rows.length > 1;

  if (!roomId || rows.length === 0) return null;

  const content = (
    <div style={{ width: 320, maxWidth: "78vw", fontSize: 12 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
        <b>{tr("会话上下文用量")}</b>
        <div style={{ flex: 1 }} />
        <antd.Button
          type="text"
          size="small"
          loading={busy}
          onClick={() => void refresh()}
        >
          {tr("刷新")}
        </antd.Button>
      </div>
      {rows.map((row) => {
        const agentRatio = contextRatio(row.usage);
        const st = row.usage?.status || "";
        const confirming = confirmId === row.agent.id;
        return (
          <div
            key={row.agent.id}
            style={{ padding: "6px 0", borderTop: "1px solid " + t.border }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
              <span style={{ fontWeight: 600 }}>{row.agent.name}</span>
              <antd.Tag style={{ margin: 0, fontSize: 10 }}>
                {row.agent.kind === "manager" ? tr("Manager") : tr("Worker")}
              </antd.Tag>
              <span style={{ marginLeft: "auto", color: t.textSecondary }}>
                {row.error ? tr("查询失败") : tr(contextStatusKey(st))}
              </span>
            </div>
            {agentRatio != null && row.usage ? (
              <div style={{ marginTop: 2 }}>
                {tr("已用 {u} / 窗口 {w}（{p}%）", {
                  u: compactContextTokens(row.usage.used_tokens || 0),
                  w: compactContextTokens(row.usage.window_tokens || 0),
                  p: contextPercentLabel(agentRatio).replace(/%$/, ""),
                })}
              </div>
            ) : null}
            {st === "unsupported" ? (
              <div style={{ color: t.textSecondary, marginTop: 2 }}>
                {tr("该运行时暂不支持会话上下文查询/压缩")}
              </div>
            ) : null}
            {st === "unavailable" && agentRatio == null ? (
              <div style={{ color: t.textSecondary, marginTop: 2 }}>
                {tr("暂无可用会话样本")}
              </div>
            ) : null}
            {st === "busy" ? (
              <div style={{ color: t.textSecondary, marginTop: 2 }}>
                {tr("该会话正在生成回复，压缩会排在本轮结束后执行。")}
              </div>
            ) : null}
            {row.error ? (
              <div style={{ color: t.textSecondary, marginTop: 2, overflowWrap: "anywhere" }}>
                {tr("查询失败：{e}", { e: row.error.slice(0, 160) })}
              </div>
            ) : null}
            {row.usage?.read_only ? (
              <div style={{ color: t.textSecondary, marginTop: 2 }}>
                {tr("只读：该身份不能压缩/取消")}
              </div>
            ) : null}
            {!row.error &&
            !row.usage?.read_only &&
            (st === "ready" || st === "busy" || st === "failed") &&
            !confirming ? (
              <div style={{ marginTop: 4 }}>
                <antd.Button size="small" onClick={() => setConfirmId(row.agent.id)}>
                  {tr("压缩…")}
                </antd.Button>
              </div>
            ) : null}
            {!row.error && !row.usage?.read_only && st === "queued" ? (
              <div style={{ marginTop: 4 }}>
                <antd.Button
                  size="small"
                  danger
                  loading={busy}
                  onClick={() => void doCancel(row.agent)}
                >
                  {tr("取消排队")}
                </antd.Button>
              </div>
            ) : null}
            {confirming ? (
              <div
                style={{
                  marginTop: 4,
                  padding: 6,
                  background: t.cardBg,
                  border: "1px solid " + t.border,
                  borderRadius: 6,
                }}
              >
                <div style={{ lineHeight: 1.5 }}>
                  {tr("确认压缩该会话？摘要可能遗漏细节；Matrix 聊天历史仍保留。")}
                </div>
                <div style={{ display: "flex", gap: 6, marginTop: 4 }}>
                  <antd.Button
                    size="small"
                    type="primary"
                    loading={busy}
                    onClick={() => void doCompact(row.agent)}
                  >
                    {tr("确认压缩")}
                  </antd.Button>
                  <antd.Button size="small" onClick={() => setConfirmId("")}>
                    {tr("取消")}
                  </antd.Button>
                </div>
              </div>
            ) : null}
          </div>
        );
      })}
      {actionError ? (
        <div style={{ color: "#ff4d4f", marginTop: 4, overflowWrap: "anywhere" }}>
          {actionError}
        </div>
      ) : null}
    </div>
  );

  return (
    <antd.Popover
      content={content}
      open={open}
      onOpenChange={(v: boolean) => {
        setOpen(v);
        if (!v) {
          setConfirmId("");
          setActionError("");
        }
      }}
      trigger="click"
      placement="topLeft"
    >
      <antd.Button
        type="text"
        size="small"
        aria-label={tr("会话上下文用量")}
        style={{
          flexShrink: 0,
          display: "inline-flex",
          alignItems: "center",
          gap: 2,
          padding: 0,
          width: multi ? 34 : 26,
          height: 26,
          minWidth: 26,
          color: t.textSecondary,
        }}
      >
        <ContextRing ratio={ratio} color={color} />
        {multi ? <UsersIcon size={10} /> : null}
      </antd.Button>
    </antd.Popover>
  );
}
