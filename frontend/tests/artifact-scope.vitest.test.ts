// beta9.47 TOPO-Q4：L2 产物管理列表团队 scope fail-closed 语义单测。
// 被测对象 = src/lib/artifactScope.ts（从 Artifacts.tsx 抽出的纯谓词，
// 行为与组件内联逻辑逐条一致）。语义源 = TOPO-Q4 裁决（地图 §3.5.1 TOPO-Q4
// 行）+ state/r1-2/REGRESSION-BETA9.46-DUAL-END-20261126.md §2。

import { describe, expect, it } from "vitest";

import { filterByTeamScope, teamScopeOptions } from "../src/lib/artifactScope";

type Ev = { runId: string; team_id?: string };
const P_D41: Ev = { runId: "p1", team_id: "d41-team" };
const P_OTHER: Ev = { runId: "p2", team_id: "other-team" };
const P_NO_TEAM: Ev = { runId: "p3" };

describe("filterByTeamScope（L2 团队 scope fail-closed）", () => {
  it("undefined scope（L1 管理员）= 不限制，全部保留（含无团队归属条目）", () => {
    const out = filterByTeamScope([P_D41, P_OTHER, P_NO_TEAM], undefined);
    expect(out.map((e) => e.runId)).toEqual(["p1", "p2", "p3"]);
  });

  it("scope 命中 = 仅保留有团队归属且在列表内的项目", () => {
    const out = filterByTeamScope([P_D41, P_OTHER, P_NO_TEAM], ["d41-team"]);
    expect(out.map((e) => e.runId)).toEqual(["p1"]);
  });

  it("无 team_id 条目 = L2 scope 下恒不可见（fail-closed 不 fail-open）", () => {
    expect(filterByTeamScope([P_NO_TEAM], ["d41-team"])).toEqual([]);
  });

  it("scope = []（L2 身份无效 / 无团队）= 全部不可见", () => {
    expect(filterByTeamScope([P_D41, P_OTHER], [])).toEqual([]);
  });

  it("scope 多团队 = 并集可见", () => {
    const out = filterByTeamScope([P_D41, P_OTHER], ["d41-team", "other-team"]);
    expect(out.map((e) => e.runId).sort()).toEqual(["p1", "p2"]);
  });

  it("输入 undefined / null = 空列表，不抛异常", () => {
    expect(filterByTeamScope(undefined, ["d41-team"])).toEqual([]);
    expect(filterByTeamScope(null, undefined)).toEqual([]);
  });

  it("不改写入参数组（返回副本）", () => {
    const arr = [P_D41, P_OTHER];
    filterByTeamScope(arr, ["d41-team"]);
    expect(arr).toHaveLength(2);
  });
});

describe("teamScopeOptions（团队选项收窄）", () => {
  it("L2 scope = 选项收窄到可见集合（不出现「看得到选不了」）", () => {
    expect(teamScopeOptions([P_D41, P_OTHER, P_NO_TEAM], ["d41-team"])).toEqual([
      "d41-team",
    ]);
  });

  it("L1 不限制 = 全部条目团队归属并集（无归属条目不入集）", () => {
    expect(teamScopeOptions([P_D41, P_OTHER, P_NO_TEAM], undefined)).toEqual([
      "d41-team",
      "other-team",
    ]);
  });

  it("scope = [] = 空选项", () => {
    expect(teamScopeOptions([P_D41, P_OTHER], [])).toEqual([]);
  });
});
