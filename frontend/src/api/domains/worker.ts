// Worker 管理面（/workers/*、/workers-status、/skills）：技能目录/通道/工具/会话/loops/状态 + 团队技能包上传。

import { controllerRequest, requestJson, requestJsonConditional } from "../shared";
import type { DshFieldMeta } from "../../lib/dshFieldSchema.ts";
import { translate } from "../../i18n";
import {
  cachedRequest,
  invalidateTags,
  NOT_MODIFIED,
  conditionalValue,
} from "../../requestCache";
import {
  DSH_ENTRY_WRITE_TAGS,
  DSH_PLUGIN_OPERATION_TAGS,
} from "../../lib/dshSurfaceRefresh.ts";

// ── 技能中心 ──────────────────────────────────────────────
/** GET /api/v1/skills 契约（skill-catalog-api.md，已合 main）：技能目录条目。
 * source = builtin | shared | plugin（team 层=团队技能，team-skills.md）。
 * L1（admin）：builtin + shared（deployment 全局）。
 * L2：必须带 ?team=<本团队>（上游 W8 反探测——cross-team/unknown → 404）
 * → builtin + teams/<t>/skills/（team-skills.md 契约）。
 * 上游合并前 Controller 404 → 目录节显示占位（抛错由 UI 捕获）。 */
export interface SkillCatalogItem {
  name: string;
  description?: string;
  source: string;
  agents?: string[];
  runtimes?: string[];
  version?: string;
}
/** S（#1480）：GET /api/v1/skills 带强 ETag → 条件复验（cachedRequest +
 * requestJsonConditional，60s，tags ["skills"]，304 复用缓存旧值；写后调用
 * 方仍 invalidateTags(["skills"])）。返回语义不变：SkillCatalogItem[]。 */
export function fetchSkillCatalog(
  team?: string,
): Promise<SkillCatalogItem[]> {
  const key = team ? `skill-catalog:${team}` : "skill-catalog";
  return cachedRequest(key, 60_000, async (etag?: string) => {
    const q = team ? `?team=${encodeURIComponent(team)}` : "";
    const { payload, response } = await requestJsonConditional(
      `/agentteams-proxy/controller/api/v1/skills${q}`,
      etag,
    );
    if (payload === NOT_MODIFIED) return NOT_MODIFIED;
    const raw = payload as Record<string, unknown>;
    const arr = Array.isArray(raw?.skills) ? raw.skills : [];
    return conditionalValue(
      arr as SkillCatalogItem[],
      response?.headers.get("etag") ?? null,
    );
  }, { tags: ["skills"] });
}

// ── 频道接入（上游契约 draft 未合——404=版本门）──
/** 单频道配置（QwenPaw channels_config 条目：enabled/bot_prefix +
 * 频道特有字段，自由键值）。 */
export type WorkerChannelConfig = Record<string, unknown> & {
  enabled?: boolean;
  bot_prefix?: string;
  isBuiltin?: boolean;
};
/** 插件频道表单 schema（QwenPaw /channels/schemas：config_fields 元数据）。
 * 内置频道无 schema 条目 → 通用键值编辑器兜底。 */
interface ChannelSchemaField {
  key?: string;
  name?: string;
  label?: string;
  description?: string;
  type?: string;
  default?: unknown;
  secret?: boolean;
  placeholder?: string;
}
export interface ChannelSchema {
  label?: string;
  description?: string;
  plugin_id?: string;
  icon?: string;
  doc_url?: string;
  config_fields?: ChannelSchemaField[];
}
function channelBase(name: string): string {
  return `/workers/${encodeURIComponent(name)}/channels`;
}
/** 全部频道配置（{[channel]: config}）——404 = Controller 版本门
 * （上游未合/Controller 未升级）。30s 缓存（列表/状态类；
 * WorkerChannels 30s 静默轮询同节奏）。 */
export function fetchWorkerChannels(
  name: string,
): Promise<Record<string, WorkerChannelConfig>> {
  return cachedRequest(
    `worker:channels:${name}`,
    30_000,
    () =>
      controllerRequest("GET", channelBase(name)) as Promise<
        Record<string, WorkerChannelConfig>
      >,
    { tags: ["channels"] },
  );
}
/** 插件频道表单 schema（内置频道无条目）。300s 缓存（近似静态——
 * 随插件装载变化，远慢于配置编辑；30s 轮询下 29/30 免请求）。 */
export function fetchWorkerChannelSchemas(
  name: string,
): Promise<Record<string, ChannelSchema>> {
  return cachedRequest(
    `worker:channel-schemas:${name}`,
    300_000,
    () =>
      controllerRequest("GET", `${channelBase(name)}/schemas`) as Promise<
        Record<string, ChannelSchema>
      >,
    { tags: ["channels"] },
  );
}
/** 单频道配置读回（写后校验用）。30s 缓存；putWorkerChannel
 * 成功后 invalidateTags(["channels"]) 保证写后读回拿到新值。 */
export function fetchWorkerChannel(
  name: string,
  channel: string,
): Promise<WorkerChannelConfig> {
  return cachedRequest(
    `worker:channel:${name}:${channel}`,
    30_000,
    () =>
      controllerRequest(
        "GET",
        `${channelBase(name)}/${encodeURIComponent(channel)}`,
      ) as Promise<WorkerChannelConfig>,
    { tags: ["channels"] },
  );
}
/** 单频道更新（body = 全量频道配置；PUT 热加载，无需 restart 才生效）。 */
export async function putWorkerChannel(
  name: string,
  channel: string,
  config: WorkerChannelConfig,
): Promise<WorkerChannelConfig> {
  const r = await controllerRequest(
    "PUT",
    `${channelBase(name)}/${encodeURIComponent(channel)}`,
    config,
  ) as Promise<WorkerChannelConfig>;
  invalidateTags(["channels"]);
  return r;
}
/** 频道健康检查。不缓存：WorkerChannels 的「健康检查」按钮触发
 * （setHealthBusy + 逐频道 Promise.all）= 显式探测语义，缓存会让按钮
 * 在 TTL 内假转。 */
