// Failed first handoff recovery (AgentTeams #1958 / Dashboard #402).
// The controller exposes the notice on the task resource endpoint and only
// issues retryNativeId to operators in the recovery scope.
import { beforeEach, describe, expect, it } from "vitest";

import {
  fetchTaskHandoff,
  retryTaskHandoff,
} from "../src/api/domains/taskHandoff";

interface FetchCall {
  path: string;
  init?: RequestInit;
}

let calls: FetchCall[] = [];
let nextStatus = 200;
let nextPayload: unknown = {};

function installHostFetch() {
  const host = {
    fetch: async (path: string, init?: RequestInit) => {
      calls.push({ path, init });
      return {
        ok: nextStatus >= 200 && nextStatus < 300,
        status: nextStatus,
        text: async () => JSON.stringify(nextPayload),
      };
    },
  };
  (window as unknown as Record<string, unknown>).QwenPaw = { host };
}

function reply(status: number, payload: unknown) {
  nextStatus = status;
  nextPayload = payload;
}

beforeEach(() => {
  // The repository's vitest config runs in node; the gate shim normally
  // injects window, but real vitest needs the host global explicitly.
  (globalThis as Record<string, unknown>).window = globalThis;
  calls = [];
  reply(200, {});
  installHostFetch();
});

describe("fetchTaskHandoff", () => {
  it("reads notifications.handoff from the team-scoped task resource", async () => {
    reply(200, {
      task: {
        notifications: {
          handoff: {
            status: "failed",
            error: "leader start failed",
            retryNativeId: "matrix:$failed",
            recipient: "leader",
            eventId: "abc",
          },
        },
      },
    });
    const notice = await fetchTaskHandoff("t/1", "team 1");
    expect(calls[0].path).toBe(
      "/agentteams-proxy/controller/api/v1/tasks/t%2F1?team=team%201",
    );
    expect(notice).toEqual({
      status: "failed",
      error: "leader start failed",
      retryNativeId: "matrix:$failed",
      recipient: "leader",
      eventId: "abc",
    });
  });

  it("omits the team query and tolerates missing notifications", async () => {
    reply(200, { task: {} });
    expect(await fetchTaskHandoff("t-1")).toBeNull();
    expect(calls[0].path).toBe(
      "/agentteams-proxy/controller/api/v1/tasks/t-1",
    );
  });

  it("accepts the flat TaskForge task resource shape", async () => {
    reply(200, {
      id: "t-1",
      notifications: {
        handoff: { status: "failed", error: "flat shape", retryNativeId: "matrix:$flat" },
      },
    });
    const notice = await fetchTaskHandoff("t-1", "team");
    expect(notice).toMatchObject({
      status: "failed",
      retryNativeId: "matrix:$flat",
    });
  });

  it("drops a retryNativeId outside the matrix delivery namespace", async () => {
    reply(200, {
      task: {
        notifications: {
          handoff: { status: "failed", error: "x", retryNativeId: "other:$x" },
        },
      },
    });
    const notice = await fetchTaskHandoff("t-1", "team");
    expect(notice?.retryNativeId).toBeUndefined();
  });

  it("treats a missing task resource (old controller) as no notice", async () => {
    reply(404, { message: "not found" });
    await expect(fetchTaskHandoff("t-1")).resolves.toBeNull();
  });

  it("propagates non-404 read failures", async () => {
    reply(503, { message: "unavailable" });
    await expect(fetchTaskHandoff("t-1")).rejects.toThrow("HTTP 503");
  });
});

describe("retryTaskHandoff", () => {
  it("posts the exact failed native delivery with the team query", async () => {
    reply(202, { status: "queued", eventId: "abc" });
    await retryTaskHandoff("t/1", "matrix:$failed", "team 1");
    expect(calls[0].path).toBe(
      "/agentteams-proxy/controller/api/v1/tasks/t%2F1/retry-handoff?team=team%201",
    );
    expect(calls[0].init?.method).toBe("POST");
    expect(calls[0].init?.body).toBe(JSON.stringify({ nativeId: "matrix:$failed" }));
    expect(
      new Headers(calls[0].init?.headers).get("content-type"),
    ).toContain("application/json");
  });

  it("rejects malformed delivery ids before issuing a request", async () => {
    await expect(retryTaskHandoff("t-1", "not-matrix")).rejects.toThrow(
      "invalid failed handoff attempt",
    );
    expect(calls).toHaveLength(0);
  });
});
