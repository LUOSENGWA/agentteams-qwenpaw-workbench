// 0.5.2-beta7.2 缺陷3 第二轮：MFGraph 真实 API 客户端（重写）。
//
// 背景：beta7.1 的路由/字段（projects/{id}/tree、workspaces 列表、
// snapshots/{id}/manifest、workspaces/{id}/files/{path}）全部是猜测——
// MFGraph 模块 0.1.0 的真实 API 完全不同（lead 2026-11-20 端点表，
// B27-3 path/base/cursor 透传 + B28 新端点，d41 实机全验证）。
//
// 真实端点表（Base 不变：/agentteams-proxy/controller/api/v1/mfgraph）：
//   GET /events?project_uid=<P>&limit=<n>[&before=<cursor>]
//     发现面（B28）。{project_id, events:[{event_id, event_kind,
//     project_id, occurred_at, actor_type, actor_id, created_at, data}],
//     next_cursor}。event_kind：workspace_created / branch_created /
//     commit_created / branch_updated。limit 默认 50 最大 200；desc 序；
//     有下一页时 next_cursor=该页最后一条 id，带 before=<c> 续拉。
//   GET /workspaces/{wsULID}?project_uid=<P>   工作区详情（display_name 等）
//   GET /snapshots/{sULID}?project_uid=<P>     快照详情
//   GET /snapshots/{sULID}/tree?project_uid=<P>[&path=<目录前缀>][&before=<c>]
//     {snapshot_id, path, items:[{name,path,size,type,hash,mode}],
//     next_cursor}。根树=省略 path；path=. 会 422（dot_segment）——禁发。
//   GET /snapshots/{sULID}/file?path=<p>&project_uid=<P>
//     【原始内容】不是 JSON 信封（d41 实测 f.txt → 200 text/plain 原文）
//     → raw fetch，不走 JSON 解析。
//   GET /snapshots/{sULID}/diff?base=<s2>&project_uid=<P>
//     路由存在、响应形状未验证——本客户端暂不用。
//
// ID 规则：ws/snapshot/branch id 必须 26 位 Crockford ULID 大写（否则
// 400 "must be a ULID"）。跨项目访问 → 404（不是 403）。所有非
// projects/ 前缀调用必须带 ?project_uid=<P>（插件只有 Bearer，走 query；
// B27-1 的路径派生只覆盖 projects/{uid}/... 前缀，但该类端点不存在）。
//
// 不存在的端点（404 "no such endpoint"，契约缺口）：/projects 列表、
// /projects/{id}、/workspaces 列表、/snapshots 列表、/branches、
// /versions、/objects、/healthz、/workspaces/{id}/files、
// /projects/{id}/tree、/snapshots/{s}/manifest。
//
// 数据流（artifacts 页 = 项目维度）：
//   a. 拉 events（分页）→ 按 data.workspace_id 归组
//   b. 每个 workspace 的 head 快照 = 该 ws 最新一条 branch_updated 的
//      data.head_snapshot_id；没有 branch_updated 就退到 commit_created
//      的 data.snapshot_id；都没有 = 该 ws 无产物（空态）
//   c. display_name 懒加载：首次展开时 GET /workspaces/{ws}（模块级缓存）
//   d. 树 = GET /snapshots/{head}/tree（递归懒加载 + next_cursor）；
//      文件 = GET /snapshots/{head}/file?path=（raw）
//   e. 探针 = 当前项目上下文 GET /events?project_uid=<P>&limit=1
//      （无租户级探针端点了；artifacts 页本身就在项目上下文里）
//
// 诚实降级（无数据不编造）：失败七分类 MfgraphUnavailable{reason} +
// detail 证据；UI 只显分类结论，不 fallback 任何其他数据面。

const MFGRAPH_BASE = "/agentteams-proxy/controller/api/v1/mfgraph";

export type MfgraphUnavailReason =
  | "gateway_missing" // 404 非 JSON / 非 JSON 体（网关路由未接通 / SPA 壳）
  | "auth" // 401/403（凭据/身份）
  | "bad_id" // 400 "must be a ULID"（客户端 id 格式错）
  | "no_project" // 400 "project context required" / 401 X-Atf-Project missing
  | "contract_gap" // 404 JSON "no such endpoint"（模块没这条路由——版本漂移）
  | "not_found" // 404 JSON 其余（跨项目访问 / id 失效）
  | "error"; // 其他（5xx / 网络）

