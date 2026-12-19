import { describe, it, expect } from "vitest";

const calls: Array<{ path: string; body?: string }> = [];
(globalThis as Record<string, unknown>).window = {
  QwenPaw: {
    host: {
      kind: "server",
      fetch: async (path: string, init?: RequestInit) => {
        calls.push({ path, body: typeof init?.body === "string" ? init.body : undefined });
        return {
          status: 202,
          ok: true,
          text: async () => JSON.stringify({ task_id: "op-1", state: "running" }),
          headers: { get: () => null },
        };
      },
      getApiUrl: (p: string) => p,
      getApiToken: () => "",
      getAuthToken: () => "",
    },
  },
};

import { startWorkerDshPluginOperation } from "../src/api/domains/worker";
import { dshPluginDisabled } from "../src/lib/dshPluginPatch";

describe("DSH plugin enable/disable", () => {
  it("detects disable overrides in cordis.patch.yml", () => {
    const patch = [
      { id: "agentteams-teamharness", disabled: true, config: {} },
      { id: "other", disabled: false },
    ];
    expect(dshPluginDisabled("agentteams-teamharness", patch)).toBe(true);
    expect(dshPluginDisabled("other", patch)).toBe(false);
    expect(dshPluginDisabled("missing", patch)).toBe(false);
    expect(dshPluginDisabled("", patch)).toBe(false);
  });

  it("submits the enable/disable plugin id", async () => {
    calls.length = 0;
    const out = await startWorkerDshPluginOperation("w1", "enable", {
      plugin: "my-plugin",
    });
    expect(out.task_id).toBe("op-1");
    expect(calls).toEqual([
      {
        path: "/agentteams-proxy/workers/w1/dsh-plugins/operations",
        body: JSON.stringify({ action: "enable", plugin: "my-plugin" }),
      },
    ]);
  });
});
