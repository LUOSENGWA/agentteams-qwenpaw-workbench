// beta9.30 拓扑重设计纯函数单测（vitest shim 通道）。
// 运行：cd frontend && node scripts/vitest-gate.mjs tests/topology-redesign.vitest.test.ts
// 覆盖 T4 朝向布局（层轴互换/尺寸）、T6 右栏宽 clamp、T2 作用域裁剪（F4 口径）、
// T3 节点→任务/依赖/历史/产物（含 MFGraph locator）解析。
import { describe, expect, it } from "vitest";

import {
  layoutProjectDag,
  DAG_DEFAULT_OPTIONS,
} from "../src/lib/workflowDagLayout.ts";
import { clampRailWidth } from "../src/lib/railWidth.ts";
import { scopeProjectWorkflow } from "../src/lib/workflowScope.ts";
import { buildProjectGraph, layoutGraph, type TopoGraph } from "../src/workflowboard/topologyModel.ts";
import {
  matchTaskForNode,
  nodeArtifactEntries,
  nodeDependencies,
  nodeHistory,
} from "../src/lib/nodeWorkflowDetail.ts";

const { nodeWidth: W, nodeHeight: H, gapX: GX, gapY: GY, padding: PAD } =
  DAG_DEFAULT_OPTIONS;

// 3 节点、2 层：a/b 在 layer0，c 在 layer1（依赖 a/b）。
const dagNodes = [
  { id: "a", layer: 0 },
  { id: "b", layer: 0 },
  { id: "c", layer: 1 },
];

describe("T4 layoutProjectDag 朝向", () => {
  it("horizontal（默认/现状）：层序 → y，同层节点 → x", () => {
    const l = layoutProjectDag(dagNodes);
    const a = l.positions.get("a");
    const b = l.positions.get("b");
    const c = l.positions.get("c");
    expect(a.y).toBe(8);
    expect(b.y).toBe(8); // 同层同一行
    expect(b.x - a.x).toBe(W + GX);
    expect(c.y).toBe(GY + 8); // 下一层向下
    expect(c.x).toBe(PAD + (2 * W + GX - W) / 2); // 单节点层在最大行宽内居中
    expect(l.width).toBe(2 * W + GX + 2 * PAD);
    expect(l.height).toBe(2 * GY + H);
  });

  it("vertical：层轴与层内轴互换（层序 → x，同层节点 → y）", () => {
    const l = layoutProjectDag(dagNodes, {}, "vertical");
    const a = l.positions.get("a");
    const b = l.positions.get("b");
    const c = l.positions.get("c");
    expect(a.x).toBe(PAD);
    expect(b.x).toBe(PAD); // 同层同一列
    expect(b.y - a.y).toBe(H + GY);
    expect(c.x).toBe(W + GX + PAD); // 下一层向右
    expect(c.y).toBe(PAD + (2 * H + GY - H) / 2); // 单节点层在最大列高内居中
    expect(l.width).toBe(2 * W + GX + 2 * PAD);
    expect(l.height).toBe(2 * H + GY + 2 * PAD);
  });

  it("空节点 = 空布局（宽高 0、无坐标）", () => {
    const l = layoutProjectDag([], {}, "vertical");
    expect(l.width).toBe(0);
    expect(l.height).toBe(0);
    expect(l.positions.size).toBe(0);
  });
});

describe("T6 右栏宽 clamp（280–640，默认 320）", () => {
  it("越界夹到边界、非有限数回默认、整数取整", () => {
    expect(clampRailWidth(100)).toBe(280);
    expect(clampRailWidth(9999)).toBe(640);
    expect(clampRailWidth(NaN)).toBe(320);
    expect(clampRailWidth(undefined)).toBe(320);
    expect(clampRailWidth(320.4)).toBe(320);
    expect(clampRailWidth("410" as unknown as number)).toBe(410);
  });
});