export class MfgraphUnavailable extends Error {
  reason: MfgraphUnavailReason;
  detail: string;
  constructor(reason: MfgraphUnavailReason, detail = "") {
    super(`mfgraph unavailable: ${reason}`);
    this.name = "MfgraphUnavailable";
    this.reason = reason;
    this.detail = detail;
  }
}

/** 认证 fetch（host.getApiUrl 拼全路径 + Bearer host.getApiToken()；
 * 返回原始 Response，调用方分类——降级判定依赖精确 status + content-type）。 */
async function mfgraphFetchRaw(path: string): Promise<Response> {
  const host = window.QwenPaw.host;
  const full = `${MFGRAPH_BASE}/${path}`;
  let resp: Response;
  try {
    resp = await fetch(host.getApiUrl(full), {
      headers: {
        ...(host.getApiToken()
          ? { Authorization: `Bearer ${host.getApiToken()}` }
          : {}),
      },
    });
  } catch (e) {
    throw new MfgraphUnavailable(
      "error",
      e instanceof Error ? e.message : String(e),
    );
  }
  return resp;
}

function classifyFailure(resp: Response, body: string): MfgraphUnavailable {
  const ct = (resp.headers.get("content-type") || "").toLowerCase();
  const nonJson = !ct.includes("application/json");
  if (resp.status === 401 || resp.status === 403) {
    // X-Atf-Project 缺失 = 项目上下文问题（客户端应带 project_uid），
    // 不是凭据问题——单列 no_project，避免误导用户去查鉴权配置。
    if (/x-atf-project|project context/i.test(body)) {
      return new MfgraphUnavailable("no_project", body.slice(0, 200));
    }
    return new MfgraphUnavailable("auth", body.slice(0, 200));
  }
  if (resp.status === 400) {
    if (/must be a ulid/i.test(body))
      return new MfgraphUnavailable("bad_id", body.slice(0, 200));
    if (/project context required|unknown proxy target/i.test(body)) {
      return new MfgraphUnavailable(
        /unknown proxy target/i.test(body) ? "gateway_missing" : "no_project",
        body.slice(0, 200),
      );
    }
    return new MfgraphUnavailable(
      "error",
      `400 ${body.slice(0, 200)}`,
    );
  }
  if (resp.status === 404) {
    if (nonJson)
      return new MfgraphUnavailable("gateway_missing", body.slice(0, 200));
    if (/no such endpoint/i.test(body))
      return new MfgraphUnavailable("contract_gap", body.slice(0, 200));
    return new MfgraphUnavailable("not_found", body.slice(0, 200));
  }
  if (nonJson)
    return new MfgraphUnavailable("gateway_missing", body.slice(0, 200));
  return new MfgraphUnavailable(
    "error",
    `${resp.status} ${body.slice(0, 200)}`,
  );
}

/** 只读 GET（JSON 成功体；失败按 MfgraphUnavailable 分类抛出）。 */
export async function mfgraphGet<T = Record<string, unknown>>(
  path: string,
): Promise<T> {
  const resp = await mfgraphFetchRaw(path);
  const body = await resp.text();
  if (!resp.ok) throw classifyFailure(resp, body);
  try {
    return JSON.parse(body) as T;
  } catch {
    throw new MfgraphUnavailable("gateway_missing", body.slice(0, 200));
  }
}

// ── 宽容字段助手 ─────────────────────────────────────────────
function asObj(v: unknown): Record<string, unknown> | null {
  return v && typeof v === "object" && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : null;
}
function asArr(v: unknown): unknown[] {
  return Array.isArray(v) ? v : [];
}
function str(v: unknown): string {
  return typeof v === "string" ? v : typeof v === "number" ? String(v) : "";
}

// ── 事件（发现面，B28 新端点）────────────────────────────────
export interface MfEvent {
  eventId: string;
  /** workspace_created | branch_created | commit_created | branch_updated | … */
  kind: string;
  projectId: string;
  occurredAt: string;
  actorType: string;
  actorId: string;
  createdAt: string;
  data: Record<string, unknown>;
}
export interface MfEventsPage {
  projectId: string;
  events: MfEvent[];
  /** 有下一页时 = 该页最后一条的 id（字符串）；无下一页 = null。 */
  nextCursor: string | null;
}

