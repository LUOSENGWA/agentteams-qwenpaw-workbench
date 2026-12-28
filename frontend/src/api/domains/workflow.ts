// 工作流域（/projects-workflow、/workflow/events、controller /api/v1/projects/*）：DAG/事件/摘要/项目控制。

import { getCachedRooms, httpErrorDetail, httpErrorStatus, recordConsistencyRead, requestJson, requestJsonConditional, requestJsonFull } from "../shared";
import { translate } from "../../i18n";
import {
  cachedRequest,
  invalidateTags,
  NOT_MODIFIED,
  conditionalValue,
} from "../../requestCache";

export interface WorkflowNode {
  id?: string;
  subagent?: string;
  task?: string;
  dependsOn?: string[];
  name?: string;
  status?: string;
  [k: string]: unknown;
}

/** Controller workflowInterrupt（上游已合并）：paused 项目带
 * action_request {action:'resume'} + config.allow_accept → 渲染恢复按钮。 */
export interface WorkflowInterrupt {
  id: string;
  value: string;
  action_request?: { action: string; args?: Record<string, unknown> };
  config?: {
    allow_ignore?: boolean;
    allow_respond?: boolean;
    allow_edit?: boolean;
    allow_accept?: boolean;
  };
  description?: string;
}

/** 任务状态转换审计单条（task meta history 数组，TeamHarness 转换引擎写入）。
 * 形状对齐 controller taskTransition（#1230 巡检契约）。 */
interface TaskTransition {
  ts: string;
  from?: string;
  to: string;
  action: string;
  actor?: string;
  note?: string;
  seq?: number;
}

/** 任务级明细（controller taskDetail，?includeTasks=true 的 tasks_detail 条目）。
 * #1230 任务巡检数据面：spec/摘要/验收/产物/转换审计。 */
export interface TaskDetail {
  task_id: string;
  project_id?: string;
  /** 任务房（TaskMeta room_id；controller taskDetail.room_id，omitempty）。 */
  room_id?: string;
  status?: string;
  spec_path?: string;
  assigned_to?: string;
  /** 任务标题（WorkflowTaskDetail.title 同字段——task/v1 面携带；
   * beta9.10 起声明：planning 态 tasks_detail 回退合成看板行取标题用）。 */
  title?: string;
  summary?: string;
  result_status?: string;
  deliverables?: unknown[];
  result_path?: string;
  cancel_reason?: string;
  submission_id?: string;
  history?: TaskTransition[];
  /** ===== beta9.48 T1：服务域任务行合并字段（mergeServiceTaskRows 注入，全可选） ===== */
  /** 父任务 id（execution→main 任务；任务→任务依赖边正源）。 */
  main_task_id?: string;
  /** 真实任务依赖（服务域 task_dependencies；被依赖的 task id 列表）。 */
  depends_on?: string[];
  /** 任务类型（main | execution，服务域行字段）。 */
  task_kind?: string;
  /** 创建者（服务域 creator_id；责任 Agent 来源之一）。 */
  creator_id?: string;
  /** 任务规格正文（服务域 metadata_json.spec；节点详情区）。 */
  spec?: string;
  /** 租约截止（服务域 lease_until；assigned + 已过期 = 卡住标记）。 */
  lease_until?: string;
  /** beta9.49：任务房显示名（权威 /rooms 端点 title；join 命中才有）。
   * room_id 仍存 Matrix 原始房间 id（寻址/比较正源），title 仅展示。 */
  room_title?: string;
}

export interface WorkflowEvent {
  runId: string;
  title: string;
  status: string;
  summary?: string;
  coordinator?: string;
  subagents?: unknown[];
  steps?: unknown[];
  nodes?: WorkflowNode[];
  /** 计划类型（workflowResponse.plan_type：dag/loop/""；replan 仅 dag）。
 * 声明（此前运行时已透传、类型未写——replan 门控需要）。 */
  plan_type?: string;
  /** 模板绑定（service getWorkflow 透出：template_id/template_version；
   * 未绑模板时缺省）。 */
  templateId?: string;
  templateVersion?: number;
  /** 人工干预中断（paused 项目在此暴露 resume 动作）。 */
  interrupts?: WorkflowInterrupt[];
  pause_reason?: string;
  /** loop 计划（plan_type=loop 项目的迭代进度/停止条件/任务图）。 */
  loop?: {
    goal?: string;
    stop_condition?: string;
    iteration_template?: string;
    current_iteration?: number;
    max_iterations?: number;
    status?: string;
    tasks?: Array<{
      task_id?: string;
      title?: string;
      assigned_to?: string;
      depends_on?: string[];
      status?: string;
    }>;
    history?: unknown[];
  };
  /** 项目群房间（controller workflowResponse.project_room_id = meta room_id；
   * 旧 Controller 不透出 → 缺。注意 room_id 字段是 source_room_id=发起房，两者不同）。 */
  projectRoomId?: string;
  /** 工作流模板钉子（GET /workflows/{uid} 的 template_id/template_version；
   * 聚合 _build_task_v1_workflow 透传；无钉子 → undefined，模板版本面板
   * 据此决定开关渲染）。 */
  templateId?: string;
  templateVersion?: number;
  room_id: string;
  room_name: string;
  sender: string;
  ts: number;
  /** 团队 id（正源列表条目 team_id；跨团队重名项目寻址 /events /history
 * 等裸 id 端点时 ?team= 的必填键——不带 = 409 ambiguous，同 workflow 契约）。 */
  team_id?: string;
  /** 项目来源（controller workflowResponse.source = meta.json source，omitempty；
  * 创建入口自由文本：Manager / matrix / qq / cron / subagent…）。：
  * 项目分组用它派生固定来源分组（QwenPaw 会话 cron/subagents 分组等价物）。
  * 缺省 = 来源未知——不猜，手动分组权威。 */
  source?: string;
  /** 任务级明细（正源 tasks_detail，#1230 巡检数据面；steps 的强类型副本——
 * steps 保留 unknown[] 兼容既有消费方（卡片降级轨），新代码用 taskDetails）。 */
  taskDetails?: TaskDetail[];
}

/** 转换引擎事件流单事件（Controller projectEvent，#1233 已合上游 main）。 */
export interface ProjectTransitionEvent {
  ts: string;
  task_id: string;
  from: string;
  to: string;
  actor?: string;
  action: string;
  note?: string;
  /** 写入端持久化单调序号（事件身份；legacy 无 seq 条目缺省）。 */
  seq?: number;
}

export interface ProjectSignalEvent {
  event_id: string;
  task_id: string;
  loop_id: string | null;
  event_type: string; // SIG-DECISION / SIG-VERDICT / SIG-MISMATCH / SIG-COMPLETE / ...
  is_signal: boolean;
  source_event: { origin: string; request_id: string | null };
  ref: string;
  fingerprint: string;
  iteration_index: number | null;
  payload: Record<string, unknown>;
  occurred_at: string;
}

export async function fetchProjectSignalEvents(
  projectId: string,
  teamId?: string,
  opts?: { limit?: number; cursor?: string },
): Promise<{
  events: ProjectSignalEvent[];
  nextCursor?: string;
  cursorExpired: boolean;
} | null> {
  const want = opts?.limit && opts.limit > 0 ? opts.limit : 10;
  const pageSize = opts?.cursor ? want : 199;
  const params: string[] = [];
  if (teamId) params.push(`team=${encodeURIComponent(teamId)}`);
  params.push(`limit=${pageSize}`);
  if (opts?.cursor) params.push(`cursor=${encodeURIComponent(opts.cursor)}`);
  const q = params.length ? `?${params.join("&")}` : "";
  try {
    const raw = (await requestJson(
      `/agentteams-proxy/controller/api/v1/projects/${encodeURIComponent(projectId)}/signal-events${q}`,
    )) as Record<string, unknown>;
    const all = (Array.isArray(raw.events) ? raw.events : []) as ProjectSignalEvent[];
    const meaningful = all.filter(
      (e) => !(e.event_type === "SIG-TASK" && (e.payload as Record<string, unknown> | undefined)?.action === "meta_commit"),
    );
    const events = opts?.cursor ? meaningful : meaningful.slice(-want).reverse();
    return {
      events,
      nextCursor:
        typeof raw.next_cursor === "string" && raw.next_cursor
          ? raw.next_cursor
          : undefined,
      cursorExpired: raw.cursor_expired === true,
    };
  } catch (e) {
    if (httpErrorStatus(e) === 404) return null;
    throw e;
  }
}

/** 任务状态转换事件流（Controller GET /api/v1/projects/{id}/events，#1233）。
 * 游标分页：limit 1..200（默认 50），next_cursor 不透明；
 * cursor_expired=true → 游标锚点已被截断/失效，调用方必须弃游标从头取。
 * 事件按时间升序（页1=最旧）。跨团队重名项目必须带 teamId（裸 id 409，
 * 与 fetchWorkflowProjects 同契约）。
 * 返回 null = Controller 未部署该端点（404）→ UI 诚实占位，不当错误。 */
