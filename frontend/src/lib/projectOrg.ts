// 项目分组 / 归档（本地组织面，参照 QwenPaw 会话的 groups + archived_at 语义：
// 分组 = 用户自定义分组（非团队），归档 = 从活跃列表隐藏、可切回）。
// 存储：localStorage（wb.projectOrg.v1），跨页面共享 + 订阅刷新。
// **未做/待办**：AgentTeams DB 当前没有用户项目分组表/API；这是本地临时态，
// 不能跨设备同步，不能当 DB 级分组（见 2026-12-20 缺口文档与 TODO）。
//
// QwenPaw 式分组剩余两面：
// ① 固定来源分组（QwenPaw 会话的 cron/subagents 分组等价物）：用项目流快照
//    已有的 project meta source（WorkflowEvent.source = workflowResponse.source，
//    零新增请求）分类出 定时任务 / 子代理 / Manager 派发 三个固定分组。无 source、
//    自由文本渠道（matrix/qq…）或多重命中（无法判定）= 不归组（诚实缺省，
//    不猜来源）。固定分组是**派生视图**：不写 localStorage，用户自建分组/置顶
//    等本地组织面语义不变。
// ② 手动分配权威：projectGroup 里的显式条目（含显式移出 = 空串）恒覆盖来源派生。
//    assignProjectGroup(pid, null) 现在写显式空串（此前 delete key）——「把项目
//    拖出固定来源组」需要显式表达；旧状态（无 key）= 未手动分配过，行为不变。
// ③ 组内拖拽排序在 lib/projectSort.ts（组内顺序独立持久化、只改本组桶）。
//
// 模块顶层不触碰 window：宿主 React 延迟到 useProjectOrg 内取（纯函数/单测可在
// node 直接 import；存储访问全部走 try/catch 兜底）。
import type * as ReactNS from "react";

/** 宿主 React 实例（hooks 必须用宿主同一实例；延迟取值 = 模块可 node 直载）。 */
function hostReact(): typeof ReactNS {
  return window.QwenPaw.host.React;
}

export type ProjectGroup = { id: string; name: string; pinned?: boolean };
export type ProjectOrgState = {
  groups: ProjectGroup[];
  projectGroup: Record<string, string>;
  archived: string[];
};

// ── 固定来源分组（QwenPaw cron/subagents 等价物）─────────────────────────

/** 项目来源分类键：定时任务 / 子代理 / Manager 派发。 */
export type ProjectSourceKey = "cron" | "subagent" | "manager";

export interface FixedSourceGroupDef {
  /** 稳定桶 id（派生视图键；"__src:" 前缀不与用户分组 id 冲突）。 */
  id: string;
  source: ProjectSourceKey;
  /** i18n 字典 key（渲染层 tr()）。 */
  name: string;
}

/** 固定来源分组定义（固定顺序；只渲染有成员的组，见 projectGroupBuckets）。 */
export const FIXED_SOURCE_GROUPS: readonly FixedSourceGroupDef[] = [
  { id: "__src:cron", source: "cron", name: "定时任务" },
  { id: "__src:subagent", source: "subagent", name: "子代理" },
  { id: "__src:manager", source: "manager", name: "Manager 派发" },
];

/** 未分组桶 id（用户组 / 固定来源组之外的兜底桶；也是 orgFilter 的伪分组值）。 */
export const UNGROUPED_GROUP_ID = "__none__";

const FIXED_BY_ID = new Map(FIXED_SOURCE_GROUPS.map((g) => [g.id, g]));

export function isFixedSourceGroupId(id: string): boolean {
  return FIXED_BY_ID.has(id);
}

export function fixedSourceGroupName(id: string): string {
  return FIXED_BY_ID.get(id)?.name || "";
}

/** 项目来源分类（project meta source 自由文本归一；只认明确来源）：
 * - cron：cron / schedule(d) / timer / 定时；
 * - subagent：subagent / sub-agent / delegate(d) / delegation / spawn / 子代理；
 * - manager：manager / handoff / dispatch / 派发；
 * - 空 / 其他渠道（matrix、qq…）= ""（来源未知，不归固定组）；
 * - 同时命中多类 = ""（歧义 → 保持手动分组权威，不猜）。 */
export function classifyProjectSource(source?: string): ProjectSourceKey | "" {
  const s = String(source || "").trim().toLowerCase();
  if (!s) return "";
  const hits: ProjectSourceKey[] = [];
  if (/(\bcron\b|\bschedule[ds]?\b|\btimer\b|定时)/.test(s)) hits.push("cron");
  if (/(\bsub-?agents?\b|\bdelegat(e|ed|ion)\b|\bspawn(ed)?\b|子代理)/.test(s))
    hits.push("subagent");
  if (/(\bmanager\b|\bhandoff\b|\bdispatch(ed)?\b|派发)/.test(s)) hits.push("manager");
  return hits.length === 1 ? hits[0] : "";
}

/** 项目来源 → 固定来源分组 id（未知/歧义 = ""）。 */
export function fixedSourceGroupIdOf(source?: string): string {
  const key = classifyProjectSource(source);
  if (!key) return "";
  for (const def of FIXED_SOURCE_GROUPS) if (def.source === key) return def.id;
  return "";
}

