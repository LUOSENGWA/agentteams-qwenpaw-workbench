// Aggregate topology data model (pure; no React / no ambient cache reads).
// One hierarchy builder is shared by Home, team scope and the project page:
// project → task group → (room) → workflow/task. `hideProject` removes the
// project root; `hideRooms` collapses the room layer for project-scoped rails.
import type { WorkflowEvent } from "../api";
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
};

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
      const groupRoomName = ev.room_name || (groupRoomId ? roomNameById.get(groupRoomId) : "") || g.title || "项目群";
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
        });
        nodes.get(subId)!.children.push(roomNodeId);
        g.list.forEach((tk) => addWorkflow(roomNodeId, tk));
      }
    });
  });
  return nodes;
}