export async function fetchProjectTransitionEvents(
  projectId: string,
  teamId?: string,
  opts?: { limit?: number; cursor?: string },
): Promise<{
  events: ProjectTransitionEvent[];
  nextCursor?: string;
  cursorExpired: boolean;
} | null> {
  const want = opts?.limit && opts.limit > 0 ? opts.limit : 20;
  // The feed is ascending; one large page then keep the newest `want` events
  // so the drawer timeline shows recent transitions instead of the oldest page.
  const pageSize = opts?.cursor ? want : Math.min(Math.max(want, 199), 199);
  const params: string[] = [];
  if (teamId) params.push(`team=${encodeURIComponent(teamId)}`);
  params.push(`limit=${pageSize}`);
  if (opts?.cursor) params.push(`cursor=${encodeURIComponent(opts.cursor)}`);
  const q = params.length ? `?${params.join("&")}` : "";
  try {
    const raw = (await requestJson(
      `/agentteams-proxy/controller/api/v1/projects/${encodeURIComponent(projectId)}/events${q}`,
    )) as Record<string, unknown>;
    const all = (Array.isArray(raw.events) ? raw.events : []) as ProjectTransitionEvent[];
    const events = opts?.cursor ? all : all.slice(-want).reverse();
    return {
      events,
      nextCursor:
        !opts?.cursor && typeof raw.next_cursor === "string" && raw.next_cursor
          ? undefined
          : typeof raw.next_cursor === "string" && raw.next_cursor
            ? raw.next_cursor
            : undefined,
      cursorExpired: raw.cursor_expired === true,
    };
  } catch (e) {
    if (httpErrorStatus(e) === 404) return null;
    throw e;
  }
}

/** cachedRequest 包裹（workflow/events，15s）——
 * 已有 force 参数透传（仅 force 一参且不影响结果内容 → key 固定）。 */
export async function fetchWorkflowEvents(
  force = false,
): Promise<{ ok: boolean; events: WorkflowEvent[]; elapsed?: number }> {
  return cachedRequest(
    "workflow/events",
    15000,
    async () =>
      (await requestJson(
        `/agentteams-proxy/workflow/events${force ? "?force=true" : ""}`,
      )) as { ok: boolean; events: WorkflowEvent[]; elapsed?: number },
    { tags: ["workflow"] },
  );
}

/** task/v1 代际项目摘要归一化：新代际条目补旧契约键
 * （project_id ← project_uid / team_id ← owner_team_id / title ← name），
 * 旧代际条目原样透传。规则与连接器 projects_workflow._normalize_project
 * 逐条同构——连接器聚合 payload 与直连 /projects 两路必须同键，否则
 * 下游 workflows 查表键与 ?team= 寻址键漂移（两路各归各的 = 双真源）。 */
export function normalizeProjectSummary(
  p: Record<string, unknown>,
): Record<string, unknown> {
  if (!p || typeof p !== "object" || typeof p.project_uid !== "string" || !p.project_uid)
    return p;
  const out: Record<string, unknown> = { ...p };
  if (!out.project_id) out.project_id = p.project_uid;
  if (!out.team_id && p.owner_team_id) out.team_id = p.owner_team_id;
  if (!out.title && p.name) out.title = p.name;
  return out;
}

/** cachedRequest 包裹（projects/list，30s）——已有
 * force 参数透传；fetchWorkflowProjects/fetchWorkerSpawns 内部无参调用命中
 * 同一 key，多消费者合并为一次回源。 */
export async function fetchProjectSummaries(
  force = false,
): Promise<Record<string, unknown>[]> {
  return cachedRequest("projects/list", 30000, async () => {
    const raw = (await requestJson(
      `/agentteams-proxy/controller/api/v1/projects${force ? "?force=true" : ""}`,
    )) as unknown;
    const list = (Array.isArray(raw)
      ? raw
      : ((raw as { projects?: unknown[] })?.projects || [])) as Record<
      string,
      unknown
    >[];
    // 按 project_id 去重——Controller ListProjects 按 (team, id) 去重
    // （project_handler.go：「two teams may hold the same id... both appear」），
    // 同一 id 在团队目录与全局 shared/projects/ 各有一份 meta.json 时两条都返回
    // （实测存在重复条目）。而
    // workflow/artifact 端点只能裸 id 寻址 → 重复 id 裸调 = 409 ambiguous，
    // 两行指向同一可寻址对象。前端每 id 留一条：优先带 team_id 的记录
    // （它是 ?team= 寻址的有效键）。根因在数据侧重复注册（环境清理 + 上游
    // 候选 PR；本函数只做前端去重兜底）。
    // 新代际（project_uid 面）条目先归一化——去重键与下游寻址键同源
    // （normalizeProjectSummary；旧代际条目不受影响）。
    const byId = new Map<string, Record<string, unknown>>();
    for (const p of list) {
      const np = normalizeProjectSummary(p);
      const pid = String(np.project_id || "");
      if (!pid) continue;
      const cur = byId.get(pid);
      if (!cur) {
        byId.set(pid, np);
        continue;
      }
      if (!String(cur.team_id || "") && String(np.team_id || "")) {
        byId.set(pid, np);
      }
    }
    return Array.from(byId.values());
  }, { tags: ["projects"] });
}

interface WorkflowProjectsResult {
  events: WorkflowEvent[];
  apiOk: boolean;
  failReason?: "auth" | "not_deployed" | "error";
  failDetail?: string;
  // L1 数据面「token 已配置」与否（调用方从 settings domain 的 config 判定，
  // 见 controllerTokenConfigured）——只挂 auth 失败分支：UI 据此区分
  // 「token 被 Controller 拒绝（401/403）」与「token 未配置」，
  // 不再把上游 5xx 故障误报成「token 未配置或无效」。
  tokenConfigured?: boolean;
}

/** L1 数据面「token 已配置」判定——自 WorkbenchPageData 的 hasExplicitCtlToken
 * 提升为共享 helper（单一口径）：config.controller_token 非空 ||
 * controllerTokenSource==="env"（env 变量不落盘，config.controller_token 可为
 * 空但 L1 数据面同样可用）。结构化类型——任何持有 config 的上下文都能用，
 * 不引入 WorkbenchConfig 类型依赖。 */
export function controllerTokenConfigured(
  cfg: {
    controller_token?: string;
    controllerTokenSource?: string;
  } | null | undefined,
): boolean {
  return Boolean(cfg?.controller_token || cfg?.controllerTokenSource === "env");
}

async function loadWorkflowProjectsRaw(
  force = false,
  // 调用方传入「L1 token 已配置」判定（settings domain config）——auth 失败
  // 分支挂上，UI 区分「token 被拒绝」与「token 未配置」。
  tokenConfigured?: boolean,
): Promise<WorkflowProjectsResult> {
  // 改走连接器聚合（1 请求）；装配仍在本地。
  // 聚合端点异常（网络/未部署）→ 回退旧直连路径（loadWorkflowProjectsLegacy）。
  // force → 端点带 ?refresh=1（连接器触发
  // 后台补扫，）；仅手动刷新路径使用。
  try {
    const snap = await fetchProjectsWorkflow(force);
    if (snap.projectsStatus && snap.projectsStatus !== 200) {
      if (snap.projectsStatus === 401 || snap.projectsStatus === 403)
        return {
          events: [],
          apiOk: false,
          failReason: "auth",
          tokenConfigured,
        };
      if (snap.projectsStatus === 404)
        return { events: [], apiOk: false, failReason: "not_deployed" };
      return {
        events: [],
        apiOk: false,
        failReason: "error",
        failDetail: snap.projectsError || undefined,
      };
    }
    const list = snap.projects;
    if (!Array.isArray(list) || list.length === 0)
      return { events: [], apiOk: true };
    const mapped = list.slice(0, 100).map((proj) => {
      // 防御：连接器 payload 已归一化（project_id 恒在）；uid 兜底覆盖
      // 未来直连回退路径未归一化的情形（键域不重叠，两参恒一非空）。
      const pid = String(proj.project_id || proj.project_uid || "");
      if (!pid) return null;
      const wf = snap.workflows[pid];
      if (!wf || typeof wf !== "object") return null; // 单项目失败不拖垮
      return mapProjectWorkflow(proj, wf);
    });
    return {
      events: mapped.filter((e): e is WorkflowEvent => e !== null),
      apiOk: true,
    };
  } catch {
    return loadWorkflowProjectsLegacy(tokenConfigured);
  }
}

/** 旧逐项目直连实现原样保留，仅作兜底
 * （聚合端点异常——网络/未部署——时走这里）。 */
async function loadWorkflowProjectsLegacy(
  tokenConfigured?: boolean,
): Promise<WorkflowProjectsResult> {
  try {
    const list = await fetchProjectSummaries();
    if (list.length === 0) return { events: [], apiOk: true };
    // // 旧版 slice(0, 20) 只拉前 20 个项目的工作流，而列表端点无排序参数
    // （实盘 2026-09-23 = 45 个项目，字母序前 20 全是老项目）→ 新房间绑定的
    // 项目整体缺席 workflowEvents → 聊天 📁 面板与 live overlay 全空。
    // 控制器端点本地可达、单项目 JSON 小 → 全量拉（100 为安全上限）。
    const mapped = await Promise.all(
      list.slice(0, 100).map(async (proj) => {
        const pid = String(proj.project_id || proj.project_uid || "");
        if (!pid) return null;
        try {
          // 带上 ?team= 限定——同一 project_id 可能跨团队重名，
          // 不带 team 时 Controller 回 409（ambiguous across teams），
          // 此前 catch 静默吞掉 → 重名项目从列表整体消失。
          // 列表条目自带 team_id（独立项目 team_id 为空 → 不带参数）。
          const teamQ =
            typeof proj.team_id === "string" && proj.team_id
              ? `&team=${encodeURIComponent(proj.team_id)}`
              : "";
          const wf = (await requestJson(
            `/agentteams-proxy/controller/api/v1/projects/${encodeURIComponent(pid)}/workflow?includeTasks=true${teamQ}`,
          )) as Record<string, unknown>;
          return mapProjectWorkflow(proj, wf);
        } catch {
          return null;
        }
      }),
    );
    return {
      events: mapped.filter((e): e is WorkflowEvent => e !== null),
      apiOk: true,
    };
  } catch (e) {
    // 按真实状态码分类（此前字符串匹配 msg.includes("401")——
    // "HTTP 500: list projects: mc ls ..." 这类上游错误不含 401/403/404
    // 字样，一律落 error 分支，真实原因被通用横幅掩盖）。
    const status = httpErrorStatus(e);
    const detail = httpErrorDetail(e);
    if (status === 401 || status === 403)
      return {
        events: [],
        apiOk: false,
        failReason: "auth",
        tokenConfigured,
      };
    if (status === 404)
      return { events: [], apiOk: false, failReason: "not_deployed" };
    return {
      events: [],
      apiOk: false,
      failReason: "error",
      failDetail: detail || undefined,
    };
  }
}

