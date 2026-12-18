// P0-B item3 — 新建任务向导纯函数单测（node --test；Node 24 原生类型擦除）。
// 运行：cd frontend && node --test tests/new-task-wizard.test.mts
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  WIZARD_DESC_MAX,
  WIZARD_TITLE_MAX,
  buildIntakeText,
  buildProjectBody,
  classifyProjectCreateError,
  dmNameTemplate,
  initialDraft,
  mergeProjectRooms,
  newProjectKey,
  projectRoomFor,
  scopeWizardTargets,
  resolveRegisteredIntakeRoom,
  validateStep,
} from "../src/lib/newTaskWizard.ts";

const targets = [
  { key: "t1-l", label: "Alice (Leader)", team: "Alpha", mxid: "@a:hs" },
  { key: "mgr", label: "Ops Manager", mxid: "@m:hs", crossTeam: true },
];
const projects = [
  { key: "p1", title: "Proj1", roomId: "!r1:hs" },
  { key: "p2", title: "Proj2", sourceRoomId: "!r2:hs" },
  { key: "p3", title: "NoRoom" },
];
const ctx = { targets, existingProjects: projects };

test("initialDraft：mode 透传、字段空", () => {
  assert.deepEqual(initialDraft(), {
    mode: "new-project",
    targetKey: "",
    existingKey: "",
    title: "",
    description: "",
  });
  assert.equal(initialDraft("existing-project").mode, "existing-project");
});

test("validateStep step1：新群模式必选目标", () => {
  assert.deepEqual(validateStep(1, initialDraft(), ctx), ["请选择团队/Leader/Manager 入口"]);
  assert.deepEqual(validateStep(1, { ...initialDraft(), targetKey: "t1-l" }, ctx), []);
});

test("validateStep step1：既有模式必选项目且项目须有房间", () => {
  const d = initialDraft("existing-project");
  assert.deepEqual(validateStep(1, d, ctx), ["请选择一个既有项目"]);
  assert.deepEqual(validateStep(1, { ...d, existingKey: "p3" }, ctx), ["所选项目无关联房间（无法发送需求）"]);
  assert.deepEqual(validateStep(1, { ...d, existingKey: "p1" }, ctx), []);
  assert.deepEqual(validateStep(1, { ...d, existingKey: "p2" }, ctx), []);
});

test("validateStep step2：标题/描述必填与上限", () => {
  const d = initialDraft();
  assert.deepEqual(validateStep(2, d, ctx), ["请输入任务标题", "请输入需求描述"]);
  assert.deepEqual(
    validateStep(2, { ...d, title: "t".repeat(WIZARD_TITLE_MAX + 1) }, ctx),
    ["标题超过上限（100 字）", "请输入需求描述"],
  );
  assert.deepEqual(
    validateStep(2, { ...d, description: "d".repeat(WIZARD_DESC_MAX + 1) }, ctx),
    ["请输入任务标题", "描述超过上限（2000 字）"],
  );
  assert.deepEqual(validateStep(2, { ...d, title: "T", description: "D" }, ctx), []);
  assert.deepEqual(validateStep(3, d, ctx), []);
});

test("projectRoomFor：room_id 优先、source_room_id 兜底（trim）", () => {
  assert.equal(projectRoomFor({ key: "x", title: "x", roomId: " !a ", sourceRoomId: "!b" }), "!a");
  assert.equal(projectRoomFor({ key: "x", title: "x", roomId: "  ", sourceRoomId: "!b" }), "!b");
  assert.equal(projectRoomFor({ key: "x", title: "x" }), "");
});

// mergeProjectRooms：service 代列表行（projectView）不带房间字段，房间数据
// 来自专用 rooms 端点（fetchProjectRooms）——组件拉取列表后并行解析写回行
// 字段；行上已有字段（旧 controller 代）优先不被覆盖。
test("mergeProjectRooms：kind=project→roomId / kind=source→sourceRoomId", () => {
  assert.deepEqual(
    mergeProjectRooms({ key: "p1", title: "P1" }, [
      { room_id: "!src:hs", kind: "source" },
      { room_id: "!proj:hs", kind: "project" },
    ]),
    { key: "p1", title: "P1", roomId: "!proj:hs", sourceRoomId: "!src:hs" },
  );
});

test("mergeProjectRooms：行字段已有（旧 controller 代）优先、不被覆盖", () => {
  const p = { key: "p2", title: "P2", roomId: "!legacy:hs", sourceRoomId: "!legacy-src:hs" };
  assert.deepEqual(
    mergeProjectRooms(p, [{ room_id: "!proj2:hs", kind: "project" }]),
    { key: "p2", title: "P2", roomId: "!legacy:hs", sourceRoomId: "!legacy-src:hs" },
  );
});

