// Project ordering shared by the project list, the home workflow overview and
// the project page topology. One persisted setting = one visible order.
// **Pending**: these ordering keys (including group order) are localStorage only;
// AgentTeams DB has no project-group/user-org table yet (2026-12-20 gap).
//
// 组内拖拽排序：
// - 全局 customOrder（CUSTOM_ORDER_KEY）语义不变：与产物面板共用 = 同一份用户
//   顺序（跨端同一选择器），也是分组列表的兜底顺序。
// - 新增「组内顺序」独立持久化（GROUP_ORDER_KEY，groupId → runId[]）：分组列表
//   里拖拽只改本组桶，其他组显示顺序零变化（此前组内拖拽写的是扁平全局序，会
//   连带重排其他组）。无显式组内序的组沿用全局 customOrder。
// - 纯函数 + localStorage 薄封装可在 node 直跑（tests/project-group-order.test.ts）；
//   useProjectSortSettings 才延迟取宿主 React（模块顶层零 window/host 访问）。

export type ProjectSort = "recent" | "name" | "custom";

const SORT_KEY = "agentteams-qwenpaw-workbench:proj-sort";
const CUSTOM_ORDER_KEY = "agentteams-qwenpaw-workbench:proj-custom-order";
/** 组内顺序（）：与全局 customOrder 分开的持久化键。 */
const GROUP_ORDER_KEY = "agentteams-qwenpaw-workbench:proj-group-order";
/** 本模块持久化键的公共前缀（跨标签页 storage 事件只关心这些键）。 */
const SETTINGS_STORAGE_PREFIX = "agentteams-qwenpaw-workbench:proj-";
/** 同标签页写盘通知（localStorage 的 storage 事件只在其他标签页触发）。 */
export const PROJECT_SORT_SETTINGS_EVENT =
  "agentteams-qwenpaw-workbench:project-sort-settings";

function notifyProjectSortSettings(): void {
  try {
    if (typeof window !== "undefined" && typeof window.dispatchEvent === "function") {
      window.dispatchEvent(new Event(PROJECT_SORT_SETTINGS_EVENT));
    }
  } catch {
    // 订阅通知失败不影响设置本身（UI 会在下一次挂载/持久化事件时读到新值）。
  }
}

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
  notifyProjectSortSettings();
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
  notifyProjectSortSettings();
}

/** 分组 → 组内 runId 顺序（组内拖拽产物；缺省 = 该组沿用全局 customOrder）。 */
export type ProjectGroupOrders = Record<string, string[]>;

/** 读组内顺序（本地组织面；非法/损坏值防御为 {}——绝不因脏数据崩列表）。 */
export function readProjectGroupOrders(): ProjectGroupOrders {
  try {
    const raw = JSON.parse(window.localStorage.getItem(GROUP_ORDER_KEY) || "{}");
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
    const out: ProjectGroupOrders = {};
    for (const [gid, value] of Object.entries(raw as Record<string, unknown>)) {
      if (!gid || !Array.isArray(value)) continue;
      const ids = value.filter((x): x is string => typeof x === "string" && x.length > 0);
      if (ids.length > 0) out[gid] = ids;
    }
    return out;
  } catch {
    return {};
  }
}

export function writeProjectGroupOrders(orders: ProjectGroupOrders): void {
  try {
    window.localStorage.setItem(GROUP_ORDER_KEY, JSON.stringify(orders));
  } catch {
    // Storage unavailable: keep the in-memory order only.
  }
  notifyProjectSortSettings();
}

export interface ProjectSortSettings {
  sort: ProjectSort;
  customOrder: string[];
  /** 分组 → 组内顺序（组内拖拽产物；缺省 = 该组沿用全局 customOrder）。 */
  groupOrders: ProjectGroupOrders;
}

function readProjectSortSettings(): ProjectSortSettings {
  return {
    sort: readProjectSort(),
    customOrder: readProjectCustomOrder(),
    groupOrders: readProjectGroupOrders(),
  };
}

/** 订阅项目排序设置变化：同页写盘（自定义事件）+ 跨标签页（storage 事件）。
 * 返回退订函数；非浏览器环境 = 空订阅（node 单测可直接 import 纯函数）。 */
