// Human task review/accept card for a submitted execution task.
// Uses the exact submissionId from the task resource; server authz remains the
// sole permission gate (L2 owner/team leader vs worker 403).
import type * as ReactNS from "react";
import {
  fetchTaskReviewContext,
  submitTaskReview,
  type TaskReviewContext as ReviewContext,
} from "../api";
import { useT } from "../i18n";

const host = window.QwenPaw.host;
const React = host.React;
const antd = host.antd;

/** Renders only for a submitted task with a live candidate; no task mutation
 * until the reviewer confirms exact submission + note. */
export function TaskReviewSection(props: {
  taskId: string;
  teamId?: string;
  enabled: boolean;
  onDone?: () => void;
}) {
  const { taskId, teamId, enabled, onDone } = props;
  const tr = useT();
  const [ctx, setCtx] = React.useState<ReviewContext | null>(null);
  const [note, setNote] = React.useState("");
  const [busy, setBusy] = React.useState<"" | "accept" | "reject">("");
  const [error, setError] = React.useState("");
  const [ok, setOk] = React.useState("");

  React.useEffect(() => {
    let cancelled = false;
    setCtx(null);
    setError("");
    setOk("");
    setNote("");
    if (!enabled) return;
    (async () => {
      try {
        const next = await fetchTaskReviewContext(taskId, teamId);
        if (!cancelled) setCtx(next);
      } catch (err) {
        if (!cancelled) {
          setCtx(null);
          setError(err instanceof Error ? err.message : String(err));
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [enabled, taskId, teamId]);

  if (!enabled) return null;
  if (error) {
    return (
      <div style={{ fontSize: 11, color: "#cf1322" }}>
        {tr("读取任务评审失败")}: {error}
      </div>
    );
  }
  if (!ctx) return null;
  if (ctx.status !== "submitted" || ctx.review?.accepted) return null;

  const submit = async (accepted: boolean) => {
    if (!note.trim()) {
      setError(tr("请填写评审备注"));
      return;
    }
    setBusy(accepted ? "accept" : "reject");
    setError("");
    setOk("");
    try {
      await submitTaskReview(
        taskId,
        teamId,
        ctx.submissionId,
        note.trim(),
        accepted,
      );
      setOk(accepted ? tr("已接受") : tr("已退回修改"));
      setNote("");
      onDone?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy("");
    }
  };

  return (
    <div
      style={{
        borderTop: "1px solid rgba(127,127,127,0.18)",
        paddingTop: 10,
        display: "grid",
        gap: 8,
      }}
    >
      <div style={{ fontWeight: 600 }}>{tr("任务评审")}</div>
      {ctx.candidateSummary ? (
        <div style={{ fontSize: 11, color: "#666", lineHeight: 1.6 }}>
          {tr("提交摘要")}: {ctx.candidateSummary}
        </div>
      ) : null}
      <div style={{ fontSize: 11, color: "#666" }}>
        {tr("评审作用于当前提交")} {ctx.submissionId}
      </div>
      {ctx.humanApproval ? (
        <div
          style={{
            fontSize: 11,
            color:
              ctx.humanApproval === "pending"
                ? "#d48806"
                : ctx.humanApproval === "approved"
                  ? "#389e0d"
                  : "#cf1322",
          }}
        >
          {ctx.humanApproval === "pending"
            ? tr("等待人工确认：请在任务房的审批卡上批准或拒绝该提交。")
            : ctx.humanApproval === "approved"
              ? tr("人工确认已通过")
              : tr("人工确认已拒绝")}
        </div>
      ) : null}
      {ctx.humanApproval === "pending" || ctx.humanApproval === "rejected" ? null : (
        <>
          <antd.Input.TextArea
            rows={3}
            value={note}
            placeholder={tr("评审备注（必填）")}
            aria-label={tr("评审备注")}
            onChange={(e: ReactNS.ChangeEvent<HTMLTextAreaElement>) =>
              setNote(e.target.value)
            }
          />
          {error ? (
            <div style={{ fontSize: 11, color: "#cf1322" }}>{error}</div>
          ) : null}
          {ok ? (
            <div style={{ fontSize: 11, color: "#389e0d" }}>{ok}</div>
          ) : null}
          <div style={{ display: "flex", gap: 6 }}>
            <antd.Button
              size="small"
              type="primary"
              loading={busy === "accept"}
              disabled={!!busy}
              onClick={() => void submit(true)}
            >
              {tr("接受")}
            </antd.Button>
            <antd.Button
              size="small"
              danger
              loading={busy === "reject"}
              disabled={!!busy}
              onClick={() => void submit(false)}
            >
              {tr("退回修改")}
            </antd.Button>
          </div>
        </>
      )}
    </div>
  );
}
