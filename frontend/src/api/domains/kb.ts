// 知识库域（/kb/*）：远端 workspace 档案/文件/图谱/跨 Worker 搜索。

import { httpErrorDetail, httpErrorStatus, requestJson, requestJsonConditional } from "../shared";
import { cachedRequest, conditionalValue, NOT_MODIFIED } from "../../requestCache";

// W3 知识库——宿主 ReMe 记忆类型。15.29 屎山清理：memory 取数簇函数已退役
// （无 UI 承载），仅保留 MemorySection 段语义（kb/types.ts 在用）。
export type MemorySection = "daily" | "digest";

// 15.29 屎山清理：旧 memory 取数簇（fetchMemoryGraph/fetchMemoryStatus/
// reindexMemory/listMemoryFiles/loadMemoryFile）与 fetchAgentIdList 全零
// 引用（无 memory UI 承载、KB 已改走 getSelectedAgentId 正源）→ 退役。
// 类型 MemorySection 保留（kb/types.ts 在用的「daily|digest」段语义）。

// ── 远端团队知识库（用户定位）────────────────────────
// 数据通道：插件后端 → Controller Docker API 代理（docker/v1.41/
// containers/{worker}/archive?path=...，GET 只读恒放行）→ 读 Worker
// 容器内 .qwenpaw/workspaces/default（MEMORY.md + memory/ + SOUL.md）。
// 鉴权（1.2.8+ 统一 Matrix）：插件后端用 controller_auth.preferred_controller_token()
// 优选会话 Matrix token（L1 = 管理员权限直读；L2 = 自身 token，/docker/ = 403
// → 插件回落 Controller workers API = 团队作用域清单）。仅无任何可用凭据
// （未 Matrix 登录 + 无显式 token）才 401 → 组件降级本地。
// ────────────────────────────────────────────────────────────────────

export interface KbAgent {
  name: string;
  container: string;
  state: string;
  kind: "worker" | "manager";
  team?: string;
  role?: "leader" | "worker" | "critic";
  /** ：runtime 判定字段（controller 透传；
   * 旧 controller / manager 无此字段 = undefined，降级为仅按 runtime 判定）。 */
  runtime?: string;
  runtimeDeprecated?: boolean;
}

export interface KbFileItem {
  path: string;
  name: string;
  size: number;
  mtime: number;
  /** 四分类（对齐 QwenPaw 文件管理）：
 * profile=档案 / daily=日记 / digest=知识库 / file=文件 */
  category?: string;
  /** false=非文本/符号链接文件——列出但不可点开
 * （工作区目录诚实镜像；缺省=true 兼容旧响应）。 */
  openable?: boolean;
  /** 符号链接文件（目标=文件/断链）。 */
  symlink?: boolean;
}

/** 远端 workspace 顶层目录（只列不展开）。 */
export interface KbDirItem {
  path: string;
  name: string;
  isdir: boolean;
  category?: string;
  /** 目录是符号链接（find -H 展开时跟随）。 */
  symlink?: boolean;
}

interface KbTree {
  agent: string;
  workspace: string;
  files: KbFileItem[];
  /** workspace 顶层目录（文件分类展示用）。 */
  dirs: KbDirItem[];
  count: number;
}

interface KbDirList {
  agent: string;
  dir: string;
  files: KbFileItem[];
  dirs: KbDirItem[];
}

interface KbFileContent {
  path: string;
  size: number;
  content: string;
}

interface KbGraphData {
  agent: string;
  nodes: { id: string; name: string; category: string; virtual: boolean }[];
  edges: { source: string; target: string }[];
  file_count: number;
}

/** 远端 Agent 清单（需 Controller token；401 = 未配置 → 调用方降级）。
 * cachedRequest 包裹（kb/agents，30s）。批次 4（P1 etagMiddleware 白名单）：
 * 再验证走条件请求（If-None-Match → 304 保旧值 / 200 带新 ETag 回写）。 */
