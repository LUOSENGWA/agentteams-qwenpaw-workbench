// 项目↔房间 权威关联——纯函数（阶段 1「项目→群」导航重构）。
//
// 数据源优先级（全部是写入端字段，非名称推断）：
// ① project_room_id——项目群房间（TeamHarness start_project 写 meta.json room_id；
//    Controller workflowResponse.project_room_id 透出；/rooms 端点 kind="project"）；
// ② source_room_id——发起房间（WorkflowEvent.room_id；kind="source"）；
// ③ tasks_detail[].room_id——任务房（TaskMeta room_id；kind="task"）。
//
// Controller 含 rooms 端点（≥ 本分支）时 GET /api/v1/projects/{id}/rooms 直接返回
// 同一三元组（含任务标题）；端点未部署（404 → null）时前端用 deriveProjectRooms
// 从 workflow 快照派生展示（来源仍是写入端字段，不是名称推断）。名称约定推断
// （Project: <title> / TASK: <id>）已降级为 roomMatchesProject 的 fallback——
// 仅在完全无权威数据时运行（见该函数 authoritativeIds 参数注释）。

/** 单项目房间来源最小形状（WorkflowEvent 与 /rooms 端点响应均结构兼容）。 */
export interface ProjectRoomSource {
  /** ① 项目群房间（wf.project_room_id；旧 Controller 不透出 → 缺）。 */
  projectRoomId?: string;
  /** ② 发起房间（wf.source_room_id = WorkflowEvent.room_id）。 */
  sourceRoomId?: string;
  /** ③ 任务房（tasks_detail[].room_id；逐任务可能缺）。 */
  taskRooms?: Array<{ taskId?: string; roomId?: string; title?: string }>;
  /** 项目标题（仅用于展示）。 */
  title?: string;
}

/** 项目的一个关联房间。roomId 为原始 Matrix room id（与 controller 原文一致、
 *  未归一——直接用于 Matrix 寻址与房间缓存查找）。 */
export interface ProjectRoomRef {
  roomId: string;
  kind: string;
  taskId?: string;
  title?: string;
}

/** 房间 id 比较归一：trim + 去 `matrix:` 前缀（大小写不敏感）。
 *  只用于比较——结果不得落库/寻址（寻址用原始值）。 */
export function normalizeRoomId(roomId: string | null | undefined): string {
  if (!roomId) return "";
  return roomId.trim().replace(/^matrix:/i, "");
}

/** 两个房间 id 是否指向同一房间（归一后比较；空值恒不等）。 */
export function sameRoomId(
  a: string | null | undefined,
  b: string | null | undefined,
): boolean {
  const na = normalizeRoomId(a);
  const nb = normalizeRoomId(b);
  return na !== "" && na === nb;
}

/** 从 workflow 快照派生项目的权威房间列表（优先级 project > source > task；
 *  按归一 id 去重、先到者胜）。controller /rooms 端点（部署后）是同一结果的
 *  超集（多任务标题）；两端序与去重语义一致（Go 侧按 raw id 先到者胜）。 */
export function deriveProjectRooms(src: ProjectRoomSource): ProjectRoomRef[] {
  const out: ProjectRoomRef[] = [];
  const seen = new Set<string>();
  const add = (
    roomId: string | undefined,
    kind: ProjectRoomRef["kind"],
    taskId?: string,
    title?: string,
  ): void => {
    if (typeof roomId !== "string") return;
    const raw = roomId.trim();
    if (!raw) return;
    const key = normalizeRoomId(raw);
    if (!key || seen.has(key)) return;
    seen.add(key);
    const ref: ProjectRoomRef = { roomId: raw, kind };
    if (taskId) ref.taskId = taskId;
    const tt = typeof title === "string" ? title.trim() : "";
    if (tt) ref.title = tt;
    out.push(ref);
  };
  add(src.projectRoomId, "project", undefined, src.title);
  add(src.sourceRoomId, "source", undefined, src.title);
  for (const tr of src.taskRooms ?? []) {
    add(tr.roomId, "task", tr.taskId, tr.title ?? tr.taskId);
  }
  return out;
}

/** 房间名是导航标签：去掉 TASK: / 任务： 与 PROJECT: / 项目： 这类 kind 前缀。
 * 只用于展示，不回写房间名，也不影响 Matrix 寻址。 */
const ROOM_KIND_PREFIX = /^\s*(TASK|任务|PROJECT|项目)\s*[:：]\s*/i;
/** 后端 task room 展示名尾部带短任务 id（`· 5f8968`）；任务标题不可得时也去掉。 */
const TASK_SHORT_SUFFIX = /\s*[·•]\s*[A-Za-z0-9_-]{3,8}\s*$/u;

export function stripRoomKindPrefix(name: string | undefined): string {
  return String(name ?? "").trim().replace(ROOM_KIND_PREFIX, "").trim();
}

/** 房间行的展示名：任务房优先用任务标题；无标题时去前缀/短 id；其他房间去前缀。 */
export function roomDisplayName(
  kind: string | undefined,
  rawName: string | undefined,
  taskTitle?: string,
): string {
  const isTask = kind === "task" || kind === "task_origin" || (kind === undefined && !!taskTitle);
  const title = String(taskTitle ?? "").trim();
  if (isTask && title) return title;
  let s = stripRoomKindPrefix(rawName);
  if (isTask) s = s.replace(TASK_SHORT_SUFFIX, "").trim();
  return s;
}