export function fetchWorkerChannelHealth(
  name: string,
  channel: string,
): Promise<Record<string, unknown>> {
  return controllerRequest(
    "GET",
    `${channelBase(name)}/${encodeURIComponent(channel)}/health`,
  ) as Promise<Record<string, unknown>>;
}
/** 频道重启（stop/start channel manager）。 */
export async function restartWorkerChannel(
  name: string,
  channel: string,
): Promise<Record<string, unknown>> {
  const r = await controllerRequest(
    "POST",
    `${channelBase(name)}/${encodeURIComponent(channel)}/restart`,
  ) as Promise<Record<string, unknown>>;
  invalidateTags(["channels"]);
  return r;
}
/** 冲突检查（保存前：配置与现有运行状态冲突检测）。 */
export function conflictCheckWorkerChannel(
  name: string,
  channel: string,
  config: WorkerChannelConfig,
): Promise<Record<string, unknown>> {
  return controllerRequest(
    "POST",
    `${channelBase(name)}/${encodeURIComponent(channel)}/conflict-check`,
    config,
  ) as Promise<Record<string, unknown>>;
}
/** 二维码授权（QwenPaw：{qrcode_img: base64 PNG, poll_token}；
 * 不支持的频道 404 → UI 隐藏二维码按钮）。 */
export function fetchWorkerChannelQrcode(
  name: string,
  channel: string,
): Promise<{ qrcode_img: string; poll_token: string }> {
  return controllerRequest(
    "GET",
    `${channelBase(name)}/${encodeURIComponent(channel)}/qrcode`,
  ) as Promise<{ qrcode_img: string; poll_token: string }>;
}
/** 二维码状态轮询（{status, credentials}；credentials 非空=授权成功，
 * 自动回填表单）。 */
export function fetchWorkerChannelQrcodeStatus(
  name: string,
  channel: string,
  token: string,
): Promise<{ status: string; credentials: Record<string, unknown> | null }> {
  return controllerRequest(
    "GET",
    `${channelBase(name)}/${encodeURIComponent(channel)}/qrcode/status?token=${encodeURIComponent(token)}`,
  ) as Promise<{
    status: string;
    credentials: Record<string, unknown> | null;
  }>;
}

/** 微信二维码状态直连（插件后端 → iLink，绕过 Controller 5s 长轮询超时）。
 *
 * iLink 的 get_qrcode_status 是长轮询（服务端挂 ~31s）；Controller 频道代理
 * 固定 5s、插件后端通用代理 6s，都会在返回前掐断 → 扫码后永远读不到
 * confirmed。此端点由插件后端直连 iLink（45s），仅微信通道使用。
 * 返回形状与 Controller 路由一致：{status, credentials}。 */
export function fetchWechatQrStatusDirect(
  token: string,
): Promise<{ status: string; credentials: Record<string, unknown> | null }> {
  return requestJson(
    `/agentteams-proxy/wechat-qr/status?token=${encodeURIComponent(token)}`,
  ) as Promise<{
    status: string;
    credentials: Record<string, unknown> | null;
  }>;
}

// ── Worker 内置工具设置（#1255 已合 main；404 = Controller 版本门）────
export interface WorkerToolInfo {
  name: string;
  enabled: boolean;
  description?: string;
  asyncExecution?: boolean;
  icon?: string;
  requiresConfig?: boolean;
}
/** 工具列表（只含状态，配置值在 Controller 代理边界已剔除）。不缓存：
 * WorkerTools 仅挂载 + 「刷新」按钮触发（无轮询），按钮=显式新鲜度
 * 预期，TTL 会让按钮在窗口内假转且组件不可传 force。 */
export function fetchWorkerTools(
  name: string,
): Promise<{ tools: WorkerToolInfo[]; total: number }> {
  return controllerRequest(
    "GET",
    `/workers/${encodeURIComponent(name)}/tools`,
  ) as Promise<{ tools: WorkerToolInfo[]; total: number }>;
}
/** 声明式单/双字段更新（{enabled} 和/或 {asyncExecution}；幂等可重试）。
 * 403 = Leader 只读 / L2 跨团队写；404 = 未知 worker/工具（W8 防探测）。 */
export function patchWorkerTool(
  name: string,
  tool: string,
  patch: { enabled?: boolean; asyncExecution?: boolean },
): Promise<WorkerToolInfo> {
  return controllerRequest(
    "PATCH",
    `/workers/${encodeURIComponent(name)}/tools/${encodeURIComponent(tool)}`,
    patch,
  ) as Promise<WorkerToolInfo>;
}

// ── Worker 运行时技能（物化层；GET /workers/{name}/skills 代理 worker
// qwenpaw app /api/skills，controller worker_skills.go）──────────────
// // 分配层 = WorkerResponse.skills（spec.skills，CRD 显式分配，PUT /workers
// {skills} 写入）——「管理员声明给了什么」。
// 物化层 = 本端点（worker 容器内实际装载，runtime 自报）——「实际能调用
// 什么」。二者可背离：团队层技能 materialize-at-assign（#1238）/ builtin
// 恢复 / 镜像·插件自带技能都不写 spec.skills → 分配层空但物化层非空
// = 13.14 矩阵全显未分配但可正常调用的真相。
// 404 = Controller 未含端点（版本门）/ L2 跨团队 W8 防探测；403 = 只读身份。
// 物化层字段补全——上游 SkillSpec（qwenpaw skills.py）
// 实回 {name, description, version_text, source, emoji, enabled, channels,
// preload, tags, last_updated}；此前只取 3 字段，「每 worker 技能」在 UI
// 上只剩光杆名字，看不出来源（builtin/custom/团队物化）与用途。
export interface WorkerRuntimeSkill {
  name: string;
  enabled?: boolean;
  preload?: boolean;
  description?: string;
  version_text?: string;
  source?: string;
  emoji?: string;
  tags?: string[];
  /** 物化层技能来源——worker 实际装载渠道（builtin/custom 等）。 */
  channels?: string[];
  last_updated?: string;
}
/** 60s 缓存（目录/配置类；SkillCenter 展开懒加载 + 本地状态已去重，
 * 缓存主要挡多面板/多窗口重复读）。 */