test("mergeProjectRooms：kind=task 非 intake 目标不写入", () => {
  assert.deepEqual(
    mergeProjectRooms({ key: "p3", title: "P3" }, [{ room_id: "!task:hs", kind: "task" }]),
    { key: "p3", title: "P3" },
  );
});

test("mergeProjectRooms：null/空列表/空白 room_id 的边界", () => {
  const p4 = { key: "p4", title: "P4" };
  assert.equal(mergeProjectRooms(p4, null), p4);
  assert.equal(mergeProjectRooms(p4, []), p4);
  assert.deepEqual(
    mergeProjectRooms({ key: "p5", title: "P5" }, [
      { room_id: "   ", kind: "project" },
      { room_id: "!ok:hs", kind: "source" },
    ]),
    { key: "p5", title: "P5", sourceRoomId: "!ok:hs" },
  );
});

test("mergeProjectRooms：补全行与 projectRoomFor 联动通过房间校验", () => {
  const merged = mergeProjectRooms({ key: "p6", title: "P6" }, [{ room_id: "!s6:hs", kind: "source" }]);
  assert.equal(projectRoomFor(merged), "!s6:hs");
  const noRoom = mergeProjectRooms({ key: "p7", title: "P7" }, [{ room_id: "!t7:hs", kind: "task" }]);
  assert.equal(projectRoomFor(noRoom), "");
});

test("dmNameTemplate：带/不带 team", () => {
  assert.deepEqual(dmNameTemplate(targets[0]), {
    key: "私聊 · {team} · {name}",
    params: { team: "Alpha", name: "Alice (Leader)" },
  });
  assert.deepEqual(dmNameTemplate(targets[1]), { key: "私聊 · {name}", params: { name: "Ops Manager" } });
});

test("buildProjectBody：双契约 body（controller 时代 + service 字段并存）", () => {
  const body = buildProjectBody({ ...initialDraft(), title: " T " }, "!room:hs", "@me:hs", "Alpha");
  assert.deepEqual(
    Object.fromEntries(Object.entries(body).filter(([k]) => k !== "project_key")),
    {
      title: "T",
      source: "workbench-wizard",
      requester: "@me:hs",
      team_id: "Alpha",
      name: "T",
      owner_scope: "team",
      owner_team_id: "Alpha",
      source_room_id: "!room:hs",
    },
  );
  // project_key = service Store.CreateProject 必填（无服务端生成路径）；
  // 格式 proj-<epoch秒>-<4位hex>，随机后缀保证同秒不撞键。
  assert.match(String(body.project_key), /^proj-\d+-[0-9a-f]{4}$/);
  // 后缀 = 4 位 hex（随机空间 65536）：样本量越大越可能自然撞键（生日问题），
  // 因此用小样本 + 容错断言验证「随机后缀生效」，避免把概率碰撞误判成缺陷。
  const keys = new Set<string>();
  for (let i = 0; i < 50; i++) {
    keys.add(String(buildProjectBody({ ...initialDraft(), title: "T" }, "!r:hs", "@me:hs").project_key));
  }
  assert.ok(keys.size >= 49, "50 次同秒生成键应基本互异（容忍生日碰撞）");
  const noTeam = buildProjectBody({ ...initialDraft(), title: "T" }, "!r:hs", "@me:hs");
  assert.equal("team_id" in noTeam, false);
  assert.equal("owner_team_id" in noTeam, false);
  assert.equal(noTeam.owner_scope, "team");
  const blankTeam = buildProjectBody({ ...initialDraft(), title: "T" }, "!r:hs", "@me:hs", "  ");
  assert.equal("team_id" in blankTeam, false);
  assert.equal("owner_team_id" in blankTeam, false);
});

test("newProjectKey：确定性 now 参数 → epoch 秒段可预测", () => {
  const k = newProjectKey(1700000000000);
  assert.match(k, /^proj-1700000000-[0-9a-f]{4}$/);
});

test("buildIntakeText：行结构（头 + 标题/需求/团队入口 [+项目][+期望][+发起人]）", () => {
  const L = { header: "【发起任务】", title: "标题", requirement: "需求", team: "团队", entry: "入口", expected: "期望", requester: "发起人", project: "项目", crossTeam: "跨团队" };
  const txt = buildIntakeText(
    { ...initialDraft(), title: "T1", description: "D1", expected: "E1" },
    { target: targets[0], mode: "new-project", requester: "@me:hs" },
    L,
  );
  const nl = String.fromCharCode(10);
  assert.deepEqual(txt.split(nl), [
    "【发起任务】",
    "",
    "【标题】T1",
    "【需求】D1",
    "【团队】Alpha / 入口: Alice (Leader)",
    "【期望】E1",
    "【发起人】@me:hs",
  ]);
  const txt2 = buildIntakeText(
    { ...initialDraft(), title: "T2", description: "D2" },
    { target: targets[1], mode: "existing-project", projectTitle: "Proj1" },
    L,
  );
  assert.deepEqual(txt2.split(nl), [
    "【发起任务】",
    "",
    "【标题】T2",
    "【需求】D2",
    "【团队】跨团队 / 入口: Ops Manager",
    "【项目】Proj1",
  ]);
});

