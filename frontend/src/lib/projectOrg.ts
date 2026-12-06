// 项目分组 / 归档（本地组织面，参照 QwenPaw 会话的 groups + archived_at 语义：
// 分组 = 用户自定义分组（非团队），归档 = 从活跃列表隐藏、可切回）。
// 存储：localStorage（wb.projectOrg.v1），跨页面共享 + 订阅刷新。
import type * as ReactNS from "react";

const React: typeof ReactNS = window.QwenPaw.host.React;

export type ProjectGroup = { id: string; name: string; pinned?: boolean };
export type ProjectOrgState = {
  groups: ProjectGroup[];
  projectGroup: Record<string, string>;
  archived: string[];
};

const KEY = "wb.projectOrg.v1";
const listeners = new Set<() => void>();

function load(): ProjectOrgState {
  try {
    const raw = JSON.parse(window.localStorage.getItem(KEY) || "null") as
      | Partial<ProjectOrgState>
      | null;
    if (raw && typeof raw === "object") {
      return {
        groups: Array.isArray(raw.groups) ? raw.groups : [],
        projectGroup: raw.projectGroup && typeof raw.projectGroup === "object" ? raw.projectGroup : {},
        archived: Array.isArray(raw.archived) ? raw.archived : [],
      };
    }
  } catch {
    /* localStorage 不可用 → 空组织面 */
  }
  return { groups: [], projectGroup: {}, archived: [] };
}

let state: ProjectOrgState = load();

function commit(next: ProjectOrgState): void {
  state = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* 忽略持久化失败 */
  }
  listeners.forEach((fn) => fn());
}

export function createProjectGroup(name: string): ProjectGroup {
  const g: ProjectGroup = { id: "g" + Date.now().toString(36), name: name.trim() || "新分组" };
  commit({ ...state, groups: [...state.groups, g] });
  return g;
}

export function toggleProjectGroupPin(id: string): void {
  commit({
    ...state,
    groups: state.groups.map((g) => (g.id === id ? { ...g, pinned: !g.pinned } : g)),
  });
}

export function renameProjectGroup(id: string, name: string): void {
  const next = name.trim();
  if (!next) return;
  commit({
    ...state,
    groups: state.groups.map((g) => (g.id === id ? { ...g, name: next } : g)),
  });
}

export function moveProjectGroup(id: string, delta: -1 | 1): void {
  const index = state.groups.findIndex((g) => g.id === id);
  const target = index + delta;
  if (index < 0 || target < 0 || target >= state.groups.length) return;
  const groups = [...state.groups];
  const [group] = groups.splice(index, 1);
  groups.splice(target, 0, group);
  commit({ ...state, groups });
}

export function deleteProjectGroup(id: string): void {
  const projectGroup = { ...state.projectGroup };
  for (const pid of Object.keys(projectGroup)) if (projectGroup[pid] === id) delete projectGroup[pid];
  commit({ ...state, groups: state.groups.filter((g) => g.id !== id), projectGroup });
}

export function assignProjectGroup(pid: string, gid: string | null): void {
  const projectGroup = { ...state.projectGroup };
  if (gid) projectGroup[pid] = gid;
  else delete projectGroup[pid];
  commit({ ...state, projectGroup });
}

export function setProjectArchived(pid: string, archived: boolean): void {
  const set = new Set(state.archived);
  if (archived) set.add(pid);
  else set.delete(pid);
  commit({ ...state, archived: [...set] });
}

export function isProjectArchived(pid: string): boolean {
  return state.archived.includes(pid);
}

export function projectGroupOf(pid: string): string {
  return state.projectGroup[pid] || "";
}

export function useProjectOrg(): ProjectOrgState {
  const [, force] = React.useReducer((x: number) => x + 1, 0);
  React.useEffect(() => {
    listeners.add(force);
    return () => {
      listeners.delete(force);
    };
  }, [force]);
  return state;
}