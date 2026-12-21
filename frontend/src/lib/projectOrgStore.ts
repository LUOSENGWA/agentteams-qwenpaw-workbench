// 项目组织面的唯一前端 store（Y-22）：
// - 一份文档 = 用户分组 + 项目分组分配 + 归档 + 排序模式 + 全局自定义序 + 组内序；
// - localStorage（旧键/组合缓存）只作初始值与离线缓存，远端 GET 为权威；
// - 写操作同步乐观更新并排队 PUT（单飞、If-Match 最新 ETag）；
// - 409 重新 GET 并进入 conflict（不静默覆盖），404/405 明确 local-only，
//   401/403 显式权限错误，网络失败标未同步；identity reset 清缓存并重拉。
// - 本模块可在 Node 直接 import（存储访问全部 try/catch；模块顶层不取宿主 React）。
import type * as ReactNS from "react";
import {
  fetchProjectOrgDocument,
  putProjectOrgDocument,
  projectOrgErrorKind,
  projectOrgErrorStatus,
  projectOrgErrorMessage,
  normalizeProjectOrgEtag,
  type ProjectGroupOrders,
  type ProjectOrgPutBody,
  type ProjectOrgSort,
} from "../api/domains/projectOrg.ts";
import { requestJson } from "../api/shared.ts";

export type ProjectSort = ProjectOrgSort;
export type { ProjectGroupOrders, ProjectOrgPutBody };

export interface ProjectGroup {
  id: string;
  name: string;
  pinned?: boolean;
}

export interface ProjectOrgState {
  groups: ProjectGroup[];
  projectGroup: Record<string, string>;
  archived: string[];
}

export interface ProjectOrgDocument {
  version: number;
  etag: string;
  groups: ProjectGroup[];
  assignments: Record<string, string>;
  archived: string[];
  sort: ProjectSort;
  custom_order: string[];
  group_orders: ProjectGroupOrders;
}

export type ProjectOrgSyncPhase =
  | "idle"
  | "loading"
  | "synced"
  | "saving"
  | "conflict"
  | "unsupported"
  | "permission"
  | "offline"
  | "error";

export interface ProjectOrgSyncState {
  phase: ProjectOrgSyncPhase;
  loaded: boolean;
  pending: boolean;
  hasLocalChanges: boolean;
  version: number;
  etag: string;
  remoteEtag: string;
  error: string;
  errorStatus: number | null;
}

export const PROJECT_ORG_LEGACY_KEYS = {
  org: "wb.projectOrg.v1",
  sort: "agentteams-qwenpaw-workbench:proj-sort",
  customOrder: "agentteams-qwenpaw-workbench:proj-custom-order",
  groupOrder: "agentteams-qwenpaw-workbench:proj-group-order",
} as const;

export const PROJECT_ORG_CACHE_KEY =
  "agentteams-qwenpaw-workbench:project-org-cache-v1";
export const PROJECT_ORG_PENDING_IMPORT_KEY =
  "agentteams-qwenpaw-workbench:project-org-legacy-pending";
export const PROJECT_ORG_IMPORT_MARKER_PREFIX =
  "agentteams-qwenpaw-workbench:project-org-imported:";
export const PROJECT_SORT_SETTINGS_EVENT =
  "agentteams-qwenpaw-workbench:project-sort-settings";

function localStore(): Storage | null {
  try {
    if (typeof window === "undefined") return null;
    const ls = window.localStorage;
    return ls && typeof ls.getItem === "function" ? ls : null;
  } catch {
    return null;
  }
}

function lsGet(key: string): string | null {
  const ls = localStore();
  if (!ls) return null;
  try {
    return ls.getItem(key);
  } catch {
    return null;
  }
}

function lsSet(key: string, value: string): void {
  const ls = localStore();
  if (!ls) return;
  try {
    ls.setItem(key, value);
  } catch {
    /* 配额/禁用：保留内存态即可 */
  }
}

function lsRemove(key: string): void {
  const ls = localStore();
  if (!ls) return;
  try {
    ls.removeItem(key);
  } catch {
    /* 忽略 */
  }
}

