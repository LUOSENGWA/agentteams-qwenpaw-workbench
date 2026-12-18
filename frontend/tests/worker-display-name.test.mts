import assert from "node:assert/strict";
import { test } from "node:test";

import {
  workerDisplayName,
  workerIdentityName,
} from "../src/lib/workerDisplayName.ts";

test("reads the explicit Name field from IDENTITY.md", () => {
  assert.equal(
    workerIdentityName("# IDENTITY.md\r\n\r\n- **Name:**  月见·研究助手  \r\n- **Vibe:** careful"),
    "月见·研究助手",
  );
  assert.equal(workerIdentityName("- Name: worker-a"), "worker-a");
  assert.equal(workerIdentityName("**Name**: worker-b"), "worker-b");
});

test("ignores fenced code and the template placeholder", () => {
  const identity = [
    "```md",
    "- Name: fenced",
    "```",
    "- **Name:**",
    "  _(pick something you like)_",
  ].join("\n");
  assert.equal(workerIdentityName(identity), undefined);
  const validAfterFence = "```\n- Name: nope\n```\n- Name: real";
  assert.equal(workerIdentityName(validAfterFence), "real");
});

test("workerName wins, then identity Name, then CR name", () => {
  assert.equal(
    workerDisplayName({ name: "agent-1", workerName: "显式名", identity: "- Name: identity" }),
    "显式名",
  );
  assert.equal(
    workerDisplayName({ name: "agent-1", identity: "- Name: identity" }),
    "identity",
  );
  assert.equal(workerDisplayName({ name: "agent-1" }), "agent-1");
  assert.equal(workerDisplayName({ worker_name: "leader-a" }), "leader-a");
});
