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
  /** 节点所属 scope（聚合视图保留，供打开内容时定位来源 scope）。 */
  scope?: string;
}

export interface KnowledgeGraphView {
  nodes: KnowledgeGraphViewNode[];
  edges: { source: string; target: string }[];
}

export interface KnowledgeTreeGroup {
  key: string;
  /** 分组显示名（zh 源键，UI 用 tr() 翻译；key 仍保留原始 group 值）。 */
  label: string;
  nodes: KnowledgeTreeNode[];
}

/** scope 分组（含数据面，供 selector 分组标题与默认选择使用）。 */
export interface KnowledgeScopeGroup {
  kind: string;
  /** pc = PowerContext；reme = ReMe（agent 私有工作区）。 */
  plane: KnowledgeDataPlane;
  /** 分组标题 zh 源键（如「个人（human）· PC」「智能体 · ReMe（私有）」）。 */
  label: string;
  scopes: KnowledgeScope[];
}

export type KnowledgeFailureKind =
  | "not-wired"
  | "not-deployed"
  | "unauthorized"
  | "forbidden"
  | "error";

const SCOPE_KIND_ORDER: string[] = ["human", "team", "project", "agent"];

/**
 * 数据面：KB 投影按 scope kind 硬编码分流（service knowledge/indexer.go）——
 * agent scope 来自 ReMe 的 S3 工作区 memory/digest 文件；human/team/project
 * scope 来自 PowerContext 的 artifact（含 atomic-memory）。前端只做展示，
 * 不改变任何 ACL（可见 scope 由 service authz 决定）。
 */
export type KnowledgeDataPlane = "pc" | "reme";

/** Level 1 数据面过滤：全部 / PC / ReMe。 */
export type KnowledgePlaneFilter = "all" | KnowledgeDataPlane;

/** Level 2 归属类型过滤：全部类型 / 四锚点 kind。 */
export type KnowledgeKindFilter = "all" | KnowledgeScopeKind;

/** 聚合视图的虚拟 scope（不用于 content/search 请求）。 */
export const AGGREGATE_VIEW_SCOPE = "aggregate";

/** Level 2 可选 kind（不含 all）：随 Level 1 数据面动态变化。 */
export function kindFiltersForPlane(
  plane: KnowledgePlaneFilter,
): KnowledgeScopeKind[] {
  switch (plane) {
    case "pc":
      return ["human", "team", "project"];
    case "reme":
      return ["agent"];
    default:
      return ["human", "team", "project", "agent"];
  }
}

/** Level 1 数据面选项显示名（zh 源键）。 */
export function knowledgePlaneFilterLabel(
  plane: KnowledgePlaneFilter,
): string {
  if (plane === "all") return "全部";
  return plane === "reme" ? "ReMe" : "PC";
}

/** Level 2 归属类型选项显示名（zh 源键）。 */
export function knowledgeKindFilterLabel(
  kind: KnowledgeKindFilter,
): string {
  return kind === "all" ? "全部类型" : scopeKindLabel(kind);
}

/** 四锚点 kind → 分组中文名（zh 源键）。 */
const SCOPE_KIND_LABELS: Record<string, string> = {
  human: "个人（human）",
  team: "团队",
  project: "项目",
  agent: "智能体",
};

/** 四锚点 kind → 分组标题（kind + 数据面，zh 源键）。 */
const SCOPE_KIND_GROUP_LABELS: Record<string, string> = {
  human: "个人（human）· PC",
  team: "团队 · PC",
  project: "项目 · PC",
  agent: "智能体 · ReMe（私有）",
};

/**
 * 知识树 group / 节点 kind → 中文显示名（zh 源键）。key 原值保留在分组
 * 的 `key` 上，仅用于展示；未收录的 group/kind 回退原文。
 */
export const TREE_GROUP_LABELS: Record<string, string> = {
  profile: "画像",
  handoff: "交接",
  experience: "经验",
  skill: "技能",
  prompt: "提示词",
  "atomic-memory": "原子记忆",
  "topic-memory": "主题记忆",
  memory: "记忆",
  daily: "每日记录",
  digest: "摘要",
  topic: "主题",
  source: "来源",
  document: "文档",
};

