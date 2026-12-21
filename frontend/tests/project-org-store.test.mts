// Y-22 project-org store: pure document mapping, legacy import once, ETag
// writes, conflict / unsupported / permission / offline states, identity reset.
// Node native test (no bundler): the store and API client import chain is
// extension-explicit, so the module graph can be loaded directly.
import { test } from "node:test";
import assert from "node:assert/strict";

type MockResponse = {
  ok: boolean;
  status: number;
  headers: Headers;
  text: () => Promise<string>;
};
type FetchCall = {
  path: string;
  method: string;
  headers: Headers;
  body: Record<string, unknown> | null;
};

const storage = new Map<string, string>();
const calls: FetchCall[] = [];
let getQueue: Array<(init?: RequestInit) => MockResponse | Promise<MockResponse>> = [];
let putQueue: Array<(init?: RequestInit) => MockResponse | Promise<MockResponse>> = [];

function response(status: number, payload: unknown, etag?: string): MockResponse {
  const headers = new Headers();
  if (etag) headers.set("etag", etag);
  return {
    ok: status >= 200 && status < 300,
    status,
    headers,
    text: async () => (payload === undefined ? "" : JSON.stringify(payload)),
  };
}

function emptyRemote(version = 0): Record<string, unknown> {
  return {
    version,
    etag: `org-${version}`,
    groups: [],
    assignments: {},
    archived: [],
    sort: "recent",
    custom_order: [],
    group_orders: {},
  };
}

function remoteDoc(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    version: 2,
    etag: "org-2",
    groups: [{ id: "g-remote", name: "远端组", pinned: false, sort_order: 0 }],
    assignments: { p9: "g-remote" },
    archived: [],
    sort: "name",
    custom_order: ["p9"],
    group_orders: { "g-remote": ["p9"], "__src:cron": ["p3"] },
    ...overrides,
  };
}

function pushGet(payload: unknown, etag?: string): void {
  const fallback =
    typeof (payload as { etag?: unknown } | null)?.etag === "string"
      ? (payload as { etag: string }).etag
      : undefined;
  getQueue.push(() => response(200, payload, etag ?? fallback));
}

function pushPut(
  status: number,
  payload?: unknown,
  etag?: string,
): void {
  putQueue.push(() => response(status, payload, etag));
}

function acceptPut(version: number): (init?: RequestInit) => MockResponse {
  return (init?: RequestInit) => {
    const body =
      typeof init?.body === "string"
        ? (JSON.parse(init.body) as Record<string, unknown>)
        : {};
    return response(
      200,
      { ...body, version, etag: `org-${version}` },
      `org-${version}`,
    );
  };
}

const hostFetch = async (path: string, init?: RequestInit): Promise<MockResponse> => {
  const method = init?.method || "GET";
  calls.push({
    path,
    method,
    headers: new Headers(init?.headers),
    body:
      typeof init?.body === "string" && init.body
        ? (JSON.parse(init.body) as Record<string, unknown>)
        : null,
  });
  if (path === "/agentteams-proxy/config") {
    return response(200, { matrix: { user_id: "owner-a" } });
  }
  if (!path.includes("/controller/api/v1/project-org")) {
    return response(404, { detail: "not found" });
  }
  const queue = method === "PUT" ? putQueue : getQueue;
  const next = queue.shift();
  if (!next) return response(500, { detail: `unexpected ${method} ${path}` });
  return await next(init);
};

(globalThis as Record<string, unknown>).window = {
  localStorage: {
    getItem: (key: string) => (storage.has(key) ? storage.get(key)! : null),
    setItem: (key: string, value: string) => {
      storage.set(key, String(value));
    },
    removeItem: (key: string) => {
      storage.delete(key);
    },
    clear: () => {
      storage.clear();
    },
  },
  QwenPaw: {
    host: {
      kind: "server",
      fetch: hostFetch,
      getApiUrl: (path: string) => path,
      getApiToken: () => null,
      useLocale: () => "zh",
      useTheme: () => "light",
    },
  },
  addEventListener: () => {},
  removeEventListener: () => {},
  dispatchEvent: () => true,
};

const store = await import("../src/lib/projectOrgStore.ts");
const org = await import("../src/lib/projectOrg.ts");
const sort = await import("../src/lib/projectSort.ts");

function resetAll(owner = "owner-a"): void {
  storage.clear();
  calls.length = 0;
  getQueue = [];
  putQueue = [];
  store.__resetProjectOrgStoreForTests();
  if (owner) store.setProjectOrgOwner(owner);
}

