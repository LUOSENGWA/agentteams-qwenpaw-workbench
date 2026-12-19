import {
  fetchRoomEventSnapshot,
  sendAddressedMessage,
  sendApprovalCommand,
} from "../api";
import type { PendingItem } from "../pending/types";
import { RuntimeApprovalCard } from "./RuntimeApprovalCard";
import {
  RUNTIME_APPROVAL_KEY,
  parseRuntimeApproval,
  type RuntimeApproval,
} from "../lib/runtimeHitl";
import {
  parseApprovalCommands,
  type ApprovalEventSnapshot,
} from "../lib/approvalEvent.ts";
import { useThemeColors } from "../theme";
import { useT } from "../i18n";

const host = window.QwenPaw.host;
const React = host.React;
const antd = host.antd;

/** Inline approval handling for a unified pending item. The original Matrix
 * event is fetched only after the user expands the row; it stays in component
 * state (never the persisted pending store). */
export function PendingApprovalActions({
  item,
  myUserId,
}: {
  item: PendingItem;
  myUserId?: string;
}) {
  const t = useThemeColors();
  const tr = useT();
  const [expanded, setExpanded] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState("");
  const [snapshot, setSnapshot] = React.useState<ApprovalEventSnapshot | null>(null);
  const [approval, setApproval] = React.useState<RuntimeApproval | undefined>();
  const [legacy, setLegacy] = React.useState<{ approveCmd: string; denyCmd: string } | null>(null);
  const [sending, setSending] = React.useState(false);
  const [sent, setSent] = React.useState(false);

  if (item.source !== "room_message" || item.kind !== "approval") return null;
  const roomId = item.roomId || "";
  const eventId = item.eventId || "";
  if (!roomId || !eventId) return null;
  const sender = (item.sender || snapshot?.sender || "").trim();
  const effectiveEventId = snapshot?.eventId || eventId;

  const loadEvent = React.useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const snap = await fetchRoomEventSnapshot(roomId, eventId);
      setSnapshot(snap);
      const runtime = parseRuntimeApproval(snap.content[RUNTIME_APPROVAL_KEY]);
      if (runtime) {
        setApproval(runtime);
        setLegacy(null);
      } else {
        const commands = parseApprovalCommands(snap.body || item.raw || "");
        if (commands) {
          setLegacy(commands);
          setApproval(undefined);
        } else {
          setError(tr("无法识别该审批事件"));
        }
      }
    } catch (e) {
      setError(
        tr("审批事件读取失败") +
          (e instanceof Error ? `: ${e.message}` : ""),
      );
    } finally {
      setLoading(false);
    }
  }, [roomId, eventId, item.raw, tr]);

  const toggle = (): void => {
    if (expanded) {
      setExpanded(false);
      setSnapshot(null);
      setApproval(undefined);
      setLegacy(null);
      setError("");
      return;
    }
    setExpanded(true);
    if (!snapshot) void loadEvent();
  };

  const sendToRoom = React.useCallback(
    async (
      target: string,
      body: string,
      extraContent?: Record<string, unknown>,
      replyTo?: { event_id: string; sender: string; body: string },
    ): Promise<boolean> => {
      if (!target || sending) return false;
      setSending(true);
      setError("");
      try {
        await sendAddressedMessage(
          roomId,
          target,
          body,
          extraContent,
          replyTo
            ? { ...replyTo, event_id: replyTo.event_id || effectiveEventId }
            : undefined,
        );
        setSent(true);
        return true;
      } catch (e) {
        setError(
          tr("发送失败") + (e instanceof Error ? `: ${e.message}` : ""),
        );
        return false;
      } finally {
        setSending(false);
      }
    },
    [roomId, effectiveEventId, sending, tr],
  );

  const sendLegacy = async (cmd: string): Promise<void> => {
    if (!sender || sending) return;
    setSending(true);
    setError("");
    try {
      await sendApprovalCommand(roomId, sender, cmd, {
        event_id: effectiveEventId,
        sender,
        body: (snapshot?.body || "").slice(0, 500),
      });
      setSent(true);
    } catch (e) {
      setError(
        tr("发送失败") + (e instanceof Error ? `: ${e.message}` : ""),
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <div style={{ display: "grid", gap: 6 }}>
      <antd.Button
        size="small"
        type="link"
        style={{ padding: "0 4px", fontSize: 11.5 }}
        onClick={toggle}
      >
        {expanded ? tr("收起") : tr("处理审批")}
      </antd.Button>
      {expanded ? (
        <div
          style={{
            border: "1px solid rgba(245,34,45,0.35)",
            borderRadius: 8,
            padding: "8px 10px",
            background: t.cardBg,
            display: "grid",
            gap: 8,
          }}
        >
          {loading ? (
            <span style={{ fontSize: 12, color: t.textSecondary }}>
              {tr("加载中…")}
            </span>
          ) : error ? (
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <span style={{ fontSize: 12, color: "var(--ant-color-error, #ff4d4f)" }}>
                {error}
              </span>
              <antd.Button size="small" onClick={() => void loadEvent()}>
                {tr("重试")}
              </antd.Button>
            </div>
          ) : !sender ? (
            <span style={{ fontSize: 12, color: t.textSecondary }}>
              {tr("审批消息缺少发送者，无法定向 @，请去房间手动处理")}
            </span>
          ) : approval ? (
            <RuntimeApprovalCard
              approval={approval}
              submitted={sent}
              sender={sender}
              myUserId={myUserId}
              eventId={effectiveEventId}
              roomId={roomId}
              onSendAddressed={sendToRoom}
              t={t}
              tr={tr}
            />
          ) : legacy ? (
            <>
              <div
                style={{
                  fontSize: 12,
                  color: t.textSecondary,
                  whiteSpace: "pre-wrap",
                  maxHeight: 220,
                  overflow: "auto",
                }}
              >
                {snapshot?.body || item.question || ""}
              </div>
              {sent ? (
                <span style={{ fontSize: 12, color: t.textSecondary }}>
                  {tr("已提交，等待 Agent 确认")}
                </span>
              ) : (
                <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                  <antd.Button
                    size="small"
                    type="primary"
                    loading={sending}
                    disabled={sending}
                    onClick={() => void sendLegacy(legacy.approveCmd)}
                  >
                    {tr("批准")}
                  </antd.Button>
                  <antd.Button
                    size="small"
                    danger
                    loading={sending}
                    disabled={sending}
                    onClick={() => void sendLegacy(legacy.denyCmd)}
                  >
                    {tr("拒绝")}
                  </antd.Button>
                </div>
              )}
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