test("classifyProjectCreateError：404/409/403/4xx/其他", () => {
  assert.equal(classifyProjectCreateError(404), "项目创建端点不可用（controller 未部署 /api/v1/projects）");
  assert.equal(classifyProjectCreateError(409), "项目已存在（id 冲突）");
  assert.equal(classifyProjectCreateError(403), "无该团队访问权限（项目创建被拒）");
  assert.equal(classifyProjectCreateError(422), "项目创建参数校验失败");
  assert.equal(classifyProjectCreateError(500), "项目创建失败");
});

// beta9.29 ACL 级别感知（用户指令「L1/L2 只能选择自己有的团队」）：
// L1 = authorizer.go RoleAdmin/RoleManager → full access（accessibleTeams 恒空
// 但可选全量）；L2 = RoleHuman 按 Human.spec.accessibleTeams 收窄，空 = []。
test("scopeWizardTargets：L1 = 全量（accessibleTeams 空/undefined 都不裁剪）", () => {
  assert.deepEqual(scopeWizardTargets(targets, [], true), targets);
  assert.deepEqual(scopeWizardTargets(targets, undefined, true), targets);
  assert.deepEqual(scopeWizardTargets([], ["Alpha"], true), []);
});

test("scopeWizardTargets：L2 有团队 = 只保留该团队 + 跨团队入口恒保留", () => {
  const out = scopeWizardTargets(targets, ["Alpha"], false);
  assert.deepEqual(out.map((t) => t.key), ["t1-l", "mgr"]);
});

test("scopeWizardTargets：L2 无团队 = []（写面 requireSameTeam 必 403，诚实空态）", () => {
  assert.deepEqual(scopeWizardTargets(targets, [], false), []);
  assert.deepEqual(scopeWizardTargets(targets, undefined, false), []);
});

test("scopeWizardTargets：L2 别的团队/无团队字段目标——别的团队隐藏、无团队目标保留", () => {
  const extra = [
    { key: "x1", label: "X", team: "Beta", mxid: "@x:hs" },
    { key: "x2", label: "Y", mxid: "@y:hs" },
    { key: "x3", label: "Ops", mxid: "@o:hs", crossTeam: true },
  ];
  assert.deepEqual(
    scopeWizardTargets(extra, ["Alpha"], false).map((t) => t.key),
    ["x2", "x3"],
  );
  assert.deepEqual(scopeWizardTargets(extra, ["Beta"], false).map((t) => t.key), ["x1", "x2", "x3"]);
});

test("resolveRegisteredIntakeRoom：L1 + 注册房间（! 前缀）→ 注册房间 ID", () => {
  const tgt = { key: "t1-l", label: "Alice (Leader)", team: "Alpha", mxid: "@a:hs", leaderDmRoomId: "!8tX2q5iV5WBuCSlOWx" };
  assert.equal(resolveRegisteredIntakeRoom(tgt, true), "!8tX2q5iV5WBuCSlOWx");
});

test("resolveRegisteredIntakeRoom：L1 + 缺省/空/畸形房间 → \"\"（回落 openDm 旧路径）", () => {
  const base = { key: "t", label: "L", team: "Alpha", mxid: "@a:hs" };
  assert.equal(resolveRegisteredIntakeRoom(base, true), "");
  assert.equal(resolveRegisteredIntakeRoom({ ...base, leaderDmRoomId: "" }, true), "");
  assert.equal(resolveRegisteredIntakeRoom({ ...base, leaderDmRoomId: "not-a-room" }, true), "");
  assert.equal(resolveRegisteredIntakeRoom({ ...base, leaderDmRoomId: "  " }, true), "");
});

test("resolveRegisteredIntakeRoom：L2 恒 \"\"（openDm chat 派发语义，零回归）", () => {
  const tgt = { key: "t", label: "L", team: "Alpha", mxid: "@a:hs", leaderDmRoomId: "!8tX2q5iV5WBuCSlOWx" };
  assert.equal(resolveRegisteredIntakeRoom(tgt, false), "");
});

test("resolveRegisteredIntakeRoom：房间 ID 带空白 → trim 后仍命中", () => {
  const tgt = { key: "t", label: "L", team: "Alpha", mxid: "@a:hs", leaderDmRoomId: "  !r:hs  " };
  assert.equal(resolveRegisteredIntakeRoom(tgt, true), "!r:hs");
});
