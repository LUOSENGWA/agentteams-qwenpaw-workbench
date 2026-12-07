/**
 * 房间归属回填 · 规划器（纯函数，node --test 直跑）。
 *
 * 背景（旧版本升级迁移）：历史项目只在写入端字段里记录过房间关联，
 * 后来的读路径没有把这批字段物化成 res.project_rooms 绑定，于是
 * GET /projects/{id}/rooms 为空、UI 项目房间列空白。本规划器只认
 * **写入端权威字段**（项目 meta 文档里的 room_id / project_room_id /
 * tasks[].room_id；以及服务读面已返回的房间），**绝不按房间名/标题/
 * 邀请人猜测归属**——猜错比不归属更糟。
 *
 * 安全不变量：
 *  1. 只规划「新增绑定」（PUT /projects/{id}/rooms），从不 unbind / 覆盖；
 *  2. 已归属（任一项目的 /rooms 已返回）→ 跳过；已绑到别的项目 → 拒绝；
 *  3. 同一房间被多个项目声明 → 冲突，全部不绑定（交人工裁决）；
 *  4. is_primary 恒 false（不猜主房间；uk_project_primary 冲突面最小化）；
 *  5. 非 Matrix room id 字段 → rejected，不进计划；
 *  6. 幂等：重复 dry-run/apply 在数据落库后新增数恒为 0（第二次 apply 全 409）。
 *
 * 角色枚举对齐服务端 res.project_rooms（project/task/review/handoff/
 * notification）；本回填只会产出 project / task 两类。
 */

/** 服务端 res.project_rooms.role 枚举（写路径校验同源）。 */
export const BINDABLE_ROLES = ["project", "task", "review", "handoff", "notification"];

/** 归一化用于比较：trim + 去 `matrix:` 前缀（大小写不敏感）。
 *  只用于比较/去重；写回服务端时仍用规范化后的原始 Matrix id。 */
export function normalizeRoomId(value) {
  if (typeof value !== "string") return "";
  return value.trim().replace(/^matrix:/i, "");
}

/** 合法 Matrix room id（与服务 legacy 导入的 `^![^:]+:.+$` 同源，额外拒绝空白）。 */
export function isMatrixRoomId(value) {
  if (typeof value !== "string") return false;
  const raw = value.trim();
  if (!raw || /\s/.test(raw)) return false;
  return /^![^:]+:.+$/.test(raw);
}

/** 可写入服务端的规范 id：合法则返回去 `matrix:` 前缀的 raw，否则 null。 */
export function canonicalRoomId(value) {
  if (typeof value !== "string") return null;
  const raw = value.trim().replace(/^matrix:/i, "");
  return isMatrixRoomId(raw) ? raw : null;
}

function asString(value) {
  return typeof value === "string" ? value.trim() : "";
}

/** 项目标识归一：project_uid > project_id > project_key（列表接口两代 shape）。 */
export function projectIdOf(project) {
  if (!project || typeof project !== "object") return "";
  return (
    asString(project.project_uid) ||
    asString(project.project_id) ||
    asString(project.project_key) ||
    // fetchEvidence 归一后的 shape：{projectId, projectKey, teamId, title}
    asString(project.projectId)
  );
}

/** 从项目 meta 文档抽取权威房间候选（写入端字段，无名称推断）。
 *  返回 [{ roomKey, roomId, role, evidence }]。 */
