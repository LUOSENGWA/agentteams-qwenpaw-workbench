// 网关域（/gateway/ai-* + controller /api/v1/gateway/ai-routes）：AI 路由/供应商读写 + 路由目录。

import { requestJson, requestJsonConditional } from "../shared";
import {
  cachedRequest,
  invalidateTags,
  NOT_MODIFIED,
  conditionalValue,
} from "../../requestCache";
import { lruReadThrough, lruInvalidate } from "../../cache/memoryLru";
import {
  parseGatewayConsumerNames,
  parseProviderTypesEnvelope,
  stripProviderCredentialFields,
  type ProviderTypesEnvelope,
} from "../../lib/gatewayModel";

/** 网关面（Higress Console）列表响应——
 * available=false = 无 Console 会话/不可达（前端优雅降级，非错误）。 */
export interface GatewayListResponse {
  available: boolean;
  data: Record<string, unknown> | unknown[] | null;
  reason?: string;
  /** BFF 实际使用的网关管理源。旧 BFF 不返回 = unknown（调用方不得据此声称 Console 或 Controller）。 */
  source?: string;
}

export interface GatewayConsumerSummary {
  name: string;
}

export interface GatewayModelProbeResult {
  success: boolean;
  message?: string;
  model?: string;
  latencyMs?: number;
  scope?: string;
}

/** 网关 AI 路由列表（模型选择 alias 层：alias→route→provider 映射）。
 * 新增 force 形参（默认 false）+ cachedRequest 包裹
 * （gateway/ai-routes，30s，tags ["gateway"]）；写面变更后由调用方
 * invalidateTags(["gateway"]) + force 重取。 */
export async function fetchGatewayAiRoutes(
  force = false,
): Promise<GatewayListResponse> {
  return cachedRequest(
    "gateway/ai-routes",
    30000,
    async (etag?: string) => {
      const { payload, response } = await requestJsonConditional(
        "/agentteams-proxy/gateway/ai-routes",
        etag,
      );
      if (payload === NOT_MODIFIED) return NOT_MODIFIED;
      return conditionalValue(
        payload as GatewayListResponse,
        response?.headers.get("etag") ?? null,
      );
    },
    { force, tags: ["gateway"] },
  );
}

/** 网关 LLM Provider 列表（alias 可解析性判定用）。
 * 新增 force 形参（默认 false）+ cachedRequest 包裹
 * （gateway/ai-providers，30s，tags ["gateway"]）。
 * 批次 4：外层 LRU（gateway/ai-providers，120s 档）先读后台刷 +
 * 条件再验证；force 绕过 LRU（写后重取必须见新鲜值）。 */
export async function fetchGatewayAiProviders(
  force = false,
): Promise<GatewayListResponse> {
  const base = (): Promise<GatewayListResponse> =>
    cachedRequest(
      "gateway/ai-providers",
      30000,
      async (etag?: string) => {
        const { payload, response } = await requestJsonConditional(
          "/agentteams-proxy/gateway/ai-providers",
          etag,
        );
        if (payload === NOT_MODIFIED) return NOT_MODIFIED;
        // Console fallback does not guarantee redaction; never put provider
        // tokens/apiTokens into the frontend cache (or expose them to forms).
        return conditionalValue(
          stripProviderCredentialFields(payload as GatewayListResponse),
          response?.headers.get("etag") ?? null,
        );
      },
      { force, tags: ["gateway"] },
    );
  if (force) return base();
  return lruReadThrough(
    "gateway/ai-providers",
    120_000,
    base,
  ) as Promise<GatewayListResponse>;
}

// ── 网关写面（12.13 P7b）：创建提供商 / 创建路由（Console 会话透传）──
// 与 dashboard models-section 同款字段形状（serializeProviderForm /
// serializeRouteForm 语义），经后端 /gateway/* POST 透传到 Higress Console
// /v1/ai/providers、/v1/ai/routes。写失败时返回 {available:false, detail}。
interface GatewayMutationResponse {
  available: boolean;
  data: unknown;
  reason?: string;
  /** Console 侧错误信息（HTTP 4xx/5xx 时的 message/detail）。 */
  detail?: string;
}

