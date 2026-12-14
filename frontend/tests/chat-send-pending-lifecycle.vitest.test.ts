// OPT-1（.271）回归：发送成功后乐观 pending 副本的双渲染泄漏。
//
// 背景：handleSend 乐观插入 event_id = `pending-{ts}-{rand}` 的副本；
// 发送成功后旧路径只调 refreshMessages，而 mergeForward 按 event_id
// 去重——假 id 永不命中正式 id → pending 副本永久「发送中…」+ 正式
// 事件双渲染，且随 setCachedMessages 进模块级 messagesCache（切房切回
// 仍在）。修：roomHistory.stripInflightPending 在合并基底剥离在飞副本
// + handleSend 成功路径立即移除（正式事件经 SSE 主路补上）。
import { describe, expect, it } from "vitest";
import { mergeForward, stripInflightPending } from "../src/roomHistory";
import type { RoomMessage } from "../src/api/domains/chat";

function msg(
  id: string,
  extra?: Partial<RoomMessage>,
): RoomMessage {
  return {
    event_id: id,
    sender: "@me:hs",
    body: `body-${id}`,
    msgtype: "m.text",
    origin_server_ts: 1_733_900_000_000,
    ...extra,
  };
}

describe("stripInflightPending（OPT-1 乐观副本清理）", () => {
  it("剥离在飞乐观副本（pending=true 且 id 以 pending- 开头）", () => {
    const inflight = msg("pending-123-abc", { pending: true });
    const server = msg("$real1:hs");
    expect(stripInflightPending([inflight, server])).toEqual([server]);
    expect(stripInflightPending([inflight])).toEqual([]);
  });

  it("保留失败态条目（pending=false, failed=true）——用户可见失败标记", () => {
    const failed = msg("pending-123-abc", {
      pending: false,
      failed: true,
    });
    const out = stripInflightPending([failed]);
    expect(out).toEqual([failed]);
  });

  it("保留普通服务器消息（无 pending 字段）", () => {
    const a = msg("$a:hs");
    const b = msg("$b:hs");
    const out = stripInflightPending([a, b]);
    expect(out).toEqual([a, b]);
  });

  it("空数组原样返回（同引用）", () => {
    const empty: RoomMessage[] = [];
    expect(stripInflightPending(empty)).toBe(empty);
  });

  it("非 pending- 前缀的 id 不受影响（即使是 pending=true 的异常态）", () => {
    // 防御：谓词同时要求 id 前缀，避免误伤任何非乐观回显条目。
    const weird = msg("$weird:hs", { pending: true });
    expect(stripInflightPending([weird])).toEqual([weird]);
  });

  it("与 mergeForward 组合：refresh 合并后不含在飞副本（原泄漏场景）", () => {
    // 泄漏复现：base = 在屏（含 pending 副本），page = 服务器最新页
    // （含正式事件）。旧行为 = mergeForward(base, page) 两者并存。
    const base = [
      msg("$old:hs"),
      msg("pending-999-xyz", { pending: true }),
    ];
    const page = [msg("$new:hs")];
    const leaked = mergeForward(base, page);
    expect(leaked.map((m) => m.event_id)).toContain("pending-999-xyz");
    const fixed = mergeForward(stripInflightPending(base), page);
    expect(fixed.map((m) => m.event_id)).toEqual(["$old:hs", "$new:hs"]);
  });

  it("成功移除 + 后续 SSE 正式事件合并 = 单条正式事件（完整生命周期）", () => {
    // handleSend 成功：state 过滤掉 pendingId → 只剩在屏旧消息；
    // 随后 SSE 直合正式事件 → mergeForward 去重追加。
    const afterRemove = [msg("$old:hs")];
    const sseEvent = [msg("$formal:hs")];
    const screen = mergeForward(afterRemove, sseEvent);
    expect(screen.map((m) => m.event_id)).toEqual(["$old:hs", "$formal:hs"]);
    expect(screen.some((m) => m.event_id.startsWith("pending-"))).toBe(false);
  });
});
