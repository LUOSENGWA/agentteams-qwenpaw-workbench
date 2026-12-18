// Controller 新功能路由能力探测（workbench controller proxy）。
//
// 只按路由存在性判定，不做版本号门：
// - Knowledge service: GET /api/v1/knowledge/scopes
//   404/405 → unsupported；其余状态（200/401/403/5xx…）→ supported。
// - External agent APIs: GET /api/v1/agents
//   404 → unsupported；200/405（#1811 当前只有 POST /agents 与
//   GET /agents/{id}，GET 列表暂为 405 = 路由存在）→ supported；
//   401/403/500/网络 → unknown（不因鉴权/网络抖动隐藏可能存在的功能）。
//
// 探测结果按 (config_rev + 认证身份指纹) 缓存；config_rev 变化（保存/验证/
// 登录落盘）会换 key 重新探测。网络/未知结果不写缓存，避免把暂时失败固化。
import { httpErrorStatus, requestJsonFull } from "../shared";
import {
  classifyDshEndpointAvailability,
  classifyExternalAgentsProbe,
  classifyKnowledgeServiceProbe,
  type ControllerCapabilities,
  type ControllerCapabilityState,
} from "../../lib/controllerCapabilities";
import {
  fetchWorkerDshEntrySurface,
  fetchWorkerDshPlugins,
} from "./worker";

const PROBE_TIMEOUT_MS = 10_000;

interface CapabilityCacheEntry {
  key: string;
  value: ControllerCapabilities;
}

let capabilityCache: CapabilityCacheEntry | null = null;

/** Probe a controller path and return its HTTP status (null = no status). */
async function probeStatus(path: string): Promise<number | null> {
  try {
    const { response } = await requestJsonFull(path, undefined, PROBE_TIMEOUT_MS);
    return response ? response.status : null;
  } catch (error) {
    return httpErrorStatus(error);
  }
}

/** Cached controller capability probe. `cacheKey` must include config_rev +
 *  auth fingerprint (see controllerCapabilityCacheKey). */
export async function probeControllerCapabilities(
  cacheKey: string,
): Promise<ControllerCapabilities> {
  if (capabilityCache && capabilityCache.key === cacheKey) {
    return capabilityCache.value;
  }
  const [knowledgeStatus, agentsStatus] = await Promise.all([
    probeStatus("/agentteams-proxy/controller/api/v1/knowledge/scopes"),
    probeStatus("/agentteams-proxy/controller/api/v1/agents"),
  ]);
  const value: ControllerCapabilities = {
    knowledgeService: classifyKnowledgeServiceProbe(knowledgeStatus),
    externalAgentApis: classifyExternalAgentsProbe(agentsStatus),
  };
  // Only cache definitive results; a transient network/auth failure should be
  // retried instead of pinning an "unknown" answer for this config revision.
  if (
    value.knowledgeService !== "unknown" &&
    value.externalAgentApis !== "unknown"
  ) {
    capabilityCache = { key: cacheKey, value };
  }
  return value;
}

/** Test/utility hook to drop the in-memory capability cache. */
export function clearControllerCapabilityCache(): void {
  capabilityCache = null;
}

export interface WorkerDshCapabilities {
  /** GET /workers/{name}/dsh-plugins result (#1780). */
  plugins: ControllerCapabilityState;
  /** GET /workers/{name}/dsh-config-surface result (entry-surface config). */
  entrySurface: ControllerCapabilityState;
}

/**
 * Per-worker DSH capability probe (the controller endpoint is worker-scoped).
 * Uses the existing workbench proxy endpoints, whose `controller_too_old`
 * downgrade is mapped from a controller 404. Auth/network errors yield unknown
 * and therefore keep the current UI visible.
 */
export async function probeWorkerDshCapabilities(
  worker: string,
): Promise<WorkerDshCapabilities> {
  const [pluginsResult, surfaceResult] = await Promise.all([
    fetchWorkerDshPlugins(worker).catch(() => null),
    fetchWorkerDshEntrySurface(worker).catch(() => null),
  ]);
  return {
    plugins: classifyDshEndpointAvailability(pluginsResult),
    entrySurface: classifyDshEndpointAvailability(surfaceResult),
  };
}
