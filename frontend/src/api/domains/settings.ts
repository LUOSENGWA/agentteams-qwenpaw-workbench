// 设置域（/sglang/*、/auth-status、/config/*）：自检、SGLang 负载/模型、地址探测、管理员验证、配置导入导出。

import { requestJson, requestJsonConditional } from "../shared";
import {
  cachedRequest,
  clearAll,
  invalidateTags,
  NOT_MODIFIED,
  conditionalValue,
} from "../../requestCache";
import { lruReadThrough, lruClear } from "../../cache/memoryLru";
import { notifyMatrixProfileChanged } from "../../lib/matrixProfileEvents";
import { resetProjectOrgClientCaches } from "../../lib/projectOrgStore.ts";

interface SelfCheckItem {
  name: string;
  ok: boolean;
  // 14.34：预期态（结构性 401 等）——非故障，前端显 ⚠️ 琥珀而非 ❌ 红。
  warn?: boolean;
  detail?: string;
  hint?: string | null;
}

export interface SelfCheckResult {
  level?: string;
  ok: boolean;
  checks?: SelfCheckItem[];
  levels?: SelfCheckResult[];
  summary?: Record<string, string>;
  rooms?: L3RoomResult[];
}

export interface L3RoomResult {
  room_id: string;
  members?: number | null;
  members_error?: string;
  ping_ok: boolean;
  ping_event_id?: string;
  ping_error?: string;
  reply: { ok: boolean; sender?: string; body?: string; detail?: string };
  artifact?: { ok: boolean; detail: string } | null;
}

/** SGLang 集群负载（可选模块，L1 专属——/v1/loads 每 DP rank 核心字段）。 */
export interface SglangRank {
  dp_rank: number;
  /** 本 rank 负载快照发布时刻（epoch 秒；SGLang load_snapshot publish 时刻）。
   *  与顶层 timestamp 区分：顶层=请求处理时刻（≈RTT），非快照新鲜度。0=旧版无字段 */
  snapshot_ts?: number;
  num_running_reqs: number;
  num_waiting_reqs: number;
  num_used_tokens: number;
  /** 在途请求（running+waiting）token 总量——非 KV 池容量，勿当分母显示 */
  num_total_tokens: number;
  /** KV 池容量（SGLang max_total_num_tokens；旧版 /v1/loads 无此字段时为 0） */
  pool_total_tokens: number;
  /** 并发上限 max_running_requests（0=旧版无字段，前端隐藏 "/cap"） */
  max_running_requests: number;
  token_usage: number;
  utilization: number;
  cache_hit_rate: number;
  gen_throughput: number;
  /** 显存分段（GB；全 0=旧版无 memory 段，前端整行隐藏） */
  mem_weight_gb: number;
  mem_kv_gb: number;
  mem_graph_gb: number;
  mem_token_capacity: number;
}

export interface SglangLoads {
  ok: boolean;
  timestamp: string;
  accelerator: string;
  /** 每 DP rank 的加速器数（顶层；0=旧版无字段） */
  num_accelerators: number;
  /** SGLang 版本（顶层） */
  version: string;
  ranks: SglangRank[];
}

/** 不缓存：消费方是自适应高频轮询（HomePage sgCadenceRef 1s/5s、
 * OpsPanel 1s/15s——14.26/14.33「刷新很慢几乎不刷」实证后改的活性档），
 * 新鲜度即该端点全部价值，任何 TTL/SWR 都会复现停摆缺陷。 */
export async function fetchSglangLoads(): Promise<SglangLoads> {
  return (await requestJson("/agentteams-proxy/sglang/loads")) as SglangLoads;
}

/** 在服模型列表（SGLang /v1/models 代理；创建 Worker 模型下拉用）。
 * SGLang 模块未启用 → 404 → 返回空列表（前端降级自由输入）。
 * cachedRequest 包裹（sglang/models，60s）——
 * 原高频轮询位点迁移 usePoller 后，同 key 调用经缓存合并为一次回源。
 * 批次 4：外层 LRU（sglang/models，120s 档）先读后台刷 + 过期条件
 * 再验证（If-None-Match → 304 保旧值 / 200 带新 ETag 回写）。 */
