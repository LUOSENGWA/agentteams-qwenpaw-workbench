// DSH entry-config draft helpers — shared by the structured feature form and
// the native-entry editor. Field controls and validation live in
// ./dshFieldSchema.ts; this module only maps draft values to/from entry
// config (defaults, explicit null, JSON fields, and "unset" semantics).
import type { WorkerDshEntrySurfaceEntry } from "../api/domains/worker";
import {
  dshEntryFieldMeta,
  dshFieldControl,
  dshFieldUsesJson,
  type DshFieldMeta,
} from "./dshFieldSchema.ts";

export interface DshEntryDraft {
  values: Record<string, unknown>;
  json: Record<string, string>;
}

type DshFieldReadResult =
  | { ok: true; value: unknown }
  | { ok: false; field: string };

export function dshFieldType(
  entry: WorkerDshEntrySurfaceEntry,
  field: string,
): string {
  return (entry.types ?? {})[field] ?? "";
}

/** Loader patch 中该 entry 的当前 config（没有 patch 条目 → {}）。 */
export function dshEntryCurrentConfig(
  entry: WorkerDshEntrySurfaceEntry,
  patchLayer: unknown[] | undefined,
): Record<string, unknown> {
  const patch = (patchLayer ?? []).find(
    (p): p is { id?: string; config?: Record<string, unknown> } =>
      p != null &&
      typeof p === "object" &&
      (p as { id?: string }).id === entry.id,
  );
  return patch &&
    patch.config &&
    typeof patch.config === "object" &&
    !Array.isArray(patch.config)
    ? patch.config
    : {};
}

/** Whether the profile patch layer currently carries an entry for this id
 * (even an empty config block is an explicit patch). */
export function dshEntryHasPatch(
  entry: WorkerDshEntrySurfaceEntry,
  patchLayer: unknown[] | undefined,
): boolean {
  const id = typeof entry.id === "string" ? entry.id : "";
  if (!id) return false;
  return (patchLayer ?? []).some(
    (p) =>
      p != null &&
      typeof p === "object" &&
      (p as { id?: string }).id === id,
  );
}

function usesJson(meta: DshFieldMeta): boolean {
  return dshFieldUsesJson(meta);
}

/** 建立字段草稿：loader patch 现值优先，否则用 dump schema 默认值。 */
export function buildDshEntryDraft(
  entry: WorkerDshEntrySurfaceEntry,
  current: Record<string, unknown>,
): DshEntryDraft {
  const defaults = (entry.defaults ?? {}) as Record<string, unknown>;
  const values: Record<string, unknown> = {};
  const json: Record<string, string> = {};
  for (const field of entry.fields ?? []) {
    const meta = dshEntryFieldMeta(entry, field);
    const control = dshFieldControl(meta);
    const initial = Object.prototype.hasOwnProperty.call(current, field)
      ? current[field]
      : defaults[field];
    if (usesJson(meta)) {
      json[field] =
        initial === undefined ? "" : JSON.stringify(initial, null, 2);
      continue;
    }
    if (initial === null) {
      values[field] = null;
      continue;
    }
    if (control.kind === "boolean") {
      values[field] = typeof initial === "boolean" ? initial : false;
    } else if (control.kind === "number") {
      values[field] =
        typeof initial === "number" && Number.isFinite(initial)
          ? initial
          : undefined;
    } else if (control.kind === "string") {
      values[field] = typeof initial === "string" ? initial : "";
    } else {
      // enums and scalar unions keep their literal/number/boolean values.
      values[field] = initial;
    }
  }
  return { values, json };
}

/** 草稿字段 → JS 值（空字符串 / 未填 = 未设置；其它类型按 JSON 解析）。 */
function readDshFieldValue(
  entry: WorkerDshEntrySurfaceEntry,
  field: string,
  draft: DshEntryDraft,
): DshFieldReadResult {
  const meta = dshEntryFieldMeta(entry, field);
  if (usesJson(meta)) {
    const raw = (draft.json[field] ?? "").trim();
    if (raw === "") return { ok: true, value: undefined };
    try {
      return { ok: true, value: JSON.parse(raw) };
    } catch {
      return { ok: false, field };
    }
  }
  const value = draft.values[field];
  if (value === undefined || value === null) {
    return { ok: true, value };
  }
  const control = dshFieldControl(meta);
  if (control.kind === "boolean") {
    return { ok: true, value: typeof value === "boolean" ? value : undefined };
  }
  if (control.kind === "number") {
    return {
      ok: true,
      value:
        typeof value === "number" && Number.isFinite(value) ? value : undefined,
    };
  }
  if (control.kind === "string") {
    return { ok: true, value: typeof value === "string" ? value : "" };
  }
  return { ok: true, value };
}