export function collectProjectCandidates(metaDoc) {
  const out = [];
  if (!metaDoc || typeof metaDoc !== "object") return out;
  const push = (rawValue, role, evidence) => {
    const roomKey = normalizeRoomId(rawValue);
    const roomId = canonicalRoomId(rawValue);
    out.push({
      roomKey,
      roomId,
      role,
      evidence,
      rawValue: typeof rawValue === "string" ? rawValue.trim() : String(rawValue ?? ""),
    });
  };
  // ① 新代际写入端字段：meta.room_id（TeamHarness start_project）。
  if (asString(metaDoc.room_id)) push(metaDoc.room_id, "project", "meta.room_id");
  // ② 旧代际写入端字段：meta.project_room_id（manager create-project.sh /
  //    manage-state.sh 写；服务读面只认 room_id，故历史项目房间读不出来）。
  if (asString(metaDoc.project_room_id)) {
    push(metaDoc.project_room_id, "project", "meta.project_room_id");
  }
  // ③ 任务房：meta.tasks[].room_id / meta.loop.tasks[].room_id（TaskMeta 同款
  //    写入端字段；task_id 必须存在才算可归属）。
  const taskLists = [];
  if (Array.isArray(metaDoc.tasks)) taskLists.push(["meta.tasks", metaDoc.tasks]);
  if (metaDoc.loop && Array.isArray(metaDoc.loop.tasks)) {
    taskLists.push(["meta.loop.tasks", metaDoc.loop.tasks]);
  }
  for (const [label, list] of taskLists) {
    for (const task of list) {
      if (!task || typeof task !== "object") continue;
      const taskId = asString(task.task_id);
      if (!taskId) continue;
      if (!asString(task.room_id)) continue;
      push(task.room_id, "task", `${label}[].room_id`);
    }
  }
  return out;
}

/** 服务读面 /projects/{id}/rooms 的房间列表 → 归一 id 集合。 */
function roomsResponseIds(roomsResponse) {
  const rooms = roomsResponse && Array.isArray(roomsResponse.rooms)
    ? roomsResponse.rooms
    : [];
  const ids = [];
  for (const room of rooms) {
    const key = normalizeRoomId(room && typeof room === "object" ? room.room_id : "");
    if (key) ids.push(key);
  }
  return ids;
}

/** 构建回填计划。
 *
 * 输入：
 *  projects       [{ project_uid|project_id, project_key, owner_team_id|team_id, name|title }]
 *  metaDocs       { [projectId]: metaDocument }   GET /projects/{id}/meta
 *  roomsByProject { [projectId]: roomsResponse }  GET /projects/{id}/rooms
 *
 * 输出（稳定排序，可直接进审计 JSON）：
 *  bindings / alreadyAttributed / conflicts / refused / rejected /
 *  projectsScanned / projectsWithEvidence / projectsWithoutEvidence
 */
