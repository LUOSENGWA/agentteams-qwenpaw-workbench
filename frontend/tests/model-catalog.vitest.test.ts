import { describe, it, expect } from "vitest";

const calls: string[] = [];
(globalThis as Record<string, unknown>).window = {
  QwenPaw: {
    host: {
      kind: "server",
      fetch: async (path: string) => {
        calls.push(path);
        const payload = {
          schemaVersion: 1,
          kind: "agentteams.model-catalog",
          version: "2026.12.16.1",
          templates: [{ id: "qwen/qwen3.8-max", contextWindow: 1000000 }],
          entries: [],
        };
        return {
          status: 200,
          ok: true,
          text: async () => JSON.stringify(payload),
          headers: { get: () => null },
        };
      },
      getApiUrl: (p: string) => p,
      getApiToken: () => "",
      getAuthToken: () => "",
    },
  },
};

import { fetchModelCatalog } from "../src/api/domains/modelCatalog";

describe("model catalog API", () => {
  it("reads /model-catalog and sends templateId query", async () => {
    calls.length = 0;
    const out = await fetchModelCatalog({ templateId: "qwen/qwen3.8-max" });
    expect(calls).toEqual([
      "/agentteams-proxy/controller/api/v1/model-catalog?templateId=qwen%2Fqwen3.8-max",
    ]);
    expect(out.version).toBe("2026.12.16.1");
    expect(out.templates?.[0]?.id).toBe("qwen/qwen3.8-max");
  });

  it("omits empty query parameters", async () => {
    calls.length = 0;
    await fetchModelCatalog({ provider: " ", model: "m1" });
    expect(calls).toEqual([
      "/agentteams-proxy/controller/api/v1/model-catalog?model=m1",
    ]);
  });
});