/** 任务级明细（?includeTasks=true 的 tasks_detail 条目）——字段全集 =
 * 群内项目文件面板（result/spec/deliverables 声明）+ 产物 tab（状态/摘要）
 * 两消费方实际读取的并集。从 Artifacts.tsx 局部
 * interface 提升为共享类型（两面板同源同型）。 */
export interface WorkflowTaskDetail {
  task_id: string;
  status?: string;
  assigned_to?: string;
  result_status?: string;
  summary?: string;
  deliverables?: string[];
  result_path?: string;
  spec_path?: string;
  /** 以下为真面字段（旧 /workflow tasks_detail 本就携带、task/v1 面
   * 全量携带，此前接口未声明）：取消原因 / 任务标题 / 所属项目。 */
  cancel_reason?: string;
  title?: string;
  project_id?: string;
  /** 服务域项目可读 key（project_key，owner 内唯一）；project_id 仍是
   * 全局身份（新代际 = project_uid）。两字段并存，消费方按需取用，
   * 不再把 key 与 uid 混成一个值。 */
  project_key?: string;
  room_id?: string;
  main_task_id?: string;
  depends_on?: string[];
  task_kind?: string;
}

/** 单项目 workflow 明细响应（tasks_detail + 时间多源元数据；
 * index signature 保留——旧消费者按 [k: string]: unknown 读取扩展字段）。 */
interface WorkflowDetailResponse {
  tasks_detail?: WorkflowTaskDetail[];
  source_room_id?: string;
  updated_at?: string;
  [k: string]: unknown;
}

/** 单项目 workflow 明细（?includeTasks=true）。群内项目文件面板
 * （ProjectFiles）与产物 tab（Artifacts）共用——
 * 旧版
 * ProjectFiles 挂载即逐项目裸拉且 Drawer 重开全量重拉（零缓存层）；
 * 统一走本函数后 30s TTL 内两面板零重复回源，手动刷新走
 * invalidateTags 显式失效。team 参数同 fetchWorkflowProjects 契约
 * （跨团队重名 project_id 防 409）。 */
function mapServiceTaskDetails(tasks: unknown[] | undefined): WorkflowTaskDetail[] {
  return (Array.isArray(tasks) ? tasks : []).map((t) => {
    const o = (t && typeof t === "object" ? t : {}) as Record<string, unknown>;
    const d: WorkflowTaskDetail = { task_id: String(o.id || "") };
    if (typeof o.status === "string") d.status = o.status;
    if (typeof o.assignee_id === "string") d.assigned_to = o.assignee_id;
    if (typeof o.description === "string") d.summary = o.description;
    if (typeof o.cancel_reason === "string") d.cancel_reason = o.cancel_reason;
    if (typeof o.title === "string") d.title = o.title;
    if (typeof o.project_uid === "string" && o.project_uid) d.project_id = o.project_uid;
    if (typeof o.project_key === "string" && o.project_key) d.project_key = o.project_key;
    if (typeof o.main_task_id === "string" && o.main_task_id) d.main_task_id = o.main_task_id;
    if (Array.isArray(o.depends_on)) {
      d.depends_on = o.depends_on
        .filter((x) => typeof x === "string" && x.trim().length > 0)
        .map((x) => String(x));
    }
    if (typeof o.task_kind === "string") d.task_kind = o.task_kind;
    let meta: Record<string, unknown> = {};
    if (typeof o.metadata_json === "string") {
      try { meta = JSON.parse(o.metadata_json) as Record<string, unknown>; } catch { meta = {}; }
    } else if (o.metadata_json && typeof o.metadata_json === "object") {
      meta = o.metadata_json as Record<string, unknown>;
    }
    const roomId = typeof meta.room_id === "string" ? meta.room_id : typeof o.room_id === "string" ? o.room_id : "";
    if (roomId) d.room_id = roomId;
    return d;
  });
}

/**
 * Fetch every visible task row for one project. The task API is limit-clamped
 * (default 50 / max 200) and may contain more than 200 rows, so callers that
 * need the complete project view must page through it. New Controller/service
 * responses add offset/has_more/effective limit; old responses omit them and
 * stop after the first page so legacy deployments keep the previous behavior.
 */
async function fetchAllTaskRows(projectUid: string): Promise<unknown[]> {
  const out: unknown[] = [];
  const seen = new Set<string>();
  const pageLimit = 200;
  let offset = 0;
  for (let page = 0; page < 500; page++) {
    const raw = (await requestJson(
      `/agentteams-proxy/controller/api/v1/tasks?project_uid=${encodeURIComponent(projectUid)}&include_depends=1&limit=${pageLimit}&offset=${offset}`,
    )) as { tasks?: unknown[]; limit?: unknown; has_more?: unknown };
    const rows = Array.isArray(raw.tasks) ? raw.tasks : [];
    for (const row of rows) {
      const id =
        row && typeof row === "object"
          ? String((row as Record<string, unknown>).id || "")
          : "";
      if (id) {
        if (seen.has(id)) continue;
        seen.add(id);
      }
      out.push(row);
    }
    if (raw.has_more !== true) break;
    const effectiveLimit =
      typeof raw.limit === "number" && Number.isFinite(raw.limit) && raw.limit > 0
        ? raw.limit
        : rows.length > 0
          ? rows.length
          : pageLimit;
    offset += effectiveLimit;
  }
  return out;
}

export async function fetchProjectWorkflow(
  projectId: string,
  teamId?: string,
  opts?: { strong?: boolean },
): Promise<WorkflowDetailResponse> {
  const teamQ = teamId ? `&team=${encodeURIComponent(teamId)}` : "";
  // #1407 写后立即读：?consistency=strong + 同 key force（绕过 TTL/SWR
  // 直取上游并覆盖写缓存）；是否真强一致由响应头 X-Consistency 判定
  // 记入 tracker（上游 ETag 复核通过才带 strong 头，无头=诚实降级）。
  const strongQ = opts?.strong ? `&consistency=strong` : "";
  return cachedRequest(
    `project/wf:${projectId}`,
    30000,
    async () => {
      try {
        const { payload, response } = await requestJsonFull(
          `/agentteams-proxy/controller/api/v1/projects/${encodeURIComponent(projectId)}/workflow?includeTasks=true${strongQ}${teamQ}`,
        );
        recordConsistencyRead(!!opts?.strong, response);
        const detail = payload as WorkflowDetailResponse;
        if (!Array.isArray(detail.tasks_detail) || detail.tasks_detail.length === 0) {
          // The legacy project workflow view predates task/v1 and can return an
          // empty tasks list for a project whose service tasks exist; hydrate
          // from the authoritative task surface instead of showing an empty DAG.
          try {
            const all = await fetchAllTaskRows(projectId);
            const rows = mapServiceTaskDetails(all);
            if (rows.length) return { ...detail, tasks_detail: rows };
          } catch {
            // Keep the workflow payload; the project may genuinely have no tasks.
          }
        }
        return detail;
      } catch (e) {
        // task/v1 代际切流：逐项目 /workflow 子端点不存在（实测 404，
        // 新 Controller 只暴露 /api/v1/tasks 任务面）→ 切任务列表面
        // 本地装配 tasks_detail（与连接器 _build_task_v1_workflow 同构：
        // 新面无 DAG/中断/历史 → 缺省；非 404 错误照常抛出）。
        if (httpErrorStatus(e) !== 404) throw e;
        // WB-REGRESSION D2：/api/v1/tasks 只认 project_uid 过滤参数
        // （?project= 被后端忽略 → 返回全栈 tasks → 项目面板泄漏他项目
        // 任务）；此处 projectId = 项目 id = 新代际即 project_uid。
        return { tasks_detail: mapServiceTaskDetails(await fetchAllTaskRows(projectId)) };
      }
    },
    {
      tags: ["workflow", `project:${projectId}`],
      ...(opts?.strong ? { force: true } : {}),
    },
  );
}

/** 服务域任务行原始形状（GET /api/v1/tasks?project_uid=P 的 tasks[] 条目；
 * 字段集以 LIVE 探针 2026-11-27 实测为准，全部防御性读取）。 */
