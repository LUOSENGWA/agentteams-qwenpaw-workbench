import assert from "node:assert/strict";
import { test } from "node:test";

import { legacyApprovalPendingId } from "../src/pending/approvalIds.ts";
import {
  applyRuntimeApprovalEvent,
  runtimeApprovalPendingId,
  runtimeApprovalPendingItem,
  runtimeApprovalResolution,
} from "../src/pending/runtimeApproval.ts";
import type { RuntimeApproval } from "../src/lib/runtimeHitl.ts";

const approval: RuntimeApproval = {
  version: 1,
  runtime: "qwenpaw",
  request_id: "req-1",
  context_id: "ctx-1",
  reply_format: "com.agentteams.answer",
  status: "pending",
  tool_name: "terminal",
  severity: "HIGH",
  parameters: '{"token":"secret"}',
  expires_at: 1_790_000_000_000,
};

test("runtime approval pending item keeps only the summary and stable id", () => {
  const item = runtimeApprovalPendingItem(
    "!room:hs",
    "$event-1",
    "@worker:hs",
    1234,
    approval,
    1000,
  );
  assert.ok(item);
  assert.equal(item.kind, "approval");
  assert.equal(item.source, "room_message");
  assert.equal(item.roomId, "!room:hs");
  assert.equal(item.eventId, "$event-1");
  assert.equal(item.sender, "@worker:hs");
  assert.equal(item.toolName, "terminal");
  assert.equal(item.severity, "HIGH");
  assert.equal(item.requestId, "req-1");
  assert.equal(item.contextId, "ctx-1");
  assert.equal(item.createdAt, 1234);
  assert.equal(item.expiresAt, 1_790_000_000_000);
  assert.equal("parameters" in item, false);
  assert.equal(JSON.stringify(item).includes("secret"), false);
  assert.equal(
    item.id,
    runtimeApprovalPendingId("!room:hs", "@worker:hs", approval),
  );
});

test("terminal events resolve the exact request and context", () => {
  const id = runtimeApprovalPendingId("!room:hs", "@worker:hs", approval);
  const approved = runtimeApprovalResolution(
    "!room:hs",
    "@worker:hs",
    { ...approval, status: "approved" },
    1000,
  );
  assert.deepEqual(approved, {
    id,
    status: "answered",
    answer: "approved",
  });
  const expired = runtimeApprovalResolution(
    "!room:hs",
    "@worker:hs",
    { ...approval, status: "expired" },
    1000,
  );
  assert.deepEqual(expired, { id, status: "expired" });
  assert.notEqual(
    runtimeApprovalPendingId("!room:hs", "@worker:hs", { ...approval, context_id: "ctx-2" }),
    id,
  );
  assert.notEqual(
    runtimeApprovalPendingId("!room:hs", "@other:hs", approval),
    id,
  );
  assert.equal(
    runtimeApprovalResolution(
      "!room:hs",
      "@worker:hs",
      approval,
      1000,
    ),
    null,
  );
});

test("expired pending approvals do not enter the inbox and are resolved", () => {
  const stale = { ...approval, expires_at: 500 };
  assert.equal(
    runtimeApprovalPendingItem(
      "!room:hs",
      "$event-2",
      "@worker:hs",
      1234,
      stale,
      1000,
    ),
    null,
  );
  assert.deepEqual(
    runtimeApprovalResolution("!room:hs", "@worker:hs", stale, 1000),
    {
      id: runtimeApprovalPendingId("!room:hs", "@worker:hs", stale),
      status: "expired",
    },
  );
  assert.equal(
    runtimeApprovalPendingItem(
      "!room:hs",
      "$event-3",
      "",
      1234,
      approval,
      1000,
    ),
    null,
  );
});

test("applyRuntimeApprovalEvent upserts pending, notifies once, and resolves terminal", () => {
  const upserts: unknown[] = [];
  const resolutions: Array<{ id: string; status: string; answer?: string }> = [];
  const notified: unknown[] = [];
  const sink = {
    upsert: (item: unknown) => upserts.push(item),
    resolve: (id: string, input: { status: string; answer?: string }) =>
      resolutions.push({ id, ...input }),
  };
  applyRuntimeApprovalEvent(
    sink,
    "!room:hs",
    "$event-1",
    "@worker:hs",
    1234,
    approval,
    1000,
    (item) => notified.push(item),
  );
  assert.equal(upserts.length, 1);
  assert.equal(notified.length, 1);
  assert.equal(resolutions.length, 0);
  applyRuntimeApprovalEvent(
    sink,
    "!room:hs",
    "$event-2",
    "@worker:hs",
    1235,
    { ...approval, status: "rejected" },
    1000,
  );
  assert.equal(notified.length, 1);
  assert.equal(resolutions.length, 2);
  assert.equal(resolutions[0].status, "answered");
  assert.equal(resolutions[0].answer, "rejected");
  assert.equal(
    resolutions[0].id,
    (upserts[0] as { id: string }).id,
  );
  assert.equal(resolutions[1].id, legacyApprovalPendingId("!room:hs", "$event-2"));
  assert.equal(resolutions[1].status, "answered");
  assert.equal(resolutions[1].answer, "rejected");
});