// ── 本地组织面状态（localStorage，单实例 + 订阅）───────────────────────

const KEY = "wb.projectOrg.v1";
const listeners = new Set<() => void>();

function load(): ProjectOrgState {
  try {
    const raw = JSON.parse(window.localStorage.getItem(KEY) || "null") as
      | Partial<ProjectOrgState>
      | null;
    if (raw && typeof raw === "object") {
      const projectGroup: Record<string, string> = {};
      const src =
        raw.projectGroup && typeof raw.projectGroup === "object" ? raw.projectGroup : {};
      // 只收字符串值（脏 localStorage 防御；显式空串 = 显式移出分组，保留）。
      for (const [pid, gid] of Object.entries(src as Record<string, unknown>)) {
        if (typeof gid === "string") projectGroup[pid] = gid;
      }
      return {
        groups: Array.isArray(raw.groups) ? raw.groups : [],
        projectGroup,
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

/** 手动分配分组（权威）：gid = null → 写显式空串覆盖固定来源分组（拖出分组），
 * 不 delete key（删除会回退到来源派生 = 拖出后又被吸回来源组）。 */
export function assignProjectGroup(pid: string, gid: string | null): void {
  const projectGroup = { ...state.projectGroup };
  projectGroup[pid] = gid || "";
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

/** 手动分配的分组 id（"" = 未手动分配或显式移出）。语义与旧实现一致：
 * Artifacts / 总览抽屉等消费方按「手动分组」理解，不受固定来源派生影响。 */
export function projectGroupOf(pid: string): string {
  return state.projectGroup[pid] || "";
}

/** 是否手动分配过（含显式移出 = 空串覆盖）。 */
export function hasProjectGroupOverride(pid: string): boolean {
  return Object.prototype.hasOwnProperty.call(state.projectGroup, pid);
}

/** 有效分组 = 手动分配（权威，含显式移出）> 固定来源派生 > ""。 */
export function effectiveProjectGroupOf(pid: string, source?: string): string {
  if (hasProjectGroupOverride(pid)) return state.projectGroup[pid] || "";
  return fixedSourceGroupIdOf(source);
}

/** 分组桶 id（未分组归一为 UNGROUPED_GROUP_ID；渲染/组内排序/拖拽共用一把尺）。 */
export function projectGroupBucketId(
  pid: string,
  source: string | undefined,
  projectGroup: Record<string, string> | undefined,
): string {
  if (projectGroup && Object.prototype.hasOwnProperty.call(projectGroup, pid)) {
    return projectGroup[pid] || UNGROUPED_GROUP_ID;
  }
  return fixedSourceGroupIdOf(source) || UNGROUPED_GROUP_ID;
}

export interface ProjectGroupBucket {
  /** 桶 id：用户组 id / 固定来源 "__src:*" / "__none__"（未分组）。 */
  id: string;
  /** 展示名：用户组 = 用户输入名；固定来源 = i18n 字典 key（渲染层 tr）。 */
  name: string;
  count: number;
  /** 固定来源派生组（name 为 i18n key）。 */
  fixed?: boolean;
  /** 用户置顶（固定来源组恒不置顶）。 */
  pinned?: boolean;
}

/** 项目来源字段子集（WorkflowEvent 快照足够；纯函数入参）。 */
export interface ProjectSourceable {
  runId: string;
  source?: string;
}

/** 分组桶派生（渲染顺序 = 用户分组（置顶优先、保持组序）→ 有成员的固定来源
 * 组（固定顺序）→ 未分组）。空用户组保留（历史行为：分组头恒在、可作拖放
 * 目标）；无成员的固定来源组不渲染（不制造空分类噪音）。 */
export function projectGroupBuckets(
  projects: ProjectSourceable[],
  org: Pick<ProjectOrgState, "groups" | "projectGroup">,
): ProjectGroupBucket[] {
  const counts = new Map<string, number>();
  for (const p of projects) {
    const gid = projectGroupBucketId(p.runId, p.source, org.projectGroup);
    counts.set(gid, (counts.get(gid) || 0) + 1);
  }
  const buckets: ProjectGroupBucket[] = [];
  const orderedGroups = [...org.groups].sort(
    (a, b) => Number(!!b.pinned) - Number(!!a.pinned),
  );
  for (const g of orderedGroups) {
    buckets.push({
      id: g.id,
      name: g.name,
      count: counts.get(g.id) || 0,
      ...(g.pinned ? { pinned: true } : {}),
    });
  }
  for (const def of FIXED_SOURCE_GROUPS) {
    const count = counts.get(def.id) || 0;
    if (count > 0) buckets.push({ id: def.id, name: def.name, fixed: true, count });
  }
  buckets.push({
    id: UNGROUPED_GROUP_ID,
    name: "未分组",
    count: counts.get(UNGROUPED_GROUP_ID) || 0,
  });
  return buckets;
}

export function useProjectOrg(): ProjectOrgState {
  const React = hostReact();
  const [, force] = React.useReducer((x: number) => x + 1, 0);
  React.useEffect(() => {
    listeners.add(force);
    return () => {
      listeners.delete(force);
    };
  }, [force]);
  return state;
}