export async function fetchKbAgents(): Promise<KbAgent[]> {
  return cachedRequest("kb/agents", 30000, async (etag?: string) => {
    const { payload, response } = await requestJsonConditional(
      "/agentteams-proxy/kb/agents",
      etag,
    );
    if (payload === NOT_MODIFIED) return NOT_MODIFIED;
    const raw = payload as Record<string, unknown>;
    const agents = Array.isArray(raw.agents) ? raw.agents : [];
    return conditionalValue(
      agents as KbAgent[],
      response?.headers.get("etag") ?? null,
    );
  }, { tags: ["kb"] });
}

/** 30s 缓存（列表类；key=agent——多 worker 独立条目）。
 * 批次 4（P1 etagMiddleware 白名单「kb 树」）：再验证走条件请求。 */
export function fetchKbTree(agent: string): Promise<KbTree> {
  return cachedRequest(`kb:tree:${agent}`, 30_000, async (etag?: string) => {
    const { payload, response } = await requestJsonConditional(
      `/agentteams-proxy/kb/${encodeURIComponent(agent)}/tree`,
      etag,
    );
    if (payload === NOT_MODIFIED) return NOT_MODIFIED;
    const raw = payload as Record<string, unknown>;
    return conditionalValue({
      agent: String(raw.agent ?? agent),
      workspace: String(raw.workspace ?? ""),
      files: (Array.isArray(raw.files) ? raw.files : []) as KbFileItem[],
      dirs: (Array.isArray(raw.dirs) ? raw.dirs : []) as KbDirItem[],
      count: typeof raw.count === "number" ? raw.count : 0,
    }, response?.headers.get("etag") ?? null);
  }, { tags: ["kb"] });
}

/** 目录懒加载（知识库目录树展开，工作区子目录文件可见可开）。
 * 30s 缓存（key=agent+dir 全参数）。批次 4（P1 etagMiddleware 白名单
 * 「kb 树」）：再验证走条件请求。 */
export function fetchKbDir(
  agent: string,
  dir: string,
): Promise<KbDirList> {
  return cachedRequest(`kb:dir:${agent}:${dir}`, 30_000, async (etag?: string) => {
    const { payload, response } = await requestJsonConditional(
      `/agentteams-proxy/kb/${encodeURIComponent(agent)}/ls?dir=${encodeURIComponent(dir)}`,
      etag,
    );
    if (payload === NOT_MODIFIED) return NOT_MODIFIED;
    const raw = payload as Record<string, unknown>;
    return conditionalValue({
      agent: String(raw.agent ?? agent),
      dir: String(raw.dir ?? dir),
      files: (Array.isArray(raw.files) ? raw.files : []) as KbFileItem[],
      dirs: (Array.isArray(raw.dirs) ? raw.dirs : []) as KbDirItem[],
    }, response?.headers.get("etag") ?? null);
  }, { tags: ["kb"] });
}

/** 不缓存：按需点开的大载荷（文件内容可能数十 KB+），缓存收益低、
 * 内存压力高（LRU 300 条上限下大条目挤占小条目）。 */
export async function fetchKbFile(
  agent: string,
  path: string,
): Promise<KbFileContent> {
  const raw = (await requestJson(
    `/agentteams-proxy/kb/${encodeURIComponent(agent)}/file?path=${encodeURIComponent(path)}`,
  )) as Record<string, unknown>;
  return {
    path: String(raw.path ?? path),
    size: typeof raw.size === "number" ? raw.size : 0,
    content: String(raw.content ?? ""),
  };
}

/** 30s 缓存（key=agent）。批次 4（P1 etagMiddleware 白名单「kb 树」）：
 * 再验证走条件请求。 */
export function fetchKbGraph(agent: string): Promise<KbGraphData> {
  return cachedRequest(`kb:graph:${agent}`, 30_000, async (etag?: string) => {
    const { payload, response } = await requestJsonConditional(
      `/agentteams-proxy/kb/${encodeURIComponent(agent)}/graph`,
      etag,
    );
    if (payload === NOT_MODIFIED) return NOT_MODIFIED;
    const raw = payload as Record<string, unknown>;
    return conditionalValue({
      agent: String(raw.agent ?? agent),
      nodes: (Array.isArray(raw.nodes) ? raw.nodes : []) as KbGraphData["nodes"],
      edges: (Array.isArray(raw.edges) ? raw.edges : []) as KbGraphData["edges"],
      file_count: typeof raw.file_count === "number" ? raw.file_count : 0,
    }, response?.headers.get("etag") ?? null);
  }, { tags: ["kb"] });
}

