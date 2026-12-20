// beta9.48 服务域任务行双源合并纯函数单测（WORKFLOW-GRAV-REDESIGN D1/D2）。
// 运行：cd frontend && node scripts/vitest-gate.mjs tests/beta9.48-service-merge.vitest.test.ts
// 覆盖 T1 mergeServiceTaskRows（服务域优先/新增/元数据双形/防崩）、
// T3 isStuckTask（关键词/租约过期/Go zero-time 防误判）、
// buildProjectGraph（服务行驱动节点/边三型/main_task_id 依赖边/active/stuck 标记）。
import { describe, expect, it } from "vitest";

import {
  mergeServiceTaskRows,
  normalizeMatrixHandle,
  type ServiceTaskRow,
  type TaskDetail,
} from "../src/api/domains/workflow.ts";
import { buildProjectGraph, isStuckTask } from "../src/workflowboard/topologyModel.ts";

describe("mergeServiceTaskRows", () => {
  it("无服务行 = 原样返回 legacy", () => {
    const legacy: TaskDetail[] = [
      { task_id: "a", status: "running", result_status: "ok" },
    ];
    const out = mergeServiceTaskRows(legacy, undefined);
    expect(out.length).toBe(1);
    expect(out[0].task_id).toBe("a");
    expect(out[0].result_status).toBe("ok");
  });

  it("服务域 depends_on 透传到 TaskDetail，进入项目 DAG 依赖边", () => {
    const rows: ServiceTaskRow[] = [
      { id: "dep", status: "completed", title: "dependency" },
      { id: "task", status: "planned", title: "dependent", depends_on: ["dep"] },
    ];
    const out = mergeServiceTaskRows([], rows);
    expect(out.find((t) => t.task_id === "task")?.depends_on).toEqual(["dep"]);
    const g = buildProjectGraph(
      {
        runId: "P-deps",
        title: "deps",
        status: "active",
        taskDetails: out.map((t) => ({
          task_id: t.task_id,
          status: t.status,
          title: t.title,
          depends_on: t.depends_on,
        })),
      } as never,
      false,
    );
    expect(
      g.edges.some(
        (e) =>
          e.kind === "depends" &&
          e.from === "task:dep" &&
          e.to === "task:task",
      ),
    ).toBe(true);
  });

  it("服务行命中 legacy = 服务域优先覆盖，legacy 独有字段保留", () => {
    const legacy: TaskDetail[] = [
      {
        task_id: "a",
        status: "planned",
        assigned_to: "old",
        result_status: "ok",
        room_id: "legacy-room",
      },
    ];
    const rows: ServiceTaskRow[] = [
      {
        id: "a",
        status: "assigned",
        assignee_id: "w2",
        title: "T",
        metadata_json: {
          room_id: "svc-room",
          history: [
            {
              seq: 1,
              from: "planned",
              to: "assigned",
              ts: "2026-11-27T03:00:00Z",
              actor: "leader:w2",
              action: "delegate_task",
            },
          ],
        },
      },
    ];
    const out = mergeServiceTaskRows(legacy, rows);
    expect(out.length).toBe(1);
    expect(out[0].status).toBe("assigned");
    expect(out[0].assigned_to).toBe("w2");
    expect(out[0].room_id).toBe("svc-room");
    expect(out[0].result_status).toBe("ok");
    expect(out[0].history?.length).toBe(1);
  });

  it("服务行未命中 = 新增条目（d41 旧代际场景）+ JSON 字符串元数据解析", () => {
    const rows: ServiceTaskRow[] = [
      {
        id: "01M80TBPJ33M0G0R1K681Z3T00",
        status: "completed",
        title: "S8A3 lifecycle task",
        assignee_id: "s8-worker-001",
        creator_id: "s8-system-001",
        project_uid: "P1",
        task_kind: "main",
        metadata_json:
          '{"room_id":"!room1:mx","spec":"do the thing","history":[{"seq":1,"from":"planned","to":"completed","ts":"2026-11-20T10:00:00Z","actor":"w","action":"complete"}]}',
      },
    ];
    const out = mergeServiceTaskRows([], rows);
    expect(out.length).toBe(1);
    const td = out[0];
    expect(td.task_id).toBe("01M80TBPJ33M0G0R1K681Z3T00");
    expect(td.status).toBe("completed");
    expect(td.assigned_to).toBe("s8-worker-001");
    expect(td.creator_id).toBe("s8-system-001");
    expect(td.room_id).toBe("!room1:mx");
    expect(td.spec).toBe("do the thing");
    expect(td.project_id).toBe("P1");
    expect(td.task_kind).toBe("main");
    expect(td.history?.length).toBe(1);
  });

  it("main_task_id 透传", () => {
    const rows: ServiceTaskRow[] = [
      { id: "exec-1", status: "running", main_task_id: "main-1" },
    ];
    const out = mergeServiceTaskRows([], rows);
    expect(out[0].main_task_id).toBe("main-1");
  });

  it("非法 metadata_json = 不崩、不造字段", () => {
    const rows: ServiceTaskRow[] = [
      { id: "x", metadata_json: "not-json{{" },
    ];
    const out = mergeServiceTaskRows([], rows);
    expect(out.length).toBe(1);
    expect(out[0].room_id).toBeUndefined();
    expect(out[0].history).toBeUndefined();
  });

  it("空数组服务行 = 原样返回", () => {
    const legacy: TaskDetail[] = [{ task_id: "a", status: "planned" }];
    const out = mergeServiceTaskRows(legacy, []);
    expect(out).toHaveLength(1);
    expect(out[0].task_id).toBe("a");
  });
});

