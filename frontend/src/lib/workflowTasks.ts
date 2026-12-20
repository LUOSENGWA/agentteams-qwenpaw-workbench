// 工作流任务单一派生器：同一条 WorkflowEvent 的 nodes（DAG 轨）与
// taskDetails（tasks_detail 强类型轨）统一成一份任务列表，供 Board、项目头、
// 侧栏、拓扑、巡检等所有消费方共用。两代际接口（nodes-only / details-only /
// 两者都有）必须得到同一口径，否则会出现“看板有任务、项目头 0”的割裂。
//
// 匹配规则：
// - node.id / node.task 与 taskDetails.task_id 忽略大小写匹配（历史数据存在
//   t1 vs T1 的大小写差异）；
// - 命中的 detail 优先（状态、标题、验收结果、任务房等），缺失字段用 node 补；
// - 无 detail 背书的 node 合成 TaskDetail（title/name/status/assignee/summary）；
// - 无 node 背书的 detail 追加在后。

import type { TaskDetail, WorkflowEvent, WorkflowNode } from "../api";

export interface WorkflowTaskEntry {
  task: TaskDetail;
  /** 任务来自哪个 DAG 节点；detail-only 行为 undefined。 */
  node?: WorkflowNode;
}

export function workflowTaskKey(value: unknown): string {
  return String(value ?? "").trim().toLowerCase();
}

function nodeKeys(node: WorkflowNode): string[] {
  return [node.id, node.task]
    .map(workflowTaskKey)
    .filter((k, i, arr) => k.length > 0 && arr.indexOf(k) === i);
}

function taskIdFromNode(node: WorkflowNode): string {
  const raw = node.id ?? node.task ?? node.name;
  return typeof raw === "string" ? raw.trim() : raw == null ? "" : String(raw).trim();
}

function detailFromNode(node: WorkflowNode): TaskDetail | null {
  const taskId = taskIdFromNode(node);
  if (!taskId) return null;
  const nodeTask = typeof node.task === "string" ? node.task.trim() : "";
  const nodeName = typeof node.name === "string" ? node.name.trim() : "";
  return {
    task_id: taskId,
    ...(typeof node.status === "string" && node.status
      ? { status: node.status }
      : {}),
    ...(nodeName || nodeTask ? { title: nodeName || nodeTask } : {}),
    ...(typeof node.subagent === "string" && node.subagent
      ? { assigned_to: node.subagent }
      : {}),
    ...(nodeTask ? { summary: nodeTask } : {}),
  };
}

function mergeDetailWithNode(detail: TaskDetail, node: WorkflowNode): TaskDetail {
  const out: TaskDetail = { ...detail };
  if (!out.title) {
    if (typeof node.name === "string" && node.name.trim()) out.title = node.name.trim();
    else if (typeof node.task === "string" && node.task.trim()) out.title = node.task.trim();
  }
  if (!out.status && typeof node.status === "string" && node.status) {
    out.status = node.status;
  }
  if (!out.assigned_to && typeof node.subagent === "string" && node.subagent) {
    out.assigned_to = node.subagent;
  }
  if (!out.summary && typeof node.task === "string" && node.task.trim()) {
    out.summary = node.task.trim();
  }
  return out;
}

/** Human task title for lists/expansion; never returns the raw task id. */
export function taskDisplayTitle(task: { title?: string; task_id?: string }): string {
  const title = String(task?.title ?? "").trim();
  const id = String(task?.task_id ?? "").trim();
  return title && title !== id ? title : "";
}

/** 把一条 WorkflowEvent 的 nodes/taskDetails 规范成不重复的任务条目。 */
export function workflowTaskEntries(ev: WorkflowEvent): WorkflowTaskEntry[] {
  const nodes = Array.isArray(ev.nodes) ? ev.nodes : [];
  const details = (Array.isArray(ev.taskDetails) ? ev.taskDetails : []).filter(
    (d): d is TaskDetail =>
      Boolean(d) && typeof d.task_id === "string" && d.task_id.trim().length > 0,
  );
  const detailByKey = new Map<string, TaskDetail>();
  const usedDetails = new Set<TaskDetail>();
  for (const d of details) {
    const key = workflowTaskKey(d.task_id);
    if (key && !detailByKey.has(key)) detailByKey.set(key, d);
  }
  const entries: WorkflowTaskEntry[] = [];
  for (const node of nodes) {
    let detail: TaskDetail | undefined;
    for (const key of nodeKeys(node)) {
      const hit = detailByKey.get(key);
      if (hit && !usedDetails.has(hit)) {
        detail = hit;
        usedDetails.add(hit);
        break;
      }
    }
    if (detail) {
      entries.push({ node, task: mergeDetailWithNode(detail, node) });
      continue;
    }
    const synthetic = detailFromNode(node);
    if (synthetic) entries.push({ node, task: synthetic });
  }
  for (const d of details) {
    if (usedDetails.has(d)) continue;
    entries.push({ task: d });
  }
  return entries;
}

/** 统一任务列表（所有视图共用；不含节点/凭证等内部引用）。 */
export function tasksForEvent(ev: WorkflowEvent): TaskDetail[] {
  return workflowTaskEntries(ev).map((entry) => entry.task);
}