export interface ServiceTaskRow {
  id: string;
  project_uid?: string;
  /** 项目可读 key（owner 内唯一）；project_uid 才是全局身份。 */
  project_key?: string;
  team_id?: string;
  task_kind?: string;
  title?: string;
  status?: string;
  creator_type?: string;
  creator_id?: string;
  assignee_id?: string;
  description?: string;
  cancel_reason?: string;
  /** execution→main 任务指向（任务→任务依赖边正源）。 */
  main_task_id?: string;
  /** 真实任务依赖（服务域 task_dependencies；被依赖的 task id 列表）。 */
  depends_on?: string[];
  /** 服务域 tasks.origin_room_id（创建路径写入；任务→房间归属直接字段）。 */
  origin_room_id?: string;
  lease_until?: string;
  version?: number;
  created_at?: string;
  updated_at?: string;
  /** metadata_json = JSON 字符串或对象（两代际兼容，防御解析）。 */
  metadata_json?: unknown;
}

/** 项目服务域任务行（30s 缓存；仅选中项目面板级调用——未选项目零请求，
 * beta9.48 T1 双源合并的取数面；与 fetchProjectWorkflow 的 task/v1 回落
 * 同源同端点，此处独立函数 = 面板合并与 404 回落互不干扰）。 */
export async function fetchProjectServiceTasks(
  projectUid: string,
): Promise<ServiceTaskRow[]> {
  const list = await fetchAllTaskRows(projectUid);
  return list
    .filter((t): t is Record<string, unknown> => !!t && typeof t === "object")
    .map((o) => ({
      id: String(o.id || ""),
      ...(typeof o.project_uid === "string" && o.project_uid
        ? { project_uid: o.project_uid }
        : {}),
      ...(typeof o.project_key === "string" && o.project_key
        ? { project_key: o.project_key }
        : {}),
      ...(typeof o.team_id === "string" && o.team_id ? { team_id: o.team_id } : {}),
      ...(typeof o.task_kind === "string" && o.task_kind ? { task_kind: o.task_kind } : {}),
      ...(typeof o.title === "string" && o.title ? { title: o.title } : {}),
      ...(typeof o.status === "string" && o.status ? { status: o.status } : {}),
      ...(typeof o.creator_type === "string" && o.creator_type
        ? { creator_type: o.creator_type }
        : {}),
      ...(typeof o.creator_id === "string" && o.creator_id
        ? { creator_id: o.creator_id }
        : {}),
      ...(typeof o.assignee_id === "string" && o.assignee_id
        ? { assignee_id: o.assignee_id }
        : {}),
      ...(typeof o.description === "string" && o.description
        ? { description: o.description }
        : {}),
      ...(typeof o.cancel_reason === "string" && o.cancel_reason
        ? { cancel_reason: o.cancel_reason }
        : {}),
      ...(typeof o.main_task_id === "string" && o.main_task_id
        ? { main_task_id: o.main_task_id }
        : {}),
      ...(Array.isArray(o.depends_on)
        ? {
            depends_on: o.depends_on
              .filter((x) => typeof x === "string" && x.trim().length > 0)
              .map((x) => String(x)),
          }
        : {}),
      ...(typeof o.origin_room_id === "string" && o.origin_room_id
        ? { origin_room_id: o.origin_room_id }
        : {}),
      ...(typeof o.lease_until === "string" && o.lease_until
        ? { lease_until: o.lease_until }
        : {}),
      ...(typeof o.version === "number" ? { version: o.version } : {}),
      ...(typeof o.created_at === "string" ? { created_at: o.created_at } : {}),
      ...(typeof o.updated_at === "string" ? { updated_at: o.updated_at } : {}),
      ...(o.metadata_json !== undefined ? { metadata_json: o.metadata_json } : {}),
    }))
    .filter((r) => r.id !== "");
}

/** beta9.49：权威任务房绑定（/api/v1/projects/{id}/rooms 响应 kind="task"
 * 条目；task_id = 服务域任务行 id = 服务行 id 同空间，LIVE 交叉验证通过）。
 * room_id = 服务域 tasks.origin_room_id 列（创建路径一次性写入，origin-family
 * 不可变）；任务行也直接携带 origin_room_id（r185 taskView），本端点仍作为
 * 权威绑定覆盖任务行自带值。 */
export interface TaskRoomBinding {
  room_id: string;
  title?: string;
}

/** beta9.49：从服务行 metadata_json 提取任务房（S4 残留文档 fallback 形态），
 * 三源优先级镜像服务域 resolveTaskOriginRoom（handler_projects.go @ 9de5add）：
 * ① meta.room_id（legacy task meta 直接键，16-数据模型 §1.3 形态）
 * ② meta.source_room_id（controller handoff meta document）
 * ③ meta.task_origin.room_id（同文档嵌套形态）。
 * 均缺 = undefined（诚实无标注；任务行的 origin_room_id 和权威 TaskRoomBinding
 * 是优先于本 fallback 的两条读路径）。 */
function extractTaskRoomFromMeta(meta: Record<string, unknown>): string | undefined {
  const direct = meta.room_id;
  if (typeof direct === "string" && direct.trim()) return direct.trim();
  const src = meta.source_room_id;
  if (typeof src === "string" && src.trim()) return src.trim();
  const origin = meta.task_origin;
  if (origin && typeof origin === "object") {
    const nested = (origin as Record<string, unknown>).room_id;
    if (typeof nested === "string" && nested.trim()) return nested.trim();
  }
  return undefined;
}

/** Matrix handle 归一化（MXID → 纯名）："@d41-w2:matrix-local.agentteams.io:18080" → "d41-w2"；
 * 纯名（无 @ 前缀 / 无 domain 段）幂等不变。domain 可带端口（matrix-local.agentteams.io:18080）
 * = 恒按 @ 后**第一个**冒号截断（非最后一个）。LIVE 服务行 metadata_json.assigned_to 两形态并存
 *（主行 = MXID、execution/子任务行 = 纯名，2026-11-27 实测）= 展示层统一纯名。 */
export function normalizeMatrixHandle(value: string): string {
  let v = (value || "").trim();
  if (v.startsWith("@")) v = v.slice(1);
  const idx = v.indexOf(":");
  if (idx > 0) v = v.slice(0, idx);
  return v;
}