export function fetchWorkerSkills(name: string): Promise<WorkerRuntimeSkill[]> {
  return cachedRequest(
    `worker:skills:${name}`,
    60_000,
    () =>
      controllerRequest(
        "GET",
        `/workers/${encodeURIComponent(name)}/skills`,
      ) as Promise<WorkerRuntimeSkill[]>,
    { tags: ["skills"] },
  );
}

// ── Worker 技能预加载策略（PUT /workers/{name}/skills/{skill}/preload）──
// per-worker 技能的可写面。preload=true = 技能全文注入
// 该 worker 每个 session 的 system prompt（常驻能力，有 per-session token
// 成本）——qwenpaw 侧验证并持久化（skill.json）+ agent 热加载，无需重启。
// 写权限（上游 worker_skills.go）：L1 任意 worker；L2 human 限自己团队；
// team leader 只读（403）。404 = worker 无此技能 / 其 qwenpaw < 2.2.1
// 无 preload 路由（版本门）/ L2 跨团队防探测；502 = worker 不可达。
export async function setWorkerSkillPreload(
  name: string,
  skillName: string,
  preload: boolean,
): Promise<{ updated: boolean; preload: boolean }> {
  const r = await controllerRequest(
    "PUT",
    `/workers/${encodeURIComponent(name)}/skills/${encodeURIComponent(skillName)}/preload`,
    { preload },
  ) as Promise<{ updated: boolean; preload: boolean }>;
  invalidateTags(["skills"]);
  return r;
}

// ── Worker 会话只读（#1295 等合并；给无头 QwenPaw Worker「补头」）──────
// 404 = 未知 worker / L2 房间边界外 / Controller 未含该端点（W8 统一不可探测）。
// detail = agent 上下文（可能含压缩历史/未发送工具输出，UI 必须标注）。
export interface WorkerChatSpec {
  id: string;
  name?: string;
  session_id?: string;
  user_id?: string;
  channel?: string;
  created_at?: string;
  updated_at?: string;
  pinned?: boolean;
  archived?: boolean;
  source?: string;
  /** qwenpaw ChatSpec.meta——spawn 子会话标记（meta.spawn=true）等
   * 运行时附加元数据（直透 QwenPaw /api/chats）。 */
  meta?: Record<string, unknown>;
  /** 子代理会话的直属父 session（QwenPaw ChatSpec 同名字段，无则缺失）。 */
  parent_session_id?: string;
  /** 子代理会话树的根 session（旧 runtime 无父子链接时只用于判 spawn）。 */
  root_session_id?: string;
  /** qwenpaw ChatSpec.status（app/chats/models.py:136）："idle" | "running"
 * ——qwenpaw app 自维护的 per-session 会话状态（13.8 状态灯正源）。 */
  status?: string;
}
export interface WorkerChatMessage {
  id?: string;
  type?: string;
  role?: string;
  content: unknown;
  status?: string;
}
interface WorkerChatDetail {
  messages?: WorkerChatMessage[];
  status?: string;
}
/** 不缓存：列表仅选中 worker + 「刷新」按钮触发（无轮询、SSE 不驱动
 * 列表）——按钮=显式新鲜度预期，TTL 会让按钮在窗口内假转。 */
/** QwenPaw 运行时对同一 session_id 保留多条 chat 记录（每次 run 一条）：
 * 会话列表按 session_id 去重（保留 updated_at 最新），避免同内容重复 N 份。 */
function dedupeWorkerChatsBySession(rows: WorkerChatSpec[]): WorkerChatSpec[] {
  const best = new Map<string, WorkerChatSpec>();
  for (const c of rows) {
    if (!c || typeof c !== "object") continue;
    const key = String(c.session_id || c.id || "");
    if (!key) continue;
    const prev = best.get(key);
    if (!prev || String(c.updated_at || "") > String(prev.updated_at || "")) {
      best.set(key, c);
    }
  }
  return Array.from(best.values());
}

export function fetchWorkerChats(name: string): Promise<WorkerChatSpec[]> {
  return (
    controllerRequest(
      "GET",
      `/workers/${encodeURIComponent(name)}/chats`,
    ) as Promise<WorkerChatSpec[]>
  ).then((rows) => dedupeWorkerChatsBySession(Array.isArray(rows) ? rows : []));
}
/** 不缓存：SSE 事件驱动新鲜度路径（room_message → refreshTick →
 * 300ms 合并窗即刷）——TTL 会在 SSE 窗内吞掉刷新、UI 更新停摆至过期。 */
export function fetchWorkerChat(
  name: string,
  chatId: string,
): Promise<WorkerChatDetail> {
  return controllerRequest(
    "GET",
    `/workers/${encodeURIComponent(name)}/chats/${encodeURIComponent(chatId)}`,
  ) as Promise<WorkerChatDetail>;
}
/** /status 仅 QwenPaw ≥2.2.1——旧 runtime 404 = 隐藏状态灯（版本无关门）。
 * 恒 200 时 {status:"idle"|"running"}（chat 不存在也 idle）。
 * 不缓存：同 fetchWorkerChat——SSE 事件驱动 + 状态灯实时性要求。 */
