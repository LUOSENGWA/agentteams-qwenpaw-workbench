// 项目列表 / 首页工作流总图 / 项目页团队拓扑共用的「显示顺序」。
//
// 两个持久化设置（projectSort.ts）+ 一份本地组织面（projectOrg.ts）合成：
// - sort recent/name/custom 决定全量排序；custom 的全局 customOrder 是兜底；
// - 有用户分组 / 固定来源分组时，先按 projectGroupBuckets 的桶顺序
//   （置顶用户组 → 用户组 → 固定来源组 → 未分组）分段，再在组内应用
//   orderGroupProjects（自定义排序下的显式组内序）。
// 规则只在 orderProjectDisplay 一处实现，各消费方不再各写一套分组/组内排序。
import {
  orderGroupProjects,
  orderProjects,
  type ProjectGroupOrders,
  type ProjectOrderable,
  type ProjectSort,
} from "./projectSort.ts";
import {
  projectGroupBucketId,
  projectGroupBuckets,
  UNGROUPED_GROUP_ID,
  type ProjectGroupBucket,
  type ProjectOrgState,
  type ProjectSourceable,
} from "./projectOrg.ts";

export interface ProjectDisplayGroup<T extends ProjectOrderable>
  extends ProjectGroupBucket {
  /** 该桶当前显示的项目（组内排序已应用）。 */
  projects: T[];
}

export interface ProjectDisplayOrder<T extends ProjectOrderable> {
  /** 与项目左栏同一判据：有用户分组，或存在有成员的固定来源分组。 */
  grouped: boolean;
  /** grouped = true 时的分组段（含空用户组，计数为 0）。 */
  groups: ProjectDisplayGroup<T>[];
  /** 最终显示顺序（grouped 时 = 各分组段依次摊平；否则 = 全量排序）。 */
  order: T[];
}

export function orderProjectDisplay<T extends ProjectOrderable & ProjectSourceable>(
  projects: T[],
  sort: ProjectSort,
  customOrder: string[],
  groupOrders: ProjectGroupOrders,
  org: Pick<ProjectOrgState, "groups" | "projectGroup">,
): ProjectDisplayOrder<T> {
  const flatSorted = orderProjects(projects, sort, customOrder);
  const buckets = projectGroupBuckets(projects, org);
  const grouped = org.groups.length > 0 || buckets.some((b) => b.fixed);
  if (!grouped) return { grouped: false, groups: [], order: flatSorted };
  const groups = buckets.map((bucket) => ({
    ...bucket,
    projects: orderGroupProjects(
      flatSorted.filter(
        (project) =>
          projectGroupBucketId(project.runId, project.source, org.projectGroup) ===
          bucket.id,
      ),
      sort,
      groupOrders[bucket.id],
    ),
  }));
  return {
    grouped: true,
    groups,
    order: groups.flatMap((group) => group.projects),
  };
}

export interface ProjectTopologyOrder {
  /** AggregateTopology 的 projectOrder：已含分组顺序 + 组内顺序。 */
  projectOrder: string[];
  /** grouped 时的组名表（固定来源组/未分组的名字已翻译，供图面组标签展示）。 */
  orgGroups: { id: string; name: string }[];
  /** grouped 时按有效分组（手动 > 固定来源 > 未分组）给出桶 id。 */
  projectGroupOf?: (pid: string) => string;
}

/** 拓扑图消费的排序/分组投影（首页工作流总图 + 项目页团队范围图共用）。 */
export function projectTopologyOrder<T extends ProjectOrderable & ProjectSourceable>(
  projects: T[],
  sort: ProjectSort,
  customOrder: string[],
  groupOrders: ProjectGroupOrders,
  org: Pick<ProjectOrgState, "groups" | "projectGroup">,
  tr: (key: string) => string,
): ProjectTopologyOrder {
  const display = orderProjectDisplay(
    projects,
    sort,
    customOrder,
    groupOrders,
    org,
  );
  const projectOrder = display.order.map((project) => project.runId);
  if (!display.grouped) return { projectOrder, orgGroups: [] };
  const bucketByProject = new Map(
    projects.map((project) => [
      project.runId,
      projectGroupBucketId(project.runId, project.source, org.projectGroup),
    ]),
  );
  return {
    projectOrder,
    orgGroups: display.groups.map((group) => ({
      id: group.id,
      name:
        group.fixed || group.id === UNGROUPED_GROUP_ID ? tr(group.name) : group.name,
    })),
    projectGroupOf: (pid) => bucketByProject.get(pid) || UNGROUPED_GROUP_ID,
  };
}