function parseJson(raw: string | null): unknown {
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function stringList(
  value: unknown,
  opts: { unique?: boolean } = {},
): string[] {
  if (!Array.isArray(value)) return [];
  const unique = opts.unique !== false;
  const out: string[] = [];
  const seen = new Set<string>();
  for (const entry of value) {
    if (typeof entry !== "string" || entry.length === 0) continue;
    if (unique) {
      if (seen.has(entry)) continue;
      seen.add(entry);
    }
    out.push(entry);
  }
  return out;
}

export function normalizeGroupOrders(value: unknown): ProjectGroupOrders {
  const out: ProjectGroupOrders = {};
  if (!isRecord(value)) return out;
  for (const [gid, raw] of Object.entries(value)) {
    if (!gid) continue;
    const ids = stringList(raw);
    if (ids.length > 0) out[gid] = ids;
  }
  return out;
}

function normalizeSort(value: unknown): ProjectSort {
  return value === "name" || value === "custom" ? value : "recent";
}

export function emptyProjectOrgDocument(): ProjectOrgDocument {
  return {
    version: 0,
    etag: "org-0",
    groups: [],
    assignments: {},
    archived: [],
    sort: "recent",
    custom_order: [],
    group_orders: {},
  };
}

export function normalizeProjectOrgDocument(
  payload: unknown,
  fallbackEtag?: string | null,
): ProjectOrgDocument {
  const p = isRecord(payload) ? payload : {};
  const rawVersion = Number(p.version);
  const hasVersion =
    p.version !== undefined && p.version !== null && p.version !== "";
  let version =
    hasVersion && Number.isFinite(rawVersion) && rawVersion >= 0
      ? Math.floor(rawVersion)
      : Number.NaN;

  const payloadEtag = normalizeProjectOrgEtag(
    typeof p.etag === "string" ? p.etag : "",
  );
  let etag =
    payloadEtag || normalizeProjectOrgEtag(fallbackEtag ?? "");
  if (!etag && Number.isFinite(version)) etag = `org-${version}`;
  if (!Number.isFinite(version)) {
    const m = /^org-(\d+)$/.exec(etag);
    version = m ? Number(m[1]) : 0;
  }
  if (!etag) etag = `org-${version}`;

  const rawGroups = Array.isArray(p.groups) ? p.groups : [];
  const seenGroups = new Set<string>();
  const groupEntries: Array<{
    group: ProjectGroup;
    order: number;
    index: number;
  }> = [];
  rawGroups.forEach((entry, index) => {
    if (!isRecord(entry)) return;
    const id = typeof entry.id === "string" ? entry.id.trim() : "";
    if (!id || seenGroups.has(id)) return;
    seenGroups.add(id);
    const name = typeof entry.name === "string" ? entry.name : "";
    const order =
      typeof entry.sort_order === "number" && Number.isFinite(entry.sort_order)
        ? entry.sort_order
        : index;
    groupEntries.push({
      group: { id, name, ...(entry.pinned ? { pinned: true } : {}) },
      order,
      index,
    });
  });
  groupEntries.sort((a, b) => a.order - b.order || a.index - b.index);
  const groups = groupEntries.map((entry) => entry.group);

  const assignments: Record<string, string> = {};
  if (isRecord(p.assignments)) {
    for (const [pid, gid] of Object.entries(p.assignments)) {
      if (pid && typeof gid === "string") assignments[pid] = gid;
    }
  }

  return {
    version,
    etag,
    groups,
    assignments,
    archived: stringList(p.archived),
    sort: normalizeSort(p.sort),
    custom_order: stringList(p.custom_order),
    group_orders: normalizeGroupOrders(p.group_orders),
  };
}

export function projectOrgDocumentToPutBody(
  doc: ProjectOrgDocument,
): ProjectOrgPutBody {
  return {
    groups: doc.groups.map((group, index) => ({
      id: group.id,
      name: group.name,
      pinned: !!group.pinned,
      sort_order: index,
    })),
    assignments: { ...doc.assignments },
    archived: [...doc.archived],
    sort: doc.sort,
    custom_order: [...doc.custom_order],
    group_orders: Object.fromEntries(
      Object.entries(doc.group_orders).map(([gid, ids]) => [gid, [...ids]]),
    ),
  };
}

export function projectOrgStateFromDocument(
  doc: ProjectOrgDocument,
): ProjectOrgState {
  return {
    groups: doc.groups,
    projectGroup: doc.assignments,
    archived: doc.archived,
  };
}

export function projectOrgDocumentHasData(doc: ProjectOrgDocument): boolean {
  return (
    doc.groups.length > 0 ||
    Object.keys(doc.assignments).length > 0 ||
    doc.archived.length > 0 ||
    doc.sort !== "recent" ||
    doc.custom_order.length > 0 ||
    Object.keys(doc.group_orders).length > 0
  );
}

/** 旧 localStorage 键（迁移来源，也继续作为兼容缓存被 mirror 写入）。 */
export function readLegacyProjectOrgDocument(): {
  doc: ProjectOrgDocument;
  hasData: boolean;
} {
  const orgRaw = parseJson(lsGet(PROJECT_ORG_LEGACY_KEYS.org));
  const org = isRecord(orgRaw) ? orgRaw : {};
  const rawAssignments: Record<string, string> = {};
  if (isRecord(org.projectGroup)) {
    for (const [pid, gid] of Object.entries(org.projectGroup)) {
      if (pid && typeof gid === "string") rawAssignments[pid] = gid;
    }
  }
  const rawSort = lsGet(PROJECT_ORG_LEGACY_KEYS.sort);
  const sort: ProjectSort =
    rawSort === "name" || rawSort === "custom" ? rawSort : "recent";
  const doc = normalizeProjectOrgDocument(
    {
      version: 0,
      etag: "org-0",
      groups: Array.isArray(org.groups) ? org.groups : [],
      assignments: rawAssignments,
      archived: Array.isArray(org.archived) ? org.archived : [],
      sort,
      custom_order: parseJson(lsGet(PROJECT_ORG_LEGACY_KEYS.customOrder)),
      group_orders: parseJson(lsGet(PROJECT_ORG_LEGACY_KEYS.groupOrder)),
    },
    "org-0",
  );
  return { doc, hasData: projectOrgDocumentHasData(doc) };
}

function readStoredDocument(key: string): ProjectOrgDocument | null {
  const parsed = parseJson(lsGet(key));
  if (!isRecord(parsed)) return null;
  if (typeof parsed.version !== "number" && typeof parsed.etag !== "string") {
    return null;
  }
  return normalizeProjectOrgDocument(
    parsed,
    typeof parsed.etag === "string" ? parsed.etag : "",
  );
}

function hasCombinedCache(): boolean {
  return readStoredDocument(PROJECT_ORG_CACHE_KEY) !== null;
}

function persistLegacyMirror(doc: ProjectOrgDocument): void {
  lsSet(
    PROJECT_ORG_LEGACY_KEYS.org,
    JSON.stringify({
      groups: doc.groups,
      projectGroup: doc.assignments,
      archived: doc.archived,
    }),
  );
  lsSet(PROJECT_ORG_LEGACY_KEYS.sort, doc.sort);
  lsSet(
    PROJECT_ORG_LEGACY_KEYS.customOrder,
    JSON.stringify(doc.custom_order),
  );
  lsSet(
    PROJECT_ORG_LEGACY_KEYS.groupOrder,
    JSON.stringify(doc.group_orders),
  );
}

function persistCache(doc: ProjectOrgDocument): void {
  lsSet(PROJECT_ORG_CACHE_KEY, JSON.stringify(doc));
}

function clearStoredCaches(): void {
  lsRemove(PROJECT_ORG_CACHE_KEY);
  lsRemove(PROJECT_ORG_LEGACY_KEYS.org);
  lsRemove(PROJECT_ORG_LEGACY_KEYS.sort);
  lsRemove(PROJECT_ORG_LEGACY_KEYS.customOrder);
  lsRemove(PROJECT_ORG_LEGACY_KEYS.groupOrder);
}

function clearPendingImportKey(): void {
  lsRemove(PROJECT_ORG_PENDING_IMPORT_KEY);
}

export function projectOrgImportMarkerKey(owner: string): string {
  return PROJECT_ORG_IMPORT_MARKER_PREFIX + encodeURIComponent(owner);
}

function hasImportMarker(owner: string): boolean {
  if (!owner) return false;
  return lsGet(projectOrgImportMarkerKey(owner)) === "1";
}

function setImportMarker(owner: string): void {
  if (!owner) return;
  lsSet(projectOrgImportMarkerKey(owner), "1");
}

type Listener = () => void;
const docListeners = new Set<Listener>();
const syncListeners = new Set<Listener>();

// ── 初始状态（localStorage 旧数据 / 组合缓存 → 内存文档）──────────────────
const initialCached = readStoredDocument(PROJECT_ORG_CACHE_KEY);
const initialPending = readStoredDocument(PROJECT_ORG_PENDING_IMPORT_KEY);
const initialLegacy = readLegacyProjectOrgDocument();
let doc: ProjectOrgDocument =
  initialCached ??
  (initialPending && projectOrgDocumentHasData(initialPending)
    ? initialPending
    : initialLegacy.doc);
if (initialCached || (initialPending && projectOrgDocumentHasData(initialPending))) {
  persistLegacyMirror(doc);
}

let legacyImportCandidate: { doc: ProjectOrgDocument; hasData: boolean } | null =
  initialPending && projectOrgDocumentHasData(initialPending)
    ? { doc: initialPending, hasData: true }
    : !initialCached && initialLegacy.hasData
      ? initialLegacy
      : null;

let orgStateView: ProjectOrgState = projectOrgStateFromDocument(doc);
let syncState: ProjectOrgSyncState = {
  phase: "idle",
  loaded: false,
  pending: false,
  hasLocalChanges: false,
  version: doc.version,
  etag: doc.etag,
  remoteEtag: "",
  error: "",
  errorStatus: null,
};
let epoch = 0;
let localRevision = 0;
let dirty = false;
let pendingImport = false;
let loaded = false;
let inflightLoad: Promise<void> | null = null;
let inflightWrite: Promise<void> | null = null;
let conflictEtag = "";
let remoteSnapshot: ProjectOrgDocument | null = null;
let ownerKey = "";
let ownerLookupPromise: Promise<string> | null = null;
let pendingOwnerMarker = false;
let suppressNextLegacyImport = false;

function notifyDoc(): void {
  for (const fn of Array.from(docListeners)) {
    try {
      fn();
    } catch {
      /* 订阅方异常不影响其他订阅者 */
    }
  }
  try {
    if (
      typeof window !== "undefined" &&
      typeof window.dispatchEvent === "function"
    ) {
      window.dispatchEvent(new Event(PROJECT_SORT_SETTINGS_EVENT));
    }
  } catch {
    /* 非浏览器环境或 Event 不可用 */
  }
}

function notifySync(): void {
  for (const fn of Array.from(syncListeners)) {
    try {
      fn();
    } catch {
      /* 同上 */
    }
  }
}

function updateSync(patch: Partial<ProjectOrgSyncState>): void {
  const next = { ...syncState, ...patch };
  let changed = false;
  for (const key of Object.keys(next) as Array<keyof ProjectOrgSyncState>) {
    if (next[key] !== syncState[key]) {
      changed = true;
      break;
    }
  }
  if (!changed) return;
  syncState = next;
  loaded = next.loaded;
  notifySync();
}

function setDocument(
  next: ProjectOrgDocument,
  opts: {
    persistLegacy?: boolean;
    persistCache?: boolean;
    notify?: boolean;
  } = {},
): void {
  doc = next;
  orgStateView = projectOrgStateFromDocument(next);
  if (opts.persistLegacy !== false) persistLegacyMirror(next);
  if (opts.persistCache) persistCache(next);
  if (opts.notify !== false) notifyDoc();
}

export function getProjectOrgDocument(): ProjectOrgDocument {
  return doc;
}

export function getProjectOrgState(): ProjectOrgState {
  return orgStateView;
}

export function getProjectOrgSyncState(): ProjectOrgSyncState {
  return syncState;
}

export function subscribeProjectOrgDocument(listener: Listener): () => void {
  docListeners.add(listener);
  return () => {
    docListeners.delete(listener);
  };
}

export function subscribeProjectOrgSync(listener: Listener): () => void {
  syncListeners.add(listener);
  return () => {
    syncListeners.delete(listener);
  };
}

export function subscribeProjectOrgStore(listener: Listener): () => void {
  const offDoc = subscribeProjectOrgDocument(listener);
  const offSync = subscribeProjectOrgSync(listener);
  return () => {
    offDoc();
    offSync();
  };
}

function hostReact(): typeof ReactNS {
  return window.QwenPaw.host.React;
}

export function useProjectOrgDocument(): ProjectOrgDocument {
  const React = hostReact();
  const [, force] = React.useReducer((x: number) => x + 1, 0);
  React.useEffect(() => {
    const off = subscribeProjectOrgDocument(force);
    void ensureProjectOrgLoaded();
    return off;
  }, [force]);
  return doc;
}

export function useProjectOrgSync(): ProjectOrgSyncState {
  const React = hostReact();
  const [, force] = React.useReducer((x: number) => x + 1, 0);
  React.useEffect(() => {
    const off = subscribeProjectOrgSync(force);
    void ensureProjectOrgLoaded();
    return off;
  }, [force]);
  return syncState;
}

export const useProjectOrgSyncState = useProjectOrgSync;

/** 乐观写入口：同步更新内存 + localStorage 缓存，并排队 PUT。 */
export function mutateProjectOrgDocument(
  updater: (current: ProjectOrgDocument) => ProjectOrgDocument,
): void {
  const next = updater(doc);
  if (next === doc) return;
  localRevision += 1;
  dirty = true;
  setDocument(next, { persistCache: true });
  updateSync({
    pending: true,
    hasLocalChanges: true,
    version: doc.version,
    etag: doc.etag,
  });
  if (loaded) void flushWriteQueue();
}

async function resolveOwnerKey(): Promise<string> {
  if (ownerKey) return ownerKey;
  if (ownerLookupPromise) return ownerLookupPromise;
  const lookup = (async () => {
    try {
      const payload = await requestJson(
        "/agentteams-proxy/config",
        undefined,
        15000,
      );
      if (isRecord(payload) && isRecord(payload.matrix)) {
        const uid = payload.matrix.user_id;
        if (typeof uid === "string" && uid.trim()) {
          if (!ownerKey) ownerKey = uid.trim();
          return ownerKey;
        }
      }
    } catch {
      /* owner 不可知时仍可导入：服务端按 claims 归属，导入幂等由版本保证 */
    }
    return "";
  })();
  ownerLookupPromise = lookup;
  try {
    return await lookup;
  } finally {
    if (ownerLookupPromise === lookup) ownerLookupPromise = null;
  }
}

function markImported(owner: string): void {
  if (owner) {
    setImportMarker(owner);
    pendingOwnerMarker = false;
  } else {
    pendingOwnerMarker = true;
  }
}

async function refreshConflictRemote(gen: number): Promise<void> {
  try {
    const result = await fetchProjectOrgDocument();
    if (gen !== epoch) return;
    const remote = normalizeProjectOrgDocument(result.document, result.etag);
    conflictEtag = remote.etag;
    remoteSnapshot = remote;
    updateSync({ phase: "conflict", remoteEtag: conflictEtag });
  } catch {
    if (gen !== epoch) return;
    updateSync({ phase: "conflict", errorStatus: syncState.errorStatus ?? 409 });
  }
}

async function handleSyncFailure(error: unknown, gen: number): Promise<void> {
  if (gen !== epoch) return;
  dirty = true;
  const kind = projectOrgErrorKind(error);
  const status = projectOrgErrorStatus(error);
  const message = projectOrgErrorMessage(error);
  if (kind === "conflict") {
    updateSync({
      phase: "conflict",
      loaded: true,
      pending: true,
      hasLocalChanges: true,
      version: doc.version,
      etag: doc.etag,
      error: message,
      errorStatus: status,
    });
    await refreshConflictRemote(gen);
    return;
  }
  const phase: ProjectOrgSyncPhase =
    kind === "unsupported"
      ? "unsupported"
      : kind === "permission"
        ? "permission"
        : kind === "offline"
          ? "offline"
          : "error";
  updateSync({
    phase,
    loaded: true,
    pending: true,
    hasLocalChanges: true,
    version: doc.version,
    etag: doc.etag,
    error: message,
    errorStatus: status,
  });
}

async function flushWriteQueue(
  options: { ifMatch?: string; force?: boolean } = {},
): Promise<void> {
  if (inflightWrite) {
    await inflightWrite;
    if (options.force && dirty) return flushWriteQueue(options);
    return;
  }
  if (!dirty) return;
  if (!loaded && !options.force) return;
  const phase = syncState.phase;
  if (!options.force && phase !== "synced" && phase !== "saving") return;

  const gen = epoch;
  let override = options.ifMatch || "";
  const run = (async () => {
    while (dirty) {
      if (gen !== epoch) return;
      if (
        !options.force &&
        syncState.phase !== "saving" &&
        syncState.phase !== "synced"
      ) {
        break;
      }
      const sentRevision = localRevision;
      const body = projectOrgDocumentToPutBody(doc);
      const ifMatch = override || doc.etag || `org-${doc.version}`;
      override = "";
      updateSync({
        phase: "saving",
        pending: true,
        hasLocalChanges: true,
        version: doc.version,
        etag: doc.etag,
        error: "",
        errorStatus: null,
      });
      try {
        const result = await putProjectOrgDocument(body, ifMatch);
        if (gen !== epoch) return;
        const saved = normalizeProjectOrgDocument(result.document, result.etag);
        conflictEtag = "";
        remoteSnapshot = null;
        if (pendingImport) {
          markImported(ownerKey);
          pendingImport = false;
        }
        legacyImportCandidate = null;
        clearPendingImportKey();
        if (localRevision === sentRevision) {
          setDocument(saved, { persistCache: true });
          dirty = false;
          updateSync({
            phase: "synced",
            loaded: true,
            pending: false,
            hasLocalChanges: false,
            version: saved.version,
            etag: saved.etag,
            remoteEtag: "",
            error: "",
            errorStatus: null,
          });
        } else {
          doc = { ...doc, version: saved.version, etag: saved.etag };
          orgStateView = projectOrgStateFromDocument(doc);
          persistLegacyMirror(doc);
          persistCache(doc);
          updateSync({
            phase: "saving",
            loaded: true,
            pending: true,
            hasLocalChanges: true,
            version: saved.version,
            etag: saved.etag,
            error: "",
            errorStatus: null,
          });
        }
      } catch (error) {
        if (gen !== epoch) return;
        await handleSyncFailure(error, gen);
        break;
      }
    }
  })();
  inflightWrite = run;
  try {
    await run;
  } finally {
    if (inflightWrite === run) inflightWrite = null;
  }
}

async function pushLocalDocument(
  baseEtag: string,
  gen: number,
  owner: string,
  imported: boolean,
): Promise<void> {
  const sentRevision = localRevision;
  const local = doc;
  const ifMatch = baseEtag || local.etag || `org-${local.version}`;
  updateSync({
    phase: "saving",
    loaded: true,
    pending: true,
    hasLocalChanges: true,
    version: local.version,
    etag: local.etag,
    error: "",
    errorStatus: null,
  });
  try {
    const result = await putProjectOrgDocument(
      projectOrgDocumentToPutBody(local),
      ifMatch,
    );
    if (gen !== epoch) return;
    const saved = normalizeProjectOrgDocument(result.document, result.etag);
    if (imported) markImported(owner);
    conflictEtag = "";
    remoteSnapshot = null;
    pendingImport = false;
    legacyImportCandidate = null;
    clearPendingImportKey();
    if (localRevision === sentRevision) {
      setDocument(saved, { persistCache: true });
      dirty = false;
      updateSync({
        phase: "synced",
        loaded: true,
        pending: false,
        hasLocalChanges: false,
        version: saved.version,
        etag: saved.etag,
        remoteEtag: "",
        error: "",
        errorStatus: null,
      });
    } else {
      doc = { ...doc, version: saved.version, etag: saved.etag };
      orgStateView = projectOrgStateFromDocument(doc);
      persistLegacyMirror(doc);
      persistCache(doc);
      dirty = true;
      updateSync({
        phase: "saving",
        loaded: true,
        pending: true,
        hasLocalChanges: true,
        version: saved.version,
        etag: saved.etag,
        error: "",
        errorStatus: null,
      });
      await flushWriteQueue({ ifMatch: saved.etag, force: true });
    }
  } catch (error) {
    if (gen !== epoch) return;
    await handleSyncFailure(error, gen);
  }
}

function ingestLegacyCandidate(): void {
  if (legacyImportCandidate) return;
  const pending = readStoredDocument(PROJECT_ORG_PENDING_IMPORT_KEY);
  if (pending && projectOrgDocumentHasData(pending)) {
    legacyImportCandidate = { doc: pending, hasData: true };
    return;
  }
  if (hasCombinedCache()) return;
  const legacy = readLegacyProjectOrgDocument();
  if (legacy.hasData) legacyImportCandidate = legacy;
}

function handleLoadFailure(error: unknown): void {
  const kind = projectOrgErrorKind(error);
  const status = projectOrgErrorStatus(error);
  const message = projectOrgErrorMessage(error);
  const phase: ProjectOrgSyncPhase =
    kind === "permission"
      ? "permission"
      : kind === "unsupported"
        ? "unsupported"
        : kind === "offline"
          ? "offline"
          : "error";
  updateSync({
    phase,
    loaded: true,
    pending: dirty || pendingImport,
    hasLocalChanges: dirty || pendingImport,
    version: doc.version,
    etag: doc.etag,
    error: message,
    errorStatus: status,
  });
}

async function runLoad(gen: number): Promise<void> {
  if (!suppressNextLegacyImport) {
    ingestLegacyCandidate();
    if (
      legacyImportCandidate?.hasData &&
      !projectOrgDocumentHasData(doc)
    ) {
      setDocument(legacyImportCandidate.doc, {
        persistLegacy: true,
        persistCache: false,
      });
    }
  }
  let fetched: Awaited<ReturnType<typeof fetchProjectOrgDocument>>;
  try {
    fetched = await fetchProjectOrgDocument();
  } catch (error) {
    if (gen !== epoch) return;
    handleLoadFailure(error);
    return;
  }
  if (gen !== epoch) return;
  const remote = normalizeProjectOrgDocument(fetched.document, fetched.etag);

  if (suppressNextLegacyImport) {
    suppressNextLegacyImport = false;
    legacyImportCandidate = null;
  } else {
    ingestLegacyCandidate();
  }

  if (remote.version === 0 && legacyImportCandidate?.hasData) {
    let owner = ownerKey;
    if (!owner) {
      owner = await resolveOwnerKey();
      if (gen !== epoch) return;
    }
    if (owner && hasImportMarker(owner)) {
      legacyImportCandidate = null;
    } else if (legacyImportCandidate) {
      pendingImport = true;
      await pushLocalDocument(remote.etag, gen, owner, true);
      return;
    }
  }

  if (remote.version > 0) {
    legacyImportCandidate = null;
    clearPendingImportKey();
    if (ownerKey) markImported(ownerKey);
  } else if (!legacyImportCandidate) {
    clearPendingImportKey();
  }

  if (dirty) {
    const canPush = remote.version === 0 || remote.etag === doc.etag;
    if (canPush) {
      await pushLocalDocument(remote.etag, gen, "", false);
      return;
    }
    conflictEtag = remote.etag;
    remoteSnapshot = remote;
    updateSync({
      phase: "conflict",
      loaded: true,
      pending: true,
      hasLocalChanges: true,
      version: doc.version,
      etag: doc.etag,
      remoteEtag: conflictEtag,
      error: "HTTP 409: project-org changed on the server",
      errorStatus: 409,
    });
    return;
  }

  setDocument(remote, { persistCache: true });
  dirty = false;
  pendingImport = false;
  legacyImportCandidate = null;
  clearPendingImportKey();
  updateSync({
    phase: "synced",
    loaded: true,
    pending: false,
    hasLocalChanges: false,
    version: remote.version,
    etag: remote.etag,
    remoteEtag: "",
    error: "",
    errorStatus: null,
  });
}

function beginLoad(): Promise<void> {
  if (inflightLoad) return inflightLoad;
  const gen = epoch;
  updateSync({ phase: "loading", error: "", errorStatus: null });
  const holder: { current: Promise<void> | null } = { current: null };
  const run = (async () => {
    try {
      await runLoad(gen);
    } finally {
      if (gen === epoch && inflightLoad === holder.current) {
        inflightLoad = null;
      }
    }
  })();
  holder.current = run;
  inflightLoad = run;
  return run;
}

export function ensureProjectOrgLoaded(): Promise<void> {
  if (loaded) return Promise.resolve();
  if (inflightLoad) return inflightLoad;
  return beginLoad();
}

export function loadProjectOrgFromRemote(): Promise<void> {
  if (inflightLoad) return inflightLoad;
  return beginLoad();
}

export async function retryProjectOrgSync(): Promise<void> {
  const gen = epoch;
  if (syncState.phase === "conflict") {
    if (dirty) {
      if (!conflictEtag) {
        await refreshConflictRemote(gen);
        if (gen !== epoch) return;
      }
      if (conflictEtag) {
        await flushWriteQueue({ ifMatch: conflictEtag, force: true });
      }
    } else {
      await loadProjectOrgFromRemote();
    }
    return;
  }
  if (dirty) {
    if (!loaded) {
      await loadProjectOrgFromRemote();
      if (gen !== epoch) return;
      if (dirty && syncState.phase === "synced") {
        await flushWriteQueue({ force: true });
      }
      return;
    }
    if (
      syncState.phase === "unsupported" ||
      syncState.phase === "permission"
    ) {
      await loadProjectOrgFromRemote();
      return;
    }
    await flushWriteQueue({ force: true });
    return;
  }
  await loadProjectOrgFromRemote();
}

export async function discardLocalProjectOrgChanges(): Promise<void> {
  const snapshot = remoteSnapshot;
  dirty = false;
  pendingImport = false;
  conflictEtag = "";
  remoteSnapshot = null;
  legacyImportCandidate = null;
  clearPendingImportKey();
  if (snapshot) {
    setDocument(snapshot, { persistCache: true });
    updateSync({
      phase: "synced",
      loaded: true,
      pending: false,
      hasLocalChanges: false,
      version: snapshot.version,
      etag: snapshot.etag,
      remoteEtag: "",
      error: "",
      errorStatus: null,
    });
    return;
  }
  suppressNextLegacyImport = true;
  updateSync({ pending: false, hasLocalChanges: false, error: "", errorStatus: null });
  if (inflightLoad) {
    try {
      await inflightLoad;
    } catch {
      /* 忽略旧加载失败 */
    }
  }
  suppressNextLegacyImport = true;
  await beginLoad();
}

/** 等待当前在飞写队列落定（测试/交互后等待同步状态用）。 */
export async function flushProjectOrgSync(): Promise<void> {
  if (inflightWrite) await inflightWrite;
  if (
    dirty &&
    (syncState.phase === "synced" || syncState.phase === "saving")
  ) {
    await flushWriteQueue();
  }
}

export function setProjectOrgOwner(owner: string): void {
  const next = String(owner || "").trim();
  if (next === ownerKey) return;
  const prev = ownerKey;
  ownerKey = next;
  ownerLookupPromise = null;
  if (prev && next !== prev) {
    resetProjectOrgClientCachesInternal(next);
    return;
  }
  if (next && pendingOwnerMarker) {
    setImportMarker(next);
    pendingOwnerMarker = false;
  }
}

function resetProjectOrgClientCachesInternal(nextOwner: string): void {
  if (legacyImportCandidate?.hasData) {
    lsSet(
      PROJECT_ORG_PENDING_IMPORT_KEY,
      JSON.stringify(legacyImportCandidate.doc),
    );
  }
  clearStoredCaches();
  epoch += 1;
  inflightLoad = null;
  inflightWrite = null;
  localRevision = 0;
  dirty = false;
  pendingImport = false;
  conflictEtag = "";
  remoteSnapshot = null;
  suppressNextLegacyImport = false;
  pendingOwnerMarker = false;
  ownerKey = nextOwner;
  ownerLookupPromise = null;
  const pending = readStoredDocument(PROJECT_ORG_PENDING_IMPORT_KEY);
  legacyImportCandidate =
    pending && projectOrgDocumentHasData(pending)
      ? { doc: pending, hasData: true }
      : null;
  doc = emptyProjectOrgDocument();
  orgStateView = projectOrgStateFromDocument(doc);
  loaded = false;
  syncState = {
    phase: "idle",
    loaded: false,
    pending: false,
    hasLocalChanges: false,
    version: doc.version,
    etag: doc.etag,
    remoteEtag: "",
    error: "",
    errorStatus: null,
  };
  notifyDoc();
  notifySync();
  void ensureProjectOrgLoaded();
}

export function resetProjectOrgClientCaches(): void {
  resetProjectOrgClientCachesInternal("");
}

export function __resetProjectOrgStoreForTests(): void {
  epoch += 1;
  inflightLoad = null;
  inflightWrite = null;
  localRevision = 0;
  dirty = false;
  pendingImport = false;
  conflictEtag = "";
  remoteSnapshot = null;
  suppressNextLegacyImport = false;
  pendingOwnerMarker = false;
  ownerKey = "";
  ownerLookupPromise = null;
  legacyImportCandidate = null;
  doc = emptyProjectOrgDocument();
  orgStateView = projectOrgStateFromDocument(doc);
  loaded = false;
  syncState = {
    phase: "idle",
    loaded: false,
    pending: false,
    hasLocalChanges: false,
    version: doc.version,
    etag: doc.etag,
    remoteEtag: "",
    error: "",
    errorStatus: null,
  };
}
