// P0-B item1 — NMH 单题卡（04-NMH 协议 §8：一次一问 + 持久展示面）。
// 数据 = attention 正源项（controller 聚合 / 团队 inbox 行，双轨 nmh 字段
// 已在 teamRowToAttentionItem 归一）；题面/选项/推荐/期限/题序全从
// envelope 取数（buildNmhQuestionView 纯函数）——envelope 缺席返回 null
// （🏳️ fail-closed：无源不渲染，绝不伪造题面）。
// 协议硬约束：
//  - 一次一问：index/total 恒显「第 i/N 题」；
//  - suggested 仅徽章提示，**绝不自动选中、绝不自动提交**（§8）；
//  - 回答走 TH-4 resolve 端点（留痕 resolvedVia=dashboard）；404（旧
//    controller 未部署）→ 回退 legacy answerAttention（Matrix DECISION，
//    本地 409 去重保留现状）；
//  - 已答/已过期 → 只读回看（已答卡面），不重发。
// 挂载：AttentionPanel 右栏详情（持久展示面，群聊 @ 不算展示面）。

import type * as ReactNS from "react";

import {
  type AttentionItem,
  answerAttention,
  buildNmhQuestionView,
  resolveAttention,
  resolveAttentionRoom,
} from "../api";
import { useThemeColors } from "../theme";
import { useT } from "../i18n";

const host = window.QwenPaw.host;
const React = host.React;
const antd = host.antd;

const MAX_FREE_TEXT = 500; // 契约：resolution/comment 上限 500 runes

const pad2 = (n: number) => String(n).padStart(2, "0");
function fmtDateTime(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
}

/** 提交后本地记录（resolve 成功 / fallback 成功 / 409 去重）。 */
interface LocalAnswer {
  answer: string;
  /** "resolve" = TH-4 端点留痕；"fallback" = legacy Matrix DECISION。 */
  via: "resolve" | "fallback";
  /** 服务端回显（resolve 路径）。 */
  resolvedBy?: string;
  resolvedAt?: string;
  /** 409 去重命中（服务端已答/重复提交）。 */
  dedup?: boolean;
}

