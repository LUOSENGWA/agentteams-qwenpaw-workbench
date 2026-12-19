import { describe, it, expect } from "vitest";

const calls: string[] = [];
let pages: Record<string, unknown>[] = [];

(globalThis as Record<string, unknown>).window = {
  QwenPaw: {
    host: {
      kind: "server",
      fetch: async (path: string) => {
        calls.push(path);
        const page = pages.shift() ?? { tasks: [] };
        return {
          status: 200,
          ok: true,
          text: async () => JSON.stringify(page),
          headers: { get: () => null },
        };
      },
      getApiUrl: (p: string) => p,
      getApiToken: () => "",
      getAuthToken: () => "",
    },
  },
};

import { fetchProjectServiceTasks } from "../src/api/domains/workflow";

describe("task list pagination", () => {
  it("follows has_more, advances by effective limit, and dedupes", async () => {
    calls.length = 0;
    pages = [
      {
        tasks: [{ id: "t1", title: "one" }, { id: "t2", title: "two" }],
        limit: 2,
        offset: 0,
        has_more: true,
      },
      {
        tasks: [{ id: "t2", title: "two again" }, { id: "t3", title: "three" }],
        limit: 2,
        offset: 2,
        has_more: false,
      },
    ];
    const rows = await fetchProjectServiceTasks("p/x");
    expect(rows.map((r) => r.id)).toEqual(["t1", "t2", "t3"]);
    expect(calls).toEqual([
      "/agentteams-proxy/controller/api/v1/tasks?project_uid=p%2Fx&limit=200&offset=0",
      "/agentteams-proxy/controller/api/v1/tasks?project_uid=p%2Fx&limit=200&offset=2",
    ]);
  });

  it("keeps old single-page behavior when has_more is absent", async () => {
    calls.length = 0;
    pages = [{ tasks: [{ id: "legacy" }] }];
    const rows = await fetchProjectServiceTasks("p1");
    expect(rows.map((r) => r.id)).toEqual(["legacy"]);
    expect(calls).toHaveLength(1);
  });
});