export function fetchWorkerChatStatus(
  name: string,
  chatId: string,
): Promise<{ status: string }> {
  return controllerRequest(
    "GET",
    `/workers/${encodeURIComponent(name)}/chats/${encodeURIComponent(chatId)}/status`,
  ) as Promise<{ status: string }>;
}
/** Worker 状态聚合响应——后端 30s 后台单点
 * 扫描 + 聚合缓存（多窗口共享）；scanAt=最近成功扫描时刻（epoch 秒），
 * scanning=后台补扫进行中（本次响应为上轮快照）。 */
interface WorkersStatusResponse {
  workers: Record<string, { running: boolean; lastUpdated: number }>;
  scanAt: number;
  scanning: boolean;
}
/** Worker 状态聚合（单端点；旧逐 worker
 * /chats 扇出退役）。30s 缓存（与 workerChatStatus 30s 轮询同节奏；
 * 后端聚合表本身保旧值，TTL 相等不新增陈旧档）。
 * 批次 4：过期再验证走条件请求（If-None-Match → 304 保旧值 / 200 带
 * 新 ETag 回写）。 */
export function fetchWorkersStatus(): Promise<WorkersStatusResponse> {
  return cachedRequest(
    "workers-status",
    30_000,
    async (etag?: string) => {
      const { payload, response } = await requestJsonConditional(
        "/agentteams-proxy/workers-status",
        etag,
      );
      if (payload === NOT_MODIFIED) return NOT_MODIFIED;
      return conditionalValue(
        payload as WorkersStatusResponse,
        response?.headers.get("etag") ?? null,
      );
    },
    { tags: ["workers-status"] },
  );
}

// ── Worker loop 模式（上游 #1231 端点族，pinned qwenpaw loops router 契约）──
// catalog = builtin/custom/plugin 三源；custom CRUD 为整块替换语义（PUT 全量）；
// status 按会话（chat_id/session_id 二参白名单，Controller 透传）。
export interface WorkerLoopModeInfo {
  id: string;
  name: string;
  slash_command: string;
  description?: string;
  source?: string; // builtin | custom | plugin
}
/** GET /workers/{name}/loops——可用 loop 模式目录。30s 缓存
 * （目录类；custom CRUD 成功后失效同 tag）。 */
export function fetchWorkerLoops(name: string): Promise<WorkerLoopModeInfo[]> {
  return cachedRequest(
    `worker:loops:${name}`,
    30_000,
    () =>
      controllerRequest(
        "GET",
        `/workers/${encodeURIComponent(name)}/loops`,
      ) as Promise<WorkerLoopModeInfo[]>,
    { tags: ["worker-loops"] },
  );
}
export interface WorkerLoopStatus {
  state: string; // idle | running | awaiting_user
  mode?: WorkerLoopModeInfo | null;
}
/** GET /workers/{name}/loops/status?session_id=——仅按 session 查激活 loop。
 * 聊天页 composer 消费点（QwenPaw 前端 LoopModeSelector
 * 同位）——1:1 Worker 房间 session_id = `matrix:{room_id}`（qwenpaw matrix
 * channel resolve_session_id 实锤：DM/群房间均为 matrix:{room_id}）。
 * 15s 缓存（TTL=RoomChatCore composer 15s 轮询节奏，不新增陈旧档；
 * key 含 session——换房独立条目）。 */
export function fetchWorkerLoopStatusBySession(
  name: string,
  sessionId: string,
): Promise<WorkerLoopStatus> {
  const q = new URLSearchParams({ session_id: sessionId });
  return cachedRequest(
    `worker:loop-status:${name}:${sessionId}`,
    15_000,
    () =>
      controllerRequest(
        "GET",
        `/workers/${encodeURIComponent(name)}/loops/status?${q.toString()}`,
      ) as Promise<WorkerLoopStatus>,
    { tags: ["loop-status"] },
  );
}
interface WorkerLoopGateConfig {
  id: string;
  type: string;
  enabled?: boolean;
  params?: Record<string, unknown>;
}
export interface WorkerLoopCustomMode {
  id: string;
  name: string;
  description?: string;
  slash_command: string;
  enabled?: boolean;
  gates?: WorkerLoopGateConfig[];
}
/** GET /workers/{name}/loops/custom——已存自定义 loop 模式。30s 缓存
 * （同 worker-loops tag，custom CRUD 成功后一并失效）。 */
export function fetchWorkerLoopCustoms(
  name: string,
): Promise<WorkerLoopCustomMode[]> {
  return cachedRequest(
    `worker:loop-customs:${name}`,
    30_000,
    () =>
      controllerRequest(
        "GET",
        `/workers/${encodeURIComponent(name)}/loops/custom`,
      ) as Promise<WorkerLoopCustomMode[]>,
    { tags: ["worker-loops"] },
  );
}
/** POST /workers/{name}/loops/custom——新建（整对象；409 重名/422 管道校验失败）。 */
export async function createWorkerLoopCustom(
  name: string,
  mode: WorkerLoopCustomMode,
): Promise<WorkerLoopCustomMode> {
  const r = await controllerRequest(
    "POST",
    `/workers/${encodeURIComponent(name)}/loops/custom`,
    mode as unknown as Record<string, unknown>,
  ) as Promise<WorkerLoopCustomMode>;
  invalidateTags(["worker-loops"]);
  return r;
}
/** PUT /workers/{name}/loops/custom/{id}——整块替换（body.id 必须等于路径 id，
 * 否则 422；循环变更由服务端通知团队 Leader）。 */
export async function updateWorkerLoopCustom(
  name: string,
  modeId: string,
  mode: WorkerLoopCustomMode,
): Promise<WorkerLoopCustomMode> {
  const r = await controllerRequest(
    "PUT",
    `/workers/${encodeURIComponent(name)}/loops/custom/${encodeURIComponent(modeId)}`,
    mode as unknown as Record<string, unknown>,
  ) as Promise<WorkerLoopCustomMode>;
  invalidateTags(["worker-loops"]);
  return r;
}
/** DELETE /workers/{name}/loops/custom/{id}——204 无 body。 */
export async function deleteWorkerLoopCustom(
  name: string,
  modeId: string,
): Promise<void> {
  await controllerRequest(
    "DELETE",
    `/workers/${encodeURIComponent(name)}/loops/custom/${encodeURIComponent(modeId)}`,
  );
  invalidateTags(["worker-loops"]);
}

