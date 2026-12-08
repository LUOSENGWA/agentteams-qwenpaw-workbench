// 项目历史数据面纯函数层（无 React/宿主依赖，node --test 可直接加载）。
//
// 项目历史由两条互相独立的数据源组成，前端不合并、不臆造：
// ① 快照历史——Controller 在每次项目干预（暂停/恢复/重规划/取消/完成）前
//    把 meta.json 复制到对象存储的 history/{unixNano}.json。列表端点返回
//    {project_id, snapshots:[{timestamp}]}；timestamp 是 19 位纳秒字符串
//    （超出 JS 安全整数，保持字符串并整体换算毫秒）；单快照端点原样返回
//    该次 meta JSON。该存储只覆盖带对象存储元数据的旧代际项目——服务域
//    托管的项目没有 meta，列表端点对它们回 404 {"message":"project not
//    found"}（路由存在但项目不在该存储中），与旧 Controller 的纯文本
//    404（路由缺失）语义不同，必须分开呈现。
// ② 任务转换事件——服务域项目的任务状态事件流（GET /projects/{id}/events），
//    接口按时间升序、游标分页；前端取最新一页后倒序展示。
//
// 本层负责：时间戳换算与格式化、快照排序、快照摘要抽取、原始 JSON 展示
// 文本、错误分类与事件倒序。全部纯函数，空态/降级语义可直接单测。

/** 快照文件名契约：恰好 19 位数字（unixNano）。 */
const SNAPSHOT_TS_RE = /^[0-9]{19}$/;

/** 历史快照最小形状（列表端点只返回 timestamp）。 */
export interface HistorySnapshotRef {
  timestamp: string;
}