/** 真实载荷的 event_kind 带模块前缀（mfgraph.branch_updated 等）；
 * d41 无 prefix、prj fixture 有 prefix——归一化后两种都认。 */
function normEventKind(k: string): string {
  return k.startsWith("mfgraph.") ? k.slice(8) : k;
}

function mapEvent(e: unknown): MfEvent | null {
  const o = asObj(e);
  if (!o) return null;
  return {
    eventId: str(o.event_id || o.id),
    kind: normEventKind(str(o.event_kind || o.kind)),
    projectId: str(o.project_id),
    occurredAt: str(o.occurred_at),
    actorType: str(o.actor_type),
    actorId: str(o.actor_id),
    createdAt: str(o.created_at),
    data: asObj(o.data) || {},
  };
}

/** 单页事件：GET /events?project_uid=<P>&limit=<n>[&before=<c>]。 */
export async function fetchMfEvents(
  projectId: string,
  opts: { limit?: number; before?: string } = {},
): Promise<MfEventsPage> {
  const limit = Math.min(Math.max(opts.limit ?? 50, 1), 200);
  const q = new URLSearchParams({
    project_uid: projectId,
    limit: String(limit),
  });
  if (opts.before) q.set("before", opts.before);
  const raw = await mfgraphGet(`events?${q.toString()}`);
  const root = asObj(raw) || {};
  const events = asArr(root.events).map(mapEvent).filter(Boolean) as MfEvent[];
  const nc = str(root.next_cursor);
  return {
    projectId: str(root.project_id) || projectId,
    events,
    nextCursor: nc || null,
  };
}

/** 分页拉全（maxPages 护栏防游标环；单页 limit≤200 为模块上限）。 */
export async function fetchMfEventsAll(
  projectId: string,
  maxPages = 4,
  limit = 200,
): Promise<MfEvent[]> {
  const out: MfEvent[] = [];
  let before: string | undefined;
  for (let i = 0; i < maxPages; i++) {
    const page = await fetchMfEvents(projectId, { limit, before });
    out.push(...page.events);
    if (!page.nextCursor || page.events.length === 0) break;
    before = page.nextCursor;
  }
  return out;
}

// ── 工作区 head 推导（spec b：branch_updated 优先，commit 退路）──
export interface MfWorkspaceHead {
  workspaceId: string;
  /** null = 该 ws 尚无产物（无 head 快照）。 */
  headSnapshotId: string | null;
  /** 分支 ref 集合（branch_created/commit_created/branch_updated 的 ref_name）。 */
  branches: string[];
  lastEventAt: string;
}

export function deriveWorkspaceHeads(events: MfEvent[]): MfWorkspaceHead[] {
  // 防御性 desc 排序（服务 desc 返回；occurred_at ISO 串直接可比较）
  const sorted = [...events].sort((a, b) =>
    (b.occurredAt || "").localeCompare(a.occurredAt || ""),
  );
  const byWs = new Map<string, MfEvent[]>();
  const order: string[] = [];
  for (const e of sorted) {
    const wid = str(e.data.workspace_id || e.data.workspaceId);
    if (!wid) continue;
    const list = byWs.get(wid);
    if (list) list.push(e);
    else {
      byWs.set(wid, [e]);
      order.push(wid);
    }
  }
  return order.map((wid) => {
    const evs = byWs.get(wid) || [];
    const branches: string[] = [];
    for (const e of evs) {
      const ref = str(e.data.ref_name || e.data.refName);
      if (ref && !branches.includes(ref)) branches.push(ref);
    }
    let head: string | null = null;
    for (const e of evs) {
      if (e.kind === "branch_updated") {
        const s = str(e.data.head_snapshot_id || e.data.headSnapshotId);
        if (s) {
          head = s;
          break;
        }
      }
    }
    if (!head) {
      for (const e of evs) {
        if (e.kind === "commit_created") {
          const s = str(e.data.snapshot_id || e.data.snapshotId);
          if (s) {
            head = s;
            break;
          }
        }
      }
    }
    return {
      workspaceId: wid,
      headSnapshotId: head,
      branches,
      lastEventAt: evs[0]?.occurredAt || "",
    };
  });
}