/** scope kind → 数据面（agent→ReMe；human/team/project→PowerContext）。 */
export function knowledgePlaneOf(kind: string): KnowledgeDataPlane {
  return kind === "agent" ? "reme" : "pc";
}

/** 数据面短名（产品名，不翻译）。 */
export function knowledgePlaneLabel(kind: string): string {
  return knowledgePlaneOf(kind) === "reme" ? "ReMe" : "PC";
}

/** scope kind → 中文 kind 名（zh 源键，UI 用 tr() 翻译）。 */
export function scopeKindLabel(kind: string): string {
  return SCOPE_KIND_LABELS[kind] || kind;
}

/** scope kind → 分组标题（kind + 数据面，zh 源键，UI 用 tr() 翻译）。 */
export function scopeGroupLabel(kind: string): string {
  return SCOPE_KIND_GROUP_LABELS[kind] || kind;
}

/** 选中 scope 的数据面 tooltip（zh 源键，UI 用 tr() 翻译）。 */
export function scopePlaneTooltip(kind: string): string {
  return knowledgePlaneOf(kind) === "reme"
    ? "数据面：ReMe（智能体私有工作区 memory/digest 文件投影）"
    : "数据面：PowerContext（个人/团队/项目记忆与 artifact 投影）";
}

/** 知识树 group 中文显示名（zh 源键，保留未知 group 原文）。 */
export function treeGroupLabel(group: string): string {
  return TREE_GROUP_LABELS[group] || group;
}

/** 节点 kind 中文显示名（与 group 共用映射，未知 kind 回退原文）。 */
export function nodeKindLabel(kind: string): string {
  return TREE_GROUP_LABELS[kind] || kind;
}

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
): KnowledgeScopeGroup[] {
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
    plane: knowledgePlaneOf(kind),
    label: scopeGroupLabel(kind),
    scopes: [...(byKind.get(kind) || [])].sort(
      (a, b) => a.label.localeCompare(b.label) || a.id.localeCompare(b.id),
    ),
  }));
}

/**
 * 默认 scope 选择（纯函数）：
 * 1. remembered 仍在本可见列表 → 用；
 * 2. L2（非 admin）：优先本人 human scope（可见 human scope 由服务端 ACL
 *    限定为本人；若多个则优先已索引）；
 * 3. 否则按 个人→团队→项目→智能体 取首个有 indexed_at 的非空 scope；
 * 4. 最后回退服务端列表第一个（保持后端顺序）。
 */
export function pickDefaultScope(
  scopes: KnowledgeScope[],
  remembered = "",
  opts: { l2?: boolean } = {},
): string {
  if (remembered && scopes.some((s) => s.id === remembered)) return remembered;
  if (opts.l2) {
    const humans = scopes
      .filter((s) => s.kind === "human")
      .sort((a, b) => a.label.localeCompare(b.label) || a.id.localeCompare(b.id));
    if (humans.length > 0) {
      return (humans.find((s) => Boolean(s.indexedAt)) || humans[0]).id;
    }
  }
  for (const group of groupKnowledgeScopes(scopes)) {
    const indexed = group.scopes.find((s) => Boolean(s.indexedAt));
    if (indexed) return indexed.id;
  }
  return scopes[0]?.id || "";
}

/**
 * 选择器可见 scope：未索引（无 indexed_at）的 scope 默认隐藏，但当前选中
 * 者始终保留；全部未索引时仍返回全部（由 UI 给提示，不伪装成无数据）。
 */
export function visibleKnowledgeScopes(
  scopes: KnowledgeScope[],
  opts: { showEmpty?: boolean; selected?: string } = {},
): KnowledgeScope[] {
  if (opts.showEmpty) return scopes;
  if (!scopes.some((s) => Boolean(s.indexedAt))) return scopes;
  return scopes.filter(
    (s) => Boolean(s.indexedAt) || (opts.selected && s.id === opts.selected),
  );
}

