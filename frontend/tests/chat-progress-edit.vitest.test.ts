// 进度协议 + m.replace 编辑聚合回归（话题面板空白根因）：
// ① 最终编辑的 m.new_content 显式清 org.agentteams.progress_only（qwenpaw
//    channel.py `_edit_matrix_event`）——parse 后以编辑生效内容为准：占位根
//    变回普通正文（progressOnly 不残留 true、msgtype m.text）；否则话题面板
//    splitTurn 把 progress_only 帧全部跳过 → 面板只剩 header。
// ② 进度协议 tool_call 的状态更新写在 m.new_content.org.agentteams.run 里
//    （progress.py：running→succeeded/failed）——runBlocks 必须以编辑生效后
//    的 new_content 为准，不能停在 running。
// ③ splitTurn：progress_only 的结构化块（thinking/tool_call）仍进过程条
//    （thoughts/calls），text 块不产出正文答案；无块占位根仍进 answers
//    （面板渲染紧凑「运行过程」状态行），其余 progress_only 状态帧不渲染。
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchRoomMessages } from "../src/api/domains/chat";
import { buildTurns, splitTurn, type ChatMessage } from "../src/chat/ChatIR";
import type { RoomMessage } from "../src/api";
import { mergeRefresh } from "../src/roomHistory";

const T0 = 1_793_900_000_000;
const ROOT = "$root:hs";
const TOOL = "$tool:hs";
const WORKER = "@manager:hs";

let chunk: Record<string, unknown>[];
const fetchMock: ReturnType<typeof vi.fn> = vi.fn(async () =>
  new Response(JSON.stringify({ chunk, end: "", start: "" }), { status: 200 }),
);

beforeEach(() => {
  fetchMock.mockClear();
  chunk = [];
  (globalThis as unknown as { window: unknown }).window = {
    QwenPaw: {
      host: {
        fetch: fetchMock,
        getApiUrl: (p: string) => p,
        getApiToken: () => "",
      },
    },
  };
});

afterEach(() => {
  delete (globalThis as unknown as { window?: unknown }).window;
});

describe("m.replace 生效内容（new_content）", () => {
  it("占位根最终编辑清 progress_only → 解析结果 progressOnly 不残留、msgtype=m.text", async () => {
    chunk = [
      {
        type: "m.room.message",
        event_id: "$edit:hs",
        sender: WORKER,
        origin_server_ts: T0 + 5000,
        content: {
          msgtype: "m.text",
          body: "* ## 最终结论",
          "org.agentteams.progress_only": false,
          "m.new_content": {
            msgtype: "m.text",
            body: "## 最终结论",
            "org.agentteams.progress_only": false,
            "org.agentteams.run_id": "run-1",
          },
          "m.relates_to": { rel_type: "m.replace", event_id: ROOT },
        },
      },
      {
        type: "m.room.message",
        event_id: ROOT,
        sender: WORKER,
        origin_server_ts: T0,
        content: {
          msgtype: "m.notice",
          body: "处理中...",
          "org.agentteams.progress_only": true,
          "org.agentteams.run_id": "run-1",
        },
      },
    ];
    const page = await fetchRoomMessages("!r:hs");
    const root = page.messages.find((m) => m.event_id === ROOT);
    expect(root).toBeDefined();
    expect(root!.body).toBe("## 最终结论");
    expect(root!.msgtype).toBe("m.text");
    expect(root!.edited).toBe(true);
    expect(root!.progressOnly).toBeUndefined();
  });

  it("tool_call 状态更新在 m.new_content.org.agentteams.run → runBlocks 取编辑后状态", async () => {
    chunk = [
      {
        type: "m.room.message",
        event_id: "$edit-tool:hs",
        sender: WORKER,
        origin_server_ts: T0 + 4000,
        content: {
          msgtype: "m.notice",
          body: "* read_file",
          "org.agentteams.progress_only": true,
          "m.new_content": {
            msgtype: "m.notice",
            body: "read_file",
            "org.agentteams.progress_only": true,
            "org.agentteams.run": {
              version: "1",
              run_id: "run-1",
              blocks: [
                {
                  type: "tool_call",
                  tool_call_id: "c1",
                  tool_name: "read_file",
                  arguments: {},
                  status: "succeeded",
                  result: "ok",
                  started_at: 1,
                  finished_at: 2,
                },
              ],
            },
          },
          "m.relates_to": { rel_type: "m.replace", event_id: TOOL },
        },
      },
      {
        type: "m.room.message",
        event_id: TOOL,
        sender: WORKER,
        origin_server_ts: T0 + 1000,
        content: {
          msgtype: "m.notice",
          body: "read_file",
          "org.agentteams.progress_only": true,
          "org.agentteams.run": {
            version: "1",
            run_id: "run-1",
            blocks: [
              {
                type: "tool_call",
                tool_call_id: "c1",
                tool_name: "read_file",
                arguments: {},
                status: "running",
                started_at: 1,
              },
            ],
          },
        },
      },
    ];
    const page = await fetchRoomMessages("!r:hs");
    const tool = page.messages.find((m) => m.event_id === TOOL);
    expect(tool).toBeDefined();
    expect(tool!.progressOnly).toBe(true);
    expect(tool!.runBlocks).toHaveLength(1);
    expect(tool!.runBlocks![0].type).toBe("tool_call");
    const call = tool!.runBlocks![0] as { status?: string; tool_name?: string };
    expect(call.status).toBe("succeeded");
    expect(call.tool_name).toBe("read_file");
  });
});