export function sameDshEntryValue(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (a === null || b === null || a === undefined || b === undefined) {
    return false;
  }
  if (typeof a !== "object" || typeof b !== "object") return false;
  try {
    return JSON.stringify(a) === JSON.stringify(b);
  } catch {
    return false;
  }
}

/** 解析 entry 的 JSON 编辑文本（必须是 JSON 对象）。 */
export function parseDshEntryConfigText(
  text: string,
): { ok: true; config: Record<string, unknown> } | { ok: false } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text || "{}");
  } catch {
    return { ok: false };
  }
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { ok: false };
  }
  return { ok: true, config: parsed as Record<string, unknown> };
}

/**
 * 过滤为 entry 暴露的 schema 字段：controller 只接受 entry.fields 内的 key，
 * 其它 key（旧 patch 里已隐藏的字段）会得到 422 unknown field。
 */
export function filterDshEntryFields(
  entry: WorkerDshEntrySurfaceEntry,
  config: Record<string, unknown>,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const field of entry.fields ?? []) {
    if (Object.prototype.hasOwnProperty.call(config, field)) {
      out[field] = config[field];
    }
  }
  return out;
}

/**
 * JSON 配置 → 表单草稿（JSON→Form 切换时保留编辑）。
 * 未出现的字段写成“未设置”（boolean/number/enum/union = undefined，
 * string = ""），这样保存时会删除该 key，而不是把它写成 schema 默认值。
 * 显式 null 保留为 null（nullable 字段的“使用默认值”语义）。
 */
export function dshEntryDraftFromConfig(
  entry: WorkerDshEntrySurfaceEntry,
  config: Record<string, unknown>,
): { ok: true; draft: DshEntryDraft } | { ok: false; field: string } {
  const draft: DshEntryDraft = { values: {}, json: {} };
  for (const field of entry.fields ?? []) {
    const meta = dshEntryFieldMeta(entry, field);
    const control = dshFieldControl(meta);
    const present =
      Object.prototype.hasOwnProperty.call(config, field) &&
      config[field] !== undefined;
    const raw = config[field];
    if (!present) {
      if (usesJson(meta)) draft.json[field] = "";
      else if (control.kind === "string") draft.values[field] = "";
      else draft.values[field] = undefined;
      continue;
    }
    if (raw === null) {
      if (usesJson(meta)) draft.json[field] = "null";
      else draft.values[field] = null;
      continue;
    }
    if (usesJson(meta)) {
      draft.json[field] = JSON.stringify(raw, null, 2);
      continue;
    }
    if (control.kind === "boolean") {
      if (typeof raw !== "boolean") return { ok: false, field };
      draft.values[field] = raw;
    } else if (control.kind === "number") {
      if (typeof raw !== "number" || !Number.isFinite(raw)) {
        return { ok: false, field };
      }
      draft.values[field] = raw;
    } else if (control.kind === "string") {
      if (typeof raw !== "string") return { ok: false, field };
      draft.values[field] = raw;
    } else {
      if (typeof raw === "object") return { ok: false, field };
      draft.values[field] = raw;
    }
  }
  return { ok: true, draft };
}

/**
 * 由草稿构建 loader patch config：只输出该 entry 暴露的 schema 字段（未知
 * key 会被 controller 以 422 拒绝，旧 patch 中的隐藏字段不再回传）；显式
 * null 保持原样，未改动的默认值不落盘；required 字段即使等于默认值也落盘，
 * 因为 controller 拒绝缺少 required 的整块 config。JSON 字段非法时返回字段名。
 */
export function buildDshEntryConfig(
  entry: WorkerDshEntrySurfaceEntry,
  draft: DshEntryDraft,
  initial: DshEntryDraft,
  current: Record<string, unknown>,
): { ok: true; config: Record<string, unknown> } | { ok: false; field: string } {
  const config: Record<string, unknown> = {};
  for (const field of entry.fields ?? []) {
    const meta = dshEntryFieldMeta(entry, field);
    const control = dshFieldControl(meta);
    const after = readDshFieldValue(entry, field, draft);
    if (!after.ok) return after;
    const before = readDshFieldValue(entry, field, initial);
    const empty =
      after.value === undefined ||
      (control.kind === "string" && after.value === "");
    const inCurrent = Object.prototype.hasOwnProperty.call(current, field);
    if (empty) continue;
    const required = meta.required === true;
    const changed =
      !before.ok || !sameDshEntryValue(after.value, before.value);
    if (inCurrent || changed || required) {
      config[field] = after.value;
    }
  }
  return { ok: true, config };
}
