// Controller knowledge navigation hierarchy (GET /api/v1/knowledge/hierarchy)
// response parsing + pure tree helpers.  The controller owns the relationship
// tree; /api/v1/knowledge/scopes remains the KB read ACL/index catalog.  The UI
// must intersect the two before opening or aggregating any node.

import type { KnowledgeScope } from "./kbProbe.ts";
import type {
  KnowledgeDataPlane,
  KnowledgePlaneFilter,
} from "./knowledgeService.ts";
import { knowledgePlaneOf, scopeKindLabel } from "./knowledgeService.ts";

export type KnowledgeHierarchyKind =
  | "human"
  | "team"
  | "project"
  | "project_node"
  | "agent"
  | string;

export type KnowledgeHierarchyRoot = "teams" | "humans" | "projects";

export interface KnowledgeHierarchyNode {
  id: string;
  kind: KnowledgeHierarchyKind;
  label: string;
  scopeId: string | null;
  dataPlane: KnowledgeDataPlane;
  aggregatable: boolean;
  children: KnowledgeHierarchyNode[];
  accessibleTeams?: string[];
  teamId?: string;
  nodeType?: string;
  role?: string;
}

export interface KnowledgeHierarchy {
  available: boolean;
  humans: KnowledgeHierarchyNode[];
  teams: KnowledgeHierarchyNode[];
  projects: KnowledgeHierarchyNode[];
  projectNodesAvailable: boolean;
  warnings: string[];
}

export interface KnowledgeHierarchyFlatNode {
  /** Stable path across a root forest: "<kind>:<id>/<kind>:<id>/…". */
  key: string;
  node: KnowledgeHierarchyNode;
  depth: number;
  parentKey: string;
}

export interface KnowledgeHierarchyChildGroup {
  kind: string;
  label: string;
  nodes: KnowledgeHierarchyNode[];
}

export type KnowledgeHierarchyNodeStatus =
  | "available"
  | "unindexed"
  | "unreadable"
  | "display_only";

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

function parseNode(raw: unknown): KnowledgeHierarchyNode | null {
  const o = asObject(raw);
  const id = str(o.id);
  if (!id) return null;
  const kind = str(o.kind, "agent");
  const label = str(o.label, id);
  const scopeIdRaw = o.scopeId;
  const scopeId =
    typeof scopeIdRaw === "string" && scopeIdRaw ? scopeIdRaw : null;
  const plane = o.dataPlane === "reme" || o.dataPlane === "pc"
    ? (o.dataPlane as KnowledgeDataPlane)
    : (kind === "agent" ? "reme" : "pc");
  // Kept for diagnostics only.  The controller contract currently marks
  // human/project_node (and sometimes container) nodes false, but the KB
  // aggregation affordance is derived from per-plane /knowledge/scopes
  // subtree coverage so every hierarchy level can aggregate.
  const aggregatable = o.aggregatable === true;
  const children = asArray(o.children)
    .map(parseNode)
    .filter((n): n is KnowledgeHierarchyNode => n !== null);
  const node: KnowledgeHierarchyNode = {
    id,
    kind,
    label,
    scopeId,
    dataPlane: plane,
    aggregatable,
    children,
  };
  const accessibleTeams = asArray(o.accessibleTeams).filter(
    (t): t is string => typeof t === "string" && t !== "",
  );
  if (accessibleTeams.length > 0) node.accessibleTeams = accessibleTeams;
  const teamId = str(o.teamId);
  if (teamId) node.teamId = teamId;
  const nodeType = str(o.nodeType);
  if (nodeType) node.nodeType = nodeType;
  const role = str(o.role);
  if (role) node.role = role;
  return node;
}

export function parseKnowledgeHierarchy(payload: unknown): KnowledgeHierarchy {
  const o = asObject(payload);
  const available = o.available !== false && Object.keys(o).length > 0;
  const rootsRaw = o.humans ?? o.teams ?? o.projects;
  if (available && rootsRaw === undefined) {
    // A payload without any root collection is not a usable hierarchy.
    return {
      available: false,
      humans: [],
      teams: [],
      projects: [],
      projectNodesAvailable: false,
      warnings: [],
    };
  }
  const parseRoot = (value: unknown): KnowledgeHierarchyNode[] =>
    asArray(value)
      .map(parseNode)
      .filter((n): n is KnowledgeHierarchyNode => n !== null);
  return {
    available,
    humans: parseRoot(o.humans),
    teams: parseRoot(o.teams),
    projects: parseRoot(o.projects),
    projectNodesAvailable: o.projectNodesAvailable === true,
    warnings: asArray(o.warnings).filter(
      (w): w is string => typeof w === "string" && w !== "",
    ),
  };
}