// ── splitTurn 进度帧语义 ──────────────────────────────────────────
function cm(
  id: string,
  ts: number,
  body: string,
  extra: Partial<ChatMessage> = {},
): ChatMessage {
  return { id, sender: WORKER, ts, body, type: "m.text", ...extra };
}

function turnOf(messages: ChatMessage[]) {
  return {
    id: messages[0]?.id ?? "t",
    sender: messages[0]?.sender ?? WORKER,
    startTime: messages[0]?.ts ?? T0,
    messages,
    toolCalls: [],
    status: "done" as const,
  };
}

describe("splitTurn progress_only 帧（队列进度协议）", () => {
  it("progress_only 的 thinking/tool_call 结构化块仍进过程条；text 块不产出正文", () => {
    const turn = turnOf([
      cm("p1", T0, "执行过程", {
        type: "m.notice",
        progressOnly: true,
        runBlocks: [{ type: "thinking", content: "先看结构" }],
      }),
      cm("p2", T0 + 1000, "read_file", {
        type: "m.notice",
        progressOnly: true,
        runBlocks: [
          {
            type: "tool_call",
            tool_name: "read_file",
            arguments: {},
            status: "succeeded",
          },
        ],
      }),
      cm("p3", T0 + 2000, "摘要", {
        type: "m.notice",
        progressOnly: true,
        runBlocks: [{ type: "text", text: "过程摘要不该变成答案" }],
      }),
    ]);
    const split = splitTurn(turn, { workerMxids: { [WORKER]: true } });
    expect(split.thoughts.map((m) => m.id)).toEqual(["p1:thinking:0"]);
    expect(split.calls.map((c) => c.name)).toEqual(["read_file"]);
    expect(split.answers).toEqual([]);
  });

  it("progress_only 的无块占位根仍进 answers（面板渲染「运行过程」行）；状态帧不渲染", () => {
    const turn = turnOf([
      cm("ph", T0, "处理中...", { type: "m.notice", progressOnly: true }),
      cm("done", T0 + 1000, "本轮处理已完成。", {
        type: "m.notice",
        progressOnly: true,
      }),
    ]);
    const split = splitTurn(turn, { workerMxids: { [WORKER]: true } });
    expect(split.answers.map((m) => m.id)).toEqual(["ph"]);
    expect(split.thoughts).toEqual([]);
  });

  it("非 progress_only 的 text 块答案仍照常渲染", () => {
    const turn = turnOf([
      cm("a1", T0, "最终结论", {
        type: "m.text",
        runBlocks: [{ type: "text", text: "最终结论" }],
      }),
    ]);
    const split = splitTurn(turn, { workerMxids: { [WORKER]: true } });
    expect(split.answers.map((m) => m.body)).toEqual(["最终结论"]);
  });
});

describe("mergeRefresh：既有消息的编辑结果刷新（缓存不再压住新解析）", () => {
  const stale = {
    event_id: "a",
    sender: WORKER,
    origin_server_ts: T0,
    body: "处理中...",
    msgtype: "m.notice",
    progressOnly: true,
  } as RoomMessage;
  const old = {
    event_id: "old",
    sender: WORKER,
    origin_server_ts: T0 - 1000,
    body: "更早历史",
    msgtype: "m.text",
  } as RoomMessage;
  const unchanged = {
    event_id: "u",
    sender: WORKER,
    origin_server_ts: T0 + 500,
    body: "未变消息",
    msgtype: "m.text",
  } as RoomMessage;
  const freshA = {
    event_id: "a",
    sender: WORKER,
    origin_server_ts: T0,
    body: "最终结论",
    msgtype: "m.text",
    edited: true,
  } as RoomMessage;
  const freshNew = {
    event_id: "n",
    sender: WORKER,
    origin_server_ts: T0 + 2000,
    body: "新消息",
    msgtype: "m.text",
  } as RoomMessage;

  it("同 event_id 以新解析为准；旧历史保留；未变对象保持身份（memo）", () => {
    const out = mergeRefresh([stale, old, unchanged], [freshA, unchanged, freshNew]);
    expect(out.map((m) => m.event_id)).toEqual(["a", "old", "u", "n"]);
    const a = out.find((m) => m.event_id === "a")!;
    expect(a.body).toBe("最终结论");
    expect(a.progressOnly).toBeUndefined();
    expect(a).toBe(freshA);
    expect(out.find((m) => m.event_id === "old")).toBe(old);
    expect(out.find((m) => m.event_id === "u")).toBe(unchanged);
  });

  it("无任何变化 → 返回原数组引用（不触发重渲）", () => {
    const prev = [stale, old, unchanged];
    const same = [stale, old, unchanged].map((m) => ({ ...m }));
    expect(mergeRefresh(prev, same as RoomMessage[])).toBe(prev);
  });

  it("prev 为空 → 直接返回 fresh 页", () => {
    const page = [freshA, freshNew];
    expect(mergeRefresh([], page)).toBe(page);
  });
});
