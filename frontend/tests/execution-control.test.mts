import assert from "node:assert/strict";
import { test } from "node:test";

import {
  CONTROL_KEY,
  EXECUTION_KEY,
  GROUP_CONTROL_EVENT,
  executionControl,
  getDirectExecution,
  getGroupExecutions,
  groupControl,
  groupMediaSteerTargets,
  groupReplyMediaTarget,
  groupSteerTargets,
  groupStopTarget,
  implicitGroupSteerTargets,
  parseAgentExecution,
  type ExecutionMessageLike,
} from "../src/lib/executionControl.ts";

const USER = "@luo:matrix.local";
const AGENT = "@worker:matrix.local";

function signal(overrides: Record<string, unknown> = {}) {
  return {
    run_id: "run-1",
    status: "running",
    capabilities: ["stop", "steer"],
    ...overrides,
  };
}

function message(
  sender: string,
  execution: Record<string, unknown> | undefined,
  ts: number,
  event_id = `evt-${ts}`,
): ExecutionMessageLike {
  return {
    event_id,
    sender,
    origin_server_ts: ts,
    ...(execution
      ? {
          execution: parseAgentExecution({ [EXECUTION_KEY]: execution }),
        }
      : {}),
  };
}

test("parseAgentExecution reads the execution envelope and ignores malformed signals", () => {
  const parsed = parseAgentExecution({
    [EXECUTION_KEY]: signal({
      message_run_id: "msg-1",
      controllers: [USER],
      steering_mode: "redirect",
    }),
  });
  assert.deepEqual(parsed, {
    runId: "run-1",
    status: "running",
    capabilities: ["stop", "steer"],
    messageRunId: "msg-1",
    controllers: [USER],
    steeringMode: "redirect",
  });
  assert.equal(parseAgentExecution({ [EXECUTION_KEY]: { run_id: "x" } }), undefined);
  assert.equal(parseAgentExecution({ [EXECUTION_KEY]: { run_id: "x", status: "weird" } }), undefined);
  assert.equal(parseAgentExecution(undefined), undefined);
});

test("direct execution requires a verified two-member room and known agent", () => {
  const msgs = [message(AGENT, signal(), 100)];
  assert.equal(
    getDirectExecution(msgs, USER, [USER, AGENT], [AGENT])?.runId,
    "run-1",
  );
  assert.equal(getDirectExecution(msgs, USER, [USER, AGENT], []), null);
  assert.equal(
    getDirectExecution(msgs, USER, [USER, AGENT, "@other:matrix.local"], [AGENT]),
    null,
  );
  assert.equal(getDirectExecution(msgs, USER, [USER], [AGENT]), null);
});

test("direct execution keeps the newest run and folds status phases", () => {
  const msgs = [
    message(AGENT, signal({ run_id: "old", status: "running" }), 100),
    message(AGENT, signal({ run_id: "old", status: "stopped" }), 300),
    message(AGENT, signal({ run_id: "new", status: "running" }), 200),
    message(AGENT, signal({ run_id: "new", status: "stopping" }), 250),
  ];
  const active = getDirectExecution(msgs, USER, [USER, AGENT], [AGENT]);
  assert.equal(active?.runId, "new");
  assert.equal(active?.status, "stopping");
  assert.deepEqual(executionControl(active!, "stop"), {
    action: "stop",
    run_id: "new",
    agent_id: AGENT,
  });
});

test("group executions require controller + group capabilities and drop ended runs", () => {
  const caps = ["group_steer", "group_stop"];
  const msgs = [
    message(AGENT, signal({ message_run_id: "g1", capabilities: caps, controllers: [USER] }), 100),
    message("@other:matrix.local", signal({ message_run_id: "g2", capabilities: caps, controllers: [USER] }), 110),
    message(AGENT, signal({ message_run_id: "g3", capabilities: caps, controllers: ["@someone:matrix.local"] }), 120),
  ];
  const active = getGroupExecutions(msgs, USER, [AGENT, "@other:matrix.local"]);
  assert.equal(active.size, 2);
  assert.equal(active.get(AGENT)?.run_id, "run-1");
  const ended = getGroupExecutions(
    [...msgs, message(AGENT, signal({ status: "stopped", message_run_id: "g1", capabilities: caps, controllers: [USER] }), 200)],
    USER,
    [AGENT, "@other:matrix.local"],
  );
  assert.equal(ended.has(AGENT), false);
  assert.equal(ended.has("@other:matrix.local"), true);
});

