/**
 * 房间归属回填 · 证据采集器（Controller 公共 API，只读）。
 *
 * 采集三个权威读面（全部是 Controller 既有端点，不新增服务端面）：
 *  - GET /api/v1/projects                项目列表（两代 shape 归一）
 *  - GET /api/v1/projects/{id}/meta      项目 meta 文档（服务行残差字段
 *                                        room_id / project_room_id / tasks
 *                                        或 legacy OSS meta.json；含旧代际
 *                                        的 project_room_id）
 *  - GET /api/v1/projects/{id}/rooms     当前已归属房间（跳过/拒绝判定用）
 *
 * 只读：本模块不发任何写请求。apply 在 cli.mjs 里显式开关。
 */

const DEFAULT_TIMEOUT_MS = 20000;

function joinUrl(base, path) {
  return `${String(base || "").replace(/\/+$/, "")}${path}`;
}

/** 项目列表归一（兼容裸数组 / {projects: []} 两种 Controller 代际）。 */
export function normalizeProjects(raw) {
  const list = Array.isArray(raw)
    ? raw
    : raw && typeof raw === "object" && Array.isArray(raw.projects)
      ? raw.projects
      : [];
  const out = [];
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const projectId =
      String(item.project_uid || "").trim() ||
      String(item.project_id || "").trim() ||
      String(item.project_key || "").trim();
    if (!projectId) continue;
    out.push({
      projectId,
      projectKey: String(item.project_key || item.project_id || "").trim(),
      teamId: String(item.owner_team_id || item.team_id || "").trim(),
      title: String(item.name || item.title || projectId).trim(),
    });
  }
  return out;
}

async function readJson(fetchImpl, url, token, { timeoutMs } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs || DEFAULT_TIMEOUT_MS);
  try {
    const res = await fetchImpl(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      signal: controller.signal,
    });
    const text = await res.text();
    let body = null;
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      body = null;
    }
    return { status: res.status, body, text };
  } finally {
    clearTimeout(timer);
  }
}

/** 采集证据（只读）。
 *  token 必填（Controller Bearer）；fetchImpl 可注入（测试）。 */
export async function fetchEvidence({
  controllerUrl,
  token,
  fetchImpl = globalThis.fetch,
  timeoutMs,
  team = "",
} = {}) {
  if (!controllerUrl) throw new Error("controllerUrl is required");
  if (!token) throw new Error("controller token is required");
  if (typeof fetchImpl !== "function") throw new Error("fetch implementation missing");
  const query = team ? `?team=${encodeURIComponent(team)}` : "";
  const errors = [];
  const listRes = await readJson(
    fetchImpl,
    joinUrl(controllerUrl, `/api/v1/projects${query}`),
    token,
    { timeoutMs },
  );
  if (listRes.status !== 200) {
    throw new Error(`list projects failed: HTTP ${listRes.status}`);
  }
  const projects = normalizeProjects(listRes.body);
  const metaDocs = {};
  const roomsByProject = {};
  for (const project of projects) {
    const pid = project.projectId;
    const enc = encodeURIComponent(pid);
    // meta：404 = 项目刚建/无 meta（不是错误面）；其它非 200 记录后继续。
    try {
      const metaRes = await readJson(
        fetchImpl,
        joinUrl(controllerUrl, `/api/v1/projects/${enc}/meta${query}`),
        token,
        { timeoutMs },
      );
      if (metaRes.status === 200 && metaRes.body && typeof metaRes.body === "object") {
        metaDocs[pid] = metaRes.body;
      } else if (metaRes.status !== 404) {
        errors.push({ projectId: pid, endpoint: "meta", status: metaRes.status });
      }
    } catch (err) {
      errors.push({ projectId: pid, endpoint: "meta", error: String(err && err.message ? err.message : err) });
    }
    // rooms：已归属读面。404 只可能是 ACL/未部署；记录但继续。
    try {
      const roomsRes = await readJson(
        fetchImpl,
        joinUrl(controllerUrl, `/api/v1/projects/${enc}/rooms${query}`),
        token,
        { timeoutMs },
      );
      if (roomsRes.status === 200 && roomsRes.body && typeof roomsRes.body === "object") {
        roomsByProject[pid] = roomsRes.body;
      } else if (roomsRes.status !== 404) {
        errors.push({ projectId: pid, endpoint: "rooms", status: roomsRes.status });
      }
    } catch (err) {
      errors.push({ projectId: pid, endpoint: "rooms", error: String(err && err.message ? err.message : err) });
    }
  }
  return { projects, metaDocs, roomsByProject, errors };
}

/** PUT 一条绑定（apply 通道；唯一写请求，显式调用才会发生）。 */
export async function putBinding({
  controllerUrl,
  token,
  projectId,
  body,
  fetchImpl = globalThis.fetch,
  timeoutMs,
} = {}) {
  if (!controllerUrl) throw new Error("controllerUrl is required");
  if (!token) throw new Error("controller token is required");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs || DEFAULT_TIMEOUT_MS);
  try {
    const res = await fetchImpl(
      joinUrl(
        controllerUrl,
        `/api/v1/projects/${encodeURIComponent(projectId)}/rooms`,
      ),
      {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      },
    );
    const text = await res.text();
    let parsed = null;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      parsed = null;
    }
    return { status: res.status, body: parsed, text };
  } finally {
    clearTimeout(timer);
  }
}
