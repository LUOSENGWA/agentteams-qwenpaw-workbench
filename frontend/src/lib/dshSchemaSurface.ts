// Workbench-side schema enrichment for the DSH dynamic entry surface.
//
// The controller already exposes the worker's raw dump schema through
// GET /workers/{name}/dsh-schema. Controllers that only return `types` /
// `defaults` on dsh-config-surface (no `field_meta` / `enums` /
// `descriptions`) would leave enum/const unions rendered as free-text
// inputs. This module derives the missing per-field metadata from that same
// worker dump — no hard-coded schema, no invented fields:
//   - only fields already exposed by the controller (`entry.fields`) are
//     touched, so the workbench can never offer a key the PUT endpoint would
//     reject with 422;
//   - controller-provided `field_meta` / `enums` / `descriptions` stay
//     authoritative, derived metadata only fills gaps;
//   - credential-named properties are skipped exactly like the controller;
//   - nested anyOf/const/enum/bounds/description/required shapes are
//     normalized by the shared dshFieldSchema normalizer.
import type { WorkerDshEntrySurfaceEntry } from "../api/domains/worker";
import {
  normalizeDshFieldMeta,
  type DshFieldMeta,
} from "./dshFieldSchema.ts";

const DSH_CREDENTIAL_FIELDS = new Set([
  "apiKey",
  "apiKeyEnv",
  "password",
  "secret",
  "token",
  "accessToken",
  "credentials",
]);

