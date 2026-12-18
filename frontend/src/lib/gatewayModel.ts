// gatewayModel — pure helpers for the Higress provider/route forms.
//
// The workbench manages only a subset of the Higress provider/route fields.
// Every update must merge over the record that was read from the gateway so
// fields without a form control (customSettings, type-specific rawConfigs,
// domains, fallbackConfig, cors, ...) survive the round trip.  This module
// keeps that logic testable without React or the host bridge.

/**
 * TEMPORARY local fallback (until Higress exposes a provider-types/schema API):
 * Console-enabled provider types (26) — the set whose Console handlers accept
 * creation. Do not add the 7 core-only types here; Console cannot manage them.
 * Once the BFF/frontend schema fetch is live, ProviderCreateModal reads the
 * remote catalog and this list is only the offline fallback.
 */
export const PROVIDER_TYPE_VALUES = [
  "openai", "azure", "claude", "qwen", "deepseek", "gemini", "groq", "grok",
  "openrouter", "ollama", "vllm", "moonshot", "baichuan", "yi", "zhipuai",
  "baidu", "stepfun", "minimax", "mistral", "cohere",
  "doubao", "github", "bedrock", "vertex", "coze", "ai360",
] as const;

/** Present in the SDK `LlmProviderType` enum but disabled in Console / missing
 * a server handler. Kept only to recognize and render legacy records. */
export const CONSOLE_DISABLED_PROVIDER_TYPE_VALUES = [
  "hunyuan",
  "spark",
  "cloudflare",
  "deepl",
  "together-ai",
] as const;

/** Controller's model-connection id pattern (same as Higress console names). */
const PROVIDER_NAME_RE = /^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/;

export function isValidProviderConnectionId(name: string): boolean {
  return PROVIDER_NAME_RE.test((name || "").trim());
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function asString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/** "pattern=target" per line -> {pattern: target}; blank/malformed lines ignored. */
export function parseMappings(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of (text || "").split(/\r?\n/)) {
    const t = line.trim();
    if (!t) continue;
    const i = t.indexOf("=");
    if (i <= 0) continue;
    const k = t.slice(0, i).trim();
    const v = t.slice(i + 1).trim();
    if (k && v) out[k] = v;
  }
  return out;
}

/** "EQUAL:model" / "PRE:prefix" per line; a bare value is EQUAL. */
export function parseModelPredicates(
  text: string,
): { matchType: string; matchValue: string }[] {
  const out: { matchType: string; matchValue: string }[] = [];
  for (const line of (text || "").split(/\r?\n/)) {
    const t = line.trim();
    if (!t) continue;
    const m = t.match(/^(EQUAL|PRE|EXACT)\s*[:：]\s*(.+)$/i);
    if (m) {
      out.push({
        matchType: m[1].toUpperCase() === "PRE" ? "PRE" : "EQUAL",
        matchValue: m[2].trim(),
      });
    } else {
      out.push({ matchType: "EQUAL", matchValue: t });
    }
  }
  return out.filter((p) => p.matchValue);
}

/** Parse an advanced JSON object field (empty text = empty object). */
export function parseJsonRecord(text: string): Record<string, unknown> {
  const trimmed = (text || "").trim();
  if (!trimmed) return {};
  const parsed: unknown = JSON.parse(trimmed);
  if (!isRecord(parsed)) throw new Error("JSON object required");
  return parsed;
}

const MANAGED_PROVIDER_RAW_KEYS = new Set([
  "openaiCustomUrl",
  // OpenAI-compatible Base URL is the only raw config key our form owns.
  // `providerBasePath` (core field) and all type-specific keys stay in extras.
  "modelMapping",
]);

/** rawConfigs keys that have dedicated controls, leaving every other key in the
 * advanced JSON editor. Kept out of the editor so a save cannot drop them. */
