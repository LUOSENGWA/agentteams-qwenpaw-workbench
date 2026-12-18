/**
 * runtimeHandoff.ts — Worker 运行时切换（Harness 交接）域。
 *
 * 端点（controller v1.2.8 worker_runtime_handoff.go，#263/#1655；老控制器 404）：
 *   GET  /workers/{n}/runtime-handoff     状态快照 + ETag 响应头
 *   POST /workers/{n}/runtime-handoff     发起切换 {request_id, target_runtime}
 *
 * 鉴权（服务端）：Manager / platform Admin only（403 = 无权限）。
 *
 * 协议纪律（与 dashboard worker-runtime-handoff.tsx 同源；**禁止裸 PUT
 * spec.runtime**——直改 CRD 绕过 preflight/checkpoint/恢复状态机，1.2.8
 * 起切换唯一正规入口是本协议）：
 *   1. 先 GET 读当前状态 + 记住 ETag（新 worker 无状态文件 → 无 ETag）；
 *   2. POST 必带条件头二选一：
 *        If-Match: "<读回的 ETag>"      （有状态）
 *        If-None-Match: *                （无状态，create-if-absent）
 *      两者皆无 → 428；request_id 需匹配 ^[A-Za-z0-9][A-Za-z0-9._-]*$ ≤128；
 *   3. phase 机（service.WorkerRuntimeState 实读）：
 *      preflight → draining → checkpointed|source_lost → stopped → creating
 *      → recovering → completed；GET 在 completed 外恒可轮询（2s 节奏，
 *      与 dashboard 一致）；
 *   4. 状态形状校验：kind 必须 = WorkerRuntimeState / schema_version = 1，
 *      不符视为不支持（诚实降级，不渲染）。
 *
 * 错误码（透传由调用方区分）：
 *   400 请求体/ID/目标运行时非法（copaw 不可作目标——退役）；
 *   403 非 Manager/Admin；404 老控制器无路由 / worker 不存在；
 *   409 已有切换在途 / 目标状态非 Running / 源 start 未注册 / ETag 冲突；
 *   428 未先读（无条件头）；503 状态存储或源 start 不可用。
 *
 * 目标运行时（backend.ValidRuntime 全集 − copaw，v1.2.8 interface.go 实读）：
 *   openclaw / hermes / qwenpaw / deepseek-harness / openhuman / codex。
 *
 * 缓存：无（显式交互 + 轮询驱动新鲜度；handoff 进行中 2s 轮询由
 * RuntimeHandoffCard 承担）。
 */
import { requestJsonFull } from "../shared";

/** 一次真实后端实例启动（Controller 验证后写入；非进程自称）。 */
export interface WorkerRuntimeStart {
  instance_id: string;
  process_id: string;
  runtime: string;
}

/** phase 全集（v1.2.8 service 校验分支实读；completed = 终态）。 */
export const RUNTIME_HANDOFF_PHASES = [
  "preflight",
  "draining",
  "checkpointed",
  "source_lost",
  "stopping",
  "stopped",
  "creating",
  "recovering",
  "completed",
] as const;
export type RuntimeHandoffPhase = (typeof RUNTIME_HANDOFF_PHASES)[number];

/** 在途切换操作记录（state.Handoff；字段均上游 omitempty 可选）。 */
export interface RuntimeHandoffOperation {
  id: string;
  phase: string;
  source: WorkerRuntimeStart;
  target_runtime: string;
  prior_targets?: WorkerRuntimeStart[];
  /** recovering/completed 才出现；completed 时 = 新的 active_start。 */
  target?: WorkerRuntimeStart | null;
  source_loss_reason?: string;
  source_stop_observed_at?: string;
  target_registered_at?: string;
  completed_at?: string;
  target_image?: string;
}

/** GET 响应（service.WorkerRuntimeStatus）+ 读回的 ETag（已剥引号）。 */
export interface WorkerRuntimeHandoffSnapshot {
  schema_version?: number;
  kind?: string;
  member_prefix?: string;
  active_start?: WorkerRuntimeStart | null;
  handoff?: RuntimeHandoffOperation | null;
  /** 目标实例启动诊断（仅 GET 返回；非空 = 目标拉起失败）。 */
  target_failure?: string;
  /** 未加引号的 ETag（32 hex）；null = 尚无状态文件（新 worker）。 */
  etag: string | null;
}

