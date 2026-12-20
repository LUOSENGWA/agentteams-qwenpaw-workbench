// beta9.49 任务房归属纯函数单测（用户指令②「房间问题仍未解」Layer A =
// 房间归属上图面 + F4 数据面复活；根因定案 = ROOM-ROOT-CAUSE-20261127.md）。
// 运行：cd frontend && node scripts/vitest-gate.mjs tests/beta9.49-room-attribution.vitest.test.ts
// 覆盖：mergeServiceTaskRows 第三参 taskRooms（权威 /rooms 端点绑定 =
// 服务域 tasks.origin_room_id 列的唯一透出读路径）：权威优先 / metadata_json
// 三源 fallback（镜像服务域 resolveTaskOriginRoom 优先级）/ 两者皆缺 =
// 诚实无标注 / room_title 仅权威携带；buildProjectGraph 任务节点
// roomId/roomTitle 透传；F4 hasRoomAttribution 复活链（room_id 进
// tasks_detail → scopeProjectWorkflow 任务房作用域触发 = 零改动机制原样复活）。
import { describe, expect, it } from "vitest";

import {
  mergeServiceTaskRows,
  type ServiceTaskRow,
  type TaskDetail,
  type TaskRoomBinding,
} from "../src/api/domains/workflow.ts";
import { buildProjectGraph } from "../src/workflowboard/topologyModel.ts";
import { scopeProjectWorkflow } from "../src/lib/workflowScope.ts";

describe("mergeServiceTaskRows taskRooms（beta9.49）", () => {
  it("权威绑定命中 = room_id 取端点值 + room_title 注入", () => {
    const rows: ServiceTaskRow[] = [
      {
        id: "01MSVCROW0000000000000000001",
        title: "proof task explicit room",
        status: "planned",
      },
    ];
    const rooms = new Map<string, TaskRoomBinding>([
      [
        "01MSVCROW0000000000000000001",
        { room_id: "!proof-task-room:d41.example", title: "proof task explicit room" },
      ],
    ]);
    const out = mergeServiceTaskRows(undefined, rows, rooms);
    expect(out.length).toBe(1);
    expect(out[0].room_id).toBe("!proof-task-room:d41.example");
    expect(out[0].room_title).toBe("proof task explicit room");
  });

  it("权威绑定 > metadata_json 三源 fallback（冲突取权威，镜像服务域 origin 语义）", () => {
    const rows: ServiceTaskRow[] = [
      {
        id: "01MSVCROW0000000000000000002",
        title: "T",
        metadata_json: {
          source_room_id: "!meta-doc-room:d41.example",
        },
      },
    ];
    const rooms = new Map<string, TaskRoomBinding>();
    // 权威端点说 A，metadata 说 B = 权威赢（origin_room_id 列是创建路径
    // 一次性写入的正源；metadata_json = S4 残留文档 fallback 形态）。
    rooms.set("01MSVCROW0000000000000000002", {
      room_id: "!authoritative-room:d41.example",
    });
    const out = mergeServiceTaskRows(undefined, rows, rooms);
    expect(out[0].room_id).toBe("!authoritative-room:d41.example");
    expect(out[0].room_title).toBeUndefined();
  });

  it("任务行 origin_room_id 直接字段可用，且权威绑定仍优先", () => {
    const rows: ServiceTaskRow[] = [
      { id: "01MSVCROW0000000000000000101", origin_room_id: "!row-origin:d41.example" },
    ];
    const direct = mergeServiceTaskRows(undefined, rows);
    expect(direct[0].room_id).toBe("!row-origin:d41.example");
    const rooms = new Map<string, TaskRoomBinding>([
      ["01MSVCROW0000000000000000101", { room_id: "!bound:d41.example" }],
    ]);
    const bound = mergeServiceTaskRows(undefined, rows, rooms);
    expect(bound[0].room_id).toBe("!bound:d41.example");
  });

  it("origin_room_id 优先于 metadata_json fallback", () => {
    const rows: ServiceTaskRow[] = [
      {
        id: "01MSVCROW0000000000000000102",
        origin_room_id: "!origin-wins:d41.example",
        metadata_json: { source_room_id: "!meta-loses:d41.example" },
      },
    ];
    const out = mergeServiceTaskRows(undefined, rows);
    expect(out[0].room_id).toBe("!origin-wins:d41.example");
  });

  it("无权威绑定 = metadata_json 直接键 room_id（legacy task meta §1.3 形态）", () => {
    const rows: ServiceTaskRow[] = [
      {
        id: "01MSVCROW0000000000000000003",
        metadata_json: { room_id: "!direct-meta-room:d41.example" },
      },
    ];
    const out = mergeServiceTaskRows(undefined, rows);
    expect(out[0].room_id).toBe("!direct-meta-room:d41.example");
    expect(out[0].room_title).toBeUndefined();
  });

  it("无权威绑定 = metadata_json.source_room_id（controller handoff 文档形态）", () => {
    const rows: ServiceTaskRow[] = [
      {
        id: "01MSVCROW0000000000000000004",
        metadata_json: {
          source_room_id: "!proof-metaroom:d41.example",
        },
      },
    ];
    const out = mergeServiceTaskRows(undefined, rows);
    expect(out[0].room_id).toBe("!proof-metaroom:d41.example");
  });

  it("无权威绑定 = metadata_json.task_origin.room_id（嵌套形态，最低优先级）", () => {
    const rows: ServiceTaskRow[] = [
      {
        id: "01MSVCROW0000000000000000005",
        metadata_json: {
          task_origin: { room_id: "!nested-origin-room:d41.example" },
          source_room_id: "!src-room:d41.example",
        },
      },
    ];
    const out = mergeServiceTaskRows(undefined, rows);
    // 三源优先级：直接键 > source_room_id > task_origin.room_id
    expect(out[0].room_id).toBe("!src-room:d41.example");
  });

  it("仅 task_origin.room_id（source_room_id 缺）= 取嵌套值", () => {
    const rows: ServiceTaskRow[] = [
      {
        id: "01MSVCROW0000000000000000006",
        metadata_json: {
          task_origin: { room_id: "!should-lose:d41.example" },
        },
      },
    ];
    const out = mergeServiceTaskRows(undefined, rows);
    expect(out[0].room_id).toBe("!should-lose:d41.example");
  });

  it("权威 + metadata 全缺 = 诚实无 room 字段（不造数据）", () => {
    const rows: ServiceTaskRow[] = [
      { id: "01MSVCROW0000000000000000007", title: "no room" },
    ];
    const rooms = new Map<string, TaskRoomBinding>([
      ["other-task-id", { room_id: "!x:d41.example" }],
    ]);
    const out = mergeServiceTaskRows(undefined, rows, rooms);
    expect(out[0].room_id).toBeUndefined();
    expect(out[0].room_title).toBeUndefined();
  });

  it("metadata_json 为字符串形态（两代际兼容）= 防御解析后三源可用", () => {
    const rows: ServiceTaskRow[] = [
      {
        id: "01MSVCROW0000000000000000008",
        metadata_json:
          JSON.stringify({ source_room_id: "!string-meta-room:d41.example" }),
      },
    ];
    const out = mergeServiceTaskRows(undefined, rows);
    expect(out[0].room_id).toBe("!string-meta-room:d41.example");
  });
});

