/**
 * diagnostics.ts — v1.2.8 运行时诊断（monitoring）域（#1651 P1-③，beta4）。
 *
 * 端点契约（逐字，v1.2.8 controller internal/server/monitoring.go @ dc3c35452）：
 *   GET /monitoring?search=&page=&limit=
 *     200 = {mode, sampledAt, items[], total, page, limit, totalPages}
 *     - page 1..1e6 默认 1；limit 1..50 默认 12；search = name/kind/runtime/phase
 *       小写子串；items 按 kind（component<manager<worker）+ name 排序
 *     - 行 = manager / worker / component（controller、dashboard 固定两行）；
 *       每行 availability：available | missing（容器不存在）| error（超时 /
 *       数据源不可用）| unsupported（无 embedded Docker 数据源 / 外部管理
 *       Worker 无容器数据源）；metrics 仅 available 行有值
 *     - 采样并行 6 槽 + 8s 超时；只采当前页
 *   GET /monitoring/{kind}/{name}/logs?tail=&since=
 *     200 = {kind, name, tail, since, sampledAt, text, truncated}——text 服务端
 *       已脱敏（Bearer/Basic + 常见 secret 模式 → [REDACTED]）；GET-only
 *     - tail 1..1000 默认 300；since RFC3339 可选
 *     - 404 = 目标或容器不存在；501 = unsupported（detail 带 reason）；
 *       502 = 数据源不可用 / 目标列表拉取失败；400 = 参数越界
 *
 * 授权：RequireAuthz(ActionGet, "monitoring")——Manager/Admin 可读，
 * 无 worker 服务账号门（与任务恢复端点 403 陷阱不同）。数据源：kubeMode =
 * embedded + Docker socket 在场才真采样，否则全行 unsupported（reason 说明）；
 * 前端必须诚实显 unsupported 并指路「组件日志」卡（Docker API 代理）作后备。
 * 老控制器（路由未部署）：405 → 面板诚实提示。
 *
 * 传输：裸 fetch（同 meta.ts 纪律）——错误分类要 status + detail（501 reason），
 * 200 body 先形状守卫（parse*）再信任；形状不符 → null/抛错，不编造。
 */
import { httpErrorStatus } from "../shared";
import { translate } from "../../i18n";

/** 诊断请求错误：显式携带 status + 501/404 body 的 detail（reason）。 */
export class DiagnosticsApiError extends Error {
  status: number;
  reason?: string;
  constructor(message: string, status: number, reason?: string) {
    super(message);
    this.name = "DiagnosticsApiError";
    this.status = status;
    this.reason = reason;
  }
}

export type DiagnosticsErrorKind =
  | "unsupported" // 405（老控制器）/ 501（无容器数据源）
  | "not_found" // 404（目标 / 容器不存在）
  | "forbidden" // 401/403
  | "bad_request" // 400（参数越界）
  | "other";

/** 错误分类（纯函数，可测）：显式 status 优先，回退消息里的 "HTTP xxx"。 */
export function classifyDiagnosticsError(e: unknown): DiagnosticsErrorKind {
  const st =
    e !== null &&
    typeof e === "object" &&
    typeof (e as { status?: unknown }).status === "number"
      ? (e as { status: number }).status
      : httpErrorStatus(e);
  if (st === 405 || st === 501) return "unsupported";
  if (st === 404) return "not_found";
  if (st === 401 || st === 403) return "forbidden";
  if (st === 400) return "bad_request";
  return "other";
}

/** 容器指标（backend.ContainerMetrics @ docker_monitoring.go）。 */
export interface ContainerMetrics {
  state: string;
  startedAt: string | null;
  restartCount: number;
  oomKilled: boolean;
  exitCode: number;
  cpuPercent: number | null;
  memoryUsageBytes: number | null;
  memoryLimitBytes: number | null;
  sampledAt: string | null;
  /** 指标采集失败原因（omitempty）。 */
  usageError?: string;
}

/** 监控目标行（monitoringTarget；kind 三值之外透传不拦）。 */
export interface MonitoringTarget {
  kind: string; // manager | worker | component
  name: string;
  runtime?: string;
  model?: string;
  phase?: string;
  agentStatus?: string;
  lastActiveAt?: string;
  runningTaskCount?: number;
  availability: "available" | "unsupported" | "missing" | "error";
  reason?: string;
  metrics: ContainerMetrics | null;
}

