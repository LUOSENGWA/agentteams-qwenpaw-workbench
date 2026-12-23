// turn 级渲染零件（聊天渲染第二批）：TurnHeader 头像+名字+时间/状态、
// 日期分隔胶囊、未读线。
//
// 单一实现：RoomChatMessageRow（组首行）与 RoomChatMessages（turn 级
// header，过程条之上）共用同一个 TurnHeader——不复制两份头像逻辑。
import type * as ReactNS from "react";
import type { RoomMessage, RunBlockConfirmation, RunEndingBlock, TeamRoom } from "../api";
import { type WorkerSessionState } from "../workerSessionState";
import { WbTooltip } from "./WbTooltip";
import { PRIMARY, senderShortName, formatTime, dateLabel } from "./RoomChatShared";
import { SenderAvatarMemo } from "./RoomChatBubbles";
import { ShieldIcon, WarnIcon } from "./icons";
import type { ThemeColors } from "../theme";
import {
  buildAnswerContent,
  type AddressedSend,
  type HitlTimelineState,
} from "../lib/runtimeHitl";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;
const antd = host.antd;
// 宿主 antdIcons 可能非全量（部署版 vs SC main 差异）——缺图标降级为空组件，
// 避免 React #130（undefined 组件）拖垮聊天室（同 RoomChatMessageRow 模式）。
const icons = (host.antdIcons || {}) as Record<string, ReactNS.ComponentType>;
const EmptyIcon = (() => null) as unknown as ReactNS.FC<Record<string, unknown>>;
const icon = (name: string): ReactNS.FC<Record<string, unknown>> =>
  (icons[name] as ReactNS.FC<Record<string, unknown>>) || EmptyIcon;
const LoadingOutlined = icon("LoadingOutlined");

export interface TurnHeaderProps {
  /** 组首消息（sender/ts/pending/failed 来源）。 */
  msg: RoomMessage;
  room: TeamRoom;
  myUserId: string;
  t: ThemeColors;
  tr: (text: string, vars?: Record<string, string | number>) => string;
  /** 时间可见性（hover ∥ 末行 ∥ 触屏组头）。 */
  showTime: boolean;
  workerSessionByMxid?: Record<string, WorkerSessionState>;
  memberWorkerNames?: Record<string, string>;
  memberManagerNames?: Record<string, string>;
  workerRuntimeByMxid?: Record<string, string>;
  insertMention: (mxid: string) => void;
  openDetailMxid: (m: string) => void;
  onDm?: (mxid: string, roomId?: string) => void;
  onOpenWorkerChats?: (worker: string) => void;
  /** Continuation row in a group room: repeat avatar, omit name. */
  compact?: boolean;
}

