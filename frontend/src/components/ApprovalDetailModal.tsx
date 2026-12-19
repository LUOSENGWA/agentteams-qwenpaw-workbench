/** Full approval evidence view shared by home and room approval cards.
 * The row cards stay compact; the modal shows the complete request body
 * without changing the approval protocol. */
import { useT } from "../i18n";
import { useThemeColors } from "../theme";
import { CheckIcon, CloseIcon } from "./icons";

const host = window.QwenPaw.host;
const React = host.React;
const antd = host.antd;

export function ApprovalDetailModal(props: {
  open: boolean;
  title: string;
  body: string;
  severity: string;
  sender: string;
  roomName?: string;
  when?: string;
  busy?: boolean;
  onApprove?: () => void;
  onDeny?: () => void;
  onClose: () => void;
}) {
  const tr = useT();
  const t = useThemeColors();
  const canAct = !props.busy && !!props.onApprove && !!props.onDeny;
  return (
    <antd.Modal
      open={props.open}
      title={`${tr("审批详情")} — ${props.title}`}
      onCancel={props.onClose}
      footer={null}
      width={640}
    >
      <div style={{ display: "grid", gap: 10, fontSize: 12.5 }}>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <antd.Tag color={props.severity === "CRITICAL" || props.severity === "HIGH" ? "red" : "orange"} style={{ margin: 0 }}>
            {props.severity || "MEDIUM"}
          </antd.Tag>
          <span style={{ color: t.textSecondary }}>@{props.sender}</span>
          {props.roomName ? <span style={{ color: t.textSecondary }}>{props.roomName}</span> : null}
          {props.when ? <span style={{ color: t.textSecondary }}>{props.when}</span> : null}
        </div>
        <pre
          style={{
            margin: 0,
            padding: 12,
            borderRadius: 8,
            background: t.toolBg,
            color: t.text,
            whiteSpace: "pre-wrap",
            wordBreak: "break-word",
            fontFamily: "inherit",
            fontSize: 12.5,
            lineHeight: 1.65,
            maxHeight: "55vh",
            overflow: "auto",
          }}
        >
          {props.body}
        </pre>
        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
          <antd.Button size="small" onClick={props.onClose}>
            {tr("关闭")}
          </antd.Button>
          {canAct ? (
            <>
              <antd.Button
                size="small"
                danger
                disabled={!canAct}
                onClick={props.onDeny}
              >
                <CloseIcon size={12} style={{ verticalAlign: "-1px", marginRight: 3 }} />
                {tr("拒绝")}
              </antd.Button>
              <antd.Button
                size="small"
                type="primary"
                disabled={!canAct}
                onClick={props.onApprove}
              >
                <CheckIcon size={12} style={{ verticalAlign: "-1px", marginRight: 3 }} />
                {tr("批准")}
              </antd.Button>
            </>
          ) : null}
        </div>
      </div>
    </antd.Modal>
  );
}
