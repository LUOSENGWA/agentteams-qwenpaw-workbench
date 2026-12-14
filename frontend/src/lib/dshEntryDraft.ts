// DSH entry-config draft helpers — shared by the structured feature form and
// the native-entry editor (type-driven field controls stay in the components).
import type { WorkerDshEntrySurfaceEntry } from "../api/domains/worker";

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

/** 建立字段草稿：loader patch 现值优先，否则用 dump schema 默认值。 */
export function buildDshEntryDraft(
  entry: WorkerDshEntrySurfaceEntry,
  current: Record<string, unknown>,
): DshEntryDraft {
  const defaults = (entry.defaults ?? {}) as Record<string, unknown>;
  const values: Record<string, unknown> = {};
  const json: Record<string, string> = {};
  for (const field of entry.fields ?? []) {
    const type = dshFieldType(entry, field);
    const initial = field in current ? current[field] : defaults[field];
    if (type === "boolean") values[field] = initial === true;
    else if (type === "integer" || type === "number")
      values[field] =
        typeof initial === "number" && Number.isFinite(initial)
          ? initial
          : undefined;
    else if (type === "string")
      values[field] = typeof initial === "string" ? initial : "";
    else
      json[field] =
        initial === undefined || initial === null
          ? ""
          : JSON.stringify(initial, null, 2);
  }
  return { values, json };
}

/** 草稿字段 → JS 值（空字符串 / 未填 = 未设置；其它类型按 JSON 解析）。 */
function readDshFieldValue(
  entry: WorkerDshEntrySurfaceEntry,
  field: string,
  draft: DshEntryDraft,
): DshFieldReadResult {
  const type = dshFieldType(entry, field);
  if (type === "boolean") {
    const v = draft.values[field];
    // undefined = 该字段未出现在 JSON 配置中（表单切换时保留“未设置”语义）。
    return { ok: true, value: typeof v === "boolean" ? v : undefined };
  }
  if (type === "integer" || type === "number") {
    const v = draft.values[field];
    return {
      ok: true,
      value: typeof v === "number" && Number.isFinite(v) ? v : undefined,
    };
  }
  if (type === "string") {
    const v = draft.values[field];
    return { ok: true, value: typeof v === "string" ? v : "" };
  }
  const raw = (draft.json[field] ?? "").trim();
  if (raw === "") return { ok: true, value: undefined };
  try {
    return { ok: true, value: JSON.parse(raw) };
  } catch {
    return { ok: false, field };
  }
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
 * 未出现的字段写成“未设置”（boolean/number = undefined，其余 = ""），
 * 这样保存时会删除该 key，而不是把它写成 schema 默认值。
 */
export function dshEntryDraftFromConfig(
  entry: WorkerDshEntrySurfaceEntry,
  config: Record<string, unknown>,
): { ok: true; draft: DshEntryDraft } | { ok: false; field: string } {
  const draft: DshEntryDraft = { values: {}, json: {} };
  for (const field of entry.fields ?? []) {
    const type = dshFieldType(entry, field);
    const present =
      Object.prototype.hasOwnProperty.call(config, field) &&
      config[field] !== undefined &&
      config[field] !== null;
    const raw = config[field];
    if (!present) {
      if (type === "boolean" || type === "integer" || type === "number") {
        draft.values[field] = undefined;
      } else if (type === "string") {
        draft.values[field] = "";
      } else {
        draft.json[field] = "";
      }
      continue;
    }
    if (type === "boolean") {
      if (typeof raw !== "boolean") return { ok: false, field };
      draft.values[field] = raw;
    } else if (type === "integer" || type === "number") {
      if (typeof raw !== "number" || !Number.isFinite(raw)) {
        return { ok: false, field };
      }
      draft.values[field] = raw;
    } else if (type === "string") {
      if (typeof raw !== "string") return { ok: false, field };
      draft.values[field] = raw;
    } else {
      draft.json[field] = JSON.stringify(raw, null, 2);
    }
  }
  return { ok: true, draft };
}

/**
 * 由草稿构建 loader patch config：只输出该 entry 暴露的 schema 字段（未知
 * key 会被 controller 以 422 拒绝，旧 patch 中的隐藏字段不再回传）；显式
 * null 保持原样，未改动的默认值不落盘。JSON 字段非法时返回字段名。
 */
export function buildDshEntryConfig(
  entry: WorkerDshEntrySurfaceEntry,
  draft: DshEntryDraft,
  initial: DshEntryDraft,
  current: Record<string, unknown>,
): { ok: true; config: Record<string, unknown> } | { ok: false; field: string } {
  const config: Record<string, unknown> = {};
  for (const field of entry.fields ?? []) {
    const after = readDshFieldValue(entry, field, draft);
    if (!after.ok) return after;
    const before = readDshFieldValue(entry, field, initial);
    const empty = after.value === undefined || after.value === "";
    const inCurrent = Object.prototype.hasOwnProperty.call(current, field);
    if (empty) {
      // 显式写入的 null（= 使用默认值）在表单未改动时保持原样。
      if (inCurrent && (current[field] === null || current[field] === undefined)) {
        config[field] = current[field];
        continue;
      }
      continue;
    }
    if (
      inCurrent ||
      !before.ok ||
      !sameDshEntryValue(after.value, before.value)
    ) {
      config[field] = after.value;
    }
  }
  return { ok: true, config };
}
