// worker 域 i18n 字典（自 i18n.ts 按域拆分）：Worker 运行时（环境变量/网关探测/运行配置/技能/模型页/LLM 调优）。

export const workerDict: Record<string, { en: string }> = {
  "Matrix 房间会话（会话按房间持久化）": { en: "Matrix room conversations (sessions persist per room)" },
  "该运行时无检查点平面——会话按 Matrix 房间恢复（见「会话」）": { en: "This runtime has no checkpoint plane — sessions resume per Matrix room (see Conversations)" },
  "DSH 角色技能（适配器按角色投影 · 只读）": { en: "DSH role skills (projected per role by the adapter · read-only)" },
"技能（DSH 角色投影 · 只读）": { en: "Skills (DSH role projection · read-only)" },
"DSH 的技能不是配置面：TeamHarness 适配器每 turn 按角色从 plugin.yaml 投影到 runtime/dsh-skills（cordis.patch.yml 的 skill-filesystem 指向该目录）。此处只读展示。": { en: "DSH skills are not a config surface: the TeamHarness adapter projects them per role from plugin.yaml into runtime/dsh-skills every turn (the cordis.patch.yml skill-filesystem plugin points at that directory). Read-only view." },
"读取 Worker 技能失败": { en: "Failed to read worker skills" },
"该 Worker 暂无投影技能": { en: "No projected skills for this worker" },
"技能根": { en: "Skill root" },
  "个人房间（DM）": { en: "Personal room (DM)" },
  "Leader↔Admin DM": { en: "Leader↔Admin DM" },
  "无可用房间": { en: "No room available" },
  "最近 {n} 条": { en: "latest {n}" },
  "读取房间消息失败": { en: "Failed to read room messages" },
  "该房间暂无可见消息": { en: "No visible messages in this room" },
  "Matrix 房间会话（DSH 会话按房间持久化）": { en: "Matrix room conversations (DSH sessions persist per room)" },
  "Headless Matrix 桥运行时（DSH / Pi）按 Matrix 房间持久化会话；Controller 的 /chats 端点仅支持 QwenPaw worker，此处显示房间消息历史。": { en: "Headless Matrix-bridged runtimes (DSH / Pi) persist one session per Matrix room; the Controller /chats endpoint only supports QwenPaw workers, so this shows the room message history." },
  "DSH 无检查点平面——会话按 Matrix 房间恢复（见「会话」）": { en: "DSH has no checkpoint plane — sessions resume per Matrix room (see Conversations)" },
  "审批模式（DSH 权限预设）": { en: "Approval mode (DSH permission preset)" },
"DSH 权限预设（容器 env DSH_PERMISSION_MODE）": { en: "DSH permission preset (container env DSH_PERMISSION_MODE)" },
"DSH 的审批模式 = 权限预设，由容器环境变量 DSH_PERMISSION_MODE 决定；适配器每 turn（含恢复会话）重新应用。": { en: "DSH approval mode is a permission preset driven by the container env DSH_PERMISSION_MODE; the adapter re-applies it every turn (including resumed sessions)." },
"保存会触发容器重建（spec 变更），进行中的任务会被中断；重建后该预设对每一 turn 生效。": { en: "Saving recreates the container (spec change) and interrupts running tasks; the preset applies to every turn afterwards." },
"未设置（DSH 默认）": { en: "Not set (DSH default)" },
"不注入 DSH_PERMISSION_MODE，由镜像/预设表默认值决定": { en: "DSH_PERMISSION_MODE is not injected; the image/preset-table default applies" },
"仅工作区写入；更广的操作需审批（sandbox=workspace-write + approval=ask）": { en: "Workspace writes only; wider actions require approval (sandbox=workspace-write + approval=ask)" },
"完全文件访问，不弹审批（sandbox=danger-full-access + approval=never）": { en: "Full file access without approval prompts (sandbox=danger-full-access + approval=never)" },
"已保存——容器重建后生效（DSH 每 turn 重新应用该预设）": { en: "Saved — effective after container recreation (DSH re-applies the preset every turn)" },
  // 读取 Worker 配置失败 / 重新读取 / 当前值 / 未设置 已由 chat.ts、manage.ts、
  // missing.ts 定义（i18n 门「重」判定），此处不重复。
"自定义环境变量共 {n} 项（整块写回，不改动其它键）": { en: "{n} custom env vars (written back as a whole map; other keys untouched)" },
  // ── Worker MCP 面板（CRD 声明 + worker 自注册合并视图，只读）──
  "Worker MCP": { en: "Worker MCP" },
  "declared": { en: "declared" },
  "self-registered": { en: "self-registered" },
  "enabled": { en: "enabled" },
  "disabled": { en: "disabled" },
  "env": { en: "env" },
  "headers": { en: "headers" },
  "MCP 合并视图：CRD 声明（spec.mcpServers）+ worker 自注册（容器启动时注册进 QwenPaw 的内置插件 MCP）。env/headers 值已脱敏。": {
    en: "MCP merged view: CRD declarations (spec.mcpServers) + worker self-registrations (built-in plugin MCPs registered into QwenPaw at container start). env/headers values are masked.",
  },
  "当前 controller 不支持读取 worker 自注册 MCP（需升级 controller）": {
    en: "The current controller cannot read worker self-registered MCP (controller upgrade required)",
  },
  "未配置 controller 凭据，暂不能读取 worker 自注册 MCP": {
    en: "No controller credential configured; cannot read worker self-registered MCP for now",
  },
  "自注册 MCP 读取失败（{reason}）——仅显示 CRD 声明。": {
    en: "Reading self-registered MCP failed ({reason}) — CRD declarations only.",
  },
  "该 worker 未配置任何 MCP": { en: "No MCP configured for this worker" },
  "（无端点）": { en: "(no endpoint)" },
  "获取失败": { en: "Fetch failed" },
  // ── Worker 插件面板（worker 已装插件列表，只读表格）──
  "Worker 插件": { en: "Worker Plugins" },
  "id": { en: "id" },
  "name": { en: "name" },
  "version": { en: "version" },
  "loaded": { en: "loaded" },
  "未装载": { en: "not loaded" },
  "plugin_type": { en: "plugin_type" },
  "已装 {n} 个 · 已启用 {m} 个": { en: "installed {n} · enabled {m}" },
  "当前 controller 未提供 worker 插件端点（需 controller 版本支持）": {
    en: "The current controller does not provide the worker plugins endpoint (a controller version with this endpoint is required)",
  },
  "未配置 controller 凭据，暂不能读取 worker 插件": {
    en: "No controller credential configured; cannot read worker plugins for now",
  },
  "worker 插件读取失败（{reason}）": {
    en: "Reading worker plugins failed ({reason})",
  },
  "该 worker 未报告任何插件": { en: "No plugins reported by this worker" },
  // ── Worker 包面板（Pi 运行时声明式扩展包模型，双模型 UI 的 Pi 侧）──
  "Worker 包（Pi）": { en: "Worker Packages (Pi)" },
  "source": { en: "source" },
  "来源层": { en: "Origin" },
  "镜像内置": { en: "baked-in" },
  "已安装": { en: "installed" },
  "内置不可移除": { en: "built-in, not removable" },
  // 「移除」键已由 Rubric 段注册（全字典合并去重，不重复注册）。
  "全量更新": { en: "Update all" },
  "安装扩展包？": { en: "Install package?" },
  "将向 worker「{w}」安装来源「{s}」。白名单裁决在 worker 侧（不在白名单 → 403 source_not_allowed）。": {
    en: "Installing source \"{s}\" on worker \"{w}\". The whitelist decision happens worker-side (outside the whitelist → 403 source_not_allowed).",
  },
  "移除扩展包？": { en: "Remove package?" },
  "将从 worker「{w}」移除「{s}」（仅影响声明层，镜像内置层不受影响）。": {
    en: "Removing \"{s}\" from worker \"{w}\" (only the declared layer is affected; the baked-in image layer is untouched).",
  },
  "全量更新扩展包？": { en: "Update all packages?" },
  "将更新 worker「{w}」全部已声明扩展包（离线模式下 worker 侧跳过）。": {
    en: "Updating all declared packages of worker \"{w}\" (skipped worker-side in offline mode).",
  },
  "操作成功": { en: "Operation succeeded" },
  "共 {n} 个 · 声明层 {m} 个": { en: "{n} total · {m} in the declared layer" },
  "当前 controller 未提供 worker 包端点（需 controller 版本支持）": {
    en: "The current controller does not provide the worker packages endpoint (a controller version with this endpoint is required)",
  },
  "未配置 controller 凭据，暂不能读取 worker 包栈": {
    en: "No controller credential configured; cannot read the worker package stack for now",
  },
  "worker 包栈读取失败（{reason}）": {
    en: "Reading the worker package stack failed ({reason})",
  },
  "npm:@scope/pkg、git URL 或本地路径": {
    en: "npm:@scope/pkg, a git URL, or a local path",
  },
  "该 worker 未声明任何扩展包": { en: "No packages declared for this worker" },
  "qwenpaw：插件表（只读）· pi：包声明模型": {
    en: "qwenpaw: plugin table (read-only) · pi: package declaration model",
  },
  "此运行时（{r}）的扩展管理通道尚未接入": {
    en: "The extension-management channel of this runtime ({r}) is not wired up yet",
  },
  // ── Worker DSH 插件面板（deepseek-harness 运行时 profile 插件通道）──
  "Worker 插件（DSH）": { en: "Worker Plugins (DSH)" },
  "DSH 功能配置": { en: "DSH feature configuration" },
  "DSH 原生配置项（下一轮生效）": { en: "DSH native settings (apply on the next turn)" },
  "Profile schema（只读）": { en: "Profile schema (read-only)" },
  "schema sha256：{hash}": { en: "schema sha256: {hash}" },
  "{n} entries": { en: "{n} entries" },

  "source（依赖 spec）": { en: "source (dependency spec)" },
  "激活": { en: "active" },
  "已激活": { en: "active" },
  "未激活": { en: "inactive" },
  "spec": { en: "spec" },
  "安装 DSH 插件？": { en: "Install DSH plugin?" },
  "将向 worker「{w}」的 DSH headless profile 安装「{s}」（pnpm add）。操作完成后 worker 容器会重启以应用新 profile（分钟级，期间任务可能中断）。": {
    en: "Installing {s} into the DSH headless profile of worker {w} (pnpm add). After the operation the worker container is restarted to apply the new profile (takes minutes; running tasks may be interrupted).",
  },
  "移除 DSH 插件？": { en: "Remove DSH plugin?" },
  "将从 worker「{w}」的 DSH headless profile 移除「{s}」（pnpm remove）。操作完成后 worker 容器会重启以应用新 profile（分钟级，期间任务可能中断）。": {
    en: "Removing {s} from the DSH headless profile of worker {w} (pnpm remove). After the operation the worker container is restarted to apply the new profile (takes minutes; running tasks may be interrupted).",
  },
  "禁用": { en: "Disable" },
  "禁用 DSH 插件？": { en: "Disable DSH plugin?" },
  "启用 DSH 插件？": { en: "Enable DSH plugin?" },
  "将在 worker「{w}」的 DSH headless profile 中禁用「{s}」。操作完成后 worker 容器会重启以应用新 profile（分钟级，期间任务可能中断）。": {
    en: "Disabling {s} in the DSH headless profile of worker {w}. After the operation the worker container is restarted to apply the new profile (takes minutes; running tasks may be interrupted).",
  },
  "将在 worker「{w}」的 DSH headless profile 中启用「{s}」。操作完成后 worker 容器会重启以应用新 profile（分钟级，期间任务可能中断）。": {
    en: "Enabling {s} in the DSH headless profile of worker {w}. After the operation the worker container is restarted to apply the new profile (takes minutes; running tasks may be interrupted).",
  },
  "核心适配器不可禁用": { en: "Core adapter cannot be disabled" },
  "操作完成并已重启 worker（{a} {p}）": {
    en: "Operation finished and worker restarted ({a} {p})",
  },
  "操作失败（exitCode={c}）": { en: "Operation failed (exitCode={c})" },
  "任务轮询超时（11min）——请到 Controller 侧审计确认结果": {
    en: "Task polling timed out (11min) — check the controller-side audit for the result",
  },
  "任务查询失败": { en: "Task lookup failed" },
  "Controller 响应缺少 task_id": {
    en: "Controller response is missing task_id",
  },
  "当前 controller 未提供 DSH 插件端点（需 controller 版本支持）": {
    en: "The current controller does not provide the DSH plugins endpoint (a controller version with this endpoint is required)",
  },
  "未配置 controller 凭据，暂不能读取 DSH 插件库存": {
    en: "No controller credential configured; cannot read the DSH plugin inventory for now",
  },
  "DSH 插件库存读取失败（{reason}）": {
    en: "Reading the DSH plugin inventory failed ({reason})",
  },
  "worker 的 DSH profile 尚未初始化（从未以 headless DSH profile 启动过）": {
    en: "This worker's DSH profile is not initialized yet (it has never started under the headless DSH profile)",
  },
  "该 worker 的 DSH profile 未安装任何插件": {
    en: "No plugins installed in this worker's DSH profile",
  },
  "激活 bundles": { en: "Active bundles" },
  "cordis.patch.yml（loader patch/disable 层）": {
    en: "cordis.patch.yml (loader patch/disable layer)",
  },
  "共 {n} 个 · 激活 {m} 个": { en: "{n} total · {m} active" },
  "CLI 已完成，正在重启 worker 应用新 profile（容器短暂停止）……": {
    en: "CLI finished; restarting the worker to apply the new profile (the container stops briefly)…",
  },
  "操作中：{a} {p}（容器内 pnpm 执行中，分钟级）……": {
    en: "In progress: {a} {p} (pnpm running in the container, takes minutes)…",
  },
  "qwenpaw：插件表（只读）· pi：包声明模型 · dsh：profile 插件通道": {
    en: "qwenpaw: plugin table (read-only) · pi: package declaration model · dsh: profile plugin channel",
  },
  // ── Worker 环境变量 + 网关探测（1.2.5 #1306 消费，L1/manager only）──
  "环境变量与网关探测": { en: "Env Variables & Gateway Probe" },
  "环境变量": { en: "Env Variables" },
  "键名不可为空": { en: "Key cannot be empty" },
  "键名须匹配 [A-Za-z_][A-Za-z0-9_]*": {
    en: "Key must match [A-Za-z_][A-Za-z0-9_]*",
  },
  "系统保留键，不可编辑：{k}": {
    en: "System-reserved key, not editable: {k}",
  },
  "键名重复：{k}": { en: "Duplicate key: {k}" },
  "已保存——Worker 容器将重建以应用新环境变量（进行中的任务可能中断）": {
    en: "Saved — the Worker container will be recreated to apply the new environment (running tasks may be interrupted)",
  },
  "环境变量需要管理员或 Manager 权限": {
    en: "Editing environment variables requires admin or manager access",
  },
  "清空全部环境变量？": { en: "Clear all environment variables?" },
  "保存后该 Worker 的全部自定义环境变量将被清除，容器将重建（进行中的任务可能中断）。": {
    en: "All custom environment variables of this Worker will be removed and the container recreated (running tasks may be interrupted).",
  },
  "确认清空": { en: "Clear" },
  "自定义环境变量（整块替换语义：删除=从新 map 移除；保存后容器重建生效，进行中的任务可能中断）。系统保留键不可编辑。": {
    en: "Custom environment variables (whole-map replacement: removing a row deletes the key; saving triggers container recreation and may interrupt running tasks). System-reserved keys cannot be edited.",
  },
  "当前无自定义环境变量": { en: "No custom environment variables" },
  "（空值）": { en: "(empty)" },
  "添加": { en: "Add" },
  "键名（如 MY_VAR）": { en: "Key (e.g. MY_VAR)" },
  "值（可空）": { en: "Value (may be empty)" },
  "网关探测": { en: "Gateway Probe" },
  "用该 Worker 已保存的模型/MCP 配置与身份向网关发一次最小请求，验证 Consumer 授权、路由与上游连通。不改动任何配置。": {
    en: "Sends one minimal request to the gateway using this Worker's saved model/MCP configuration and identity to verify Consumer authorization, routing and upstream connectivity. Changes no configuration.",
  },
  "探测模型网关": { en: "Probe Model Gateway" },
  "（该 Worker 未设置模型）": { en: "(no model set for this Worker)" },
  "选择 MCP 端点": { en: "Select MCP endpoint" },
  "探测 MCP": { en: "Probe MCP" },
  "该 Worker 无用户自定义 MCP": { en: "No user-defined MCP on this Worker" },
  "请先选择要探测的 MCP 端点": {
    en: "Select the MCP endpoint to probe first",
  },
  "探测成功": { en: "Probe succeeded" },
  "探测失败": { en: "Probe failed" },
  "{consumer} · {ms} ms": { en: "{consumer} · {ms} ms" },
  // ── PR #1721 harness 健康契约：queued model-probe 诚实状态机（D4 修复）──
  "模型检查已入队（request {id}），等待 Worker 镜像回报…": {
    en: "Model check queued (request {id}); waiting for the Worker image to report…",
  },
  "请求窗口至 {t}（harness 轮询周期 ≤30s）": {
    en: "Request window until {t} (harness poll cycle ≤30s)",
  },
  "请求窗口已到期，Worker 镜像未回报健康报告（request {id}）": {
    en: "The request window expired without a harness health report (request {id})",
  },
  "该镜像可能早于 harness 健康契约（上游 PR #1721）——Controller 不会回退为直接拨号模型": {
    en: "The Worker image may predate the harness health contract (upstream PR #1721) — the Controller does not fall back to direct model calls",
  },
  "原因：{r}": { en: "Reason: {r}" },
  // ── 模型连通性（Manager，1.2.8 #1650）+ 自主检查（OpenClaw LLM 心跳，1.2.8 #252）──
  "模型连通性": { en: "Model Connectivity" },
  "探测 = 以 Manager 已保存的模型/身份向网关发一次最小请求（服务端 20s 超时，不改任何配置）。探测失败/恢复由 Controller 在 Matrix 房间通告，本面板不另显。": {
    en: "Probe = one minimal request to the gateway with the Manager's saved model/identity (server-side 20s timeout, no configuration changed). Probe failure/recovery is announced by the Controller in the Matrix room; this panel shows nothing further.",
  },
  "自主检查": { en: "Autonomous Check" },
  "模型驱动自主检查（LLM 心跳）": { en: "Model-driven autonomous check (LLM heartbeat)" },
  "未设 = 普通 Worker 默认关、Leader 跟随团队心跳周期。仅 Manager/Admin 可改；保存后写入 CRD，容器重建后生效。": {
    en: "Unset = off by default for plain workers; the Leader follows the team heartbeat period. Only Manager/Admin can change it; saved to the CRD, takes effect after the container is rebuilt.",
  },
  "已开启自主检查": { en: "Autonomous check enabled" },
  "已关闭自主检查": { en: "Autonomous check disabled" },
  // ── 运行配置面板（13.7 QwenPaw 对齐）──
  "记忆后端": { en: "Memory backend" },
  "长期记忆后端（memory_manager_backend）。remelight=轻量本地记忆，adbpg=AnalyticDB PG 向量记忆。L2 白名单键，可编辑。": { en: "Long-term memory backend (memory_manager_backend). remelight = lightweight local, adbpg = AnalyticDB PG. L2 whitelisted, editable." },
  "remelight（轻量本地）": { en: "remelight (lightweight local)" },
  "adbpg（AnalyticDB PG）": { en: "adbpg (AnalyticDB PG)" },
  "Shell 可执行文件": { en: "Shell executable" },
  "自动标题": { en: "Auto title" },
  "Default 模式 · gate 管道": { en: "Default mode · gate pipeline" },
  "迭代限制": { en: "Iteration limit" },
  "单任务最大 LLM 迭代轮数（loop.iteration），超限终止。QwenPaw console 同款：启用开关 + 数字输入 1..500；保存时同步 legacy max_iters。": { en: "Max LLM iterations per task (loop.iteration); the task ends past the limit. Same as QwenPaw console: enable switch + number input 1..500; legacy max_iters is mirrored on save." },
  "重复保护": { en: "Doom-loop guard" },
  "检测滑动窗口内重复的工具调用并干预：注入提示或终止任务（loop.doom_loop）。窗口≥2，相似度 0..1。": { en: "Detects repeated tool calls in a sliding window and intervenes: inject a prompt or stop the task (loop.doom_loop). Window ≥ 2, similarity 0..1." },
  "检测窗口": { en: "Window" },
  "相似度阈值": { en: "Similarity" },
  "干预规则": { en: "Stages" },
  "注入提醒": { en: "Inject prompt" },
  "终止任务": { en: "Stop task" },
  "提示词（注入提醒必填）": { en: "Prompt (required for inject)" },
  "移除": { en: "Remove" },
  "添加规则": { en: "Add stage" },
  "完成质量检查": { en: "Completion rubric" },
  "完成前用 Rubric 提示词评估任务是否真正达成，未过则注入评估继续（loop.rubric，仅 in-loop 模式），最多干预 1..10 次。": { en: "Before completion, a rubric prompt evaluates whether the task is truly done; if not, the evaluation is injected to continue (loop.rubric, in-loop modes only), up to 1..10 interventions." },
  "Rubric 提示词": { en: "Rubric prompt" },
  "最大干预次数": { en: "Max interventions" },
  "Goal 模式 · 内置参数": { en: "Goal mode · built-in params" },
  // LLM 的 token =
  // 「词元」（计量单位）；「令牌」仅用于认证凭据（CLI/admin token）语境。
  "词元预算": { en: "Token budget" },
  "Mission 模式 · 内置参数": { en: "Mission mode · built-in params" },
  // 13.8：翻译修正——QwenPaw zh 原文（agentConfig.loopMode.maxRetriesPerStory）
  // =「每个 Story 最大重试次数」，抄正源口径（open source etiquette：术语对齐）。
  "每个 Story 最大重试次数": { en: "Max retries per Story" },
  "验证说明": { en: "Verify instructions" },
  "验证命令": { en: "Verify command" },
  "高级：编辑整块 JSON": { en: "Advanced: edit whole JSON" },
  "loop 为整块替换语义——保存后整个 loop 对象以此 JSON 为准（覆盖上方 gate 编辑）；loop 变更将通知团队 Leader。": { en: "loop is whole-block replacement — after saving, the whole loop object follows this JSON (overrides the gate edits above); loop changes notify the team leader." },
  "迭代上限须为 1..500 的整数": { en: "Iteration limit must be an integer in 1..500" },
  "重复检测窗口须为 ≥2 的整数": { en: "Doom-loop window must be an integer ≥ 2" },
  "相似度阈值须为 0..1 的数": { en: "Similarity threshold must be a number in 0..1" },
  "重复规则：重复次数须为 ≥1 的整数": { en: "Doom-loop stage: repeat count must be an integer ≥ 1" },
  "Rubric 提示词过长（上限 4000 字）": { en: "Rubric prompt too long (4000 chars max)" },
  "Rubric 最大干预次数须为 1..10 的整数": { en: "Rubric max interventions must be an integer in 1..10" },
  "Goal 最大迭代须为 1..500 的整数": { en: "Goal max iterations must be an integer in 1..500" },
  "Goal 词元预算须为正整数": { en: "Goal token budget must be a positive integer" },
  "Mission 最大迭代须为 1..100 的整数": { en: "Mission max iterations must be an integer in 1..100" },
  "Mission 每个 Story 最大重试次数须为 0..10 的整数": { en: "Mission max retries per Story must be an integer in 0..10" },
  "Mission 验证说明过长（上限 4000 字）": { en: "Mission verify instructions too long (4000 chars max)" },
  "Mission 验证命令过长（上限 2000 字）": { en: "Mission verify command too long (2000 chars max)" },
  "记忆后端不可为空": { en: "Memory backend must not be empty" },
  // ── 六 tab 补齐（ReAct 智能体/LLM 并发限流/上下文管理/
  // 长期记忆 + Loop 模板）─────────────────────────────────────────
  "秒": { en: "s" },
  "天": { en: "days" },
  "分钟": { en: "min" },
  "memory_manager_backend——remelight=轻量本地记忆，adbpg=AnalyticDB PG 向量记忆。": { en: "memory_manager_backend — remelight = lightweight local memory, adbpg = AnalyticDB PG vector memory." },
  "ReAct 智能体": { en: "ReAct Agent" },
  "智能体 Loop 设置": { en: "Agent Loop Settings" },
  "LLM 并发限流": { en: "LLM Concurrency & Rate Limits" },
  "上下文管理": { en: "Context Management" },
  "Loop 模板": { en: "Loop templates" },
  "选择内置模板，或添加自己的（按模板生成自定义模式）。模板设计：QwenPaw 上游。": { en: "Pick a built-in template or add your own (a custom mode is generated from the template). Template design: QwenPaw upstream." },
  "安全运行": { en: "Safe run" },
  "预算研究": { en: "Budgeted research" },
  "质量优先": { en: "Quality first" },
  "空管道": { en: "Blank pipeline" },
  "空管道——创建后再逐个添加 gate（高级 JSON）。": { en: "Blank pipeline — add gates one by one after creating (advanced JSON)." },
  "按模板创建自定义模式": { en: "Create custom mode from template" },
  "按模板创建自定义 Loop 模式": { en: "Create custom Loop mode from template" },
  "模式名": { en: "Mode name" },
  "slash 命令": { en: "Slash command" },
  "起始模板": { en: "Starting template" },
  "管道预览": { en: "Pipeline preview" },
  "（空管道）": { en: "(blank pipeline)" },
  "模式名不可为空": { en: "Mode name must not be empty" },
  "slash 命令已被占用": { en: "Slash command already in use" },
  "自定义 gate 管道（模板创建）": { en: "A custom gate pipeline (template created)." },
  "已按模板创建自定义模式": { en: "Custom mode created from template" },
  "Shell 命令超时须为正整数（秒）": { en: "Shell command timeout must be a positive integer (seconds)" },
  "Shell 可执行文件不可为空": { en: "Shell executable must not be empty" },
  "默认（/bin/sh）": { en: "Default (/bin/sh)" },
  "{k} 须为 {lo}..{hi} 的整数": { en: "{k} must be an integer in {lo}..{hi}" },
  "上下文后端不可为空": { en: "Context backend must not be empty" },
  "context_manager_backend——light=滚动上下文。L1-only 键。": { en: "context_manager_backend — light = scrolling context. L1-only key." },
  "light（滚动上下文）": { en: "light (scrolling context)" },
  "词元估算除数": { en: "Token estimate divisor" },
  "词元数估算 = 字符数 ÷ 该值（token_count_estimate_divisor）。": { en: "Token estimate = char count ÷ this value (token_count_estimate_divisor)." },
  "上下文管理：词元估算除数须为正数": { en: "Context: token estimate divisor must be a positive number" },
  "上下文管理：比例须为 (0,1) 的数": { en: "Context: ratio must be a number in (0,1)" },
  "上下文管理：须为 {lo}..{hi} 的整数": { en: "Context: must be an integer in {lo}..{hi}" },
  "压缩启用": { en: "Compaction enabled" },
  "上下文超阈值时自动压缩（context_compact_config.enabled）。": { en: "Auto-compact when context exceeds the threshold (context_compact_config.enabled)." },
  "压缩阈值比例": { en: "Compact threshold ratio" },
  "上下文占用达到窗口该比例时触发压缩（compact_threshold_ratio，(0,1)）。": { en: "Compact when context usage reaches this ratio of the window (compact_threshold_ratio, (0,1))." },
  "保留阈值比例": { en: "Reserve threshold ratio" },
  "压缩后保留的上下文比例（reserve_threshold_ratio，(0,1)）。": { en: "Context ratio kept after compaction (reserve_threshold_ratio, (0,1))." },
  "工具结果裁剪": { en: "Tool-result pruning" },
  "超长工具结果 offload 到磁盘、上下文留摘要（tool_result_pruning_config.enabled）。": { en: "Offload oversized tool results to disk, keep a summary in context (tool_result_pruning_config.enabled)." },
  "近期保留条数": { en: "Recent messages kept" },
  "最近 N 条消息不裁剪（pruning_recent_n）。": { en: "Keep the most recent N messages unpruned (pruning_recent_n)." },
  "旧消息上限（字节）": { en: "Old message limit (bytes)" },
  "历史工具结果超过该大小即裁剪（pruning_old_msg_max_bytes）。": { en: "Prune historical tool results beyond this size (pruning_old_msg_max_bytes)." },
  "近期消息上限（字节）": { en: "Recent message limit (bytes)" },
  "近期工具结果超过该大小即裁剪（pruning_recent_msg_max_bytes）。": { en: "Prune recent tool results beyond this size (pruning_recent_msg_max_bytes)." },
  "offload 保留天数": { en: "Offload retention days" },
  "裁剪 offload 到磁盘的结果保留天数（offload_retention_days）。": { en: "Days to keep pruned results offloaded to disk (offload_retention_days)." },
  "裁剪豁免扩展名": { en: "Exempt file extensions" },
  "这些扩展名的文件读取结果不裁剪（exempt_file_extensions，逗号分隔，如 .md）。": { en: "File reads with these extensions are not pruned (exempt_file_extensions, comma separated, e.g. .md)." },
  "裁剪豁免工具": { en: "Exempt tools" },
  "这些工具的结果不裁剪（exempt_tool_names，逗号分隔）。": { en: "Results from these tools are not pruned (exempt_tool_names, comma separated)." },
  "压缩时摘要": { en: "Summarize on compaction" },
  "上下文压缩时把被压缩内容写入长期记忆（summarize_when_compact）。": { en: "Write compacted content into long-term memory (summarize_when_compact)." },
  "收件箱推送": { en: "Inbox push" },
  "新记忆写入时推送到收件箱（inbox_push_enabled）。": { en: "Push to the inbox when new memory is written (inbox_push_enabled)." },
  "自动记忆间隔（分钟）": { en: "Auto memory interval (minutes)" },
  "每 N 分钟把对话增量写入长期记忆（auto_memory_interval，1..1440）。": { en: "Write conversation deltas to long-term memory every N minutes (auto_memory_interval, 1..1440)." },
  "Dream 定时任务": { en: "Dream cron" },
  "定时记忆整合（dream_cron_enabled + dream_cron，cron 表达式）。": { en: "Scheduled memory consolidation (dream_cron_enabled + dream_cron, cron expression)." },
  "长期记忆：须为 {lo}..{hi} 的整数": { en: "Long-term memory: must be an integer in {lo}..{hi}" },
  "长期记忆：内容过长（上限 {n} 字）": { en: "Long-term memory: content too long ({n} chars max)" },
  "LLM 同时运行数（llm_max_concurrent）。1..10000。": { en: "Concurrent LLM runs (llm_max_concurrent). 1..10000." },
  "LLM 每分钟请求上限（llm_max_qpm）。0=不限制。": { en: "Max LLM requests per minute (llm_max_qpm). 0 = unlimited." },
  "触发限速时等待秒数（llm_rate_limit_pause）。": { en: "Seconds to wait when rate-limited (llm_rate_limit_pause)." },
  "限速等待的随机抖动秒数（llm_rate_limit_jitter）。": { en: "Random jitter seconds for rate-limit waits (llm_rate_limit_jitter)." },
  "获取并发槽位的超时秒数（llm_acquire_timeout）。": { en: "Timeout in seconds to acquire a concurrency slot (llm_acquire_timeout)." },
  "单次 shell 命令超时（秒）。L1-only 键。": { en: "Timeout for a single shell command, seconds. L1-only key." },
  "shell 命令使用的可执行文件（shell_command_executable）。L1-only 键。": { en: "Executable used for shell commands (shell_command_executable). L1-only key." },
  "会话自动标题（auto_title_config.enabled）。L1-only 键。": { en: "Automatic session titles (auto_title_config.enabled). L1-only key." },
  "单次任务最大 LLM 迭代轮数。唯一编辑入口在 智能体 Loop 设置 → iteration 门（与 QwenPaw console 一致）；此处只读展示。": { en: "Max LLM iterations per task. The only edit entry is Agent Loop Settings → iteration gate (same as QwenPaw console); shown read-only here." },
  "长期记忆后端（memory_manager_backend）。remelight=轻量本地记忆，adbpg=AnalyticDB PG 向量记忆。L2 白名单键，可编辑。详见 长期记忆 tab。": { en: "Long-term memory backend (memory_manager_backend). remelight = lightweight local, adbpg = AnalyticDB PG. L2 whitelisted key, editable. See the Long-term Memory tab." },
  "LLM 并发上限": { en: "LLM concurrency" },
  "LLM QPM": { en: "LLM QPM" },
  "限速等待": { en: "Rate-limit pause" },
  "限速抖动": { en: "Rate-limit jitter" },
  "槽位获取超时": { en: "Slot acquire timeout" },
  "条回复": { en: " replies" },
  "正在输入…": { en: " is typing…" },
  // Worker session 运行指示（运行中 复用既有条目）。
  "运行完成": { en: "Run completed" },
  "无任务": { en: "Idle" },
  "人": { en: " members" },
  "全部": { en: "All" },
  "私聊": { en: "DMs" },
  "还没有私聊房间": { en: "No DM rooms yet" },
  "该角色暂无私聊": { en: "No DMs from this role" },
  "查看会话": { en: "View Sessions" },
  "展开全部成员": { en: "Show all members" },
  "团队房间": { en: "Team Rooms" },
  "当前身份：": { en: "Signed in as: " },
  "还没有加入任何团队房间": { en: "No team rooms joined yet" },
  "点击成员插入 @点名": { en: "Click a member to @mention" },
  "输入消息，@名字 可以点名成员（Enter 发送，Shift+Enter 换行）": {
    en: "Type a message. @name mentions a member (Enter to send, Shift+Enter for newline)",
  },
  "输入消息，@名字 可提及成员": { en: "Message… @ to mention" },
  "输入消息": { en: "Message" },
  "发送回复…（Enter 发送，Shift+Enter 换行，Esc 取消回复）": {
    en: "Send a reply… (Enter to send, Shift+Enter for newline, Esc to cancel)",
  },
  "以下为新消息": { en: "New messages" },
  "加载更早的消息 ↑": { en: "Load earlier messages ↑" },
  "显示更早的消息 ↑": { en: "Show earlier messages ↑" },
  "还没有消息，发一条打个招呼吧": { en: "No messages yet — say hi!" },
  "你没有在此房间发送消息的权限": {
    en: "You don't have permission to post to this room",
  },
  "尚未选择房间": { en: "No room selected" },
  "发送失败": { en: "Failed to send" },
  "发送中…": { en: "Sending…" },
  "保存配置": { en: "Save settings" },
  "配置已保存（已自动探测生效地址）": {
    en: "Settings saved (reachable address auto-detected)",
  },
  "未探测到服务，已按 https 保存；若服务只支持 http，请显式写 http://": {
    en: "No service reachable — saved as https; if it only serves http, write http:// explicitly",
  },
  "保存失败": { en: "Save failed" },
  // #1514 模型授权强制：写面 grant 错误统一文案（lib/modelGrantErrors）
  "需同时选择 Provider 和模型": {
    en: "Provider and model must be selected together",
  },
  "该模型无法绑定到网关 Provider（请选择具体 Provider 模型）": {
    en: "This model cannot be bound to a gateway provider (pick a concrete provider model)",
  },
  "授权记录过多（>32），请联系管理员清理": {
    en: "Too many model grant records (>32) — ask an admin to clean up",
  },
  "无权限修改该 Worker 的模型": {
    en: "No permission to modify this Worker's model",
  },
  "上次落盘 {time}": { en: "Last persisted {time}" },
  "尚未落盘": { en: "Not persisted yet" },
  "⚠ 配置目录不可写——保存可能不落盘": {
    en: "⚠ Config directory not writable — saves may not persist",
  },
  "正在加载已保存配置…": { en: "Loading saved settings…" },
  "配置加载失败（插件后端可能正在重载）。页面上显示的是默认值，不是你的已保存配置——请勿直接保存，以免覆盖。": {
    en: "Failed to load settings (plugin backend may be reloading). What you see are default values, not your saved config — do not save as-is, or you'll overwrite it.",
  },
  // 凭据存在态自证（credential_state 告警，14.29）
  "Matrix": { en: "Matrix" },
  "Controller": { en: "Controller" },
  "网关管理": { en: "Gateway admin" },
  "凭据缺口：{label} 第 {n} 条只存了用户名（密码缺失，需补全）": {
    en: "Credential gap: {label} entry {n} has username only (password missing)",
  },
  "配置已被外部修改——本页显示的是打开时的旧值，已放弃本次保存。请核对最新配置后再保存。": {
    en: "Settings were changed externally since this page opened — it was showing stale values, so this save was cancelled. Review the latest settings, then save again.",
  },
  "配置主文件缺失或损坏且无备份——当前运行在默认值上，本页显示的是默认值。请先用「导入」恢复配置，或重新填写后保存（将写回新文件）。": {
    en: "The main config file is missing or corrupt and no backup exists — the plugin is running on default values, which is what this page shows. Restore via Import first, or refill and save to write a fresh file.",
  },
  "配置主文件缺失或损坏，已从备份 config.bak.json 自动恢复。请核对设置是否完整。": {
    en: "The main config file was missing or corrupt and has been auto-restored from the config.bak.json backup. Please verify the settings are complete.",
  },
  "admin 密码（已保存 · 留空保持不变）": {
    en: "admin password (saved · leave blank to keep)",
  },
  "admin 密码": { en: "admin password" },
  "密码安全起见永不回显——框空白不代表没记住；留空保存=沿用已存密码。": {
    en: "Passwords are never echoed back for security — a blank field does not mean it was forgotten. Saving with it blank keeps the stored password.",
  },
  "保存（将用当前表单值重建配置文件）": {
    en: "Save (rebuild the config file with the current form values)",
  },
  "登录成功": { en: "Signed in" },
  "登录失败": { en: "Sign-in failed" },
  "Matrix 账号（不含 @ 和域名）": { en: "Matrix username (without @ and domain)" },
  "Matrix 密码": { en: "Matrix password" },
  "内网：http://192.168.x.x:6867": { en: "LAN: http://10.0.0.x:6867" },
  "外网：https://你的域名:6867（可留空）": {
    en: "WAN: https://your-domain:6867 (optional)",
  },
  "内网：http://192.168.x.x:30000": { en: "LAN: http://192.168.x.x:30000" },
  "外网：https://你的域名:30000（可留空）": {
    en: "WAN: https://your-domain:30000 (optional)",
  },
  "Controller 认证（可选）": { en: "Controller auth (optional)" },
  "入职成功": { en: "Onboarded" },
  "暂无团队记录": { en: "No team records yet" },
  "权限管理": { en: "Permissions" },
  "关闭": { en: "Close" },
  "不存在": { en: "not found" },
  "生成命令": { en: "Generate command" },
  "复制命令": { en: "Copy command" },
  "复制失败——请手动全选复制": { en: "Copy failed — select all and copy manually" },
  // ── Worker Skill/MCP 展示 + 我的团队/权限卡 ──
  "Skill": { en: "Skills" },
  "当前账号": { en: "Current account" },
  // 「L1 管理员」（L457 既有）与「可访问团队」（L342 既有）复用，不重复定义
  "L2 团队成员": { en: "L2 team member" },
  "可访问 Worker": { en: "Accessible workers" },
  "未限定（本团队全部）": { en: "unrestricted (all in team)" },
  "上方团队 = Controller 按你的授权（accessibleTeams）过滤后的可见范围；Worker/权限明细需管理员（L1）视角。": {
    en: "Teams above = what the Controller filtered for your account (accessibleTeams). Worker/permission detail needs the admin (L1) view.",
  },
  "当前账号不在人员列表——尚未入职（onboard）或账号名不匹配": {
    en: "Account not found in the staff list — not onboarded yet, or name mismatch",
  },
  "当前为房间聚合视图（团队数据未接通）——接通后此处显示真实团队范围": {
    en: "Showing room-aggregated view (Controller not connected) — real team scope appears once connected",
  },
  "拓扑树（团队 → Worker → spawn）；点 Worker 行展开管理信息（Worker 状态[CRD] / 容器状态[docker，不一致时标红] / 模型 / 唤醒休眠）与检查点；底部团队/用户/Manager 全量表；自动刷新不闪页（静默+diff）": {
    en: "Topology tree (Team → Worker → spawn). Click a Worker row to expand management info (CRD status / container status [red on mismatch] / model / wake-sleep) and checkpoints; full team/user/Manager tables below; auto-refresh without page flash (silent + diff)",
  },
  "勾选要授予/取消的团队，点「保存到 Controller」直接生效（reconcile 约 5 分钟把员工拉入/移出团队房间）。旧版 Controller 无 PUT /humans 时自动回落「生成命令」（复制到 Controller 宿主机执行）。": {
    en: "Check teams to grant/revoke, then click Save to Controller to apply (reconcile takes ~5 min to move the employee between team rooms). On older Controllers without PUT /humans it falls back to generating the command (run it on the Controller host).",
  },
  "保存到 Controller": { en: "Save to Controller" },
  "当前 Controller 不支持一键保存（无 PUT /humans 端点）——已生成命令，请在 Controller 宿主机执行。": {
    en: "This Controller does not support one-click save (no PUT /humans endpoint) — the command was generated; run it on the Controller host.",
  },
  "已保存 {ok} 人，失败 {fail} 人：{detail}": {
    en: "Saved {ok}; failed {fail}: {detail}",
  },
  "已保存 {n} 名员工的团队授权（reconcile 约 5 分钟生效）": {
    en: "Saved team access for {n} employee(s) (reconcile takes ~5 min)",
  },
  "团队成员（workerMembers）——保存 = 全量替换成员列表": { en: "Team members (workerMembers) — saving replaces the whole list" },
  // 团队设置折叠分区（基本信息 / LLM 调优 / 团队成员 / 团队技能）。
  "基本信息": { en: "Basic info" },
  "团队成员": { en: "Team members" },
  "保存 = 全量替换成员列表": { en: "Saving replaces the whole member list" },
  "{n} 人": { en: "{n} member(s)" },
  "该团队暂无成员（workerMembers 为空）": { en: "This team has no members yet (workerMembers is empty)" },
  "成员未单独设置时继承": { en: "Inherited when a member sets nothing" },
  "团队技能": { en: "Team skills" },
  "目录 / 分配矩阵 / MCP": { en: "Catalog / assignment matrix / MCP" },
  "改模型": { en: "Change model" },
  "设置模型": { en: "Set model" },
  // 「加入 Worker」折叠项（未归属团队的 Worker 并入当前团队）。
  "加入 Worker": { en: "Add workers" },
  "{n} 个未归属": { en: "{n} unassigned" },
  "未归属任何团队的 Worker 一键并入": { en: "Merge workers that belong to no team in one click" },
  // 团队配置窗口批量改模型（leader/workers 两批）。
  "批量设置模型（选中值直接刷到对应角色全部成员；留空 = 不改）": { en: "Batch-set model (the selected value is painted onto all members of the matching role; blank = no change)" },
  "Leader 批（{n} 人）": { en: "Leader batch ({n})" },
  "Workers 批（{n} 人）": { en: "Workers batch ({n})" },
  "批量模型（选中=刷到该批全部成员）": { en: "Batch model (select = paint onto every member of this batch)" },
  "画笔语义：选中值立即同步到对应行的「模型」（行内仍可按人精修，覆盖刷值）；调整角色/新增行不会自动补刷——对那批重新选一次即可。": {
    en: "Paint semantics: the selected value is applied to the matching rows' model field immediately (rows can still be fine-tuned per person, overwriting the paint); changing roles / adding rows is not repainted automatically — just select that batch again.",
  },
  "可访问团队（决定此人被拉入哪些团队房间）": { en: "Accessible teams (decides which team rooms this person is invited to)" },
  "不选任何团队 = 清空列表": { en: "Selecting no teams = clears the list" },
  "不选任何 Worker = 清空列表": { en: "Selecting no workers = clears the list" },
  "在运行 Controller 的宿主机执行；空列表 = 清空。merge-patch 不改 status——初始密码不变。": {
    en: "Run on the host running the Controller; empty list = clear. merge-patch does not touch status — initial password unchanged.",
  },
  "上游 Controller 无 UpdateHuman API（dashboard 的 updateHuman 是死代码）——这里生成「内嵌 apiserver merge-patch」命令，复制到运行 Controller 的宿主机执行。执行完回本页点刷新即可核对生效。上游 Human PUT 端点合并后此处自动升级为一键 PUT。": {
    en: "The upstream Controller has no UpdateHuman API (the dashboard's updateHuman is dead code) — this generates an embedded-apiserver merge-patch command to run on the host running the Controller. After running it, come back and refresh to verify. Once upstream PR candidate P-HUMANS-PUT merges, this upgrades to one-click PUT automatically.",
  },
  "Matrix 登录（L2，默认）": { en: "Matrix login (L2, default)" },
  // ── ──
  // 模型写前校验
  "模型名不能是路径/URL 或含空格（如 /models——历史缺陷值）": {
    en: "Model name cannot be a path/URL or contain spaces (e.g. /models — a past incident value)",
  },
  "不在在服列表（可用：{list}）": {
    en: "Not in the serving list (available: {list})",
  },
  "在服模型列表不可用（SGLang 未启用且无在服 Worker）：未校验，创建后须人工确认": {
    en: "Serving model list unavailable (SGLang disabled and no in-service workers): unverified, confirm manually after creation",
  },
  "留空=不改 / 新建跟随集群默认": {
    en: "Empty = no change / new follows cluster default",
  },
  "命中在服模型": { en: "Matches a serving model" },
  "模型校验不通过：{list}": { en: "Model validation failed: {list}" },
  "部分模型未命中在服列表": { en: "Some models not in the serving list" },
  "模型未命中在服列表": { en: "Model not in the serving list" },
  "仍要继续创建吗？": { en: "Continue creating anyway?" },
  "继续创建": { en: "Continue creating" },
  "仍要保存吗？": { en: "Save anyway?" },
  "确认强写": { en: "Force write" },
  "返回修改": { en: "Go back" },
  "路径形态": { en: "path-like" },
  "未命中": { en: "not matched" },
  "期望": { en: "expected" },
  "选择 Worker（已有 CR）": { en: "Select worker (existing CR)" },
  "模型（留空=不改；下拉=在服∪在用模型，provider 不变）": {
    en: "Model (empty = keep; dropdown = serving ∪ in-use, provider unchanged)",
  },
  // SOUL 富入口
  "SOUL（可选，多行；可上传 .md/.txt，worker≤150 行）": {
    en: "SOUL (optional, multi-line; upload .md/.txt, worker ≤150 lines)",
  },
  "上传 SOUL 文件": { en: "Upload SOUL file" },
  "SOUL 文件过大（>200KB），已忽略": {
    en: "SOUL file too large (>200KB), ignored",
  },
  "SOUL {n} 行，超出预算 {b} 行（team_leader≤250 / worker≤150）——已填入，请自行裁剪": {
    en: "SOUL has {n} lines, over the {b}-line budget (team_leader ≤250 / worker ≤150) — filled in, trim it yourself",
  },
  "SOUL 文件读取失败": { en: "Failed to read SOUL file" },
  "SOUL（可选，多行/上传）": { en: "SOUL (optional, multi-line/upload)" },
  "SOUL 全文（写入 spec.soul；预算 team_leader≤250 / worker≤150 行）": {
    en: "SOUL full text (written to spec.soul; budget team_leader ≤250 / worker ≤150 lines)",
  },
  "Worker 已创建并加入团队成员——未配模型（跟随集群默认），请在创建自检页确认": {
    en: "Worker created and added — no model set (follows cluster default); confirm in the creation self-check",
  },
  // 创建自检
  "创建自检": { en: "Creation self-check" },
  "进行中（5s 轮询，最长 3 分钟）": {
    en: "Running (5s poll, up to 3 min)",
  },
  "重新检查": { en: "Re-check" },
  "无显式模型（跟随集群默认；若集群无默认，该 Worker 无模型）": {
    en: "No explicit model (follows cluster default; if the cluster has none, this worker has no model)",
  },
  "等待调和": { en: "pending reconcile" },
  "当前版本暂不支持（插件无网关 key 通道，待上游 API）": {
    en: "Not supported in this version (plugin has no gateway key channel; upstream API pending)",
  },
  "当前版本暂不支持（无容器通道；创建后请到团队房间发一条消息验证 Worker 应答）": {
    en: "Not supported in this version (no container channel; after creation, send a message in the team room to verify the worker responds)",
  },
  // MCP 展示说明
  "无用户自定义 MCP · 内置 teamharness/workerflow 由容器启动时自动注册，不在此列表": {
    en: "No user-defined MCP · built-in teamharness/workerflow auto-register at container boot and never appear in this list",
  },
  // 邀请主动通知（问题 2）
  "新房间邀请 · 点击到团队概览接受/拒绝": {
    en: "New room invite · click to accept/decline in Team Overview",
  },
  "点击处理邀请": { en: "Click to handle the invite" },
  "去处理": { en: "Handle" },
  // 审批主动通知（问题 3）
  "待审批请求（{n}）": { en: "Pending approval requests ({n})" },
  "Worker 受控工具调用 · 一键批准/拒绝或去房间": {
    en: "Guarded worker tool calls · one-click approve/deny or go to room",
  },
  "待审批请求加载失败": { en: "Failed to load pending approval requests" },
  "暂无待审批的工具调用": { en: "No pending tool approvals" },
  "已发送批准命令（Worker 继续执行）": {
    en: "Approve command sent (worker will continue)",
  },
  "已发送拒绝命令": { en: "Deny command sent" },
  // 审批命令带 @Worker
  "将发送 @{name} {cmd}": { en: "Will send @{name} {cmd}" },
  "审批消息缺少发送者，无法定向 @，请去房间手动处理": {
    en: "Approval message has no sender to @ — handle it in the room",
  },
  "Worker 请求审批时会桌面通知提醒": {
    en: "You'll get a desktop notification when a worker needs approval",
  },
  // ── 技能中心 + 频道接入 + 宿主技能更名 ──
  "Worker 列表加载失败：{m}": { en: "Failed to load worker list: {m}" },
  "name（必填）": { en: "name (required)" },
  "transport（http/sse）": { en: "transport (http/sse)" },
  "{w} 的 MCP 已保存": { en: "MCP of {w} saved" },
  "{w} 的技能已保存": { en: "Skills of {w} saved" },
  "② Worker 技能分配矩阵（L1 可写 · PUT 合并语义 · skills 整字段替换）": { en: "② Worker skill matrix (L1 writable · PUT merge semantics · skills full-field replace)" },
  "③ MCP Servers（L1 可写 · PUT 合并语义 · mcpServers 整字段替换）": { en: "③ MCP Servers (L1 writable · PUT merge semantics · mcpServers full-field replace)" },
  "二维码已失效，请重新生成": { en: "QR code expired, please regenerate" },
  "仍要保存": { en: "Save anyway" },
  "保存（热加载）": { en: "Save (hot reload)" },
  "停用": { en: "Disable" },
  "健康": { en: "Healthy" },
  "健康检查": { en: "Health check" },
  "前缀：{p}": { en: "Prefix: {p}" },
  "加字段": { en: "Add field" },
  "加载失败": { en: "Failed to load" },
  "启用": { en: "Enable" },
  "团队技能/MCP 的统一管理面：技能上传（zip/新建）+ Worker 技能分配矩阵 + MCP Servers。L1（admin）可写；L2/Leader 写操作被 Controller 拒绝时明确提示。频道接入见「团队管理 → 频道」。": { en: "Unified management for team skills/MCP: skill upload (zip/new) + worker skill matrix + MCP Servers. L1 (admin) can write; L2/Leader writes rejected by Controller (403/404) with explicit notice. Channel access: Team Management → Channels." },
  "团队技能/MCP 的统一管理面（L2 我的团队视角）：技能上传（本团队）+ Worker 技能分配（可写 skills）+ MCP Servers（只读，写权限待上游 elevated capability 设计）。身份=Matrix token，L2 路径不走 admin token。频道接入见「团队管理 → 频道」。": { en: "Unified management for team skills/MCP (L2 own-team view): skill upload (own team) + worker skill assignment (skills writable) + MCP Servers (read-only, write awaits upstream elevated capability design). Identity = Matrix token; L2 path does not use the admin token. Channel access: Team Management → Channels." },
  "团队技能与 MCP 矩阵": { en: "Team skills & MCP matrix" },
  "字段值": { en: "Field value" },
  "字段名": { en: "Field name" },
  "宿主技能": { en: "Host Skills" },
  "已保存（热加载，立即生效）": { en: "Saved (hot-reloaded, effective immediately)" },
  "已保存，但读回校验不一致（push_loop 收敛中，稍后自动一致）": { en: "Saved, but read-back mismatch (push_loop converging, will match shortly)" },
  "已启用": { en: "Enabled" },
  "异常": { en: "Unhealthy" },
  "扫码授权成功，凭据已回填（保存后生效）": { en: "QR auth succeeded, credentials filled in (effective after save)" },
  "扫码授权（如支持）": { en: "QR auth (if supported)" },
  "技能中心": { en: "Skill Center" },
  // 技能中心防刷屏（空 Worker 行默认收起）
  // 技能矩阵按 Worker 行重构（13.14）
  "点行展开/收起该 Worker 的技能编辑": { en: "Click the row to expand/collapse skill editing for this worker" },
  // 技能中心 L2 双模式（13.14：上游 l2-worker-scoped-write/team-skills/skill-catalog 已合）
  "技能中心（我的团队）": { en: "Skill Center (My Teams)" },
  "选择团队": { en: "Select a team" },
  "团队技能目录不可用（Controller 待升级或团队无技能）": { en: "Team skill catalog unavailable (controller pending upgrade, or the team has no skills)" },
  "② Worker 技能分配（L2 我的团队 · 仅 skills 可写 · PUT 合并语义）": { en: "② Worker skill assignment (L2 my team · skills writable only · PUT merge semantics)" },
  "③ MCP Servers（L2 只读 · 写权限待上游 elevated capability 设计）": { en: "③ MCP Servers (L2 read-only · write pending the upstream elevated-capability design)" },
  "无 Worker（L2 可见范围=我的团队）": { en: "No workers (L2 visibility = my teams)" },
  "暂无技能分配": { en: "No skills assigned" },
  "未保存": { en: "Unsaved" },
  "编辑技能": { en: "Edit skills" },
  "暂无可用技能列表（目录未点亮且尚无已分配技能）": { en: "No skill list available yet (catalog not live and nothing assigned)" },
  "重置为当前值": { en: "Reset to current value" },
  "已隐藏 {n} 个无 MCP 的 Worker": { en: "Hidden {n} worker(s) without MCP" },
  "显示 {n} 个无 MCP 的 Worker": { en: "Show {n} worker(s) without MCP" },
  "技能目录 API 待上游合并": { en: "Skill catalog API awaiting upstream merge" },
  "技能目录 API 待上游合并——合并并升级后本节自动点亮": { en: "Skill catalog API awaiting upstream merge — activates after merge + upgrade" },
  "技能目录加载失败：{m}": { en: "Failed to load skill catalog: {m}" },
  // 技能包下载（目录行动作；GET /skills/{name}/download 流式 zip）
  "下载技能包（zip）": { en: "Download skill package (zip)" },
  "开始下载 {name}": { en: "Downloading {name}" },
  "下载失败：{m}": { en: "Download failed: {m}" },
  "无 MCP": { en: "No MCP" },
  "无 Worker": { en: "No workers" },
  "无 Worker（admin token 未配置？）": { en: "No workers (admin token not configured?)" },
  "无权限修改该 Worker 的 MCP（当前角色被 Controller 拒绝）": { en: "No permission to modify this worker's MCP (rejected by Controller for current role)" },
  "无权限修改该 Worker 的技能（当前角色被 Controller 拒绝；L2 自服务仅白名单字段）": { en: "No permission to modify this worker's skills (rejected by Controller for current role; L2 self-service is whitelist-only)" },
  "无频道配置": { en: "No channel config" },
  "未启用": { en: "Disabled" },
  "未配置": { en: "Not configured" },
  "检测到频道冲突": { en: "Channel conflict detected" },
  "消息前缀 bot_prefix": { en: "Message prefix bot_prefix" },
  "添加 MCP": { en: "Add MCP" },
  "用手机扫码授权，成功后凭据自动回填": { en: "Scan with phone to authorize; credentials auto-fill on success" },
  "相同凭据可能正被其他 Agent 使用（保存后对方可能被踢出，如 QQ 双 AppID）。仍要保存？": { en: "The same credentials may be used by another agent (saving may kick them out, e.g. QQ dual AppID). Save anyway?" },
  "编辑 MCP Servers：{w}": { en: "Edit MCP Servers: {w}" },
  "编辑频道": { en: "Edit channel" },
  "获取二维码失败": { en: "Failed to get QR code" },
  "该频道不支持二维码授权": { en: "This channel does not support QR auth" },
  "读回校验一致": { en: "Read-back verified" },
  "读回校验不一致": { en: "Read-back mismatch" },
  "读回校验不可用": { en: "Read-back unavailable" },
  "重启失败": { en: "Restart failed" },
  "重启频道": { en: "Restart channel" },
  "频道": { en: "Channels" },
  "频道已重启": { en: "Channel restarted" },
  "（留空=不带前缀）": { en: "(leave empty = no prefix)" },

  // ── 12.13：模型页写面（添加提供商/添加路由）──
  "读写": { en: "Read/Write" },
  "只读": { en: "Read-only" },
  // ── ：8 面板矩阵共用文案 ──
  "此功能仅支持 QwenPaw 运行时的 Worker": {
    en: "This feature only supports workers on the QwenPaw runtime",
  },
  "部分功能仅支持 QwenPaw 运行时的 Worker": {
    en: "Some features only support workers on the QwenPaw runtime",
  },
  "Legacy · 建议升级 QwenPaw": {
    en: "Legacy · upgrade to QwenPaw recommended",
  },
  "仅 QwenPaw 运行时可用": {
    en: "Only available on the QwenPaw runtime",
  },
  "预加载仅支持 QwenPaw 运行时的 Worker（当前：{rt}）": {
    en: "Preload only supports QwenPaw workers (current: {rt})",
  },
  "Decode 窗口采样：上游 30s 无 decode 报 0。0 不代表空闲——看下方 KV 绿点（最近一次轮询 KV 有变化 = 推理在跑）": {
    en: "Decode-window sampling: upstream reports 0 after 30s without decode. 0 does not mean idle — see the KV dot below (KV changed on last poll = inference running)",
  },
  "最近一次轮询 KV 占用有变化——推理在跑": {
    en: "KV usage changed on the last poll — inference running",
  },
  "部分地址凭据未按预期保存：{where}——请重新填写并保存": {
    en: "Some address credentials were not saved as expected: {where} — re-enter and save",
  },
  "配置尚未加载完成，暂不能保存": {
    en: "Config has not finished loading yet; saving is temporarily unavailable",
  },
  "Controller 版本未含运行配置端点，或当前账号无该 Worker 访问权（L2 仅限自己团队）。": {
    en: "Controller lacks the runtime config endpoint, or this account has no access to the worker (L2 is limited to its own team).",
  },
  "最大迭代": { en: "Max iterations" },
  "LLM 自动重试": { en: "LLM auto-retry" },
  "退避": { en: "Backoff" },
  "最大重试次数须为正整数": { en: "Max retries must be a positive integer" },
  "退避基数须为正数（秒）": { en: "Backoff base must be a positive number (seconds)" },
  "退避上限须为正数（秒）": { en: "Backoff cap must be a positive number (seconds)" },
  "编辑整块 JSON": { en: "Edit full JSON" },
  "loop": { en: "loop" },
  "loop 不是合法 JSON": { en: "loop is not valid JSON" },
  "审批级别": { en: "Approval level" },
  "长期记忆": { en: "Long-term memory" },
  "上下文后端": { en: "Context backend" },
  "Shell 超时": { en: "Shell timeout" },
  "已保存——loop 配置变更将通知团队 Leader": {
    en: "Saved — the loop change will notify the team Leader",
  },
  "配置被锁定（Worker 正在执行任务），稍后重试": {
    en: "Config is locked (worker is running a task), retry later",
  },
  "重置": { en: "Reset" },
  "置顶": { en: "Pin" },
  "已归档": { en: "Archived" },
  "没有已归档会话": { en: "No archived chats" },
  "通道": { en: "Channel" },
  "最后活动": { en: "Last activity" },
  "该会话暂无消息": { en: "No messages in this chat yet" },
  "会话不存在或无访问权（404）": { en: "Chat not found or no access (404)" },
  "无可见会话（Controller 版本较低或无该 Worker 访问权）": {
    en: "No visible chats (older Controller or no access to this worker)",
  },
  "L2 仅可查看自己所在 Matrix 房间内的会话；Controller 版本未含会话端点或当前账号无该 Worker 访问权时同样显示此提示。升级 Controller 后本节自动点亮。": {
    en: "L2 can only see chats in Matrix rooms it has joined; this note also appears when the Controller lacks the chats endpoint or the current account has no access to this worker. This section activates automatically after upgrading the Controller.",
  },
  "会话加载失败": { en: "Failed to load chats" },
  "Agent 上下文视图——可能含压缩历史与未发送的工具调用/输出，与实发房间消息不同。": {
    en: "Agent context view - may include compacted history and unsent tool calls/output; distinct from sent room messages.",
  },
  // 
  "Loop 模式": { en: "Loop modes" },
  "模式目录": { en: "Catalog" },
  "自定义 Loop": { en: "Custom loops" },
  "新建自定义 Loop": { en: "New custom loop" },
  "内置": { en: "builtin" },
  "自定义": { en: "custom" },
  "插件": { en: "plugin" },
  "该 Worker 暂无自定义 loop": { en: "No custom loops for this worker yet" },
  "门禁 {a} 个（启用 {b}）": { en: "{a} gates ({b} enabled)" },
  "loop 模式不可用": { en: "Loop modes unavailable" },
  "新自定义 loop 完整 JSON（字段：id / name / slash_command / enabled / gates）": {
    en: "Full JSON of the new custom loop (fields: id / name / slash_command / enabled / gates)",
  },
  "id 与 slash_command 须小写字母/数字/_/-；gates 为 {id,type,enabled,params} 数组（可空）；重名或 slash 冲突 409，管道校验失败 422。": {
    en: "id and slash_command must use lowercase letters/digits/_/-; gates is an array of {id,type,enabled,params} (may be empty); duplicate id/command → 409, invalid pipeline → 422.",
  },
  "已创建": { en: "Created" },
  "已更新": { en: "Updated" },
  "删除该自定义 loop？": { en: "Delete this custom loop?" },
  "确认删除": { en: "Confirm delete" },
  "已配置": { en: "configured" },
  "查看配置 JSON": { en: "Show config JSON" },
  "隐藏配置 JSON": { en: "Hide config JSON" },
  "loop: {m}": { en: "loop: {m}" },
  // ── LLM 调优面板（1.2.5 WorkerSpec llm* 字段，移植 dashboard #146）──
  "LLM 调优": { en: "LLM tuning" },
  "LLM 调优（重试与限流 / 流式超时）": { en: "LLM tuning (retry & rate limit / stream timeout)" },
  "LLM 调优参数": { en: "LLM tuning parameters" },
  "LLM 调优参数（Worker 覆盖团队默认）": { en: "LLM tuning (Worker overrides team defaults)" },
  "重试与限流（启动期生效，保存后需重建容器）": {
    en: "Retry & rate limit (applied at startup; requires container rebuild after save)",
  },
  "流式超时（热更新，保存后立即生效）": {
    en: "Stream timeout (hot update; takes effect immediately after save)",
  },
  "退避基数": { en: "Backoff base" },
  "退避上限": { en: "Backoff cap" },
  "最大并发请求数": { en: "Max concurrent requests" },
  "每分钟最大请求数": { en: "Max requests per minute" },
  "限流暂停": { en: "Rate-limit pause" },
  "限流抖动": { en: "Rate-limit jitter" },
  "获取许可超时": { en: "Acquire permit timeout" },
  "首段输出超时": { en: "First-content timeout" },
  "输出中断超时": { en: "Stream idle timeout" },
  "默认 {v}": { en: "default {v}" },
  "须为非负数字（整数或小数）": { en: "Must be a non-negative number (integer or decimal)" },
  "{label}：{message}": { en: "{label}: {message}" },
  "保存改动": { en: "Save changes" },
  "撤销": { en: "Revert" },
  "导出": { en: "Export" },
  "已保存（启动期参数需重建容器生效）": {
    en: "Saved (startup parameters require a container rebuild to take effect)",
  },
  "当前账号无权限读取该 Worker（需 L1）": {
    en: "The current account cannot read this Worker (L1 required)",
  },
  "只读：LLM 调优为 L1（管理员）操作，当前账号不可编辑": {
    en: "Read-only: LLM tuning is an L1 (admin) operation; the current account cannot edit it",
  },
  "未读到该 Worker 的 LLM 调优参数（Controller 升级后自动开放）": {
    en: "Could not read LLM tuning for this Worker (available after a Controller upgrade)",
  },
  "已预填当前生效值（Worker 覆盖 → 团队默认 → QwenPaw 默认）。修改即写入该 Worker 覆盖；改回继承值则清除覆盖。「重试与限流」改动需重建容器生效；「流式超时」即时生效。": {
    en: "Prefilled with the current effective value (Worker override → team default → QwenPaw default). Editing writes a Worker override; reverting to the inherited value clears it. 'Retry & rate limit' changes require a container rebuild; 'Stream timeout' applies immediately.",
  },
  "团队 LLM 调优（成员未单独设置时继承）": {
    en: "Team LLM tuning (inherited by members that do not set their own)",
  },
  "留空 = 不设置（成员继承 QwenPaw registry 默认）。保存仅发送改动的字段；「重试与限流」改动需重建容器生效，「流式超时」即时生效。": {
    en: "Blank = unset (members inherit the QwenPaw registry defaults). Save sends only changed fields; 'Retry & rate limit' changes require a container rebuild, 'Stream timeout' applies immediately.",
  },
  "连续失败最多重试几次（llm_max_retries）。": {
    en: "How many times to retry consecutive failures (llm_max_retries).",
  },
  "退避基数（秒）": { en: "Backoff base (s)" },
  "指数退避基数（llm_backoff_base）：第 n 次重试前等待 ≈ 基数 × 2^(n-1)。": {
    en: "Exponential backoff base (llm_backoff_base): wait ~ base * 2^(n-1) before retry n.",
  },
  "退避上限（秒）": { en: "Backoff cap (s)" },
  "指数退避上限（llm_backoff_cap），须 ≥ 退避基数。": {
    en: "Exponential backoff cap (llm_backoff_cap); must be >= the backoff base.",
  },
  "长期记忆后端": { en: "Memory backend" },
  // ── ──
  "L1-only 字段——当前账号没有 Controller 管理 token：L1 账号/密码登录只建立网关 Console 会话（与 Controller token 是两套凭证），无 token 时 L1 字段不可写（PUT 403）。获取 token 与配置方法见「设置」页。": {
    en: "L1-only fields — the current account has no Controller admin token: L1 account/password login only creates the gateway Console session (a different credential from the Controller token); without the token, L1 fields are read-only (PUT 403). See the Settings page for how to obtain and configure the token.",
  },
  "去设置": { en: "Open Settings" },
  "L1 账号/密码验证通过 = 已持有网关 Console 会话（模型下拉的 alias 可用）。但 Worker 运行配置的 L1 字段（并发限流/上下文管理/shell 组等）与 CRD 管理还需要 Controller 管理员 token——另一套凭证，密码不替代 token。": {
    en: "L1 account/password verified = gateway Console session held (model dropdown aliases available). Worker runtime L1 fields (rate limiting / context management / shell group, etc.) and CRD management still require the Controller admin token — a separate credential the password does not replace.",
  },
  "L1 账号/密码验证通过 = 已持有网关 Console 会话（模型下拉的 alias 可用）。但 Worker 运行配置的 L1 字段（并发限流/上下文管理/shell 组等）与团队/人员管理还需要 Controller 管理员 token——另一套凭证，密码不替代 token。": {
    en: "L1 account/password verification means a gateway Console session is held (model-dropdown aliases work). But Worker runtime L1 fields (concurrency limits / context management / shell groups, etc.) and Team/People management still require a Controller admin token — a separate credential; the password does not replace the token.",
  },
  "会话列表需要 Controller 管理员 token（当前账号未配置或不可达）": {
    en: "Session list requires the Controller admin token (not configured for the current account, or unreachable)",
  },
  "无该 Worker 访问权（跨团队或当前账号 scope 不含该 Worker）": {
    en: "No access to this worker (cross-team, or the current account scope does not include it)",
  },
  "未显式配置——显示运行时默认 40，保存后落库": {
    en: "Not explicitly configured — showing the runtime default of 40; persisted on save",
  },
  "L1 账号密码登录只带 Higress Console 会话（网关面），不含 Controller 管理 token（CRD/数据面）。请在 设置 → ① Controller 管理员 token 字段粘贴（部署宿主机取法：docker exec agentteams-controller cat /var/run/agentteams/cli-token）。": {
    en: "L1 account/password login only holds a Higress Console session (gateway side), not the Controller admin token (CRD / data plane). Paste the Controller admin token in Settings → ① Controller admin token (obtain on the deployment host: docker exec agentteams-controller cat /var/run/agentteams/cli-token).",
  },
  "当前没有可用的 Controller 管理凭据：L2/L3 Matrix 账号默认只读；旧版 Controller 1.2.6 请在 设置 →「旧版 Controller / 备用管理员 token」粘贴管理员 token（部署宿主机取法：docker exec agentteams-controller cat /var/run/agentteams/cli-token）。新版 Controller 的 L1 Matrix 账号登录后无需 token。": {
    en: "No usable Controller admin credential right now: L2/L3 Matrix accounts are read-only by default; for legacy Controller 1.2.6 paste an admin token in Settings → “Legacy Controller / fallback admin token” (obtain it on the deployment host: docker exec agentteams-controller cat /var/run/agentteams/cli-token). On a new Controller, an L1 Matrix account needs no token after login.",
  },
  /*  */
  "复制失败": { en: "Copy failed" },
  "最后活动 ↓": { en: "Last activity ↓" },
  "创建 ↓": { en: "Created ↓" },
  "名称 A-Z": { en: "Name A–Z" },
  "依赖图": { en: "Dependency graph" },
  "外部依赖": { en: "external deps" },
  "缩小": { en: "Zoom out" },
  "放大": { en: "Zoom in" },
  "复位": { en: "Reset" },
  "拖动调整项目列表宽度": { en: "Drag to resize the project list" },
  /*  */
  "正在加载原消息…": { en: "Loading original message…" },
  "开始按需加载，自动翻页定位到原消息": { en: "Starts on-demand loading; pages to the original message and jumps to it" },
  "技能": { en: "Skills" },
  "MCP": { en: "MCP" },
  "{n} Worker": { en: "{n} worker(s)" },
  "未显式分配": { en: "Not explicitly assigned" },
  "运行时已装载 {n}": { en: "{n} loaded at runtime" },
  "已分配 + 已物化": { en: "Assigned + materialized" },
  "仅物化（未显式分配）": { en: "Materialized only (not explicitly assigned)" },
  "运行时技能加载中…": { en: "Loading runtime skills…" },
  "未显式分配（CRD 分配层为空），但运行时已装载 {n} 个技能（团队层物化/内置恢复/镜像自带）——展开行查看明细": {
    en: "Nothing explicitly assigned (CRD assignment layer empty), but {n} skill(s) are loaded at runtime (team-layer materialization / builtin recovery / image-bundled) — expand the row for details",
  },
  "运行时技能列表不可用（Controller 未含该端点或当前身份无权限——分配层不受影响）": {
    en: "Runtime skill list unavailable (Controller lacks the endpoint or this identity has no access — the assignment layer is unaffected)",
  },
  "运行时已装载（物化层——实际可调用；分配层空而这里非空 = 团队层自动物化/内置恢复/镜像自带）": {
    en: "Loaded at runtime (materialization layer — actually callable; assignment layer empty while this is not = team-layer auto-materialization / builtin recovery / image-bundled)",
  },
  "首次打开加载频道编辑器…": { en: "Loading channel editor on first open…" },
  "首次打开加载工具面板…": { en: "Loading tools panel on first open…" },
  "资源管理": { en: "Resources" },
  "资源管理（技能 / MCP / 频道 / 工具）": { en: "Resources (Skills / MCP / Channels / Tools)" },
  // 顶部版本号 tooltip（前端=构建版本恒准；连接器=
  // /health 运行版本，进程未随安装重启时会滞后）。
  "插件版本 {v}": { en: "Plugin version {v}" },
  "正在加载更早的消息…": { en: "Loading earlier messages…" },
  // 。
  "上传": { en: "Upload" },
  "新建自定义技能": { en: "New custom skill" },
  "上传技能包（zip）": { en: "Upload skill package (zip)" },
  "目标团队": { en: "Target team" },
  "技能名（小写字母/数字/连字符）": {
    en: "Skill name (lowercase letters/digits/hyphens)",
  },
  "SKILL.md 正文（指令内容）": { en: "SKILL.md body (instructions)" },
  "上传进入该团队技能层；L1 可任意团队，L2 限本团队。上传经 skillscan 扫描（截拦即报原因）。": {
    en: "Uploads land in the team skill layer; L1 may target any team, L2 is limited to their own. Uploads pass skillscan (blocked uploads report the reason).",
  },
  "请选择目标团队": { en: "Pick a target team" },
  "请选择技能 zip 包": { en: "Pick a skill zip package" },
  "技能名需小写字母/数字/连字符（≤64）": {
    en: "Skill name must be lowercase letters/digits/hyphens (≤64)",
  },
  "上传失败（HTTP {s}）": { en: "Upload failed (HTTP {s})" },
  "已上传 {name}（{n} 文件{scan}）": { en: "Uploaded {name} ({n} files{scan})" },
  "扫描通过": { en: "scan passed" },
  "扫描有警告": { en: "scan warned" },
  "扫描跳过": { en: "scan skipped" },
  "前端 {f} · 连接器 {b}": { en: "UI {f} · connector {b}" },
  // ── per-worker 技能（物化层字段补全 + preload 开关）
  // 与拓扑「N人」右侧齿轮团队配置入口 ──
  "预加载": { en: "Preload" },
  "已分配": { en: "Assigned" },
  "仅物化": { en: "Materialized only" },
  "启用中": { en: "Enabled" },
  "已禁用": { en: "Disabled" },
  "物化来源（worker 实际装载渠道）": {
    en: "Materialization source (how the worker actually loaded it)",
  },
  "已开启 {skill} 预加载（常驻 system prompt）": {
    en: "Preload enabled for {skill} (resident in system prompt)",
  },
  "已关闭 {skill} 预加载": { en: "Preload disabled for {skill}" },
  "预加载调整失败": { en: "Failed to update preload policy" },
  "无权限调整该 Worker 技能预加载（当前身份只读——团队 Leader 只读 / L2 跨团队被拒）": {
    en: "No permission to adjust this worker's skill preload (read-only identity — team leader is read-only / L2 cross-team rejected)",
  },
  "预加载不可用（Worker 未装载该技能，或其 QwenPaw < 2.2.1 无 preload 端点）": {
    en: "Preload unavailable (worker has no such skill, or its QwenPaw < 2.2.1 lacks the preload endpoint)",
  },
  "Worker 技能服务不可达（Worker 未运行？）": {
    en: "Worker skill service unreachable (worker not running?)",
  },
  "预加载：技能全文常驻该 Worker 每个会话的 system prompt（有 per-session token 成本；QwenPaw ≥ 2.2.1；worker 侧热加载无需重启）": {
    en: "Preload: the full skill text stays in this worker's system prompt for every session (per-session token cost; QwenPaw ≥ 2.2.1; hot-reloaded on the worker, no restart)",
  },
  "配置团队（名称 / 描述 / 心跳间隔 / 成员模型）": {
    en: "Configure team (name / description / heartbeat / member models)",
  },
  "团队数据未加载或团队不存在——请刷新后重试": {
    en: "Team data not loaded or team missing — refresh and retry",
  },
  "未分组 Worker 模型（独立 Worker）": {
    en: "Ungrouped worker models (standalone workers)",
  },
  "没有未分组的 Worker": {
    en: "No ungrouped workers",
  },
  "模型已保存（重启 Worker 后生效）": {
    en: "Model saved (takes effect after the worker restarts)",
  },
  "只修改 model（PUT 合并语义：provider 等其它字段不动；留空=跟随集群默认）。": {
    en: "Only model is changed (PUT merge semantics: provider and other fields stay; empty = follow the cluster default).",
  },
  "二维码状态查询连续失败 {n} 次：Controller 频道代理需 ≥40s 长轮询（iLink 状态查询会挂起约 30s），当前 5s 超时会掐断；升级 Controller 后重试。": {
    en: "QR status polling failed {n} consecutive times: the Controller channel proxy needs a ≥40s long-poll (iLink holds the status call for ~30s); the current 5s timeout aborts it. Upgrade the Controller and retry.",
  },
  "模型 alias（留空=跟随集群默认）": {
    en: "Model alias (empty = follow cluster default)",
  },
  "留空=跟随默认（Higress Provider 名）": {
    en: "Empty = follow default (Higress provider name)",
  },
  "只改 model + Provider（PUT 合并语义：仅改动项下发，其它字段不动；留空=跟随集群默认）。Provider 自动跟随模型归属（configured alias）；模型与 Provider 不匹配不可保存。": {
    en: "Only model + provider change (PUT merge semantics: only changed fields are sent; empty = follow the cluster default). The provider automatically follows the model's owning provider (configured alias); a mismatched pair cannot be saved.",
  },
  // 工具分组卡片（16.29）：组名与空态。「文件/运行时/其他/启用/异步执行/
  // 需配置」复用既有域键（kb/creds/chat），不重复登记。
  "网络": { en: "Web" },
  "媒体": { en: "Media" },
  "智能体": { en: "Agents" },
  "迁移": { en: "Migration" },
  "无内置工具": { en: "No built-in tools" },
  // 16.31：Coding CLI 探测与安装语义（容器层安装、重建即丢）
  "CLI 安装在 Worker 容器内，容器重建后需重新安装": {
    en: "CLI is installed inside the Worker container; it must be reinstalled after a container rebuild",
  },
  // ── i18n 审计（2026-11-19）：审批 / 渠道 / 技能 / 环境面板补 en ──
  "智能": { en: "Smart" },
  "严格": { en: "Strict" },
  "{n} 项发现": { en: "{n} findings" },
  "钉钉": { en: "DingTalk" },
  "飞书": { en: "Lark" },
  "（{e}）——请先重试": { en: "({e}) — please retry first" },
  "(空对象)": { en: "(empty object)" },
  "——只读（收起行再展开或点「刷新」重试）": { en: " — read-only (collapse the row and re-expand, or click “Refresh” to retry)" },
  "——不可保存（收起行再展开或点「刷新」重试）": { en: " — cannot save (collapse the row and re-expand, or click “Refresh” to retry)" },
  "——不可保存": { en: " — cannot save" },
  "@scope/plugin@version 或插件包 spec": { en: "@scope/plugin@version or plugin package spec" },
  // ── 模型弹窗：网关解析与连通性探测 ──
  "网关解析": { en: "Gateway resolution" },
  "在用": { en: "In use" },
  "未选择模型": { en: "No model selected" },
  "Higress 路由：{route} → {provider} / {target}": {
    en: "Higress route: {route} → {provider} / {target}",
  },
  "Provider 类型：{type} · 协议：{protocol}": {
    en: "Provider type: {type} · protocol: {protocol}",
  },
  "该 alias 的路由绑定不可解析（provider 缺失或模型映射无效）": {
    en: "This alias's route binding cannot be resolved (missing provider or invalid model mapping)",
  },
  "同一 alias 命中多条路由，实际转发可能不确定": {
    en: "Multiple routes match this alias; actual forwarding may be ambiguous",
  },
  "Higress 内置 alias（尚未配置匹配路由）": {
    en: "Higress built-in alias (no matching route configured yet)",
  },
  "正在加载网关路由…": { en: "Loading gateway routes…" },
  "未在网关路由中解析（可能是本地/在服或在用模型）": {
    en: "Not resolved by a gateway route (may be a local/in-service/in-use model)",
  },
  "当前模型不在候选/网关路由中（需人工确认）": {
    en: "Current model is not in the candidate list or gateway routes (confirm manually)",
  },
  "探测上游连通性": { en: "Probe upstream connectivity" },
  "需选择 Provider 才能探测": { en: "Select a provider before probing" },
  "探测仅验证上游连通性，不代表 Worker 网关授权或模型能力": {
    en: "The probe only checks upstream connectivity; it does not prove Worker gateway authorization or model capabilities",
  },
  "探测成功：{m}": { en: "Probe succeeded: {m}" },
  "探测失败：{m}": { en: "Probe failed: {m}" },
  "外部管理": { en: "Externally managed" },
  "启动失败": { en: "Startup failed" },
  "等待人工确认": { en: "Waiting for human input" },
  "运行异常": { en: "Runtime error" },
  "镜像拉取失败 · {image}{status}": { en: "Image pull failed · {image}{status}" },
  "未上报可展示的错误详情": { en: "No displayable error detail was reported" },
};
