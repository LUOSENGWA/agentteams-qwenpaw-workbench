export type AggKind = "project" | "subproject" | "room" | "workflow";

export type AggNode = {
  id: string;
  kind: AggKind;
  label: string;
  sub?: string;
  status: string;
  parent?: string;
  children: string[];
  projectId: string;
  teamId?: string;
  taskId?: string;
  roomId?: string;
  assignedTo?: string;
  summary?: string;
  taskKind?: string;
};

export const COL_W = 224;
export const ROW_H = 54;
export const PAD = 20;
export const CARD_H = 40;
export const CARD_W: Record<AggKind, number> = {
  project: 178,
  subproject: 170,
  room: 160,
  workflow: 156,
};

type Pos = { x: number; y: number };

export type AggGroupLabel = { id: string; name: string; x: number; y: number };

/** 分组标签锚到该组第一个可见项目根节点的实际位置；根树打包后不同组的
 * 标签跟随各自项目，不再全部挤在画布左边缘/同一 y。 */
export function layoutAggGroupLabels(
  nodes: Map<string, AggNode>,
  visible: Set<string>,
  pos: Map<string, Pos>,
  projectGroupOf: (projectId: string) => string,
  orgGroups: { id: string; name: string }[],
  ungroupedLabel: string,
): AggGroupLabel[] {
  const labels: AggGroupLabel[] = [];
  const seen = new Set<string>();
  nodes.forEach((n) => {
    if (n.kind !== "project" || !visible.has(n.id)) return;
    const gid = projectGroupOf(n.projectId) || "__none__";
    if (seen.has(gid)) return;
    seen.add(gid);
    const name =
      gid === "__none__"
        ? ungroupedLabel
        : orgGroups.find((g) => g.id === gid)?.name || gid;
    const p = pos.get(n.id);
    if (p) labels.push({ id: gid, name, x: p.x, y: p.y });
  });
  return labels;
}

/** 分层树布局：横向 = 层级从左到右、叶子按 y 顺序排；纵向 = 层级从上到下、
 * 叶子按 x 顺序排。每个项目根节点是一棵独立的可见子树，按包围盒多列打包，
 * 避免大量项目时排成一条超长单列；空树/单树保持原有朝向语义。 */
export function layoutAggTree(
  nodes: Map<string, AggNode>,
  visible: Set<string>,
  orientation: "horizontal" | "vertical" = "horizontal",
  wrapWidth = 1160,
): { pos: Map<string, Pos>; edges: { from: string; to: string }[]; width: number; height: number } {
  const roots: string[] = [];
  nodes.forEach((n) => {
    if (!n.parent && visible.has(n.id)) roots.push(n.id);
  });
  const vertical = orientation === "vertical";
  const rowStep = vertical ? CARD_H + 36 : ROW_H;
  const colStep = vertical ? CARD_W.workflow + 24 : COL_W;
  type TreeLayout = {
    pos: Map<string, Pos>;
    edges: { from: string; to: string }[];
    width: number;
    height: number;
  };
  const layoutRootTree = (rootId: string): TreeLayout => {
    const pos = new Map<string, Pos>();
    const edges: { from: string; to: string }[] = [];
    let laneCursor = 0;
    const place = (id: string, depth: number): number => {
      const n = nodes.get(id)!;
      const kids = n.children.filter((child) => visible.has(child));
      let lane: number;
      if (kids.length === 0) {
        lane = laneCursor * (vertical ? colStep : ROW_H);
        laneCursor += 1;
      } else {
        const childLanes: number[] = [];
        kids.forEach((child) => {
          edges.push({ from: id, to: child });
          childLanes.push(place(child, depth + 1));
        });
        lane = (childLanes[0] + childLanes[childLanes.length - 1]) / 2;
      }
      pos.set(id, vertical ? { x: lane, y: depth * rowStep } : { x: depth * COL_W, y: lane });
      return lane;
    };
    place(rootId, 0);
    let maxX = 0;
    let maxY = 0;
    pos.forEach((p, id) => {
      const n = nodes.get(id)!;
      maxX = Math.max(maxX, p.x + CARD_W[n.kind]);
      maxY = Math.max(maxY, p.y + CARD_H);
    });
    return { pos, edges, width: Math.max(1, maxX), height: Math.max(1, maxY) };
  };
  if (!roots.length) {
    return { pos: new Map(), edges: [], width: PAD * 2, height: PAD * 2 };
  }
  const pos = new Map<string, Pos>();
  const edges: { from: string; to: string }[] = [];
  const gap = 28;
  let cursorX = 0;
  let cursorY = 0;
  let rowHeight = 0;
  let maxWidth = 0;
  roots.forEach((root) => {
    const tree = layoutRootTree(root);
    if (cursorX > 0 && cursorX + tree.width > wrapWidth) {
      cursorX = 0;
      cursorY += rowHeight + gap;
      rowHeight = 0;
    }
    tree.pos.forEach((p, id) => {
      pos.set(id, { x: PAD + cursorX + p.x, y: PAD + cursorY + p.y });
    });
    tree.edges.forEach((edge) => edges.push(edge));
    cursorX += tree.width + gap;
    rowHeight = Math.max(rowHeight, tree.height);
    maxWidth = Math.max(maxWidth, cursorX - gap);
  });
  return {
    pos,
    edges,
    width: maxWidth + PAD * 2,
    height: cursorY + rowHeight + PAD * 2,
  };
}