export async function fetchSglangModels(): Promise<string[]> {
  const base = (): Promise<string[]> =>
    cachedRequest(
      "sglang/models",
      60000,
      async (etag?: string) => {
        try {
          const { payload, response } = await requestJsonConditional(
            "/agentteams-proxy/sglang/models",
            etag,
          );
          if (payload === NOT_MODIFIED) return NOT_MODIFIED;
          const d = payload as { models?: string[] };
          return conditionalValue(
            d.models || [],
            response?.headers.get("etag") ?? null,
          );
        } catch {
          return [];
        }
      },
      { tags: ["sglang"] },
    );
  return lruReadThrough("sglang/models", 120_000, base) as Promise<string[]>;
}

// 地址条目 = 纯 URL（服务原生认证，内网默认形态）或
// {url, auth?}（显式覆盖凭据——公网网关 Basic 门 / API key 门）。
interface AddressAuth {
  type: "basic" | "bearer";
  username?: string;
  password?: string;
  token?: string;
}
interface AddressEntryObj {
  url: string;
  auth?: AddressAuth;
}
export type AddressEntry = string | AddressEntryObj;
/** 取条目的 url 字符串（统一入口，防各处手写 entry.url 漏判 string）。 */
export function entryUrl(e: AddressEntry | undefined | null): string {
  if (!e) return "";
  if (typeof e === "string") return e.trim();
  return (e.url || "").trim();
}

/** 统一入口每槽鉴权（对齐鸿蒙 App A8b）：none=服务自身认证；basic/bearer 覆盖。 */
export type EntryAuthWire = {
  type: "basic" | "bearer" | "none" | string;
  username?: string;
  password?: string;
  token?: string;
};

export interface WorkbenchConfig {
  matrix_homeservers: AddressEntry[];
  controller_urls: AddressEntry[];
  controller_token: string;
  matrix: {
    user_id: string;
    access_token: string;
    device_id: string;
  };
  effective?: {
    matrix: string;
    controller: string;
 // /config effective 补 gateway（地址模式固定档同源）。
    gateway?: string;
  };
  // SGLang 双地址（内网/外网）；旧单地址 url 由后端自动迁移。
  sglang?: {
    enabled?: boolean;
    url?: string;
    urls?: AddressEntry[];
  };
  // L1 管理员验证二选一（admin 账号密码 / controller_token）。
  // admin_password / console_session 服务端 redact 为 "***"（键存在=已配置）。
  admin_username?: string;
  admin_password?: string;
  gateway_admin_url?: string;
  // Higress 双地址（canonical；legacy 单值键=urls[0] 镜像）。
  gateway_admin_urls?: AddressEntry[];
  // Dashboard 地址——仅用于 Worker 详情「打开 Tracing」跳转；空=未配置。
  dashboard_url?: string;
  // 持久化诊断（后端 GET /config 自 14.12 已返回，
  // 前端此前未消费——「内外网固定没生效/账密没记忆」无法自证时，
  // 设置页直接显示落盘证据）。
  configPath?: string;
  configSavedAt?: number; // config 文件 mtime（epoch 秒）
  configWritable?: boolean; // 配置目录可写性
  // 配置修订号（页面加载时取走，保存时
  // 回传——磁盘在此期间被外部改动则 PUT 409，挡住旧表单静默覆盖）。
  config_rev?: string | null;
  // 最近一次后端加载结局——
  // ok=正常 / defaults-fallback=主文件缺失/损坏且无备份（在跑默认值！）/
  // restored-from-backup=已从备份自愈 / unknown=尚未加载。
  config_health?: {
    state: "ok" | "defaults-fallback" | "restored-from-backup" | "unknown" | string;
    path?: string;
    mtime?: number;
    size?: number;
    writable?: boolean;
  };
  // 逐条凭据存在态自证（redact 前对原始态算的有无标记，不泄露值）：
  // 地址条目三态 saved=完整凭据在 / username-only=只存了用户名（密码
  // 缺失，需补）/ none=裸 URL 或无 auth。设置页显形——「basic 密码要不要
  // 重新填」一眼可判（username-only=真缺要填；saved=留空即保持不变）。
  // admin_password 仅 saved|none（admin 用户名是独立字段恒在，无
  // username-only 态）。
  credential_state?: {
    matrix_homeservers?: string[];
    controller_urls?: string[];
    gateway_admin_urls?: string[];
    sglang_urls?: string[];
    admin_password?: "saved" | "none" | string;
    // 统一入口每槽鉴权存在态（对齐鸿蒙 A8b）。
    entry_auth_lan?: "saved" | "username-only" | "none" | string;
    entry_auth_wan?: "saved" | "username-only" | "none" | string;
  };
 // 控制台特效安抚（默认开；false=启用动画）。
 // 保留为兼容键（console_effects 三档取代；
  // 后端 load 迁移时以其值推导初值，前端只读不写）。
  console_calm?: boolean;
 // 控制台特效三档
  // （light=动画保留+模糊封顶[默认] / off=动画与模糊全停 / full=上游原样）。
  console_effects?: "light" | "off" | "full";
  console_session?: string;
  // token 文件路径（首选获取方式——连接器每次请求实时读，
  // 永不陈旧、轮换自动适应、不依赖 docker/终端）。非机密（路径非 token 值）。
  // token 解析来源（"file"=token 文件实时读 /
  // "config"=本地配置 / "env"=宿主环境变量 / "file_unreadable"|"invalid"=配置
  // 了但坏了 / ""=无）——file/env 时 controller_token 为空但 L1 数据面可用，
  // 前端门控以此为准。token 值本身永不离开连接器进程。
  controllerTokenSource?: string;
  // 地址手动固定档（auto=自动切换[默认] / lan=固定内网 / wan=固定外网）。
  address_mode?: "auto" | "lan" | "wan";
  // ── D41 单一入口（AgentTeams entry）────────────────────────
  // 一个入口地址 + 一个 Matrix 账号；controller/matrix/模型地址由入口
  // 自动派生（同一 origin）。旧多地址配置 config_schema=legacy 时
  // entry_url 为空、entry_suggested 给出只读迁移建议。
  entry_url?: string;
  // 外网入口 + 每槽鉴权（对齐鸿蒙 A8/A8b）：entry_url=内网槽，此为外网槽。
  entry_url_wan?: string;
  entry_auth_lan?: EntryAuthWire | null;
  entry_auth_wan?: EntryAuthWire | null;
  config_schema?: "single" | "legacy" | string;
  legacy_migrated?: boolean;
  entry_suggested?: string;
}