// ── 技能管理 ──


/** ：**团队技能包上传**——
 * POST /api/v1/skills（multipart：scope=team + team + file=技能 zip）。
 * 经插件代理 → 连接器（multipart 原样透传，v13.19 起）→ Controller；
 * 上游 v1.2.4 起带 skillscan（422=内容拦截并回 findings，响应带
 * scan.status/skipped）。返回体：{name, scope, team, files, scan}。 */
export async function uploadTeamSkill(opts: {
  team: string;
  file: File | Blob;
  filename: string;
}): Promise<{
  ok: boolean;
  status: number;
  detail?: string;
  name?: string;
  files?: number;
  scan?: { status?: string; findings?: string[] };
}> {
  const host = window.QwenPaw?.host;
  if (!host || typeof host.fetch !== "function") {
    throw new Error(translate("宿主环境不可用（无 host.fetch）"));
  }
  const fd = new FormData();
  fd.append("scope", "team");
  fd.append("team", opts.team);
  fd.append("file", opts.file, opts.filename);
  const resp = await host.fetch("/agentteams-proxy/controller/api/v1/skills", {
    method: "POST",
    body: fd,
  });
  const text = await resp.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    /* 非 JSON（错误页等）→ 按状态码报错 */
  }
  const o = (data || {}) as Record<string, unknown>;
  const detail =
    typeof o.detail === "string"
      ? o.detail
      : typeof o.message === "string"
        ? o.message
        : undefined;
  const scanRaw = o.scan as Record<string, unknown> | undefined;
  if (resp.ok) invalidateTags(["skills"]);
  return {
    ok: resp.ok,
    status: resp.status,
    detail,
    name: typeof o.name === "string" ? o.name : undefined,
    files: typeof o.files === "number" ? o.files : undefined,
    scan: scanRaw
      ? {
          status: typeof scanRaw.status === "string" ? scanRaw.status : undefined,
          findings: Array.isArray(scanRaw.findings)
            ? (scanRaw.findings as string[])
            : undefined,
        }
      : undefined,
  };
}

// ── Worker MCP 合并读（CRD 声明 + worker 自注册；Controller 新端点代理）──

/** 自注册 MCP 条目（后端已归一化/脱敏：env/headers 值=***；command/args
 * 用户名段→~；URL 剥 userinfo）。字段随 Controller 形态防御性归一化。 */
export interface WorkerMcpEntry {
  /** 稳定标识（QwenPaw MCPClientInfo.key；与 CRD 声明按此合并）。 */
  name: string;
  /** 显示名（MCPClientInfo.name，可与 key 不同）。 */
  displayName?: string;
  enabled?: boolean | null;
  transport?: string;
  command?: string;
  args?: string[];
  url?: string;
  env?: Record<string, string>;
  headers?: Record<string, string>;
}

export interface WorkerMcpResult {
  available: boolean;
  worker?: string;
  /** available=false 时的原因：controller_too_old / no_token / fetch_failed。 */
  reason?: string;
  mcpServers?: WorkerMcpEntry[];
}

/** GET /workers/{worker}/mcp：Controller 端点 404 时后端返回
 * {available:false, reason:"controller_too_old"}（HTTP 200，不抛错）。
 * 30s 缓存（WorkerMcpPanel 挂载拉取 + 面板间重复读）。 */
export function fetchWorkerMcp(worker: string): Promise<WorkerMcpResult> {
  return cachedRequest(
    `worker:mcp:${worker}`,
    30_000,
    () =>
      requestJson(
        `/agentteams-proxy/workers/${encodeURIComponent(worker)}/mcp`,
      ) as Promise<WorkerMcpResult>,
    { tags: ["worker-mcp"] },
  );
}

// ── Worker 插件只读（Controller 新端点 GET /api/v1/workers/{name}/plugins 代理）──

/** 已装插件条目（字段直传，无凭据无需脱敏）。字段名随 Controller 契约：
 * id / name / version / enabled / loaded / plugin_type。 */
export interface WorkerPluginEntry {
  id?: string;
  name?: string;
  version?: string;
  enabled?: boolean | null;
  loaded?: boolean | null;
  plugin_type?: string;
}

export interface WorkerPluginsResult {
  available: boolean;
  worker?: string;
  /** available=false 时的原因：controller_too_old / no_token。 */
  reason?: string;
  plugins?: WorkerPluginEntry[];
}

/** GET /workers/{worker}/plugins：Controller 端点 404 时后端返回
 * {available:false, reason:"controller_too_old"}（HTTP 200，不抛错）。
 * 30s 缓存（WorkerPluginsPanel 挂载拉取 + 面板间重复读）。 */
export function fetchWorkerPlugins(
  worker: string,
): Promise<WorkerPluginsResult> {
  return cachedRequest(
    `worker:plugins:${worker}`,
    30_000,
    () =>
      requestJson(
        `/agentteams-proxy/workers/${encodeURIComponent(worker)}/plugins`,
      ) as Promise<WorkerPluginsResult>,
    { tags: ["worker-plugins"] },
  );
}

// ── Worker 包（Pi 运行时声明式扩展包：读栈 + install/remove/update）──

/** 包条目（worker 契约对象原样透传，无凭据）。字段名随契约：
 * id / name / origin / source / enabled / version。
 * origin = baked-in（镜像内置层）| runtime-installed（声明层）。 */
export interface WorkerPackageEntry {
  id?: string;
  name?: string;
  origin?: string;
  source?: string;
  enabled?: boolean | null;
  version?: string;
}

