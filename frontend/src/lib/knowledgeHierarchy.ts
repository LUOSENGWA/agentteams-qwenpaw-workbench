// Controller knowledge navigation hierarchy (GET /api/v1/knowledge/hierarchy)
// response parsing + pure tree helpers.  The controller owns the relationship
// tree; /api/v1/knowledge/scopes remains the KB read ACL/index catalog.  The UI
// must intersect the two before opening or aggregating any node.

import type { KnowledgeScope } from "./kbProbe.ts";
import type {
  KnowledgeDataPlane,
  KnowledgePlaneFilter,
} from "./knowledgeService.ts";
import { scopeKindLabel } from "./knowledgeService.ts";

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
  const aggregatable =
    o.aggregatable === true && kind !== "human" && kind !== "project_node";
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

/** Flatten a root forest for indented tree rendering and keyed state. */
export function flattenKnowledgeHierarchy(
  nodes: KnowledgeHierarchyNode[],
  parentKey = "",
  depth = 0,
): KnowledgeHierarchyFlatNode[] {
  const out: KnowledgeHierarchyFlatNode[] = [];
  for (const node of nodes) {
    const segment = `${node.kind}:${node.id}`;
    const key = parentKey ? `${parentKey}/${segment}` : segment;
    out.push({ key, node, depth, parentKey });
    out.push(...flattenKnowledgeHierarchy(node.children, key, depth + 1));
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
 * Resolve a hierarchy node against the KB scope catalog.
 * - project_node / missing scopeId → display only;
 * - scope not in /knowledge/scopes → unreadable (ACL boundary);
 * - scope in catalog but no indexed_at → unindexed;
 * - otherwise available for selection.
 */
export function hierarchyNodeStatus(
  node: KnowledgeHierarchyNode,
  scopes: Map<string, KnowledgeScope>,
): KnowledgeHierarchyNodeStatus {
  if (node.kind === "project_node" || !node.scopeId) return "display_only";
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
 * present in /knowledge/scopes, indexed, and matching PC/ReMe.
 */
export function hierarchyNodeOwnScopeSelectable(
  node: KnowledgeHierarchyNode,
  scopes: Map<string, KnowledgeScope>,
  plane: KnowledgePlaneFilter = "all",
): boolean {
  if (!node.scopeId) return false;
  if (hierarchyNodeStatus(node, scopes) !== "available") return false;
  if (plane !== "all" && node.dataPlane !== plane) return false;
  return true;
}

/** Only team / project / agent nodes may aggregate (human stays per-scope). */
export function isHierarchyNodeAggregatable(
  node: KnowledgeHierarchyNode,
): boolean {
  return (
    node.aggregatable &&
    (node.kind === "team" || node.kind === "project" || node.kind === "agent")
  );
}

/**
 * KB scopes of a row's **immediate next level** (its children) for the
 * per-row aggregate action.
 *
 * The node itself need not have an openable scope; only its direct children's
 * scopes are collected (grandchildren belong to their own row's aggregate).
 * The set is intersected with /knowledge/scopes and filtered by the current
 * data plane (PC / ReMe / all); readable-but-unindexed child scopes count,
 * while human and project_node children contribute no scope.
 */
export function hierarchyAggregateNextScopes(
  node: KnowledgeHierarchyNode,
  scopes: Map<string, KnowledgeScope>,
  plane: KnowledgePlaneFilter = "all",
): KnowledgeScope[] {
  if (!isHierarchyNodeAggregatable(node)) return [];
  const out: KnowledgeScope[] = [];
  const seen = new Set<string>();
  for (const current of node.children) {
    if (
      current.kind !== "project_node" &&
      current.kind !== "human" &&
      current.scopeId &&
      !seen.has(current.scopeId)
    ) {
      const scope = scopes.get(current.scopeId);
      if (scope && (plane === "all" || current.dataPlane === plane)) {
        seen.add(scope.id);
        out.push(scope);
      }
    }
  }
  return out;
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
 * Navigable container with children is always selectable (even without its
 * own scope, and across data planes); a leaf scope needs its own openable
 * scope under the current data plane.  project_node is display-only.
 */
export function isHierarchyNodeSelectable(
  node: KnowledgeHierarchyNode,
  scopes: Map<string, KnowledgeScope>,
  plane: KnowledgePlaneFilter = "all",
): boolean {
  if (node.kind === "project_node") return false;
  if (isHierarchyContainerNode(node) && node.children.length > 0) return true;
  return hierarchyNodeOwnScopeSelectable(node, scopes, plane);
}

/**
 * "Usable" for default selection: own scope openable, or a readable scope in
 * the subtree under the current data plane (readable-but-unindexed counts).
 */
export function hierarchyNodeHasUsableContent(
  node: KnowledgeHierarchyNode,
  scopes: Map<string, KnowledgeScope>,
  plane: KnowledgePlaneFilter = "all",
): boolean {
  if (hierarchyNodeOwnScopeSelectable(node, scopes, plane)) return true;
  const walk = (current: KnowledgeHierarchyNode): boolean => {
    for (const child of current.children) {
      if (
        child.kind !== "project_node" &&
        child.scopeId &&
        scopes.has(child.scopeId) &&
        (plane === "all" || child.dataPlane === plane)
      ) {
        return true;
      }
      if (walk(child)) return true;
    }
    return false;
  };
  return walk(node);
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