// 指派身份回退（契约缺口 G1，LIVE 2026-11-27 实测）：服务行顶层 assignee_id
// 不存在（公开序列化器不投影），真实指派在 metadata_json.assigned_to，两形态
// 并存（主行 = MXID、execution/子任务行 = 纯名）。顶层缺时回退 + 归一；
// 顶层值存在（legacy 形态）= 原样保留（零行为变化）。
describe("指派身份回退（G1）", () => {
  it("顶层 assignee_id 缺 + metadata_json.assigned_to = MXID → 归一纯名", () => {
    const rows: ServiceTaskRow[] = [
      {
        id: "main-g1",
        status: "assigned",
        metadata_json: {
          assigned_to: "@d41-w2:matrix-local.agentteams.io:18080",
          spec: "do it",
        },
      },
    ];
    const out = mergeServiceTaskRows([], rows);
    expect(out[0].assigned_to).toBe("d41-w2");
    expect(out[0].spec).toBe("do it");
  });

  it("metadata_json.assigned_to = 纯名（JSON 字符串形态）→ 幂等透传", () => {
    const rows: ServiceTaskRow[] = [
      {
        id: "exec-g1",
        status: "assigned",
        main_task_id: "main-g1",
        metadata_json: JSON.stringify({ assigned_to: "d41-w3" }),
      },
    ];
    const out = mergeServiceTaskRows([], rows);
    expect(out[0].assigned_to).toBe("d41-w3");
    expect(out[0].main_task_id).toBe("main-g1");
  });

  it("顶层 assignee_id 存在 = 原样保留（不回退、不归一）", () => {
    const rows: ServiceTaskRow[] = [
      {
        id: "legacy-g1",
        status: "assigned",
        assignee_id: "@raw-legacy:should-stay",
        metadata_json: { assigned_to: "other" },
      },
    ];
    const out = mergeServiceTaskRows([], rows);
    expect(out[0].assigned_to).toBe("@raw-legacy:should-stay");
  });

  it("坏形 metadata_json（非 JSON 串）= 不炸、无 assigned_to", () => {
    const rows: ServiceTaskRow[] = [
      { id: "bad-g1", metadata_json: "not-json{{" },
    ];
    const out = mergeServiceTaskRows([], rows);
    expect(out[0].assigned_to).toBeUndefined();
  });
});

describe("normalizeMatrixHandle", () => {
  it("MXID（带/不带端口 domain）→ 纯名", () => {
    expect(normalizeMatrixHandle("@d41-w2:matrix-local.agentteams.io:18080")).toBe("d41-w2");
    expect(normalizeMatrixHandle("@d41-w2:d41.example")).toBe("d41-w2");
  });
  it("纯名 / 空串 = 幂等", () => {
    expect(normalizeMatrixHandle("d41-w2")).toBe("d41-w2");
    expect(normalizeMatrixHandle("")).toBe("");
    expect(normalizeMatrixHandle("  @x:dom  ")).toBe("x");
  });
});

describe("isStuckTask", () => {
  it("blocked/failed 关键词 = 卡住", () => {
    expect(isStuckTask({ status: "blocked" })).toBe(true);
    expect(isStuckTask({ status: "failed" })).toBe(true);
    expect(isStuckTask({ status: "running" })).toBe(false);
    expect(isStuckTask({ status: "completed" })).toBe(false);
  });

  it("assigned + 租约已过期 = 卡住；未过期 = 不卡住", () => {
    const past = new Date(Date.now() - 3600_000).toISOString();
    const future = new Date(Date.now() + 3600_000).toISOString();
    expect(isStuckTask({ status: "assigned", lease_until: past })).toBe(true);
    expect(isStuckTask({ status: "assigned", lease_until: future })).toBe(false);
    expect(isStuckTask({ status: "planned", lease_until: past })).toBe(false);
  });

  it("Go zero time（0001-01-01T00:00:00Z = 未设租约）= 不误判", () => {
    expect(
      isStuckTask({ status: "assigned", lease_until: "0001-01-01T00:00:00Z" }),
    ).toBe(false);
    expect(isStuckTask({ status: "assigned" })).toBe(false);
    expect(isStuckTask({ status: "assigned", lease_until: "" })).toBe(false);
  });
});