/** metadata_json 防御解析（JSON 字符串或对象；非法 = 空对象）。 */
function parseTaskMetadata(meta: unknown): Record<string, unknown> {
  if (meta && typeof meta === "object") return meta as Record<string, unknown>;
  if (typeof meta === "string" && meta.trim()) {
    try {
      const o = JSON.parse(meta) as unknown;
      return o && typeof o === "object" ? (o as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }
  return {};
}

/** beta9.48 T1 双源合并（纯函数，node --test / vitest 直接加载）：
 * 服务域任务行（LIVE 正源）× legacy tasks_detail（/workflow 投影 / task/v1
 * 回落装配）= 服务域优先（Issue A service-first 原则一致）：
 * - 服务行命中既有 TaskDetail（按 task_id）→ 服务行字段覆盖同名冲突字段，
 *   legacy 独有字段（result_status/deliverables/spec_path 等）保留；
 * - 服务行未命中 → 新增条目（d41 旧代际场景 = 全部新增）。
 * 无服务行（空/未取）= 原样返回 legacy（零行为变化）。
 * beta9.49：第三参 taskRooms = 权威任务房绑定（/rooms 端点 kind="task" 条目）。
 * r185 起服务任务行直接携带 origin_room_id。room_id 优先级 =
 * 权威端点绑定 > 任务行 origin_room_id > metadata_json 三源 fallback
 * （extractTaskRoomFromMeta）；皆缺 = 不注入（诚实无标注）。room_title 仅权威
 * 绑定携带（端点 title）。 */
export function mergeServiceTaskRows(
  legacy: TaskDetail[] | undefined,
  rows: ServiceTaskRow[] | undefined,
  taskRooms?: Map<string, TaskRoomBinding>,
): TaskDetail[] {
  const base: TaskDetail[] = (legacy || []).map((td) => ({ ...td }));
  const list = rows || [];
  if (list.length === 0) return base;
  const byId = new Map<string, TaskDetail>();
  base.forEach((td) => {
    if (td.task_id) byId.set(td.task_id, td);
  });
  for (const row of list) {
    const meta = parseTaskMetadata(row.metadata_json);
    const histRaw = meta.history;
    const history: TaskDetail["history"] = Array.isArray(histRaw)
      ? (histRaw as TaskDetail["history"])
      : undefined;
    // beta9.49：权威绑定优先；缺权威时退回 metadata_json 三源 fallback。
    const authRoom = taskRooms ? taskRooms.get(row.id) : undefined;
    const originRoom =
      typeof row.origin_room_id === "string" && row.origin_room_id.trim()
        ? row.origin_room_id.trim()
        : undefined;
    const roomId = authRoom
      ? authRoom.room_id
      : originRoom || extractTaskRoomFromMeta(meta);
    const roomTitle =
      authRoom && typeof authRoom.title === "string" && authRoom.title.trim()
        ? authRoom.title.trim()
        : undefined;
    const specText = typeof meta.spec === "string" ? meta.spec : undefined;
    // 执行人身份回退（契约缺口 G1，LIVE 2026-11-27 实测）：服务行顶层 assignee_id 不存在，
    // 真实指派在 metadata_json.assigned_to（主行 = MXID 形态、execution/子任务行 = 纯名形态）
    // → 顶层缺时回退 metadata_json + MXID→纯名归一（展示层统一纯名）。
    // 顶层值存在（legacy 形态）= 原样保留，零行为变化。
    const metaAssigned =
      typeof meta.assigned_to === "string" && meta.assigned_to.trim()
        ? meta.assigned_to
        : undefined;
    const assignedTo =
      row.assignee_id ||
      (metaAssigned ? normalizeMatrixHandle(metaAssigned) : undefined);
    const merged: TaskDetail = {
      task_id: row.id,
      ...(row.project_uid ? { project_id: row.project_uid } : {}),
      ...(row.project_key ? { project_key: row.project_key } : {}),
      ...(row.title ? { title: row.title } : {}),
      ...(row.status ? { status: row.status } : {}),
      ...(assignedTo ? { assigned_to: assignedTo } : {}),
      ...(row.creator_id ? { creator_id: row.creator_id } : {}),
      ...(row.description ? { summary: row.description } : {}),
      ...(row.cancel_reason ? { cancel_reason: row.cancel_reason } : {}),
      ...(row.task_kind ? { task_kind: row.task_kind } : {}),
      ...(row.main_task_id ? { main_task_id: row.main_task_id } : {}),
      ...(row.depends_on ? { depends_on: row.depends_on } : {}),
      ...(row.lease_until ? { lease_until: row.lease_until } : {}),
      ...(roomId ? { room_id: roomId } : {}),
      ...(roomTitle ? { room_title: roomTitle } : {}),
      ...(specText ? { spec: specText } : {}),
      ...(history ? { history } : {}),
    };
    const existing = byId.get(row.id);
    if (existing) {
      // 服务域优先：服务行实有字段覆盖；legacy 独有字段保留（Object.assign
      // 前以 legacy 为底再写入服务值 = 冲突取服务域）。缺失字段不抹除。
      for (const [k, v] of Object.entries(merged)) {
        if (v !== undefined) (existing as unknown as Record<string, unknown>)[k] = v;
      }
    } else {
      base.push(merged);
      byId.set(row.id, merged);
    }
  }
  return base;
}

/** 对外缓存包装（workflow/projects，30s）。
 * force=true → opts.force 绕过 30s 读缓存
 * （手动刷新必穿透）+ fetcher 带 ?refresh=1 触发连接器后台补扫；
 * 无参调用 = 原行为（30s 缓存 + 在飞去重，调用者不变）。 */
export async function fetchWorkflowProjects(
  force = false,
  // opts.tokenConfigured = 调用方「L1 token 已配置」判定——仅挂 auth 失败
  // 分支（loadWorkflowProjectsRaw 内使用）；无参调用 = 原行为。
  opts?: { tokenConfigured?: boolean },
): Promise<WorkflowProjectsResult> {
  return cachedRequest(
    "workflow/projects",
    30000,
    () => loadWorkflowProjectsRaw(force, opts?.tokenConfigured),
    { force, tags: ["projects"] },
  );
}

/** 项目+工作流取数聚合（连接器侧缓存/
 * 后台刷；前端 1 请求取原始件，装配仍在本地）。
 * force=true → 带 ?refresh=1，
 * 连接器无视 TTL 触发后台补扫（仍零等待返回当前快照，响应字段不变）。
 * 批次 4：前端 30s cachedRequest（projects-workflow）+ 条件再验证
 * （减请求；force → ?refresh=1 同时绕过前端缓存与后端缓存层）。
 * 内部消费方：loadWorkflowProjectsRaw（工作流板取数正源）。 */
async function fetchProjectsWorkflow(
  force = false,
): Promise<{
  projects: Record<string, unknown>[];
  workflows: Record<string, Record<string, unknown>>;
  projectsStatus: number;
  projectsError: string;
}> {
  type PW = {
    projects: Record<string, unknown>[];
    workflows: Record<string, Record<string, unknown>>;
    projectsStatus: number;
    projectsError: string;
  };
  return cachedRequest(
    "projects-workflow",
    30_000,
    async (etag?: string) => {
      const { payload, response } = await requestJsonConditional(
        `/agentteams-proxy/projects-workflow${force ? "?refresh=1" : ""}`,
        etag,
      );
      if (payload === NOT_MODIFIED) return NOT_MODIFIED;
      return conditionalValue(
        payload as PW,
        response?.headers.get("etag") ?? null,
      );
    },
    { force, tags: ["projects"] },
  );
}

/** T-59：直拉单个项目工作流实例的模板钉子
 * （GET /api/v1/workflows/{uid}，gateway 转发 service getWorkflow）。
 * 聚合快照已透传钉子（_build_task_v1_workflow），此为面板兜底直取
 * （聚合过期/钉子缺失时用）。失败/无钉子 → null（不抛，不拖垮面板）。 */
export async function fetchWorkflowTemplatePin(
  projectUid: string,
): Promise<{ templateId: string; templateVersion: number } | null> {
  if (!projectUid) return null;
  try {
    const raw = (await requestJson(
      `/agentteams-proxy/controller/api/v1/workflows/${encodeURIComponent(projectUid)}`,
    )) as Record<string, unknown>;
    if (
      typeof raw.template_id === "string" &&
      raw.template_id &&
      typeof raw.template_version === "number" &&
      raw.template_version > 0
    ) {
      return { templateId: raw.template_id, templateVersion: raw.template_version };
    }
    return null;
  } catch {
    return null;
  }
}

// // fetchWorkflowMermaid（13.21 引入）与 MermaidDagView 一并退役——
// 两图同结构、快照非交互，自绘 DAG 保留（交互）且撤 mermaid 内联依赖
// 主包 −5.1MB。上游 `?format=mermaid` 端点仍在（#1230），插件不再消费。

/** RFC3339（controller updated_at）→ epoch ms；缺省/非法 → 0（fmtTime(0) 渲染空）。 */
function isoToMs(v: unknown): number {
  if (typeof v !== "string" || !v) return 0;
  const t = Date.parse(v);
  return Number.isNaN(t) ? 0 : t;
}

// 项目↔房间关联判定（B3 关联判定，13.16 三源 → 阶段 1 权威化）：
// 判定实现搬至 lib/projectRooms.ts（纯函数，node --test 可单测）。
// 阶段 1 重构：第 5 参 authoritativeIds = 写端房间 id 集合（project_room_id /
// source_room_id / tasks_detail[].room_id，见 lib）→ 严格匹配；无权威数据
// （null）→ 跑旧三源名称启发式（fallback 轨，非权威判定）。
// 此处再导出——既有消费方（./api barrel）导入路径不变。
export {
  roomMatchesProject,
  authoritativeRoomIds,
  deriveProjectRooms,
  normalizeRoomId,
  sameRoomId,
  type ProjectRoomRef,
  type ProjectRoomSource,
} from "../../lib/projectRooms";

function mapProjectWorkflow(
  proj: Record<string, unknown>,
  wf: Record<string, unknown>,
): WorkflowEvent {
  const rawNodes = (Array.isArray(wf.nodes) ? wf.nodes : []) as Record<
    string,
    unknown
  >[];
  const depOf = new Map<string, string[]>();
  for (const e of Array.isArray(wf.edges) ? wf.edges : []) {
    const edge = e as Record<string, unknown>;
    const target = String(edge.target || "");
    const source = String(edge.source || "");
    if (!target || !source) continue;
    if (!depOf.has(target)) depOf.set(target, []);
    depOf.get(target)!.push(source);
  }
  const nodes: WorkflowNode[] = rawNodes.map((n) => ({
    id: String(n.id || ""),
    name: String(n.name || ""),
    status: String(n.status || ""),
    subagent: n.assignee ? String(n.assignee) : undefined,
    dependsOn: depOf.get(String(n.id || "")) || [],
  }));
  const rawInterrupts = (Array.isArray(wf.interrupts) ? wf.interrupts : []) as Record<
    string,
    unknown
  >[];
  const interrupts: WorkflowInterrupt[] = rawInterrupts.map((it) => {
    const ar = (it.action_request ?? {}) as Record<string, unknown>;
    const cfg = (it.config ?? {}) as Record<string, unknown>;
    return {
      id: String(it.id || ""),
      value: String(it.value || ""),
      ...(ar && typeof ar === "object" && ar.action
        ? {
            action_request: {
              action: String(ar.action),
              ...(ar.args && typeof ar.args === "object"
                ? { args: ar.args as Record<string, unknown> }
                : {}),
            },
          }
        : {}),
      ...(cfg && typeof cfg === "object"
        ? {
            config: {
              ...(typeof cfg.allow_ignore === "boolean" ? { allow_ignore: cfg.allow_ignore } : {}),
              ...(typeof cfg.allow_respond === "boolean" ? { allow_respond: cfg.allow_respond } : {}),
              ...(typeof cfg.allow_edit === "boolean" ? { allow_edit: cfg.allow_edit } : {}),
              ...(typeof cfg.allow_accept === "boolean" ? { allow_accept: cfg.allow_accept } : {}),
            },
          }
        : {}),
      ...(typeof it.description === "string"
        ? { description: it.description }
        : {}),
    };
  });
  const wfTitle = typeof wf.title === "string" ? wf.title : "";
  const tplVersion = typeof wf.template_version === "number" && wf.template_version > 0 ? wf.template_version : undefined;
  const rawLoop = (wf.loop ?? {}) as Record<string, unknown>;
  // 项目来源（meta.json source 自由文本；旧代际 workflowResponse.source，
  // omitempty）。列表条目 proj 兜底（个别聚合形态把 source 放项目行）。
  const wfSource = typeof wf.source === "string" ? wf.source.trim() : "";
  const projSource = typeof proj.source === "string" ? proj.source.trim() : "";
  const projectSource = wfSource || projSource;
  return {
    runId: String(proj.project_id || ""),
    title: wfTitle || String(proj.title || translate("未命名任务")),

    status: String(wf.status || proj.status || "unknown"),
    summary: typeof wf.summary === "string" ? wf.summary : "",
    steps: (Array.isArray(wf.tasks_detail) ? wf.tasks_detail : []) as unknown[],
    // #1230 任务巡检：tasks_detail 强类型副本（与 steps 同源；降级轨事件无 tasks_detail → 空）。
    taskDetails: (Array.isArray(wf.tasks_detail) ? wf.tasks_detail : []) as TaskDetail[],
    nodes,
    interrupts,
    pause_reason: typeof wf.pause_reason === "string" ? wf.pause_reason : undefined,
    ...(typeof wf.template_id === "string" && wf.template_id ? { templateId: wf.template_id } : {}),
    ...(tplVersion ? { templateVersion: tplVersion } : {}),
    ...(rawLoop && Object.keys(rawLoop).length > 0
      ? {
          loop: {
            ...(typeof rawLoop.goal === "string" ? { goal: rawLoop.goal } : {}),
            ...(typeof rawLoop.stop_condition === "string"
              ? { stop_condition: rawLoop.stop_condition }
              : {}),
            ...(typeof rawLoop.iteration_template === "string"
              ? { iteration_template: rawLoop.iteration_template }
              : {}),
            ...(typeof rawLoop.current_iteration === "number"
              ? { current_iteration: rawLoop.current_iteration }
              : {}),
            ...(typeof rawLoop.max_iterations === "number"
              ? { max_iterations: rawLoop.max_iterations }
              : {}),
            ...(typeof rawLoop.status === "string"
              ? { status: rawLoop.status }
              : {}),
            ...(Array.isArray(rawLoop.tasks)
              ? {
                  tasks: (rawLoop.tasks as Record<string, unknown>[]).map(
                    (t) => ({
                      ...(typeof t.task_id === "string"
                        ? { task_id: t.task_id }
                        : {}),
                      ...(typeof t.title === "string" ? { title: t.title } : {}),
                      ...(typeof t.assigned_to === "string"
                        ? { assigned_to: t.assigned_to }
                        : {}),
                      ...(Array.isArray(t.depends_on)
                        ? { depends_on: t.depends_on as string[] }
                        : {}),
                      ...(typeof t.status === "string"
                        ? { status: t.status }
                        : {}),
                    }),
                  ),
                }
              : {}),
            ...(Array.isArray(rawLoop.history)
              ? { history: rawLoop.history as unknown[] }
              : {}),
          },
        }
      : {}),
    room_id: typeof wf.source_room_id === "string" ? wf.source_room_id : "",
    // 阶段 1：权威项目群房间（写端字段；旧 Controller 无此键 → undefined）。
    projectRoomId:
      typeof wf.project_room_id === "string" && wf.project_room_id
        ? wf.project_room_id
        : undefined,
    // T-59：模板钉子透传（聚合已带；缺失/空值 → undefined，面板不渲染开关）。
    ...(typeof wf.template_id === "string" && wf.template_id
      ? { templateId: wf.template_id }
      : {}),
    ...(typeof wf.template_version === "number" && wf.template_version > 0
      ? { templateVersion: wf.template_version }
      : {}),
    room_name: "",
    sender: "",
    team_id:
      typeof proj.team_id === "string" && proj.team_id ? proj.team_id : undefined,
    // 项目来源（缺省不落键 = 来源未知；固定来源分组据此分类）。
    ...(projectSource ? { source: projectSource } : {}),
    // 正源映射补全（）：此前 coordinator/ts 从未映射，
    // 协调者/时间列恒空（即使 CreateProject API 建的项目 meta 里有值）。
    // 老项目 meta 无 requester/updated_at（v1.2.2 脚本模板不写）→ 仍为空，
    // 属数据缺字段，非映射 bug。
    coordinator: typeof wf.requester === "string" && wf.requester ? wf.requester : undefined,
    // Recent ordering: workflow meta.updated_at is often absent (only the
    // lifecycle API writes it); fall back to the project row updated_at so
    // the sort key is not zero for every project.
    ts: Math.max(isoToMs(wf.updated_at), isoToMs(proj.updated_at)),
  };
}

/** 项目活动时间多源（用户「显示不了时间」根因修）。
 * 上游 projectSummary（列表端点）6 字段无时间戳（v1.2.3 最新 223ddc2b 实锤，
 * meta.json 有 created_at 但 projectMeta 结构体不暴露——上游 PR「列表补
 * updated_at」合并前插件拿不到真值），时间多源兜底：
 * ① realTs=真实字段（workflow meta.updated_at，omitempty 仅生命周期写 API
 * 写过才有；上游补字段后自动生效）
 * ② 项目房间最后消息（roomsCache 零额外请求——项目群=项目专用房，
 * 最后一条消息≈项目最后活动，覆盖面最广）
 * ③ project_id 内嵌 YYYYMMDD 近似（创建日期；create-project.sh --id 是
 * Manager 自由文本，带日期的 id 才命中）
 * ④ 0（UI 显空，排序垫底） */
export function projectActivityTs(
  realTs: number,
  roomId: string,
  projectId: string,
): number {
  let best = realTs > 0 ? realTs : 0;
  const room = roomId
    ? getCachedRooms()?.rooms?.find((r) => r.room_id === roomId)
    : undefined;
  if (room?.last_ts && room.last_ts > best) best = room.last_ts;
  const m = String(projectId || "").match(/(20\d{6})/);
  if (m) {
    const approx = new Date(
      Number(m[1].slice(0, 4)),
      Number(m[1].slice(4, 6)) - 1,
      Number(m[1].slice(6, 8)),
    ).getTime();
    if (approx > best) best = approx;
  }
  return best;
}

/** 来源房间名富化：用已同步的房间缓存把 room_id → room_name（零额外请求）。
 * 缓存未命中（用户未加入该房间）保持空，UI 回退显示 room_id。
 * 顺带富化 ts（projectActivityTs 多源——此前
 * ts=isoToMs(wf.updated_at) 恒 0，用户「工作流/产物显示不了时间」）。 */
export function enrichWorkflowRoomNames(events: WorkflowEvent[]): WorkflowEvent[] {
  const cache = getCachedRooms();
  const nameById = new Map<string, string>();
  if (cache?.rooms?.length) {
    for (const r of cache.rooms) if (r.room_id && r.name) nameById.set(r.room_id, r.name);
  }
  return events.map((ev) => {
    const cachedName = ev.room_id ? nameById.get(ev.room_id) : undefined;
    const nextName = ev.room_name || cachedName || "";
    const nextTs = projectActivityTs(ev.ts || 0, ev.room_id || "", ev.runId);
    if (nextName === ev.room_name && nextTs === (ev.ts || 0)) return ev;
    return { ...ev, room_name: nextName, ts: nextTs };
  });
}

/** 项目写操作（上游已合并：pause/resume/replan/complete + 任务级 cancel，
 * 走后端 controller 代理）。成功后 Controller 返回刷新后的 workflow JSON。
 * 写面失效策略（16.33）：5 个写成功后统一
 * invalidateTags(["workflow","projects","project:<id>"])——事件流/项目
 * 列表/单项目明细三条读缓存同步失效，不靠 TTL 自然过期。 */

/** 写后立即读（#1407）：生命周期写成功后发起一次 strong workflow 读
 * （force 绕过缓存直取上游并覆盖写回），是否真强一致由 X-Consistency
 * 响应头判定记入 tracker。fire-and-forget——不阻塞写返回值；失败自吞
 * （下一轮常规轮询自愈，读缓存已被 invalidateTags 清掉）。
 * 任务级 cancel 不在此列（单任务状态变更，项目级 workflow 读非必需）。 */
function strongRefreshAfterWrite(projectId: string): void {
  void fetchProjectWorkflow(projectId, undefined, { strong: true }).catch(
    () => {
    },
  );
}

export async function pauseProject(
  projectId: string,
  reason?: string,
): Promise<Record<string, unknown>> {
  const r = (await requestJson(
    `/agentteams-proxy/controller/api/v1/projects/${encodeURIComponent(projectId)}/pause`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ reason: reason ?? "" }),
    },
  )) as Record<string, unknown>;
  invalidateTags(["workflow", "projects", `project:${projectId}`]);
  strongRefreshAfterWrite(projectId);
  return r;
}

