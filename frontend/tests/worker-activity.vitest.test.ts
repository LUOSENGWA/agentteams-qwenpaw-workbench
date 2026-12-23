// Worker activity 派生（ATHP-ACTIVITY 契约）：heartbeat 优先、phased 覆盖、
// HITL 待确认（waiting_user，C6）、chat session running / typing 补充、
// lastFinishAt 10min 衰减、per-sender 回退、团队房 running 与 per-Worker
// 状态同源。纯函数模块（无 window/React 依赖）。
import { describe, expect, it } from "vitest";

import {
  deriveWorkerSessionState,
  INACTIVE_PHASES,
  mxidLocalPart,
  taskAssignees,
  waitingWorkerIdsFromPending,
  workerMxidSetRunning,
  workerSessionState,
} from "../src/workerActivity";

const W1 = "@w1:hs";
const W2 = "@w2:hs";
const HUMAN = "@human:hs";
const NOW = Date.UTC(2026, 11, 22, 12, 0, 0);

describe("worker activity derivation (heartbeat-first)", () => {
  it("heartbeat running is authoritative with no time ceiling", () => {
    expect(
      deriveWorkerSessionState({
        heartbeat: { agentStatus: "running", runningTaskCount: 0 },
        isTyping: false,
        now: NOW,
      }),
    ).toBe("running");
    expect(
      deriveWorkerSessionState({
        heartbeat: { agentStatus: "idle", runningTaskCount: 2 },
        isTyping: false,
        now: NOW,
      }),
    ).toBe("running");
  });

  it("inactive phase forces idle even when heartbeat / typing lag", () => {
    for (const phase of INACTIVE_PHASES) {
      expect(
        deriveWorkerSessionState({
          heartbeat: { agentStatus: "running", runningTaskCount: 3 },
          isTyping: true,
          now: NOW,
          phase,
        }),
      ).toBe("idle");
      expect(
        workerSessionState(W1, [{ typing: [W1], last_sender: W1, last_ts: NOW }], {
          agentStatus: "running",
        }, NOW, false, phase),
      ).toBe("idle");
    }
  });

  it("chat session running and typing are running supplements", () => {
    expect(
      deriveWorkerSessionState({
        heartbeat: { agentStatus: "idle" },
        isTyping: false,
        chatRunning: true,
        now: NOW,
      }),
    ).toBe("running");
    expect(
      deriveWorkerSessionState({
        heartbeat: { agentStatus: "idle" },
        isTyping: true,
        now: NOW,
      }),
    ).toBe("running");
  });

  it("typing remains the fallback when the controller has no heartbeat fields", () => {
    expect(deriveWorkerSessionState({ isTyping: true, now: NOW })).toBe("running");
    expect(deriveWorkerSessionState({ isTyping: false, now: NOW })).toBe("idle");
  });

  it("done comes from lastFinishAt and decays after 10 minutes", () => {
    expect(
      deriveWorkerSessionState({
        heartbeat: {
          agentStatus: "idle",
          lastFinishAt: new Date(NOW - 5 * 60_000).toISOString(),
        },
        isTyping: false,
        now: NOW,
      }),
    ).toBe("done");
    expect(
      deriveWorkerSessionState({
        heartbeat: {
          agentStatus: "idle",
          lastFinishAt: new Date(NOW - 11 * 60_000).toISOString(),
        },
        isTyping: false,
        now: NOW,
      }),
    ).toBe("idle");
  });

  it("done fallback uses the worker's own last message, never a human message", () => {
    const workerSpoke = workerSessionState(
      W1,
      [{ last_sender: W1, last_ts: NOW - 5 * 60_000 }, { last_sender: HUMAN, last_ts: NOW }],
      undefined,
      NOW,
    );
    expect(workerSpoke).toBe("done");
    const humanSpoke = workerSessionState(
      W1,
      [{ last_sender: W1, last_ts: NOW - 20 * 60_000 }, { last_sender: HUMAN, last_ts: NOW }],
      undefined,
      NOW,
    );
    expect(humanSpoke).toBe("idle");
  });

  it("team-room running = any worker derived running (heartbeat or typing fallback)", () => {
    const set = new Set([W1, W2]);
    expect(workerMxidSetRunning(set, { [W1]: "running", [W2]: "idle" }, [])).toBe(true);
    expect(workerMxidSetRunning(set, { [W1]: "idle", [W2]: "idle" }, [])).toBe(false);
    expect(workerMxidSetRunning(set, undefined, [W2])).toBe(true);
    expect(workerMxidSetRunning(set, undefined, [HUMAN])).toBe(false);
  });
});