describe("buildProjectGraph（beta9.48 数据面）", () => {
  it("服务行任务明细 → 任务节点 + belongs 边 + 执行者节点", () => {
    const ev = {
      runId: "P1",
      title: "S8A3 project",
      status: "active",
      room_id: "",
      room_name: "",
      ts: 0,
      taskDetails: [
        {
          task_id: "01M80TBPJ33M0G0R1K681Z3T00",
          status: "completed",
          title: "S8A3 lifecycle task",
          assigned_to: "s8-worker-001",
        },
      ],
    };
    const g = buildProjectGraph(ev as never);
    const taskNode = g.nodes.find((n) => n.kind === "task");
    expect(taskNode).toBeTruthy();
    expect(taskNode!.label).toBe("S8A3 lifecycle task");
    expect(
      g.nodes.some((n) => n.kind === "executor" && n.label === "s8-worker-001"),
    ).toBe(true);
    expect(g.edges.some((e) => e.kind === "belongs")).toBe(true);
    expect(g.edges.some((e) => e.kind === "executes")).toBe(true);
  });

  it("main_task_id = 任务→任务 depends 边（main→exec 方向）", () => {
    const ev = {
      runId: "P2",
      title: "coord project",
      status: "active",
      room_id: "",
      room_name: "",
      ts: 0,
      taskDetails: [
        { task_id: "main-1", status: "assigned", title: "main" },
        {
          task_id: "exec-1",
          status: "running",
          title: "exec",
          main_task_id: "main-1",
        },
      ],
    };
    const g = buildProjectGraph(ev as never);
    const depEdge = g.edges.find((e) => e.kind === "depends");
    expect(depEdge).toBeTruthy();
    expect(depEdge!.from).toBe("task:main-1");
    expect(depEdge!.to).toBe("task:exec-1");
  });

  it("project 只连依赖根任务，不把 execution 任务也连成星形", () => {
    const ev = {
      runId: "P2b",
      title: "coord project",
      status: "active",
      room_id: "",
      room_name: "",
      ts: 0,
      taskDetails: [
        { task_id: "main-1", status: "assigned", title: "main" },
        { task_id: "exec-1", status: "running", title: "exec", main_task_id: "main-1" },
      ],
    };
    const g = buildProjectGraph(ev as never);
    const belongs = g.edges.filter((e) => e.kind === "belongs");
    expect(belongs.map((e) => e.to)).toEqual(["task:main-1"]);
  });

  it("compact 模式可省略 executor 节点/边，任务仍保留 assignedTo", () => {
    const ev = {
      runId: "P2c",
      title: "compact",
      status: "active",
      room_id: "",
      room_name: "",
      ts: 0,
      taskDetails: [
        {
          task_id: "task-1",
          status: "running",
          title: "compact task",
          assigned_to: "worker-a",
        },
      ],
    };
    const g = buildProjectGraph(ev as never, false);
    expect(g.nodes.some((n) => n.kind === "executor")).toBe(false);
    expect(g.edges.some((e) => e.kind === "executes")).toBe(false);
    expect(g.nodes.find((n) => n.kind === "task")!.assignedTo).toBe("worker-a");
  });

  it("main_task_id 指向不存在节点 = 边不炸（渲染层 posById 守卫丢弃）", () => {
    const ev = {
      runId: "P3",
      title: "orphan",
      status: "active",
      room_id: "",
      room_name: "",
      ts: 0,
      taskDetails: [
        { task_id: "exec-9", status: "running", title: "x", main_task_id: "ghost" },
      ],
    };
    const g = buildProjectGraph(ev as never);
    expect(g.nodes.length).toBeGreaterThan(0);
    expect(
      g.edges.some((e) => e.from === "task:ghost" || e.to === "task:ghost"),
    ).toBe(false);
  });

  it("active/stuck 标记随状态", () => {
    const ev = {
      runId: "P4",
      title: "markers",
      status: "active",
      room_id: "",
      room_name: "",
      ts: 0,
      taskDetails: [
        { task_id: "t-run", status: "running", title: "r" },
        { task_id: "t-bad", status: "blocked", title: "b" },
        { task_id: "t-plan", status: "planned", title: "p" },
      ],
    };
    const g = buildProjectGraph(ev as never);
    const run = g.nodes.find((n) => n.taskId === "t-run");
    const bad = g.nodes.find((n) => n.taskId === "t-bad");
    const plan = g.nodes.find((n) => n.taskId === "t-plan");
    expect(run!.active).toBe(true);
    expect(bad!.stuck).toBe(true);
    expect(plan!.active).toBeFalsy();
    expect(plan!.stuck).toBeFalsy();
  });
});