export async function resumeProject(
  projectId: string,
): Promise<Record<string, unknown>> {
  const r = (await requestJson(
    `/agentteams-proxy/controller/api/v1/projects/${encodeURIComponent(projectId)}/resume`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({}),
    },
  )) as Record<string, unknown>;
  invalidateTags(["workflow", "projects", `project:${projectId}`]);
  strongRefreshAfterWrite(projectId);
  return r;
}

/** 任务级取消（接按钮）：X-1 task-scope cancel（无 legacy project-scope 两路由、无降级）。
 * POST /api/v1/tasks/{taskId}/cancel —— ROUTES_CUTOVER 下 gateway 透明转发到
 * service R1 cancel action；reason 必填（400），终态任务 409
 *（completed/revision/blocked/cancelled；重复 cancel 幂等收敛）。
 * 成功后 Controller 返回刷新后的 workflow JSON。 */
export async function cancelTask(
  taskId: string,
  reason: string,
): Promise<Record<string, unknown>> {
  const r = (await requestJson(
    `/agentteams-proxy/controller/api/v1/tasks/${encodeURIComponent(taskId)}/cancel`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ reason }),
    },
  )) as Record<string, unknown>;
  // X-1：task-scope cancel 不携带 projectId → 失效到 workflow/projects 全局 tag
  //（跨项目 over-invalidation 安全，下轮常规轮询/强刷新自愈）。
  invalidateTags(["workflow", "projects"]);
  return r;
}