export interface WorkerPackagesResult {
  available: boolean;
  worker?: string;
  /** available=false 时的原因：controller_too_old / no_token。 */
  reason?: string;
  packages?: WorkerPackageEntry[];
}

/** GET /workers/{worker}/packages：Controller 端点 404 时后端返回
 * {available:false, reason:"controller_too_old"}（HTTP 200，不抛错）。
 * 30s 缓存（WorkerPackagesPanel 挂载拉取 + 写操作后失效）。 */
export function fetchWorkerPackages(
  worker: string,
): Promise<WorkerPackagesResult> {
  return cachedRequest(
    `worker:packages:${worker}`,
    30_000,
    () =>
      requestJson(
        `/agentteams-proxy/workers/${encodeURIComponent(worker)}/packages`,
      ) as Promise<WorkerPackagesResult>,
    { tags: ["worker-packages"] },
  );
}

/** POST /workers/{worker}/packages/install（body {source}，必填非空）。
 * 成功返回 worker 契约对象 {ok, action, source, restarted, output}；
 * 失败抛错（HTTP 400 source_required / 403 source_not_allowed /
 * 502 command_failed / 503 管理面未配鉴权 / 504 超时，detail 含原因）。
 * 660s = Controller 写面拨号超时（> worker 侧 600s 操作超时）。 */
export async function installWorkerPackage(
  worker: string,
  source: string,
): Promise<Record<string, unknown>> {
  const r = (await requestJson(
    `/agentteams-proxy/workers/${encodeURIComponent(worker)}/packages/install`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ source }),
    },
    660_000,
  )) as Record<string, unknown>;
  invalidateTags(["worker-packages"]);
  return r;
}

/** POST /workers/{worker}/packages/remove（body {source} = 栈中声明形）。
 * 透传语义同 installWorkerPackage。 */
export async function removeWorkerPackage(
  worker: string,
  source: string,
): Promise<Record<string, unknown>> {
  const r = (await requestJson(
    `/agentteams-proxy/workers/${encodeURIComponent(worker)}/packages/remove`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ source }),
    },
    660_000,
  )) as Record<string, unknown>;
  invalidateTags(["worker-packages"]);
  return r;
}


/** POST /workers/{worker}/packages/enable（body {source}）。
 *  Pi 的 enable/disable 无 CLI 动词：worker 侧改写个人 settings.json 的
 *  包声明（文件仍在盘但不加载/加载），房间进程重启后生效。 */
export async function enableWorkerPackage(
  worker: string,
  source: string,
): Promise<Record<string, unknown>> {
  const r = (await requestJson(
    `/agentteams-proxy/workers/${encodeURIComponent(worker)}/packages/enable`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ source }),
    },
    660_000,
  )) as Record<string, unknown>;
  invalidateTags(["worker-packages"]);
  return r;
}

/** POST /workers/{worker}/packages/disable（body {source}）。语义同上。 */
export async function disableWorkerPackage(
  worker: string,
  source: string,
): Promise<Record<string, unknown>> {
  const r = (await requestJson(
    `/agentteams-proxy/workers/${encodeURIComponent(worker)}/packages/disable`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ source }),
    },
    660_000,
  )) as Record<string, unknown>;
  invalidateTags(["worker-packages"]);
  return r;
}

/** POST /workers/{worker}/packages/update（无参，worker 全量更新）。
 * 透传语义同 installWorkerPackage。 */
export async function updateWorkerPackages(
  worker: string,
): Promise<Record<string, unknown>> {
  const r = (await requestJson(
    `/agentteams-proxy/workers/${encodeURIComponent(worker)}/packages/update`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    },
    660_000,
  )) as Record<string, unknown>;
  invalidateTags(["worker-packages"]);
  return r;
}

// ── Worker DSH 插件（deepseek-harness 运行时 profile 插件通道：
//    读库存 + 异步 install/remove 操作 + 任务状态轮询）──

/** DSH 插件条目（Controller 字段直传）。name / source（package.json
 * 的依赖 spec 原文，非解析后版本）/ active（是否在 dsh.profile.bundles
 * 激活列表内）。 */
export interface WorkerDshPluginEntry {
  name?: string;
  source?: string;
  active?: boolean | null;
}

export interface WorkerDshPluginsResult {
  available: boolean;
  worker?: string;
  /** available=false 时的原因：controller_too_old / no_token。 */
  reason?: string;
  /** profile 尚未初始化（worker 从未以 DSH profile 启动）→ false。 */
  initialized?: boolean | null;
  plugins?: WorkerDshPluginEntry[];
  /** dsh.profile.bundles 激活列表（字段直传）。 */
  bundles?: string[];
  /** cordis.patch.yml loader patch/disable 层（解析条目，恒列表形）。 */
  patchLayer?: unknown[];
  /** cordis.patch.yml 原文（Controller 恒提供，可能为空串）。 */
  patchLayerRaw?: string;
}

/** DSH profile 配置 schema 只读视图（B 阶段；raw JSON Schema + sha256，
 *  不返回 composed config 值）。 */
export interface WorkerDshSchemaResult {
  available: boolean;
  worker?: string;
  reason?: string;
  read_only?: boolean;
  source?: string;
  schema_sha256?: string;
  entry_count?: number;
  schema?: unknown;
}

/** GET /workers/{worker}/dsh-schema：controller 旧版本 404 时后端返回
 *  {available:false, reason:"controller_too_old"}（HTTP 200）。 */
export function fetchWorkerDshSchema(
  worker: string,
): Promise<WorkerDshSchemaResult> {
  return cachedRequest(
    `worker:dsh-schema:${worker}`,
    30_000,
    () =>
      requestJson(
        `/agentteams-proxy/workers/${encodeURIComponent(worker)}/dsh-schema`,
      ) as Promise<WorkerDshSchemaResult>,
    { tags: ["worker-dsh-schema"] },
  );
}