// 登录态/凭据健康（后端纯进程内状态，零外发请求）。
// 用途：token 失效后 @通知静默全断且此前前端零感知——30s 低频轮询驱动横幅。
export interface AuthStatus {
  // none=未登录 / valid=正常 / invalid=/sync 401+auth errcode 判死
  matrix_token: "none" | "valid" | "invalid";
  // none=未验证 / active=正常 / expired=网关面 401 被动判死
  console_session: "none" | "active" | "expired";
  // none / config / env / invalid
  controller_token: string;
}

/** Controller 双认证能力（/agentteams-proxy/controller-auth）。
 * 新 Controller（#1573+）Human L1 的 Matrix 登录即可调管理 API；旧 1.2.6
 * 无 /api/v1/me，管理面仍需 Controller 管理员 token。
 * 该端点可能做一次出站 /me 探测（后端 30s 缓存）；token 值永不返回。 */
export interface ControllerAuthStatus {
  /** matrix_l1=Matrix 即 L1 / matrix_scoped=L2/L3 只读 / legacy=旧版
   * Controller / matrix_invalid=Matrix 身份被拒 / unreachable=连不上 /
   * none=未登录。 */
  state:
    | "matrix_l1"
    | "matrix_scoped"
    | "legacy"
    | "matrix_invalid"
    | "unreachable"
    | "none";
  name: string;
  permissionLevel: number;
  accessibleTeams: string[];
  accessibleWorkers: string[];
  capabilities: string[];
  credentialSource: "matrix" | "config" | "env" | "none";
  controllerTokenConfigured: boolean;
  /** 已配置的 Controller token 是否实测有效（后端 GET /api/v1/teams 200）。
   * 配置了 token ≠ 可用：false 可能是失效/无权限（tokenRequired=true）
   * 或无法验证（Controller 不可达，tokenRequired 由 state 决定）。 */
  controllerTokenValid: boolean;
  /** 旧版/身份被拒且无管理员 token → 需要弹 token 框。 */
  tokenRequired: boolean;
  /** Matrix L1 或显式 token 实测有效。 */
  admin: boolean;
  legacy: boolean;
  reachable: boolean;
  detail?: string;
  /** /me 401/403 时该 Controller 地址带覆盖凭据（Basic/API Key 替换了
   * Authorization，Controller 收不到 Matrix Bearer）——区别于真的身份被拒。 */
  authOverride?: boolean;
}