function seedLegacy(): void {
  storage.set(
    "wb.projectOrg.v1",
    JSON.stringify({
      groups: [{ id: "g-local", name: "本地组", pinned: true }],
      projectGroup: { p1: "g-local", p2: "" },
      archived: ["p3"],
    }),
  );
  storage.set("agentteams-qwenpaw-workbench:proj-sort", "custom");
  storage.set(
    "agentteams-qwenpaw-workbench:proj-custom-order",
    JSON.stringify(["p2", "p1"]),
  );
  storage.set(
    "agentteams-qwenpaw-workbench:proj-group-order",
    JSON.stringify({
      "g-local": ["p1", "p2"],
      "__src:cron": ["p3"],
      "__none__": ["p4"],
    }),
  );
}

function projectOrgCalls(method?: string): FetchCall[] {
  return calls.filter(
    (call) =>
      call.path.endsWith("/controller/api/v1/project-org") &&
      (!method || call.method === method),
  );
}

test("文档归一化与序列化：组序/去重、显式未分组、伪桶保留", () => {
  const doc = store.normalizeProjectOrgDocument({
    version: 4,
    etag: 'W/"org-4"',
    groups: [
      { id: "g2", name: "后", pinned: true, sort_order: 2 },
      { id: "g1", name: "前", sort_order: 0 },
      { id: "g1", name: "重复", sort_order: 1 },
      { id: "", name: "坏" },
    ],
    assignments: { p1: "g1", p2: "", p3: 5 },
    archived: ["p2", "p2", "", 3],
    sort: "custom",
    custom_order: ["p2", "p1", "p2", 3],
    group_orders: {
      g1: ["p1", "p1", "p2"],
      "__src:cron": ["p3"],
      "__none__": [],
      bad: "x",
    },
  });
  assert.equal(doc.version, 4);
  assert.equal(doc.etag, "org-4");
  assert.deepEqual(doc.groups.map((group) => group.id), ["g1", "g2"]);
  assert.equal(doc.groups[1].pinned, true);
  assert.deepEqual(doc.assignments, { p1: "g1", p2: "" });
  assert.deepEqual(doc.archived, ["p2"]);
  assert.deepEqual(doc.custom_order, ["p2", "p1"]);
  assert.deepEqual(doc.group_orders, {
    g1: ["p1", "p2"],
    "__src:cron": ["p3"],
  });

  const body = store.projectOrgDocumentToPutBody(doc);
  assert.deepEqual(body.groups, [
    { id: "g1", name: "前", pinned: false, sort_order: 0 },
    { id: "g2", name: "后", pinned: true, sort_order: 1 },
  ]);
  assert.equal(body.assignments.p2, "");
  assert.equal(Object.prototype.hasOwnProperty.call(body, "version"), false);
  assert.equal(Object.prototype.hasOwnProperty.call(body, "etag"), false);
  assert.deepEqual(body.group_orders["__src:cron"], ["p3"]);
});

test("首次加载：远端 version>0 覆盖本地旧数据，不触发导入 PUT", async () => {
  resetAll();
  seedLegacy();
  pushGet(remoteDoc(), "org-2");
  await store.ensureProjectOrgLoaded();

  assert.equal(projectOrgCalls("PUT").length, 0);
  assert.equal(projectOrgCalls("GET").length, 1);
  const doc = store.getProjectOrgDocument();
  assert.equal(doc.version, 2);
  assert.deepEqual(doc.groups.map((group) => group.name), ["远端组"]);
  assert.deepEqual(doc.assignments, { p9: "g-remote" });
  assert.equal(doc.sort, "name");
  assert.equal(store.getProjectOrgSyncState().phase, "synced");

  const mirror = JSON.parse(storage.get("wb.projectOrg.v1") || "{}");
  assert.deepEqual(mirror.groups.map((group: { name: string }) => group.name), [
    "远端组",
  ]);
  assert.equal(storage.get("agentteams-qwenpaw-workbench:proj-sort"), "name");
});