/** Feature-detect gate: only an explicit available hierarchy replaces the legacy selector. */
export function isKnowledgeHierarchyAvailable(
  hierarchy: KnowledgeHierarchy | null,
): hierarchy is KnowledgeHierarchy {
  return !!hierarchy && hierarchy.available === true;
}

/** Stable node segment used in cascade keys: "<kind>:<id>". */
export function hierarchyNodeKey(node: KnowledgeHierarchyNode): string {
  return `${node.kind}:${node.id}`;
}

/** Full root-to-node cascade key: "<kind>:<id>/<kind>:<id>/…". */
export function hierarchyChainKey(chain: KnowledgeHierarchyNode[]): string {
  return chain.map(hierarchyNodeKey).join("/");
}

/** Flatten a root forest for indented tree rendering and keyed state. */
export function flattenKnowledgeHierarchy(
  nodes: KnowledgeHierarchyNode[],
  parentKey = "",
  depth = 0,
): KnowledgeHierarchyFlatNode[] {
  const out: KnowledgeHierarchyFlatNode[] = [];
  for (const node of nodes) {
    const segment = hierarchyNodeKey(node);
    const key = parentKey ? `${parentKey}/${segment}` : segment;
    out.push({ key, node, depth, parentKey });
    out.push(...flattenKnowledgeHierarchy(node.children, key, depth + 1));
  }
  return out;
}

/**
 * Resolve a cascade key back to its root-to-node chain.  Node keys (not
 * scope ids) identify the selection because hierarchy containers may have no
 * own scope at all.
 */
export function hierarchyPathForKey(
  hierarchy: KnowledgeHierarchy,
  root: KnowledgeHierarchyRoot,
  key: string,
): KnowledgeHierarchyNode[] {
  if (!key) return [];
  const flat = flattenKnowledgeHierarchy(hierarchy[root]);
  const byKey = new Map(flat.map((item) => [item.key, item]));
  let current = byKey.get(key);
  if (!current) return [];
  const out: KnowledgeHierarchyNode[] = [];
  while (current) {
    out.unshift(current.node);
    if (!current.parentKey) break;
    current = byKey.get(current.parentKey);
  }
  return out;
}

/** Root nodes for one entry point (teams is the default entry). */
export function hierarchyRootNodes(
  hierarchy: KnowledgeHierarchy,
  root: KnowledgeHierarchyRoot,
): KnowledgeHierarchyNode[] {
  return hierarchy[root];
}

/** All nodes under one root grouped by kind (stable known-kind order). */
export function groupHierarchyChildrenByKind(
  nodes: KnowledgeHierarchyNode[],
): KnowledgeHierarchyChildGroup[] {
  const byKind = new Map<string, KnowledgeHierarchyNode[]>();
  for (const node of nodes) {
    if (!byKind.has(node.kind)) byKind.set(node.kind, []);
    byKind.get(node.kind)!.push(node);
  }
  const order = ["human", "team", "project", "project_node", "agent"];
  const known = order.filter((kind) => byKind.has(kind));
  const extra = [...byKind.keys()]
    .filter((kind) => !order.includes(kind))
    .sort((a, b) => a.localeCompare(b));
  return [...known, ...extra].map((kind) => ({
    kind,
    label: hierarchyKindLabel(kind),
    nodes: [...(byKind.get(kind) || [])],
  }));
}

/** Path from the selected root object down to a scope-bearing node. */
export function hierarchyPathForScope(
  hierarchy: KnowledgeHierarchy,
  root: KnowledgeHierarchyRoot,
  scopeId: string,
): KnowledgeHierarchyNode[] {
  if (!scopeId) return [];
  const search = (
    nodes: KnowledgeHierarchyNode[],
    trail: KnowledgeHierarchyNode[],
  ): KnowledgeHierarchyNode[] => {
    for (const node of nodes) {
      const next = [...trail, node];
      if (node.scopeId === scopeId) return next;
      const child = search(node.children, next);
      if (child.length > 0) return child;
    }
    return [];
  };
  return search(hierarchy[root], []);
}

/** First non-empty root, preserving team-first entry priority. */
export function pickDefaultHierarchyRoot(
  hierarchy: KnowledgeHierarchy,
): KnowledgeHierarchyRoot {
  for (const root of ["teams", "humans", "projects"] as const) {
    if (hierarchy[root].length > 0) return root;
  }
  return "teams";
}