/** 可切换目标运行时（v1.2.8 ValidRuntime − copaw；与创建表单同源）。 */
export const HANDOFF_TARGET_RUNTIMES = [
  "openclaw",
  "hermes",
  "qwenpaw",
  "deepseek-harness",
  "openhuman",
  "codex",
] as const;
export type HandoffTargetRuntime = (typeof HANDOFF_TARGET_RUNTIMES)[number];

/** 切换是否仍在途（completed = 终态）。 */
export function isHandoffInProgress(op: RuntimeHandoffOperation | null | undefined): boolean {
  return !!op && op.phase !== "completed";
}

/**
 * 生成 request_id（幂等重试键）：须匹配上游 validHandoffID
 * ^[A-Za-z0-9][A-Za-z0-9._-]*$ 且 ≤128 —— "wb-h<ts36>-<rand36>" 恒满足；
 * 同一 UI 会话内重试复用同一 id（服务端同 id+source+target = 原操作回读，
 * 不另起）。 */
export function newHandoffRequestId(): string {
  return "wb-h" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);
}

function handoffPath(name: string): string {
  return (
    "/agentteams-proxy/controller/api/v1/workers/" +
    encodeURIComponent(name) +
    "/runtime-handoff"
  );
}

function stripQuotes(s: string | null): string | null {
  const v = (s || "").trim();
  if (!v) return null;
  return v.startsWith('"') && v.endsWith('"') && v.length >= 2 ? v.slice(1, -1) : v;
}

function mapSnapshot(payload: unknown, response: Response | null): WorkerRuntimeHandoffSnapshot {
  const raw = (payload && typeof payload === "object" ? payload : {}) as Record<string, unknown>;
  // 状态形状守卫（dashboard 同判据）：kind/schema_version 不符 = 不支持的
  // 状态格式 → 显式抛错（调用方按不支持降级，不渲染半懂不懂的数据）。
  if (raw.kind !== undefined && raw.kind !== "WorkerRuntimeState") {
    throw new Error("unsupported handoff state kind: " + String(raw.kind));
  }
  if (raw.schema_version !== undefined && raw.schema_version !== 1) {
    throw new Error("unsupported handoff schema_version: " + String(raw.schema_version));
  }
  const active = (raw.active_start ?? null) as WorkerRuntimeStart | null;
  const handoff = (raw.handoff ?? null) as RuntimeHandoffOperation | null;
  return {
    schema_version: raw.schema_version as number | undefined,
    kind: raw.kind as string | undefined,
    member_prefix: raw.member_prefix as string | undefined,
    active_start: active,
    handoff,
    target_failure: typeof raw.target_failure === "string" ? raw.target_failure : undefined,
    etag: stripQuotes(response ? response.headers.get("etag") : null),
  };
}

/**
 * 读当前交接状态（GET，带响应头取 ETag）。
 * 404 = 老控制器无此路由 / worker 不存在 → 调用方隐藏入口（能力探测）；
 * 403 = 无权限；503 = 状态存储不可用。
 */
export async function fetchRuntimeHandoff(
  name: string,
): Promise<WorkerRuntimeHandoffSnapshot> {
  const { payload, response } = await requestJsonFull(handoffPath(name), undefined, 30000);
  return mapSnapshot(payload, response);
}

/**
 * 发起切换（POST）：body 仅 {request_id, target_runtime}（服务端
 * DisallowUnknownFields，多一个键都 400）；条件头按读回 ETag 二选一：
 *   etag 非空 → If-Match: "<etag>"（CAS；过期 → 409 重读后重试）
 *   etag 为 null → If-None-Match: *（尚无状态文件）
 * 返回发起后的最新状态（含新 ETag）。
 */
export async function startRuntimeHandoff(
  name: string,
  target: string,
  etag: string | null,
  requestId: string,
): Promise<WorkerRuntimeHandoffSnapshot> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (etag) headers["If-Match"] = '"' + etag + '"';
  else headers["If-None-Match"] = "*";
  const { payload, response } = await requestJsonFull(handoffPath(name), {
    method: "POST",
    headers,
    body: JSON.stringify({ request_id: requestId, target_runtime: target }),
  }, 30000);
  return mapSnapshot(payload, response);
}