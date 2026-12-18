// org.agentteams.run confirmation 的 HITL 扩展字段（Dashboard v1.4.5 对齐）。
import { describe, expect, it } from "vitest";

import { parseRunBlocks } from "../src/api/domains/chat";

const envelope = (blocks: unknown[]) => ({
  "org.agentteams.run": { version: "1", blocks },
});

describe("confirmation v2 字段", () => {
  it("保留 reply_format/status/questions/options/requested_of 等", () => {
    const blocks = parseRunBlocks(
      envelope([
        {
          type: "confirmation",
          tool_name: "request_attention",
          confirmation_id: "attention:t:1",
          reply_format: "com.agentteams.answer",
          status: "pending",
          question: "选哪个？",
          options: [
            { id: "a", label: "A", description: "首选", recommended: true },
            { id: "b", label: "B" },
            { id: "bad" },
          ],
          questions: [
            { id: "decision", question: "怎么处理？", options: [{ id: "ok", label: "继续" }], multi_select: true },
          ],
          requested_of: "@human:hs",
          severity: "HIGH",
          risk_details: "risky",
        },
      ]),
    );
    expect(blocks).toHaveLength(1);
    const block = blocks?.[0] as Record<string, unknown>;
    expect(block.type).toBe("confirmation");
    expect(block.tool_name).toBe("request_attention");
    expect(block.confirmation_id).toBe("attention:t:1");
    expect(block.reply_format).toBe("com.agentteams.answer");
    expect(block.status).toBe("pending");
    expect(block.question).toBe("选哪个？");
    expect(block.options).toEqual([
      { id: "a", label: "A", description: "首选", recommended: true },
      { id: "b", label: "B" },
    ]);
    expect(block.questions).toEqual([
      { id: "decision", question: "怎么处理？", options: [{ id: "ok", label: "继续" }], multi_select: true },
    ]);
    expect(block.requested_of).toBe("@human:hs");
    expect(block.severity).toBe("HIGH");
    expect(block.risk_details).toBe("risky");
  });

  it("回执（answered / cancelled / expired）仍保留为确认块", () => {
    for (const status of ["answered", "cancelled", "expired"]) {
      const blocks = parseRunBlocks(
        envelope([
          {
            type: "confirmation",
            tool_name: "request_attention",
            confirmation_id: "attention:t:2",
            status,
          },
        ]),
      );
      expect(blocks?.[0]).toBeTruthy();
      expect((blocks?.[0] as { status?: string }).status).toBe(status);
    }
  });

  it("缺 confirmation_id / tool_name 的块仍按 v1 规则跳过", () => {
    expect(
      parseRunBlocks(
        envelope([
          { type: "confirmation", tool_name: "x", status: "answered" },
          { type: "confirmation", confirmation_id: "id", status: "answered" },
        ]),
      ),
    ).toBeUndefined();
  });
});
