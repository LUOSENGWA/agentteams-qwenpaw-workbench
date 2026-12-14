// 统一 Knowledge API（service，1412-02 §4.2）响应解析/视图映射纯函数。
//
// 该模块零 window/React/网络依赖，可被 node --test 原生直接加载；
// 所有契约字段都来自 service 的冻结响应（snake_case），这里只做
// 防御性归一化 + UI 视图映射，不在前端重算/合并任何跨 scope 内容。

import type { KnowledgeScope } from "./kbProbe.ts";
import { classifyKnowledgeProbe } from "./kbProbe.ts";

export type KnowledgeScopeKind = "human" | "team" | "agent" | "project";

export interface KnowledgeTreeNode {
  id: string;
  kind: string;
  path: string;
  label: string;
  scope: string;
  group: string;
  virtual: boolean;
  resolved: boolean;
  indexed: boolean;
  originAgent: string;
  updatedAt: string;
}

export interface KnowledgeTreeData {
  scope: string;
  nodes: KnowledgeTreeNode[];
  nextCursor: string;
  stale: boolean;
  degraded: boolean;
}

export interface KnowledgeGraphNode {
  id: string;
  kind: string;
  path: string;
  label: string;
  scope: string;
  virtual: boolean;
  resolved: boolean;
  indexed: boolean;
  originAgent: string;
}

export interface KnowledgeGraphEdge {
  source: string;
  target: string;
  kind: string;
}

export interface KnowledgeGraphData {
  scope: string;
  depth: number;
  nodes: KnowledgeGraphNode[];
  edges: KnowledgeGraphEdge[];
  stale: boolean;
  degraded: boolean;
}

export interface KnowledgeContentData {
  scope: string;
  path: string;
  node: KnowledgeGraphNode;
  content: string;
  contentType: string;
  revision: string;
  updatedAt: string;
  stale: boolean;
  degraded: boolean;
}

export interface KnowledgeSearchHit {
  node: KnowledgeGraphNode;
  score: number;
  snippet: string;
}

export interface KnowledgeSearchData {
  scope: string;
  query: string;
  mode: string;
  hits: KnowledgeSearchHit[];
  total: number;
  degraded: boolean;
  stale: boolean;
}

/** GraphCard 的图视图（节点结构与 GraphNodeLike 兼容）。 */
export interface KnowledgeGraphViewNode {
  id: string;
  name: string;
  virtual: boolean;
  resolved: boolean;
  path: string;
  category: string;
  agent?: string;
}

export interface KnowledgeGraphView {
  nodes: KnowledgeGraphViewNode[];
  edges: { source: string; target: string }[];
}

export interface KnowledgeTreeGroup {
  key: string;
  nodes: KnowledgeTreeNode[];
}

export type KnowledgeFailureKind =
  | "not-wired"
  | "not-deployed"
  | "unauthorized"
  | "forbidden"
  | "error";

const SCOPE_KIND_ORDER: string[] = ["human", "team", "project", "agent"];

const TREE_GROUP_ORDER: string[] = [
  "profile",
  "handoff",
  "experience",
  "skill",
  "prompt",
  "atomic-memory",
  "topic-memory",
  "memory",
  "daily",
  "digest",
  "topic",
  "source",
  "document",
];