// ── 团队知识库深化（跨 Worker 搜索 + 聚合图谱）────────────

export interface KbSearchMatch {
  agent: string;
  path: string;
  line: number;
  snippet: string;
}

/** 不缓存：用户触发的搜索（自由文本 query 空间无界，缓存命中率趋零）。 */
export async function fetchKbSearch(
  q: string,
  agents?: string,
): Promise<{ query: string; matches: KbSearchMatch[]; count: number; agents: string[] }> {
  const params = new URLSearchParams({ q });
  if (agents) params.set("agents", agents);
  return (await requestJson(
    `/agentteams-proxy/kb/search?${params.toString()}`,
  )) as { query: string; matches: KbSearchMatch[]; count: number; agents: string[] };
}

/** 30s 缓存（key 含 agents 全参数；agents 缺省="all" 单键）。
 * 批次 4（P1 etagMiddleware 白名单「kb 树」）：再验证走条件请求。 */
export function fetchKbGraphMerged(
  agents?: string,
): Promise<{ nodes: KbGraphData["nodes"]; edges: KbGraphData["edges"]; agents: string[] }> {
  return cachedRequest(`kb:graph-merged:${agents || "all"}`, 30_000, async (etag?: string) => {
    const params = agents ? `?agents=${encodeURIComponent(agents)}` : "";
    const { payload, response } = await requestJsonConditional(
      `/agentteams-proxy/kb/graph/merged${params}`,
      etag,
    );
    if (payload === NOT_MODIFIED) return NOT_MODIFIED;
    const raw = payload as Record<string, unknown>;
    return conditionalValue({
      nodes: (Array.isArray(raw.nodes) ? raw.nodes : []) as KbGraphData["nodes"],
      edges: (Array.isArray(raw.edges) ? raw.edges : []) as KbGraphData["edges"],
      agents: (Array.isArray(raw.agents) ? raw.agents : []) as string[],
    }, response?.headers.get("etag") ?? null);
  }, { tags: ["kb"] });
}

import { classifyKnowledgeProbe } from "../../lib/kbProbe";
import type { KnowledgeProbeResult } from "../../lib/kbProbe";
export { classifyKnowledgeProbe } from "../../lib/kbProbe";
export type { KnowledgeProbeStatus, KnowledgeScope, KnowledgeProbeResult } from "../../lib/kbProbe";

/** 探测（不缓存：探测轻量且状态要新鲜；组件每进入页面调一次）。
 * 永不抛错：网络层失败 → {status:"error"}。 */
export async function probeKnowledgeScopes(): Promise<KnowledgeProbeResult> {
  try {
    const raw = (await requestJson(
      "/agentteams-proxy/controller/api/v1/knowledge/scopes",
    )) as Record<string, unknown>;
    const list = Array.isArray(raw.scopes) ? raw.scopes : [];
    const scopes = list.map((s) => {
      const o = (s || {}) as Record<string, unknown>;
      return {
        id: typeof o.id === "string" ? o.id : "",
        kind: typeof o.kind === "string" ? o.kind : "",
        label: typeof o.label === "string" ? o.label : "",
        parent: typeof o.parent === "string" ? o.parent : undefined,
        stale: o.stale === true,
        indexedAt: typeof o.indexed_at === "string" ? o.indexed_at : undefined,
        capabilities: Array.isArray(o.capabilities)
          ? (o.capabilities as string[])
          : [],
      };
    });
    return { status: "available", scopes };
  } catch (e) {
    const status = httpErrorStatus(e) ?? null;
    const detail =
      httpErrorDetail(e) || (e instanceof Error ? e.message : String(e));
    return { status: classifyKnowledgeProbe(status, detail), scopes: [], detail };
  }
}

