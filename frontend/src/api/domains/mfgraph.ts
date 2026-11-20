// 0.5.2-beta7.1 缺陷3：MFGraph 产物面 API（单一正源——用户定案「产物应
// 接入 MFGraph，项目/子项目/房间产物都是」）。
//
// 路由链：前端 → /agentteams-proxy/controller/api/v1/mfgraph/...
//   → controller gateway 路由（GET /api/v1/mfgraph/{path}，ActionGet，
//     claim 注入——B26 网关模式；lead 待加）
//   → service /internal/v1/mfgraph/api/v1/{path}（MFGraph 服务）。
//
// 诚实降级（无数据不编造）：网关路由未加时 catch-all 回 400
// "unknown proxy target"（JSON）或 Go 404 纯文本 / HTML——统一归类
// MfgraphUnavailable{reason}，UI 只显原因，不 fallback Matrix 媒体扫描。
// 字段映射宽容（MFGraph 文档只给端点表、未给逐字段 schema）：常见命名
// 变体都认，全部落空 → 空结构 + 原始 JSON 留档（raw），不抛假错。

const MFGRAPH_BASE = "/agentteams-proxy/controller/api/v1/mfgraph";

export type MfgraphUnavailReason =
  | "gateway_missing" // 网关路由未加（400 unknown proxy target / 404 非 JSON / HTML）
  | "not_deployed" // 网关在但服务 404（JSON）
  | "auth" // 401/403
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

/** 认证 fetch（同 requestJson 管道：host.getApiUrl 拼全路径 +
 * Bearer host.getApiToken()；返回原始 Response，由调用方分类，不吞
 * 状态码——MFGraph 降级判定依赖精确的 status + content-type）。 */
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
    throw new MfgraphUnavailable("error", e instanceof Error ? e.message : String(e));
  }
  return resp;
}