/** 头像 + 短名 + 时间（+发送中/失败状态）。 */
export function TurnHeader({
  msg,
  room,
  myUserId,
  t,
  tr,
  showTime,
  workerSessionByMxid,
  memberWorkerNames,
  memberManagerNames,
  workerRuntimeByMxid,
  insertMention,
  openDetailMxid,
  onDm,
  onOpenWorkerChats,
  compact = false,
}: TurnHeaderProps) {
  if (compact) {
    return (
      <div
        style={{
          height: 28,
          marginBottom: 2,
          display: "flex",
          alignItems: "center",
          gap: 6,
          fontSize: 12,
          color: t.textSecondary,
        }}
      >
        <SenderAvatarMemo
          mxid={msg.sender}
          room={room}
          myUserId={myUserId}
          onMention={insertMention}
          onDm={onDm}
          workerName={memberWorkerNames?.[msg.sender]}
          managerName={memberManagerNames?.[msg.sender]}
          workerRuntime={workerRuntimeByMxid?.[msg.sender]}
          onDetail={openDetailMxid}
          sessionState={workerSessionByMxid?.[msg.sender]}
          onOpenChats={onOpenWorkerChats}
          interactive={false}
        />
        <span style={{ opacity: showTime ? 1 : 0, transition: "opacity 0.15s" }}>
          {formatTime(msg.origin_server_ts)}
        </span>
      </div>
    );
  }
  return (
    <div
      style={{
        fontSize: 12,
        color: t.textSecondary,
        marginBottom: 2,
        display: "flex",
        alignItems: "center",
        gap: 6,
      }}
    >
      <SenderAvatarMemo
        mxid={msg.sender}
        room={room}
        myUserId={myUserId}
        onMention={insertMention}
        onDm={onDm}
        workerName={memberWorkerNames?.[msg.sender]}
          managerName={memberManagerNames?.[msg.sender]}
        workerRuntime={workerRuntimeByMxid?.[msg.sender]}
        onDetail={openDetailMxid}
        // （灯在头像角落，不再名字旁）：
        // Worker byMxid 派生（心跳优先），人类无映射 → 不显。
        sessionState={workerSessionByMxid?.[msg.sender]}
        onOpenChats={onOpenWorkerChats}
      />
      {senderShortName(msg.sender, room)}
      <span style={{ opacity: showTime ? 1 : 0, transition: "opacity 0.15s" }}>
        {formatTime(msg.origin_server_ts)}
      </span>
      {msg.pending ? (
        <WbTooltip title={tr("发送中…")}>
          <span
            style={{
              color: t.textSecondary,
              fontSize: 12,
              display: "inline-flex",
              alignItems: "center",
            }}
          >
            <LoadingOutlined spin />
          </span>
        </WbTooltip>
      ) : null}
      {msg.failed ? (
        <WbTooltip title={tr("发送失败")}>
          <span style={{ color: "#f5222d", fontSize: 12, fontWeight: 700 }}>
            !
          </span>
        </WbTooltip>
      ) : null}
    </div>
  );
}

/** 日期分隔胶囊（Element 同款居中）。 */
export function ChatDatePill({
  ts,
  t,
  tr,
}: {
  ts: number;
  t: ThemeColors;
  tr: (text: string, vars?: Record<string, string | number>) => string;
}) {
  return (
    <div
      style={{ display: "flex", justifyContent: "center", margin: "14px 0 10px" }}
    >
      <span
        style={{
          fontSize: 12,
          color: t.textSecondary,
          background: t.cardBg,
          border: `1px solid ${t.border}`,
          borderRadius: 12,
          padding: "2px 12px",
          whiteSpace: "nowrap",
        }}
      >
        {dateLabel(ts, tr)}
      </span>
    </div>
  );
}

/** 未读线（打开房间后新到这里的第一条消息之前）。 */
export function ChatUnreadLine({
  tr,
}: {
  tr: (text: string, vars?: Record<string, string | number>) => string;
}) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, margin: "10px 0" }}>
      <div style={{ flex: 1, borderTop: `1px solid ${PRIMARY}`, opacity: 0.5 }} />
      <span style={{ fontSize: 12, color: PRIMARY }}>{tr("以下为新消息")}</span>
      <div style={{ flex: 1, borderTop: `1px solid ${PRIMARY}`, opacity: 0.5 }} />
    </div>
  );
}

// ── 结构化运行时块（org.agentteams.run）：confirmation / error ──────
//
// 只读呈现：审批动作由 AgentTeams 审批链路（Matrix 回复）承载，这里不
// 新造 approve/deny 交互；error 是 run 结束哨兵，一行状态条。

interface ConfirmationQuestionLike {
  id?: string;
  question: string;
  options?: Array<{
    id: string;
    label: string;
    description?: string;
    recommended?: boolean;
  }>;
  multi_select?: boolean;
}

function confirmationQuestions(
  block: RunBlockConfirmation,
): ConfirmationQuestionLike[] {
  if (block.questions && block.questions.length > 0) return block.questions;
  if (block.question) {
    return [
      {
        question: block.question,
        options: block.options,
        multi_select: block.multi_select,
      },
    ];
  }
  return [];
}