export interface DshDerivedEntrySchema {
  id: string;
  name?: string;
  status?: string;
  configRef?: string;
  fields: string[];
  types: Record<string, string>;
  defaults: Record<string, unknown>;
  required: string[];
  field_meta: Record<string, DshFieldMeta>;
  enums: Record<string, unknown[]>;
  descriptions: Record<string, string>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function hasShape(meta: DshFieldMeta | undefined): meta is DshFieldMeta {
  if (!meta) return false;
  return Boolean(
    meta.type ||
      meta.const !== undefined ||
      (meta.enum && meta.enum.length > 0) ||
      (meta.union && meta.union.length > 0) ||
      meta.properties ||
      meta.items ||
      meta.additionalProperties,
  );
}

function objectBranch(def: Record<string, unknown>): Record<string, unknown> | null {
  const anyOf = def.anyOf;
  if (Array.isArray(anyOf)) {
    for (const raw of anyOf) {
      if (!isRecord(raw)) continue;
      if (isRecord(raw.properties) && Object.keys(raw.properties).length > 0) {
        return raw;
      }
    }
  }
  if (isRecord(def.properties) && Object.keys(def.properties).length > 0) {
    return def;
  }
  return null;
}

function resolveDef(
  rawSchema: Record<string, unknown>,
  configRef: unknown,
): Record<string, unknown> | null {
  if (typeof configRef !== "string" || configRef === "") return null;
  const prefix = "#/$defs/";
  if (!configRef.startsWith(prefix)) return null;
  const name = configRef.slice(prefix.length);
  if (!name) return null;
  const defs = rawSchema.$defs;
  if (!isRecord(defs)) return null;
  const def = defs[name];
  return isRecord(def) ? def : null;
}

function inferType(meta: DshFieldMeta): string {
  if (meta.type) return meta.type;
  const value = meta.const !== undefined ? meta.const : meta.enum?.[0];
  if (typeof value === "string") return "string";
  if (typeof value === "boolean") return "boolean";
  if (typeof value === "number") {
    return Number.isInteger(value) ? "integer" : "number";
  }
  return "";
}

function deriveFromObjectBranch(
  branch: Record<string, unknown>,
): Pick<
  DshDerivedEntrySchema,
  "fields" | "types" | "defaults" | "required" | "field_meta" | "enums" | "descriptions"
> {
  const props = isRecord(branch.properties) ? branch.properties : {};
  const requiredSet = new Set(
    Array.isArray(branch.required)
      ? branch.required.filter((v): v is string => typeof v === "string")
      : [],
  );
  const fields: string[] = [];
  const types: Record<string, string> = {};
  const defaults: Record<string, unknown> = {};
  const required: string[] = [];
  const field_meta: Record<string, DshFieldMeta> = {};
  const enums: Record<string, unknown[]> = {};
  const descriptions: Record<string, string> = {};

  for (const [name, rawNode] of Object.entries(props)) {
    if (!name || DSH_CREDENTIAL_FIELDS.has(name)) continue;
    if (!isRecord(rawNode)) continue;
    const normalized = normalizeDshFieldMeta(rawNode);
    if (!hasShape(normalized)) continue;
    const meta: DshFieldMeta = { ...normalized };
    if (requiredSet.has(name)) meta.required = true;
    fields.push(name);
    const type = inferType(meta);
    if (type) types[name] = type;
    if (meta.default !== undefined) defaults[name] = meta.default;
    if (meta.required) required.push(name);
    if (meta.enum && meta.enum.length > 0) enums[name] = meta.enum.slice();
    if (meta.description) descriptions[name] = meta.description;
    field_meta[name] = meta;
  }
  fields.sort();
  required.sort();
  return { fields, types, defaults, required, field_meta, enums, descriptions };
}

/** Derive per-entry schema metadata from the worker's raw dump, keyed by entry
 *  id. Entries without a resolvable configRef get no derived metadata. */
export function deriveDshSchemaEntryMeta(
  rawSchema: unknown,
): Record<string, DshDerivedEntrySchema> {
  const out: Record<string, DshDerivedEntrySchema> = {};
  if (!isRecord(rawSchema)) return out;
  const cordis = rawSchema["x-cordis"];
  if (!isRecord(cordis) || !Array.isArray(cordis.entries)) return out;
  for (const rawEntry of cordis.entries) {
    if (!isRecord(rawEntry)) continue;
    const id = typeof rawEntry.id === "string" ? rawEntry.id : "";
    if (!id) continue;
    const configRef = typeof rawEntry.configRef === "string" ? rawEntry.configRef : undefined;
    const def = resolveDef(rawSchema, configRef);
    const branch = def ? objectBranch(def) : null;
    if (!branch) continue;
    const derived = deriveFromObjectBranch(branch);
    out[id] = {
      id,
      name: typeof rawEntry.name === "string" ? rawEntry.name : undefined,
      status: typeof rawEntry.status === "string" ? rawEntry.status : undefined,
      configRef,
      ...derived,
    };
  }
  return out;
}

function mergeMissingDshFieldMeta(base: DshFieldMeta, fill: DshFieldMeta): DshFieldMeta {
  const out: DshFieldMeta = { ...base };
  if (!out.type && fill.type) out.type = fill.type;
  if (!out.title && fill.title) out.title = fill.title;
  if (out.const === undefined && fill.const !== undefined) out.const = fill.const;
  if (!out.enum && fill.enum) out.enum = fill.enum.slice();
  if (!out.union && fill.union) out.union = fill.union;
  if (!out.description && fill.description) out.description = fill.description;
  if (!out.pattern && fill.pattern) out.pattern = fill.pattern;
  if (out.default === undefined && fill.default !== undefined) out.default = fill.default;
  if (out.minimum === undefined && fill.minimum !== undefined) out.minimum = fill.minimum;
  if (out.maximum === undefined && fill.maximum !== undefined) out.maximum = fill.maximum;
  if (out.exclusiveMinimum === undefined && fill.exclusiveMinimum !== undefined) {
    out.exclusiveMinimum = fill.exclusiveMinimum;
  }
  if (out.exclusiveMaximum === undefined && fill.exclusiveMaximum !== undefined) {
    out.exclusiveMaximum = fill.exclusiveMaximum;
  }
  if (out.nullable === undefined && fill.nullable !== undefined) out.nullable = fill.nullable;
  if (out.required === undefined && fill.required !== undefined) out.required = fill.required;
  if (fill.properties) {
    const merged: Record<string, DshFieldMeta> = { ...(out.properties ?? {}) };
    for (const [name, child] of Object.entries(fill.properties)) {
      merged[name] = merged[name]
        ? mergeMissingDshFieldMeta(merged[name], child)
        : child;
    }
    out.properties = merged;
  }
  if (!out.items && fill.items) out.items = fill.items;
  if (!out.additionalProperties && fill.additionalProperties) {
    out.additionalProperties = fill.additionalProperties;
  }
  return out;
}

/** Enrich controller dsh-config-surface entries with metadata derived from the
 *  worker dump. Only writable entries with exposed `fields` are touched; the
 *  exposed field set is never expanded. */
export function enrichDshEntrySurface(
  entries: WorkerDshEntrySurfaceEntry[],
  rawSchema: unknown,
): WorkerDshEntrySurfaceEntry[] {
  if (!Array.isArray(entries) || entries.length === 0) return entries;
  const index = deriveDshSchemaEntryMeta(rawSchema);
  return entries.map((entry) => {
    if (entry.writable !== true) return entry;
    const fields = entry.fields ?? [];
    if (fields.length === 0) return entry;
    const id = typeof entry.id === "string" ? entry.id : "";
    const derived = index[id];
    if (!derived) return entry;

    const fieldMeta: Record<string, DshFieldMeta> = { ...(entry.field_meta ?? {}) };
    const enums: Record<string, unknown[]> = { ...(entry.enums ?? {}) };
    const descriptions: Record<string, string> = { ...(entry.descriptions ?? {}) };
    const defaults: Record<string, unknown> = { ...(entry.defaults ?? {}) };
    const types: Record<string, string> = { ...(entry.types ?? {}) };
    let changed = false;

    for (const field of fields) {
      const fill = derived.field_meta[field];
      if (!fill) continue;
      if (fieldMeta[field]) {
        fieldMeta[field] = mergeMissingDshFieldMeta(fieldMeta[field], fill);
      } else {
        fieldMeta[field] = fill;
      }
      changed = true;
      if (!enums[field] && fill.enum && fill.enum.length > 0) {
        enums[field] = fill.enum.slice();
        changed = true;
      }
      if (!descriptions[field] && fill.description) {
        descriptions[field] = fill.description;
        changed = true;
      }
      if (!Object.prototype.hasOwnProperty.call(defaults, field) && fill.default !== undefined) {
        defaults[field] = fill.default;
        changed = true;
      }
      if (!types[field] && derived.types[field]) {
        types[field] = derived.types[field];
        changed = true;
      }
    }

    const required =
      Array.isArray(entry.required) && entry.required.length > 0
        ? entry.required
        : derived.required.filter((field) => fields.includes(field));
    if (!changed) return entry;
    return {
      ...entry,
      field_meta: Object.keys(fieldMeta).length > 0 ? fieldMeta : entry.field_meta,
      enums: Object.keys(enums).length > 0 ? enums : entry.enums,
      descriptions:
        Object.keys(descriptions).length > 0 ? descriptions : entry.descriptions,
      defaults: Object.keys(defaults).length > 0 ? defaults : entry.defaults,
      types: Object.keys(types).length > 0 ? types : entry.types,
      required: required.length > 0 ? required : entry.required,
    };
  });
}