function asObject(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function str(value: unknown, fallback = ""): string {
  return typeof value === "string" && value !== "" ? value : fallback;
}

function boolean(value: unknown): boolean {
  return value === true;
}

function number(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function basename(path: string): string {
  const parts = path.split("/").filter(Boolean);
  return parts[parts.length - 1] || "";
}

function graphNode(raw: unknown, fallbackScope = ""): KnowledgeGraphNode {
  const o = asObject(raw);
  const path = str(o.path);
  const id = str(o.id, path);
  return {
    id,
    kind: str(o.kind, "document"),
    path,
    label: str(o.label, basename(path) || id),
    scope: str(o.scope, fallbackScope),
    virtual: boolean(o.virtual),
    resolved: o.resolved !== false,
    indexed: o.indexed !== false,
    originAgent: str(o.origin_agent),
  };
}

export function parseKnowledgeScopes(payload: unknown): KnowledgeScope[] {
  return asArray(asObject(payload).scopes)
    .map((raw) => {
      const o = asObject(raw);
      const id = str(o.id);
      if (!id) return null;
      const kind = str(o.kind) || id.split(":")[0] || "";
      const parent = str(o.parent);
      const indexedAt = str(o.indexed_at);
      const capabilities = asArray(o.capabilities).filter(
        (c): c is string => typeof c === "string",
      );
      const scope: KnowledgeScope = {
        id,
        kind,
        label: str(o.label, id),
        stale: boolean(o.stale),
        capabilities,
      };
      if (parent) scope.parent = parent;
      if (indexedAt) scope.indexedAt = indexedAt;
      return scope;
    })
    .filter((s): s is KnowledgeScope => s !== null);
}

export function parseKnowledgeTree(payload: unknown): KnowledgeTreeData {
  const o = asObject(payload);
  const scope = str(o.scope);
  const nodes = asArray(o.nodes).map((raw) => {
    const n = asObject(raw);
    const path = str(n.path);
    const id = str(n.id, path);
    const scopeId = str(n.scope, scope);
    return {
      id,
      kind: str(n.kind, "document"),
      path,
      label: str(n.label, basename(path) || id),
      scope: scopeId,
      group: str(n.group),
      virtual: boolean(n.virtual),
      resolved: n.resolved !== false,
      indexed: n.indexed !== false,
      originAgent: str(n.origin_agent),
      updatedAt: str(n.updated_at),
    };
  });
  return {
    scope,
    nodes,
    nextCursor: str(o.next_cursor),
    stale: boolean(o.stale),
    degraded: boolean(o.degraded),
  };
}

export function parseKnowledgeGraph(payload: unknown): KnowledgeGraphData {
  const o = asObject(payload);
  const scope = str(o.scope);
  return {
    scope,
    depth: number(o.depth),
    nodes: asArray(o.nodes).map((n) => graphNode(n, scope)),
    edges: asArray(o.edges)
      .map((raw) => {
        const e = asObject(raw);
        const source = str(e.source);
        const target = str(e.target);
        if (!source || !target) return null;
        return { source, target, kind: str(e.kind, "reference") };
      })
      .filter((e): e is KnowledgeGraphEdge => e !== null),
    stale: boolean(o.stale),
    degraded: boolean(o.degraded),
  };
}

export function parseKnowledgeContent(payload: unknown): KnowledgeContentData {
  const o = asObject(payload);
  const scope = str(o.scope);
  const path = str(o.path);
  const nodeRaw = asObject(o.node);
  const node = graphNode(
    Object.keys(nodeRaw).length > 0 ? nodeRaw : { path, scope },
    scope,
  );
  return {
    scope: str(o.scope, node.scope),
    path: path || node.path,
    node,
    content: str(o.content),
    contentType: str(o.content_type),
    revision: str(o.revision),
    updatedAt: str(o.updated_at),
    stale: boolean(o.stale),
    degraded: boolean(o.degraded),
  };
}

export function parseKnowledgeSearch(payload: unknown): KnowledgeSearchData {
  const o = asObject(payload);
  const scope = str(o.scope);
  const hits = asArray(o.hits).map((raw) => {
    const h = asObject(raw);
    return {
      node: graphNode(h.node, scope),
      score: number(h.score),
      snippet: str(h.snippet),
    };
  });
  return {
    scope,
    query: str(o.q, str(o.query)),
    mode: str(o.mode, "keyword"),
    hits,
    total: typeof o.total === "number" ? number(o.total) : hits.length,
    degraded: boolean(o.degraded),
    stale: boolean(o.stale),
  };
}

/** 按四锚点 kind 分组（human/team/project/agent 顺序稳定），供 scope 选择器。 */
export function groupKnowledgeScopes(
  scopes: KnowledgeScope[],
  kindOrder: string[] = SCOPE_KIND_ORDER,
): { kind: string; scopes: KnowledgeScope[] }[] {
  const byKind = new Map<string, KnowledgeScope[]>();
  for (const scope of scopes) {
    const kind = scope.kind || "unknown";
    if (!byKind.has(kind)) byKind.set(kind, []);
    byKind.get(kind)!.push(scope);
  }
  const known = kindOrder.filter((k) => byKind.has(k));
  const extra = [...byKind.keys()]
    .filter((k) => !kindOrder.includes(k))
    .sort((a, b) => a.localeCompare(b));
  return [...known, ...extra].map((kind) => ({
    kind,
    scopes: [...(byKind.get(kind) || [])].sort(
      (a, b) => a.label.localeCompare(b.label) || a.id.localeCompare(b.id),
    ),
  }));
}

/** 知识树按 group（缺省 kind）分组，顺序稳定。 */
export function groupKnowledgeTree(
  nodes: KnowledgeTreeNode[],
  groupOrder: string[] = TREE_GROUP_ORDER,
): KnowledgeTreeGroup[] {
  const byGroup = new Map<string, KnowledgeTreeNode[]>();
  for (const node of nodes) {
    const key = node.group || node.kind || "other";
    if (!byGroup.has(key)) byGroup.set(key, []);
    byGroup.get(key)!.push(node);
  }
  const known = groupOrder.filter((k) => byGroup.has(k));
  const extra = [...byGroup.keys()]
    .filter((k) => !groupOrder.includes(k))
    .sort((a, b) => a.localeCompare(b));
  return [...known, ...extra].map((key) => ({
    key,
    nodes: [...(byGroup.get(key) || [])].sort(
      (a, b) => a.path.localeCompare(b.path) || a.id.localeCompare(b.id),
    ),
  }));
}

/** service 图 → GraphCard 图（label→name、origin_agent→agent）。 */
export function toKnowledgeGraphView(data: KnowledgeGraphData): KnowledgeGraphView {
  return {
    nodes: data.nodes.map((node) => ({
      id: node.id,
      name: node.label || basename(node.path) || node.id,
      virtual: node.virtual,
      resolved: node.resolved,
      path: node.path,
      category: node.kind,
      ...(node.originAgent ? { agent: node.originAgent } : {}),
    })),
    // GraphCard 只用 source/target；边 kind 仍是 service 数据但图卡不需要。
    edges: data.edges.map((e) => ({ source: e.source, target: e.target })),
  };
}

/** 失败分类：复用探测分类 + 区分 401/403（鉴权/权限），UI 据此出文案。 */
export function classifyKnowledgeFailure(
  status: number | null,
  detail: string,
): KnowledgeFailureKind {
  if (status === 401) return "unauthorized";
  if (status === 403) return "forbidden";
  const probe = classifyKnowledgeProbe(status, detail);
  if (probe === "available") return "error";
  return probe;
}