test("group steering targets require every mentioned agent to be steerable", () => {
  const active = getGroupExecutions(
    [
      message(AGENT, signal({ message_run_id: "g1", capabilities: ["group_steer", "group_stop"], controllers: [USER] }), 100),
    ],
    USER,
    [AGENT],
  );
  assert.deepEqual(groupSteerTargets(active, [AGENT]), [
    { agent_id: AGENT, run_id: "run-1" },
  ]);
  assert.equal(groupSteerTargets(active, [AGENT, "@other:matrix.local"]), undefined);
  assert.equal(groupSteerTargets(active, ["@other:matrix.local"]), undefined);
});

test("group media steering targets require the separate media capability", () => {
  const textOnly = getGroupExecutions(
    [
      message(AGENT, signal({
        message_run_id: "g1",
        capabilities: ["group_steer", "group_stop"],
        controllers: [USER],
      }), 100),
    ],
    USER,
    [AGENT],
  );
  assert.equal(groupMediaSteerTargets(textOnly, [AGENT]), undefined);
  const withMedia = getGroupExecutions(
    [
      message(AGENT, signal({
        message_run_id: "g2",
        capabilities: ["group_steer", "group_stop", "group_steer_media"],
        controllers: [USER],
      }), 200),
    ],
    USER,
    [AGENT],
  );
  assert.deepEqual(groupMediaSteerTargets(withMedia, [AGENT]), [
    { agent_id: AGENT, run_id: "run-1" },
  ]);
  assert.equal(groupMediaSteerTargets(withMedia, [AGENT, "@other:matrix.local"]), undefined);
});

test("group media steering also requires text steering and a matching replied run", () => {
  const mediaOnly = getGroupExecutions(
    [
      message(AGENT, signal({
        message_run_id: "g-media-only",
        capabilities: ["group_stop", "group_steer_media"],
        controllers: [USER],
      }), 100),
    ],
    USER,
    [AGENT],
  );
  assert.equal(groupMediaSteerTargets(mediaOnly, [AGENT]), undefined);
  assert.equal(groupMediaSteerTargets(mediaOnly, []), undefined);

  const source = message(AGENT, signal({
    message_run_id: "msg-source",
    capabilities: ["group_steer", "group_stop", "group_steer_media"],
    controllers: [USER],
  }), 200, "msg-source");
  const active = getGroupExecutions([source], USER, [AGENT]);
  assert.deepEqual(
    groupReplyMediaTarget(active, [source], { event_id: "msg-source", sender: AGENT }),
    { agent_id: AGENT, run_id: "run-1" },
  );
  assert.equal(
    groupReplyMediaTarget(active, [source], { event_id: "older-message", sender: AGENT }),
    undefined,
  );
  assert.equal(groupReplyMediaTarget(active, [], { event_id: "msg-source", sender: AGENT }), undefined);
});

test("group control envelopes carry a 32-hex transaction id and stop targets are capability-gated", () => {
  const active = getGroupExecutions(
    [message(AGENT, signal({ message_run_id: "g1", capabilities: ["group_stop"], controllers: [USER] }), 100)],
    USER,
    [AGENT],
  );
  const target = groupStopTarget(active, AGENT);
  assert.deepEqual(target, { agent_id: AGENT, run_id: "run-1" });
  const control = groupControl("stop", [target!]);
  assert.equal(control.version, 1);
  assert.equal(control.action, "stop");
  assert.match(control.transaction_id, /^[0-9a-f]{32}$/);
  assert.equal(Object.keys(CONTROL_KEY).length > 0, true);
  assert.equal(GROUP_CONTROL_EVENT, "com.agentteams.group_control");
});

test("implicitGroupSteerTargets only steers a single group execution in task/single-worker rooms", () => {
  const one = new Map<string, any>([["run-1", { agent_id: "@w:hs", run_id: "run-1" }]]);
  const two = new Map<string, any>([
    ["run-1", { agent_id: "@w1:hs", run_id: "run-1" }],
    ["run-2", { agent_id: "@w2:hs", run_id: "run-2" }],
  ]);

  assert.deepEqual(implicitGroupSteerTargets(one, [], true), ["run-1"]);
  assert.deepEqual(implicitGroupSteerTargets(one, ["@w:hs"], true), []);
  assert.deepEqual(implicitGroupSteerTargets(one, [], false), []);
  assert.deepEqual(implicitGroupSteerTargets(two, [], true), []);
});
