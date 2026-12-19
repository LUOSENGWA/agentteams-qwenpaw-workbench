// 房间消息两代后端契约：raw Matrix chunk 优先；仅有 messages（DSH 裁剪
// 时间线）时归一成最小 m.room.message，绝不静默空白。
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { fetchRoomMessages } from "../src/api/domains/chat";

let payload: unknown; let fetchMock: ReturnType<typeof vi.fn>;
beforeEach(() => {
  fetchMock = vi.fn(async () => new Response(JSON.stringify(payload), { status: 200 }));
  (globalThis as unknown as { window: unknown }).window = {
    QwenPaw: { host: { fetch: fetchMock, getApiUrl: (p: string) => p, getApiToken: () => "" } },
  };
});
afterEach(() => { delete (globalThis as unknown as { window?: unknown }).window; });

describe("fetchRoomMessages 形状兼容", () => {
  it("raw chunk 保留 content/formatted/end", async () => {
    payload = { chunk: [{ type: "m.room.message", event_id: "$a", sender: "@h:hs", origin_server_ts: 1, content: { msgtype: "m.text", body: "raw", formatted: "<b>raw</b>", format: "org.matrix.custom.html" } }], end: "e1", start: "s0" };
    const page = await fetchRoomMessages("!r:hs", 50);
    expect(page.end).toBe("e1");
    expect(page.messages[0]).toMatchObject({ event_id: "$a", body: "raw", formatted_body: "<b>raw</b>" });
  });

  it("只有 messages 时归一化，不空白", async () => {
    payload = { messages: [{ event_id: "$m", sender: "@h:hs", origin_server_ts: 2, body: "mapped", msgtype: "m.text" }], end: "", start: "" };
    const page = await fetchRoomMessages("!r:hs", 50);
    expect(page.messages).toHaveLength(1);
    expect(page.messages[0]).toMatchObject({ event_id: "$m", body: "mapped", msgtype: "m.text" });
  });

  it("视频保留 info.thumbnail_url 作为封面来源", async () => {
    payload = {
      chunk: [{
        type: "m.room.message",
        event_id: "$v",
        sender: "@h:hs",
        origin_server_ts: 3,
        content: {
          msgtype: "m.video",
          body: "paper-boat.mp4",
          url: "mxc://hs/clip",
          info: {
            mimetype: "video/mp4",
            size: 4000,
            thumbnail_url: "mxc://hs/thumb",
          },
        },
      }],
      end: "",
      start: "",
    };
    const page = await fetchRoomMessages("!r:hs", 50);
    expect(page.messages[0]).toMatchObject({
      event_id: "$v",
      msgtype: "m.video",
      filename: "",
      mimetype: "video/mp4",
      size: 4000,
      thumbnail_url: "mxc://hs/thumb",
    });
  });
});
