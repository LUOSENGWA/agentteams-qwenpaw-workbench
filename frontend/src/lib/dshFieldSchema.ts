// DSH field metadata, control selection and validation — the single source
// of truth shared by the DSH dynamic-entry editor and plugin config forms.
//
// The controller's dsh-config-surface emits `field_meta` per entry field
// (schema-derived: type/const/enum/union/bounds/pattern/description/nullable/
// required/default/properties/items/additionalProperties). Older controllers
// only emit `types`; rendering still falls back to those legacy type maps.
// Pure module: no React/antd/window/network imports, directly runnable under
// node --test.

export interface DshFieldMeta {
  type?: string;
  title?: string;
  const?: unknown;
  enum?: unknown[];
  union?: DshFieldMeta[];
  minimum?: number;
  maximum?: number;
  exclusiveMinimum?: number;
  exclusiveMaximum?: number;
  pattern?: string;
  description?: string;
  required?: boolean;
  nullable?: boolean;
  default?: unknown;
  properties?: Record<string, DshFieldMeta>;
  items?: DshFieldMeta;
  additionalProperties?: DshFieldMeta;
}

export interface DshEntryMetaSource {
  id?: string;
  fields?: string[];
  types?: Record<string, string>;
  defaults?: Record<string, unknown>;
  required?: string[];
  field_meta?: Record<string, DshFieldMeta>;
  /** Additive controller maps (newer dsh-config-surface): field → enum /
   *  const choices and field → description. Older controllers omit them. */
  enums?: Record<string, unknown[]>;
  descriptions?: Record<string, string>;
}

export interface DshNamedField {
  name: string;
  label: string;
  meta: DshFieldMeta;
}

export interface DshUnionMode {
  kind: "literal" | "number" | "boolean" | "string";
  label: string;
  meta: DshFieldMeta;
  /** Only present for literal modes (const/enum branches). */
  value?: unknown;
}

export type DshFieldControl =
  | {
      kind: "select";
      nullable: boolean;
      options: Array<{ value: unknown; label: string }>;
    }
  | { kind: "boolean"; nullable: boolean }
  | {
      kind: "number";
      nullable: boolean;
      integer: boolean;
      minimum?: number;
      maximum?: number;
      exclusiveMinimum?: number;
      exclusiveMaximum?: number;
    }
  | { kind: "string"; nullable: boolean }
  | { kind: "json"; nullable: boolean }
  | { kind: "union"; nullable: boolean; modes: DshUnionMode[] };

export interface DshFieldValidationError {
  /** Top-level field / first path segment (for inline highlighting). */
  field: string;
  path: string;
  reason: string;
  /** Same shape as the controller's 422 message: `field <path>: <reason>`. */
  message: string;
}