test("导入仅发生在远端 version==0：If-Match org-0，显式空串与伪桶进 body", async () => {
  resetAll();
  seedLegacy();
  pushGet(emptyRemote(0), "org-0");
  putQueue.push(acceptPut(1));
  await store.ensureProjectOrgLoaded();

  const puts = projectOrgCalls("PUT");
  assert.equal(puts.length, 1);
  assert.equal(puts[0].headers.get("if-match"), "org-0");
  const body = puts[0].body as Record<string, unknown>;
  const assignments = body.assignments as Record<string, string>;
  assert.equal(assignments.p2, "");
  assert.deepEqual((body.group_orders as Record<string, string[]>)["__src:cron"], [
    "p3",
  ]);
  assert.deepEqual((body.group_orders as Record<string, string[]>)["__none__"], [
    "p4",
  ]);
  assert.equal(store.getProjectOrgDocument().version, 1);
  assert.equal(store.getProjectOrgDocument().etag, "org-1");
  assert.equal(store.getProjectOrgSyncState().phase, "synced");
  assert.equal(storage.get(store.projectOrgImportMarkerKey("owner-a")), "1");
  assert.equal(storage.has(store.PROJECT_ORG_PENDING_IMPORT_KEY), false);

  const callCount = calls.length;
  await store.ensureProjectOrgLoaded();
  assert.equal(calls.length, callCount);
});

test("owner 级导入标记：同 owner 不重复导入，换 owner 不共享标记", async () => {
  resetAll();
  seedLegacy();
  pushGet(emptyRemote(0), "org-0");
  putQueue.push(acceptPut(1));
  await store.ensureProjectOrgLoaded();
  assert.equal(storage.get(store.projectOrgImportMarkerKey("owner-a")), "1");

  // Same owner reload: combined cache gone, legacy mirror still present and
  // remote is still version 0 -> marker must suppress a second import.
  storage.delete(store.PROJECT_ORG_CACHE_KEY);
  store.__resetProjectOrgStoreForTests();
  store.setProjectOrgOwner("owner-a");
  pushGet(emptyRemote(0), "org-0");
  await store.ensureProjectOrgLoaded();
  assert.equal(projectOrgCalls("PUT").length, 1);
  assert.equal(store.getProjectOrgDocument().version, 0);

  // Another owner with the same local data: marker A is owner-scoped, so B
  // imports once into its own document.
  for (const key of [
    store.PROJECT_ORG_CACHE_KEY,
    store.PROJECT_ORG_LEGACY_KEYS.org,
    store.PROJECT_ORG_LEGACY_KEYS.sort,
    store.PROJECT_ORG_LEGACY_KEYS.customOrder,
    store.PROJECT_ORG_LEGACY_KEYS.groupOrder,
  ]) {
    storage.delete(key);
  }
  seedLegacy();
  calls.length = 0;
  getQueue = [];
  putQueue = [];
  store.__resetProjectOrgStoreForTests();
  store.setProjectOrgOwner("owner-b");
  pushGet(emptyRemote(0), "org-0");
  putQueue.push(acceptPut(1));
  await store.ensureProjectOrgLoaded();
  assert.equal(projectOrgCalls("PUT").length, 1);
  assert.equal(storage.get(store.projectOrgImportMarkerKey("owner-b")), "1");
  assert.equal(storage.get(store.projectOrgImportMarkerKey("owner-a")), "1");
});

test("导入 409：保留本地/旧键与远端，标记不置位，重试使用新 ETag", async () => {
  resetAll();
  seedLegacy();
  pushGet(emptyRemote(0), "org-0");
  pushPut(409, { code: "conflict_version", message: "conflict" }, "org-1");
  pushGet(
    remoteDoc({
      version: 1,
      etag: "org-1",
      groups: [{ id: "g-other", name: "别处", pinned: false, sort_order: 0 }],
      assignments: {},
      sort: "recent",
      custom_order: [],
      group_orders: {},
    }),
    "org-1",
  );
  putQueue.push(acceptPut(2));
  await store.ensureProjectOrgLoaded();

  assert.equal(store.getProjectOrgSyncState().phase, "conflict");
  assert.equal(store.getProjectOrgSyncState().remoteEtag, "org-1");
  assert.equal(storage.get(store.projectOrgImportMarkerKey("owner-a")), undefined);
  assert.deepEqual(
    store.getProjectOrgDocument().groups.map((group) => group.id),
    ["g-local"],
  );
  const mirror = JSON.parse(storage.get("wb.projectOrg.v1") || "{}");
  assert.equal(mirror.groups[0].id, "g-local");
  assert.equal(projectOrgCalls("GET").length, 2);
  assert.equal(projectOrgCalls("PUT").length, 1);

  await store.retryProjectOrgSync();
  const puts = projectOrgCalls("PUT");
  assert.equal(puts.length, 2);
  assert.equal(puts[1].headers.get("if-match"), "org-1");
  assert.equal(store.getProjectOrgSyncState().phase, "synced");
  assert.equal(store.getProjectOrgDocument().version, 2);
  assert.equal(storage.get(store.projectOrgImportMarkerKey("owner-a")), "1");
});