/** 项目房间 kind 展示分级（归类分级）：项目主群 → 任务房 → 来源房。
 *  project = 项目主群（project_room_id，项目治理房，每项目至多 1 个）；
 *  task = 任务执行房（tasks_detail[].room_id，每任务一房）；
 *  source = 来源房（source_room_id，项目发起的房间，可为讨论群/助手 DM）。
 * 注意：这是**展示分级**，与写端去重优先级（deriveProjectRooms 的
 * project > source > task）不同——任务房是项目日常运转主体，展示上排在
 * 来源房（多为发起即停的讨论房）之前。 */
export const PROJECT_ROOM_KIND_ORDER: ProjectRoomRef["kind"][] = [
  "project",
  "task",
  "source",
];

/** 按 kind 归类分区：按分级序返回非空段（空 kind 跳过；输入无房间 → []）。
 * 段内保持输入顺序（排序归调用方，如 ProjectRoomsColumn 的 roomSort）。
 * 泛型约束仅依赖 kind 字段——对任何统一行源（RoomRow 等）可直接套用。 */
export function partitionProjectRoomsByKind<T extends { kind: ProjectRoomRef["kind"] }>(
  rows: T[],
): Array<{ kind: ProjectRoomRef["kind"]; rooms: T[] }> {
  const buckets = new Map<ProjectRoomRef["kind"], T[]>(
    PROJECT_ROOM_KIND_ORDER.map((kind) => [kind, [] as T[]]),
  );
  for (const row of rows) {
    const bucket = buckets.get(row.kind);
    if (bucket) bucket.push(row);
  }
  return PROJECT_ROOM_KIND_ORDER.filter((kind) => (buckets.get(kind)?.length ?? 0) > 0).map(
    (kind) => ({ kind, rooms: buckets.get(kind)! }),
  );
}

/** 权威房间 id 集合（归一后；供 roomMatchesProject 严格匹配）。
 *  源完全无权威房间数据（旧 Controller / 数据缺失）→ 返回 null（调用方退回
 *  名称启发式，UI 应标「推测」）；有数据（可能为空）→ 返回数组，空 = 写端
 *  说「无关联房间」，严格匹配恒 false。 */
export function authoritativeRoomIds(src: ProjectRoomSource): string[] | null {
  const taskHit = (src.taskRooms ?? []).some(
    (tr) => typeof tr.roomId === "string" && tr.roomId.trim() !== "",
  );
  if (!src.projectRoomId && !src.sourceRoomId && !taskHit) return null;
  return deriveProjectRooms(src).map((r) => normalizeRoomId(r.roomId));
}

/** 项目↔房间关联判定（自 api/domains/workflow.ts 原样搬移——纯函数、
 *  node --test 可单测；签名向后兼容，第 5 参为新增权威参数）：
 *  - authoritativeIds = 数组（可能空）：只按写端房间 id 严格匹配——名称不再
 *    参与判定（改名的房间不会被误关联、也不会丢失关联）。空数组 = 写端说
 *    「无关联房间」→ 恒 false。
 *  - authoritativeIds = undefined/null：无权威数据（旧 Controller 未透出
 *    project_room_id 等字段）→ 跑下方 3 源名称启发式（**fallback 轨，
 *    非权威判定**——UI 可标「推测」）：
 *    ① source_room_id 严格匹配（`matrix:` 前缀归一后比较）；
 *    ② 旧约定项目房：房间名/话题 = `Project: <项目名>`（create-project.sh，
 *       引号容错——兼容手工改名/带引号变体）；
 *    ③ 新约定任务房：房间名 = `TASK：<projectId>`（teamharness
 *       create_task_room，全/半角冒号容错）→ 与 ev.runId（= project_id）
 *       精确相等——房间名内嵌项目 ID，直连正源。
 * 结构化类型：ev 只需 runId/title/room_id 三字段（WorkflowEvent 兼容）。 */
export function roomMatchesProject(
  roomId: string,
  roomName: string | undefined,
  roomTopic: string | undefined,
  ev: { runId?: string; title?: string; room_id?: string },
  authoritativeIds?: string[] | null,
): boolean {
  if (!roomId) return false;
  const norm = (s: string) => s.trim().replace(/^matrix:/i, "");
  if (authoritativeIds) {
    const n = norm(roomId);
    return authoritativeIds.some((id) => id !== "" && id === n);
  }
  const stripQ = (s: string) =>
    s.trim().replace(/^['"“”‘’\s]+|['"“”‘’\s]+$/g, "");
  const src = typeof ev.room_id === "string" ? ev.room_id.trim() : "";
  if (src && norm(src) === norm(roomId)) return true;
  const title = typeof ev.title === "string" ? ev.title.trim() : "";
  const runId = typeof ev.runId === "string" ? ev.runId.trim() : "";
  for (const v of [roomName, roomTopic]) {
    const s = typeof v === "string" ? stripQ(v) : "";
    if (!s) continue;
    if (title && s === `Project: ${title}`.trim()) return true;
    const m = /^TASK[:：]\s*(.+)$/.exec(s);
    if (m) {
      const pid = stripQ(m[1]);
      if (pid && runId && pid === runId) return true;
    }
  }
  return false;
}
