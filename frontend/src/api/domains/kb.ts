// 知识库域：统一 service Knowledge API（1412-02 §4.2，经 controller 代理）。
//
// 数据通道：workbench → 插件 catch-all → controller /api/v1/knowledge/*
// → agentteams-service 六路由（scopes/tree/graph/content/search/reindex）。
// 旧 QwenPaw 文件通道（插件 /kb/*、Docker workspace-files）已从本页退出：
// 本模块不再引用 /agentteams-proxy/kb/：防止任何静默 legacy fallback。

import { requestJson } from "../shared";
import {
  parseKnowledgeContent,
  parseKnowledgeGraph,
  parseKnowledgeScopes,
  parseKnowledgeSearch,
  parseKnowledgeTree,
} from "../../lib/knowledgeService";
import {
  parseKnowledgeHierarchy,
} from "../../lib/knowledgeHierarchy";
import type {
  KnowledgeContentData,
  KnowledgeGraphData,
  KnowledgeSearchData,
  KnowledgeTreeData,
} from "../../lib/knowledgeService";
import type {
  KnowledgeHierarchy,
} from "../../lib/knowledgeHierarchy";
import type { KnowledgeScope } from "../../lib/kbProbe";

export { classifyKnowledgeProbe } from "../../lib/kbProbe";
export type {
  KnowledgeProbeStatus,
  KnowledgeScope,
  KnowledgeProbeResult,
} from "../../lib/kbProbe";
export type {
  KnowledgeContentData,
  KnowledgeGraphData,
  KnowledgeGraphEdge,
  KnowledgeGraphNode,
  KnowledgeSearchData,
  KnowledgeSearchHit,
  KnowledgeTreeData,
  KnowledgeTreeNode,
} from "../../lib/knowledgeService";
export type {
  KnowledgeHierarchy,
  KnowledgeHierarchyKind,
  KnowledgeHierarchyNode,
  KnowledgeHierarchyRoot,
} from "../../lib/knowledgeHierarchy";

const KNOWLEDGE_BASE = "/agentteams-proxy/controller/api/v1/knowledge";
// BFF-owned route (not the controller passthrough): it caches the hierarchy
// response and reports `available:false` for an older/undeployed controller.
const KNOWLEDGE_HIERARCHY = "/agentteams-proxy/knowledge/hierarchy";

/** scope id = "<kind>:<owner>" 是单个路径段；保留冒号分隔，只编码各段内容。 */
function scopeSegment(scope: string): string {
  return scope
    .split(":")
    .map((part) => encodeURIComponent(part))
    .join(":");
}

function getKnowledge(path: string): Promise<unknown> {
  // 读接口统一 30s 超时（controller/service 冷窗有界；超时由 UI 报错可重试）。
  return requestJson(path, undefined, 30000);
}

/** GET /api/v1/knowledge/scopes —— 调用者可见的四锚点 scope + capabilities。 */
export async function fetchKnowledgeScopes(): Promise<KnowledgeScope[]> {
  return parseKnowledgeScopes(await getKnowledge(`${KNOWLEDGE_BASE}/scopes`));
}

/**
 * GET /knowledge/hierarchy — controller-owned relationship tree (humans,
 * teams, projects) for KB navigation.  Feature-detect against this result and
 * fall back to the flat scope selector when it is unavailable.
 */
export async function fetchKnowledgeHierarchy(
  opts?: { force?: boolean },
): Promise<KnowledgeHierarchy> {
  return parseKnowledgeHierarchy(
    await getKnowledge(
      `${KNOWLEDGE_HIERARCHY}${opts?.force ? "?force=1" : ""}`,
    ),
  );
}

/** GET /api/v1/knowledge/{scope}/tree?group=&cursor= */
export async function fetchKnowledgeTree(
  scope: string,
  opts?: { group?: string; cursor?: string },
): Promise<KnowledgeTreeData> {
  const params = new URLSearchParams();
  if (opts?.group) params.set("group", opts.group);
  if (opts?.cursor) params.set("cursor", opts.cursor);
  const query = params.toString();
  return parseKnowledgeTree(
    await getKnowledge(
      `${KNOWLEDGE_BASE}/${scopeSegment(scope)}/tree${query ? `?${query}` : ""}`,
    ),
  );
}

/** GET /api/v1/knowledge/{scope}/graph?depth=2 */
export async function fetchKnowledgeGraph(
  scope: string,
): Promise<KnowledgeGraphData> {
  return parseKnowledgeGraph(
    await getKnowledge(
      `${KNOWLEDGE_BASE}/${scopeSegment(scope)}/graph?depth=2`,
    ),
  );
}

/** GET /api/v1/knowledge/{scope}/content?path= */
export async function fetchKnowledgeContent(
  scope: string,
  path: string,
): Promise<KnowledgeContentData> {
  const params = new URLSearchParams({ path });
  return parseKnowledgeContent(
    await getKnowledge(
      `${KNOWLEDGE_BASE}/${scopeSegment(scope)}/content?${params.toString()}`,
    ),
  );
}

/** GET /api/v1/knowledge/{scope}/search?q=&mode= */
export async function fetchKnowledgeSearch(
  scope: string,
  q: string,
  mode: "keyword" | "hybrid" = "keyword",
): Promise<KnowledgeSearchData> {
  const params = new URLSearchParams({ q, mode });
  return parseKnowledgeSearch(
    await getKnowledge(
      `${KNOWLEDGE_BASE}/${scopeSegment(scope)}/search?${params.toString()}`,
    ),
  );
}