describe("T2 scopeProjectWorkflow（F4 房间作用域口径）", () => {
  const project = {
    runId: "p1",
    title: "P1",
    status: "active",
    projectRoomId: "!proj:x",
    room_id: "!source:x",
    nodes: [
      { id: "t1", task: "T1", dependsOn: [] },
      { id: "t2", task: "T2", dependsOn: ["t1"] },
      { id: "t3", task: "T3", dependsOn: [] },
    ],
    taskDetails: [
      { task_id: "T1", title: "一", room_id: "!room-a:x", history: [] },
      { task_id: "T2", title: "二", room_id: "!room-b:x", history: [] },
      { task_id: "T3", title: "三" },
    ],
  };

  it("无作用域/项目群房/发起房 = 全项目", () => {
    expect(scopeProjectWorkflow(project as never).isTaskRoomScope).toBe(false);
    expect(scopeProjectWorkflow(project as never, "!proj:x").isTaskRoomScope).toBe(false);
    expect(scopeProjectWorkflow(project as never, "!source:x").isTaskRoomScope).toBe(false);
    expect(scopeProjectWorkflow(project as never, "!source:x").tasksScoped).toHaveLength(3);
  });

  it("任务房作用域 = 该房间任务子集 + 可归属节点", () => {
    const s = scopeProjectWorkflow(project as never, "!room-a:x");
    expect(s.isTaskRoomScope).toBe(true);
    expect(s.tasksScoped.map((t) => t.task_id)).toEqual(["T1"]);
    expect(s.nodesScoped.map((n) => n.id)).toEqual(["t1"]);
    const s2 = scopeProjectWorkflow(project as never, "!room-b:x");
    expect(s2.nodesScoped.map((n) => n.id)).toEqual(["t2"]);
  });

  it("任务房无命中 = 空子集（诚实空态，不回落全量）", () => {
    const s = scopeProjectWorkflow(project as never, "!room-empty:x");
    expect(s.isTaskRoomScope).toBe(true);
    expect(s.tasksScoped).toEqual([]);
    expect(s.nodesScoped).toEqual([]);
  });

  it("fail-safe：无 projectRoomId / 无房间归属 = 不装作用域（回退全项目）", () => {
    const noProjRoom = { ...project, projectRoomId: undefined };
    expect(scopeProjectWorkflow(noProjRoom as never, "!room-a:x").isTaskRoomScope).toBe(false);
    const noRooms = {
      ...project,
      taskDetails: project.taskDetails.map((t) => ({ ...t, room_id: undefined })),
    };
    expect(scopeProjectWorkflow(noRooms as never, "!room-a:x").isTaskRoomScope).toBe(false);
  });
});

describe("T3 nodeWorkflowDetail（快照数据面）", () => {
  const tasks = [
    {
      task_id: "T1",
      title: "任务一",
      room_id: "!room:x",
      spec_path: "spec/T1.md",
      result_path: "results/T1.json",
      deliverables: [
        "out/plain.md",
        { path: "out/linked.md", mfgraph: { wsId: "w1", projectId: "p1", snapshotId: "s1", path: "out/linked.md" } },
        { file_path: "  " },
        null,
      ],
      history: [
        { ts: "2026-11-25T00:00:00Z", from: "planned", to: "assigned", action: "dispatch", actor: "@lead:hs" },
        { seq: 2, ts: "2026-11-25T00:10:00Z", to: "completed", action: "complete", note: "ok" },
      ],
    },
  ];

  it("节点→任务归属：task_id / title / id 兜底", () => {
    expect(matchTaskForNode({ task: "T1" }, tasks as never)?.task_id).toBe("T1");
    expect(matchTaskForNode({ task: "任务一" }, tasks as never)?.task_id).toBe("T1");
    expect(matchTaskForNode({ id: "unknown", name: "任务一" }, tasks as never)?.task_id).toBe("T1");
    expect(matchTaskForNode({ id: "nope" }, tasks as never)).toBeUndefined();
  });

  it("依赖上游/下游（按 dependsOn 与反向扫描）", () => {
    const nodes = [
      { id: "a", dependsOn: [] },
      { id: "b", dependsOn: ["a"] },
      { id: "c", dependsOn: ["b"] },
    ];
    expect(nodeDependencies(nodes[1] as never, nodes as never)).toEqual({
      upstream: ["a"],
      downstream: ["c"],
    });
  });

  it("history 映射（保留 seq/from/actor/note，旧→新原序）", () => {
    const rows = nodeHistory(tasks[0] as never);
    expect(rows).toHaveLength(2);
    expect(rows[0].action).toBe("dispatch");
    expect(rows[1].seq).toBe(2);
    expect(rows[1].note).toBe("ok");
    expect(nodeHistory(undefined)).toEqual([]);
  });

  it("产物条目：spec/result/交付物；对象条目解析 MFGraph locator，非法条目跳过", () => {
    const entries = nodeArtifactEntries(tasks[0] as never);
    expect(entries.map((e) => e.kind)).toEqual([
      "spec",
      "result",
      "deliverable",
      "deliverable",
    ]);
    const linked = entries.find((e) => e.mfgraph);
    expect(linked?.path).toBe("out/linked.md");
    expect(linked?.mfgraph).toEqual({
      wsId: "w1",
      projectId: "p1",
      snapshotId: "s1",
      path: "out/linked.md",
    });
    expect(nodeArtifactEntries(undefined)).toEqual([]);
  });
});