/** DSH 动态 entry-config surface 条目（Controller 字段直传）：字段名/默认值/
 *  类型来自该 entry 自己的 dump schema；凭据字段不出现。新 controller 另发
 *  required / field_meta（schema 派生的 enum/边界/union/description 等）与
 *  applies；旧 controller 只有 fields/defaults/types，渲染器按 types 回退。 */
export interface WorkerDshEntrySurfaceEntry {
  id?: string;
  name?: string;
  status?: string;
  config_ref?: string;
  writable?: boolean;
  fields?: string[];
  defaults?: Record<string, unknown>;
  types?: Record<string, string>;
  required?: string[];
  field_meta?: Record<string, DshFieldMeta>;
  /** Additive schema metadata from newer controllers: field name → enum /
   *  const choices (the same values the worker's dump schema carries). */
  enums?: Record<string, unknown[]>;
  /** Additive schema metadata from newer controllers: field name → help. */
  descriptions?: Record<string, string>;
  applies?: "next-turn" | "restart";
}

/** DSH entry/plugin-config 写响应：新 controller 报 applies + restartRequired，
 *  旧 controller 只有硬编码 restartRequired（DSH profile patch 实为下一轮生效）。 */
export interface WorkerDshConfigWriteResult {
  ok?: boolean;
  entry?: string;
  plugin?: string;
  applies?: "next-turn" | "restart";
  restartRequired?: boolean;
  restart_required?: boolean;
  [key: string]: unknown;
}

export interface WorkerDshEntrySurfaceResult {
  available: boolean;
  worker?: string;
  reason?: string;
  source?: string;
  inventory_hash?: string;
  schema_sha256?: string;
  entry_count?: number;
  schemaful_count?: number;
  entries?: WorkerDshEntrySurfaceEntry[];
}

/** GET /workers/{worker}/dsh-config-surface：动态 entry surface（插件装/卸会
 *  改变 inventory_hash）；30s 缓存，写成功后失效刷新。 */
export function fetchWorkerDshEntrySurface(
  worker: string,
): Promise<WorkerDshEntrySurfaceResult> {
  return cachedRequest(
    `worker:dsh-entry-surface:${worker}`,
    30_000,
    () =>
      requestJson(
        `/agentteams-proxy/workers/${encodeURIComponent(worker)}/dsh-config-surface`,
      ) as Promise<WorkerDshEntrySurfaceResult>,
    { tags: ["worker-dsh-entry-surface"] },
  );
}

/** PUT /workers/{worker}/dsh-config-surface（body {id, config}）：写 entry 的
 *  loader patch 条目（cordis.patch.yml + OSS）；下一轮 DSH 进程启动时生效
 *（响应 applies=next-turn / restartRequired=false）。 */
export async function updateWorkerDshEntryConfig(
  worker: string,
  entryId: string,
  config: Record<string, unknown>,
): Promise<WorkerDshConfigWriteResult> {
  const r = (await requestJson(
    `/agentteams-proxy/workers/${encodeURIComponent(worker)}/dsh-config-surface`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: entryId, config }),
    },
    120_000,
  )) as Record<string, unknown>;
  invalidateTags([
    ...DSH_ENTRY_WRITE_TAGS,
  ]);
  return r;
}

/** 异步操作任务视图（Controller 字段直传）。
 * state = running（pnpm 执行中）| restarting（CLI 成功后应用重启中）|
 * done | failed。 */
export interface WorkerDshPluginTaskView {
  task_id?: string;
  worker?: string;
  action?: string;
  /** 用户参数（install = spec / remove = package 名 / enable|disable = plugin id）。 */
  arg?: string;
  state?: string;
  exitCode?: number | null;
  /** stdout/stderr 尾（截断后；failed 时含 "[restart]" 尾 = 重启阶段失败）。 */
  output?: string;
  restarted?: boolean;
  finishedAt?: string;
}

export interface WorkerSessionRoom {
  role?: string;
  roomId?: string;
  sessionId?: string;
}

export interface WorkerSessionEntry {
  id?: string;
  name?: string;
  parentSession?: string;
  origin?: string;
  label?: string;
  sessionVersion?: number;
  path?: string;
  size?: number;
  events?: number;
  createdAt?: number | string;
  modifiedAt?: number;
  model?: string;
  provider?: string;
  firstMessage?: string;
  roomId?: string;
  role?: string;
  delegationDepth?: number;
  subagent?: boolean;
}

export interface WorkerSessionsResult {
  available?: boolean;
  reason?: string;
  worker?: string;
  runtime?: string;
  rooms?: WorkerSessionRoom[];
  sessions?: WorkerSessionEntry[];
}

/** GET /workers/{worker}/sessions：headless 运行时（DSH/Pi）每 Matrix 房间
 *  一个会话的只读库存（含 delegationDepth 子代理标记与模型信息）。 */
export function fetchWorkerSessions(
  worker: string,
): Promise<WorkerSessionsResult> {
  return requestJson(
    `/agentteams-proxy/workers/${encodeURIComponent(worker)}/sessions`,
  ) as Promise<WorkerSessionsResult>;
}

export interface WorkerSessionEvent {
  seq?: number | null;
  type?: string;
  time?: number | string | null;
  text?: string;
}

export interface WorkerSessionDetail {
  id?: string;
  found?: boolean;
  session?: WorkerSessionEntry;
  events?: WorkerSessionEvent[];
  error?: string;
}

export interface WorkerSessionDeleteResult {
  deleted?: boolean;
  restarted?: boolean;
  restartError?: string;
  sessionId?: string;
  clearedRooms?: string[];
}

/** DELETE /workers/{worker}/sessions/{sessionId}: delete the session directory,
 *  clear the room mapping, and let the controller restart the worker. */
export function deleteWorkerSession(
  worker: string,
  sessionId: string,
): Promise<WorkerSessionDeleteResult> {
  return requestJson(
    "/agentteams-proxy/workers/" + encodeURIComponent(worker) +
      "/sessions/" + encodeURIComponent(sessionId),
    { method: "DELETE" },
  ) as Promise<WorkerSessionDeleteResult>;
}