export interface MonitoringSnapshot {
  mode: string;
  sampledAt: string;
  items: MonitoringTarget[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface MonitoringLogs {
  kind: string;
  name: string;
  tail: number;
  since?: string;
  sampledAt: string;
  /** 服务端已脱敏。 */
  text: string;
  truncated: boolean;
}

function isInt(v: unknown): v is number {
  return typeof v === "number" && Number.isInteger(v);
}
function isNum(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}
/** omitempty 字符串：缺失/空串/非字符串 → undefined；null → 形状不符由调用方判。 */
function optStr(o: Record<string, unknown>, k: string): string | undefined {
  const v = o[k];
  return typeof v === "string" && v !== "" ? v : undefined;
}
/** RFC3339 指针字段（*time.Time）：null → null；字符串 → 值；否则形状不符。 */
function tsOrNull(o: Record<string, unknown>, k: string): string | null | "bad" {
  if (!(k in o)) return null;
  const v = o[k];
  if (v === null) return null;
  return typeof v === "string" ? v : "bad";
}

/** 形状守卫（纯函数，可测）：不符 → null（渲染层不显，不编造）。 */
export function parseContainerMetrics(raw: unknown): ContainerMetrics | null {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  if (typeof o.state !== "string") return null;
  if (!isInt(o.restartCount)) return null;
  if (typeof o.oomKilled !== "boolean") return null;
  if (!isNum(o.exitCode)) return null;
  if (o.cpuPercent !== null && !isNum(o.cpuPercent)) return null;
  if (o.memoryUsageBytes !== null && !isNum(o.memoryUsageBytes)) return null;
  if (o.memoryLimitBytes !== null && !isNum(o.memoryLimitBytes)) return null;
  const startedAt = tsOrNull(o, "startedAt");
  if (startedAt === "bad") return null;
  const sampledAt = tsOrNull(o, "sampledAt");
  if (sampledAt === "bad") return null;
  const m: ContainerMetrics = {
    state: o.state as string,
    startedAt: startedAt === "bad" ? null : (startedAt as string | null),
    restartCount: o.restartCount as number,
    oomKilled: o.oomKilled as boolean,
    exitCode: o.exitCode as number,
    cpuPercent: o.cpuPercent === null ? null : (o.cpuPercent as number),
    memoryUsageBytes: o.memoryUsageBytes === null ? null : (o.memoryUsageBytes as number),
    memoryLimitBytes: o.memoryLimitBytes === null ? null : (o.memoryLimitBytes as number),
    sampledAt: sampledAt === "bad" ? null : (sampledAt as string | null),
  };
  const ue = optStr(o, "usageError");
  if (ue) m.usageError = ue;
  if (o.usageError === null) return null; // omitempty 字符串不产出 null
  return m;
}

const AVAILABILITY = ["available", "unsupported", "missing", "error"];

export function parseMonitoringTarget(raw: unknown): MonitoringTarget | null {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  if (typeof o.kind !== "string" || o.kind === "") return null;
  if (typeof o.name !== "string" || o.name === "") return null;
  if (typeof o.availability !== "string" || !AVAILABILITY.includes(o.availability))
    return null;
  let metrics: ContainerMetrics | null = null;
  if (o.metrics !== null && o.metrics !== undefined) {
    metrics = parseContainerMetrics(o.metrics);
    if (metrics === null) return null;
  }
  const target: MonitoringTarget = {
    kind: o.kind as string,
    name: o.name as string,
    availability: o.availability as MonitoringTarget["availability"],
    metrics,
  };
  const reason = optStr(o, "reason");
  if (reason) target.reason = reason;
  if (o.reason === null) return null;
  { const rt = optStr(o, "runtime"); if (rt) target.runtime = rt; if (o.runtime === null) return null; }
  { const md = optStr(o, "model"); if (md) target.model = md; if (o.model === null) return null; }
  { const ph = optStr(o, "phase"); if (ph) target.phase = ph; if (o.phase === null) return null; }
  { const as = optStr(o, "agentStatus"); if (as) target.agentStatus = as; if (o.agentStatus === null) return null; }
  if (o.lastActiveAt !== undefined) {
    const la = tsOrNull(o, "lastActiveAt"); // omitempty 指针：null = 从未
    if (la === "bad") return null;
    if (typeof la === "string") target.lastActiveAt = la;
  }
  if (o.runningTaskCount !== undefined && o.runningTaskCount !== null) {
    if (!isInt(o.runningTaskCount)) return null;
    target.runningTaskCount = o.runningTaskCount;
  }
  return target;
}

export function parseMonitoringSnapshot(raw: unknown): MonitoringSnapshot | null {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  if (typeof o.mode !== "string") return null;
  if (typeof o.sampledAt !== "string") return null;
  if (!Array.isArray(o.items)) return null;
  if (!isInt(o.total) || (o.total as number) < 0) return null;
  if (!isInt(o.page) || (o.page as number) < 1) return null;
  if (!isInt(o.limit) || (o.limit as number) < 1) return null;
  if (!isInt(o.totalPages) || (o.totalPages as number) < 1) return null;
  const items: MonitoringTarget[] = [];
  for (const it of o.items as unknown[]) {
    const p = parseMonitoringTarget(it);
    if (p === null) return null; // 单行形状不符 = 整快照不可信
    items.push(p);
  }
  return {
    mode: o.mode as string,
    sampledAt: o.sampledAt as string,
    items,
    total: o.total as number,
    page: o.page as number,
    limit: o.limit as number,
    totalPages: o.totalPages as number,
  };
}

export function parseMonitoringLogs(raw: unknown): MonitoringLogs | null {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  if (typeof o.kind !== "string" || typeof o.name !== "string") return null;
  if (!isInt(o.tail) || (o.tail as number) < 1) return null;
  if (typeof o.sampledAt !== "string") return null;
  if (typeof o.text !== "string") return null;
  if (typeof o.truncated !== "boolean") return null;
  const logs: MonitoringLogs = {
    kind: o.kind as string,
    name: o.name as string,
    tail: o.tail as number,
    sampledAt: o.sampledAt as string,
    text: o.text as string,
    truncated: o.truncated as boolean,
  };
  const since = optStr(o, "since");
  if (since) logs.since = since;
  if (o.since === null) return null;
  return logs;
}

/** 快照查询串（纯函数，可测）：只带在场参数；search 空串不带。 */
export function buildMonitoringQuery(opts: {
  search?: string;
  page?: number;
  limit?: number;
}): string {
  const qs: string[] = [];
  const s = (opts.search ?? "").trim();
  if (s) qs.push("search=" + encodeURIComponent(s));
  if (opts.page && isInt(opts.page)) qs.push("page=" + opts.page);
  if (opts.limit && isInt(opts.limit)) qs.push("limit=" + opts.limit);
  return qs.join("&");
}

const BASE = "/agentteams-proxy/controller/api/v1/monitoring";

/** 裸 fetch 传输（同 meta.ts）：非 2xx 抛 DiagnosticsApiError（status + detail）。 */
async function diagRequest(path: string): Promise<string> {
  const host = window.QwenPaw?.host;
  const headers: Record<string, string> = {};
  let resp: Response;
  if (host?.fetch) {
    resp = await host.fetch(path, { method: "GET", headers });
  } else {
    let token = "";
    try {
      token = host?.getApiToken?.() || "";
    } catch {
      token = "";
    }
    if (token) headers.Authorization = `Bearer ${token}`;
    resp = await fetch(host ? host.getApiUrl(path) : path, {
      method: "GET",
      headers,
    });
  }
  const text = await resp.text();
  if (!resp.ok) {
    let detail = "";
    try {
      const p: unknown = text ? JSON.parse(text) : null;
      if (p !== null && typeof p === "object") {
        const oo = p as Record<string, unknown>;
        if (typeof oo.message === "string") detail = oo.message;
        else if (typeof oo.detail === "string") detail = oo.detail;
        else if (typeof oo.error === "string") detail = oo.error;
      }
    } catch {
      detail = text.slice(0, 160);
    }
    throw new DiagnosticsApiError(
      detail ? `HTTP ${resp.status}: ${detail}` : `HTTP ${resp.status}`,
      resp.status,
      detail,
    );
  }
  return text;
}

/** GET /monitoring 快照（200 → parse 守卫；形状不符抛 HTTP 200 错）。 */
export async function fetchMonitoringSnapshot(
  opts: { search?: string; page?: number; limit?: number } = {},
): Promise<MonitoringSnapshot> {
  const q = buildMonitoringQuery(opts);
  const text = await diagRequest(`${BASE}${q ? "?" + q : ""}`);
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new DiagnosticsApiError(translate("HTTP 200: body 不是 JSON"), 200);
  }
  const snap = parseMonitoringSnapshot(raw);
  if (snap === null)
    throw new DiagnosticsApiError(translate("HTTP 200: monitoring 快照形状不符"), 200);
  return snap;
}

/** GET /monitoring/{kind}/{name}/logs（200 → parse 守卫；404/501/502 语义见文件头）。 */
export async function fetchMonitoringLogs(
  kind: string,
  name: string,
  opts: { tail?: number; since?: string } = {},
): Promise<MonitoringLogs> {
  const qs: string[] = [];
  if (opts.tail && isInt(opts.tail)) qs.push("tail=" + opts.tail);
  if (opts.since) qs.push("since=" + encodeURIComponent(opts.since));
  const q = qs.join("&");
  const text = await diagRequest(
    `${BASE}/${encodeURIComponent(kind)}/${encodeURIComponent(name)}/logs${q ? "?" + q : ""}`,
  );
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new DiagnosticsApiError(translate("HTTP 200: body 不是 JSON"), 200);
  }
  const logs = parseMonitoringLogs(raw);
  if (logs === null)
    throw new DiagnosticsApiError(translate("HTTP 200: monitoring logs 形状不符"), 200);
  return logs;
}
