// P0-B item3 — 新建任务向导纯函数（三步：项目/房间选择 → 描述 → 确认）。
// 纪律：本文件零 UI、零 i18n（错误信息 = 字典键字面量，组件层 tr 翻译）；
// 全部导出纯函数可 node --test 直跑（tests/new-task-wizard.test.mts）。
//
// room_id 强关联（lead 任务 + 计划 §7 用户拍板）：
//   新群（DM）↔ 项目 = 先 openDm 拿 room_id → POST /api/v1/projects 带
//   source_room_id=<room_id>（CreateProject 唯一 create 入口房间字段，
//   project_handler.go:4795；projectMeta.room_id 由 taskflow 分配后写，
//   create 阶段不可得——前端不做 TASK: id 命名，不猜 room_id）。

/** 向导模式：新建项目（建群强关联）/ 加入既有项目（房间已存在）。 */
export type WizardMode = "new-project" | "existing-project";

export type WizardStep = 1 | 2 | 3;

/** 目标（团队 Leader / Manager 跨团队入口）——与 HomePage NewTaskTarget 同形。 */
export interface WizardTarget {
  key: string;
  label: string;
  team?: string;
  mxid: string;
  crossTeam?: boolean;
  /** Registered Leader↔Admin DM room ID（controller team.Status.
   * LeaderDMRoomID，teams/structure tree 行透传）。New-project 模式下
   * L1（team-admin 面）用它作 intake 房间：controller task-create 守卫
   * （task_create.go resolve() L253）要求 TeamLeader 的 source room ==
   * 注册 LeaderDMRoomID，ad-hoc DM 房间结构上无法注册 task（403
   * "task source or Leader route unavailable"）。缺省/空 = 团队未
   * provision（回落 openDm 旧路径）。Manager 跨团队入口恒无此字段。 */
  leaderDmRoomId?: string;
}

/** 既有项目（fetchProjectSummaries 行；房间字段双轨：room_id 优先、
 * source_room_id 兜底——CreateProject 只写 source_room_id，taskflow
 * 分配后才有 room_id）。 */
export interface WizardExistingProject {
  key: string; // project_id
  title: string;
  teamId?: string;
  roomId?: string;
  sourceRoomId?: string;
  status?: string;
}

/** 向导草稿（受控 state 全量镜像；步骤校验只读草稿+上下文）。 */
export interface WizardDraft {
  mode: WizardMode;
  /** 目标 key（step1 必填）。 */
  targetKey: string;
  /** 既有项目 key（existing 模式 step1 必填）。 */
  existingKey: string;
  /** 任务标题（step2 必填，≤TITLE_MAX）。 */
  title: string;
  /** 需求描述（step2 必填 1..DESC_MAX）。 */
  description: string;
  /** 期望完成（选填，自由文本）。 */
  expected?: string;
}

export const WIZARD_TITLE_MAX = 100;
export const WIZARD_DESC_MAX = 2000;

/**
 * beta9.29 向导目标 ACL 收窄（级别感知纯函数）——权限事实核对：
 * - L1（authorizer.go L132-134 `case RoleAdmin, RoleManager: return nil //
 *   full access`）= 设计内绕过团队 ACL，Controller 返回的 accessibleTeams
 *   恒空，但可选全量 → 原样返回 targets；
 * - L2（RoleHuman）= list 按 caller.Teams 过滤 + 写面 requireSameTeam，
 *   caller.Teams 来自 Human.spec.accessibleTeams（omitempty，仅 L2 会填）→
 *   只保留 accessibleTeams 内团队；跨团队 Manager 入口（crossTeam）恒保留
 *  （其 DM/派发走 manager 自己的平台身份）；
 * - L2 且 accessibleTeams 为空 = 任何团队写操作必 403 → 返回空数组，UI 给
 *   诚实空态（不列表里必然失败的入口）。
 */
export function scopeWizardTargets(
  targets: WizardTarget[],
  accessibleTeams: string[] | undefined,
  isL1: boolean,
): WizardTarget[] {
  if (isL1) return targets;
  if (!accessibleTeams || accessibleTeams.length === 0) return [];
  return targets.filter(
    (x) => x.crossTeam || !x.team || accessibleTeams.indexOf(x.team) >= 0,
  );
}

export function initialDraft(mode: WizardMode = "new-project"): WizardDraft {
  return {
    mode,
    targetKey: "",
    existingKey: "",
    title: "",
    description: "",
  };
}

export interface WizardStepCtx {
  targets: WizardTarget[];
  existingProjects: WizardExistingProject[];
}

/** 步骤校验：返回错误字典键数组（空 = 可下一步）。
 * step1：新群模式选目标；既有模式选项目且项目必须有可用房间。
 * step2：标题必填 ≤100；描述必填 1..2000。
 * step3：确认页（无独立校验——预览自 step1/2 数据）。 */
