// 断连/复杂事件后的增量追平：从最新页向更早翻，直到命中已知 event。
// 回归：旧 poll 只拉 10 条，>10 条新消息时中间段永久丢失。
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { fetchRoomMessagesCatchup } from "../src/api/domains/chat";

const T0 = 1_733_900_000_000;

function ev(id: string, ts: number): Record<string, unknown> {
  return {
    type: "m.room.message",
    event_id: id,
    sender: "@w:hs",
    origin_server_ts: ts,
    content: { msgtype: "m.text", body: id },
  };
}

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn(async (url: string) => {
    const u = new URL(String(url), "http://x");
    const from = u.searchParams.get("from");
    const pages: Record<string, { chunk: unknown[]; end: string }> = {
      "": { chunk: [ev("$e6", T0 + 6), ev("$e5", T0 + 5)], end: "p5" },
      p5: { chunk: [ev("$e4", T0 + 4), ev("$e3", T0 + 3)], end: "p3" },
      p3: { chunk: [ev("$e2", T0 + 2), ev("$e1", T0 + 1)], end: "p1" },
    };
    const page = pages[from ?? ""] ?? { chunk: [], end: "" };
    return new Response(JSON.stringify({ ...page, start: "" }), { status: 200 });
  });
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

describe("fetchRoomMessagesCatchup", () => {
  it("翻到已知 event 为止，返回升序去重并集", async () => {
    const got = await fetchRoomMessagesCatchup(
      "!r:hs",
      new Set(["$e1"]),
      { pageSize: 2, maxPages: 5 },
    );
    expect(got.map((m) => m.event_id)).toEqual([
      "$e1", "$e2", "$e3", "$e4", "$e5", "$e6",
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("known 为空时只取最新一页，不深翻历史", async () => {
    const got = await fetchRoomMessagesCatchup("!r:hs", new Set(), {
      pageSize: 2,
      maxPages: 5,
    });
    expect(got.map((m) => m.event_id)).toEqual(["$e5", "$e6"]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("maxPages 限制深翻上限", async () => {
    const got = await fetchRoomMessagesCatchup(
      "!r:hs",
      new Set(["$missing"]),
      { pageSize: 2, maxPages: 2 },
    );
    expect(got.length).toBe(4);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