/** Controller 能力探测（设置页/登录后各拉一次；不做前端缓存——
 * 后端已 30s 缓存，任何 UI 抖动都应以最新能力为准）。 */
export async function fetchControllerAuth(): Promise<ControllerAuthStatus> {
  return (await requestJson(
    "/agentteams-proxy/controller-auth",
    undefined,
    15000,
  )) as ControllerAuthStatus;
}

/** 30s 缓存（与 WorkbenchPageData 30s 轮询同节奏）——只缓存成功值：
 * 请求失败原样抛 → 下方 catch 返 null（不写缓存，下轮重试），
 * 语义与原实现逐字一致（端点不可用=连接器重载窗口）。 */
export async function fetchAuthStatus(): Promise<AuthStatus | null> {
  try {
    return await cachedRequest(
      "auth-status",
      30_000,
      async (etag?: string) => {
        const { payload, response } = await requestJsonConditional(
          "/agentteams-proxy/auth-status",
          etag,
          4000,
        );
        if (payload === NOT_MODIFIED) return NOT_MODIFIED;
        return conditionalValue(
          payload as AuthStatus,
          response?.headers.get("etag") ?? null,
        );
      },
      { tags: ["auth-status"] },
    );
  } catch {
    // 端点不可用（连接器重载窗口）→ null=横幅不渲染，下轮再试。
    return null;
  }
}

/** L1 管理员验证结果。 */
export interface VerifyAdminResult {
  ok: boolean;
  mode?: "password" | "token";
  error?: string;
  note?: string;
  console?: string;
  has_console_session?: boolean;
  /** 验证成功时的 alias 层自检（Console 会话立即拉
 * /v1/ai/routes + /v1/ai/providers 计数；自检失败降级为 0/[]）。 */
  gateway_routes?: number;
  gateway_aliases?: string[];
  // token 模式来源（input/config/env）+ 来源说明消息。
  tokenSource?: string;
  message?: string;
}

/** L1 管理员验证二选一（验证通过才持久化凭据——与 dashboard「先验证再用」同款）。
 * 密码=*** 用已存值；gateway_admin_url 必填（Console 宿主端口部署时
 * 自选、人人不同，固定端口探测已移除——留空=后端报可操作错误，不再盲探）。 */
export async function verifyAdmin(body: {
  admin_username?: string;
  admin_password?: string;
  controller_token?: string;
  gateway_admin_url?: string;
  // Higress 双地址（列表优先；空框已过滤）。
  gateway_admin_urls?: string[];
}): Promise<VerifyAdminResult> {
  const r = (await requestJson("/agentteams-proxy/config/verify-admin", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })) as VerifyAdminResult;
  // 验证通过会持久化凭据/建 Console 会话 → auth-status 三态可能翻转。
  invalidateTags(["auth-status"]);
  return r;
}

/** D41 单一入口验证结果（登录 + GET {entry}/api/v1/me 的 L1 判定）。 */
export interface VerifyEntryResult {
  ok: boolean;
  mode?: "entry" | string;
  base?: string;
  user_id?: string;
  permissionLevel?: number;
  admin?: boolean;
  state?: "matrix_l1" | "matrix_scoped" | "unknown" | string;
  error?: string | null;
  note?: string;
  /** 统一入口 /dashboard 子路径探测（Core ≥1.2.8）：available=null = 不可达/未知。 */
  dashboard?: { url?: string; available?: boolean | null; status?: number } | null;
}

/** D41 单一入口验证（草稿值可未保存；密码 "***"/省略 = 用已存值）。
 * 后端流程：入口 Matrix 登录换 token → /api/v1/me 读 permissionLevel；
 * 不落盘（保存走 PUT /config，保存后后端自动登录并回传 entry_auth）。 */
export async function verifyEntry(body: {
  entry_url?: string;
  entry_url_wan?: string;
  entry_auth_lan?: EntryAuthWire | null;
  entry_auth_wan?: EntryAuthWire | null;
  address_mode?: "auto" | "lan" | "wan" | string;
  admin_username?: string;
  admin_password?: string;
}): Promise<VerifyEntryResult> {
  return (await requestJson("/agentteams-proxy/config/verify-entry", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })) as VerifyEntryResult;
}

