// Project ordering shared by the project list, the home workflow overview and
// the project page topology. One persisted setting = one visible order.

export type ProjectSort = "recent" | "name" | "custom";

const SORT_KEY = "agentteams-qwenpaw-workbench:proj-sort";
const CUSTOM_ORDER_KEY = "agentteams-qwenpaw-workbench:proj-custom-order";

export function readProjectSort(): ProjectSort {
  try {
    const v = window.localStorage.getItem(SORT_KEY);
    return v === "name" || v === "custom" ? v : "recent";
  } catch {
    return "recent";
  }
}

export function writeProjectSort(sort: ProjectSort): void {
  try {
    window.localStorage.setItem(SORT_KEY, sort);
  } catch {
    // Storage unavailable: keep the in-memory setting only.
  }
}

export function readProjectCustomOrder(): string[] {
  try {
    const v = JSON.parse(window.localStorage.getItem(CUSTOM_ORDER_KEY) || "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function writeProjectCustomOrder(order: string[]): void {
  try {
    window.localStorage.setItem(CUSTOM_ORDER_KEY, JSON.stringify(order));
  } catch {
    // Storage unavailable: keep the in-memory order only.
  }
}

export interface ProjectOrderable {
  runId: string;
  title?: string;
  ts?: number;
}

export function orderProjects<T extends ProjectOrderable>(
  projects: T[],
  sort: ProjectSort,
  customOrder: string[],
): T[] {
  const arr = [...projects];
  if (sort === "custom") {
    const rank = new Map(customOrder.map((id, i) => [id, i]));
    arr.sort((a, b) => (rank.get(a.runId) ?? 1e9) - (rank.get(b.runId) ?? 1e9));
    return arr;
  }
  arr.sort((a, b) =>
    sort === "name"
      ? (a.title || a.runId).localeCompare(b.title || b.runId)
      : (b.ts || 0) - (a.ts || 0),
  );
  return arr;
}

// project sort order used by the topology builder (custom > list order > title)
export function projectOrderIds<T extends ProjectOrderable>(
  projects: T[],
  sort: ProjectSort,
  customOrder: string[],
): string[] {
  return orderProjects(projects, sort, customOrder).map((p) => p.runId);
}