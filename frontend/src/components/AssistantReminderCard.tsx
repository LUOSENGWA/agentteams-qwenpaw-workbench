import { parseOptions } from "../pending/parse";
import { useThemeColors } from "../theme";
import { useT } from "../i18n";
import type { AddressedSend } from "../lib/runtimeHitl";
import { compactReminderOptionLabel } from "../lib/assistantReminder";

const host = window.QwenPaw.host;
const React = host.React;
const antd = host.antd;

interface AssistantReminderCardProps {
  body: string;
  sender: string;
  eventId: string;
  onSendAddressed?: AddressedSend;
}

/** Choice card for assistant reminders: a click replies to the reminder's own
 * event with the selected option (no synthetic confirmation id or answer field). */
export function AssistantReminderCard({
  body,
  sender,
  eventId,
  onSendAddressed,
}: AssistantReminderCardProps) {
  const t = useThemeColors();
  const tr = useT();
  const options = React.useMemo(() => parseOptions(body) ?? [], [body]);
  const [sending, setSending] = React.useState("");
  const [sent, setSent] = React.useState("");
  const [error, setError] = React.useState("");

  if (options.length === 0) return null;

  const send = async (id: string, label: string) => {
    if (!onSendAddressed || !sender || !eventId || sending || sent) return;
    setSending(id);
    setError("");
    try {
      const ok = await Promise.resolve(
        onSendAddressed(sender, label, undefined, {
          event_id: eventId,
          sender,
          body: body.slice(0, 200),
        }),
      );
      if (ok === false) {
        setError(tr("发送失败"));
        return;
      }
      setSent(id);
    } catch {
      setError(tr("发送失败"));
    } finally {
      setSending("");
    }
  };

  return (
    <div
      role="group"
      aria-label={tr("助理提醒")}
      style={{
        width: "100%",
        maxWidth: 520,
        minWidth: 0,
        boxSizing: "border-box",
        marginTop: 4,
        padding: "10px 12px",
        borderRadius: 10,
        background: t.cardBg,
        border: `1px solid ${t.border}`,
        display: "grid",
        gap: 8,
      }}
    >
      <div style={{ fontSize: 12, fontWeight: 600, color: t.text }}>
        {tr("助理提醒")}
      </div>
      <div style={{ display: "grid", gap: 6 }}>
        {options.map((opt) => (
          <antd.Button
            key={opt.id}
            size="small"
            block
            type={sent === opt.id ? "primary" : "default"}
            loading={sending === opt.id}
            disabled={Boolean(sending || sent)}
            onClick={() => void send(opt.id, opt.label)}
            title={opt.label}
            style={{ textAlign: "left", height: "auto", whiteSpace: "normal", padding: "6px 10px" }}
          >
            {compactReminderOptionLabel(opt.label)}
          </antd.Button>
        ))}
      </div>
      {sent ? (
        <div style={{ fontSize: 11, color: t.textSecondary }}>
          {tr("已提交，等待 Agent 确认")}
        </div>
      ) : null}
      {error ? (
        <div role="alert" style={{ fontSize: 11, color: "var(--ant-color-error, #ff4d4f)" }}>
          {error}
        </div>
      ) : null}
    </div>
  );
}