export function scopeById(scopes: KnowledgeScope[]): Map<string, KnowledgeScope> {
  return new Map(scopes.map((scope) => [scope.id, scope]));
}

/**
 * Resolve a hierarchy node's own scope against the KB scope catalog.
 * - missing scopeId → display only (the node may still be a navigable and
 *   aggregatable grouping level);
 * - scope not in /knowledge/scopes → unreadable (ACL boundary);
 * - scope in catalog but no indexed_at → unindexed;
 * - otherwise available for selection.
 */
export function hierarchyNodeStatus(
  node: KnowledgeHierarchyNode,
  scopes: Map<string, KnowledgeScope>,
): KnowledgeHierarchyNodeStatus {
  if (!node.scopeId) return "display_only";
  const scope = scopes.get(node.scopeId);
  if (!scope) return "unreadable";
  if (!scope.indexedAt) return "unindexed";
  return "available";
}

/** human/team/project are navigation containers, not just KB scope leaves. */
export function isHierarchyContainerNode(
  node: KnowledgeHierarchyNode,
): boolean {
  return (
    node.kind === "human" ||
    node.kind === "team" ||
    node.kind === "project"
  );
}

/**
 * The node's own scope is openable under the current data plane:
 * present in /knowledge/scopes, indexed, and its scope kind maps to PC/ReMe.
 * The scope kind (not the hierarchy node's own dataPlane hint) is authoritative.
 */
export function hierarchyNodeOwnScopeSelectable(
  node: KnowledgeHierarchyNode,
  scopes: Map<string, KnowledgeScope>,
  plane: KnowledgePlaneFilter = "all",
): boolean {
  if (!node.scopeId) return false;
  if (hierarchyNodeStatus(node, scopes) !== "available") return false;
  const scope = scopes.get(node.scopeId);
  if (!scope) return false;
  if (plane !== "all" && knowledgePlaneOf(scope.kind) !== plane) return false;
  return true;
}

/**
 * All KB scopes in a node's subtree that belong to the active data plane:
 * the node's own scope (when it matches) plus every descendant scope (human,
 * team, project, project_node, agent …), intersected with /knowledge/scopes
 * and deduplicated by scope id.
 *
 * PC = human/team/project scopes; ReMe = agent scopes (scope kind is the
 * authority, per the service projection).  Readable-but-unindexed scopes
 * count; unreadable scopes are absent from /knowledge/scopes and never count.
 * This is a full-subtree set, so every hierarchy level can aggregate the
 * agent/PC scopes below it, including its own scope when it matches.
 */
export function hierarchyAggregateScopes(
  node: KnowledgeHierarchyNode,
  scopes: Map<string, KnowledgeScope>,
  plane: KnowledgePlaneFilter = "all",
): KnowledgeScope[] {
  const out: KnowledgeScope[] = [];
  const seen = new Set<string>();
  const visit = (current: KnowledgeHierarchyNode): void => {
    if (current.scopeId && !seen.has(current.scopeId)) {
      const scope = scopes.get(current.scopeId);
      if (
        scope &&
        (plane === "all" || knowledgePlaneOf(scope.kind) === plane)
      ) {
        seen.add(scope.id);
        out.push(scope);
      }
    }
    for (const child of current.children) visit(child);
  };
  visit(node);
  return out;
}

/**
 * Aggregatability follows per-plane subtree coverage, deliberately ignoring
 * the controller `aggregatable` hint (the hierarchy API currently marks
 * human/project_node false, which conflicts with the requirement that every
 * level can aggregate).  No backend contract change is required: the frontend
 * derives coverage from /knowledge/scopes.
 */
export function isHierarchyNodeAggregatable(
  node: KnowledgeHierarchyNode,
  scopes: Map<string, KnowledgeScope>,
  plane: KnowledgePlaneFilter = "all",
): boolean {
  return hierarchyAggregateScopes(node, scopes, plane).length > 0;
}

export interface KnowledgeHierarchyNodePlaneInfo {
  /** Plane shown in option labels: active plane when covered, else node plane. */
  plane: KnowledgeDataPlane;
  /** Size of the active-plane aggregate set (all subtree scopes for "all"). */
  aggregateCount: number;
  ownOpenable: boolean;
  /** True when the node contributes no openable scope of its own at this plane. */
  grouping: boolean;
  /** True when the active plane has no scopes anywhere in this subtree. */
  noData: boolean;
}

