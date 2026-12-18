/**
 * chatContext.ts — 会话上下文用量（Controller 1.3.0 / Dashboard #390）纯逻辑。
 *
 * 阈值与 Dashboard 口径一致：<50% 绿、≥50% 黄、≥65% 橙、≥80% 红；
 * 比较前不取整；群聊取房间内已知 Agent 的最大占比。
 */
export interface ChatContextUsageLike {
  status?: string;
  used_tokens?: number | null;
  window_tokens?: number | null;
  read_only?: boolean;
}

/** 已用/窗口数字的紧凑显示（Dashboard #390：K/M，最多 1/2 位小数）。 */
export function compactContextTokens(tokens: number): string {
  if (!Number.isFinite(tokens) || tokens < 0) return "0";
  if (tokens >= 1_000_000) {
    return (
      (tokens / 1_000_000).toLocaleString("en-US", {
        maximumFractionDigits: 2,
      }) + "M"
    );
  }
  if (tokens >= 1_000) {
    return (
      (tokens / 1_000).toLocaleString("en-US", {
        maximumFractionDigits: 1,
      }) + "K"
    );
  }
  return String(tokens);
}

/** 占比显示（Dashboard #390：极低占比用 <0.1%）。 */
export function contextPercentLabel(ratio: number | null): string {
  if (ratio == null || !Number.isFinite(ratio)) return "";
  const percent = ratio * 100;
  if (percent > 0 && percent < 0.1) return "<0.1%";
  return (
    percent.toLocaleString("en-US", {
      maximumFractionDigits: 1,
    }) + "%"
  );
}

/** 已用/窗口；窗口缺失或非法 → null（调用方按 unknown 处理）。 */
export function contextRatio(u?: ChatContextUsageLike | null): number | null {
  if (!u) return null;
  const used = u.used_tokens;
  const win = u.window_tokens;
  if (typeof used !== "number" || typeof win !== "number") return null;
  if (used < 0 || win <= 0) return null;
  return used / win;
}

export const CONTEXT_RING_COLOR = {
  green: "#52c41a",
  yellow: "#faad14",
  orange: "#fa8c16",
  red: "#ff4d4f",
  unknown: "#8c8c8c",
} as const;

/** 环形进度颜色（阈值：50/65/80，不取整比较）。 */
export function contextRingColor(ratio: number | null): string {
  if (ratio == null) return CONTEXT_RING_COLOR.unknown;
  if (ratio < 0.5) return CONTEXT_RING_COLOR.green;
  if (ratio < 0.65) return CONTEXT_RING_COLOR.yellow;
  if (ratio < 0.8) return CONTEXT_RING_COLOR.orange;
  return CONTEXT_RING_COLOR.red;
}

/** 需要刷新轮询的相位（仅 pending/进行中；ready/failed/unsupported/unavailable 不轮询）。 */
export function contextNeedsPoll(status?: string): boolean {
  return status === "queued" || status === "compacting" || status === "busy";
}

/** 回复刚结束时快照可能尚未落盘：#380 只对 unavailable 再补查一次。 */
export function shouldRetryUnavailableContext(
  rows: Array<{ error?: string; usage?: ChatContextUsageLike | null }>,
): boolean {
  return rows.some(
    (row) => !row.error && row.usage?.status === "unavailable",
  );
}

/** 状态 → i18n 键（中文源键；en 在字典里）。未知状态原样回显。 */
export function contextStatusKey(status?: string): string {
  switch (status) {
    case "ready":
      return "可用";
    case "busy":
      return "本轮繁忙（可排队）";
    case "queued":
      return "已排队";
    case "compacting":
      return "压缩中";
    case "failed":
      return "压缩失败";
    case "unsupported":
      return "不支持";
    case "unavailable":
      return "不可用";
    default:
      return status || "加载中…";
  }
}

/** 房间内可查询 Agent = 身份清单（Worker/Manager）∩ 房间成员。 */
export function pickRoomAgents<T extends { id: string }>(
  identities: T[],
  memberIds: Set<string> | string[],
): T[] {
  const members = memberIds instanceof Set ? memberIds : new Set(memberIds);
  const seen = new Set<string>();
  const out: T[] = [];
  for (const item of identities) {
    if (!item.id || seen.has(item.id) || !members.has(item.id)) continue;
    seen.add(item.id);
    out.push(item);
  }
  return out;
}

/** 解析 GET /api/v1/managers（{managers:[...]} 或数组）→ {id,name}。 */
export function parseManagerIdentities(
  raw: unknown,
): Array<{ id: string; name: string }> {
  let list: unknown = raw;
  if (!Array.isArray(raw) && raw && typeof raw === "object") {
    const managers = (raw as { managers?: unknown }).managers;
    if (Array.isArray(managers)) list = managers;
  }
  if (!Array.isArray(list)) return [];
  const out: Array<{ id: string; name: string }> = [];
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const rec = item as { name?: unknown; matrixUserID?: unknown; matrixUserId?: unknown };
    const id = typeof rec.matrixUserID === "string" ? rec.matrixUserID : typeof rec.matrixUserId === "string" ? rec.matrixUserId : "";
    if (!id) continue;
    out.push({ id, name: typeof rec.name === "string" && rec.name ? rec.name : id });
  }
  return out;
}