/** Reopen an accepted execution step and its consumers; the server keeps
 * step identities and fences prior execution IDs. Requires Team Leader authz. */
export async function reworkTask(
  taskId: string,
  teamId: string | undefined,
  submissionId: string,
  spec: string,
  note: string,
): Promise<Record<string, unknown>> {
  const team = teamId ? `?team=${encodeURIComponent(teamId)}` : "";
  const r = (await requestJson(
    `/agentteams-proxy/controller/api/v1/tasks/${encodeURIComponent(taskId)}/rework${team}`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ submissionId, spec, note }),
    },
  )) as Record<string, unknown>;
  invalidateTags(["workflow", "projects"]);
  return r;
}

/** 项目级完成（接按钮）：空 body；
 * 已 completed 或有非终态任务（planned/assigned/in_progress/submitted）→ 409。
 * 完成后 Controller 通知团队「✅ 项目 X 已完成」。 */
export async function completeProject(
  projectId: string,
): Promise<Record<string, unknown>> {
  const r = (await requestJson(
    `/agentteams-proxy/controller/api/v1/projects/${encodeURIComponent(projectId)}/complete`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({}),
    },
  )) as Record<string, unknown>;
  invalidateTags(["workflow", "projects", `project:${projectId}`]);
  strongRefreshAfterWrite(projectId);
  return r;
}


/** Replan（接按钮——此前预埋勿删，现已落地）：
 * body {tasks:[{taskId, title?, assignedTo?, dependsOn?, status?}]}——
 * 已存在的 taskId 省略字段继承旧值（status 省略=保留旧状态）；
 * 仅 active 项目 + dag 计划 + 无 in_progress/submitted 任务（否则 409）。 */
export async function replanProject(
  projectId: string,
  tasks: unknown[],
): Promise<Record<string, unknown>> {
  const r = (await requestJson(
    `/agentteams-proxy/controller/api/v1/projects/${encodeURIComponent(projectId)}/replan`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ tasks }),
    },
  )) as Record<string, unknown>;
  invalidateTags(["workflow", "projects", `project:${projectId}`]);
  strongRefreshAfterWrite(projectId);
  return r;
}

/** 创建项目（P0-B item3 向导）。请求体为双契约 body（见
 * lib/newTaskWizard.ts buildProjectBody）：controller 时代字段
 * （title/source/requester/team_id）+ service 数据面字段
 * （name/owner_scope/owner_team_id）并存，两代栈各取所需：
 *   POST /api/v1/projects
 *   - 旧栈（本地 CreateProject）：读 title/team_id，201 →
 *     {project_id, title, status:"active", team_id, plan_type:"dag"}
 *   - cutover 栈（gateway 透传 service /internal/v1/projects）：读
 *     name/owner_team_id/project_key，201 → {project_uid, project_key,
 *     owner_scope, owner_team_id, name, status, version, ...}
 *   400 = 校验（两代字段名不同，缺对应代必填字段即 400）；
 *   409 = 已存在；404 = 团队不可访问。
 * source_room_id = 两代契约共有的新群↔项目唯一 create 阶段强关联字段
 * （room_id 由 taskflow 任务分配后写，前端不预填、不猜；service 侧落
 * projects.origin_room_id，provenance-only）。向导不消费 201 响应体。
 * 错误原样抛出——调用方按 httpErrorStatus 分类展示
 * （classifyProjectCreateError）。 */
export async function createProject(
  body: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const r = (await requestJson("/agentteams-proxy/controller/api/v1/projects", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  })) as Record<string, unknown>;
  invalidateTags(["workflow", "projects"]);
  return r;
}

/** 任务文件清单（GET /api/v1/tasks/{id}/files；Controller 1.2.9+）。
 * 失败/旧 Controller → null（调用方显示「暂无任务文件」）。 */
export interface TaskFileEntry {
  name: string;
  kind?: string;
  version?: string;
  size?: number;
  sha256?: string;
  sensitive?: boolean;
  artifactId?: string;
}

export async function fetchTaskFiles(
  runId: string,
): Promise<TaskFileEntry[] | null> {
  // ?team= 是团队 CR 名（如 deepteam），不是工作流事件里的 team_id（ULID）；
  // 传错会 404 task not found。任务 id 唯一时省略即可（跨团队重名才会 409）。
  try {
    const r = (await requestJson(
      `/agentteams-proxy/controller/api/v1/tasks/${encodeURIComponent(runId)}/files`,
    )) as { files?: TaskFileEntry[] };
    return Array.isArray(r?.files) ? r.files : [];
  } catch {
    return null;
  }
}

/** 任务链路 Trace 摘要（GET /api/v1/tasks/{id}/traces；主任务才有）。
 * 不可用（503 未配置 Langfuse / 400 非主任务 / 旧 Controller）→ null。 */
export interface TaskTracesSummary {
  taskId: string;
  teamId?: string;
  complete?: boolean;
  traces: number;
  evidence: number;
  links: number;
  gaps: string[];
}

export async function fetchTaskTraces(
  runId: string,
): Promise<TaskTracesSummary | null> {
  try {
    const r = (await requestJson(
      `/agentteams-proxy/controller/api/v1/tasks/${encodeURIComponent(runId)}/traces`,
    )) as {
      task_id?: string;
      team_id?: string;
      retrieval_complete?: boolean;
      traces?: unknown[];
      evidence?: unknown[];
      causal_links?: unknown[];
      gaps?: unknown[];
    };
    return {
      taskId: String(r?.task_id || runId),
      teamId: r?.team_id,
      complete: Boolean(r?.retrieval_complete),
      traces: Array.isArray(r?.traces) ? r.traces.length : 0,
      evidence: Array.isArray(r?.evidence) ? r.evidence.length : 0,
      links: Array.isArray(r?.causal_links) ? r.causal_links.length : 0,
      gaps: Array.isArray(r?.gaps) ? r.gaps.map((g) => String(g)) : [],
    };
  } catch {
    return null;
  }
}

/** Create a project and its project-owned Matrix room in the designed order:
 * the plugin backend creates the room (room.meta roomKind=project_room) and
 * then calls the controller/service create API with project_room_id, so the
 * binding is written by the service create transaction. Never pass a DM or a
 * runtime team/worker room as the project room. */
export interface CreateProjectWithRoomInput {
  name: string;
  team?: string;
  project_key?: string;
  source_room_id?: string;
  invite?: string[];
  topic?: string;
}

export interface CreateProjectWithRoomResult {
  project: Record<string, unknown>;
  room_id: string;
  project_key: string;
}

export async function createProjectWithRoom(
  body: CreateProjectWithRoomInput,
): Promise<CreateProjectWithRoomResult> {
  const r = (await requestJson("/agentteams-proxy/projects/create", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  })) as CreateProjectWithRoomResult;
  invalidateTags(["workflow", "projects"]);
  return r;
}

// --- 阶段 1「项目→房间」导航：权威房间列表端点（controller ≥ rooms 分支）---

/** 项目的一个权威关联房间（controller GET /api/v1/projects/{id}/rooms）。
 * kind：project=项目群房（meta room_id）/ source=发起房（meta source_room_id）/
 * task=任务房（TaskMeta room_id；task_id + title 仅任务房携带）。
 * room_id 为原始 Matrix room id（寻址用，勿归一）。 */
export interface ProjectRoomInfo {
  room_id: string;
  kind: "project" | "source" | "task" | "legacy_room" | "legacy_project_room" | "task_origin" | string;
  task_id?: string;
  title?: string;
}

export interface ProjectRoomsResponse {
  project_id: string;
  team_id?: string;
  rooms: ProjectRoomInfo[];
  /** Provenance-only rooms (legacy meta / origin / task origin); explicitly
   * not project rooms. The UI must label them as "来源房". */
  provenance?: ProjectRoomInfo[];
}

/** 项目权威房间列表（只读）。404 = 端点未部署（旧 Controller）→ 返回 null，
 * 调用方用 deriveProjectRooms 从 workflow 快照派生诚实展示（不当错误）；
 * 跨团队重名项目必带 teamId（裸 id = 409 ambiguous，同 /events 契约）。
 * 15s 缓存（tags: projects——projects 刷新时整体失效）。 */