export async function createGatewayAiProvider(
  body: Record<string, unknown>,
): Promise<GatewayMutationResponse> {
  const r = (await requestJson("/agentteams-proxy/gateway/ai-providers", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })) as GatewayMutationResponse;
  invalidateTags(["gateway"]);
  lruInvalidate("gateway/");
  return r;
}

export async function createGatewayAiRoute(
  body: Record<string, unknown>,
): Promise<GatewayMutationResponse> {
  const r = (await requestJson("/agentteams-proxy/gateway/ai-routes", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })) as GatewayMutationResponse;
  invalidateTags(["gateway"]);
  lruInvalidate("gateway/");
  return r;
}

// ── 网关写面（14.4）：编辑/删除提供商 / 编辑/删除路由（Console 会话透传）──
// 与 dashboard higress BFF 同款 Console 端点（v1/ai/{providers,routes}/{name}
// 的 PUT/DELETE）。响应信封同 GatewayMutationResponse（available=false +
// reason/detail 供 UI 分诊；无 Console 会话 = no_console_session 降级提示）。

export async function updateGatewayAiProvider(
  name: string,
  body: Record<string, unknown>,
): Promise<GatewayMutationResponse> {
  const r = (await requestJson(
    `/agentteams-proxy/gateway/ai-providers/${encodeURIComponent(name)}`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    },
  )) as GatewayMutationResponse;
  invalidateTags(["gateway"]);
  lruInvalidate("gateway/");
  return r;
}

export async function deleteGatewayAiProvider(
  name: string,
): Promise<GatewayMutationResponse> {
  const r = (await requestJson(
    `/agentteams-proxy/gateway/ai-providers/${encodeURIComponent(name)}`,
    { method: "DELETE" },
  )) as GatewayMutationResponse;
  invalidateTags(["gateway"]);
  lruInvalidate("gateway/");
  return r;
}

export async function updateGatewayAiRoute(
  name: string,
  body: Record<string, unknown>,
): Promise<GatewayMutationResponse> {
  const r = (await requestJson(
    `/agentteams-proxy/gateway/ai-routes/${encodeURIComponent(name)}`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    },
  )) as GatewayMutationResponse;
  invalidateTags(["gateway"]);
  lruInvalidate("gateway/");
  return r;
}

export async function deleteGatewayAiRoute(
  name: string,
): Promise<GatewayMutationResponse> {
  const r = (await requestJson(
    `/agentteams-proxy/gateway/ai-routes/${encodeURIComponent(name)}`,
    { method: "DELETE" },
  )) as GatewayMutationResponse;
  invalidateTags(["gateway"]);
  lruInvalidate("gateway/");
  return r;
}

// ── 网关 Consumer 列表与模型连通性探测（Controller 管理面）─────────────
// 路由表单的 allowedConsumers 下拉用（只读名单；Consumer 的创建/删除仍由
// Controller 管理，不在工作台）。探测只验证上游连通性，不代表模型能力或
// Worker 网关授权，Controller 侧的 `model-probe-policy` 仍决定允许的地址。

/** 已注册 consumer 名称（GET /api/v1/gateway/consumers）。
 * 60s 缓存（tag 同 gateway）；失败不写缓存。调用方仍可用 tags 输入名称。 */
export async function fetchGatewayConsumers(force = false): Promise<string[]> {
  try {
    return await cachedRequest<string[]>(
      "gateway/consumers",
      60_000,
      async () =>
        parseGatewayConsumerNames(
          await requestJson("/agentteams-proxy/controller/api/v1/gateway/consumers"),
        ),
      { force, tags: ["gateway"] },
    );
  } catch {
    return [];
  }
}