describe("worker activity derivation (HITL waiting_user, ATHP-ACTIVITY C6)", () => {
  it("waitingUser input yields waiting_user above running / done / idle (dashboard same vectors)", () => {
    expect(
      deriveWorkerSessionState({
        heartbeat: { agentStatus: "idle" },
        isTyping: false,
        now: NOW,
        waitingUser: true,
      }),
    ).toBe("waiting_user");
    expect(
      deriveWorkerSessionState({
        heartbeat: { agentStatus: "running", runningTaskCount: 1 },
        isTyping: true,
        chatRunning: true,
        now: NOW,
        waitingUser: true,
      }),
    ).toBe("waiting_user");
    expect(
      deriveWorkerSessionState({
        heartbeat: {
          agentStatus: "idle",
          lastFinishAt: new Date(NOW - 5 * 60_000).toISOString(),
        },
        isTyping: false,
        now: NOW,
        waitingUser: true,
      }),
    ).toBe("waiting_user");
  });

  it("heartbeat agentStatus === waiting_user is the self-report source", () => {
    expect(
      deriveWorkerSessionState({
        heartbeat: { agentStatus: "waiting_user", runningTaskCount: 0 },
        isTyping: false,
        now: NOW,
      }),
    ).toBe("waiting_user");
  });

  it("inactive phase still overrides waiting_user (top priority)", () => {
    for (const phase of INACTIVE_PHASES) {
      expect(
        deriveWorkerSessionState({
          heartbeat: { agentStatus: "waiting_user" },
          isTyping: false,
          now: NOW,
          phase,
        }),
      ).toBe("idle");
    }
  });

  it("workerSessionState passes waitingUser through (7th arg)", () => {
    expect(workerSessionState(W1, [], undefined, NOW, false, undefined, true)).toBe(
      "waiting_user",
    );
    expect(workerSessionState(W1, [], undefined, NOW, false, undefined)).toBe("idle");
  });

  it("waiting_user does not count as team-room running (room activity semantics unchanged)", () => {
    const set = new Set([W1]);
    expect(workerMxidSetRunning(set, { [W1]: "waiting_user" }, [])).toBe(false);
    expect(workerMxidSetRunning(set, { [W1]: "waiting_user" }, [W1])).toBe(true);
  });
});

describe("waiting-worker mapping (attention → task assignee join)", () => {
  it("mxidLocalPart normalizes MXID forms; non-MXID passes through", () => {
    expect(
      mxidLocalPart("@android-dev:matrix-local.agentteams.io:20080"),
    ).toBe("android-dev");
    expect(mxidLocalPart("@w1:hs")).toBe("w1");
    expect(mxidLocalPart("android-dev")).toBe("android-dev");
    expect(mxidLocalPart("")).toBe("");
    expect(mxidLocalPart(null)).toBe("");
    expect(mxidLocalPart(undefined)).toBe("");
  });

  it("waitingWorkerIdsFromPending collects raw + localpart senders; skips resolved / expired / empty", () => {
    const out = waitingWorkerIdsFromPending(
      [
        { sender: "@android-dev:hs", expiresAt: NOW + 60_000 },
        { sender: "r185-e2e-leader" },
        { sender: "@gone:hs", expiresAt: NOW - 1 },
        { sender: "@gone2:hs", expiresAt: NOW + 60_000, resolved: true },
        { sender: "" },
        { sender: undefined },
      ],
      NOW,
    );
    expect(out.has("@android-dev:hs")).toBe(true);
    expect(out.has("android-dev")).toBe(true);
    expect(out.has("r185-e2e-leader")).toBe(true);
    expect(out.has("@gone:hs")).toBe(false);
    expect(out.has("@gone2:hs")).toBe(false);
    expect(out.has("")).toBe(false);
  });

  it("taskAssignees prefers top-level assignee_id, falls back to metadata_json.assigned_to", () => {
    const m = taskAssignees([
      { id: "t1", assignee_id: "@mobiledev-lead:hs:20080" },
      { id: "t2", metadata_json: JSON.stringify({ assigned_to: "android-dev" }) },
      { id: "t3", metadata_json: { assigned_to: "deepworker" } },
      { id: "t4" },
      { task_id: "t5", assignee_id: "mf-27b-dev" },
      { id: "t1", assignee_id: "should-not-overwrite" },
    ]);
    expect(m.get("t1")).toBe("@mobiledev-lead:hs:20080");
    expect(m.get("t2")).toBe("android-dev");
    expect(m.get("t3")).toBe("deepworker");
    expect(m.get("t4")).toBeUndefined();
    expect(m.get("t5")).toBe("mf-27b-dev");
  });

  it("taskAssignees is defensive against malformed metadata_json", () => {
    const m = taskAssignees([
      { id: "bad", metadata_json: "{not json" },
      { id: "bad2", metadata_json: "[1,2]" },
    ]);
    expect(m.has("bad")).toBe(false);
    expect(m.has("bad2")).toBe(false);
  });
});