/** Level 1+2 过滤（plane=all/PC/ReMe；kind=all/human/team/project/agent）。 */
export function knowledgeScopesForFilter(
  scopes: KnowledgeScope[],
  opts: { plane: KnowledgePlaneFilter; kind: KnowledgeKindFilter },
): KnowledgeScope[] {
  return scopes.filter((scope) => {
    if (
      opts.plane !== "all" &&
      knowledgePlaneOf(scope.kind) !== opts.plane
    ) {
      return false;
    }
    if (opts.kind !== "all" && scope.kind !== opts.kind) return false;
    return true;
  });
}

export interface ScopeFilterResolution {
  scope: string;
  changed: boolean;
  empty: boolean;
}

/**
 * 级联：Level1/Level2 改变后解析 Level3 的可用 scope。
 * - 当前 scope 仍在新筛选内 → 保留；
 * - 否则在筛选内按 pickDefaultScope 选默认值；
 * - 筛选内无 scope → 清空并标记 empty（UI 给明确提示）。
 */
export function resolveScopeAfterFilter(
  scopes: KnowledgeScope[],
  opts: {
    plane: KnowledgePlaneFilter;
    kind: KnowledgeKindFilter;
    currentScope: string;
    l2?: boolean;
  },
): ScopeFilterResolution {
  const candidates = knowledgeScopesForFilter(scopes, opts);
  if (candidates.length === 0) {
    return { scope: "", changed: opts.currentScope !== "", empty: true };
  }
  if (opts.currentScope && candidates.some((s) => s.id === opts.currentScope)) {
    return { scope: opts.currentScope, changed: false, empty: false };
  }
  return {
    scope: pickDefaultScope(candidates, "", { l2: opts.l2 }),
    changed: true,
    empty: false,
  };
}

export interface KnowledgeFilterCascadeResult {
  plane: KnowledgePlaneFilter;
  kind: KnowledgeKindFilter;
  scope: string;
  changed: boolean;
  empty: boolean;
}

/**
 * Level1 改变的级联：Level2 重置为「全部类型」，Level3 按新 plane+all
 * 解析（保留当前 scope 仅当它仍在新筛选内）。
 */
export function cascadeKnowledgePlane(
  scopes: KnowledgeScope[],
  opts: {
    plane: KnowledgePlaneFilter;
    currentScope: string;
    l2?: boolean;
  },
): KnowledgeFilterCascadeResult {
  const kind: KnowledgeKindFilter = "all";
  const res = resolveScopeAfterFilter(scopes, {
    plane: opts.plane,
    kind,
    currentScope: opts.currentScope,
    l2: opts.l2,
  });
  return { plane: opts.plane, kind, ...res };
}

/** Level2 改变的级联：筛选内的 scope 保留，否则按当前 plane+kind 选默认。 */
export function cascadeKnowledgeKind(
  scopes: KnowledgeScope[],
  opts: {
    plane: KnowledgePlaneFilter;
    kind: KnowledgeKindFilter;
    currentScope: string;
    l2?: boolean;
  },
): KnowledgeFilterCascadeResult {
  const res = resolveScopeAfterFilter(scopes, {
    plane: opts.plane,
    kind: opts.kind,
    currentScope: opts.currentScope,
    l2: opts.l2,
  });
  return { plane: opts.plane, kind: opts.kind, ...res };
}

/**
 * 聚合视图的 scope 集合：Level1+2 过滤后，沿用「未索引默认隐藏」开关。
 * 注意：不保留当前单 scope 例外（聚合是筛选后的全体）。
 */
export function aggregateKnowledgeScopes(
  scopes: KnowledgeScope[],
  opts: {
    plane: KnowledgePlaneFilter;
    kind: KnowledgeKindFilter;
    showEmpty?: boolean;
  },
): KnowledgeScope[] {
  return visibleKnowledgeScopes(
    knowledgeScopesForFilter(scopes, opts),
    { showEmpty: opts.showEmpty },
  );
}

export interface ScopedKnowledgeTree {
  scope: string;
  data: KnowledgeTreeData;
}

export interface ScopedKnowledgeGraph {
  scope: string;
  data: KnowledgeGraphData;
}

function aggregateNodeId(scope: string, id: string): string {
  return `${scope}::${id}`;
}