export function validateStep(
  step: WizardStep,
  draft: WizardDraft,
  ctx: WizardStepCtx,
): string[] {
  if (step === 1) {
    if (draft.mode === "new-project") {
      const tgt = ctx.targets.find((x) => x.key === draft.targetKey);
      if (!tgt) return ["请选择团队/Leader/Manager 入口"];
      return [];
    }
    const p = ctx.existingProjects.find((x) => x.key === draft.existingKey);
    if (!p) return ["请选择一个既有项目"];
    if (!projectRoomFor(p)) return ["所选项目无关联房间（无法发送需求）"];
    return [];
  }
  if (step === 2) {
    const errs: string[] = [];
    const title = draft.title.trim();
    const desc = draft.description.trim();
    if (!title) errs.push("请输入任务标题");
    else if (title.length > WIZARD_TITLE_MAX)
      errs.push("标题超过上限（100 字）");
    if (!desc) errs.push("请输入需求描述");
    else if (desc.length > WIZARD_DESC_MAX)
      errs.push("描述超过上限（2000 字）");
    return errs;
  }
  return [];
}

/** 既有项目房间解析：room_id 优先（taskflow 已分配），source_room_id 兜底。 */
export function projectRoomFor(p: WizardExistingProject): string {
  return (p.roomId || "").trim() || (p.sourceRoomId || "").trim();
}

/** 既有项目行房间字段补全（11-25 根因修复：service 代列表行 projectView 为轻量
 * 投影、不带房间字段——agentteams-service handler_projects.go projectView
 * 8 字段；房间数据由专用端点 GET /projects/{uid}/rooms 提供，workbench 侧
 * fetchProjectRooms 即该端点的取数函数）。kind=project → roomId（优先，
 * taskflow 分配的协作房间，旧 room_id 语义），kind=source → sourceRoomId
 * （兜底，origin 房间 = 旧 source_room_id 语义）；kind=task 为逐任务讨论
 * 房间、非 intake 目标，不写入。行上已有字段（旧 controller 代列表行直接
 * 携带 room_id/source_room_id）优先、不被覆盖 → 两代栈同一路径。 */
export function mergeProjectRooms(
  p: WizardExistingProject,
  rooms: Array<{ room_id: string; kind: string }> | null | undefined,
): WizardExistingProject {
  if (!rooms || rooms.length === 0) return p;
  let roomId = (p.roomId || "").trim();
  let sourceRoomId = (p.sourceRoomId || "").trim();
  for (const r of rooms) {
    const id = typeof r.room_id === "string" ? r.room_id.trim() : "";
    if (!id) continue;
    if (r.kind === "project" && !roomId) roomId = id;
    else if (r.kind === "source" && !sourceRoomId) sourceRoomId = id;
  }
  if (roomId === (p.roomId || "").trim() && sourceRoomId === (p.sourceRoomId || "").trim()) {
    return p; // 无变化 → 原引用（不产生多余拷贝）
  }
  return {
    ...p,
    ...(roomId ? { roomId } : {}),
    ...(sourceRoomId ? { sourceRoomId } : {}),
  };
}

/** DM 房间显示名模板（后端建房写入 m.room.name）——
 * 私聊 · {team} · {name}（无 team 只带 name）。返回 [模板键, 参数]，
 * 组件层 tr 渲染（纯函数不碰 i18n）。 */
export function dmNameTemplate(tgt: WizardTarget): {
  key: string;
  params?: { team: string; name: string } | { name: string };
} {
  return tgt.team
    ? { key: "私聊 · {team} · {name}", params: { team: tgt.team, name: tgt.label } }
    : { key: "私聊 · {name}", params: { name: tgt.label } };
}

/** intake 房间解析（New-project 模式，Leader target）：
 * controller task-create 守卫（task_create.go resolve() L253）要求
 * TeamLeader 的 task source room == team.Status.LeaderDMRoomID（注册
 * Leader↔Admin DM）+ source event sender == team admin——ad-hoc DM
 * 房间结构上无法注册 task（403 "task source or Leader route
 * unavailable"）。L1（team-admin 面）且 target 有注册房间 → 返回注册
 * 房间 ID（根因修复路径）；L2 / 未注册 / Manager 入口 → 返回 ""
 * （调用方回落 openDm 旧路径 = chat 派发语义，零回归）。
 * 纯函数（零 UI / 零 i18n / 零异步），node --test 直跑。 */
export function resolveRegisteredIntakeRoom(
  tgt: WizardTarget,
  isL1: boolean,
): string {
  if (!isL1) return "";
  const room = (tgt.leaderDmRoomId || "").trim();
  // Matrix room ID 恒 "!" 前缀——畸形值当缺失处理（诚实降级）。
  return room.startsWith("!") ? room : "";
}

/** service 数据面 project_key 生成：proj-<epoch-秒>-<4位hex>。
 * service Store.CreateProject 对 UID/Key/Name 三者缺一即 400，其中
 * project_key 无服务端生成路径（仅 UID 缺省由 service NewID），必须由
 * 调用方提供；格式对齐 service 面既有行惯例（slug-时间戳），随机后缀
 * 保证同秒同名不撞键（撞键 = INSERT 唯一约束失败 = 创建不可重试）。 */