test("导入网络失败：保留本地旧数据与旧键，标未同步，不置导入标记", async () => {
  resetAll();
  seedLegacy();
  pushGet(emptyRemote(0), "org-0");
  putQueue.push(() => {
    throw new Error("network down");
  });
  await store.ensureProjectOrgLoaded();

  const state = store.getProjectOrgSyncState();
  assert.equal(state.phase, "offline");
  assert.equal(state.hasLocalChanges, true);
  assert.deepEqual(
    store.getProjectOrgDocument().groups.map((group) => group.id),
    ["g-local"],
  );
  assert.equal(storage.get(store.projectOrgImportMarkerKey("owner-a")), undefined);
  assert.match(storage.get("wb.projectOrg.v1") || "", /g-local/);
});

test("写操作乐观更新并单飞合并 PUT，逐次使用最新 ETag", async () => {
  resetAll();
  pushGet(remoteDoc(), "org-2");
  await store.ensureProjectOrgLoaded();
  calls.length = 0;
  putQueue.push(acceptPut(3), acceptPut(4));

  sort.writeProjectSort("custom");
  sort.writeProjectCustomOrder(["p2", "p1"]);
  org.assignProjectGroup("p1", null);
  await store.flushProjectOrgSync();

  const puts = projectOrgCalls("PUT");
  assert.equal(puts.length, 2);
  assert.equal(puts[0].headers.get("if-match"), "org-2");
  assert.equal(puts[1].headers.get("if-match"), "org-3");
  const firstBody = puts[0].body as Record<string, unknown>;
  assert.equal(firstBody.sort, "custom");
  assert.deepEqual(firstBody.custom_order, ["p9"]);
  assert.deepEqual(firstBody.assignments, { p9: "g-remote" });

  const secondBody = puts[1].body as Record<string, unknown>;
  assert.equal(secondBody.sort, "custom");
  assert.deepEqual(secondBody.custom_order, ["p2", "p1"]);
  assert.equal((secondBody.assignments as Record<string, string>).p1, "");

  const doc = store.getProjectOrgDocument();
  assert.equal(doc.version, 4);
  assert.equal(doc.sort, "custom");
  assert.deepEqual(doc.custom_order, ["p2", "p1"]);
  assert.equal(doc.assignments.p1, "");
  assert.equal(store.getProjectOrgSyncState().phase, "synced");
});

test("写 409：本地保留不覆盖，重取远端 ETag，重试用新 ETag 覆盖", async () => {
  resetAll();
  pushGet(remoteDoc(), "org-2");
  await store.ensureProjectOrgLoaded();
  calls.length = 0;
  pushPut(409, { code: "conflict_version", message: "conflict" }, "org-5");
  pushGet(
    remoteDoc({
      version: 5,
      etag: "org-5",
      groups: [{ id: "g-other", name: "别处", pinned: false, sort_order: 0 }],
      assignments: {},
      sort: "recent",
      custom_order: [],
      group_orders: {},
    }),
    "org-5",
  );
  putQueue.push(acceptPut(6));

  sort.writeProjectSort("custom");
  await store.flushProjectOrgSync();

  assert.equal(store.getProjectOrgSyncState().phase, "conflict");
  assert.equal(store.getProjectOrgSyncState().remoteEtag, "org-5");
  assert.equal(store.getProjectOrgDocument().sort, "custom");
  assert.deepEqual(
    store.getProjectOrgDocument().groups.map((group) => group.id),
    ["g-remote"],
  );
  assert.equal(projectOrgCalls("GET").length, 1);
  assert.equal(projectOrgCalls("PUT").length, 1);

  await store.retryProjectOrgSync();
  const puts = projectOrgCalls("PUT");
  assert.equal(puts.length, 2);
  assert.equal(puts[1].headers.get("if-match"), "org-5");
  assert.equal(store.getProjectOrgSyncState().phase, "synced");
  assert.equal(store.getProjectOrgDocument().version, 6);
  assert.equal(store.getProjectOrgDocument().sort, "custom");
});