export function extractProviderRawExtras(
  rawConfigs: Record<string, unknown> | undefined,
): Record<string, unknown> {
  const extras: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(rawConfigs ?? {})) {
    if (!MANAGED_PROVIDER_RAW_KEYS.has(key)) extras[key] = value;
  }
  return extras;
}

export interface ProviderRawConfigDraft {
  extras: Record<string, unknown>;
  baseUrl?: string;
  modelMapping?: Record<string, string>;
}

/** Merge the structured provider fields over preserved rawConfigs. */
export function buildProviderRawConfigs(
  draft: ProviderRawConfigDraft,
): Record<string, unknown> {
  const rc: Record<string, unknown> = { ...(draft.extras ?? {}) };
  const baseUrl = (draft.baseUrl ?? "").trim();
  if (baseUrl) rc.openaiCustomUrl = baseUrl;
  else delete rc.openaiCustomUrl;
  const mapping = draft.modelMapping ?? {};
  if (Object.keys(mapping).length > 0) rc.modelMapping = mapping;
  else delete rc.modelMapping;
  return rc;
}

export interface TokenFailoverDraft {
  enabled: boolean;
  failureThreshold?: number | null;
  successThreshold?: number | null;
  healthCheckInterval?: number | null;
  healthCheckTimeout?: number | null;
  healthCheckModel?: string;
}

/** Merge failover edits over the original object so thresholds not visible in
 * the form (and healthCheckTimeout) are preserved. Returns undefined when the
 * provider never had failover and the operator left it off. */
export function mergeTokenFailoverConfig(
  original: unknown,
  draft: TokenFailoverDraft,
): Record<string, unknown> | undefined {
  if (!isRecord(original) && !draft.enabled) return undefined;
  const out: Record<string, unknown> = { ...(isRecord(original) ? original : {}) };
  out.enabled = draft.enabled;
  for (const key of [
    "failureThreshold",
    "successThreshold",
    "healthCheckInterval",
    "healthCheckTimeout",
  ] as const) {
    const v = draft[key];
    if (typeof v === "number" && Number.isFinite(v)) out[key] = v;
    else if (v === null) delete out[key];
    // undefined = untouched (keep whatever the original had)
  }
  const model = (draft.healthCheckModel ?? "").trim();
  if (model) out.healthCheckModel = model;
  else if (draft.healthCheckModel !== undefined) delete out.healthCheckModel;
  return out;
}

/** TEMPORARY legacy hint (Console-derived, not authoritative). Submission no
 * longer blocks on it — the gateway decides whether credentials are required.
 * Only covers the two explicit tokenless providers and OpenAI custom URL; do
 * not extend. Delete when the provider-types/schema API lands. */
export function providerRequiresToken(
  type: string,
  rawConfigs: Record<string, unknown> | undefined,
): boolean {
  const t = (type || "").trim().toLowerCase();
  if (t === "ollama" || t === "vllm") return false;
  if (t === "openai") return !asString(rawConfigs?.openaiCustomUrl);
  return true;
}

/** TEMPORARY read-only endpoint hint (not authoritative). Only shows explicit
 * custom endpoints present in rawConfigs; no Console default URLs. Do not
 * extend; delete when the provider-types/schema API lands. */
export function providerEndpointSummary(
  type: string,
  rawConfigs: Record<string, unknown> | undefined,
): string {
  const rc = rawConfigs ?? {};
  const t = (type || "").trim().toLowerCase();
  const arr = (key: string): string => {
    const v = rc[key];
    return Array.isArray(v) && typeof v[0] === "string" ? v[0].trim() : "";
  };
  switch (t) {
    case "openai":
      return asString(rc.openaiCustomUrl);
    case "claude": {
      const custom = asString(rc.claudeCustomUrl);
      if (custom) return custom;
      const domain = asString(rc.providerDomain);
      if (!domain) return "";
      const base = asString(rc.providerBasePath);
      const path = base ? (base.startsWith("/") ? base : `/${base}`) : "";
      return `https://${domain}${path}`;
    }
    case "qwen":
      return asString(rc.qwenDomain);
    case "ollama": {
      const host = asString(rc.ollamaServerHost);
      const port = rc.ollamaServerPort;
      if (!host) return "";
      return typeof port === "number" || typeof port === "string"
        ? `${host}:${port}`
        : host;
    }
    case "azure":
      return asString(rc.azureServiceUrl);
    case "vllm":
      return asString(rc.vllmCustomUrl) || arr("vllmCustomUrls");
    case "zhipuai":
      return asString(rc.zhipuDomain);
    default:
      return "";
  }
}