export async function fetchProjectRooms(
  projectId: string,
  teamId?: string,
): Promise<ProjectRoomsResponse | null> {
  const q = teamId ? `?team=${encodeURIComponent(teamId)}` : "";
  return cachedRequest(
    `projectRooms/${encodeURIComponent(projectId)}/${teamId || ""}`,
    15_000,
    async () => {
      try {
        const raw = (await requestJson(
          `/agentteams-proxy/controller/api/v1/projects/${encodeURIComponent(projectId)}/rooms${q}`,
        )) as Record<string, unknown>;
        const rooms = (Array.isArray(raw.rooms) ? raw.rooms : [])
          .map((r) => {
            const o = (typeof r === "object" && r !== null ? r : {}) as Record<
              string,
              unknown
            >;
            return {
              room_id: typeof o.room_id === "string" ? o.room_id : "",
              kind:
                o.kind === "source"
                  ? ("source" as const)
                  : o.kind === "task"
                    ? ("task" as const)
                    : ("project" as const),
              ...(typeof o.task_id === "string" && o.task_id
                ? { task_id: o.task_id }
                : {}),
              ...(typeof o.title === "string" && o.title
                ? { title: o.title }
                : {}),
            };
          })
          .filter((r: { room_id: string }) => r.room_id);
        return {
          project_id:
            typeof raw.project_id === "string" ? raw.project_id : projectId,
          ...(typeof raw.team_id === "string" && raw.team_id
            ? { team_id: raw.team_id }
            : {}),
          rooms,
        } as ProjectRoomsResponse;
      } catch (e) {
        if (httpErrorStatus(e) === 404) return null;
        throw e;
      }
    },
    { tags: ["projects"] },
  );
}


/** 把房间绑定为项目的权威房间（controller PUT /api/v1/projects/{id}/rooms）。
 * 新任务向导在建项目后调用：source_room_id 只是 provenance，project_rooms 才是
 * 项目→房间的事实源；不绑定则项目页为空、任务归属也反查不到项目。
 * 201 = 新建绑定；409 = 房间已绑到别的项目（调用方按警告处理，不阻塞项目创建）。 */
export async function bindProjectRoom(
  projectId: string,
  roomId: string,
  role: "project" | "task" | "review" | "handoff" | "notification" = "project",
  isPrimary = true,
): Promise<void> {
  await requestJson(
    `/agentteams-proxy/controller/api/v1/projects/${encodeURIComponent(projectId)}/rooms`,
    {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        room_id: roomId,
        role,
        is_primary: isPrimary,
        room_kind: role === "project" ? "project_room" : role === "task" ? "task_room" : undefined,
      }),
    },
  );
  invalidateTags(["workflow", "projects", `project:${projectId}`]);
}

/** 任务执行时间线（controller GET /api/v1/tasks/{id}/timeline；work.task_events 读面）。 */
export interface TaskTimelineEvent {
  EventID: string;
  Seq: number;
  Kind: string;
  FromStatus: string;
  ToStatus: string;
  ActorType: string;
  ActorID: string;
  Action: string;
  CreatedAt: string;
}

export async function fetchTaskTimeline(
  taskId: string,
  opts?: { limit?: number },
): Promise<{ events: TaskTimelineEvent[] } | null> {
  const limit = opts?.limit ?? 20;
  try {
    const raw = (await requestJson(
      "\/agentteams-proxy\/controller\/api\/v1\/tasks\/" + encodeURIComponent(taskId) + "\/timeline?limit=" + limit,
    )) as Record<string, unknown>;
    return { events: (Array.isArray(raw.events) ? raw.events : []) as TaskTimelineEvent[] };
  } catch {
    return null;
  }
}

/** 0.5.2-beta9.152：项目子项目树（work.project_nodes，D141 work 权威；
 * controller 代理 GET /api/v1/projects/{id}/nodes）。404 = 端点未部署 → null，
 * 调用方按诚实空态展示；其他错误上抛。节点按 path 有序（父在前）。 */
export interface ProjectNodeInfo {
  node_id: string;
  project_uid: string;
  parent_node_id?: string;
  node_kind: string;
  name: string;
  path: string;
  created_at?: string;
  updated_at?: string;
}

export async function fetchProjectNodes(
  projectId: string,
): Promise<ProjectNodeInfo[] | null> {
  try {
    const raw = (await requestJson(
      `/agentteams-proxy/controller/api/v1/projects/${encodeURIComponent(projectId)}/nodes`,
    )) as Record<string, unknown>;
    const nodes = (Array.isArray(raw.nodes) ? raw.nodes : [])
      .map((n) => {
        const o = (typeof n === "object" && n !== null ? n : {}) as Record<
          string,
          unknown
        >;
        return {
          node_id: typeof o.node_id === "string" ? o.node_id : "",
          project_uid: typeof o.project_uid === "string" ? o.project_uid : "",
          ...(typeof o.parent_node_id === "string" && o.parent_node_id
            ? { parent_node_id: o.parent_node_id }
            : {}),
          node_kind: typeof o.node_kind === "string" ? o.node_kind : "subproject",
          name: typeof o.name === "string" ? o.name : "",
          path: typeof o.path === "string" ? o.path : "",
          ...(typeof o.created_at === "string" ? { created_at: o.created_at } : {}),
          ...(typeof o.updated_at === "string" ? { updated_at: o.updated_at } : {}),
        } as ProjectNodeInfo;
      })
      .filter((n) => n.node_id);
    return nodes;
  } catch (e) {
    if (httpErrorStatus(e) === 404) return null;
    throw e;
  }
}

function mapProjectNode(n: unknown): ProjectNodeInfo {
  const o = (typeof n === "object" && n !== null ? n : {}) as Record<string, unknown>;
  return {
    node_id: typeof o.node_id === "string" ? o.node_id : "",
    project_uid: typeof o.project_uid === "string" ? o.project_uid : "",
    ...(typeof o.parent_node_id === "string" && o.parent_node_id
      ? { parent_node_id: o.parent_node_id }
      : {}),
    node_kind: typeof o.node_kind === "string" ? o.node_kind : "subproject",
    name: typeof o.name === "string" ? o.name : "",
    path: typeof o.path === "string" ? o.path : "",
    ...(typeof o.created_at === "string" ? { created_at: o.created_at } : {}),
    ...(typeof o.updated_at === "string" ? { updated_at: o.updated_at } : {}),
  };
}

/** 创建子项目节点（POST /api/v1/projects/{id}/nodes；parent 省略 = 项目根）。 */
export async function createProjectNode(
  projectId: string,
  body: { name: string; node_kind?: string; parent_node_id?: string },
): Promise<ProjectNodeInfo> {
  const raw = (await requestJson(
    `/agentteams-proxy/controller/api/v1/projects/${encodeURIComponent(projectId)}/nodes`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    },
  )) as Record<string, unknown>;
  const node = mapProjectNode(raw?.node);
  if (!node.node_id) throw new Error("project node create returned no node id");
  return node;
}

/** 删除叶子子项目节点（DELETE /api/v1/projects/{id}/nodes/{nodeId}）。
 * 有子节点时 controller 返回 400（调用方展示错误、不静默成功）。 */
export async function deleteProjectNode(
  projectId: string,
  nodeId: string,
  recursive = false,
): Promise<void> {
  const q = recursive ? "?recursive=1" : "";
  await requestJson(
    `/agentteams-proxy/controller/api/v1/projects/${encodeURIComponent(projectId)}/nodes/${encodeURIComponent(nodeId)}${q}`,
    { method: "DELETE" },
  );
}

/** Accept or request revision against an immutable submission identity. */
export async function submitTaskReview(
  taskId: string,
  teamId: string | undefined,
  submissionId: string,
  note: string,
  accepted: boolean,
): Promise<void> {
  const suffix = accepted ? "accept" : "reject";
  await requestJson(
    `/agentteams-proxy/controller/api/v1/tasks/${encodeURIComponent(taskId)}/${suffix}${
      teamId ? `?team=${encodeURIComponent(teamId)}` : ""
    }`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ submissionId, note }),
    },
  );
  invalidateTags(["workflow", "projects"]);
}

/** 工作流模板版本（T-59）：版本列表/结构差异/恢复草稿。
 * 服务端端点经 controller 网关 /api/v1/templates/... 暴露。 */
export interface TemplateVersionMeta {
  version: number;
  status: string;
  published_at?: string;
}

export interface TemplateNodeChange {
  node_key: string;
  from: unknown;
  to: unknown;
}

export interface TemplateDiff {
  template_id: string;
  from_version: number;
  to_version: number;
  nodes_added: unknown[];
  nodes_removed: unknown[];
  nodes_changed: TemplateNodeChange[];
  edges_added: unknown[];
  edges_removed: unknown[];
  edges_changed: unknown[];
}

/** 模板版本列表（升序）。 */
export async function fetchTemplateVersions(templateId: string): Promise<TemplateVersionMeta[]> {
  const data = (await requestJson(
    `/agentteams-proxy/controller/api/v1/templates/${encodeURIComponent(templateId)}/versions`,
  )) as { versions?: TemplateVersionMeta[] };
  return data.versions || [];
}

/** 结构差异：from 版本 → against 版本。 */
export async function fetchTemplateDiff(
  templateId: string,
  from: number,
  against: number,
): Promise<TemplateDiff> {
  return (await requestJson(
    `/agentteams-proxy/controller/api/v1/templates/${encodeURIComponent(templateId)}/versions/${from}/diff?against=${against}`,
  )) as TemplateDiff;
}

/** 把旧版本定义恢复为新草稿版本（与当前相同则 changed=false）。 */
export async function restoreTemplateDraft(
  templateId: string,
  version: number,
): Promise<{ template_id: string; version: number; changed: boolean }> {
  return (await requestJson(
    `/agentteams-proxy/controller/api/v1/templates/${encodeURIComponent(templateId)}/versions/${version}/restore-draft`,
    { method: "POST" },
  )) as { template_id: string; version: number; changed: boolean };
}
