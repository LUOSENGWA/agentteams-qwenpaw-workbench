// Aggregate topology data model (pure; no React / no ambient cache reads).
// One hierarchy builder is shared by Home, team scope and the project page:
// project → task group → (room) → workflow/task. `hideProject` removes the
// project root; `hideRooms` optionally collapses the room layer (team-scope
// overviews use this; the project page keeps the full task-group → room → task path).
import type { WorkflowEvent } from "../api";
import { stripRoomKindPrefix } from "../lib/projectRooms.ts";
import { tasksForEvent } from "../lib/workflowTasks.ts";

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
  /** Total tasks in this group/room subtree (count label survives a room layer). */
  taskCount?: number;
  /** Task-level execution/structure edges (depends_on + main_task_id). */
  dependsOn?: string[];
};

export interface AggDependencyEdge {
  id: string;
  from: string;
  to: string;
  /** Number of task-level edges collapsed into this ancestor edge. */
  count: number;
}

/** True task edges, mapped to the nearest visible node. When both endpoints
 * are visible this is task→task; when collapsed it rises to the task-group or
 * room level (deduped), so dependencies remain visible at every zoom/level.
 * Containment edges are built by layoutAggTree and stay a separate edge kind. */
export function buildAggDependencyEdges(
  nodes: Map<string, AggNode>,
  visible: Set<string>,
): AggDependencyEdge[] {
  const taskNode = new Map<string, string>();
  nodes.forEach((n) => {
    if (n.kind === "workflow" && n.taskId) taskNode.set(n.taskId.trim().toLowerCase(), n.id);
  });
  const anchorCache = new Map<string, string | undefined>();
  const anchorOf = (id: string): string | undefined => {
    if (anchorCache.has(id)) return anchorCache.get(id);
    let cur: string | undefined = id;
    const seen = new Set<string>();
    while (cur && !seen.has(cur)) {
      seen.add(cur);
      if (visible.has(cur)) {
        anchorCache.set(id, cur);
        return cur;
      }
      cur = nodes.get(cur)?.parent;
    }
    anchorCache.set(id, undefined);
    return undefined;
  };
  const out = new Map<string, AggDependencyEdge>();
  nodes.forEach((n) => {
    if (n.kind !== "workflow" || !n.taskId || !n.dependsOn?.length) return;
    const targetTaskId = n.taskId.trim().toLowerCase();
    const targetAnchor = anchorOf(n.id);
    if (!targetAnchor) return;
    const seenTargets = new Set<string>();
    n.dependsOn.forEach((dep) => {
      const depId = String(dep || "").trim().toLowerCase();
      if (!depId || depId === targetTaskId || seenTargets.has(depId)) return;
      seenTargets.add(depId);
      const depNode = taskNode.get(depId);
      if (!depNode) return;
      const sourceAnchor = anchorOf(depNode);
      if (!sourceAnchor || sourceAnchor === targetAnchor) return;
      const id = "dep:" + sourceAnchor + "->" + targetAnchor;
      const existing = out.get(id);
      if (existing) existing.count += 1;
      else out.set(id, { id, from: sourceAnchor, to: targetAnchor, count: 1 });
    });
  });
  return Array.from(out.values());
}