/** 账号档案（多账号切换，对齐鸿蒙 App A2；秘密字段 GET 回 ***）。 */
export interface AccountItem {
  id: string;
  label?: string;
  server_key?: string;
  entry_url?: string;
  entry_url_wan?: string;
  entry_auth_lan?: EntryAuthWire | null;
  entry_auth_wan?: EntryAuthWire | null;
  address_mode?: string;
  admin_username?: string;
  admin_password?: string;
  updated_at?: string;
}
export interface AccountsResponse {
  current: string;
  accounts: AccountItem[];
  added?: string;
}

export async function getAccounts(): Promise<AccountsResponse> {
  return (await requestJson("/agentteams-proxy/accounts")) as AccountsResponse;
}

/** 切身份成功后统一清客户端旧账号数据面缓存（requestCache + LRU）并通知
 * 头像/资料消费方刷新。login 与 accounts activate 必须走同一清理路径。 */
export function resetClientIdentityCaches(): void {
  clearAll();
  lruClear();
  invalidateTags(["auth-status"]);
  notifyMatrixProfileChanged();
  resetProjectOrgClientCaches();
}

/** Matrix 密码登录：成功后登录身份变化，必须同步清前端旧账号读缓存，
 * 否则 onLoginSuccess 清完 React state 后，紧随的刷新又被 TTL 缓存顶回
 * 旧账号数据（服务端 /login 已清聚合缓存并重启 sync）。 */
export async function loginWorkbenchAccount(
  user: string,
  password: string,
): Promise<Record<string, unknown>> {
  const r = (await requestJson("/agentteams-proxy/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ user, password }),
  })) as Record<string, unknown>;
  resetClientIdentityCaches();
  return r;
}