/**
 * 合并多个 scope 的 tree：节点 id 以 `<scope>::` 前缀避免冲突，保留
 * `scope` 归属字段；同 id 去重；stale/degraded 取 OR；不合并 cursor。
 */
export function mergeKnowledgeTrees(
  entries: ScopedKnowledgeTree[],
): KnowledgeTreeData {
  const nodes = new Map<string, KnowledgeTreeNode>();
  let stale = false;
  let degraded = false;
  for (const entry of entries) {
    stale = stale || entry.data.stale;
    degraded = degraded || entry.data.degraded;
    for (const node of entry.data.nodes) {
      const owner = node.scope || entry.scope;
      const id = aggregateNodeId(owner, node.id);
      if (!nodes.has(id)) nodes.set(id, { ...node, id, scope: owner });
    }
  }
  return {
    scope: AGGREGATE_VIEW_SCOPE,
    nodes: [...nodes.values()].sort((a, b) => a.id.localeCompare(b.id)),
    nextCursor: "",
    stale,
    degraded,
  };
}

/**
 * 合并多个 scope 的 graph：节点 id 与边端点统一加 `<scope>::` 前缀，
 * 保留节点 scope 归属；节点按 id 去重、边按 (source,target,kind) 去重；
 * stale/degraded 取 OR；depth 取各 scope 最大值。
 */
export function mergeKnowledgeGraphs(
  entries: ScopedKnowledgeGraph[],
): KnowledgeGraphData {
  const nodes = new Map<string, KnowledgeGraphNode>();
  const edges = new Map<string, KnowledgeGraphEdge>();
  let stale = false;
  let degraded = false;
  let depth = 0;
  for (const entry of entries) {
    stale = stale || entry.data.stale;
    degraded = degraded || entry.data.degraded;
    depth = Math.max(depth, entry.data.depth);
    const idByLocal = new Map<string, string>();
    for (const node of entry.data.nodes) {
      const owner = node.scope || entry.scope;
      const id = aggregateNodeId(owner, node.id);
      idByLocal.set(node.id, id);
      if (!nodes.has(id)) nodes.set(id, { ...node, id, scope: owner });
    }
    for (const edge of entry.data.edges) {
      const source =
        idByLocal.get(edge.source) ?? aggregateNodeId(entry.scope, edge.source);
      const target =
        idByLocal.get(edge.target) ?? aggregateNodeId(entry.scope, edge.target);
      const key = `${source}\u0000${target}\u0000${edge.kind}`;
      if (!edges.has(key)) {
        edges.set(key, { source, target, kind: edge.kind });
      }
    }
  }
  return {
    scope: AGGREGATE_VIEW_SCOPE,
    depth,
    nodes: [...nodes.values()].sort((a, b) => a.id.localeCompare(b.id)),
    edges: [...edges.values()].sort(
      (a, b) =>
        a.source.localeCompare(b.source) ||
        a.target.localeCompare(b.target) ||
        a.kind.localeCompare(b.kind),
    ),
    stale,
    degraded,
  };
}

/**
 * 有界并发（默认聚合用 4）：保持输入顺序；单个 worker 失败以
 * PromiseSettledResult.rejected 返回，不中断其余任务。
 */
export async function settleWithConcurrency<T, R>(
  items: readonly T[],
  limit: number,
  worker: (item: T, index: number) => Promise<R>,
): Promise<PromiseSettledResult<R>[]> {
  if (items.length === 0) return [];
  const results: PromiseSettledResult<R>[] = new Array(items.length);
  let next = 0;
  const width = Math.max(1, Math.min(Math.floor(limit) || 1, items.length));
  const run = async (): Promise<void> => {
    while (true) {
      const index = next++;
      if (index >= items.length) return;
      try {
        results[index] = {
          status: "fulfilled",
          value: await worker(items[index], index),
        };
      } catch (reason) {
        results[index] = { status: "rejected", reason };
      }
    }
  };
  await Promise.all(Array.from({ length: width }, () => run()));
  return results;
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
    label: treeGroupLabel(key),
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
      ...(node.scope ? { scope: node.scope } : {}),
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