/**
 * Label/selection presentation for a node under the active plane.  Under
 * ReMe, a human/team/project/project_node container with ReMe descendants is
 * presented as ReMe (not its own PC scope plane); under PC it is PC; with
 * plane=all the node's own plane is used.  A node with no matching subtree
 * scope is marked noData and disabled by isHierarchyNodeSelectable.
 */
export function hierarchyNodePlaneInfo(
  node: KnowledgeHierarchyNode,
  scopes: Map<string, KnowledgeScope>,
  plane: KnowledgePlaneFilter = "all",
): KnowledgeHierarchyNodePlaneInfo {
  const aggregateCount = hierarchyAggregateScopes(node, scopes, plane).length;
  const ownOpenable = hierarchyNodeOwnScopeSelectable(node, scopes, plane);
  const grouping = node.children.length > 0 && !ownOpenable;
  if (plane === "all") {
    // A container with no openable scope of its own (e.g. a project whose
    // only KB content is an agent scope) must not be labelled with the
    // container plane (PC) when every descendant scope is another plane
    // (ReMe). Present the single descendant plane in that case.
    let derived = node.dataPlane;
    if (grouping && aggregateCount > 0) {
      const planes = new Set(
        hierarchyAggregateScopes(node, scopes, "all").map((scope) =>
          knowledgePlaneOf(scope.kind),
        ),
      );
      if (planes.size === 1) {
        const only = [...planes][0];
        if (only === "pc" || only === "reme") derived = only;
      }
    }
    return {
      plane: derived,
      aggregateCount,
      ownOpenable,
      grouping,
      noData: aggregateCount === 0,
    };
  }
  if (aggregateCount === 0) {
    return {
      plane: node.dataPlane,
      aggregateCount,
      ownOpenable,
      grouping: false,
      noData: true,
    };
  }
  return {
    plane,
    aggregateCount,
    ownOpenable,
    grouping,
    noData: false,
  };
}

export function hierarchyKindLabel(kind: string): string {
  if (kind === "project_node") return "项目节点";
  return scopeKindLabel(kind);
}

export function hierarchyRootLabel(root: KnowledgeHierarchyRoot): string {
  switch (root) {
    case "teams":
      return "团队";
    case "humans":
      return "个人（human）";
    case "projects":
      return "项目";
  }
}

/**
 * A node is selectable when the active plane has at least one readable scope
 * in its subtree (its own scope or descendants).  Every hierarchy level —
 * human, team, project, project_node and agent — is navigable and
 * aggregatable this way, including containers with no scope of their own.
 * A leaf still needs its own indexed scope to be opened as a single scope;
 * nodes with no matching subtree scopes are disabled.
 */
export function isHierarchyNodeSelectable(
  node: KnowledgeHierarchyNode,
  scopes: Map<string, KnowledgeScope>,
  plane: KnowledgePlaneFilter = "all",
): boolean {
  if (hierarchyAggregateScopes(node, scopes, plane).length === 0) return false;
  if (node.children.length > 0) return true;
  return hierarchyNodeOwnScopeSelectable(node, scopes, plane);
}

/**
 * "Usable" for default selection: any readable scope in the subtree matches
 * the current data plane (readable-but-unindexed counts).
 */
export function hierarchyNodeHasUsableContent(
  node: KnowledgeHierarchyNode,
  scopes: Map<string, KnowledgeScope>,
  plane: KnowledgePlaneFilter = "all",
): boolean {
  return hierarchyAggregateScopes(node, scopes, plane).length > 0;
}

/** First root object with own usable scope or readable descendants. */
export function firstUsableHierarchyRootNode(
  nodes: KnowledgeHierarchyNode[],
  scopes: Map<string, KnowledgeScope>,
  plane: KnowledgePlaneFilter = "all",
): KnowledgeHierarchyNode | null {
  return (
    nodes.find((node) => hierarchyNodeHasUsableContent(node, scopes, plane)) ||
    null
  );
}

/** DFS path to the first node whose own scope is openable under the plane. */
export function firstOpenableHierarchyPath(
  nodes: KnowledgeHierarchyNode[],
  scopes: Map<string, KnowledgeScope>,
  plane: KnowledgePlaneFilter = "all",
): KnowledgeHierarchyNode[] {
  const search = (
    list: KnowledgeHierarchyNode[],
    trail: KnowledgeHierarchyNode[],
  ): KnowledgeHierarchyNode[] => {
    for (const node of list) {
      const next = [...trail, node];
      if (hierarchyNodeOwnScopeSelectable(node, scopes, plane)) return next;
      const child = search(node.children, next);
      if (child.length > 0) return child;
    }
    return [];
  };
  return search(nodes, []);
}

