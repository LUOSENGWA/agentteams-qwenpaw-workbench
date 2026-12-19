import assert from "node:assert/strict";
import { test } from "node:test";

import {
  approvalUpsertGuard,
  legacyApprovalPendingId,
} from "../src/pending/approvalIds.ts";
import { legacyApprovalPendingItem } from "../src/pending/legacyApproval.ts";
import type { PendingItem } from "../src/pending/types.ts";

function pending(overrides: Partial<PendingItem>): PendingItem {
  return {
    id: "x",
    source: "room_message",
    kind: "approval",
    createdAt: 1,
    ...overrides,
  };
}

test("legacy room approval maps to a stable event-scoped pending item", () => {
  const item = legacyApprovalPendingItem(
    {
      room_id: "!r:hs",
      event_id: "$evt",
      sender: "@worker:hs",
      body: "🛡️ **Approval Required**\n\n• **Tool**: `Bash`\n• **Severity**: 🔴 HIGH",
      ts: 1_700_000_000_000,
    },
    5,
  );
  assert.ok(item);
  assert.equal(item.id, legacyApprovalPendingId("!r:hs", "$evt"));
  assert.equal(item.kind, "approval");
  assert.equal(item.roomId, "!r:hs");
  assert.equal(item.eventId, "$evt");
  assert.equal(item.sender, "@worker:hs");
  assert.equal(item.createdAt, 1_700_000_000_000);
  assert.match(item.question ?? "", /审批请求/);
  assert.equal(legacyApprovalPendingItem({ room_id: "!r:hs" }, 5), null);
});

test("runtime pending item suppresses the legacy duplicate for the same event", () => {
  const runtime = pending({
    id: "runtime:!r%3Ahs:@worker%3Ahs:req-1:ctx-1",
    roomId: "!r:hs",
    eventId: "$evt",
    requestId: "req-1",
  });
  const legacy = pending({
    id: legacyApprovalPendingId("!r:hs", "$evt"),
    roomId: "!r:hs",
    eventId: "$evt",
  });
  assert.equal(approvalUpsertGuard([runtime], legacy), null);
  assert.deepEqual(approvalUpsertGuard([legacy], runtime), []);
  assert.deepEqual(
    approvalUpsertGuard([runtime], pending({ ...runtime, eventId: "$other" })),
    [runtime],
  );
});