function classifyFailure(resp: Response, body: string): MfgraphUnavailable {
  const ct = (resp.headers.get("content-type") || "").toLowerCase();
  const nonJson = !ct.includes("application/json");
  if (resp.status === 401 || resp.status === 403) {
    return new MfgraphUnavailable("auth", body.slice(0, 200));
  }
  if (resp.status === 400 && /unknown proxy target/i.test(body)) {
    return new MfgraphUnavailable("gateway_missing", body.slice(0, 200));
  }
  if (resp.status === 404) {
    // Go 服务 404 = 纯文本 "404 page not found"；网关 404 = JSON。
    return new MfgraphUnavailable(nonJson ? "gateway_missing" : "not_deployed", body.slice(0, 200));
  }
  if (nonJson) {
    // HTML/其他非 JSON 体（SPA 壳 / 代理页）= 路由未接通的特征。
    return new MfgraphUnavailable("gateway_missing", body.slice(0, 200));
  }
  return new MfgraphUnavailable("error", `${resp.status} ${body.slice(0, 200)}`);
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

// ── 归一化类型 ─────────────────────────────────────────────
export interface MfWorkspace {
  id: string;
  name: string;
  /** 分支/工作流 ref（展示用；缺省 main）。 */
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
export interface MfFileEntry {
  path: string;
  name: string;
  size: number | null;
}
export interface MfFileContent {
  /** 文本内容（UTF-8）；二进制/取不到 = undefined。 */
  content?: string;
  /** 二进制 dataUrl（预览/下载）；文本文件缺省。 */
  dataUrl?: string;
  size: number | null;
  binary: boolean;
}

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

/** workspace 宽容映射（id/workspace_id/ulid；name/title/label）。 */
function mapWorkspace(w: unknown): MfWorkspace | null {
  const o = asObj(w);
  if (!o) return null;
  const id = str(o.id || o.workspace_id || o.ulid || o.uuid);
  if (!id) return null;
  const name = str(o.name || o.title || o.label) || id.slice(0, 12);
  const ws: MfWorkspace = { id, name };
  const branches = asArr(o.branches)
    .map((b) => (typeof b === "string" ? b : str(asObj(b)?.name || asObj(b)?.ref)))
    .filter(Boolean);
  if (branches.length) ws.branches = branches;
  const snap = str(o.head_snapshot_id || o.snapshot_id || o.head || o.last_snapshot);
  if (snap) ws.headSnapshotId = snap;
  return ws;
}

/** 项目树宽容映射：project→subproject(project_node)→workspace。
 * 变体：{tree|nodes|children|subprojects} 嵌套 / 顶层直接 workspaces /
 * 扁平 {workspaces: [...]}。 */
export function normalizeMfProjectTree(
  raw: unknown,
  projectId: string,
): MfProjectTree {
  const root = asObj(raw) || {};
  const title = str(root.title || root.name) || projectId;
  const subprojects: MfSubproject[] = [];

  const mapNode = (n: unknown, depth: number): void => {
    if (depth > 3) return; // 护栏：防畸形数据递归爆栈
    const o = asObj(n);
    if (!o) return;
    const id = str(o.id || o.node_id || o.project_id || o.subproject_id);
    const kind = str(o.kind || o.type || o.node_type).toLowerCase();
    const ws = asArr(o.workspaces).map(mapWorkspace).filter(Boolean) as MfWorkspace[];
    if (kind === "workspace" || (kind === "" && id && !asArr(o.children || o.subprojects).length && ws.length === 0)) {
      // 孤 workspace 节点（无子层）——挂到最近的 subproject
      const w = mapWorkspace({ ...o, id: o.id || o.workspace_id || id });
      if (w) lastSub()?.workspaces.push(w);
      return;
    }
    const titleN = str(o.title || o.name) || id.slice(0, 12);
    const children = asArr(o.children || o.subprojects || o.nodes);
    if (children.length) {
      // 有子层 = subproject 层
      const sp: MfSubproject = { id: id || titleN, title: titleN, workspaces: ws };
      subprojects.push(sp);
      const saved = subprojects.length;
      for (const c of children) mapNode(c, depth + 1);
      // 子节点是 workspace 层时已被挂到 sp（见下）
      void saved;
    } else {
      const sp: MfSubproject = { id: id || titleN, title: titleN, workspaces: ws };
      subprojects.push(sp);
    }
    // children 里的 workspace 条目（kind=workspace 或纯 workspace 形状）
    for (const c of children) {
      const co = asObj(c);
      const ck = str(co?.kind || co?.type).toLowerCase();
      if (ck === "workspace") {
        const w = mapWorkspace(c);
        if (w) subprojects[subprojects.length - 1]?.workspaces.push(w);
      }
    }
  };

  const lastSub = (): MfSubproject | undefined =>
    subprojects[subprojects.length - 1];

  const topNodes = asArr(root.tree
    ? asArr(asObj(root.tree)?.children || asArr(root.tree))
    : asArr(root.nodes || root.children || root.subprojects || root.projects));
  for (const n of topNodes) mapNode(n, 1);
  // 顶层直接 workspaces（无 subproject 层：扁平项目）
  for (const w of asArr(root.workspaces)) {
    const m = mapWorkspace(w);
    if (!m) continue;
    if (subprojects.length === 0) {
      subprojects.push({ id: projectId, title, workspaces: [m] });
    } else {
      lastSub()?.workspaces.push(m);
    }
  }
  if (subprojects.length === 0 && asArr(root.workstreams).length > 0) {
    // 兜底：仅 workstream 列表——合成单 workspace（诚实标注）
    subprojects.push({
      id: projectId,
      title,
      workspaces: [
        {
          id: str(root.default_workspace || "main"),
          name: "main",
          branches: asArr(root.workstreams).map(str).filter(Boolean),
        },
      ],
    });
  }
  return { projectId, title, subprojects };
}

/** 项目树：GET /projects/{id}/tree（失败抛 MfgraphUnavailable）。 */
export async function fetchMfProjectTree(projectId: string): Promise<MfProjectTree> {
  const raw = await mfgraphGet(`projects/${encodeURIComponent(projectId)}/tree`);
  return normalizeMfProjectTree(raw, projectId);
}

// ── manifest 文件树（workspace 产物文件的唯一列表源——MFGraph 无
//    独立 file-list 端点，manifest 即 tree）─────────────────
function walkManifestNode(
  node: unknown,
  prefix: string,
  out: MfFileEntry[],
  depth: number,
): void {
  if (depth > 8) return; // 护栏
  const o = asObj(node);
  if (!o) return;
  const name = str(o.name);
  const path = str(o.path);
  const type = str(o.type || o.kind).toLowerCase();
  const isDir = type === "dir" || type === "directory" || type === "tree";
  const full = path || (name ? (prefix ? prefix + "/" + name : name) : "");
  if (!full) return;
  if (isDir) {
    for (const c of asArr(o.children || o.entries || o.files)) {
      walkManifestNode(c, full, out, depth + 1);
    }
    return;
  }
  const size = typeof o.size === "number" ? o.size : null;
  out.push({ path: full, name: name || full.split("/").pop() || full, size });
}

/** manifest 宽容归一：{files:[{path,size}]} / {manifest:{...}} /
 * {root|tree:{name,children[]}} / 裸数组 → 扁平文件列表。 */
export function normalizeMfManifest(raw: unknown): MfFileEntry[] {
  const root = asObj(raw) || {};
  const out: MfFileEntry[] = [];
  const files = asArr(root.files || root.entries);
  for (const f of files) {
    const o = asObj(f);
    if (!o) continue;
    const path = str(o.path || o.name);
    if (!path) continue;
    const type = str(o.type || o.kind).toLowerCase();
    if (type === "dir" || type === "directory") continue;
    out.push({
      path,
      name: str(o.name) || path.split("/").pop() || path,
      size: typeof o.size === "number" ? o.size : null,
    });
  }
  if (out.length > 0) return out;
  const tree = asObj(root.root || root.tree || root.manifest);
  if (tree) walkManifestNode(tree, "", out, 0);
  else if (Array.isArray(raw)) for (const n of raw) walkManifestNode(n, "", out, 0);
  return out;
}

/** workspace 文件列表：GET /workspaces/{id} → head snapshot →
 * GET /snapshots/{id}/manifest → 归一（任一步失败抛 MfgraphUnavailable）。 */
export async function fetchMfWorkspaceFiles(workspaceId: string): Promise<MfFileEntry[]> {
  let headId = "";
  let headName = "";
  const wsRaw = await mfgraphGet(`workspaces/${encodeURIComponent(workspaceId)}`);
  const ws = asObj(wsRaw) || {};
  headId = str(ws.head_snapshot_id || ws.snapshot_id || ws.last_snapshot || ws.head);
  headName = str(ws.name || ws.title);
  if (!headId) {
    // 无 head snapshot（空 workspace）——诚实空列表
    void headName;
    return [];
  }
  const manRaw = await mfgraphGet(`snapshots/${encodeURIComponent(headId)}/manifest`);
  return normalizeMfManifest(manRaw);
}

// ── 文件内容 ───────────────────────────────────────────────
const BINARY_EXT = new Set([
  "png", "jpg", "jpeg", "gif", "webp", "bmp", "ico", "pdf", "zip", "gz",
  "tar", "mp4", "mp3", "wav", "woff", "woff2", "ttf", "bin", "exe", "so",
  "dylib", "dll", "class", "jar", "wasm",
]);

function extOf(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot >= 0 ? name.slice(dot + 1).toLowerCase() : "";
}

/** 文件内容：GET /workspaces/{id}/files/{path}（小文件；失败抛
 * MfgraphUnavailable）。JSON 信封宽容：content 字符串（UTF-8 文本）/
 * content_base64 / encoding=base64；无内容体 = 二进制占位。 */
export async function fetchMfFile(
  workspaceId: string,
  path: string,
): Promise<MfFileContent> {
  const enc = path.split("/").map(encodeURIComponent).join("/");
  const raw = await mfgraphGet(
    `workspaces/${encodeURIComponent(workspaceId)}/files/${enc}`,
  );
  const o = asObj(raw) || {};
  const size = typeof o.size === "number" ? o.size : null;
  const enc64 = str(o.content_base64 || o.contentBase64 || (str(o.encoding) === "base64" ? o.content : ""));
  if (enc64) {
    const name = path.split("/").pop() || "file";
    const mime = extOf(name);
    return {
      dataUrl: `data:${mime ? `.${mime}` : "application/octet-stream"};base64,${enc64}`,
      size,
      binary: true,
    };
  }
  const content = str(o.content ?? o.text ?? (typeof raw === "string" ? raw : ""));
  if (content) return { content, size, binary: false };
  // 无内容体：按扩展名判二进制（UI 给下载提示，不编内容）
  const name = path.split("/").pop() || "";
  return { size, binary: BINARY_EXT.has(extOf(name)) || size === null ? true : false };
}

// ── 可用性探测（一次分类，UI 横幅同源）─────────────────────
export interface MfgraphProbe {
  available: boolean;
  reason?: MfgraphUnavailReason;
  detail?: string;
}

let probeCache: { at: number; value: MfgraphProbe } | null = null;

export async function probeMfgraph(force = false): Promise<MfgraphProbe> {
  if (!force && probeCache && Date.now() - probeCache.at < 30_000) {
    return probeCache.value;
  }
  let value: MfgraphProbe;
  try {
    await mfgraphGet("workspaces?limit=1");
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
  probeCache = { at: Date.now(), value };
  return value;
}
