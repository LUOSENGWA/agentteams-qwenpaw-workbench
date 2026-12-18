// DSH dynamic entry catalog — pure grouping/filter/search/counting helpers.
//
// The controller's dsh-config-surface returns every entry the worker's dump
// knows about (schemaful writable entries plus protected/non-writable and
// schemaless ones). The workbench must make the whole plugin-provided
// surface discoverable without inventing controls: group by the providing
// plugin (`entry.name`), search across plugin / entry / fields / descriptions,
// filter writable vs read-only, and report honest counts.
import type { WorkerDshEntrySurfaceEntry } from "../api/domains/worker";
import { dshEntryHasPatch } from "./dshEntryDraft.ts";

export type DshEntryCatalogFilter = "all" | "writable" | "readonly";

export interface DshEntryCatalogCounts {
  total: number;
  /** Entries with a schema (status "schema", or writable entries whose old
   *  controller omitted status). */
  schemaful: number;
  writable: number;
  /** Schemaful entries the controller does not expose for writing (protected
   *  infrastructure/credential entries or entries without plain-typed fields). */
  readonlySchemaful: number;
  /** Entries without a schema (absent/partial status etc.). */
  noSchema: number;
  patched: number;
}

export interface DshEntryCatalogGroup {
  plugin: string;
  displayName: string;
  entries: WorkerDshEntrySurfaceEntry[];
  /** Stats over the whole group (before the current filter/search). */
  total: number;
  writable: number;
  readonly: number;
  schemaful: number;
  patched: number;
}

export interface DshEntryCatalogResult {
  groups: DshEntryCatalogGroup[];
  counts: DshEntryCatalogCounts;
  /** Visible entry count after filter/search. */
  matched: number;
  total: number;
}

export type DshEntryReadonlyReason = "writable" | "no-schema" | "protected-or-untyped";

