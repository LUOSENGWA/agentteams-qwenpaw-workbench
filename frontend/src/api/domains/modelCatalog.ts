// 平台模型目录（ATHP-MODEL A2，服务只读面）。
// 契约：GET /api/v1/model-catalog（controller 透传 /internal/v1/model-catalog）；
// 模板库 = 运行时无关模型模板（context/maxTokens/input/toolCalling/reasoning/cost/
// provenance），entries = (gateway provider, model) 描述符（能力缺失时按 templateId
// 继承）。工作台只消费只读面，不做模板/条目写入。

import { controllerRequest } from "../shared";

export interface ModelCatalogReasoning {
  supported?: boolean;
  control?: {
    kind?: string;
    budget?: number | null;
    canDisable?: boolean;
    [k: string]: unknown;
  };
  effortLevels?: string[];
  defaultEffort?: string | null;
  defaultEnabled?: boolean | null;
  declaredEffortOptions?: unknown;
  [k: string]: unknown;
}

export interface ModelCatalogCost {
  billing?: string;
  input?: number | null;
  output?: number | null;
  [k: string]: unknown;
}

export interface ModelCatalogTemplate {
  id: string;
  providerFamily?: string;
  modelFamily?: string;
  name?: string;
  aliases?: string[];
  contextWindow?: number | null;
  maxTokens?: number | null;
  input?: string[];
  toolCalling?: boolean | null;
  reasoning?: ModelCatalogReasoning | null;
  cost?: ModelCatalogCost | null;
  stale?: boolean;
  unknownFields?: string[];
  provenance?: Record<string, unknown> | null;
  source?: Record<string, unknown> | null;
  [k: string]: unknown;
}

export interface ModelCatalogEntry {
  provider?: string;
  model?: string;
  wire?: string | null;
  contextWindow?: number | null;
  maxTokens?: number | null;
  input?: string[];
  toolCalling?: boolean | null;
  reasoning?: ModelCatalogReasoning | null;
  sampling?: unknown;
  cost?: ModelCatalogCost | null;
  compat?: unknown;
  templateId?: string;
  provenance?: Record<string, unknown> | null;
  stale?: boolean;
  source?: unknown;
  updatedAt?: string;
  [k: string]: unknown;
}

export interface ModelCatalogMeta {
  catalogId?: string;
  catalogVersion?: string;
  schemaVersion?: number;
  catalogSha256?: string;
  templateCount?: number;
  importedAt?: string;
  importedBy?: string;
  source?: Record<string, unknown>;
  providerFamilies?: Record<string, unknown>;
}

export interface ModelCatalogResponse {
  schemaVersion?: number;
  kind?: string;
  version?: string;
  catalog?: ModelCatalogMeta;
  templates?: ModelCatalogTemplate[];
  entries?: ModelCatalogEntry[];
}

export interface ModelCatalogQuery {
  provider?: string;
  model?: string;
  templateId?: string;
}

/** 读取平台模型目录（只读）。查询参数均精确匹配、可独立使用。 */
export async function fetchModelCatalog(
  query: ModelCatalogQuery = {},
): Promise<ModelCatalogResponse> {
  const params = new URLSearchParams();
  for (const key of ["provider", "model", "templateId"] as const) {
    const value = query[key];
    if (typeof value === "string" && value.trim()) {
      params.set(key, value.trim());
    }
  }
  const qs = params.toString();
  const out = await controllerRequest(
    "GET",
    "model-catalog" + (qs ? `?${qs}` : ""),
  );
  return (out || {}) as ModelCatalogResponse;
}
