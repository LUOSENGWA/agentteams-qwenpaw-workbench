// Platform model-catalog metadata lookup for ModelPicker. Kept pure so the
// mapping can be tested without the host; the UI hook owns fetching.
import type {
  ModelCatalogEntry,
  ModelCatalogReasoning,
  ModelCatalogResponse,
  ModelCatalogTemplate,
} from "../api/domains/modelCatalog";

export interface ModelCatalogMeta {
  templateId: string;
  name?: string;
  providerFamily?: string;
  modelFamily?: string;
  contextWindow?: number | null;
  maxTokens?: number | null;
  input?: string[];
  toolCalling?: boolean | null;
  reasoningSupported?: boolean | null;
  costBilling?: string | null;
}

export interface ModelCatalogMetaLookup {
  byPair: Map<string, ModelCatalogMeta>;
  byModel: Map<string, ModelCatalogMeta>;
}

const EMPTY: ModelCatalogMetaLookup = { byPair: new Map(), byModel: new Map() };

function tokens(value: unknown): string {
  return String(value ?? "").trim().toLowerCase();
}

function pairKey(provider: string, model: string): string {
  return `${tokens(provider)}|${tokens(model)}`;
}

function hasMeta(meta: ModelCatalogMeta): boolean {
  return (
    meta.contextWindow != null ||
    meta.maxTokens != null ||
    (meta.input?.length ?? 0) > 0 ||
    meta.toolCalling != null ||
    meta.reasoningSupported != null ||
    Boolean(meta.costBilling)
  );
}

function reasoningSupported(reasoning?: ModelCatalogReasoning | null): boolean | null {
  if (!reasoning) return null;
  return typeof reasoning.supported === "boolean" ? reasoning.supported : null;
}

function fromParts(
  template: Partial<ModelCatalogTemplate> | undefined,
  entry: Partial<ModelCatalogEntry> | undefined,
  fallbackId: string,
): ModelCatalogMeta {
  const reasoning = entry?.reasoning ?? template?.reasoning;
  const meta: ModelCatalogMeta = {
    templateId: String(entry?.templateId ?? template?.id ?? fallbackId),
    name: template?.name,
    providerFamily: template?.providerFamily,
    modelFamily: template?.modelFamily,
    contextWindow: entry?.contextWindow ?? template?.contextWindow,
    maxTokens: entry?.maxTokens ?? template?.maxTokens,
    input: entry?.input ?? template?.input,
    toolCalling: entry?.toolCalling ?? template?.toolCalling,
    reasoningSupported: reasoningSupported(reasoning),
    costBilling: entry?.cost?.billing ?? template?.cost?.billing ?? null,
  };
  return meta;
}

function addModel(lookup: ModelCatalogMetaLookup, key: string, meta: ModelCatalogMeta): void {
  const normalized = tokens(key);
  if (!normalized || !hasMeta(meta)) return;
  const existing = lookup.byModel.get(normalized);
  if (!existing || (existing.contextWindow == null && meta.contextWindow != null)) {
    lookup.byModel.set(normalized, meta);
  }
}

/** Build lookup tables from a catalog response. Entries are provider+model
 * exact matches; templates/aliases are the fallback for catalogs with no
 * provisioned entries (current live state). */
export function buildModelCatalogMetaLookup(
  catalog: ModelCatalogResponse | null | undefined,
): ModelCatalogMetaLookup {
  if (!catalog) return EMPTY;
  const byPair = new Map<string, ModelCatalogMeta>();
  const byModel = new Map<string, ModelCatalogMeta>();
  const templateById = new Map<string, { template: ModelCatalogTemplate; meta: ModelCatalogMeta }>();
  for (const template of catalog.templates ?? []) {
    const meta = fromParts(template, undefined, template.id);
    templateById.set(String(template.id ?? "").toLowerCase(), { template, meta });
    for (const key of [template.id, template.name, ...(template.aliases ?? [])]) {
      addModel({ byPair, byModel }, String(key ?? ""), meta);
    }
  }
  for (const entry of catalog.entries ?? []) {
    const templateHit = entry.templateId
      ? templateById.get(String(entry.templateId).toLowerCase())
      : undefined;
    const meta = fromParts(templateHit?.template, entry, templateHit?.template.id ?? entry.model ?? "");
    const provider = String(entry.provider ?? "").trim();
    const model = String(entry.model ?? "").trim();
    if (!provider || !model) continue;
    byPair.set(pairKey(provider, model), meta);
    addModel({ byPair, byModel }, model, meta);
  }
  return { byPair, byModel };
}

/** Resolve one picker selection: exact (provider, model) entry first, then
 * model name/alias, then the model part of a provider-prefixed id. */
export function lookupModelCatalogMeta(
  lookup: ModelCatalogMetaLookup | null | undefined,
  provider: string,
  model: string,
): ModelCatalogMeta | null {
  if (!lookup) return null;
  const modelTrim = String(model ?? "").trim();
  if (!modelTrim) return null;
  const pair = lookup.byPair.get(pairKey(provider, modelTrim));
  if (pair) return pair;
  const direct = lookup.byModel.get(tokens(modelTrim));
  if (direct) return direct;
  const slash = modelTrim.lastIndexOf("/");
  if (slash >= 0) {
    const bare = lookup.byModel.get(tokens(modelTrim.slice(slash + 1)));
    if (bare) return bare;
  }
  return null;
}

export function emptyModelCatalogMetaLookup(): ModelCatalogMetaLookup {
  return EMPTY;
}