export function newProjectKey(now: number = Date.now()): string {
  const ts = Math.floor(now / 1000);
  let rand = "";
  for (let i = 0; i < 4; i++) {
    rand += "0123456789abcdef".charAt(Math.floor(Math.random() * 16));
  }
  return "proj-" + ts + "-" + rand;
}

/** 项目创建体（POST /api/v1/projects）——双契约 body：一份请求体同时携带
 * 「旧 controller 本地 CreateProject」与「service 数据面契约」两代字段，
 * 两代栈各取所需（Go json unmarshal 忽略未知字段，互不干扰）：
 * - title/source/requester/team_id = controller 时代契约（无 service 的
 *   旧栈本地处理，source_room_id 写入 projectMeta；project_key 为未知
 *   字段被忽略，旧栈键值由其自身生成）；
 * - project_key/name/owner_scope/owner_team_id = service 契约（cutover
 *   栈经 gateway 透传至 service /internal/v1/projects；project_key 与
 *   name 为必填——缺键或缺名 = HTTP 400 "uid, key and name are
 *   required"；uid 缺省由 service 生成，owner_scope 缺省 "team"）；
 * - source_room_id = 两代契约共有的新群↔项目唯一 create 阶段强关联字段
 *   （service 侧落 projects.origin_room_id，provenance-only）。
 * 向导不消费 201 响应体（只看成败），两代响应 shape 差异无影响。 */
export function buildProjectBody(
  draft: WizardDraft,
  roomId: string,
  requester: string,
  teamId?: string,
  now: number = Date.now(),
): Record<string, unknown> {
  const title = draft.title.trim();
  const team = (teamId || "").trim();
  return {
    // controller 时代契约
    title,
    source: "workbench-wizard",
    requester,
    ...(team ? { team_id: team } : {}),
    // service 数据面契约（1.2.8-1.2.9+ cutover 栈）
    project_key: newProjectKey(now),
    name: title,
    owner_scope: "team",
    ...(team ? { owner_team_id: team } : {}),
    source_room_id: roomId,
  };
}

/** intake 消息模板（发进房间的第一条；组件层传已翻译 label）。
 * 结构：【发起任务】+ 标题/需求/团队/入口/期望/发起人 逐行。 */
export interface IntakeLabels {
  header: string; // "【发起任务】"
  title: string;
  requirement: string;
  team: string;
  entry: string;
  expected: string;
  requester: string;
  /** 既有项目模式的项目行标签。 */
  project: string;
  /** 新建项目模式的项目 uid 行标签。 */
  projectId: string;
  /** 任务注册要求行标签（Leader 必须先 agt task create 再执行）。 */
  register: string;
  /** 无 team 目标（跨团队 Manager 入口）的团队位标签。 */
  crossTeam: string;
}

export function buildIntakeText(
  draft: WizardDraft,
  ctx: {
    target: WizardTarget;
    mode: WizardMode;
    projectTitle?: string;
    /** 新建项目模式：createProject 返回的 project_uid，供 Leader 建 task 时带 project_id。 */
    projectId?: string;
    requester?: string;
  },
  L: IntakeLabels,
): string {
  const lines: string[] = [L.header, ""];
  lines.push("【" + L.title + "】" + draft.title.trim());
  lines.push("【" + L.requirement + "】" + draft.description.trim());
  lines.push(
    "【" + L.team + "】" + (ctx.target.team ? ctx.target.team : L.crossTeam) + " / " + L.entry + ": " + ctx.target.label,
  );
  if (ctx.mode === "existing-project" && ctx.projectTitle) {
    lines.push("【" + L.project + "】" + ctx.projectTitle);
  }
  if (ctx.mode === "new-project" && ctx.projectId) {
    lines.push("【" + L.projectId + "】" + ctx.projectId);
    const leader = ctx.target.mxid.replace(/^@/, "").split(":")[0];
    lines.push(
      "【" + L.register + "】先执行 agt task create --title \"" +
        draft.title.trim() +
        "\" --leader " +
        leader +
        " --project-id " +
        ctx.projectId +
        " --spec \"见本群原始需求\" 注册任务，再开始执行；完成后回复 task id。",
    );
  }
  if (draft.expected && draft.expected.trim()) {
    lines.push("【" + L.expected + "】" + draft.expected.trim());
  }
  if (ctx.requester) {
    lines.push("【" + L.requester + "】" + ctx.requester);
  }
  return lines.join("\n");
}

/** 创建项目失败分类（向导错误面）：404=端点未部署（旧 controller）/
 * 409=项目 id 已存在 / 403=团队不可访问 / 4xx=参数校验 / 其他。
 * 返回字典键（组件层 tr 渲染 + 附原始 message）。 */
export function classifyProjectCreateError(status: number): string {
  if (status === 404) return "项目创建端点不可用（controller 未部署 /api/v1/projects）";
  if (status === 409) return "项目已存在（id 冲突）";
  if (status === 403) return "无该团队访问权限（项目创建被拒）";
  if (status >= 400 && status < 500) return "项目创建参数校验失败";
  return "项目创建失败";
}