export function NmhQuestionCard({
  item,
  onAnswered,
}: {
  item: AttentionItem;
  /** 回答落地后回调（面板刷新 attention 聚合，30s 轮询外立即保新）。 */
  onAnswered?: () => void;
}) {
  const tr = useT();
  const t = useThemeColors();
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [freeText, setFreeText] = React.useState("");
  const [basis, setBasis] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [local, setLocal] = React.useState<LocalAnswer | null>(null);

  const view = buildNmhQuestionView(item);
  // 服务端已答（resolved）或本地 connector 去重（answered_locally）= 只读态。
  const serverAnswered =
    !!item.resolved || !!item.answered_locally || !!item.resolution;
  if (!view) return null;

  const hasOptions = view.options.length > 0;
  const expired =
    !serverAnswered &&
    !!view.expiresAt &&
    !isNaN(new Date(view.expiresAt).getTime()) &&
    new Date(view.expiresAt).getTime() < Date.now();
  const answered = serverAnswered || !!local;
  const answerText = local
    ? local.answer
    : (item.resolution || "").trim();
  const viaLabel = local
    ? local.dedup
      ? tr("已回答（服务端已处理，去重）")
      : local.via === "resolve"
        ? tr("已回答（resolve 端点，留痕）")
        : tr("已回答（本地回退，无 trace）")
    : null;

  const submit = async () => {
    if (busy || answered) return;
    const text = freeText.trim();
    const basisText = basis.trim();
    // 组 resolution/comment/evidence（契约：有选项时 resolution 必须是
    // option id，自由文本须 evidence.freeform=true 声明）。
    let resolution = "";
    let comment: string | undefined;
    let evidence: Record<string, unknown> | undefined;
    if (hasOptions) {
      if (selectedId) {
        resolution = selectedId;
        comment = text || (basisText || undefined);
      } else if (text) {
        resolution = text.slice(0, MAX_FREE_TEXT);
        evidence = { freeform: true };
        comment = basisText || undefined;
      } else {
        setError(tr("请选择一个选项或填写自由回答"));
        return;
      }
    } else {
      if (!text) {
        setError(tr("请填写自由回答"));
        return;
      }
      resolution = text.slice(0, MAX_FREE_TEXT);
      comment = basisText || undefined;
      evidence = { freeform: true };
    }
    setBusy(true);
    setError(null);
    try {
      let done = false;
      // ① task-scope resolve 端点（1.2.9+ 留痕；legacy 404/403 → ②）。
      if (item.task_id) {
        const r = await resolveAttention(item.task_id, {
          resolution,
          ...(comment ? { comment } : {}),
          ...(evidence ? { evidence } : {}),
        });
        if (r.ok) {
          setLocal({
            answer: hasOptions && selectedId
              ? (view.options.find((o) => o.id === selectedId)?.label || selectedId)
              : resolution,
            via: "resolve",
            resolvedBy: r.result.resolvedBy,
            resolvedAt: r.result.resolvedAt,
          });
          done = true;
        } else if (r.status === 409) {
          // 已答/重复提交/任务已变更 = 去重口径（保留现状：不报错，置已答）。
          setLocal({
            answer: hasOptions && selectedId
              ? (view.options.find((o) => o.id === selectedId)?.label || selectedId)
              : resolution,
            via: "fallback",
            dedup: true,
          });
          done = true;
        } else if (r.status !== 404 && r.status !== 403) {
          // 400/5xx = 真错误（不静默、不伪造成功）。
          setError(r.message ? tr("回答失败：{e}", { e: r.message }) : tr("回答失败（端点拒绝）"));
          return;
        }
        // 404 = 旧 controller（1.2.8 系列）无 task-scope 端点；
        // 403 = legacy 模式显式 admin token（service 拒 system actor）/ 无任务 ACL → 走 ②。
      }
      if (!done) {
        // ② legacy fallback：Matrix DECISION（connector 本地 409 去重保留现状）。
        const roomId = resolveAttentionRoom(item);
        if (!roomId) {
          setError(tr("resolve 端点不可用且无任务房间（无法回答）"));
          return;
        }
        const label =
          hasOptions && selectedId
            ? (view.options.find((o) => o.id === selectedId)?.label || selectedId)
            : resolution;
        try {
          await answerAttention({
            room_id: roomId,
            task_id: item.task_id,
            kind: item.kind,
            attempt: item.attempt,
            answer: label,
            optionId: hasOptions && selectedId ? selectedId : undefined,
            basis: basisText || undefined,
          });
          setLocal({ answer: label, via: "fallback" });
        } catch (e) {
          const s = (e as { message?: string })?.message || String(e);
          // 409 = connector 本地去重（重复回答）→ 已答口径，不报错。
          if (/409/.test(s)) {
            setLocal({ answer: label, via: "fallback", dedup: true });
          } else {
            throw e;
          }
        }
      }
      onAnswered?.();
    } catch (e) {
      setError(
        e instanceof Error
          ? tr("回答失败：{e}", { e: e.message })
          : tr("回答失败（端点拒绝）"),
      );
    } finally {
      setBusy(false);
    }
  };

  const optRow = (o: { id: string; label: string; description?: string }) => {
    const isSel = selectedId === o.id;
    const isSug = view.suggested === o.id;
    return (
      <div
        key={o.id}
        onClick={() => {
          if (!answered) setSelectedId(isSel ? null : o.id);
        }}
        style={{
          display: "flex",
          alignItems: "flex-start",
          gap: 8,
          padding: "8px 10px",
          borderRadius: 8,
          border: `1px solid ${isSel ? "#1677ff" : t.border}`,
          background: isSel
            ? (t.mode === "dark" ? "rgba(22,119,255,0.14)" : "rgba(22,119,255,0.06)")
            : "transparent",
          cursor: answered ? "default" : "pointer",
          opacity: expired ? 0.55 : 1,
        }}
      >
        <span
          style={{
            width: 14,
            height: 14,
            borderRadius: "50%",
            border: `2px solid ${isSel ? "#1677ff" : t.border}`,
            background: isSel ? "#1677ff" : "transparent",
            flexShrink: 0,
            marginTop: 3,
          }}
        />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
            <span style={{ fontSize: 13, fontWeight: 600, color: t.text }}>
              {o.label}
            </span>
            {isSug ? (
              // 推荐仅徽章提示——绝不自动选中/自动提交（NMH §8）。
              <antd.Tag color="green" style={{ marginRight: 0, fontSize: 11 }}>
                {tr("推荐")}
              </antd.Tag>
            ) : null}
          </div>
          {o.description ? (
            <div style={{ fontSize: 12, color: t.textSecondary, marginTop: 2, lineHeight: 1.5 }}>
              {o.description}
            </div>
          ) : null}
        </div>
      </div>
    );
  };

  return (
    <div
      style={{
        borderRadius: 10,
        border: `1px solid ${answered ? t.border : "#fa8c16"}`,
        background: answered
          ? "transparent"
          : t.mode === "dark"
            ? "rgba(250,140,22,0.08)"
            : "rgba(250,140,22,0.04)",
        padding: "10px 12px",
        display: "grid",
        gap: 8,
      }}
    >
      {/* 题头：一次一问 第 i/N 题 + 节点 + 终局 + 期限 */}
      <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
        <antd.Tag color="purple" style={{ marginRight: 0 }}>
          NMH
        </antd.Tag>
        {view.node ? (
          <antd.Tag style={{ marginRight: 0, fontFamily: "ui-monospace, monospace" }}>
            {view.node}
          </antd.Tag>
        ) : null}
        {view.index && view.total ? (
          <span style={{ fontSize: 12, fontWeight: 700, color: t.text }}>
            {tr("第 {i}/{n} 题", { i: view.index, n: view.total })}
          </span>
        ) : null}
        {view.terminal ? (
          <antd.Tag color="gold" style={{ marginRight: 0 }}>
            {tr("终局题")}
          </antd.Tag>
        ) : null}
        {view.expiresAt ? (
          <span
            style={{
              fontSize: 11,
              color: expired ? "#f5222d" : t.textSecondary,
              marginLeft: "auto",
            }}
          >
            {tr("截止 {t}", { t: fmtDateTime(view.expiresAt) })}
          </span>
        ) : null}
      </div>

      {/* 题面 */}
      <div style={{ fontSize: 13, color: t.text, lineHeight: 1.6, whiteSpace: "pre-wrap" }}>
        {view.question}
      </div>

      {/* 选项（一次一问：本卡只承载 envelope 单题；多题由 30s 轮询逐题推进） */}
      {hasOptions && !answered ? (
        <div style={{ display: "grid", gap: 6 }}>{view.options.map(optRow)}</div>
      ) : null}

      {/* 自由文本：无选项 = 必填；有选项 = 补充说明（选填） */}
      {!answered ? (
        <div style={{ display: "grid", gap: 6 }}>
          {hasOptions && selectedId ? (
            <antd.Input.TextArea
              rows={2}
              maxLength={MAX_FREE_TEXT}
              showCount
              value={freeText}
              disabled={expired}
              onChange={(e: ReactNS.ChangeEvent<HTMLTextAreaElement>) => setFreeText(e.target.value)}
              placeholder={tr("补充说明（可选，≤500 字）")}
            />
          ) : (
            <antd.Input.TextArea
              rows={3}
              maxLength={MAX_FREE_TEXT}
              showCount
              value={freeText}
              disabled={expired}
              onChange={(e: ReactNS.ChangeEvent<HTMLTextAreaElement>) => setFreeText(e.target.value)}
              placeholder={tr("自由回答（≤500 字）")}
            />
          )}
          <antd.Input
            maxLength={MAX_FREE_TEXT}
            value={basis}
            disabled={expired}
            onChange={(e: ReactNS.ChangeEvent<HTMLInputElement>) => setBasis(e.target.value)}
            placeholder={tr("依据（可选）")}
          />
          {error ? (
            <div style={{ fontSize: 12, color: "#f5222d" }}>{error}</div>
          ) : null}
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <antd.Button
              type="primary"
              size="small"
              loading={busy}
              disabled={expired}
              onClick={() => void submit()}
            >
              {busy ? tr("发送中") : tr("回答")}
            </antd.Button>
            <span style={{ fontSize: 11, color: t.textSecondary }}>
              {tr("答案将以当前登录身份（人类）发回任务房间")}
            </span>
          </div>
        </div>
      ) : (
        /* 只读回看（已答/已过期/服务端已答）——已答卡面不重发。 */
        <div style={{ display: "grid", gap: 4 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
            <antd.Tag color={expired ? "red" : "green"} style={{ marginRight: 0 }}>
              {expired ? tr("已过期") : tr("已回答")}
            </antd.Tag>
            {viaLabel ? (
              <span style={{ fontSize: 12, color: t.textSecondary }}>{viaLabel}</span>
            ) : null}
            {local?.resolvedBy ? (
              <span style={{ fontSize: 11, color: t.textSecondary }}>
                {tr("由 {s} 于 {t} 处理", { s: local.resolvedBy, t: fmtDateTime(local.resolvedAt) })}
              </span>
            ) : null}
          </div>
          {answerText ? (
            <div style={{ fontSize: 12, color: t.text }}>
              {tr("回答")}: {answerText}
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
