import type { AggNode } from "./aggregateModel";

/** Workflow leaves in a node's subtree, including the node itself when it is a task. */
export function aggregateNodeTaskNodes(
  node: AggNode,
  nodes: Map<string, AggNode>,
): AggNode[] {
  const out: AggNode[] = [];
  const seen = new Set<string>();
  const visit = (id: string) => {
    if (seen.has(id)) return;
    seen.add(id);
    const current = nodes.get(id);
    if (!current) return;
    if (current.kind === "workflow") {
      out.push(current);
      return;
    }
    current.children.forEach(visit);
  };
  visit(node.id);
  return out;
}

/** Ancestors from the root down to the node's direct parent. */
export function aggregateNodeAncestors(
  node: AggNode,
  nodes: Map<string, AggNode>,
): AggNode[] {
  const out: AggNode[] = [];
  const seen = new Set<string>([node.id]);
  let parentId = node.parent;
  while (parentId && !seen.has(parentId)) {
    seen.add(parentId);
    const parent = nodes.get(parentId);
    if (!parent) break;
    out.unshift(parent);
    parentId = parent.parent;
  }
  return out;
}

export type AggNodeDependency = {
  taskId: string;
  node?: AggNode;
};

/** Resolve task-level dependency ids to their workflow node when the graph contains them. */
export function aggregateNodeDependencies(
  node: AggNode,
  nodes: Map<string, AggNode>,
): AggNodeDependency[] {
  const ids = node.dependsOn ?? [];
  if (ids.length === 0) return [];
  const byTaskId = new Map<string, AggNode>();
  nodes.forEach((candidate) => {
    if (candidate.kind === "workflow" && candidate.taskId) {
      byTaskId.set(candidate.taskId, candidate);
    }
  });
  return ids.map((taskId) => ({ taskId, node: byTaskId.get(taskId) }));
}

/** The nearest room id on the node or its ancestor chain. */
export function aggregateNodeRoomId(
  node: AggNode,
  nodes: Map<string, AggNode>,
): string | undefined {
  if (node.roomId) return node.roomId;
  for (const ancestor of aggregateNodeAncestors(node, nodes).reverse()) {
    if (ancestor.roomId) return ancestor.roomId;
  }
  return undefined;
}

/** The owning project's team id when the graph carries the project node. */
export function aggregateNodeTeamId(
  node: AggNode,
  nodes: Map<string, AggNode>,
): string | undefined {
  if (node.teamId) return node.teamId;
  for (const ancestor of aggregateNodeAncestors(node, nodes)) {
    if (ancestor.teamId) return ancestor.teamId;
  }
  return undefined;
}
