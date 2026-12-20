import type { AggNode } from "./aggregateLayout";

export type AggTreeRow = { node: AggNode; depth: number };

export function aggregateTreeRoots(nodes: Map<string, AggNode>): string[] {
  const roots: string[] = [];
  nodes.forEach((n) => {
    if (!n.parent) roots.push(n.id);
  });
  return roots;
}

/** Expand default ancestors only: depth 1 means project roots expanded, groups
 * visible and collapsed. Deeper levels are explicitly expanded by the user. */
export function aggregateDefaultExpanded(
  nodes: Map<string, AggNode>,
  roots: string[],
  maxExpandedDepth = 1,
): Set<string> {
  const expanded = new Set<string>();
  const visit = (id: string, depth: number) => {
    const n = nodes.get(id);
    if (!n || n.children.length === 0 || depth >= maxExpandedDepth) return;
    expanded.add(id);
    n.children.forEach((child) => visit(child, depth + 1));
  };
  roots.forEach((root) => visit(root, 0));
  return expanded;
}

export function aggregateListRows(
  nodes: Map<string, AggNode>,
  expanded: Set<string>,
): AggTreeRow[] {
  const rows: AggTreeRow[] = [];
  const visit = (id: string, depth: number) => {
    const n = nodes.get(id);
    if (!n) return;
    rows.push({ node: n, depth });
    if (!expanded.has(id)) return;
    n.children.forEach((child) => visit(child, depth + 1));
  };
  aggregateTreeRoots(nodes).forEach((root) => visit(root, 0));
  return rows;
}