export type DshFieldValidationResult =
  | { ok: true }
  | { ok: false; path: string; reason: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function finiteNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function isNullOnlySchema(raw: unknown): boolean {
  if (!isRecord(raw)) return false;
  if (raw.type === "null") return true;
  if (Array.isArray(raw.type) && raw.type.length > 0 && raw.type.every((t) => t === "null")) {
    return true;
  }
  if ("const" in raw && raw.const === null) return true;
  if (Array.isArray(raw.enum) && raw.enum.length > 0 && raw.enum.every((v) => v === null)) {
    return true;
  }
  return false;
}

function isEmptyDshFieldMeta(meta: DshFieldMeta): boolean {
  return (
    !meta.type &&
    meta.const === undefined &&
    !(meta.enum && meta.enum.length > 0) &&
    !(meta.union && meta.union.length > 0) &&
    !meta.properties &&
    !meta.items &&
    !meta.additionalProperties
  );
}

function isLiteralDshFieldMeta(meta: DshFieldMeta): boolean {
  if (meta.properties || meta.items || meta.additionalProperties) return false;
  if (meta.union && meta.union.length > 0) return false;
  return meta.const !== undefined || (meta.enum !== undefined && meta.enum.length > 0);
}

function literalDshFieldMetaValues(meta: DshFieldMeta): unknown[] {
  if (meta.const !== undefined) return [meta.const];
  return meta.enum ? meta.enum.slice() : [];
}

function dedupeDshFieldValues(values: unknown[]): unknown[] {
  const out: unknown[] = [];
  const seen = new Set<string>();
  for (const value of values) {
    let key: string;
    try {
      key = JSON.stringify(value);
    } catch {
      key = String(value);
    }
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(value);
  }
  return out;
}

/** Merge a single normalized anyOf/oneOf branch into the parent metadata.
 * The DSH dump wraps every field in a nullable/loader-expression anyOf, so
 * the branch carries enum/union/properties/items/default metadata that must
 * survive the unwrap. The parent node's own description/default/etc. win. */
function mergeDshSingleBranch(target: DshFieldMeta, branch: DshFieldMeta): void {
  if (!target.type && branch.type) target.type = branch.type;
  if (target.const === undefined && branch.const !== undefined) target.const = branch.const;
  if (!target.enum && branch.enum) target.enum = branch.enum.slice();
  if (!target.union && branch.union) target.union = branch.union;
  if (!target.properties && branch.properties) target.properties = branch.properties;
  if (!target.items && branch.items) target.items = branch.items;
  if (!target.additionalProperties && branch.additionalProperties) {
    target.additionalProperties = branch.additionalProperties;
  }
  if (!target.description && branch.description) target.description = branch.description;
  if (!target.pattern && branch.pattern) target.pattern = branch.pattern;
  if (target.default === undefined && branch.default !== undefined) {
    target.default = branch.default;
  }
  if (target.minimum === undefined && branch.minimum !== undefined) {
    target.minimum = branch.minimum;
  }
  if (target.maximum === undefined && branch.maximum !== undefined) {
    target.maximum = branch.maximum;
  }
  if (target.exclusiveMinimum === undefined && branch.exclusiveMinimum !== undefined) {
    target.exclusiveMinimum = branch.exclusiveMinimum;
  }
  if (target.exclusiveMaximum === undefined && branch.exclusiveMaximum !== undefined) {
    target.exclusiveMaximum = branch.exclusiveMaximum;
  }
  if (branch.nullable) target.nullable = true;
  if (branch.required) target.required = true;
}

function normalizeRequiredArray(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((v): v is string => typeof v === "string");
}

/** Normalize a controller field_meta node or a plugin configSchema node into
 * one recursive shape. Accepts both JSON-Schema spellings (anyOf/oneOf,
 * `type: ["string","null"]`, `required: [...]`) and the controller's compact
 * field_meta (`union`, `required: true`, `nullable`). */
export function normalizeDshFieldMeta(raw: unknown): DshFieldMeta | undefined {
  if (!isRecord(raw)) return undefined;
  // `$ref` escape branches (DSH's loaderExpression) carry no plain config
  // metadata; the controller ignores them too instead of rendering them.
  if (typeof raw.$ref === "string") return undefined;
  const meta: DshFieldMeta = {};
  if (typeof raw.title === "string" && raw.title) meta.title = raw.title;

  if (typeof raw.type === "string") {
    if (raw.type !== "null") meta.type = raw.type;
  } else if (Array.isArray(raw.type)) {
    const nonNull = raw.type.filter((t): t is string => typeof t === "string" && t !== "null");
    if (nonNull.length > 0) meta.type = nonNull[0];
    if (raw.type.some((t) => t === "null")) meta.nullable = true;
  }
  if ("const" in raw) meta.const = raw.const;

  if (Array.isArray(raw.enum)) {
    const values = raw.enum ?? [];
    const hasNull = values.some((v) => v === null);
    const filtered = values.filter((v) => v !== null);
    if (hasNull) meta.nullable = true;
    if (filtered.length > 0) meta.enum = filtered.slice();
  }

  if (raw.nullable === true) meta.nullable = true;
  if (raw.required === true) meta.required = true;

  const minimum = finiteNumber(raw.minimum) ?? finiteNumber(raw.min);
  const maximum = finiteNumber(raw.maximum) ?? finiteNumber(raw.max);
  const exclusiveMinimum =
    finiteNumber(raw.exclusiveMinimum) ?? finiteNumber(raw.exclusiveMin);
  const exclusiveMaximum =
    finiteNumber(raw.exclusiveMaximum) ?? finiteNumber(raw.exclusiveMax);
  if (minimum !== undefined) meta.minimum = minimum;
  if (maximum !== undefined) meta.maximum = maximum;
  if (exclusiveMinimum !== undefined) meta.exclusiveMinimum = exclusiveMinimum;
  if (exclusiveMaximum !== undefined) meta.exclusiveMaximum = exclusiveMaximum;
  if (typeof raw.pattern === "string" && raw.pattern) meta.pattern = raw.pattern;
  if (typeof raw.description === "string" && raw.description) {
    meta.description = raw.description;
  }
  if ("default" in raw) meta.default = raw.default;

  if (isRecord(raw.properties)) {
    const requiredNames = new Set(normalizeRequiredArray(raw.required));
    const properties: Record<string, DshFieldMeta> = {};
    for (const [name, childRaw] of Object.entries(raw.properties)) {
      const child = normalizeDshFieldMeta(childRaw);
      if (!child) continue;
      if (requiredNames.has(name)) child.required = true;
      properties[name] = child;
    }
    if (Object.keys(properties).length > 0) meta.properties = properties;
  }

  if (isRecord(raw.items)) {
    const items = normalizeDshFieldMeta(raw.items);
    if (items) meta.items = items;
  } else if (Array.isArray(raw.items) && raw.items.length > 0) {
    const items = normalizeDshFieldMeta(raw.items[0]);
    if (items) meta.items = items;
  }

  if (isRecord(raw.additionalProperties)) {
    const additional = normalizeDshFieldMeta(raw.additionalProperties);
    if (additional) meta.additionalProperties = additional;
  }

  if (Array.isArray(raw.union)) {
    const branches = (raw.union as unknown[])
      .map((branch) => normalizeDshFieldMeta(branch))
      .filter((branch): branch is DshFieldMeta => branch !== undefined);
    if (branches.length > 0) meta.union = branches;
  } else {
    const rawBranches = Array.isArray(raw.anyOf)
      ? raw.anyOf
      : Array.isArray(raw.oneOf)
        ? raw.oneOf
        : null;
    if (rawBranches) {
      const branches: DshFieldMeta[] = [];
      for (const branchRaw of rawBranches) {
        if (isRecord(branchRaw) && typeof branchRaw.$ref === "string") continue;
        if (isNullOnlySchema(branchRaw)) {
          meta.nullable = true;
          continue;
        }
        const branch = normalizeDshFieldMeta(branchRaw);
        if (branch && !isEmptyDshFieldMeta(branch)) branches.push(branch);
      }
      if (branches.length > 1) {
        // DSH encodes plain enums as anyOf of const branches; collapse those
        // to one enum so the editor renders a Select instead of a union of
        // single-value choices. Mixed unions keep their branches.
        if (branches.some((branch) => branch.nullable)) meta.nullable = true;
        if (branches.every(isLiteralDshFieldMeta)) {
          const values = dedupeDshFieldValues(
            branches.flatMap(literalDshFieldMetaValues),
          );
          if (values.length > 0) meta.enum = values;
        } else {
          meta.union = branches;
        }
      } else if (branches.length === 1) {
        mergeDshSingleBranch(meta, branches[0]);
      }
      if (branches.length > 0) {
        const first = branches[0];
        if (meta.default === undefined && first.default !== undefined) {
          meta.default = first.default;
        }
        if (!meta.description && first.description) meta.description = first.description;
        if (!meta.pattern && first.pattern) meta.pattern = first.pattern;
      }
    }
  }
  return meta;
}

/** Resolve one entry field's metadata: controller `field_meta` when present,
 * otherwise the legacy `types`/`defaults`/`required` maps. Never invents
 * field lists or per-field enum values. */
export function dshEntryFieldMeta(
  entry: DshEntryMetaSource,
  field: string,
): DshFieldMeta {
  const raw = entry.field_meta?.[field];
  const meta = raw ? normalizeDshFieldMeta(raw) ?? {} : {};
  if (!meta.type) {
    const legacyType = entry.types?.[field];
    if (legacyType) meta.type = legacyType;
  }
  if (
    meta.default === undefined &&
    entry.defaults &&
    Object.prototype.hasOwnProperty.call(entry.defaults, field)
  ) {
    meta.default = entry.defaults[field];
  }
  if (entry.enums && Object.prototype.hasOwnProperty.call(entry.enums, field)) {
    const rawValues = entry.enums[field];
    if (Array.isArray(rawValues) && rawValues.length > 0) {
      const hasNull = rawValues.some((value) => value === null);
      const values = rawValues.filter((value) => value !== null);
      if (hasNull) meta.nullable = true;
      if (meta.enum === undefined && meta.const === undefined && values.length > 0) {
        meta.enum = values.slice();
      }
    }
  }
  if (!meta.description && entry.descriptions && entry.descriptions[field]) {
    meta.description = entry.descriptions[field];
  }
  if (entry.required?.includes(field)) meta.required = true;
  return meta;
}

/** Plugin manifest configSchema -> same field shapes the entry editor uses. */
export function dshPluginConfigFields(schema: unknown): DshNamedField[] | null {
  const root = normalizeDshFieldMeta(schema);
  if (!root?.properties) return null;
  return Object.entries(root.properties).map(([name, meta]) => ({
    name,
    label: meta.title || name,
    meta,
  }));
}

export function dshValueLabel(value: unknown): string {
  if (value === undefined) return "undefined";
  let raw: string;
  try {
    raw = JSON.stringify(value) ?? String(value);
  } catch {
    raw = String(value);
  }
  return raw.length > 120 ? raw.slice(0, 120) + "…" : raw;
}

export function dshOptionLabel(value: unknown): string {
  return typeof value === "string" ? value : dshValueLabel(value);
}

export function dshFieldBoundsLabel(meta: DshFieldMeta): string {
  const parts: string[] = [];
  if (meta.minimum !== undefined) parts.push(`>= ${meta.minimum}`);
  if (meta.maximum !== undefined) parts.push(`<= ${meta.maximum}`);
  if (meta.exclusiveMinimum !== undefined) parts.push(`> ${meta.exclusiveMinimum}`);
  if (meta.exclusiveMaximum !== undefined) parts.push(`< ${meta.exclusiveMaximum}`);
  return parts.join(", ");
}

export function dshFieldMetaSummary(meta: DshFieldMeta): string {
  if (meta.const !== undefined) return dshValueLabel(meta.const);
  if (meta.enum && meta.enum.length > 0) return dshValueLabel(meta.enum);
  if (meta.union && meta.union.length > 0) {
    return meta.union.map((branch) => dshFieldMetaSummary(branch)).join(" | ");
  }
  if (meta.type) {
    const bounds = dshFieldBoundsLabel(meta);
    return bounds ? `${meta.type} (${bounds})` : meta.type;
  }
  if (meta.properties) return "object";
  if (meta.items) return "array";
  return "value";
}

function literalValues(meta: DshFieldMeta): unknown[] | null {
  if (meta.const !== undefined) return [meta.const];
  if (meta.enum && meta.enum.length > 0) return meta.enum.slice();
  return null;
}

function unionModes(branches: DshFieldMeta[]): DshUnionMode[] | null {
  const modes: DshUnionMode[] = [];
  for (const branch of branches) {
    if (branch.union && branch.union.length > 0) {
      const nested = unionModes(branch.union);
      if (!nested) return null;
      modes.push(...nested);
      continue;
    }
    if (branch.const !== undefined) {
      modes.push({
        kind: "literal",
        label: dshOptionLabel(branch.const),
        meta: branch,
        value: branch.const,
      });
      continue;
    }
    if (branch.enum && branch.enum.length > 0) {
      for (const value of branch.enum) {
        modes.push({
          kind: "literal",
          label: dshOptionLabel(value),
          meta: branch,
          value,
        });
      }
      continue;
    }
    if (branch.type === "boolean") {
      modes.push({ kind: "boolean", label: "boolean", meta: branch });
      continue;
    }
    if (branch.type === "integer" || branch.type === "number") {
      modes.push({ kind: "number", label: branch.type, meta: branch });
      continue;
    }
    if (branch.type === "string") {
      modes.push({ kind: "string", label: "string", meta: branch });
      continue;
    }
    if (
      branch.type === "array" ||
      branch.type === "object" ||
      branch.properties ||
      branch.items ||
      branch.additionalProperties
    ) {
      return null;
    }
    return null;
  }
  return modes.length >= 2 ? modes : null;
}

/** Decide the control for one field from its metadata. Legacy metadata without
 * field_meta still gets the type-based control (text/switch/number/JSON). */
export function dshFieldControl(meta: DshFieldMeta): DshFieldControl {
  const nullable = meta.nullable === true;
  if (meta.union && meta.union.length > 0) {
    const modes = unionModes(meta.union);
    if (modes) return { kind: "union", nullable, modes };
    return { kind: "json", nullable };
  }
  const literals = literalValues(meta);
  if (literals && literals.length > 0) {
    return {
      kind: "select",
      nullable,
      options: literals.map((value) => ({ value, label: dshOptionLabel(value) })),
    };
  }
  if (meta.type === "boolean") return { kind: "boolean", nullable };
  if (meta.type === "integer" || meta.type === "number") {
    return {
      kind: "number",
      nullable,
      integer: meta.type === "integer",
      minimum: meta.minimum,
      maximum: meta.maximum,
      exclusiveMinimum: meta.exclusiveMinimum,
      exclusiveMaximum: meta.exclusiveMaximum,
    };
  }
  if (meta.type === "string") return { kind: "string", nullable };
  if (
    meta.type === "array" ||
    meta.type === "object" ||
    meta.properties ||
    meta.items ||
    meta.additionalProperties
  ) {
    return { kind: "json", nullable };
  }
  // Missing type = legacy/unknown metadata; a text input is the safest
  // fallback (previously this fell into the JSON editor).
  if (!meta.type) return { kind: "string", nullable };
  return { kind: "json", nullable };
}

export function dshFieldUsesJson(meta: DshFieldMeta): boolean {
  return dshFieldControl(meta).kind === "json";
}

export function dshFieldTypeSummary(meta: DshFieldMeta): string {
  return dshFieldMetaSummary(meta);
}

/** Nested enum/description hints shown under object/array JSON editors. */
export function dshFieldNestedHints(meta: DshFieldMeta, maxDepth = 3): string[] {
  const lines: string[] = [];
  const walk = (node: DshFieldMeta, prefix: string, depth: number): void => {
    if (depth > maxDepth || lines.length >= 40) return;
    if (node.properties) {
      for (const [name, child] of Object.entries(node.properties)) {
        if (lines.length >= 40) return;
        const parts = [`${prefix}${name}: ${dshFieldMetaSummary(child)}`];
        if (child.required) parts.push("required");
        if (child.description) parts.push(child.description);
        lines.push(parts.join(" — "));
        walk(child, `${prefix}  `, depth + 1);
      }
    }
    if (node.items) {
      const parts = [`${prefix}items: ${dshFieldMetaSummary(node.items)}`];
      if (node.items.description) parts.push(node.items.description);
      lines.push(parts.join(" — "));
      walk(node.items, `${prefix}  `, depth + 1);
    }
    if (node.additionalProperties) {
      lines.push(
        `${prefix}additionalProperties: ${dshFieldMetaSummary(node.additionalProperties)}`,
      );
      walk(node.additionalProperties, `${prefix}  `, depth + 1);
    }
  };
  walk(meta, "", 0);
  return lines;
}

function jsonEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a === "number" && typeof b === "number") return a === b;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) {
    return false;
  }
  try {
    return JSON.stringify(a) === JSON.stringify(b);
  } catch {
    return false;
  }
}