/** Default cascade chain for one root forest (own openable first). */
export function defaultHierarchyChainForNodes(
  nodes: KnowledgeHierarchyNode[],
  scopes: Map<string, KnowledgeScope>,
  plane: KnowledgePlaneFilter = "all",
): KnowledgeHierarchyNode[] {
  const own = nodes.find((node) =>
    hierarchyNodeOwnScopeSelectable(node, scopes, plane),
  );
  if (own) return [own];
  for (const node of nodes) {
    if (!hierarchyNodeHasUsableContent(node, scopes, plane)) continue;
    const desc = firstOpenableHierarchyPath(node.children, scopes, plane);
    if (desc.length > 0) return [node, ...desc];
  }
  for (const node of nodes) {
    if (hierarchyNodeHasUsableContent(node, scopes, plane)) return [node];
  }
  return [];
}

export interface KnowledgeHierarchyDefaultSelection {
  root: KnowledgeHierarchyRoot;
  chain: KnowledgeHierarchyNode[];
  scope: string;
}

/**
 * Default across the three roots: any top-level own-openable object wins
 * first; if none exists, auto-drill to the first openable descendant of a
 * readable container (avoiding an empty main view); otherwise stop at the
 * first readable container for an explicit next-level hint.
 */
export function pickDefaultHierarchySelection(
  hierarchy: KnowledgeHierarchy,
  scopes: Map<string, KnowledgeScope>,
  plane: KnowledgePlaneFilter = "all",
): KnowledgeHierarchyDefaultSelection | null {
  for (const root of ["teams", "humans", "projects"] as const) {
    const own = hierarchy[root].find((node) =>
      hierarchyNodeOwnScopeSelectable(node, scopes, plane),
    );
    if (own) {
      return { root, chain: [own], scope: own.scopeId || "" };
    }
  }
  for (const root of ["teams", "humans", "projects"] as const) {
    for (const node of hierarchy[root]) {
      if (!hierarchyNodeHasUsableContent(node, scopes, plane)) continue;
      const desc = firstOpenableHierarchyPath(node.children, scopes, plane);
      if (desc.length > 0) {
        const chain = [node, ...desc];
        return {
          root,
          chain,
          scope: chain[chain.length - 1].scopeId || "",
        };
      }
    }
  }
  for (const root of ["teams", "humans", "projects"] as const) {
    for (const node of hierarchy[root]) {
      if (hierarchyNodeHasUsableContent(node, scopes, plane)) {
        return { root, chain: [node], scope: "" };
      }
    }
  }
  return null;
}

/** Current single-scope id for a cascade chain (empty unless leaf scope usable). */
export function hierarchyScopeForChain(
  chain: KnowledgeHierarchyNode[],
  scopes: Map<string, KnowledgeScope>,
  plane: KnowledgePlaneFilter = "all",
): string {
  const last = chain[chain.length - 1];
  if (!last) return "";
  return hierarchyNodeOwnScopeSelectable(last, scopes, plane)
    ? last.scopeId || ""
    : "";
}

/** Keep the navigable prefix of a cascade chain after a data-plane switch. */
export function truncateHierarchyChainForPlane(
  chain: KnowledgeHierarchyNode[],
  scopes: Map<string, KnowledgeScope>,
  plane: KnowledgePlaneFilter = "all",
): KnowledgeHierarchyNode[] {
  const out: KnowledgeHierarchyNode[] = [];
  for (const node of chain) {
    if (!isHierarchyNodeSelectable(node, scopes, plane)) break;
    out.push(node);
  }
  return out;
}

/** Root entry that contains a scope id, or null when it is not in the tree. */
export function hierarchyRootForScope(
  hierarchy: KnowledgeHierarchy,
  scopeId: string,
): KnowledgeHierarchyRoot | null {
  if (!scopeId) return null;
  const preferred: KnowledgeHierarchyRoot = scopeId.startsWith("human:")
    ? "humans"
    : scopeId.startsWith("project:")
      ? "projects"
      : "teams";
  const order = [
    preferred,
    ...(["teams", "humans", "projects"] as const).filter(
      (root) => root !== preferred,
    ),
  ];
  for (const root of order) {
    for (const { node } of flattenKnowledgeHierarchy(hierarchy[root])) {
      if (node.scopeId === scopeId) return root;
    }
  }
  return null;
}