// P3：layoutGraph（topologyModel，D+ 派生面布局）朝向参数。
// 3 节点、2 层：a/b 在 layer0，c 依赖 a/b = layer1。
const topoGraph: TopoGraph = {
  level: "project",
  nodes: [
    { id: "a", kind: "project", label: "A", status: "running" },
    { id: "b", kind: "project", label: "B", status: "planned" },
    { id: "c", kind: "task", label: "C", status: "done" },
  ],
  edges: [
    { id: "e1", from: "a", to: "c", kind: "depends" },
    { id: "e2", from: "b", to: "c", kind: "depends" },
  ],
};
const TM = { nodeW: 100, nodeH: 60, gapX: 20, gapY: 30 };

describe("P3 layoutGraph 朝向（D+ 派生面）", () => {
  it("vertical-flow（缺省 = 现状）：层序 → y，同层节点 → x", () => {
    const l = layoutGraph(topoGraph, TM);
    const a = l.nodes.find((n) => n.id === "a")!;
    const b = l.nodes.find((n) => n.id === "b")!;
    const c = l.nodes.find((n) => n.id === "c")!;
    expect(a.y).toBe(0);
    expect(b.y).toBe(0); // 同层同一行
    expect(b.x - a.x).toBe(120); // nodeW + gapX
    expect(c.y).toBe(90); // 下一层向下（nodeH + gapY）
    expect(c.x).toBe(60); // 单节点层在最大行宽 (220) 内居中
    expect(l.width).toBe(220);
    expect(l.height).toBe(150);
  });

  it("horizontal-flow：层轴与层内轴互换（层序 → x，同层节点 → y）", () => {
    const l = layoutGraph(topoGraph, TM, "horizontal-flow");
    const a = l.nodes.find((n) => n.id === "a")!;
    const b = l.nodes.find((n) => n.id === "b")!;
    const c = l.nodes.find((n) => n.id === "c")!;
    expect(a.x).toBe(0);
    expect(b.x).toBe(0); // 同层同一列
    expect(b.y - a.y).toBe(90); // nodeH + gapY
    expect(c.x).toBe(120); // 下一层向右（nodeW + gapX）
    expect(c.y).toBe(45); // 单节点层在最大列高 (150) 内居中
    expect(l.width).toBe(220); // 层方向范围 = mainExtent
    expect(l.height).toBe(150); // 层内方向范围 = crossExtent
  });

  it("显式 vertical-flow = 缺省逐点一致（回归）", () => {
    const l1 = layoutGraph(topoGraph, TM);
    const l2 = layoutGraph(topoGraph, TM, "vertical-flow");
    expect(l2.nodes.map((n) => [n.x, n.y])).toEqual(l1.nodes.map((n) => [n.x, n.y]));
    expect(l2.width).toBe(l1.width);
    expect(l2.height).toBe(l1.height);
  });

  it("空节点：BFS 无层 → 主轴范围 0；Math.max(1) 下限语义（运行时不可达，记录现状）", () => {
    const empty: TopoGraph = { level: "portfolio", nodes: [], edges: [] };
    const l1 = layoutGraph(empty, TM);
    const l2 = layoutGraph(empty, TM, "horizontal-flow");
    // depths = [] → 主轴范围 = 0；Math.max(1, ...[]) = 1 → 副轴范围 =
    // 1×nodeW（vertical-flow）/ 1×nodeH（horizontal-flow）。
    // TopologyView L251 对空节点早退（诚实空态），本分支运行时不可达。
    expect(l1.width).toBe(100);
    expect(l1.height).toBe(0);
    expect(l2.width).toBe(0);
    expect(l2.height).toBe(60);
    expect(l1.nodes).toEqual([]);
    expect(l2.nodes).toEqual([]);
  });

  it("barycenter ordering removes a crossed pair within a layer", () => {
    const graph: TopoGraph = {
      level: "project",
      nodes: [
        { id: "a", kind: "project", label: "A", status: "running" },
        { id: "b", kind: "project", label: "B", status: "running" },
        { id: "c", kind: "task", label: "C", status: "running" },
        { id: "d", kind: "task", label: "D", status: "running" },
      ],
      // Deliberately crossed: a→d and b→c, while layer order is a,b / c,d.
      edges: [
        { id: "ad", from: "a", to: "d", kind: "depends" },
        { id: "bc", from: "b", to: "c", kind: "depends" },
      ],
    };
    const l = layoutGraph(graph, TM);
    const layer1 = l.nodes.filter((n) => n.layer === 1).map((n) => n.id);
    expect(layer1).toEqual(["d", "c"]);
  });

  it("longest-path 分层：直接边不会掩盖更深的依赖路径", () => {
    const graph: TopoGraph = {
      level: "project",
      nodes: [
        { id: "a", kind: "project", label: "A", status: "running" },
        { id: "b", kind: "task", label: "B", status: "running" },
        { id: "c", kind: "task", label: "C", status: "planned" },
      ],
      edges: [
        { id: "ab", from: "a", to: "b", kind: "depends" },
        { id: "bc", from: "b", to: "c", kind: "depends" },
        { id: "ac", from: "a", to: "c", kind: "depends" },
      ],
    };
    const l = layoutGraph(graph, TM);
    expect(l.nodes.find((n) => n.id === "b")!.layer).toBe(1);
    expect(l.nodes.find((n) => n.id === "c")!.layer).toBe(2);
  });
});

