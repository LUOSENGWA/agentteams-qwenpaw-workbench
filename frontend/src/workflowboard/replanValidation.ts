/** Static preflight for the Workbench replan DAG editor.
 * Mirrors the server's duplicate-id, unknown-dependency and cycle checks so
 * editors get node-local feedback before a write; the server remains the
 * final authority. This module has no runtime imports (unit-testable). */

export interface ReplanValidationResult {
  errors: string[];
  warnings: string[];
}

function taskIdOf(value: unknown): string {
  if (!value || typeof value !== "object" || Array.isArray(value)) return "";
  const raw = value as Record<string, unknown>;
  const id = raw.taskId ?? raw.task_id;
  return typeof id === "string" ? id.trim() : "";
}

function depsOf(value: unknown): string[] | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return [];
  const raw = value as Record<string, unknown>;
  const deps = raw.dependsOn ?? raw.depends_on;
  if (deps === undefined) return [];
  if (!Array.isArray(deps)) return null;
  return deps.map((dep) => (typeof dep === "string" ? dep.trim() : ""));
}

export function validateReplanTasks(value: unknown): ReplanValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  if (!Array.isArray(value)) {
    return { errors: ["任务必须是 JSON 数组（[{taskId, ...}]）"], warnings };
  }
  const ids = new Set<string>();
  const tasks: Array<{ id: string; deps: string[]; hasAssignee: boolean }> = [];
  value.forEach((item, index) => {
    const id = taskIdOf(item);
    if (!id) {
      errors.push(`第 ${index + 1} 项缺少 taskId`);
      return;
    }
    if (ids.has(id)) {
      errors.push(`重复 taskId：${id}`);
      return;
    }
    ids.add(id);
    const deps = depsOf(item);
    if (deps === null) {
      errors.push(`任务 ${id} 的 dependsOn 必须是字符串数组`);
      return;
    }
    const raw = item as Record<string, unknown>;
    const assignee = (raw.assignedTo ?? raw.assigned_to ?? "").toString().trim();
    tasks.push({ id, deps, hasAssignee: assignee !== "" });
    if (deps.some((dep) => dep === "")) {
      errors.push(`任务 ${id} 的 dependsOn 含空值`);
    }
    if (!assignee) {
      warnings.push(`任务 ${id} 未指定负责人`);
    }
  });
  const depsById = new Map<string, string[]>();
  for (const task of tasks) depsById.set(task.id, task.deps);
  for (const task of tasks) {
    for (const dep of task.deps) {
      if (dep && !ids.has(dep)) {
        errors.push(`任务 ${task.id} 依赖未知任务：${dep}`);
      }
    }
  }
  const visiting = new Set<string>();
  const visited = new Set<string>();
  const visit = (id: string, path: string[]): void => {
    if (visited.has(id)) return;
    if (visiting.has(id)) {
      const start = path.indexOf(id);
      const cycle = [...(start >= 0 ? path.slice(start) : path), id];
      errors.push(`任务依赖成环：${cycle.join(" -> ")}`);
      return;
    }
    visiting.add(id);
    for (const dep of depsById.get(id) || []) {
      if (dep && ids.has(dep)) visit(dep, [...path, id]);
    }
    visiting.delete(id);
    visited.add(id);
  };
  for (const task of tasks) visit(task.id, []);
  return { errors, warnings };
}