/** GET /workers/{worker}/sessions/{sessionId}：单个会话头 + 事件时间线尾部
 *  （只读），供工作台会话详情模态展示。 */
export function fetchWorkerSessionDetail(
  worker: string,
  sessionId: string,
): Promise<WorkerSessionDetail> {
  return requestJson(
    "/agentteams-proxy/workers/" + encodeURIComponent(worker) +
      "/sessions/" + encodeURIComponent(sessionId),
  ) as Promise<WorkerSessionDetail>;
}

/** GET /workers/{worker}/dsh-plugins：Controller 端点 404 时后端返回
 * {available:false, reason:"controller_too_old"}（HTTP 200，不抛错）。
 * 30s 缓存（面板挂载拉取 + 操作完成后失效刷新）。 */
export function fetchWorkerDshPlugins(
  worker: string,
): Promise<WorkerDshPluginsResult> {
  return cachedRequest(
    `worker:dsh-plugins:${worker}`,
    30_000,
    () =>
      requestJson(
        `/agentteams-proxy/workers/${encodeURIComponent(worker)}/dsh-plugins`,
      ) as Promise<WorkerDshPluginsResult>,
    { tags: ["worker-dsh-plugins"] },
  );
}

export interface WorkerDshPluginDetail {
  plugin?: string;
  name?: string;
  config?: Record<string, unknown>;
  configSchema?: unknown;
  [key: string]: unknown;
}

/** GET /workers/{worker}/dsh-plugins/{plugin}：单插件视图（当前 loader
 *  补丁条目 config + 可选 configSchema）。headless profile 无管理端口，
 *  这是控制器可见的唯一插件配置面。 */
export function fetchWorkerDshPluginDetail(
  worker: string,
  plugin: string,
): Promise<WorkerDshPluginDetail> {
  return requestJson(
    `/agentteams-proxy/workers/${encodeURIComponent(worker)}/dsh-plugins/${encodeURIComponent(plugin)}`,
  ) as Promise<WorkerDshPluginDetail>;
}

/** PUT /workers/{worker}/dsh-plugins/config（body {plugin, config}）：写控制器
 *  可见的 loader 补丁条目并持久化 profile-patch；下一轮 DSH 进程启动时生效
 *（响应 applies=next-turn / restartRequired=false）。 */
export async function updateWorkerDshPluginConfig(
  worker: string,
  plugin: string,
  config: Record<string, unknown>,
): Promise<WorkerDshConfigWriteResult> {
  const r = (await requestJson(
    `/agentteams-proxy/workers/${encodeURIComponent(worker)}/dsh-plugins/config`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ plugin, config }),
    },
    120_000,
  )) as Record<string, unknown>;
  // 写 profile patch 会改变 dsh-plugins 的 patchLayer 与 entry surface 的
  // 当前值，一并失效；插件装/卸另见 startWorkerDshPluginOperation（还要
  // 失效 raw schema）。
  invalidateTags([...DSH_ENTRY_WRITE_TAGS]);
  return r;
}

/** POST /workers/{worker}/dsh-plugins/operations（body
 * {action:"install"|"remove"|"enable"|"disable", spec?/package?/plugin?}）→
 * 202 + {task_id,...}。Controller 立即返回（异步执行，分钟级 pnpm / patch 写），
 * 短拨号超时足够。失败抛错（400 参数白名单 / 403 leader 只读 / 409 忙 /
 * 502 版本不支持或凭据缺失）。 */
export async function startWorkerDshPluginOperation(
  worker: string,
  action: "install" | "remove" | "enable" | "disable",
  fields: { spec?: string; package?: string; plugin?: string },
): Promise<Record<string, unknown>> {
  const r = (await requestJson(
    `/agentteams-proxy/workers/${encodeURIComponent(worker)}/dsh-plugins/operations`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, ...fields }),
    },
    30_000,
  )) as Record<string, unknown>;
  invalidateTags([...DSH_PLUGIN_OPERATION_TAGS]);
  return r;
}

/** GET /workers/{worker}/dsh-plugins/operations/{task_id}：轮询面，
 * 不走缓存（任务状态会变）。404（任务过期/不存在）抛错由调用方兜底。 */
export function fetchWorkerDshPluginTask(
  worker: string,
  taskId: string,
): Promise<WorkerDshPluginTaskView> {
  return requestJson(
    `/agentteams-proxy/workers/${encodeURIComponent(worker)}/dsh-plugins/operations/${encodeURIComponent(taskId)}`,
  ) as Promise<WorkerDshPluginTaskView>;
}

export interface WorkerDshSkillEntry {
  dir: string;
  name: string;
  description: string;
}

export interface WorkerDshSkillsResult {
  ok: boolean;
  worker: string;
  available: boolean;
  root: string;
  count: number;
  skills: WorkerDshSkillEntry[];
}

/** GET /workers/{worker}/dsh-skills：DSH 角色技能清单（只读，L1）。
 *  DSH 技能不是配置面（controller surface v3 不声明 skills face），而是
 *  TeamHarness 适配器每 turn 按角色从 plugin.yaml 投影到
 *  <worker home>/runtime/dsh-skills 的只读技能根；本端点经 docker exec 读
 *  SKILL.md front-matter。30s 缓存（面板挂载拉取 + 手动刷新失效）。 */
export function fetchWorkerDshSkills(
  worker: string,
): Promise<WorkerDshSkillsResult> {
  return cachedRequest(
    `worker:dsh-skills:${worker}`,
    30_000,
    () =>
      requestJson(
        `/agentteams-proxy/workers/${encodeURIComponent(worker)}/dsh-skills`,
      ) as Promise<WorkerDshSkillsResult>,
    { tags: ["worker-dsh-skills"] },
  );
}