describe("buildProjectGraph 任务节点房间透传（beta9.49）", () => {
  it("TaskDetail.room_id/room_title = 节点 roomId/roomTitle", () => {
    const ev = {
      runId: "P1",
      title: "Room-Association Proof",
      status: "active",
      room_id: "",
      room_name: "",
      sender: "",
      ts: 0,
      taskDetails: [
        {
          task_id: "01M87CBP7P7F1Q086R2W26412P",
          title: "proof task explicit room",
          status: "planned",
          room_id: "!proof-task-room:d41.example",
          room_title: "proof task explicit room",
        },
        {
          task_id: "01M87CBP94612R6D2A37144G17",
          title: "proof task meta-doc room",
          status: "planned",
        },
      ],
    } as unknown as Parameters<typeof buildProjectGraph>[0];
    const g = buildProjectGraph(ev);
    const withRoom = g.nodes.find(
      (n) => n.taskId === "01M87CBP7P7F1Q086R2W26412P",
    );
    const withoutRoom = g.nodes.find(
      (n) => n.taskId === "01M87CBP94612R6D2A37144G17",
    );
    expect(withRoom?.roomId).toBe("!proof-task-room:d41.example");
    expect(withRoom?.roomTitle).toBe("proof task explicit room");
    expect(withoutRoom?.roomId).toBeUndefined();
    expect(withoutRoom?.roomTitle).toBeUndefined();
  });
});

describe("F4 复活链（beta9.49，机制零改动 = 数据驱动）", () => {
  it("room_id 进 tasks_detail → hasRoomAttribution=true + 任务房作用域触发", () => {
    const project = {
      runId: "P1",
      title: "Room-Association Proof",
      status: "active",
      room_id: "!proof-proj-room:d41.example",
      projectRoomId: "!proof-proj-room:d41.example",
      room_name: "",
      sender: "",
      ts: 0,
      taskDetails: [
        {
          task_id: "T1",
          title: "task in room A",
          status: "planned",
          room_id: "!task-room-a:d41.example",
        },
        {
          task_id: "T2",
          title: "task in room B",
          status: "planned",
          room_id: "!task-room-b:d41.example",
        },
      ],
    } as unknown as Parameters<typeof scopeProjectWorkflow>[0];
    const scoped = scopeProjectWorkflow(project, "!task-room-a:d41.example");
    expect(scoped.hasRoomAttribution).toBe(true);
    expect(scoped.isTaskRoomScope).toBe(true);
    expect(scoped.tasksScoped.length).toBe(1);
    expect(scoped.tasksScoped[0].task_id).toBe("T1");
  });

  it("无 room_id（d41 存量场景）= hasRoomAttribution=false + 作用域不触发（行为不变）", () => {
    const project = {
      runId: "P2",
      title: "F1A3",
      status: "active",
      room_id: "",
      room_name: "",
      sender: "",
      ts: 0,
      taskDetails: [
        { task_id: "T1", title: "no room", status: "completed" },
      ],
    } as unknown as Parameters<typeof scopeProjectWorkflow>[0];
    const scoped = scopeProjectWorkflow(project, "!any-room:d41.example");
    expect(scoped.hasRoomAttribution).toBe(false);
    expect(scoped.isTaskRoomScope).toBe(false);
    expect(scoped.tasksScoped.length).toBe(1);
  });
});