function valueTypeName(value: unknown): string {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  if (isRecord(value)) return "object";
  if (typeof value === "number") return "number";
  return typeof value;
}

function valueMatchesType(value: unknown, want: string): boolean {
  switch (want) {
    case "string":
      return typeof value === "string";
    case "boolean":
      return typeof value === "boolean";
    case "integer":
      return typeof value === "number" && Number.isFinite(value) && Math.trunc(value) === value;
    case "number":
      return typeof value === "number" && Number.isFinite(value);
    case "array":
      return Array.isArray(value);
    case "object":
      return isRecord(value);
    default:
      return true;
  }
}

function joinPath(path: string, name: string): string {
  return path ? `${path}.${name}` : name;
}

function fail(path: string, reason: string): DshFieldValidationResult {
  return { ok: false, path, reason };
}

/** Validate one value against field metadata. Mirrors the controller's 422
 * checks (nullable, union, enum, const, type, bounds, nested object/array,
 * nested required). Patterns are displayed but not enforced, matching the
 * controller which exposes pattern without rejecting on it. */
export function validateDshFieldValue(
  value: unknown,
  meta: DshFieldMeta,
  path: string,
): DshFieldValidationResult {
  if (value === null) {
    return meta.nullable ? { ok: true } : fail(path, "null is not allowed (field is not nullable)");
  }
  if (meta.union && meta.union.length > 0) {
    const summaries: string[] = [];
    for (const branch of meta.union) {
      const result = validateDshFieldValue(value, branch, path);
      if (result.ok) return { ok: true };
      summaries.push(dshFieldMetaSummary(branch));
    }
    return fail(
      path,
      `value ${dshValueLabel(value)} does not match any allowed form: ${summaries.join(" | ")}`,
    );
  }
  if (meta.enum && meta.enum.length > 0) {
    if (!meta.enum.some((candidate) => jsonEqual(value, candidate))) {
      return fail(
        path,
        `value ${dshValueLabel(value)} must be one of ${dshValueLabel(meta.enum)}`,
      );
    }
  }
  if (meta.const !== undefined && !jsonEqual(value, meta.const)) {
    return fail(path, `value ${dshValueLabel(value)} must be ${dshValueLabel(meta.const)}`);
  }
  if (meta.type && !valueMatchesType(value, meta.type)) {
    return fail(path, `expected ${meta.type}, got ${valueTypeName(value)}`);
  }
  if (typeof value === "number") {
    if (meta.minimum !== undefined && value < meta.minimum) {
      return fail(path, `value ${dshValueLabel(value)} must be >= ${meta.minimum}`);
    }
    if (meta.maximum !== undefined && value > meta.maximum) {
      return fail(path, `value ${dshValueLabel(value)} must be <= ${meta.maximum}`);
    }
    if (meta.exclusiveMinimum !== undefined && value <= meta.exclusiveMinimum) {
      return fail(path, `value ${dshValueLabel(value)} must be > ${meta.exclusiveMinimum}`);
    }
    if (meta.exclusiveMaximum !== undefined && value >= meta.exclusiveMaximum) {
      return fail(path, `value ${dshValueLabel(value)} must be < ${meta.exclusiveMaximum}`);
    }
  }
  if (isRecord(value)) {
    if (meta.properties) {
      for (const name of Object.keys(meta.properties)) {
        const child = meta.properties[name];
        if (!child) continue;
        const present = Object.prototype.hasOwnProperty.call(value, name);
        if (!present) {
          if (child.required) return fail(joinPath(path, name), "required field is missing");
          continue;
        }
        const result = validateDshFieldValue(value[name], child, joinPath(path, name));
        if (!result.ok) return result;
      }
    }
    if (meta.additionalProperties) {
      for (const name of Object.keys(value)) {
        if (meta.properties && Object.prototype.hasOwnProperty.call(meta.properties, name)) {
          continue;
        }
        const result = validateDshFieldValue(
          value[name],
          meta.additionalProperties,
          joinPath(path, name),
        );
        if (!result.ok) return result;
      }
    }
  }
  if (Array.isArray(value) && meta.items) {
    for (let index = 0; index < value.length; index += 1) {
      const result = validateDshFieldValue(value[index], meta.items, `${path}[${index}]`);
      if (!result.ok) return result;
    }
  }
  return { ok: true };
}