describe("layoutGraph 层内换行（窄容器纵向/横向）", () => {
  const graph: TopoGraph = {
    level: "portfolio",
    nodes: [
      { id: "a", kind: "project", label: "A", status: "running" },
      { id: "b", kind: "project", label: "B", status: "planned" },
      { id: "c", kind: "project", label: "C", status: "done" },
    ],
    edges: [],
  };
  it("vertical-flow wraps same-layer nodes into rows when maxCross is narrow", () => {
    const m = { nodeW: 100, nodeH: 60, gapX: 20, gapY: 30 };
    const l = layoutGraph(graph, m, "vertical-flow", 150);
    expect(l.width).toBe(100);
    expect(l.height).toBe(240);
    expect(l.nodes.map((n) => [n.id, n.x, n.y])).toEqual([
      ["a", 0, 0],
      ["b", 0, 90],
      ["c", 0, 180],
    ]);
  });
  it("horizontal-flow wraps same-layer nodes into columns when maxCross is short", () => {
    const m = { nodeW: 100, nodeH: 60, gapX: 20, gapY: 30 };
    const l = layoutGraph(graph, m, "horizontal-flow", 90);
    expect(l.width).toBe(340);
    expect(l.height).toBe(60);
    expect(l.nodes.map((n) => [n.id, n.x, n.y])).toEqual([
      ["a", 0, 0],
      ["b", 120, 0],
      ["c", 240, 0],
    ]);
  });
});

describe("project chain semantics (Task DAG)", () => {
  const event = {
    runId: "p1",
    title: "Project 1",
    status: "running",
    team_id: "team-1",
    room_name: "project-room",
    nodes: [],
    taskDetails: [
      { task_id: "A", title: "Root A", status: "done", assigned_to: "@lead:matrix", room_id: "!room-a:matrix", room_title: "A room" },
      { task_id: "B", title: "After A", status: "running", assigned_to: "@dev:matrix", main_task_id: "A", depends_on: ["A"] },
      { task_id: "C", title: "After B", status: "planned", assigned_to: "@dev:matrix", depends_on: ["B"] },
      { task_id: "D", title: "Independent D", status: "planned", assigned_to: "@ops:matrix" },
    ],
  } as never;

  it("project only points at dependency roots; dependency edges drive chain", () => {
    const g = buildProjectGraph(event, false);
    expect(g.nodes.length).toBe(5);
    expect(g.edges.filter((e) => e.kind === "executes").length).toBe(0);
    expect(g.edges.filter((e) => e.kind === "belongs").map((e) => e.to).sort()).toEqual(["task:A", "task:D"]);
    expect(
      g.edges.filter((e) => e.kind === "depends").map((e) => e.from + "=>" + e.to).sort(),
    ).toEqual(["task:A=>task:B", "task:B=>task:C"]);
  });

  it("executors are opt-in; task rooms stay metadata, not invented DAG nodes", () => {
    const g = buildProjectGraph(event, true);
    expect(g.nodes.filter((n) => n.kind === "executor").length).toBe(3);
    expect(g.edges.filter((e) => e.kind === "executes").length).toBe(4);
    const a = g.nodes.find((n) => n.id === "task:A")!;
    expect(a.roomId).toBe("!room-a:matrix");
    expect(g.nodes.some((n) => n.kind === "room")).toBe(false);
  });
});