export function buildPlan({ projects = [], metaDocs = {}, roomsByProject = {} } = {}) {
  const projectIds = [];
  const seenProject = new Set();
  for (const project of projects) {
    const pid = projectIdOf(project);
    if (!pid || seenProject.has(pid)) continue;
    seenProject.add(pid);
    projectIds.push(pid);
  }
  // 已归属索引：roomKey -> projectId（服务读面返回即视为已归属）。
  const attributedBy = new Map();
  for (const pid of projectIds) {
    for (const key of roomsResponseIds(roomsByProject[pid])) {
      if (!attributedBy.has(key)) attributedBy.set(key, pid);
    }
  }

  const rejected = [];
  const claimsByRoom = new Map(); // key -> [{projectId, role, evidence, roomId}]
  const projectsWithEvidence = new Set();
  for (const pid of projectIds) {
    const candidates = collectProjectCandidates(metaDocs[pid]);
    if (candidates.length === 0) continue;
    projectsWithEvidence.add(pid);
    for (const candidate of candidates) {
      if (!candidate.roomId || !candidate.roomKey) {
        rejected.push({
          projectId: pid,
          field: candidate.evidence,
          value: candidate.rawValue,
          reason: "invalid-matrix-room-id",
        });
        continue;
      }
      const list = claimsByRoom.get(candidate.roomKey) || [];
      list.push({
        projectId: pid,
        roomId: candidate.roomId,
        role: candidate.role,
        evidence: candidate.evidence,
      });
      claimsByRoom.set(candidate.roomKey, list);
    }
  }

  const bindings = [];
  const alreadyAttributed = [];
  const conflicts = [];
  const refused = [];
  for (const roomKey of Array.from(claimsByRoom.keys()).sort()) {
    const claims = claimsByRoom.get(roomKey);
    const projectSet = new Set(claims.map((c) => c.projectId));
    if (projectSet.size > 1) {
      // 同一房间被多个项目声明 → 不猜，全部拒绝绑定，交人工裁决。
      conflicts.push({
        roomId: claims[0].roomId,
        reason: "claimed-by-multiple-projects",
        claims: claims
          .map((c) => ({ projectId: c.projectId, role: c.role, evidence: c.evidence }))
          .sort((a, b) => a.projectId.localeCompare(b.projectId)),
      });
      continue;
    }
    const projectId = claims[0].projectId;
    // 角色去重并保持优先级：project > task（一个房间只发一条绑定）。
    const role = claims.some((c) => c.role === "project") ? "project" : "task";
    const evidence = Array.from(new Set(claims.map((c) => c.evidence))).sort();
    const boundTo = attributedBy.get(roomKey);
    if (boundTo) {
      if (boundTo === projectId) {
        alreadyAttributed.push({
          projectId,
          roomId: claims[0].roomId,
          evidence,
          reason: "already-attributed",
        });
      } else {
        // 永不改绑：room_id 是绑定表主键，409 语义 = 不 last-wins。
        refused.push({
          projectId,
          roomId: claims[0].roomId,
          boundProjectId: boundTo,
          evidence,
          reason: "bound-to-another-project",
        });
      }
      continue;
    }
    bindings.push({
      projectId,
      roomId: claims[0].roomId,
      role,
      isPrimary: false,
      evidence,
    });
  }

  bindings.sort(
    (a, b) => a.projectId.localeCompare(b.projectId) || a.roomId.localeCompare(b.roomId),
  );
  alreadyAttributed.sort(
    (a, b) => a.projectId.localeCompare(b.projectId) || a.roomId.localeCompare(b.roomId),
  );
  refused.sort(
    (a, b) => a.projectId.localeCompare(b.projectId) || a.roomId.localeCompare(b.roomId),
  );
  const projectsWithoutEvidence = projectIds.filter((pid) => !projectsWithEvidence.has(pid));
  return {
    bindings,
    alreadyAttributed,
    conflicts,
    refused,
    rejected,
    projectsScanned: projectIds.length,
    projectsWithEvidence: Array.from(projectsWithEvidence).sort(),
    projectsWithoutEvidence,
  };
}

/** 单条绑定的 PUT body（服务端 putProjectRoom 契约）。 */
export function bindingBody(binding) {
  return { room_id: binding.roomId, role: binding.role, is_primary: false };
}

/** 计划摘要（CLI/审计用）。 */
export function summarizePlan(plan) {
  const bind = Array.isArray(plan && plan.bindings) ? plan.bindings.length : 0;
  return {
    projectsScanned: plan.projectsScanned,
    toBind: bind,
    alreadyAttributed: plan.alreadyAttributed.length,
    conflicts: plan.conflicts.length,
    refused: plan.refused.length,
    rejected: plan.rejected.length,
  };
}

/** 执行计划（apply）。dryRun=true 时零网络写。
 *  putBinding: async (binding) => ({status, body})；409 = 已绑定（幂等成功）。
 *  不抛：逐条收集 failures（网络/5xx），供 CLI 决定 exit code。 */
export async function applyPlan(plan, putBinding, { dryRun = true } = {}) {
  const result = { dryRun, applied: [], duplicates: [], failed: [] };
  if (dryRun) return result;
  for (const binding of plan.bindings) {
    let response;
    try {
      response = await putBinding(binding);
    } catch (err) {
      result.failed.push({
        projectId: binding.projectId,
        roomId: binding.roomId,
        status: 0,
        error: err && err.message ? err.message : String(err),
      });
      continue;
    }
    const status = response && typeof response.status === "number" ? response.status : 0;
    if (status === 201 || status === 200) {
      result.applied.push({ projectId: binding.projectId, roomId: binding.roomId, status });
    } else if (status === 409) {
      // room_id 主键 / uk_project_primary：已绑定 = 幂等语义，不算失败。
      result.duplicates.push({ projectId: binding.projectId, roomId: binding.roomId, status });
    } else {
      result.failed.push({
        projectId: binding.projectId,
        roomId: binding.roomId,
        status,
        error: response && response.body ? JSON.stringify(response.body).slice(0, 500) : "",
      });
    }
  }
  return result;
}