// ── 工作区 / 快照详情 ────────────────────────────────────────
export interface MfWorkspaceInfo {
  workspaceId: string;
  displayName: string;
  mainBranchId: string;
  projectId: string;
  tenantId: string;
  status: string;
  workspaceType: string;
  createdAt: string;
  updatedAt: string;
}

/** GET /workspaces/{ws}?project_uid=<P>（display_name 懒加载源）。 */
export async function fetchMfWorkspace(
  workspaceId: string,
  projectId: string,
): Promise<MfWorkspaceInfo> {
  const raw = await mfgraphGet(
    `workspaces/${encodeURIComponent(workspaceId)}?project_uid=${encodeURIComponent(projectId)}`,
  );
  const o = asObj(raw) || {};
  return {
    workspaceId: str(o.workspace_id) || workspaceId,
    displayName: str(o.display_name || o.name || o.title),
    mainBranchId: str(o.main_branch_id),
    projectId: str(o.project_id) || projectId,
    tenantId: str(o.tenant_id),
    status: str(o.status),
    workspaceType: str(o.workspace_type),
    createdAt: str(o.created_at),
    updatedAt: str(o.updated_at),
  };
}

export interface MfSnapshotInfo {
  snapshotId: string;
  authorRef: string;
  authorType: string;
  branchId: string;
  createdAt: string;
  entryCount: number | null;
  message: string;
  parentIds: string[];
  projectId: string;
  refName: string;
  rootTreeHash: string;
}

/** GET /snapshots/{s}?project_uid=<P>。 */
export async function fetchMfSnapshot(
  snapshotId: string,
  projectId: string,
): Promise<MfSnapshotInfo> {
  const raw = await mfgraphGet(
    `snapshots/${encodeURIComponent(snapshotId)}?project_uid=${encodeURIComponent(projectId)}`,
  );
  const o = asObj(raw) || {};
  return {
    snapshotId: str(o.snapshot_id) || snapshotId,
    authorRef: str(o.author_ref),
    authorType: str(o.author_type),
    branchId: str(o.branch_id),
    createdAt: str(o.created_at),
    entryCount: typeof o.entry_count === "number" ? o.entry_count : null,
    message: str(o.message),
    parentIds: asArr(o.parent_ids).map(str).filter(Boolean),
    projectId: str(o.project_id) || projectId,
    refName: str(o.ref_name),
    rootTreeHash: str(o.root_tree_hash),
  };
}

// ── 树 / 文件列表 ────────────────────────────────────────────
export interface MfTreeItem {
  name: string;
  path: string;
  size: number | null;
  type: "file" | "dir";
  hash: string;
  mode: string;
}
export interface MfTreePage {
  snapshotId: string;
  path: string;
  items: MfTreeItem[];
  nextCursor: string | null;
}
export interface MfFileEntry {
  path: string;
  name: string;
  size: number | null;
}

function mapTreeItem(o: unknown): MfTreeItem | null {
  const x = asObj(o);
  if (!x) return null;
  const name = str(x.name);
  const path = str(x.path) || name;
  if (!name && !path) return null;
  const t = str(x.type || x.kind).toLowerCase();
  const isDir = t === "dir" || t === "directory" || t === "tree";
  return {
    name: name || path.split("/").pop() || path,
    path,
    size: typeof x.size === "number" ? x.size : null,
    type: isDir ? "dir" : "file",
    hash: str(x.hash),
    mode: str(x.mode),
  };
}

/** 单页树：GET /snapshots/{s}/tree?project_uid=<P>[&path=&before=]。
 * 根树 = 省略 path（path=. 会 422——禁发）。 */
export async function fetchMfTree(
  snapshotId: string,
  projectId: string,
  opts: { path?: string; before?: string } = {},
): Promise<MfTreePage> {
  const q = new URLSearchParams({ project_uid: projectId });
  if (opts.path) q.set("path", opts.path);
  if (opts.before) q.set("before", opts.before);
  const raw = await mfgraphGet(
    `snapshots/${encodeURIComponent(snapshotId)}/tree?${q.toString()}`,
  );
  const root = asObj(raw) || {};
  const items = asArr(root.items).map(mapTreeItem).filter(Boolean) as MfTreeItem[];
  return {
    snapshotId: str(root.snapshot_id) || snapshotId,
    path: str(root.path),
    items,
    nextCursor: str(root.next_cursor) || null,
  };
}