export function buildAggTree(
  events: WorkflowEvent[],
  orgGroups: { id: string; name: string }[] = [],
  projectGroupOf?: (pid: string) => string,
  hideRooms = false,
  projectOrder: string[] = [],
  hideProject = false,
  roomNameById: Map<string, string> = new Map(),
): Map<string, AggNode> {
  const nodes = new Map<string, AggNode>();
  const groupRank = new Map<string, number>();
  orgGroups.forEach((g, i) => groupRank.set(g.id, i));
  const projectRank = new Map<string, number>();
  projectOrder.forEach((id, i) => projectRank.set(id, i));
  const ordered = [...(events || [])].sort((a, b) => {
    const pa = projectRank.get(a.runId);
    const pb = projectRank.get(b.runId);
    if (pa !== undefined && pb !== undefined && pa !== pb) return pa - pb;
    if ((pa !== undefined) !== (pb !== undefined)) return pa !== undefined ? -1 : 1;
    const ga = projectGroupOf ? (groupRank.get(projectGroupOf(a.runId)) ?? 999) : 0;
    const gb = projectGroupOf ? (groupRank.get(projectGroupOf(b.runId)) ?? 999) : 0;
    if (ga !== gb) return ga - gb;
    return String(a.title || a.runId).localeCompare(String(b.title || b.runId), "zh");
  });
  ordered.forEach((ev) => {
    const projId = "p:" + ev.runId;
    if (!hideProject) {
      nodes.set(projId, {
        id: projId,
        kind: "project",
        label: ev.title || ev.runId,
        sub: ev.runId,
        status: ev.status || "active",
        children: [],
        projectId: ev.runId,
        teamId: ev.team_id,
      });
    }
    const tasks = tasksForEvent(ev);
    const mains = tasks.filter((tk) => {
      const mid = (tk as { main_task_id?: string }).main_task_id || "";
      return !mid || mid === tk.task_id;
    });
    const groups: { key: string; title: string; list: typeof tasks }[] = [];
    if (mains.length === 0) {
      groups.push({ key: "__all__", title: ev.title || ev.runId, list: tasks });
    } else {
      mains.forEach((m) => {
        const kids = tasks.filter(
          (tk) => (tk as { main_task_id?: string }).main_task_id === m.task_id && tk.task_id !== m.task_id,
        );
        groups.push({ key: m.task_id, title: m.title || m.task_id, list: [m, ...kids] });
      });
      const orphan = tasks.filter((tk) => {
        const mid = (tk as { main_task_id?: string }).main_task_id || "";
        return mid && mid !== tk.task_id && !mains.some((m) => m.task_id === mid);
      });
      if (orphan.length) groups.push({ key: "__orphan__", title: "未归属主任务", list: orphan });
    }
    groups.forEach((g) => {
      const subId = "s:" + ev.runId + ":" + g.key;
      nodes.set(subId, {
        id: subId,
        kind: "subproject",
        label: g.title,
        sub: g.key,
        status: g.list[0]?.status || "planned",
        parent: hideProject ? undefined : projId,
        children: [],
        projectId: ev.runId,
        taskCount: g.list.length,
      });
      if (!hideProject) nodes.get(projId)!.children.push(subId);
      const addWorkflow = (parentId: string, tk: (typeof tasks)[number]) => {
        const wfId = "w:" + ev.runId + ":" + tk.task_id;
        nodes.set(wfId, {
          id: wfId,
          kind: "workflow",
          label: tk.title || tk.task_id,
          sub: tk.task_id,
          status: tk.status || "planned",
          parent: parentId,
          children: [],
          projectId: ev.runId,
          taskId: tk.task_id,
          assignedTo: (tk as { assigned_to?: string }).assigned_to,
          summary: (tk as { summary?: string }).summary,
          taskKind:
            (tk as { task_kind?: string }).task_kind ||
            (g.key === "__all__"
              ? undefined
              : tk.task_id === g.key
                ? "main"
                : "execution"),
          dependsOn: (() => {
            const raw = tk as { depends_on?: unknown; dependsOn?: unknown; main_task_id?: unknown };
            const deps: string[] = [];
            const push = (v: unknown) => {
              if (typeof v !== "string") return;
              const t = v.trim();
              if (t && t !== tk.task_id && !deps.includes(t)) deps.push(t);
            };
            if (Array.isArray(raw.depends_on)) raw.depends_on.forEach(push);
            if (Array.isArray(raw.dependsOn)) raw.dependsOn.forEach(push);
            if (typeof raw.main_task_id === "string" && raw.main_task_id.trim() !== tk.task_id) {
              push(raw.main_task_id);
            }
            return deps.length ? deps : undefined;
          })(),
        });
        nodes.get(parentId)!.children.push(wfId);
      };
      // 任务组自己的「项目群」：一个群节点承载本组全部任务（主任务+执行任务），
      // 不再按任务房拆成多个节点、不再出现「未绑定」标签；项目页 hideRooms 时
      // 任务直接挂任务组（相邻列，短连线）。
      const groupRoomId =
        ev.projectRoomId ||
        ev.room_id ||
        g.list.find((tk) => (tk as { room_id?: string }).room_id)?.room_id ||
        "";
      const groupRoomName =
        (groupRoomId ? stripRoomKindPrefix(roomNameById.get(groupRoomId)) : "") ||
        ev.room_name ||
        g.title ||
        "项目群";
      if (hideRooms) {
        g.list.forEach((tk) => addWorkflow(subId, tk));
      } else {
        const roomNodeId = "r:" + ev.runId + ":" + g.key + ":__group__";
        nodes.set(roomNodeId, {
          id: roomNodeId,
          kind: "room",
          label: groupRoomName,
          sub: groupRoomId ? String(groupRoomId).slice(0, 18) : undefined,
          status: "active",
          parent: subId,
          children: [],
          projectId: ev.runId,
          roomId: groupRoomId || undefined,
          taskCount: g.list.length,
        });
        nodes.get(subId)!.children.push(roomNodeId);
        g.list.forEach((tk) => addWorkflow(roomNodeId, tk));
      }
    });
  });
  return nodes;
}

