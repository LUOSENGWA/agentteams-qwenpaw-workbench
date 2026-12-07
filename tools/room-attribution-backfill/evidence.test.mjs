// 回填证据采集器单测（node --test；fetch 注入，无真实网络）。
// 运行：node --test tools/room-attribution-backfill/evidence.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { fetchEvidence, normalizeProjects, putBinding } from "./evidence.mjs";

function jsonResponse(status, body) {
  return {
    status,
    text: async () => (body === undefined ? "" : JSON.stringify(body)),
  };
}

test("normalizeProjects: 裸数组 / {projects} / 两代 id 字段", () => {
  const fromArray = normalizeProjects([
    { project_id: "p1", team_id: "t1", title: "A" },
    { project_uid: "p2", project_key: "K2", owner_team_id: "t2", name: "B" },
    { project_key: "k3" },
    {},
    null,
  ]);
  assert.deepEqual(
    fromArray.map((p) => p.projectId),
    ["p1", "p2", "k3"],
  );
  assert.equal(fromArray[0].teamId, "t1");
  assert.equal(fromArray[1].teamId, "t2");
  assert.equal(fromArray[1].title, "B");
  assert.deepEqual(normalizeProjects({ projects: [{ project_uid: "x" }] })[0], {
    projectId: "x",
    projectKey: "",
    teamId: "",
    title: "x",
  });
  assert.deepEqual(normalizeProjects({ tasks: [] }), []);
});

test("fetchEvidence: 采集 projects + meta + rooms（只读 GET）", async () => {
  const calls = [];
  const responses = {
    "http://ctl/api/v1/projects": jsonResponse(200, {
      projects: [{ project_uid: "p1", owner_team_id: "t1", name: "P1" }],
    }),
    "http://ctl/api/v1/projects/p1/meta": jsonResponse(200, {
      project_uid: "p1",
      project_room_id: "!legacy:m",
    }),
    "http://ctl/api/v1/projects/p1/rooms": jsonResponse(200, {
      project_id: "p1",
      rooms: [{ room_id: "!r:m", kind: "task" }],
    }),
  };
  const fetchImpl = async (url, init) => {
    calls.push({ url, init });
    return responses[url] || jsonResponse(404, {});
  };
  const out = await fetchEvidence({
    controllerUrl: "http://ctl/",
    token: "tok",
    fetchImpl,
  });
  assert.deepEqual(out.projects, [
    { projectId: "p1", projectKey: "", teamId: "t1", title: "P1" },
  ]);
  assert.equal(out.metaDocs.p1.project_room_id, "!legacy:m");
  assert.equal(out.roomsByProject.p1.rooms[0].room_id, "!r:m");
  assert.deepEqual(out.errors, []);
  assert.equal(calls.length, 3);
  for (const call of calls) {
    assert.equal(call.init.method, "GET");
    assert.equal(call.init.headers.Authorization, "Bearer tok");
  }
});

test("fetchEvidence: meta 404 不算错误；rooms 5xx 记录后继续", async () => {
  const fetchImpl = async (url) => {
    if (url.endsWith("/api/v1/projects")) {
      return jsonResponse(200, [{ project_id: "p1" }, { project_id: "p2" }]);
    }
    if (url.includes("/p1/meta")) return jsonResponse(404, {});
    if (url.includes("/p1/rooms")) return jsonResponse(503, {});
    if (url.includes("/p2/meta")) return jsonResponse(500, {});
    return jsonResponse(200, { rooms: [] });
  };
  const out = await fetchEvidence({
    controllerUrl: "http://ctl",
    token: "tok",
    fetchImpl,
  });
  assert.equal(out.projects.length, 2);
  assert.equal(out.metaDocs.p1, undefined);
  assert.deepEqual(
    out.errors.map((e) => [e.projectId, e.endpoint, e.status]),
    [
      ["p1", "rooms", 503],
      ["p2", "meta", 500],
    ],
  );
});

test("fetchEvidence: team 参数透传到每个请求", async () => {
  const urls = [];
  const fetchImpl = async (url) => {
    urls.push(url);
    if (url.includes("/api/v1/projects?") || url.endsWith("/api/v1/projects")) {
      return jsonResponse(200, [{ project_id: "p1" }]);
    }
    return jsonResponse(200, {});
  };
  await fetchEvidence({
    controllerUrl: "http://ctl",
    token: "tok",
    fetchImpl,
    team: "team a",
  });
  assert.equal(urls.length, 3);
  for (const url of urls) assert.ok(url.includes("team=team%20a"), url);
});

test("fetchEvidence: 缺 token / controller 直接报错（不发请求）", async () => {
  let called = false;
  const fetchImpl = async () => {
    called = true;
    return jsonResponse(200, []);
  };
  await assert.rejects(
    () => fetchEvidence({ controllerUrl: "http://ctl", fetchImpl }),
    /token is required/,
  );
  await assert.rejects(
    () => fetchEvidence({ token: "tok", fetchImpl }),
    /controllerUrl is required/,
  );
  assert.equal(called, false);
});

test("putBinding: PUT 到正确端点 + Bearer + JSON body", async () => {
  let seen = null;
  const fetchImpl = async (url, init) => {
    seen = { url, init };
    return jsonResponse(201, { project_uid: "p1", room_id: "!a:m" });
  };
  const out = await putBinding({
    controllerUrl: "http://ctl",
    token: "tok",
    projectId: "p 1",
    body: { room_id: "!a:m", role: "project", is_primary: false },
    fetchImpl,
  });
  assert.equal(out.status, 201);
  assert.equal(seen.url, "http://ctl/api/v1/projects/p%201/rooms");
  assert.equal(seen.init.method, "PUT");
  assert.equal(seen.init.headers.Authorization, "Bearer tok");
  assert.equal(seen.init.headers["Content-Type"], "application/json");
  assert.deepEqual(JSON.parse(seen.init.body), {
    room_id: "!a:m",
    role: "project",
    is_primary: false,
  });
});