const TREE_MAX_DEPTH = 5; // 护栏：递归深度
const TREE_MAX_PAGES = 10; // 护栏：单目录分页
const TREE_MAX_FILES = 800; // 护栏：扁平文件总数
const TREE_MAX_DIRS = 200; // 护栏：队列目录数

/** workspace head 快照的扁平文件列表：根树递归 + next_cursor 分页 +
 * 深度/总数护栏（artifacts 文件面 = head 快照内容，懒加载）。
 * 无 head（headSnapshotId 空）= 诚实空列表。 */
export async function fetchMfWorkspaceFiles(
  projectId: string,
  headSnapshotId: string,
): Promise<MfFileEntry[]> {
  if (!headSnapshotId) return [];
  const out: MfFileEntry[] = [];
  const queue: { path: string; depth: number }[] = [{ path: "", depth: 0 }];
  while (queue.length > 0 && out.length < TREE_MAX_FILES && queue.length <= TREE_MAX_DIRS) {
    const { path, depth } = queue.shift() as { path: string; depth: number };
    let before: string | undefined;
    for (let page = 0; page < TREE_MAX_PAGES; page++) {
      const tp = await fetchMfTree(headSnapshotId, projectId, {
        path: path || undefined,
        before,
      });
      for (const it of tp.items) {
        if (it.type === "dir") {
          if (depth + 1 < TREE_MAX_DEPTH && queue.length < TREE_MAX_DIRS) {
            queue.push({ path: it.path, depth: depth + 1 });
          }
        } else if (out.length < TREE_MAX_FILES) {
          out.push({ path: it.path, name: it.name, size: it.size });
        }
      }
      if (!tp.nextCursor) break;
      before = tp.nextCursor;
    }
  }
  return out;
}

// ── 文件内容（raw——非 JSON 信封）────────────────────────────
export interface MfFileContent {
  /** 文本内容（UTF-8）；二进制 = null。 */
  content: string | null;
  /** 原始字节（预览 dataUrl / 下载 blob 都用它）。 */
  bytes: ArrayBuffer;
  size: number;
  binary: boolean;
  contentType: string;
}

const BINARY_EXT = new Set([
  "png", "jpg", "jpeg", "gif", "webp", "bmp", "ico", "pdf", "zip", "gz",
  "tar", "mp4", "mp3", "wav", "woff", "woff2", "ttf", "bin", "exe", "so",
  "dylib", "dll", "class", "jar", "wasm", "pyc", "ob", "db",
]);

// 0.5.2-beta7.3：真实数据修正——MFGraph 文件端点对 .md 返回
// application/octet-stream（通用 MIME，无文本特征）→ 若按 content-type
// 单判，文本文件全变「二进制不可预览」。文本扩展名覆盖 content-type。
const TEXT_EXT = new Set([
  "txt", "md", "markdown", "csv", "tsv", "json", "jsonl", "yaml", "yml",
  "xml", "html", "htm", "css", "js", "jsx", "ts", "tsx", "mjs", "cjs",
  "py", "java", "c", "h", "cpp", "hpp", "cc", "go", "rs", "rb", "php",
  "sh", "bash", "zsh", "fish", "sql", "log", "ini", "toml", "cfg", "conf",
  "env", "gitignore", "dockerignore", "editorconfig", "lock",
]);

function extOf(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot >= 0 ? name.slice(dot + 1).toLowerCase() : "";
}

/** 文件内容：GET /snapshots/{s}/file?path=<p>&project_uid=<P>。
 * 返回原始内容（d41 实测 200 text/plain 原文）——不走 JSON 解析；
 * 二进制判定 = content-type 特征（image/octet/zip…）或扩展名。 */
