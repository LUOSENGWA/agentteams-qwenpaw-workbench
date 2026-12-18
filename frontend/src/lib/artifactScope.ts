// beta9.47 TOPO-Q4：从 Artifacts.tsx 抽出的 L2 团队 scope 纯谓词（行为与组件内联
// 逻辑逐条一致；零 React 依赖，供 vitest 直测 fail-closed 语义）。
// 语义（TOPO-Q4 裁决，地图 §3.5.1 TOPO-Q4 行）：
//   visibleTeamIds === undefined = L1 管理员，不限制（全可见）
//   visibleTeamIds = [...]       = L2 matrix_scoped，仅保留有团队归属且在列表内的条目
//   visibleTeamIds = []          = L2 身份无效 / 无团队，全部不可见（诚实空态）
//   无 team_id 的条目 = L2 scope 下恒不可见（fail-closed，不 fail-open）。
// MFGraph events API 无团队维度（实证 ×2）→ 过滤只落在项目清单层。

export function filterByTeamScope<T extends { team_id?: string }>(
  events: readonly T[] | undefined | null,
  visibleTeamIds: readonly string[] | undefined,
): T[] {
  let list: T[] = [...(events || [])];
  if (visibleTeamIds)
    list = list.filter(
      (e) => e.team_id && visibleTeamIds.indexOf(e.team_id) >= 0,
    );
  return list;
}

export function teamScopeOptions<T extends { team_id?: string }>(
  events: readonly T[] | undefined | null,
  visibleTeamIds: readonly string[] | undefined,
): string[] {
  const s = new Set<string>();
  for (const e of events || [])
    if (
      e.team_id &&
      (!visibleTeamIds || visibleTeamIds.indexOf(e.team_id) >= 0)
    )
      s.add(e.team_id);
  return Array.from(s);
}