/** 快照时间戳 → 本地毫秒时间；非法输入返回 null（不猜测）。 */
export function historySnapshotMs(timestamp: string): number | null {
  if (typeof timestamp !== "string" || !SNAPSHOT_TS_RE.test(timestamp)) {
    return null;
  }
  // BigInt 做整数除法：19 位纳秒先转 Number 会丢精度（时间仍可能算对，
  // 但后续格式化边界不可靠）。
  const ms = Number(BigInt(timestamp) / 1000000n);
  return Number.isFinite(ms) ? ms : null;
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/** 快照时间戳 → 本地时区 "YYYY-MM-DD HH:mm:ss"；非法输入原样返回。 */
export function formatHistoryTimestamp(timestamp: string): string {
  const ms = historySnapshotMs(timestamp);
  if (ms === null) return timestamp || "—";
  const d = new Date(ms);
  return (
    d.getFullYear() +
    "-" +
    pad2(d.getMonth() + 1) +
    "-" +
    pad2(d.getDate()) +
    " " +
    pad2(d.getHours()) +
    ":" +
    pad2(d.getMinutes()) +
    ":" +
    pad2(d.getSeconds())
  );
}

/** 快照列表倒序（新→旧）。19 位定长数字串的字典序即时间序；非法时间戳
 *  留在尾部并保持原相对顺序（不丢数据、不假装它有时间）。 */
export function sortHistorySnapshotsNewestFirst<T extends HistorySnapshotRef>(
  snapshots: readonly T[],
): T[] {
  const valid: T[] = [];
  const invalid: T[] = [];
  for (const s of snapshots || []) {
    if (s && typeof s.timestamp === "string" && SNAPSHOT_TS_RE.test(s.timestamp)) {
      valid.push(s);
    } else {
      invalid.push(s);
    }
  }
  valid.sort((a, b) => {
    if (a.timestamp === b.timestamp) return 0;
    return a.timestamp > b.timestamp ? -1 : 1;
  });
  return [...valid, ...invalid];
}

/** 历史读取错误分类（界面按类给出不同诚实文案，不把降级当故障）。 */
export type ProjectHistoryFailureKind =
  | "route-missing"
  | "project-not-found"
  | "snapshot-gone"
  | "ambiguous"
  | "error";

/** 从 requestJson 抛出的 Error 消息（"HTTP <status>[: <detail>]"）分类：
 *  - route-missing：旧 Controller 的纯文本 404/405（无 detail 段）；
 *  - project-not-found：路由存在、项目不在对象存储元数据集中（服务域项目）；
 *  - snapshot-gone：项目有快照历史但该时间戳已被清理；
 *  - ambiguous：项目 id 跨团队重名（需要 ?team= 才能寻址）；
 *  - error：网络错误、5xx 等真实失败。 */
export function classifyProjectHistoryError(e: unknown): ProjectHistoryFailureKind {
  if (!(e instanceof Error)) return "error";
  const m = /^HTTP (\d{3})(?::\s*([\s\S]*))?$/.exec(e.message.trim());
  if (!m) return "error";
  const status = Number(m[1]);
  const detail = (m[2] || "").trim().toLowerCase();
  if (status === 405) return "route-missing";
  if (status === 409) return "ambiguous";
  if (status === 404) {
    if (!detail) return "route-missing";
    if (detail.includes("snapshot not found")) return "snapshot-gone";
    if (detail.includes("project not found")) return "project-not-found";
    return "route-missing";
  }
  return "error";
}

/** 单快照 meta JSON 的摘要字段（全部为展示用字符串，缺省 = 空串）。 */
export interface SnapshotSummary {
  title: string;
  status: string;
  planType: string;
  team: string;
  updatedAt: string;
  updatedBy: string;
  pauseReason: string;
  version: string;
}

function asText(v: unknown): string {
  if (typeof v === "string") return v.trim();
  if (typeof v === "number" && Number.isFinite(v)) return String(v);
  return "";
}

/** 从单快照原始 meta JSON 抽取可读摘要。新旧代际字段名都认（title/name、
 *  team_id/owner_team_id）；缺字段 = 空串，由调用方决定不渲染。 */
export function summarizeSnapshotMeta(raw: unknown): SnapshotSummary {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return {
    title: asText(o.title) || asText(o.name),
    status: asText(o.status),
    planType: asText(o.plan_type),
    team: asText(o.team_id) || asText(o.owner_team_id),
    updatedAt: asText(o.updated_at),
    updatedBy: asText(o.updated_by),
    pauseReason: asText(o.pause_reason),
    version: asText(o.version),
  };
}

/** 单快照原始 JSON 的只读展示文本：稳定 2 空格缩进；序列化失败（循环引用
 *  等）回退 String；超长截断并标注 truncated=true（不把整份大 JSON 塞满
 *  内存与 DOM）。 */
export function snapshotRawJson(
  raw: unknown,
  maxChars = 20000,
): { text: string; truncated: boolean } {
  let text: string;
  try {
    text = JSON.stringify(raw, null, 2) ?? String(raw);
  } catch {
    text = String(raw);
  }
  if (text.length > maxChars) {
    return { text: text.slice(0, maxChars), truncated: true };
  }
  return { text, truncated: false };
}

/** 转换事件最小形状（时间 + 写入端单调序号 = 同一秒内的稳定次序）。 */
export interface TransitionEventRef {
  ts: string;
  seq?: number;
}

/** 转换事件倒序（新→旧）；同一秒按 seq 降序。非法时间按 0 处理并保持相对
 *  顺序（稳定排序），不因脏时间戳丢事件。 */
export function orderTransitionEventsNewestFirst<T extends TransitionEventRef>(
  events: readonly T[],
): T[] {
  return [...(events || [])].sort((a, b) => {
    const ta = a && typeof a.ts === "string" ? Date.parse(a.ts) || 0 : 0;
    const tb = b && typeof b.ts === "string" ? Date.parse(b.ts) || 0 : 0;
    if (ta !== tb) return tb - ta;
    return (b?.seq ?? 0) - (a?.seq ?? 0);
  });
}