/** 添加账号（先用账密做入口登录校验；activate=true 时添加后直接切换）。 */
export async function addWorkbenchAccount(body: {
  label?: string;
  entry_url?: string;
  entry_url_wan?: string;
  entry_auth_lan?: EntryAuthWire | null;
  entry_auth_wan?: EntryAuthWire | null;
  address_mode?: string;
  admin_username: string;
  admin_password: string;
  activate?: boolean;
}): Promise<AccountsResponse> {
  invalidateTags(["auth-status"]);
  return (await requestJson("/agentteams-proxy/accounts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })) as AccountsResponse;
}

/** 切换到指定账号（先验证 → 写 config + 自动登录 + 清缓存）。 */
export async function activateWorkbenchAccount(id: string): Promise<{
  ok?: boolean;
  switched?: boolean;
  error?: string;
  current?: string;
  accounts?: AccountsResponse;
  login?: { ok?: boolean; error?: string | null };
}> {
  invalidateTags(["auth-status"]);
  const r = (await requestJson(
    `/agentteams-proxy/accounts/${encodeURIComponent(id)}/activate`,
    { method: "POST" },
  )) as {
    ok?: boolean;
    switched?: boolean;
    error?: string;
    current?: string;
    accounts?: AccountsResponse;
  };
  // 切账号成功 → 清全部数据面读缓存（防上一账号的列表/工作流/产物串号；
  // 服务端已清聚合缓存，前端 TTL 缓存同样必须清）。
  if (r && r.ok !== false && r.switched !== false) {
    resetClientIdentityCaches();
  }
  return r;
}

/** 改账号档案（label / 密码；改密码先验证新密码可登录）。 */
export async function updateWorkbenchAccount(
  id: string,
  patch: { label?: string; admin_password?: string },
): Promise<{ ok?: boolean; error?: string; accounts?: AccountsResponse }> {
  invalidateTags(["auth-status"]);
  return (await requestJson(
    `/agentteams-proxy/accounts/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    },
  )) as { ok?: boolean; error?: string; accounts?: AccountsResponse };
}

export async function deleteWorkbenchAccount(id: string): Promise<{
  removed?: boolean;
  reason?: string;
  current?: string;
  accounts?: AccountsResponse;
}> {
  invalidateTags(["auth-status"]);
  return (await requestJson(
    `/agentteams-proxy/accounts/${encodeURIComponent(id)}`,
    { method: "DELETE" },
  )) as { removed?: boolean; accounts?: AccountsResponse };
}

/** 连通性测试结构化诊断（点击展开详情）——
 外网 DPI 问题定位锚点：TLS 栈指纹（Python/OpenSSL 版本）+ 分步耗时 + 全栈 traceback。 */
interface ProbeDiagStep {
  name: string;
  ok: boolean;
  ms: number;
  detail: string;
}
interface ProbeDiagError {
  message: string;
  traceback: string;
}
interface ProbeDiagEnv {
  python: string;
  openssl: string;
  httpx: string;
  platform: string;
  proxies: Record<string, string>;
}
export interface ProbeDiag {
  target: string;
  steps: ProbeDiagStep[];
  error: ProbeDiagError | null;
  env: ProbeDiagEnv;
  ts: string;
}

/** 连通性测试结果——单地址。ms=null 表示不可达。
 ok=网络层连通（收到 HTTP 响应即连通，401/403 也算）；
 http_ok=状态码 <400（未鉴权/异常状态时 false，不参与生效地址竞选）。
 diag=点击展开的结构化诊断（仅手动测试路径带）。 */
export interface AddressTestResult {
  url: string;
  ok: boolean;
  http_ok?: boolean;
  ms: number | null;
  detail: string;
  // 无协议地址被后端自动识别时 = 原输入（url 已是解析后的带协议 URL）。
  resolved_from?: string;
  diag?: ProbeDiag;
  // 该地址实际生效的凭据类型（none/basic/bearer）+
  // 401/403 质询分诊（basic=网关 Basic 门 / key=网关 API key 门 /
  // token=服务层 token 被拒 / forbidden=403 / ""=其他）。
  auth?: "none" | "basic" | "bearer";
  challenge?: string;
}

/** 连通性测试响应。applied=true 表示生效地址已按延迟重排；
 switched 标记本次测试后哪些类型的生效地址变了（测完自动切换可见）。 */
export interface ConfigTestResponse {
  ok: boolean;
  matrix: AddressTestResult[];
  controller: AddressTestResult[];
  // SGLang 双地址——逐地址行（与 matrix/controller 同构）。
  sglang: AddressTestResult[] | null;
  // Higress 探测行（诊断面；未配置=空数组）。
  gateway?: AddressTestResult[];
  effective: { matrix: string; controller: string };
  // 固定档回报——四类地址各自的固定值（null=未固定）。
  pinned?: {
    matrix?: string | null;
    controller?: string | null;
    sglang?: string | null;
    gateway?: string | null;
  };
  applied: boolean;
  switched?: { matrix: boolean; controller: boolean };
  // scheme_unresolved = 无协议且 https/http 都探测不通（已按 https 探测显示）。
  warnings?: string[];
}

/** 连通性测试（可传未保存的表单值；不传则测已配置地址）。 */
export async function testAddresses(
  matrix?: AddressEntry[],
  controller?: AddressEntry[],
  // SGLang 双地址（内网/外网）列表。
  // 条目可带 auth（草稿凭据随测）。
  sglangUrls?: AddressEntry[],
  // Higress 双地址（内网/外网）列表（诊断面）。
  gatewayUrls?: AddressEntry[],
): Promise<ConfigTestResponse> {
  return (await requestJson("/agentteams-proxy/config/test", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      matrix: matrix?.length ? matrix : undefined,
      controller: controller?.length ? controller : undefined,
      sglang: sglangUrls?.length ? sglangUrls : undefined,
      gateway: gatewayUrls?.length ? gatewayUrls : undefined,
    }),
  })) as ConfigTestResponse;
}

/** 完整配置导出（v4 自包含密文信封；每次导出单独设密码）。
 * 需本次导出密码（≥8 位，X-AT-Export-Password 头）；返回
 * {v:4, alg:"AES-256-GCM", salt, iter, wrappedKey, iv, ct}——明文凭据
 * 不进响应。导入同一信封时必须输入同一密码。 */
export async function exportFullConfig(
  exportPassword: string,
): Promise<Record<string, unknown>> {
  const headers: Record<string, string> = {};
  if (exportPassword) headers["X-AT-Export-Password"] = exportPassword;
  return (await requestJson(
    "/agentteams-proxy/config/export",
    { headers },
  )) as Record<string, unknown>;
}

/** 完整配置导入（覆盖式恢复）。
 * 后端流程：schema 校验（失败 400 可读错误）→ 自动备份当前配置 → 原子覆盖。
 * restart: "none"=已 live 生效（Matrix 身份变更已自动重启同步）/
 * "page"=建议刷新 workbench 页面确认生效。 */
interface ConfigImportResult {
  ok: boolean;
  restart: "none" | "page";
  config: WorkbenchConfig;
}
export async function importFullConfig(
  config: unknown,
  exportPassword: string,
): Promise<ConfigImportResult> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (exportPassword) headers["X-AT-Export-Password"] = exportPassword;
  const r = (await requestJson("/agentteams-proxy/config/import", {
    method: "POST",
    headers,
    body: JSON.stringify(config),
  })) as ConfigImportResult;
  // 覆盖式换身份/凭据 → 全部数据面读缓存失效（清全表；
  // 页面刷新兜底同语义）。LRU 同源清空（凭据换面后模型/供应商/
  // CRD 条目全部作废）。
  clearAll();
  lruClear();
  notifyMatrixProfileChanged();
  return r;
}



/** Controller 管理员密码轮换能力（GET /admin/password）。 */
export interface AdminPasswordInfo {
  available: boolean;
  username?: string;
  pending?: boolean;
  managerRestartRequired?: boolean;
  reason?: string;
  error?: string;
}

export async function getAdminPassword(): Promise<AdminPasswordInfo> {
  return (await requestJson("/agentteams-proxy/admin/password")) as AdminPasswordInfo;
}

/** 轮换管理员密码；成功且本地入口账号同一账号时后端会同步本地密码并重登。 */
export async function changeAdminPassword(body: {
  currentPassword: string;
  newPassword: string;
}): Promise<{
  ok?: boolean;
  changed?: boolean;
  username?: string;
  localCredentialUpdated?: boolean;
  warning?: string;
}> {
  invalidateTags(["auth-status"]);
  return (await requestJson("/agentteams-proxy/admin/password", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })) as {
    ok?: boolean;
    changed?: boolean;
    username?: string;
    localCredentialUpdated?: boolean;
    warning?: string;
  };
}

/** 当前登录账号自助改密（POST /agentteams-proxy/me/password）。 */
export async function changeMyPassword(body: {
  currentPassword: string;
  newPassword: string;
}): Promise<{
  ok?: boolean;
  changed?: boolean;
  username?: string;
  localCredentialUpdated?: boolean;
  warning?: string;
}> {
  invalidateTags(["auth-status"]);
  return (await requestJson("/agentteams-proxy/me/password", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })) as {
    ok?: boolean;
    changed?: boolean;
    username?: string;
    localCredentialUpdated?: boolean;
    warning?: string;
  };
}

/** 入口 LAN HTTPS 证书状态（GET /admin/entry-tls；未启用 → available=false）。 */
export interface EntryTlsInfo {
  available: boolean;
  reason?: string;
  error?: string;
  port?: string;
  ip?: string;
  generated?: boolean;
  ips?: string[];
  expires?: string;
  fingerprint?: string;
  certificate?: string;
  rootCertificate?: string;
  rootFingerprint?: string;
}

/** 当前 Matrix 账号资料（whoami + profile）：显示名与头像 mxc 地址。 */
export interface MatrixProfile {
  user_id: string;
  display_name: string;
  avatar_url: string;
}
export async function fetchMatrixProfile(): Promise<MatrixProfile> {
  return (await requestJson("/agentteams-proxy/matrix/profile/me")) as MatrixProfile;
}
/** 设置当前 Matrix 账号头像（content_uri 先经 /matrix/upload 上传）。 */
export async function setMatrixAvatar(
  contentUri: string,
): Promise<{ ok: boolean; avatar_url: string }> {
  return (await requestJson("/agentteams-proxy/matrix/profile/avatar", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ content_uri: contentUri }),
  })) as { ok: boolean; avatar_url: string };
}

export async function getEntryTls(): Promise<EntryTlsInfo> {
  return (await requestJson("/agentteams-proxy/admin/entry-tls")) as EntryTlsInfo;
}

/** 生成/上传入口 LAN HTTPS 证书（POST /admin/entry-tls）。 */
export async function setEntryTls(body: {
  ip: string;
  generate: boolean;
  certificate?: string;
  privateKey?: string;
}): Promise<EntryTlsInfo> {
  return (await requestJson("/agentteams-proxy/admin/entry-tls", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })) as EntryTlsInfo;
}