function questionKey(q: ConfirmationQuestionLike, index: number, total: number) {
  return q.id || (total === 1 ? "decision" : `q${index + 1}`);
}

/** 结构化 confirmation：Ask User（问题/选项/自定义）或工具审批。 */
export function RunConfirmationCard({
  block,
  t,
  tr,
  sender,
  eventId,
  myUserId,
  hitlState,
  onSendAddressed,
}: {
  block: RunBlockConfirmation;
  t: ThemeColors;
  tr: (text: string, vars?: Record<string, string | number>) => string;
  sender?: string;
  eventId?: string;
  myUserId?: string;
  hitlState?: HitlTimelineState;
  onSendAddressed?: AddressedSend;
}) {
  const [sending, setSending] = React.useState(false);
  const [localSubmitted, setLocalSubmitted] = React.useState(false);
  const [selected, setSelected] = React.useState<Record<string, string[]>>({});
  const [custom, setCustom] = React.useState<Record<string, string>>({});
  const [notice, setNotice] = React.useState("");

  const params = block.parameters ? String(block.parameters) : "";
  const questions = confirmationQuestions(block);
  const isAsk = questions.length > 0;
  const structured = block.reply_format === "com.agentteams.answer";
  const receiptStatus = hitlState?.confirmationStatus[block.confirmation_id];
  const resolved =
    receiptStatus ||
    (block.status && block.status !== "pending" ? block.status : undefined);
  const submitted =
    localSubmitted ||
    block.status === "answered" ||
    !!hitlState?.submitted[block.confirmation_id];
  const requestedMismatch = !!(
    block.requested_of &&
    myUserId &&
    block.requested_of !== myUserId
  );
  const canInteract =
    structured &&
    !resolved &&
    !submitted &&
    !requestedMismatch &&
    !!sender &&
    !!onSendAddressed;

  // 旧版纯回执（无题目、无结构化答复，仅 answered/cancelled/expired）不再
  // 单独画一张「已处理」卡；状态只用于关掉原请求卡。
  if (resolved === "answered" && !isAsk && !structured) return null;
  if ((resolved === "cancelled" || resolved === "expired") && !isAsk && !structured) {
    return null;
  }

  const statusText = resolved
    ? resolved === "answered"
      ? tr("已答复")
      : resolved === "cancelled"
        ? tr("已取消")
        : tr("已过期")
    : submitted
      ? tr("已提交，等待确认")
      : "";

  const sendDecision = async (decision: "approved" | "rejected") => {
    if (!canInteract || !onSendAddressed || !sender) return;
    setSending(true);
    setNotice("");
    try {
      const extra = buildAnswerContent({
        kind: "tool_approval",
        agent_id: sender,
        confirmation_id: block.confirmation_id,
        answer: decision,
        actor: myUserId,
        tool_name: block.tool_name,
      });
      const body =
        decision === "approved"
          ? tr("批准请求 {id}", { id: block.confirmation_id })
          : tr("拒绝请求 {id}", { id: block.confirmation_id });
      const ok = await Promise.resolve(
        onSendAddressed(sender, body, extra, {
          event_id: eventId || "",
          sender,
          body: params.slice(0, 200),
        }),
      );
      if (ok === true) setLocalSubmitted(true);
      else if (ok === false) setNotice(tr("发送失败"));
    } finally {
      setSending(false);
    }
  };

  const toggleOption = (qid: string, optionId: string, multi: boolean) => {
    setSelected((prev) => {
      const current = prev[qid] || [];
      if (multi) {
        return {
          ...prev,
          [qid]: current.includes(optionId)
            ? current.filter((id) => id !== optionId)
            : [...current, optionId],
        };
      }
      return {
        ...prev,
        [qid]: current.includes(optionId) ? [] : [optionId],
      };
    });
  };

  const submitAnswer = async () => {
    if (!canInteract || !onSendAddressed || !sender) return;
    const responses: Array<{ id: string; selected: string[]; custom?: string }> = [];
    const lines: string[] = [];
    for (let i = 0; i < questions.length; i += 1) {
      const q = questions[i];
      const qid = questionKey(q, i, questions.length);
      const selectedIds = selected[qid] || [];
      const customText = (custom[qid] || "").trim();
      if (selectedIds.length === 0 && !customText) {
        setNotice(tr("请输入答复"));
        return;
      }
      const labels = selectedIds.map(
        (id) => q.options?.find((opt) => opt.id === id)?.label || id,
      );
      const textParts = [...labels, ...(customText ? [customText] : [])];
      responses.push({
        id: qid,
        selected: selectedIds,
        ...(customText ? { custom: customText } : {}),
      });
      lines.push(`A${i + 1}：${textParts.join("；")}`);
    }
    const answer = `【干预答复】\n${lines.join("\n")}`;
    const extra = buildAnswerContent({
      kind: "ask_user",
      agent_id: sender,
      confirmation_id: block.confirmation_id,
      answer,
      actor: myUserId,
      tool_name: block.tool_name,
      responses,
    });
    setSending(true);
    setNotice("");
    try {
      const ok = await Promise.resolve(
        onSendAddressed(sender, answer, extra, {
          event_id: eventId || "",
          sender,
          body: (block.question || "").slice(0, 200),
        }),
      );
      if (ok === true) setLocalSubmitted(true);
      else if (ok === false) setNotice(tr("发送失败"));
    } finally {
      setSending(false);
    }
  };

  const accent = isAsk ? "#1677ff" : "#fa8c16";
  const complete = !canInteract && !resolved && !submitted;

  return (
    <div
      style={{
        border: `1px solid ${resolved ? t.border : accent}`,
        borderRadius: 10,
        padding: "8px 12px",
        background: t.cardBg,
        maxWidth: 460,
        minWidth: 0,
        opacity: resolved ? 0.75 : 1,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4, flexWrap: "wrap" }}>
        <ShieldIcon size={14} />
        <span style={{ fontWeight: 600, fontSize: 13, wordBreak: "break-all" }}>
          {isAsk ? tr("请求答复") : block.tool_name}
        </span>
        {statusText ? (
          <span style={{ fontSize: 11, color: t.textSecondary }}>{statusText}</span>
        ) : !resolved && !submitted ? (
          <span style={{ fontSize: 11, color: accent }}>{tr("待确认")}</span>
        ) : null}
      </div>
      {block.severity || block.risk_details ? (
        <div style={{ fontSize: 12, color: t.textSecondary, marginBottom: 4 }}>
          {block.severity ? `${block.severity} ` : ""}
          {block.risk_details || ""}
        </div>
      ) : null}
      {params && !isAsk ? (
        <div
          style={{
            fontSize: 12,
            color: t.textSecondary,
            whiteSpace: "pre-wrap",
            wordBreak: "break-word",
            maxHeight: 96,
            overflow: "auto",
          }}
        >
          {params}
        </div>
      ) : null}
      {block.external_files ? (
        <div style={{ fontSize: 12, color: t.textSecondary, wordBreak: "break-all" }}>
          {tr("外部文件")}：{block.external_files}
        </div>
      ) : null}

      {isAsk && questions.length > 0 ? (
        <div style={{ display: "grid", gap: 8, marginTop: 6 }}>
          {questions.map((q, index) => {
            const qid = questionKey(q, index, questions.length);
            const current = selected[qid] || [];
            const isMulti = q.multi_select === true;
            return (
              <div key={qid} style={{ display: "grid", gap: 6 }}>
                <div style={{ fontSize: 13, fontWeight: 600 }}>{q.question}</div>
                {q.options?.length ? (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                    {q.options.map((opt) => {
                      const active = current.includes(opt.id);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          aria-pressed={active}
                          disabled={!canInteract || sending}
                          onClick={() => toggleOption(qid, opt.id, isMulti)}
                          title={opt.description}
                          style={{
                            border: `1px solid ${active ? accent : t.border}`,
                            background: active ? "color-mix(in srgb, #1677ff 15%, transparent)" : t.toolBg,
                            color: t.text,
                            borderRadius: 8,
                            padding: "6px 10px",
                            fontSize: 12,
                            cursor: canInteract && !sending ? "pointer" : "default",
                          }}
                        >
                          {opt.label}
                          {opt.recommended ? " ★" : ""}
                        </button>
                      );
                    })}
                  </div>
                ) : null}
                {canInteract ? (
                  <antd.Input
                    size="small"
                    value={custom[qid] || ""}
                    placeholder={q.options?.length ? tr("补充说明（可选）") : tr("请输入答复")}
                    disabled={sending}
                    onChange={(e: ReactNS.ChangeEvent<HTMLInputElement>) =>
                      setCustom((prev) => ({ ...prev, [qid]: e.target.value }))
                    }
                  />
                ) : null}
              </div>
            );
          })}
        </div>
      ) : null}

      {canInteract && isAsk ? (
        <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 8 }}>
          <antd.Button
            size="small"
            type="primary"
            loading={sending}
            disabled={!sender || !onSendAddressed}
            onClick={() => void submitAnswer()}
          >
            {tr("提交答复")}
          </antd.Button>
        </div>
      ) : null}
      {canInteract && !isAsk ? (
        <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 8 }}>
          <antd.Button
            size="small"
            type="primary"
            loading={sending}
            disabled={!sender || !onSendAddressed}
            onClick={() => void sendDecision("approved")}
          >
            {tr("批准")}
          </antd.Button>
          <antd.Button
            size="small"
            danger
            loading={sending}
            disabled={!sender || !onSendAddressed}
            onClick={() => void sendDecision("rejected")}
          >
            {tr("拒绝")}
          </antd.Button>
        </div>
      ) : null}
      {requestedMismatch ? (
        <div style={{ fontSize: 11, color: t.textSecondary, marginTop: 4 }}>
          {tr("仅 {name} 可答复", {
            name: (block.requested_of || "").split(":")[0].replace(/^@/, ""),
          })}
        </div>
      ) : null}
      {complete ? (
        <div style={{ marginTop: 6, fontSize: 11, color: t.textSecondary }}>
          {tr("需在 Matrix 回复审批")}
        </div>
      ) : null}
      {notice ? (
        <div role="status" style={{ marginTop: 4, fontSize: 11, color: "#d4380d" }}>
          {notice}
        </div>
      ) : null}
    </div>
  );
}

const RUN_END_LABEL: Record<RunEndingBlock["kind"], string> = {
  completed: "已完成",
  cancelled: "已取消",
  failed: "运行失败",
  quiet: "静默结束",
};

/** run 结束哨兵（failed/cancelled 的 error/end 块）：一行状态条，不折进思考过程。 */
export function RunErrorBar({
  block,
  t,
  tr,
}: {
  block: RunEndingBlock;
  t: ThemeColors;
  tr: (text: string, vars?: Record<string, string | number>) => string;
}) {
  const color = block.kind === "failed" ? "#e5484d" : t.textSecondary;
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 6,
        fontSize: 12,
        color,
        padding: "2px 0",
      }}
    >
      <span style={{ display: "inline-flex", flexShrink: 0 }}>
        <WarnIcon size={13} />
      </span>
      <span style={{ fontWeight: 600, flexShrink: 0 }}>
        {tr(RUN_END_LABEL[block.kind])}
      </span>
      <span style={{ color: t.textSecondary, wordBreak: "break-word" }}>
        {block.title}
      </span>
    </div>
  );
}