test("写失败分类：404/405 local-only，401/403 权限，网络离线，均保留本地", async () => {
  for (const status of [404, 405]) {
    resetAll();
    pushGet(remoteDoc(), "org-2");
    await store.ensureProjectOrgLoaded();
    pushPut(status, { detail: "unsupported" });
    sort.writeProjectSort("custom");
    await store.flushProjectOrgSync();
    const state = store.getProjectOrgSyncState();
    assert.equal(state.phase, "unsupported");
    assert.equal(state.hasLocalChanges, true);
    assert.equal(store.getProjectOrgDocument().sort, "custom");
    assert.match(storage.get("agentteams-qwenpaw-workbench:proj-sort") || "", /custom/);
  }

  for (const status of [401, 403]) {
    resetAll();
    pushGet(remoteDoc(), "org-2");
    await store.ensureProjectOrgLoaded();
    pushPut(status, { detail: "permission" });
    sort.writeProjectSort("custom");
    await store.flushProjectOrgSync();
    const state = store.getProjectOrgSyncState();
    assert.equal(state.phase, "permission");
    assert.equal(state.hasLocalChanges, true);
    assert.equal(store.getProjectOrgDocument().sort, "custom");
  }

  resetAll();
  pushGet(remoteDoc(), "org-2");
  await store.ensureProjectOrgLoaded();
  putQueue.push(() => {
    throw new Error("network down");
  });
  sort.writeProjectSort("custom");
  await store.flushProjectOrgSync();
  const state = store.getProjectOrgSyncState();
  assert.equal(state.phase, "offline");
  assert.equal(state.hasLocalChanges, true);
  assert.equal(store.getProjectOrgDocument().sort, "custom");
});

test("首次 GET 404/405：明确 local-only，不丢本地旧数据", async () => {
  for (const status of [404, 405]) {
    resetAll();
    seedLegacy();
    getQueue.push(() => response(status, { detail: "unsupported" }));
    await store.ensureProjectOrgLoaded();
    const state = store.getProjectOrgSyncState();
    assert.equal(state.phase, "unsupported");
    assert.equal(state.loaded, true);
    assert.equal(store.getProjectOrgDocument().groups[0].id, "g-local");
    assert.match(storage.get("wb.projectOrg.v1") || "", /g-local/);
  }
});

test("identity reset：清空 org 缓存/旧键并重新 GET（不重放旧 owner 数据）", async () => {
  resetAll();
  pushGet(
    remoteDoc({
      groups: [{ id: "g-old", name: "旧", pinned: false, sort_order: 0 }],
      assignments: {},
      sort: "recent",
      custom_order: [],
      group_orders: {},
    }),
    "org-2",
  );
  await store.ensureProjectOrgLoaded();
  assert.equal(storage.has(store.PROJECT_ORG_LEGACY_KEYS.org), true);
  assert.equal(storage.has(store.PROJECT_ORG_CACHE_KEY), true);

  calls.length = 0;
  pushGet(
    remoteDoc({
      version: 3,
      etag: "org-3",
      groups: [{ id: "g-new", name: "新", pinned: false, sort_order: 0 }],
      assignments: { p9: "g-new" },
      sort: "recent",
      custom_order: [],
      group_orders: {},
    }),
    "org-3",
  );
  store.resetProjectOrgClientCaches();
  assert.equal(storage.has(store.PROJECT_ORG_LEGACY_KEYS.org), false);
  assert.equal(storage.has(store.PROJECT_ORG_CACHE_KEY), false);

  await store.ensureProjectOrgLoaded();
  assert.equal(projectOrgCalls("GET").length, 1);
  assert.equal(store.getProjectOrgDocument().version, 3);
  assert.deepEqual(
    store.getProjectOrgDocument().groups.map((group) => group.id),
    ["g-new"],
  );
  assert.equal(store.getProjectOrgSyncState().phase, "synced");
});

test("facade 兼容：显式未分组写空串并镜像到旧 localStorage 键", () => {
  resetAll();
  org.assignProjectGroup("p1", null);
  assert.equal(store.getProjectOrgDocument().assignments.p1, "");
  const mirror = JSON.parse(storage.get("wb.projectOrg.v1") || "{}");
  assert.equal(mirror.projectGroup.p1, "");
  assert.equal(
    storage.get("agentteams-qwenpaw-workbench:proj-sort"),
    "recent",
  );
  assert.equal(store.getProjectOrgSyncState().pending, true);
});