function textOf(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function capitalize(value: string): string {
  if (!value) return value;
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function splitWords(value: string): string[] {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_\-.]+/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

/** Human-readable label for a schema field name (not a schema assertion; only
 * used when neither curated metadata nor a schema description gives a label). */
export function dshFieldDisplayName(field: string): string {
  const words = splitWords(field);
  if (words.length === 0) return field;
  return words
    .map((word, index) => {
      if (index === 0) return capitalize(word);
      return word.toLowerCase();
    })
    .join(" ");
}

/** Human-readable label for a providing plugin package
 * (`@deepseek-ai/dsh-agent-loop` → "Agent loop"). */
export function dshPluginDisplayName(name: string): string {
  let base = name.trim();
  if (!base) return "";
  if (base.startsWith("@")) {
    const parts = base.split("/");
    base = parts.length >= 2 ? parts[1] : base.slice(1);
  } else {
    base = base.split("/")[0];
  }
  base = base.replace(/^dsh-/, "").replace(/^cordis-plugin-/, "");
  const words = splitWords(base);
  if (words.length === 0) return "";
  return words
    .map((word, index) => (index === 0 ? capitalize(word) : word.toLowerCase()))
    .join(" ");
}

/** Human-readable fallback label for an entry id (curated metadata wins when
 * present; this only avoids showing a raw slug everywhere else). */
export function dshEntryDisplayName(entry: WorkerDshEntrySurfaceEntry): string {
  const id = textOf(entry.id);
  if (!id) return "";
  return dshFieldDisplayName(id);
}

/** Model/provider entries are owned by the unified Worker ModelPicker. They
 * remain in the raw profile patch (the controller must not hide them from the
 * worker), but the dynamic catalog must not offer a second raw model form. */
export function dshEntryIsModelManaged(entry: WorkerDshEntrySurfaceEntry): boolean {
  const id = textOf(entry.id);
  if (!id) return false;
  if (id.startsWith("llm-")) return true;
  return (
    id === "agent-default-model" ||
    id === "session-title-llm" ||
    id === "session-title-llm"
  );
}

export function dshEntryIsSchemaful(entry: WorkerDshEntrySurfaceEntry): boolean {
  if (entry.writable === true) return true;
  return textOf(entry.status) === "schema";
}

export function dshEntryReadonlyReason(
  entry: WorkerDshEntrySurfaceEntry,
): DshEntryReadonlyReason {
  if (entry.writable === true) return "writable";
  return dshEntryIsSchemaful(entry) ? "protected-or-untyped" : "no-schema";
}

function stringifyValue(value: unknown): string {
  try {
    return JSON.stringify(value) ?? "";
  } catch {
    return "";
  }
}

/** Searchable text for an entry: id, providing plugin, status, fields,
 * defaults, enum choices and descriptions. */
export function dshEntrySearchText(entry: WorkerDshEntrySurfaceEntry): string {
  const parts: string[] = [
    textOf(entry.id),
    textOf(entry.name),
    textOf(entry.status),
    textOf(entry.applies),
    ...(entry.fields ?? []),
    ...Object.keys(entry.defaults ?? {}),
    ...Object.values(entry.defaults ?? {}).map(stringifyValue),
    ...Object.values(entry.enums ?? {}).map(stringifyValue),
    ...Object.entries(entry.descriptions ?? {}).flatMap(([field, text]) => [field, text]),
    ...Object.entries(entry.field_meta ?? {}).flatMap(([field, meta]) => [
      field,
      meta.description ?? "",
    ]),
  ];
  return parts.join(" ").toLowerCase();
}

export function dshEntryCatalogCounts(
  entries: WorkerDshEntrySurfaceEntry[],
  patchLayer?: unknown[],
): DshEntryCatalogCounts {
  const out: DshEntryCatalogCounts = {
    total: 0,
    schemaful: 0,
    writable: 0,
    readonlySchemaful: 0,
    noSchema: 0,
    patched: 0,
  };
  for (const entry of entries ?? []) {
    out.total += 1;
    const schemaful = dshEntryIsSchemaful(entry);
    if (schemaful) out.schemaful += 1;
    if (entry.writable === true) out.writable += 1;
    else if (schemaful) out.readonlySchemaful += 1;
    if (!schemaful) out.noSchema += 1;
    if (dshEntryHasPatch(entry, patchLayer)) out.patched += 1;
  }
  return out;
}

const EMPTY_COUNTS: DshEntryCatalogCounts = {
  total: 0,
  schemaful: 0,
  writable: 0,
  readonlySchemaful: 0,
  noSchema: 0,
  patched: 0,
};

export interface DshEntryCatalogOptions {
  query?: string;
  filter?: DshEntryCatalogFilter;
  patchLayer?: unknown[];
}

function compareEntries(
  a: WorkerDshEntrySurfaceEntry,
  b: WorkerDshEntrySurfaceEntry,
): number {
  const left = textOf(a.id);
  const right = textOf(b.id);
  return left < right ? -1 : left > right ? 1 : 0;
}

/** Build the grouped/filtered catalog. Counts always cover the full inventory;
 *  `matched` reports how many entries survive the current filter/search. */
export function buildDshEntryCatalog(
  entries: WorkerDshEntrySurfaceEntry[],
  options: DshEntryCatalogOptions = {},
): DshEntryCatalogResult {
  const list = Array.isArray(entries) ? entries : [];
  if (list.length === 0) {
    return { groups: [], counts: EMPTY_COUNTS, matched: 0, total: 0 };
  }
  const patchLayer = options.patchLayer;
  const counts = dshEntryCatalogCounts(list, patchLayer);
  const query = (options.query ?? "").trim().toLowerCase();
  const filter = options.filter ?? "all";

  const byPlugin = new Map<string, WorkerDshEntrySurfaceEntry[]>();
  for (const entry of list) {
    const plugin = textOf(entry.name);
    const bucket = byPlugin.get(plugin);
    if (bucket) bucket.push(entry);
    else byPlugin.set(plugin, [entry]);
  }

  const allGroups: DshEntryCatalogGroup[] = [];
  for (const [plugin, pluginEntries] of byPlugin.entries()) {
    const sorted = [...pluginEntries].sort(compareEntries);
    const displayName = dshPluginDisplayName(plugin);
    const visible = sorted.filter((entry) => {
      if (filter === "writable" && entry.writable !== true) return false;
      if (filter === "readonly" && entry.writable === true) return false;
      if (!query) return true;
      if (dshEntrySearchText(entry).includes(query)) return true;
      if (plugin.toLowerCase().includes(query)) return true;
      return displayName.toLowerCase().includes(query);
    });
    if (visible.length === 0) continue;
    allGroups.push({
      plugin,
      displayName,
      entries: visible,
      total: sorted.length,
      writable: sorted.filter((entry) => entry.writable === true).length,
      readonly: sorted.filter((entry) => entry.writable !== true).length,
      schemaful: sorted.filter(dshEntryIsSchemaful).length,
      patched: sorted.filter((entry) => dshEntryHasPatch(entry, patchLayer)).length,
    });
  }

  // Writable-bearing plugin groups first, then stable alphabetical plugin order.
  allGroups.sort((a, b) => {
    if (a.writable !== b.writable) return b.writable - a.writable;
    return a.plugin < b.plugin ? -1 : a.plugin > b.plugin ? 1 : 0;
  });
  const matched = allGroups.reduce((sum, group) => sum + group.entries.length, 0);
  return { groups: allGroups, counts, matched, total: list.length };
}