/** Feature-detect skeleton for the hypothetical GET /v1/ai/provider-types API.
 * Positive schema cache: 15 min (frontend + BFF); negative/unavailable: 60s
 * (frontend + BFF). On any failure the caller falls back to the local
 * Console-enabled provider-type list. Do not treat this as a shipped API yet. */
const PROVIDER_TYPES_CACHE_MS = 15 * 60 * 1000;
const PROVIDER_TYPES_NEGATIVE_MS = 60 * 1000;
let providerTypesNegativeUntil = 0;

export async function fetchGatewayProviderTypes(
  force = false,
): Promise<ProviderTypesEnvelope> {
  if (!force && Date.now() < providerTypesNegativeUntil) {
    return { available: false, types: [] };
  }
  try {
    const result = await cachedRequest<ProviderTypesEnvelope>(
      "gateway/provider-types",
      PROVIDER_TYPES_CACHE_MS,
      async () => {
        const payload = await requestJson(
          `/agentteams-proxy/gateway/ai-provider-types${force ? "?force=1" : ""}`,
        );
        const parsed = parseProviderTypesEnvelope(payload);
        if (!parsed.available) {
          const err = new Error("provider types unavailable") as Error & {
            result?: ProviderTypesEnvelope;
          };
          err.result = parsed;
          throw err;
        }
        return parsed;
      },
      { force, tags: ["gateway-schema"] },
    );
    providerTypesNegativeUntil = 0;
    return result;
  } catch (e) {
    const result = (e as { result?: ProviderTypesEnvelope } | null)?.result;
    if (!force) providerTypesNegativeUntil = Date.now() + PROVIDER_TYPES_NEGATIVE_MS;
    return result ?? { available: false, types: [] };
  }
}

/** 以 Controller 已保存的 provider 凭据做一次上游连通性探测。 */
export async function probeGatewayModel(
  providerName: string,
  model: string,
): Promise<GatewayModelProbeResult> {
  return (await requestJson(
    "/agentteams-proxy/controller/api/v1/gateway/assets/models",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "probe",
        input: { providerName, model },
      }),
    },
    35_000,
  )) as GatewayModelProbeResult;
}

// ── 模型网关只读路由目录（上游 #1242，Controller 端点，token 鉴权）────
// 与上面的 fetchGatewayAiRoutes（Higress Console 透传，需 admin 会话）不同源：
// 本端点在 Controller 侧（api/v1/gateway/ai-routes），只凭 controller token
// 即可读，token 模式 L1 也能用（结构性数据面）。是「路由目录」非「模型目录」：
// name=网关 /v1 入口名（非模型 ID），一条路由可服务多个模型；upstreams=上游
// provider 及权重；allowedConsumers=被授权在该路由上的 consumer。
interface GatewayRouteUpstream {
  provider: string;
  weight?: number;
}

export interface GatewayRouteInfo {
  name: string;
  upstreams?: GatewayRouteUpstream[];
  allowedConsumers?: string[];
}

export interface GatewayRouteCatalog {
  routes: GatewayRouteInfo[];
  total?: number;
}

/** 模型网关只读路由目录（#1242；Controller 端点，controller token 鉴权，
 * L1-only——L2 调用返 403，调用方需处理权限提示）。60s 缓存（目录/配置类；
 * ModelsTab 挂载拉取 + Console 会话失效时的降级源，无轮询）；
 * 6 个网关写面成功后 invalidateTags(["gateway"]) 覆盖本条目。 */
export function fetchGatewayRouteCatalog(): Promise<GatewayRouteCatalog> {
  return cachedRequest(
    "gateway/route-catalog",
    60_000,
    () =>
      requestJson(
        "/agentteams-proxy/controller/api/v1/gateway/ai-routes",
      ) as Promise<GatewayRouteCatalog>,
    { tags: ["gateway"] },
  );
}