function makeFieldError(path: string, reason: string): DshFieldValidationError {
  const field = path.split(/[.[]/)[0] || path;
  return { field, path, reason, message: `field ${path}: ${reason}` };
}

export function dshFieldErrorMessage(error: { path: string; reason: string }): string {
  return `field ${error.path}: ${error.reason}`;
}

/** Validate a complete entry config (fields present, required fields, and
 * each field value). Used by both the entry form and the JSON editor before
 * submitting; the controller remains the final authority. */
export function dshEntryValidationErrors(
  entry: DshEntryMetaSource,
  config: Record<string, unknown>,
): DshFieldValidationError[] {
  const errors: DshFieldValidationError[] = [];
  const fields = entry.fields ?? [];
  const fieldSet = new Set(fields);
  for (const key of Object.keys(config)) {
    if (!fieldSet.has(key)) {
      errors.push(
        makeFieldError(key, `unknown field for entry ${entry.id ?? ""}: ${key}`),
      );
    }
  }
  for (const field of fields) {
    const meta = dshEntryFieldMeta(entry, field);
    const present = Object.prototype.hasOwnProperty.call(config, field);
    if (!present) {
      if (meta.required) {
        errors.push(makeFieldError(field, "required field is missing"));
      }
      continue;
    }
    const result = validateDshFieldValue(config[field], meta, field);
    if (!result.ok) errors.push(makeFieldError(result.path, result.reason));
  }
  return errors;
}

/** Validate a plugin configSchema object against a config object. */
export function dshPluginConfigValidationErrors(
  schema: unknown,
  config: Record<string, unknown>,
): DshFieldValidationError[] {
  const root = normalizeDshFieldMeta(schema);
  if (!root) return [];
  const result = validateDshFieldValue(config, root, "");
  if (result.ok) return [];
  return [makeFieldError(result.path, result.reason)];
}

/** Which union mode corresponds to the current value? -1 = new/unset. */
export function dshUnionModeIndex(modes: DshUnionMode[], value: unknown): number {
  if (value === undefined || value === null) return -1;
  for (let index = 0; index < modes.length; index += 1) {
    const mode = modes[index];
    if (mode.kind === "literal" && jsonEqual(value, mode.value)) return index;
  }
  for (let index = 0; index < modes.length; index += 1) {
    const mode = modes[index];
    if (mode.kind === "number" && typeof value === "number") return index;
    if (mode.kind === "boolean" && typeof value === "boolean") return index;
    if (mode.kind === "string" && typeof value === "string") return index;
  }
  return -1;
}

/** Default union mode when the field is unset: prefer the branch matching the
 * controller's top-level type, otherwise the first branch. */
export function dshUnionDefaultMode(
  modes: DshUnionMode[],
  preferredType?: string,
): number {
  if (preferredType === "integer" || preferredType === "number") {
    const index = modes.findIndex((mode) => mode.kind === "number");
    if (index >= 0) return index;
  }
  if (preferredType === "boolean") {
    const index = modes.findIndex((mode) => mode.kind === "boolean");
    if (index >= 0) return index;
  }
  if (preferredType === "string") {
    const index = modes.findIndex((mode) => mode.kind === "string");
    if (index >= 0) return index;
  }
  return 0;
}

/** Seed value when switching to a union mode (keeps the mode stable when the
 * previous value belonged to another branch). */
export function dshUnionModeInitialValue(mode: DshUnionMode, previous?: unknown): unknown {
  if (mode.kind === "literal") return mode.value;
  if (mode.kind === "boolean") {
    if (typeof previous === "boolean") return previous;
    return typeof mode.meta.default === "boolean" ? mode.meta.default : false;
  }
  if (mode.kind === "string") {
    if (typeof previous === "string") return previous;
    return typeof mode.meta.default === "string" ? mode.meta.default : "";
  }
  if (typeof previous === "number" && Number.isFinite(previous)) return previous;
  if (typeof mode.meta.default === "number") return mode.meta.default;
  if (mode.meta.minimum !== undefined) return mode.meta.minimum;
  if (mode.meta.exclusiveMinimum !== undefined) return mode.meta.exclusiveMinimum + 1;
  return 0;
}

/** JSON text for a field value (object/array JSON editors). */
export function dshJsonText(value: unknown): string {
  if (value === undefined) return "";
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return "";
  }
}
