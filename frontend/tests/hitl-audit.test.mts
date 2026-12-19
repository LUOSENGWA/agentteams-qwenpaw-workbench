import test from "node:test";
import assert from "node:assert/strict";
import type { PendingItem } from "../src/pending/types.ts";
import type { RuntimeApproval } from "../src/lib/runtimeHitl.ts";
import { legacyApprovalPendingId } from "../src/pending/approvalIds.ts";
import { runtimeApprovalPendingId } from "../src/pending/runtimeApproval.ts";
import {
  hitlAuditForLegacyAnswer,
  hitlAuditForPendingItem,
  hitlAuditForRuntimeAnswer,
} from "../src/lib/hitlAudit.ts";

function pending(overrides: Partial<PendingItem> = {}): PendingItem {
  return {
    id: "runtime:!r%3Ahs:@w%3Ahs:req-1:ctx",
    source: "room_message",
    kind: "approval",
    roomId: "!r:hs",
    eventId: "$evt",
    sender: "@w:hs",
    toolName: "Bash",
    requestId: "req-1",
    createdAt: Date.now() - 500,
    ...overrides,
  };
}

test("pending request/expire audit preserves key and drops raw content", () => {
  const request = hitlAuditForPendingItem(pending(), "request");
  assert.equal(request?.request_key, "runtime:!r%3Ahs:@w%3Ahs:req-1:ctx");
  assert.equal(request?.confirmation_id, "req-1");
  assert.equal(request?.runtime, "runtime");
  assert.equal(request?.answer, undefined);
  const expire = hitlAuditForPendingItem(
    pending({ id: legacyApprovalPendingId("!r:hs", "$e"), eventId: "$e", requestId: undefined }),
    "expire",
  );
  assert.equal(expire?.runtime, "legacy");
  assert.equal(expire?.answer, "expired");
  assert.equal(JSON.stringify(request).includes("raw"), false);
});

test("legacy and runtime answer keys match pending ids", () => {
  const legacy = hitlAuditForLegacyAnswer("!r:hs", "$e", "@w:hs", "/approval deny");
  assert.equal(legacy.request_key, legacyApprovalPendingId("!r:hs", "$e"));
  assert.equal(legacy.answer, "deny");
  const approval: RuntimeApproval = {
    version: 1, runtime: "qwenpaw", request_id: "req-1", context_id: "ctx",
    status: "pending", tool_name: "Bash",
  };
  const runtime = hitlAuditForRuntimeAnswer("!r:hs", "@w:hs", approval, "rejected");
  assert.equal(
    runtime.request_key,
    runtimeApprovalPendingId("!r:hs", "@w:hs", approval),
  );
  assert.equal(runtime.answer, "rejected");
  assert.equal(runtime.tool_name, "Bash");
});
