/** HomePage TaskForge approvals card (work.approvals; server ACL filters). */
import { CheckIcon, CloseIcon, ShieldIcon } from "./icons";
import type * as ReactNS from "react";
import { type TaskApproval } from "../api";
import { useThemeColors } from "../theme";
import { useT } from "../i18n";
import { ApprovalDetailModal } from "./ApprovalDetailModal";
import { formatTimeShort } from "../util";
import { CARD_RADIUS } from "./HomePageShared";

const host = window.QwenPaw.host;
const React = host.React;
const antd = host.antd;

function approvalBody(a: TaskApproval, tr: (k: string) => string): string {
  const lines = [
    `${tr("审批类型")}: ${a.action}`,
    `${tr("对象")}: ${a.subject_type}/${a.subject_id}`,
    `${tr("请求人")}: ${a.requested_by}`,
    `${tr("审批状态")}: ${a.status}`,
  ];
  if (a.reason) lines.push(`${tr("原因")}: ${a.reason}`);
  if (a.comment) lines.push(`${tr("备注")}: ${a.comment}`);
  if (a.required_role) lines.push(`${tr("所需角色")}: ${a.required_role}`);
  lines.push(`${tr("版本")}: ${a.version}`);
  return lines.join("\n");
}

export function TaskApprovalsCard({
  approvals,
  busy,
  onAction,
}: {
  approvals: TaskApproval[];
  busy: string;
  onAction: (action: "approve" | "reject", item: TaskApproval) => void;
}) {
  const t = useThemeColors();
  const tr = useT();
  const [detail, setDetail] = React.useState<TaskApproval | null>(null);
  const cardStyle: ReactNS.CSSProperties = {
    borderRadius: CARD_RADIUS,
    background: t.cardBg,
    borderColor: t.border,
  };
  const rowStyle: ReactNS.CSSProperties = {
    display: "flex",
    alignItems: "center",
    gap: 10,
    flexWrap: "wrap",
    padding: "8px 10px",
    borderRadius: 8,
    background: t.hoverBg,
    marginTop: 8,
  };
  return (
    <antd.Row gutter={[12, 12]}>
      <antd.Col span={24}>
        <antd.Card style={cardStyle} styles={{ body: { padding: 14 } }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: t.text }}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <ShieldIcon size={14} /> {tr("任务审批")}
                {approvals.length > 0 ? (
                  <span style={{ display: "inline-block", marginLeft: 8, minWidth: 18, textAlign: "center", fontSize: 11, color: "#fff", background: "#fa8c16", borderRadius: 9, padding: "0 6px", lineHeight: "18px" }}>
                    {approvals.length}
                  </span>
                ) : null}
              </span>
            </div>
            {approvals.length === 0 ? (
              <div style={{ fontSize: 11, color: t.textSecondary, flex: 1 }}>
                {tr("暂无任务审批请求")}
              </div>
            ) : null}
          </div>
          {approvals.map((item) => {
            const when = item.created_at ? formatTimeShort(Date.parse(item.created_at)) : "";
            return (
              <div key={item.approval_id} style={rowStyle}>
                <span style={{ fontSize: 11, fontWeight: 700, color: "#fa8c16", flexShrink: 0 }}>
                  {item.status.toUpperCase()}
                </span>
                <span style={{ fontSize: 12, fontWeight: 600, color: t.text, flexShrink: 0 }} title={item.action}>
                  {item.action}
                </span>
                <span style={{ fontSize: 11, color: t.textSecondary, flexShrink: 0 }}>
                  {item.subject_type}/{item.subject_id}
                </span>
                <span style={{ fontSize: 11, color: t.textSecondary, flexShrink: 0 }}>
                  {item.requested_by} · {when}
                </span>
                <span style={{ fontSize: 11, color: t.textSecondary, flex: 1, minWidth: 100, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={item.reason || ""}>
                  {item.reason || ""}
                </span>
                <antd.Button size="small" type="link" onClick={() => setDetail(item)}>
                  {tr("详情")}
                </antd.Button>
                <antd.Button size="small" type="primary" loading={busy === item.approval_id} onClick={() => void onAction("approve", item)}>
                  <CheckIcon size={12} style={{ verticalAlign: "-1px", marginRight: 3 }} /> {tr("批准")}
                </antd.Button>
                <antd.Button size="small" danger loading={busy === item.approval_id} onClick={() => void onAction("reject", item)}>
                  <CloseIcon size={12} style={{ verticalAlign: "-1px", marginRight: 3 }} /> {tr("拒绝")}
                </antd.Button>
              </div>
            );
          })}
          {detail ? (
            <ApprovalDetailModal
              open={!!detail}
              title={detail.action}
              body={approvalBody(detail, tr)}
              severity="MEDIUM"
              sender={detail.requested_by}
              roomName={`${detail.subject_type}/${detail.subject_id}`}
              when={detail.created_at ? formatTimeShort(Date.parse(detail.created_at)) : undefined}
              busy={busy === detail.approval_id}
              onApprove={() => { onAction("approve", detail); setDetail(null); }}
              onDeny={() => { onAction("reject", detail); setDetail(null); }}
              onClose={() => setDetail(null)}
            />
          ) : null}
        </antd.Card>
      </antd.Col>
    </antd.Row>
  );
}
