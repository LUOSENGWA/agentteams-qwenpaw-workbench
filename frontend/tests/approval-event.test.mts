import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeApprovalEvent,
  parseApprovalCommands,
} from "../src/lib/approvalEvent.ts";

test("approval event keeps the original request id", () => {
  const snap = normalizeApprovalEvent({
    event_id: "$root",
    sender: "@worker:example",
    origin_server_ts: 123,
    content: { body: "🛡️ **Approval Required**", "org.agentteams.approval": { request_id: "r1" } },
  });
  assert.equal(snap?.eventId, "$root");
  assert.equal(snap?.sender, "@worker:example");
  assert.equal(snap?.body, "🛡️ **Approval Required**");
  assert.deepEqual(parseApprovalCommands(snap?.body || ""), {
    approveCmd: "/approval approve",
    denyCmd: "/approval deny",
  });
});

test("edit carrier normalizes to root event and new content", () => {
  const snap = normalizeApprovalEvent({
    event_id: "$edit",
    sender: "@worker:example",
    content: {
      "m.relates_to": { rel_type: "m.replace", event_id: "$root" },
      "m.new_content": {
        body: "⏳ Waiting for approval",
        "org.agentteams.approval": { request_id: "r2" },
      },
    },
  });
  assert.equal(snap?.eventId, "$root");
  assert.equal(snap?.body, "⏳ Waiting for approval");
  assert.deepEqual(parseApprovalCommands(snap?.body || ""), {
    approveCmd: "/approve",
    denyCmd: "拒绝",
  });
});

test("invalid events fail closed", () => {
  assert.equal(normalizeApprovalEvent(null), null);
  assert.equal(parseApprovalCommands("normal chat message"), null);
});