/** Parse a Controller consumer-list response into unique names. */
export function parseGatewayConsumerNames(body: unknown): string[] {
  const list = Array.isArray(body)
    ? body
    : isRecord(body)
      ? (Array.isArray(body.items)
          ? body.items
          : Array.isArray(body.consumers)
            ? body.consumers
            : Array.isArray(body.data)
              ? body.data
              : null)
      : null;
  const out: string[] = [];
  for (const item of list ?? []) {
    const name =
      typeof item === "string"
        ? item
        : isRecord(item) && typeof item.name === "string"
          ? item.name
          : "";
    if (name && !out.includes(name)) out.push(name);
  }
  return out;
}

const PROVIDER_CREDENTIAL_FIELDS = new Set([
  "tokens",
  "apiTokens",
  "awsAccessKey",
  "awsSecretKey",
  "vertexAuthKey",
]);

/** Deep-copy and drop provider credential fields before a payload enters any
 * frontend cache (the Console fallback path is not guaranteed redacted). */
export function stripProviderCredentialFields<T>(value: T): T {
  const walk = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(walk);
    if (!isRecord(v)) return v;
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(v)) {
      if (PROVIDER_CREDENTIAL_FIELDS.has(key)) continue;
      out[key] = walk(item);
    }
    return out;
  };
  return walk(value) as T;
}

/** Descriptor shape for the future provider-types/schema API. */
export interface ProviderTypeDescriptor {
  value: string;
  label?: string;
  enabled?: boolean;
}

export interface ProviderTypesEnvelope {
  available: boolean;
  types: ProviderTypeDescriptor[];
  source?: string;
  reason?: string;
}

function providerTypeItems(data: unknown): unknown[] {
  if (Array.isArray(data)) return data;
  if (!isRecord(data)) return [];
  for (const key of ["types", "providerTypes", "providers"] as const) {
    const list = data[key];
    if (Array.isArray(list)) return list;
  }
  if (data.data !== undefined) return providerTypeItems(data.data);
  return [];
}

/** Normalize the hypothetical provider-types API response (BFF envelope,
 * Console envelope or a plain descriptor array) without assuming its shape. */
export function parseProviderTypesEnvelope(payload: unknown): ProviderTypesEnvelope {
  if (!isRecord(payload)) return { available: false, types: [] };
  const out: ProviderTypeDescriptor[] = [];
  const seen = new Set<string>();
  for (const item of providerTypeItems(payload.data)) {
    let desc: ProviderTypeDescriptor | null = null;
    if (typeof item === "string") {
      const value = item.trim();
      if (value) desc = { value, label: value };
    } else if (isRecord(item)) {
      const raw = item.value ?? item.type ?? item.name;
      if (typeof raw === "string" && raw.trim()) {
        desc = { value: raw.trim() };
        if (typeof item.label === "string" && item.label.trim()) desc.label = item.label.trim();
        if (typeof item.enabled === "boolean") desc.enabled = item.enabled;
      }
    }
    if (desc && !seen.has(desc.value)) {
      seen.add(desc.value);
      out.push(desc);
    }
  }
  return {
    available: payload.available === true && out.length > 0,
    types: out,
    ...(typeof payload.source === "string" ? { source: payload.source } : {}),
    ...(typeof payload.reason === "string" ? { reason: payload.reason } : {}),
  };
}