export function subscribeProjectSortSettings(listener: () => void): () => void {
  if (
    typeof window === "undefined" ||
    typeof window.addEventListener !== "function" ||
    typeof window.removeEventListener !== "function"
  ) {
    return () => {};
  }
  const onStorage = (event: StorageEvent) => {
    const key = event?.key;
    if (key && !key.startsWith(SETTINGS_STORAGE_PREFIX)) return;
    listener();
  };
  window.addEventListener(PROJECT_SORT_SETTINGS_EVENT, listener);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(PROJECT_SORT_SETTINGS_EVENT, listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** 排序设置的唯一读取面：首次渲染读盘，同页写盘 / 跨标签页变化自动刷新。 */
export function useProjectSortSettings(): ProjectSortSettings {
  const React = window.QwenPaw.host.React;
  const [settings, setSettings] = React.useState<ProjectSortSettings>(
    readProjectSortSettings,
  );
  React.useEffect(() => {
    const refresh = () => setSettings(readProjectSortSettings());
    refresh();
    return subscribeProjectSortSettings(refresh);
  }, []);
  return settings;
}

/** 该组的组内顺序数组（不存在 = 空 = 沿用全局序）。 */
export function projectGroupOrderOf(
  orders: ProjectGroupOrders,
  groupId: string,
): string[] {
  const ids = orders[groupId];
  return Array.isArray(ids) ? ids : [];
}

/** 把 fromId 移到 toId 之前（顺序数组；toId 不在 = 移到末尾）。纯函数、幂等。 */
export function moveBefore(list: string[], fromId: string, toId: string): string[] {
  if (fromId === toId) return [...list];
  const next = list.filter((x) => x !== fromId);
  const idx = next.indexOf(toId);
  if (idx >= 0) next.splice(idx, 0, fromId);
  else next.push(fromId);
  return next;
}

function sameIds(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((id, i) => id === b[i]);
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
    // 未排过的项尾随（1e9 占位避免 Infinity - Infinity = NaN 破坏稳定排序）。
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

/** 组内排序（）：仅 sort=custom 且该组有显式组内序时生效。
 * - 显式排过的项目按组内序；
 * - 新项目（组内序里没有）保持输入顺序尾随（输入序 = 全局 customOrder 兜底/
 *   名称/时间序），不参与跨组比较 —— 拖一个组不会重排其他组。
 * - 其他排序模式（recent/name）返回输入顺序：组内顺序不在用户选择的排序下
 *   硬插（与全局 custom 语义一致：排序模式决定顺序）。 */
export function orderGroupProjects<T extends ProjectOrderable>(
  projects: T[],
  sort: ProjectSort,
  groupOrder: string[] | undefined,
): T[] {
  const arr = [...projects];
  if (sort !== "custom" || !groupOrder || groupOrder.length === 0) return arr;
  const rank = new Map(groupOrder.map((id, i) => [id, i]));
  const ranked: T[] = [];
  const tail: T[] = [];
  for (const p of arr) {
    if (rank.has(p.runId)) ranked.push(p);
    else tail.push(p);
  }
  ranked.sort((a, b) => (rank.get(a.runId) ?? 0) - (rank.get(b.runId) ?? 0));
  // 未排项保持输入序（稳定尾随）。
  return [...ranked, ...tail];
}

/** 组内拖拽：以该组当前显示顺序为基线重排，返回新的 orders（只替换 groupId
 * 的桶；其他组桶原样保留 = 跨组零副作用）。顺序未变 → 返回原对象（调用方
 * 用引用相等做「无需写盘/重渲染」守卫）。 */
export function moveProjectWithinGroup(
  orders: ProjectGroupOrders,
  groupId: string,
  currentOrder: string[],
  fromId: string,
  toId: string,
): ProjectGroupOrders {
  const next = moveBefore(currentOrder, fromId, toId);
  if (sameIds(next, currentOrder)) return orders;
  return { ...orders, [groupId]: next };
}

// project sort order used by the topology builder (custom > list order > title)
export function projectOrderIds<T extends ProjectOrderable>(
  projects: T[],
  sort: ProjectSort,
  customOrder: string[],
): string[] {
  return orderProjects(projects, sort, customOrder).map((p) => p.runId);
}
