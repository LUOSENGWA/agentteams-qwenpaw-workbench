// P0-B item2 — NMH 锁定/决策卡（只读 + 回看）。
// 数据 = task 级 nmhLock/nmh_lock envelope（controller 透传；仅终局显式
// resolve 写入，locked_at=服务端 UTC——前端只展示，绝不本地计算时间）。
// 契约（contracts/attention.json nmh_lock）：locked_at / nodes[{id,status,
// answer?}] / spec_ref（四字段：goal/acceptance/out_of_scope/
// decision_class）+ envelope 其余字段（决策树/约束/术语对齐摘要）按 envelope
// 原样渲染（key=原始键名，值=JSON 摘要）——**无数据不显示**（lockPlanSections
// 返回 null → 不渲染；缺字段缺行，🏳️ fail-closed 不伪造）。

import { lockPlanSections } from "../api";
import { useThemeColors } from "../theme";
import { useT } from "../i18n";

const host = window.QwenPaw.host;
const React = host.React;
const antd = host.antd;

const pad2 = (n: number) => String(n).padStart(2, "0");
function fmtDateTime(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
}

const shortJson = (v: unknown): string => {
  try {
    const s = JSON.stringify(v);
    if (!s) return "";
    return s.length > 240 ? s.slice(0, 240) + "…" : s;
  } catch {
    return String(v);
  }
};

export function LockPlanCard({ lock }: { lock: Record<string, unknown> | null | undefined }) {
  const tr = useT();
  const t = useThemeColors();
  const view = lockPlanSections(lock ?? null);
  if (!view) return null; // 无数据不显示（诚实降级）

  const spec = view.spec;
  return (
    <div
      style={{
        borderRadius: 10,
        border: `1px solid ${t.border}`,
        background: t.mode === "dark" ? "rgba(82,196,26,0.06)" : "rgba(82,196,26,0.04)",
        padding: "10px 12px",
        display: "grid",
        gap: 8,
      }}
    >
      {/* 头：锁定态 + 服务端时间（只展示，不本地计算） */}
      <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
        <antd.Tag color="green" style={{ marginRight: 0 }}>
          {tr("✅ 已锁定")}
        </antd.Tag>
        {view.lockedAt ? (
          <span style={{ fontSize: 11, color: t.textSecondary }}>
            {tr("锁定时间")}: {fmtDateTime(view.lockedAt)}
          </span>
        ) : null}
      </div>

      {/* 决策树节点清单（answered/pending + answer） */}
      {view.nodes.length ? (
        <div style={{ display: "grid", gap: 4 }}>
          <div style={{ fontSize: 11, color: t.textSecondary }}>{tr("决策树节点")}</div>
          {view.nodes.map((n) => (
            <div
              key={n.id}
              style={{
                display: "flex",
                alignItems: "flex-start",
                gap: 6,
                fontSize: 12,
                flexWrap: "wrap",
              }}
            >
              <span style={{ fontFamily: "ui-monospace, monospace", color: t.text, minWidth: 48 }}>
                {n.id}
              </span>
              <antd.Tag
                color={n.status === "answered" ? "green" : "default"}
                style={{ marginRight: 0, fontSize: 11 }}
              >
                {n.status === "answered" ? tr("已回答") : tr("待答")}
              </antd.Tag>
              {n.answer ? (
                <span style={{ color: t.textSecondary, flexBasis: "100%", paddingLeft: 2 }}>
                  {n.answer}
                </span>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}

      {/* spec 四字段（04-NMH：goal/acceptance/out_of_scope/decision_class）——缺字段缺行 */}
      {spec ? (
        <div style={{ display: "grid", gap: 4, fontSize: 12 }}>
          {spec.goal ? (
            <div>
              <span style={{ color: t.textSecondary }}>{tr("目标")}: </span>
              <span style={{ color: t.text }}>{spec.goal}</span>
            </div>
          ) : null}
          {spec.acceptance && spec.acceptance.length ? (
            <div>
              <span style={{ color: t.textSecondary }}>{tr("验收")}: </span>
              <span style={{ color: t.text }}>{spec.acceptance.join("；")}</span>
            </div>
          ) : null}
          {spec.out_of_scope && spec.out_of_scope.length ? (
            <div>
              <span style={{ color: t.textSecondary }}>{tr("排除范围")}: </span>
              <span style={{ color: t.text }}>{spec.out_of_scope.join("；")}</span>
            </div>
          ) : null}
          {spec.decision_class ? (
            <div>
              <span style={{ color: t.textSecondary }}>{tr("决策等级")}: </span>
              <span style={{ color: t.text }}>{spec.decision_class}</span>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* envelope 其余字段（决策树/约束/术语对齐摘要等）——按 envelope 原样 */}
      {view.extras.length ? (
        <details style={{ fontSize: 12 }}>
          <summary style={{ color: t.textSecondary, cursor: "pointer" }}>
            {tr("其他 envelope 字段")}（{view.extras.length}）
          </summary>
          <div style={{ display: "grid", gap: 3, marginTop: 6 }}>
            {view.extras.map((x) => (
              <div key={x.key} style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                <span style={{ fontFamily: "ui-monospace, monospace", color: t.text, flexShrink: 0 }}>
                  {x.key}
                </span>
                <span style={{ color: t.textSecondary, wordBreak: "break-all" }}>
                  {shortJson(x.value)}
                </span>
              </div>
            ))}
          </div>
        </details>
      ) : null}
    </div>
  );
}
