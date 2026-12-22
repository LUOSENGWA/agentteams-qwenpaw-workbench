// Worker activity 派生（ATHP-ACTIVITY 契约）：heartbeat 优先、phased 覆盖、
// chat session running / typing 补充、lastFinishAt 10min 衰减、per-sender 回退、
// 团队房 running 与 per-Worker 状态同源。纯函数模块（无 window/React 依赖）。
import { describe, expect, it } from "vitest";

import {
  deriveWorkerSessionState,
  INACTIVE_PHASES,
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
