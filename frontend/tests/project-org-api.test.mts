// Y-22 project-org API client: proxy path, ETag/If-Match wiring and status
// classification for the shared document store.
import { test } from "node:test";
import assert from "node:assert/strict";

type RecordedCall = {
  path: string;
  method: string;
  headers: Headers;
  body: Record<string, unknown> | null;
};

const calls: RecordedCall[] = [];
let nextResponse: {
  status: number;
  payload: unknown;
  etag?: string;
} = { status: 200, payload: {} };

function makeResponse(): {
  ok: boolean;
  status: number;
  headers: Headers;
  text: () => Promise<string>;
} {
  const headers = new Headers();
  if (nextResponse.etag) headers.set("ETag", nextResponse.etag);
  return {
    ok: nextResponse.status >= 200 && nextResponse.status < 300,
    status: nextResponse.status,
    headers,
    text: async () =>
      nextResponse.payload === undefined
        ? ""
        : JSON.stringify(nextResponse.payload),
  };
}

(globalThis as Record<string, unknown>).window = {
  localStorage: {
    getItem: () => null,
    setItem: () => {},
    removeItem: () => {},
  },
  QwenPaw: {
    host: {
      kind: "server",
      fetch: async (path: string, init?: RequestInit) => {
        calls.push({
          path,
          method: init?.method || "GET",
          headers: new Headers(init?.headers),
          body:
            typeof init?.body === "string" && init.body
              ? (JSON.parse(init.body) as Record<string, unknown>)
              : null,
        });
        return makeResponse();
      },
      getApiUrl: (path: string) => path,
      getApiToken: () => null,
    },
  },
  addEventListener: () => {},
  removeEventListener: () => {},
  dispatchEvent: () => true,
};

const api = await import("../src/api/domains/projectOrg.ts");

const BODY: api.ProjectOrgPutBody = {
  groups: [
    { id: "g1", name: "工作", pinned: true, sort_order: 0 },
  ],
  assignments: { p1: "g1", p2: "" },
  archived: ["p3"],
  sort: "custom",
  custom_order: ["p2", "p1"],
  group_orders: { g1: ["p1"], "__src:cron": ["p3"], __none__: ["p4"] },
};

test("ETag 归一化：去掉 W/ 与引号，空值保留空串", () => {
  assert.equal(api.normalizeProjectOrgEtag("org-3"), "org-3");
  assert.equal(api.normalizeProjectOrgEtag('"org-3"'), "org-3");
  assert.equal(api.normalizeProjectOrgEtag('W/"org-3"'), "org-3");
  assert.equal(api.normalizeProjectOrgEtag("  W/org-3  "), "org-3");
  assert.equal(api.normalizeProjectOrgEtag(""), "");
  assert.equal(api.normalizeProjectOrgEtag(null), "");
});

test("GET 走 project-org 代理路径并解析 ETag（含 W/ 与引号）", async () => {
  calls.length = 0;
  nextResponse = {
    status: 200,
    etag: 'W/"org-7"',
    payload: { version: 7, etag: "org-7", groups: [] },
  };
  const result = await api.fetchProjectOrgDocument();
  assert.equal(calls.length, 1);
  assert.equal(
    calls[0].path,
    "/agentteams-proxy/controller/api/v1/project-org",
  );
  assert.equal(calls[0].method, "GET");
  assert.equal(result.status, 200);
  assert.equal(result.etag, "org-7");
});

test("PUT 带 If-Match / JSON Content-Type，响应 ETag 回传", async () => {
  calls.length = 0;
  nextResponse = {
    status: 200,
    etag: "org-8",
    payload: { ...BODY, version: 8, etag: "org-8" },
  };
  const result = await api.putProjectOrgDocument(BODY, 'W/"org-7"');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].method, "PUT");
  assert.equal(calls[0].headers.get("if-match"), "org-7");
  assert.equal(calls[0].headers.get("content-type"), "application/json");
  assert.deepEqual(calls[0].body, BODY as unknown as Record<string, unknown>);
  assert.equal(result.etag, "org-8");
});

test("响应无 header 时用 body etag，再退化为 org-<version>", async () => {
  calls.length = 0;
  nextResponse = {
    status: 200,
    payload: { version: 4, etag: "org-4", groups: [] },
  };
  assert.equal((await api.fetchProjectOrgDocument()).etag, "org-4");
  nextResponse = { status: 200, payload: { version: 5, groups: [] } };
  assert.equal((await api.fetchProjectOrgDocument()).etag, "org-5");
});

test("PUT 失败时原样抛 HTTP 错误，状态可分类", async () => {
  calls.length = 0;
  nextResponse = {
    status: 409,
    etag: "org-9",
    payload: { code: "conflict_version", message: "version mismatch" },
  };
  await assert.rejects(
    () => api.putProjectOrgDocument(BODY, "org-8"),
    (error: unknown) => {
      assert.equal(api.projectOrgErrorStatus(error), 409);
      assert.equal(api.projectOrgErrorKind(error), "conflict");
      return true;
    },
  );
});

test("错误分类：409/428 conflict，404/405 unsupported，401/403 permission，网络 offline", () => {
  assert.equal(api.projectOrgErrorKind(new Error("HTTP 409: conflict")), "conflict");
  assert.equal(
    api.projectOrgErrorKind(new Error("HTTP 428: precondition_required")),
    "conflict",
  );
  assert.equal(
    api.projectOrgErrorKind(new Error("HTTP 404: not found")),
    "unsupported",
  );
  assert.equal(
    api.projectOrgErrorKind(new Error("HTTP 405: method not allowed")),
    "unsupported",
  );
  assert.equal(
    api.projectOrgErrorKind(new Error("HTTP 401: unauthorized")),
    "permission",
  );
  assert.equal(
    api.projectOrgErrorKind(new Error("HTTP 403: forbidden")),
    "permission",
  );
  assert.equal(api.projectOrgErrorKind(new TypeError("fetch failed")), "offline");
  assert.equal(
    api.projectOrgErrorKind(new Error("HTTP 500: server error")),
    "error",
  );
});