export async function fetchMfFile(
  snapshotId: string,
  projectId: string,
  path: string,
): Promise<MfFileContent> {
  const q = new URLSearchParams({ path, project_uid: projectId });
  const resp = await mfgraphFetchRaw(
    `snapshots/${encodeURIComponent(snapshotId)}/file?${q.toString()}`,
  );
  if (!resp.ok) {
    const body = await resp.text().catch(() => "");
    throw classifyFailure(resp, body);
  }
  const bytes = await resp.arrayBuffer();
  const ct = (resp.headers.get("content-type") || "").toLowerCase();
  const ext = extOf(path);
  const ctBinary =
    ct.includes("octet-stream") ||
    ct.includes("image/") ||
    ct.includes("zip") ||
    ct.includes("pdf") ||
    ct.includes("video/") ||
    ct.includes("audio/") ||
    ct.includes("font/");
  // 文本扩展名覆盖 content-type（octet-stream 无信息量）；
  // 无 content-type 时按扩展名判。
  const binary =
    (ctBinary && !TEXT_EXT.has(ext)) || (ct === "" && BINARY_EXT.has(ext));
  const content = binary
    ? null
    : new TextDecoder("utf-8").decode(bytes);
  return {
    content,
    bytes,
    size: bytes.byteLength,
    binary,
    contentType: ct,
  };
}

// ── display_name 模块级缓存（懒加载去重）────────────────────
const wsNameCache = new Map<string, string>();
export function cachedWsName(workspaceId: string): string | undefined {
  return wsNameCache.get(workspaceId);
}
export function rememberWsName(workspaceId: string, name: string): void {
  if (!workspaceId || !name) return;
  wsNameCache.set(workspaceId, name);
  if (wsNameCache.size > 200) {
    const first = wsNameCache.keys().next().value;
    if (first !== undefined) wsNameCache.delete(first);
  }
}

// ── 项目树（事件驱动组装：spec a→d）──────────────────────────
export interface MfWorkspace {
  id: string;
  /** 未懒加载 display_name 前 = 短 id 占位（12 字符）。 */
  name: string;
  branches?: string[];
  headSnapshotId?: string;
}
export interface MfSubproject {
  id: string;
  title: string;
  workspaces: MfWorkspace[];
}
export interface MfProjectTree {
  projectId: string;
  title: string;
  subprojects: MfSubproject[];
}

/** 项目产物树：GET /events（分页）→ 按 workspace 归组 → head 推导。
 * 无 subproject 端点 → 合成单子项目（= 项目本身）保持 UI 树结构不变；
 * 0 事件 = 空工作区列表（诚实空态，不编造）。 */
export async function fetchMfProjectTree(
  projectId: string,
  title = projectId,
  opts: { maxPages?: number } = {},
): Promise<MfProjectTree> {
  const events = await fetchMfEventsAll(projectId, opts.maxPages ?? 4, 200);
  const heads = deriveWorkspaceHeads(events);
  const workspaces: MfWorkspace[] = heads.map((h) => ({
    id: h.workspaceId,
    name: cachedWsName(h.workspaceId) || h.workspaceId.slice(0, 12),
    branches: h.branches.length > 0 ? h.branches : undefined,
    headSnapshotId: h.headSnapshotId || undefined,
  }));
  return {
    projectId,
    title,
    subprojects: [{ id: projectId, title, workspaces }],
  };
}

// ── 可用性探测（项目上下文——无租户级探针端点）──────────────
export interface MfgraphProbe {
  available: boolean;
  reason?: MfgraphUnavailReason;
  detail?: string;
}

const probeCache = new Map<string, { at: number; value: MfgraphProbe }>();

/** 探针 = 当前项目上下文 GET /events?project_uid=<P>&limit=1：
 * 200 = 可达 + 鉴权 OK；401 = auth；400 invalid_request = 项目上下文缺失。
 * 30s 缓存（按项目）。 */
export async function probeMfgraph(
  projectId: string,
  force = false,
): Promise<MfgraphProbe> {
  const c = probeCache.get(projectId);
  if (!force && c && Date.now() - c.at < 30_000) return c.value;
  let value: MfgraphProbe;
  try {
    await mfgraphGet(
      `events?project_uid=${encodeURIComponent(projectId)}&limit=1`,
    );
    value = { available: true };
  } catch (e) {
    if (e instanceof MfgraphUnavailable) {
      value = { available: false, reason: e.reason, detail: e.detail };
    } else {
      value = {
        available: false,
        reason: "error",
        detail: e instanceof Error ? e.message : String(e),
      };
    }
  }
  probeCache.set(projectId, { at: Date.now(), value });
  return value;
}