/** Strip credentials from a provider record before rendering it read-only. */
export function sanitizeProviderForDisplay(provider: unknown): Record<string, unknown> {
  if (!isRecord(provider)) return {};
  let clone: Record<string, unknown>;
  try {
    clone = JSON.parse(JSON.stringify(provider)) as Record<string, unknown>;
  } catch {
    return {};
  }
  delete clone.tokens;
  delete clone.apiTokens;
  const rc = clone.rawConfigs;
  if (isRecord(rc)) {
    delete rc.apiTokens;
    delete rc.awsAccessKey;
    delete rc.awsSecretKey;
    delete rc.vertexAuthKey;
  }
  return clone;
}


/** Controller route 读面在信封上附加 fallbackConfigWritable；未返回（旧
 * controller / Console 路径）→ undefined，调用方不得臆断为可写或不可写。 */
export function fallbackConfigWritableOf(data: unknown): boolean | undefined {
  if (!data || typeof data !== "object") return undefined;
  const rec = data as Record<string, unknown>;
  if (typeof rec.fallbackConfigWritable === "boolean") {
    return rec.fallbackConfigWritable;
  }
  const inner = rec.data;
  if (inner && typeof inner === "object") {
    const n = (inner as Record<string, unknown>).fallbackConfigWritable;
    if (typeof n === "boolean") return n;
  }
  return undefined;
}

/** Higress requires the upstream weights to sum to 100 (even with one upstream). */
export function upstreamWeightsValid(
  rows: Array<{ weight?: number | string | null }>,
): boolean {
  const sum = rows.reduce((acc, r) => acc + (Number(r.weight) || 0), 0);
  return sum === 100;
}

export interface RouteUpstreamDraft {
  provider: string;
  weight: number;
  modelMapping: Record<string, string>;
}

export interface RouteUpdateDraft {
  name: string;
  pathValue: string;
  modelPredicates: { matchType: string; matchValue: string }[];
  upstreams: RouteUpstreamDraft[];
  authEnabled: boolean;
  keyAuth: boolean;
  consumers: string[];
}

/** Credential types after toggling key-auth while keeping other types that the
 * form does not edit (e.g. a JWT credential type configured via API). */
export function routeCredentialTypes(
  originalAuthConfig: unknown,
  keyAuth: boolean,
): string[] {
  const original = isRecord(originalAuthConfig)
    ? originalAuthConfig.allowedCredentialTypes
    : undefined;
  const types = Array.isArray(original)
    ? original.filter((v): v is string => typeof v === "string")
    : [];
  const out = [...types];
  if (keyAuth) {
    if (!out.includes("key-auth")) out.push("key-auth");
  } else {
    return out.filter((t) => t !== "key-auth");
  }
  return out;
}

/** Build the full update body: start from the existing route and replace only
 * the fields this form owns. fallbackConfig is kept unless the controller
 * reports it cannot write it (in which case sending it would be misleading and
 * the controller strips it anyway). */
export function mergeRouteUpdate(
  original: unknown,
  draft: RouteUpdateDraft,
  options: { fallbackConfigWritable?: boolean } = {},
): Record<string, unknown> {
  const base = isRecord(original) ? original : {};
  const out: Record<string, unknown> = { ...base };
  const origPath = isRecord(base.pathPredicate) ? base.pathPredicate : {};
  out.pathPredicate = {
    ...origPath,
    matchType: "PRE",
    matchValue: draft.pathValue || "/",
  };
  out.name = draft.name;
  out.upstreams = draft.upstreams;
  out.modelPredicates = draft.modelPredicates;
  const origAuth = isRecord(base.authConfig) ? base.authConfig : {};
  out.authConfig = {
    ...origAuth,
    enabled: draft.authEnabled,
    allowedCredentialTypes: routeCredentialTypes(origAuth, draft.keyAuth),
    allowedConsumers: [...draft.consumers],
  };
  if (options.fallbackConfigWritable === false) delete out.fallbackConfig;
  return out;
}
