import type { ThemeColors } from "../theme";
import { hitlAuditForRuntimeAnswer } from "../lib/hitlAudit";
import { recordHitlAudit } from "../api/domains/audit";
import { ShieldIcon } from "./icons";
import {
  buildAnswerContent,
  runtimeApprovalReplies,
  type AddressedSend,
  type RuntimeApproval,
  type RuntimeApprovalStatus,
} from "../lib/runtimeHitl";

const host = window.QwenPaw.host;
const React = host.React;
const antd = host.antd;

interface RuntimeApprovalCardProps {
  approval: RuntimeApproval;
  /** 房间时间线归并出的最新状态（可覆盖请求自带的 pending）。 */
  status?: RuntimeApprovalStatus;
  submitted?: boolean;
  sender: string;
  myUserId?: string;
  eventId: string;
  roomId?: string;
  onSendAddressed?: AddressedSend;
  t: ThemeColors;
  tr: (text: string, vars?: Record<string, string | number>) => string;
}

const SEVERITY_COLOR: Record<string, string> = {
  CRITICAL: "#cf1322",
  HIGH: "#d4380d",
  MEDIUM: "#d48806",
  LOW: "#389e0d",
  INFO: "#1677ff",
};

/** Matrix 结构化工具审批（org.agentteams.approval）。 */
export function RuntimeApprovalCard({
  approval,
  status,
  submitted,
  sender,
  myUserId,
  eventId,
  roomId,
  onSendAddressed,
  t,
  tr,
}: RuntimeApprovalCardProps) {
  const [sending, setSending] = React.useState(false);
  const [sent, setSent] = React.useState(false);
  const expired =
    typeof approval.expires_at === "number" &&
    approval.expires_at > 0 &&
    approval.expires_at < Date.now();
  const effective: RuntimeApprovalStatus =
    status && status !== "pending"
      ? status
      : expired
        ? "expired"
        : approval.status;
  const waiting = sent || submitted || effective === "pending";
  const severity = (approval.severity || "").toUpperCase();
  const color = SEVERITY_COLOR[severity] || "#d48806";
  const structured = approval.reply_format === "com.agentteams.answer";

  const decide = async (decision: "approved" | "rejected") => {
    if (!onSendAddressed || sending || !sender) return;
    const replies = runtimeApprovalReplies(approval);
    const body = decision === "approved" ? replies.approve : replies.reject;
    const extra = structured
      ? buildAnswerContent({
          kind: "tool_approval",
          context_id: approval.context_id,
          agent_id: sender,
          confirmation_id: approval.request_id,
          answer: decision,
          actor: myUserId,
          tool_name: approval.tool_name,
        })
      : undefined;
    setSending(true);
    try {
      const ok = await Promise.resolve(
        onSendAddressed(sender, body, extra, {
          event_id: eventId,
          sender,
          body: approval.tool_name || "",
        }),
      );
      if (ok !== false) {
        setSent(true);
        if (roomId) {
          void recordHitlAudit(
            hitlAuditForRuntimeAnswer(roomId, sender, approval, decision),
          );
        }
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      style={{
        border: `1px solid ${color}`,
        borderRadius: 10,
        padding: "10px 14px",
        background: t.cardBg,
        maxWidth: 440,
        minWidth: 0,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          marginBottom: 6,
          flexWrap: "wrap",
        }}
      >
        <ShieldIcon size={16} />
        <span style={{ fontWeight: 600, fontSize: 14, wordBreak: "break-all" }}>
          {approval.tool_name || tr("工具调用审批")}
        </span>
        {severity ? (
          <antd.Tag style={{ margin: 0, fontSize: 12 }} color={color}>
            {severity}
          </antd.Tag>
        ) : null}
        {effective === "pending" ? (
          <span style={{ fontSize: 12, color: t.textSecondary }}>
            {tr("待确认")}
          </span>
        ) : (
          <span style={{ fontSize: 12, color: t.textSecondary }}>
            {effective === "approved"
              ? tr("已批准")
              : effective === "rejected"
                ? tr("已拒绝")
                : effective === "cancelled"
                  ? tr("已取消")
                  : tr("审批请求已超时")}
          </span>
        )}
      </div>
      {approval.risk_details ? (
        <div
          style={{
            fontSize: 12,
            color: t.textSecondary,
            marginBottom: 6,
            whiteSpace: "pre-wrap",
          }}
        >
          {approval.risk_details}
        </div>
      ) : null}
      {approval.parameters ? (
        <div
          style={{
            fontSize: 12,
            color: t.textSecondary,
            maxHeight: 96,
            overflow: "auto",
            whiteSpace: "pre-wrap",
            wordBreak: "break-word",
            marginBottom: 8,
          }}
        >
          {approval.parameters}
        </div>
      ) : null}
      {waiting && effective === "pending" ? (
        sent || submitted ? (
          <div style={{ fontSize: 12, color: t.textSecondary }}>
            {tr("已提交，等待 Agent 确认")}
          </div>
        ) : (
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <antd.Button
              size="small"
              type="primary"
              loading={sending}
              disabled={!onSendAddressed || sending}
              onClick={() => void decide("approved")}
            >
              {tr("批准")}
            </antd.Button>
            <antd.Button
              size="small"
              danger
              loading={sending}
              disabled={!onSendAddressed || sending}
              onClick={() => void decide("rejected")}
            >
              {tr("拒绝")}
            </antd.Button>
          </div>
        )
      ) : null}
    </div>
  );
}
