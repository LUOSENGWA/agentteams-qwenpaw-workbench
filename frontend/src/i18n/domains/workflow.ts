// workflow 域 i18n 字典（自 i18n.ts 按域拆分）：工作流与产物（看板/卡片/项目文件面板/干预/审批卡）。

export const workflowDict: Record<string, {
 en: string }> = {
  "工作流拓扑": { en: "Workflow Topology" },
  "选择项目查看其房间": { en: "Select a project to view its rooms" },
  // ── 阶段 1「项目→房间」导航：项目页左栏 / 项目概览 ──
  "搜索项目": { en: "Search projects" },
  "来源房": { en: "Source room" },
  "任务房": { en: "Task room" },
  "项目群（{n}）": { en: "Project rooms ({n})" },
  "来源房（{n}）": { en: "Source rooms ({n})" },
  "任务房（{n}）": { en: "Task rooms ({n})" },
  "尚未登记房间": { en: "No rooms registered yet" },
  "未加入——暂无法打开聊天": { en: "Not joined — chat cannot be opened yet" },
  "取消选中项目": { en: "Deselect project" },
  "项目房间（{n}）": { en: "Project rooms ({n})" },
  "房间为快照派生（rooms 端点未部署）": {
    en: "Rooms derived from snapshot (rooms endpoint not deployed)",
  },
  "该项目尚未登记房间——项目群/任务房创建后会出现在这里": {
    en: "No rooms registered for this project yet — they appear here once project/task rooms are created",
  },
  "计划类型": { en: "Plan type" },
  "协调者": { en: "Coordinator" },
  "暂无项目——项目经 projectflow 登记后显示": {
    en: "No projects yet — they appear once registered via projectflow",
  },
  // ── 第二批：产物页 / 运维 / 管理 / 工作流 / 树 ──
  "项目产物": { en: "Project Artifacts" },
  "信号事件（SIG-*）": { en: "Signal events (SIG-*)" },
  "Controller 未部署信号事件读取端点（#1405 只写不读；需补只读端点后此处自动出现）": {
    en: "This Controller does not expose the signal-events read endpoint (#1405 writes only; the panel appears once the read endpoint ships).",
  },
  "暂无信号事件——读取端点已接通，SIG-* 事件写入后自动出现": {
    en: "No signal events yet — the read endpoint is live; SIG-* events appear here once written.",
  },
  "名称 A→Z": { en: "Name A–Z" },
  "全部团队": { en: "All teams" },
  "图": { en: "Graph" },
  "团队范围": { en: "Team scope" },
  "真实 DAG": { en: "Real DAG" },
  "项目 {n} 个": { en: "{n} project(s)" },
  "暂无可见产物项目": { en: "No visible artifact projects" },
  "暂无已登记项目——经 projectflow 登记的项目会显示在这里": {
    en: "No registered projects — projects registered via projectflow appear here",
  },
  "暂无项目产物——已登记项目的任务交付物会显示在这里（未登记项目只走下方房间附件扫描）": {
    en: "No project artifacts yet — deliverables of registered project tasks appear here (unregistered projects only via the room-attachment scan below)",
  },
  "该分类下还没有文件": { en: "No files in this category" },
  "已有 {n} 个项目，但任务图（nodes）全空——多为 planning 状态：项目刚建、任务在群聊 @mention 协调，未登记进 Controller 的任务 DAG": {
    en: "{n} project(s) listed but the task graph (nodes) is empty — usually planning state: tasks are coordinated via @mentions in the room, not yet registered in the Controller DAG",
  },
  "展开子任务": { en: "Expand subtasks" },
  "收起子任务": { en: "Collapse subtasks" },
  "打开任务房": { en: "Open task room" },
  "事件": { en: "Events" },
  "卡片": { en: "Cards" },
  "任务巡检": { en: "Task inspection" },
  "重新派发原任务": { en: "Re-dispatch original task" },
  "重新派发失败": { en: "Re-dispatch failed" },
  "无任务级明细——正源任务图有该任务，但 TaskMeta 未落盘（或 Matrix 降级轨无 tasks_detail）": {
    en: "No task-level detail — the project task graph has this task, but its TaskMeta is not on disk (or Matrix fallback track carries no tasks_detail)",
  },
  "摘要": { en: "Summary" },
  "验收结果": { en: "Result status" },
  "取消原因": { en: "Cancel reason" },
  "任务规格": { en: "Task spec" },
  "依赖任务": { en: "Depends on" },
  "状态转换（{n}，新→旧）": { en: "State transitions ({n}, newest first)" },
  "tracing 过滤提示": { en: "Tracing filter hint" },
  "值用于匹配 worker entry span 属性（tracing 后端为部署特定，不构造 URL）": {
    en: "Values match worker entry span attributes (tracing backend is deployment-specific; no URL is constructed)",
  },
  "下载失败": { en: "Download failed" },

  "房间列表": { en: "Room list" },
  "隐藏房间列表": { en: "Hide room list" },
  "显示房间列表": { en: "Show room list" },
  "拖动调整房间列表宽度": { en: "Drag to resize room list" },
  "项目/群列表": { en: "Project/group list" },
  "隐藏项目/群列表": { en: "Hide project/group list" },
  "显示项目/群列表": { en: "Show project/group list" },
  "拖动调整项目/群列表宽度": { en: "Drag to resize project/group list" },
  "选择左侧房间开始聊天": { en: "Pick a room on the left to start chatting" },

  "房间列表已隐藏——点左上角 ☰ 显示": {
    en: "Room list hidden — click ☰ at top-left to show",
  },
  "项目/群列表已隐藏——点左上角 ☰ 显示": {
    en: "Project/group list hidden — click ☰ at top-left to show",
  },
  "路由": { en: "Route" },
  "模型网关配置": { en: "Model gateway configuration" },
  "平台模型目录": { en: "Platform model catalog" },
  "模板数": { en: "Templates" },
  "模型模板（{n}）": { en: "Model templates ({n})" },
  "模型条目（{n}）": { en: "Model entries ({n})" },
  "搜索模型 / 模板 ID / 提供方": { en: "Search model / template ID / provider" },
  "最大输出": { en: "Max output" },
  "推理": { en: "Reasoning" },
  "计费": { en: "Billing" },
  "没有匹配的模型模板": { en: "No matching model templates" },
  "模型目录端点未部署": { en: "Model catalog endpoint is not deployed" },
  "当前身份无权读取模型目录": { en: "Current identity cannot read the model catalog" },
  "模型目录加载失败": { en: "Failed to load the model catalog" },
  "Higress Console（透传）": { en: "Higress Console (passthrough)" },
  "Controller 只读目录（#1242）": { en: "Controller read-only catalog (#1242)" },
  "数据不可用": { en: "Data unavailable" },
  "路由目录为空——检查 Higress 是否已配置 AI 路由": {
    en: "Route catalog is empty — check whether Higress has AI routes configured",
  },

  "仅 L1 管理员可查看只读路由目录（当前会话无权限）": {
    en: "Only L1 admins can view the read-only route catalog (current session lacks permission)",
  },
  "模型网关数据不可用——Console 会话未配置且 Controller 版本过旧（需含 #1242 路由目录端点）": {
    en: "Model gateway data unavailable — no Console session and the Controller predates the #1242 route catalog endpoint",
  },
  "AI 路由（{n}）": { en: "AI routes ({n})" },
  "上游提供商": { en: "Upstream provider" },
  "权重": { en: "Weight" },
  "上游提供商（权重）": { en: "Upstream provider (weight)" },
  "授权 Consumer": { en: "Allowed consumers" },
  "请求模型（alias）": { en: "Request model (alias)" },
  // P7b：alias 全集聚合块 + 目录源标注
  "可请求模型（alias 全集，{n}）": { en: "Requestable models (alias union, {n})" },
  "—（目录源无 alias 数据）": { en: "— (catalog source has no alias data)" },
  "LLM Provider（{n}）": { en: "LLM providers ({n})" },
  "Provider": { en: "Provider" },
  "暂无 AI 路由": { en: "No AI routes" },
  "暂无 Provider": { en: "No providers" },
  "暂无模型网关数据": { en: "No model gateway data" },
  "拓扑": { en: "Topology" },
  "请选择左侧项目": { en: "Select a project on the left" },
  "暂无拓扑数据——本项目可能还在 planning（Coordinator 起草计划中），计划生成后请重试": {
    en: "No topology data yet — this project may still be planning; retry after the plan is generated",
  },
  "外部依赖（非本项目）：{list}": { en: "External dep(s) (outside this project): {list}" },
  "项目任务依赖图": { en: "Project task dependency graph" },
  "依赖已满足（就绪，待开始）": { en: "Ready (dependencies satisfied)" },
  // P2：拓扑详情三区（dashboard WorkflowDetail 同语义）
  "任务分布": { en: "Task distribution" },
  "任务详情（{n}）": { en: "Task details ({n})" },
  "节点（{n}）": { en: "Nodes ({n})" },
  "产物 {a} · 状态转换 {b}": { en: "Deliverables {a} · transitions {b}" },
  "验收": { en: "Acceptance" },
  "Worker": { en: "Worker" },
  "角色": { en: "Role" },
  "模型": { en: "Model" },
  "用户": { en: "User" },
  "显示名": { en: "Display name" },
  "权限": { en: "Permission" },
  "可访问团队": { en: "Accessible teams" },
  "Manager": { en: "Manager" },
  "版本": { en: "Version" },
  "唤醒": { en: "Wake" },
  "休眠": { en: "Sleep" },
  "操作失败": { en: "Action failed" },
  "日志拉取失败": { en: "Failed to fetch logs" },
  "集群状态获取失败": { en: "Failed to fetch cluster status" },
  "暂无状态数据": { en: "No status data" },
  "加载日志中…": { en: "Loading logs…" },
  "（无日志行）": { en: "(no log lines)" },
  "Controller /api/v1/status（L1 视图，dashboard cluster-status 同源）": {
    en: "Controller /api/v1/status (L1 view, same source as dashboard cluster-status)",
  },
  "经 Controller Docker API 代理拉容器日志（dashboard debug-log 同源；需要管理员 token）": {
    en: "Container logs via Controller Docker API proxy (same as dashboard debug-log; admin token required)",
  },
  "刷新日志": { en: "Refresh logs" },
  "成员": { en: "Members" },
  // P8b：房间卡成员列表折叠
  "隐藏成员": { en: "Hide members" },
  "显示成员": { en: "Show members" },
  "@ 提及": { en: "@ Mention" },
  "复制 MXID": { en: "Copy MXID" },
  "隐藏工具": { en: "Hide tools" },
  "显示工具": { en: "Show tools" },
  "隐藏/显示 Agent 工具调用消息（read_file 等）": {
    en: "Show/hide Agent tool-call messages (read_file etc.)",
  },
  "查看成员": { en: "View members" },
  "已滚出历史": { en: "scrolled out of history" },
  "点击定位原消息": { en: "Click to jump to original message" },
  "原消息不在当前加载范围内": { en: "Original message not in loaded range" },
  "发起任务": { en: "New Task" },
  "表情": { en: "Emoji" },
  "文件发送失败": { en: "Failed to send file" },
  "个文件": { en: " file(s)" },
  "附件": { en: "Attachment" },
  "点击预览": { en: "Click to preview" },
  "消息": { en: "Message" },
  // ── 第七批：审批卡 / 产物验收 ──
  "批准": { en: "Approve" },
  "拒绝原因（可选）": { en: "Reason to deny (optional)" },
  "审批请求": { en: "Approval request" },
  "接受": { en: "Accept" },
  "修改意见": { en: "Revise" },
  "修改意见…": { en: "Revision notes…" },
  // ── 看板视图──
  "待办": { en: "To Do" },
  "已派发": { en: "Assigned" },
  "失败": { en: "Failed" },
  "未知": { en: "Unknown" },
  // 任务状态标签补全（ProjectSidebar 任务行状态 Tag 显示面；TASK_STATUS_LABEL 消费；
  // 其余 8 态键 = 既有条目跨域复用）。
  "阻塞": { en: "Blocked" },
  "依赖 {n} 项": { en: "Depends on {n}" },
  "暂无看板数据——Agent 以 DAG 模式（workflow_run nodes）执行任务后这里会显示任务看板": {
    en: "No board data yet — shown once agents run tasks in DAG mode (workflow_run nodes)",
  },
  // ── workflow 卡片──
  "参与 Worker": { en: "Workers" },
  "执行步骤": { en: "Steps" },
  "等待中": { en: "Waiting" },
  "已暂停": { en: "Paused" },
  "当前推进": { en: "Current" },
  "步骤 {n}": { en: "Step {n}" },
  "点击查看工作流": { en: "Click to open workflow" },
  "controller 正源，15s 轮询": { en: "controller source, 15s poll" },
  // ── 项目文件面板（）──
  "项目文件": { en: "Project files" },
  "结果": { en: "Result" },
  "结果产物": { en: "Result artifact" },
  "任务书": { en: "Spec" },
  "交付物": { en: "Deliverable" },

  "项目文件（任务结果/任务书/交付物，产物端点 产物端点）": {
    en: "Project files (task result/spec/deliverables via 产物端点 artifact API)",
  },
  "项目文件（任务结果/任务书/交付物，产物端点）": {
    en: "Project files (task result/spec/deliverables via artifact endpoint)",
  },
  "项目暂无已声明的文件（任务完成并产出结果后会显示）": {
    en: "No files declared yet — shown after tasks produce results",
  },
  // ── 干预三件套（任务取消 / 项目完成 / 重规划）──
  "完成项目": {
    en: "Complete Project",
  },
  "确认完成": {
    en: "Confirm",
  },
  "确认将项目标记为已完成？所有任务须已终止（完成/失败/阻塞/取消），否则上游会拒绝。完成后会通知项目群。": {
    en: "Mark this project as completed? All tasks must be in a terminal state (completed/failed/blocked/cancelled), otherwise the Controller will reject it. The project room will be notified.",
  },
  "项目已标记完成": {
    en: "Project marked as completed",
  },
  "完成失败": {
    en: "Complete failed",
  },
  "重规划": {
    en: "Replan",
  },
  "重规划项目（编辑任务 DAG）": {
    en: "Replan Project (edit task DAG)",
  },
  "提交重规划": {
    en: "Submit Replan",
  },
  "已按当前任务预填（不含 status）：保留的 taskId 省略字段将继承旧值，新增任务只需 taskId（可选 title/assignedTo/dependsOn）。重规划后项目通知群内。": {
    en: "Pre-filled from current tasks (no status): kept taskIds inherit their old values for omitted fields; new tasks only need taskId (optional title/assignedTo/dependsOn). The project room will be notified after replanning.",
  },
  "项目已重规划": {
    en: "Project replanned",
  },
  "重规划失败": {
    en: "Replan failed",
  },
  "任务 JSON 解析失败，请检查格式": {
    en: "Task JSON parse failed, please check the format",
  },
  "任务必须是 JSON 数组（[{taskId, ...}]）": {
    en: "Tasks must be a JSON array ([{taskId, ...}])",
  },
  "第 {n} 项缺少 taskId": {
    en: "Item {n} is missing taskId",
  },
  "取消任务": {
    en: "Cancel Task",
  },
  "确认取消": {
    en: "Confirm Cancel",
  },
  "取消将写入项目任务图并通知项目群；依赖此任务的任务将保持阻塞。": {
    en: "The cancel will be written into the project task graph and the project room will be notified. Tasks depending on this one stay blocked.",
  },
  "取消原因（必填，将通知团队）": {
    en: "Cancel reason (required, team will be notified)",
  },
  "任务已取消": {
    en: "Task cancelled",
  },
  "取消任务失败": {
    en: "Cancel task failed",
  },
  "取消此任务（须填原因，不可恢复）": {
    en: "Cancel this task (reason required, not reversible)",
  },
  // ── 工作流排序 / Element 对齐四件 ──
  "按状态": {
    en: "By status",
  },
  "编辑": {
    en: "Edit",
  },
  "撤回": {
    en: "Redact",
  },
  "退出": {
    en: "Leave",
  },
  "退出房间": {
    en: "Leave room",
  },
  "已编辑": {
    en: "edited",
  },
  "已撤回": {
    en: "Redacted",
  },
  "撤回失败": {
    en: "Redact failed",
  },
  "撤回这条消息？其他成员将看到「已撤回」": {
    en: "Redact this message? Other members will see it as redacted",
  },
  "正在编辑这条消息": {
    en: "Editing this message",
  },
  "取消编辑": {
    en: "Cancel edit",
  },
  "编辑消息…（Enter 保存，Shift+Enter 换行，Esc 取消编辑）": {
    en: "Edit message… (Enter to save, Shift+Enter for newline, Esc to cancel)",
  },
  "这条消息已被撤回": {
    en: "This message was redacted",
  },
  "退出房间「{name}」？": {
    en: "Leave room “{name}”?",
  },
  "退出并删除": { en: "Leave & delete" },
  "退出并删除「{name}」？": { en: "Leave and delete \"{name}\"?" },
  "退出并忘记该房间：本地不再保留其历史，列表不再显示。此操作不可撤销。系统团队房间可能被 Controller 调和器自动重新邀请。": { en: "Leave and forget this room: local history is dropped and it no longer appears in the list. This cannot be undone. System team rooms may be re-invited automatically by the Controller reconciler." },
  "已退出并删除房间": { en: "Left and deleted the room" },
  "已退出房间": { en: "Left the room" },
  "退出后不再接收该房间消息。系统团队房间可能被 Controller 调和器自动重新邀请；非系统房间需再次被邀请才能进入。": {
    en: "You will no longer receive messages from this room. System team rooms may be re-invited automatically by the Controller reconciler; other rooms require a new invite to rejoin.",
  },
  "已退出「{name}」": {
    en: "Left “{name}”",
  },
  "退出房间失败": {
    en: "Leave room failed",
  },
  "静音此房间": {
    en: "Mute this room",
  },
  "取消静音": {
    en: "Unmute",
  },
  "已静音该房间（@/任务通知不再推送）": {
    en: "Room muted (no more @/task notifications)",
  },
  "已取消静音": {
    en: "Room unmuted",
  },
  "静音设置失败": {
    en: "Mute setting failed",
  },
  "任务文件": { en: "Task files" },
  "任务文件不可用（旧 Controller 或服务不可达）": { en: "Task files unavailable (old Controller or service unreachable)" },
  "暂无任务文件": { en: "No task files" },
  "敏感": { en: "Sensitive" },
  "任务 Trace": { en: "Task trace" },
  "Trace 不可用（旧 Controller / 未配置 Langfuse / 非主任务）": { en: "Trace unavailable (old Controller / Langfuse not configured / not a main task)" },
  "traces {n} · evidence {e} · links {l} · gaps {g}": { en: "traces {n} · evidence {e} · links {l} · gaps {g}" },

  // ── 1.3.1 任务资源簇：人工验收卡 / 持续模式 / retry-execution / retry-handoff ──
  "任务验收": { en: "Task acceptance" },
  "人工验收": { en: "Human approval" },
  "待人工验收": { en: "Awaiting human approval" },
  "人工验收已通过": { en: "Human approval passed" },
  "人工验收已拒绝": { en: "Human approval declined" },
  "提交摘要": { en: "Submission summary" },
  "未接受": { en: "Not accepted" },
  "该提交已有不同的验收决定，请刷新任务后查看。": {
    en: "This submission already has a different decision; refresh the task.",
  },
  "审批卡缺少任务或提交信息": {
    en: "The approval card is missing task or submission information",
  },
  "审批卡信息不完整或已失效。": {
    en: "The approval card is incomplete or no longer valid.",
  },
  "当前身份无法审批，请确认已用任务请求人的账号登录。": {
    en: "This identity cannot approve; sign in as the task requester.",
  },
  "任务不存在，或当前 Controller 不支持任务验收决策。": {
    en: "The task does not exist, or this Controller does not support task acceptance decisions.",
  },
  "提交状态或审批卡已变化，请刷新任务后查看。": {
    en: "The submission or approval card has changed; refresh the task.",
  },
  "提交审批失败，请稍后重试。": {
    en: "Submitting the decision failed; try again later.",
  },
  "未收到有效回执，请刷新任务后重试。": {
    en: "No valid receipt received; refresh the task and retry.",
  },
  "已提交验收决定，等待确认": {
    en: "Decision submitted; awaiting confirmation",
  },
  "持续模式": { en: "Follow-up mode" },
  "未开启": { en: "Off" },
  "已开启": { en: "Enabled" },
  "等待巡检": { en: "Waiting for check" },
  "跟进中": { en: "Following up" },
  "核对目标": { en: "Checking goal" },
  "最近回报": { en: "Last report" },
  "步骤 {done}/{total}": { en: "Steps {done}/{total}" },
  "目标与验收条件": { en: "Goal and acceptance criteria" },
  "目标与验收条件（留空沿用任务目标）": {
    en: "Goal and acceptance criteria (leave empty to reuse the task goal)",
  },
  "开启持续模式": { en: "Enable follow-up mode" },
  "Leader 根据目标持续跟进，达标后停止巡检。开启不会增加操作权限。": {
    en: "The Leader keeps following up on the goal and stops watching once it is met. Enabling does not grant extra permissions.",
  },
  "Leader 最近一次读取目标失败，将自动重试。": {
    en: "The Leader failed to read the goal on its last check; it will retry automatically.",
  },
  "任务已暂停，恢复后才能开启持续模式。": {
    en: "The task is paused; resume it before enabling follow-up mode.",
  },
  "当前身份无法设置持续模式。": {
    en: "This identity cannot configure follow-up mode.",
  },
  "持续模式配置无效（目标过长或模式不受支持）。": {
    en: "Invalid follow-up configuration (goal too long or unsupported mode).",
  },
  "当前 Controller 不支持持续模式。": {
    en: "This Controller does not support follow-up mode.",
  },
  "任务状态已变化，请刷新后重试。": {
    en: "The task state has changed; refresh and retry.",
  },
  "持续模式设置失败，请稍后重试。": {
    en: "Setting follow-up mode failed; try again later.",
  },
  "持续模式设置失败：{d}": {
    en: "Setting follow-up mode failed: {d}",
  },
  "执行与恢复": { en: "Execution & recovery" },
  "执行代次 {n}": { en: "Execution generation {n}" },
  "执行状态": { en: "Execution state" },
  "待核对": { en: "Needs verification" },
  "已释放": { en: "Released" },
  "认领时间": { en: "Claimed" },
  "检查点时间": { en: "Checkpoint" },
  "工具操作待核实": { en: "Unverified tool operation" },
  "结果已保存": { en: "Result saved" },
  "交付": { en: "Delivery" },
  "待交付": { en: "Pending delivery" },
  "已交付": { en: "Delivered" },
  "已重试代次": { en: "Previous retries" },
  "观察到的进展": { en: "Observed progress" },
  "重新执行": { en: "Retry execution" },
  "重新执行「{title}」？": { en: "Retry “{title}”?" },
  "重新执行原因": { en: "Retry reason" },
  "重新执行原因（必填）": { en: "Retry reason (required)" },
  "确认重新执行": { en: "Confirm retry" },
  "原节点将留在历史记录中，由同一负责人重新执行。已完成的结果会保留，下游任务将等待新结果。已启动的工具可能仍在运行，请确认重复执行不会造成额外影响。": {
    en: "The original node stays in history and is re-run by the same owner. Completed results are kept and downstream tasks wait for the new result. Started tools may still be running; confirm that a rerun won't cause extra side effects.",
  },
  "已创建新的执行节点": { en: "A new execution node was created" },
  "已提交重新执行请求，正在同步任务": {
    en: "Retry request submitted; syncing the task",
  },
  "请先核实工具操作或已保存的结果，再重新执行。": {
    en: "Verify the tool operation or saved result before retrying.",
  },
  "执行待核对，暂不可重新执行。": {
    en: "Execution needs verification; it cannot be retried yet.",
  },
  "缺少任务所属团队或主任务信息，无法重新执行。": {
    en: "Missing the task's team or main task; cannot retry.",
  },
  "缺少团队、执行节点或重试原因。": {
    en: "Team, execution node or retry reason is missing.",
  },
  "当前身份无法重新执行该节点（需要管理员或团队管理员）。": {
    en: "This identity cannot retry this node (admin or team admin required).",
  },
  "当前 Controller 不支持重新执行执行节点。": {
    en: "This Controller does not support retrying execution nodes.",
  },
  "执行状态已变化，请刷新后重试。": {
    en: "The execution state has changed; refresh and retry.",
  },
  "无法重新执行：{d}": { en: "Cannot retry: {d}" },
  "重新执行失败，请稍后重试。": {
    en: "Retry failed; try again later.",
  },
  "任务启动失败": { en: "Task launch failed" },
  "重试派发": { en: "Retry handoff" },
  "正在派发…": { en: "Dispatching…" },
  "已重新派发原任务": { en: "Original task re-dispatched" },
  "失败派发标识不合法，无法重试。": {
    en: "The failed delivery id is invalid; cannot retry.",
  },
  "当前身份无法重试派发（需要管理员权限）。": {
    en: "This identity cannot retry the handoff (admin required).",
  },
  "当前 Controller 不支持重试派发。": {
    en: "This Controller does not support handoff retry.",
  },
  "该任务已不存在可重试的首轮派发。": {
    en: "This task no longer has a retryable first handoff.",
  },
  "无法重试派发：{d}": { en: "Cannot retry handoff: {d}" },
  "重新派发失败，请稍后重试。": {
    en: "Handoff retry failed; try again later.",
  },
  "读取任务状态失败": { en: "Failed to read task state" },

  // ── 任务房归档（AgentTeams 1.3.1 /task-rooms/*，Dashboard #427 / AT P1-8）──
  "已归档任务房": { en: "Archived task rooms" },
  "任务房归档": { en: "Task room archive" },
  "归档": { en: "Archive" },
  "取消归档": { en: "Unarchive" },
  "删除任务房": { en: "Delete task room" },
  "归档任务房「{name}」？": { en: "Archive task room “{name}”?" },
  "确认归档": { en: "Archive" },
  "永久删除任务房「{name}」？": {
    en: "Permanently delete task room “{name}”?",
  },
  "永久删除": { en: "Delete permanently" },
  "删除后任务房及其任务文件将永久移除，不可恢复；来源会话不受影响。": {
    en: "The task room and its task files will be permanently removed and cannot be restored; the source conversation is unaffected.",
  },
  "归档后所有成员将停止同步该任务房；历史消息和产物保留，可随时在「已归档任务房」恢复。": {
    en: "After archiving, all members stop syncing this task room. History and artifacts are kept and can be restored anytime from “Archived task rooms”.",
  },
  "归档仅停止所有成员同步该任务房，历史消息和产物保留，可随时恢复；删除会永久移除任务房及其任务文件，不可恢复。": {
    en: "Archiving only stops members from syncing this task room; history and artifacts are kept and it can be restored anytime. Deleting permanently removes the task room and its task files and cannot be undone.",
  },
  "已完成任务的任务房在长期闲置后会被 Controller 自动归档（默认 15 天，可由管理员调整或关闭），归档后可在本列表恢复。": {
    en: "Controller automatically archives completed task rooms after they stay idle (15 days by default; admins can adjust or disable it). Archived rooms can be restored from this list.",
  },
  "归档 ≠ 删除：归档可恢复，删除不可恢复。": {
    en: "Archive ≠ delete: archiving is reversible; deleting is permanent.",
  },
  "未归档": { en: "Not archived" },
  "已恢复任务房「{name}」": { en: "Restored task room “{name}”" },
  "已永久删除任务房「{name}」": {
    en: "Permanently deleted task room “{name}”",
  },
  "已提交归档，房间将不再同步": {
    en: "Archive submitted; the room will stop syncing",
  },
  "已取消归档，房间将重新出现": {
    en: "Unarchive submitted; the room will reappear",
  },
  "已提交删除，任务房及其文件将永久移除": {
    en: "Delete submitted; the task room and its files will be permanently removed",
  },
  "操作已提交，但未能确认状态，请刷新后查看。": {
    en: "The action was submitted but its state could not be confirmed; refresh to check.",
  },
  "当前身份无权归档或删除该任务房。": {
    en: "This identity cannot archive or delete this task room.",
  },
  "正在加载归档任务房…": { en: "Loading archived task rooms…" },
  "没有归档任务房": { en: "No archived task rooms" },
  "当前服务尚未支持任务房间归档，请升级 Controller 和 Matrix 服务。": {
    en: "Task room archiving is not supported by the current service; upgrade the Controller and Matrix service.",
  },
  "任务房不存在或已被删除。": {
    en: "The task room does not exist or has been deleted.",
  },
  "当前身份无权执行该任务房操作（需要管理员或所属团队管理员）。": {
    en: "This identity cannot perform this task room action (admin or owning-team admin required).",
  },
  "任务房仍有进行中的任务，或任务文件尚未清理完成，请稍后重试。": {
    en: "The task room still has running tasks, or its task files have not finished cleaning up; try again later.",
  },
  "Controller 认证失败，请重新登录后再试。": {
    en: "Controller authentication failed; sign in again and retry.",
  },
  "任务房或请求参数不合法。": {
    en: "The task room or request parameters are invalid.",
  },
  "Controller 不可达或内部错误，请稍后重试。": {
    en: "The Controller is unreachable or returned an internal error; try again later.",
  },
  "未收到有效回执，请刷新后重试。": {
    en: "No valid receipt was received; refresh and retry.",
  },
  "Controller 凭据不可用，请检查配置。": {
    en: "Controller credentials are unavailable; check the configuration.",
  },
  "操作失败，请稍后重试。": { en: "The operation failed; try again later." },

  // ── Worker 运行诊断（AgentTeams 1.3.1 /monitoring/worker/{name}，#418/P2-1）──
  "Worker 运行诊断": { en: "Worker runtime diagnostics" },
  "正在读取运行状态…": { en: "Reading runtime state…" },
  "诊断暂不可用，请刷新重试。": {
    en: "Diagnostics are unavailable; refresh and retry.",
  },
  "无法确认对应的 Worker，请检查任务分配和 Controller 版本。": {
    en: "Could not confirm the matching Worker; check the task assignee and Controller version.",
  },
  "无法确认对应的 Worker：任务分配不唯一，或当前 Controller 不支持 Worker 运行诊断；请检查任务分配和 Controller 版本。": {
    en: "Could not confirm the matching Worker: the task assignee may be ambiguous, or this Controller does not support Worker runtime diagnostics; check the task assignee and Controller version.",
  },
  "以下记录来自 Worker {name}，可能与本次任务无关。": {
    en: "The following records come from Worker {name} and may be unrelated to this task.",
  },
  "最近一次退出": { en: "Last exit" },
  "OOMKilled（内存不足）": { en: "OOMKilled (out of memory)" },
  "原因未记录": { en: "Reason not recorded" },
  "退出码 {code}": { en: "Exit code {code}" },
  "退出时间未记录": { en: "Exit time not recorded" },
  "退出时内存上限 {size}": { en: "Memory limit at exit {size}" },
  "退出时内存上限未记录": { en: "Memory limit at exit not recorded" },
  "运行环境未保留退出记录": {
    en: "The runtime did not retain an exit record",
  },
  "当前状态 · {state} · 重启 {n} 次": {
    en: "Current state · {state} · restarts {n}",
  },
  "当前内存上限 {size}": { en: "Current memory limit {size}" },
  "内存上限未记录": { en: "Memory limit not recorded" },
  "内存": { en: "Memory" },
  "采样于 {time}": { en: "Sampled at {time}" },
  "暂无运行数据": { en: "No runtime data" },
  "当前身份无权查看 Worker 运行诊断（需要管理员）。": {
    en: "This identity cannot view Worker runtime diagnostics (admin required).",
  },
  "当前 Controller 不支持 Worker 运行诊断。": {
    en: "This Controller does not support Worker runtime diagnostics.",
  },
  // UI-14：Worker 运行态枚举映射（未知值回退原文）。
  "已退出": { en: "Exited" },
  "已终止": { en: "Terminated" },
  "移除中": { en: "Removing" },

  // ── 任务产物下载卡（org.agentteams.task_artifact，#414 / AT P1-3）──
  "任务产物": { en: "Task artifact" },
  "下载任务文件": { en: "Download task file" },
  "大文件": { en: "Large file" },
  "可能含有敏感信息，请确认后下载。": {
    en: "May contain sensitive information; confirm before downloading.",
  },
  "确认下载": { en: "Confirm download" },
  "下载中…": { en: "Downloading…" },

  // ── 任务验收卡补充（Dashboard #422）──
  "提交详情": { en: "Submission details" },
  "仅对本次提交生效": { en: "Applies only to this submission" },
  "批准交付": { en: "Approve delivery" },
  "拒绝交付": { en: "Reject delivery" },
  "确认批准交付": { en: "Confirm approval" },
  "确认拒绝交付": { en: "Confirm rejection" },
  "确认批准交付？批准后本次验收进入终态。": {
    en: "Approve delivery? This review decision is final.",
  },
  "确认拒绝交付？拒绝后本次验收进入终态，无法撤回。": {
    en: "Reject delivery? This review decision is final and cannot be undone.",
  },
  "确认批准": { en: "Confirm approval" },
  "确认拒绝": { en: "Confirm rejection" },
  // ── UI-14：人工验收 review.status 枚举映射（未知值回退原文）──
  "评审结果": { en: "Review result" },
  "评审中": { en: "In review" },
  "需修订": { en: "Revision requested" },
  "已阻塞": { en: "Blocked" },
  "已失败": { en: "Failed" },
  // ── UI-14：RuntimeApprovalCard severity 枚举映射（未知值回退原文）──
  "严重": { en: "Critical" },
  "高": { en: "High" },
  "中": { en: "Medium" },
  "低": { en: "Low" },
  "提示": { en: "Info" },

  // ── beta2 P2-8（AT 1.3.1 /tasks/{id}/meta 写保护 403 hints）──
  "以下字段由服务端维护（只读），请在对应专用动作中修改：": {
    en: "The following fields are maintained by the server (read-only); change them through the dedicated action:",
  },
  "以下只读字段被修改，保存已阻止：{fields}": {
    en: "Read-only fields were changed; saving is blocked: {fields}",
  },
  "持续模式（Persist）请在任务巡检抽屉修改。": {
    en: "Change Persist mode in the task inspection drawer.",
  },
  "归档/删除状态由服务端维护，请在任务操作中使用归档或删除。": {
    en: "Archive/delete state is server-owned; use archive or delete from the task actions.",
  },
  "任务计划与分配由服务端维护，请使用任务计划动作。": {
    en: "The task plan and assignments are server-owned; use the task plan action.",
  },
  "验收/评审结果由服务端维护，请使用验收或驳回动作。": {
    en: "Acceptance/review results are server-owned; use accept or reject.",
  },
  "决策/待审批字段由服务端维护，请通过审批或验收动作处理。": {
    en: "Decision/pending-approval fields are server-owned; use the approval or acceptance actions.",
  },
  "任务通知由服务端维护。": { en: "Task notifications are server-owned." },
  "任务文件索引由服务端维护，请使用任务文件接口。": {
    en: "The task file index is server-owned; use the task file API.",
  },
  "任务提交信息由服务端维护，请使用任务提交动作。": {
    en: "Task submission data is server-owned; use the task submit action.",
  },
  "任务完成信息由服务端维护，请使用任务完成动作。": {
    en: "Task completion data is server-owned; use the task complete action.",
  },
  "已取消任务为终态，取消信息由服务端维护。": {
    en: "A cancelled task is terminal; cancellation state is server-owned.",
  },
  "任务来源与回复路由由服务端维护。": {
    en: "Task origin and reply routing are server-owned.",
  },
  "任务状态由生命周期动作维护，请使用审批/验收/取消等专用动作。": {
    en: "Task status is maintained by lifecycle actions; use approval, acceptance or cancel.",
  },
  "服务端拒绝了这次修改（403）：{hint}": {
    en: "The server rejected this change (403): {hint}",
  },
  "服务端拒绝了这次修改（403）：该字段由服务端维护或当前账号无权修改，请使用对应专用动作。": {
    en: "The server rejected this change (403): the field is server-owned or this account may not change it; use the dedicated action.",
  },
  "无权限修改 meta（403）；请检查登录身份或使用专用动作。": {
    en: "No permission to change meta (403); check your sign-in or use the dedicated action.",
  },
  "登录已失效（401）；请重新登录后再保存。": {
    en: "Sign-in expired (401); sign in again before saving.",
  },
  "若是他人或服务端刚更新，请点「重新载入」获取最新版本。": {
    en: "If someone else or the server just updated it, click Reload to get the latest version.",
  },
  "（服务端：{detail}）": { en: " (server: {detail})" },
  "新建任务": { en: "New task" },
  "新建任务步骤": { en: "New task steps" },
  "创建项目与房间，并把需求作为首条消息": { en: "Create a project and room, then send the brief as the first message" },
  "把需求发进已有项目的房间": { en: "Send the brief into an existing project room" },
  "项目/房间": { en: "Project / Room" },
  "需求描述": { en: "Requirement description" },
  "需求": { en: "Requirement" },
  "入口": { en: "Entry" },
  "发起人": { en: "Requester" },
  "任务标题": { en: "Task title" },
  "一句话说明要做什么": { en: "One sentence describing what to do" },
  "做什么 / 为什么 / 完成标准（1-2000 字）": { en: "What / Why / done-when (1-2000 chars)" },
  "期望完成（可选）": { en: "Expected completion (optional)" },
  "期望时间/里程碑（自由文本）": { en: "Expected time / milestone (free text)" },
  "选择团队/Leader/Manager 入口": { en: "Select a team / Leader / Manager entry" },
  "选择既有项目": { en: "Select an existing project" },
  "新建项目": { en: "New project" },
  "既有项目": { en: "Existing project" },
  // 注册 intake 通道语义（beta9.95）：L1 面优先用已注册 LeaderDMRoomID，
  // 不再恒「建专用房间」——文案只描述房间强关联 + 首条消息语义（两态均真）。
  "将向所选项目房间发送需求消息": { en: "Sends a requirement message into the selected project room" },
  "暂无既有项目（controller 未接入或尚无项目）": { en: "No existing projects (controller not connected, or none yet)" },
  "既有项目列表加载失败（controller 未接入或无项目）": { en: "Failed to load projects (controller not connected or none exist)" },
  "请选择团队/Leader/Manager 入口": { en: "Please select a team / Leader / Manager entry" },
  "请选择一个既有项目": { en: "Please select an existing project" },
  "请输入任务标题": { en: "Please enter a task title" },
  "标题超过上限（100 字）": { en: "Title exceeds the limit (100 chars)" },
  "请输入需求描述": { en: "Please enter the requirement description" },
  "描述超过上限（2000 字）": { en: "Description exceeds the limit (2000 chars)" },
  "所选项目无关联房间（无法发送需求）": { en: "The selected project has no linked room (cannot send the requirement)" },
  "intake 消息发送失败：{e}（房间已就绪，可手动补发）": { en: "Intake message send failed: {e} (the room is ready — you can resend manually)" },
  "项目创建失败：{e}（可重试——房间会复用）": { en: "Project creation failed: {e} (retry — the room is reused)" },
  "注册要求": { en: "Registration requirement" },
  "项目创建端点不可用（controller 未部署 /api/v1/projects）": { en: "Project create endpoint unavailable (controller has no /api/v1/projects)" },
  "项目已存在（id 冲突）": { en: "Project already exists (id conflict)" },
  "无该团队访问权限（项目创建被拒）": { en: "No access to this team (project create rejected)" },
  "项目创建参数校验失败": { en: "Project create failed validation" },
  "项目创建失败": { en: "Project creation failed" },
  "上一步": { en: "Back" },
  "下一步": { en: "Next" },
  "确认发起": { en: "Confirm & start" },
  "需求将作为首条消息发进房间，并与新项目强关联（room_id）": { en: "The requirement will be sent as the first message into the room, strongly linked to the new project (room_id)" },
  // ── i18n 审计（2026-11-19）：工作流看板 / 模型目录 / 时间格式化 ──
  // （「未命名任务」2026-11-24 beta9.18 迁 kanban 域 = 跨域重复键清偿，spread 序 winner 值不变）
  "节点": { en: "Node" },
  "{m}月{d}日 {hh}:{mm}": { en: "{m}-{d} {hh}:{mm}" },
  "{l}（点击巡检：明细/依赖/状态转换/tracing）": {
    en: "{l} (click to inspect: details / dependencies / state transitions / tracing)",
  },
  "目标：": { en: "Goal:" },
  "停止条件：": { en: "Stop condition:" },
  "前缀:": { en: "Prefix:" },
  "（按路由匹配）": { en: "(matched by route)" },
  "{n}（{m} 映射）": { en: "{n} ({m} mappings)" },
  "{n}（{w}%）": { en: "{n} ({w}%)" },
  // ── 0.5.2-beta3：#1651 任务执行 / 恢复记录（task meta execution 块）──
  "运行时执行": { en: "Runtime execution" },
  "可恢复任务": { en: "Recoverable task" },
  "运行时交接恢复": { en: "Recovered via runtime handoff" },
  "读取任务执行状态失败": { en: "Failed to read task execution state" },
  "待核验": { en: "Needs verification" },
  "实例": { en: "Instance" },
  "进程": { en: "Process" },
  "检查点 v{v} · 已完成 {n} / 剩余 {m}": { en: "Checkpoint v{v} · {n} done / {m} left" },
  "核验操作：{s}": { en: "Operation: {s}" },
  "已核验": { en: "Verified" },
  "已启动": { en: "Started" },
  "已投递": { en: "Delivered" },
  "待投递": { en: "Delivery pending" },
  "保存于": { en: "Saved at" },
  "恢复由 worker 自动认领：实例重启或交接完成后，该实例的 worker 重新认领并续跑（worker 侧恢复协议；本面板只读，无手动续跑动作）": {
    en: "Recovery is claimed automatically by the worker: after an instance restart or handoff completes, that instance's worker re-claims and continues (worker-side recovery protocol; this panel is read-only and offers no manual resume action).",
  },
  // ── 0.5.2-beta7.1 缺陷5：看板两行分组 / 搜索 / 移出 ──
  "任务流程": { en: "Task Flow" },
  "需要关注": { en: "Needs Attention" },
  "搜索任务标题 / 项目 / 负责人 / ID…": {
    en: "Search task title / project / assignee / ID…",
  },
  "{shown}/{total}": { en: "{shown}/{total}" },
  "未找到匹配任务": { en: "No matching tasks" },
  "移出": { en: "Move out" },
  "移出看板": { en: "Move out of board" },
  "移出看板（从项目任务图删除，经 replan 提交，不可恢复）": {
    en: "Remove from the project task DAG (submitted via replan); cannot be undone",
  },
  "确认移出": { en: "Confirm move out" },
  "已移出看板": { en: "Moved out of board" },
  "移出失败": { en: "Move out failed" },
  "移出失败：项目当前有进行中/待验收任务，或计划非 DAG/项目非 active——请等任务完成（或先取消）后再移出": {
    en: "Move out failed: the project has in-progress/submitted tasks, or the plan is not a DAG / the project is not active — wait for tasks to finish (or cancel them first), then move out",
  },
  "将把该任务从项目任务图中删除（经 replan 提交剩余任务清单）；依赖它的任务将失去该前置依赖。与「取消」不同，移出不保留任务节点，操作不可恢复。": {
    en: "This removes the task from the project task DAG (the remaining task list is submitted via replan); dependent tasks lose this prerequisite. Unlike \"Cancel\", moving out does not keep a task node and cannot be undone.",
  },

  // ── 0.5.2-beta7.1 缺陷3：产物页单一 MFGraph 正源 ──
  "MFGraph 产物": { en: "MFGraph Artifacts" },
  "子项目": { en: "Subproject" },
  "端点未部署": { en: "Endpoint not deployed" },
  "{n} 个": { en: "{n}" },
  "新建子项目": { en: "New subproject" },
  "创建子项目": { en: "Create" },
  "项目ID": { en: "Project ID" },
  "添加子节点": { en: "Add child" },
  "新建子节点": { en: "New child node" },
  "子项目名称": { en: "Subproject name" },
  "子项目已创建": { en: "Subproject created" },
  "子项目已删除": { en: "Subproject deleted" },
  "确定删除？": { en: "Confirm delete?" },
  "含子节点删除": { en: "Delete with children" },
  "删除子项目": { en: "Delete subproject" },
  "确定删除「{n}」？有子节点时会被拒绝。": {
    en: "Delete \"{n}\"? Nodes with children are rejected.",
  },
  "知识库 L2 团队只读视图待接入": {
    en: "L2 team knowledge view pending",
  },
  "当前 Knowledge 页只提供 L1 管理视图（manager tree/graph 为 L1-only）；L2 团队作用域知识面待服务端 scoped API 接入后开放。": {
    en: "This page currently exposes the L1 management view only (manager tree/graph are L1-only). The scoped L2 knowledge surface opens once the server-side scoped API lands.",
  },
  "暂无子项目——项目树 API 创建后显示": {
    en: "No subprojects yet — they appear after the project tree API creates them",
  },
  "文件数": { en: "Files" },
  "房间（{n}）": { en: "Rooms ({n})" },
  "未绑定": { en: "unbound" },
  "无工作区": { en: "no workspaces" },
  "项目树不可用": { en: "Project tree unavailable" },
  "MFGraph 未接通": { en: "MFGraph offline" },
  "最近活跃": { en: "Recent activity" },
  "从左侧选择一个项目或房间": {
    en: "Select a project or room on the left",
  },
  "该房间未绑定 MFGraph 项目——无法列出产物": {
    en: "Room not bound to an MFGraph project — no artifacts to list",
  },
  "MFGraph 未接通——工作区列表不可用": {
    en: "MFGraph offline — workspace list unavailable",
  },
  "该项目暂无工作区": { en: "No workspaces for this project yet" },
  "文件列表加载失败": { en: "Failed to load file list" },
  // 0.5.2-beta7.2：raw 内容 API 后，旧「无内容体」两键退役（二进制判定
  // 改为 content-type + 扩展名，raw 字节总能预览/下载）。
  "二进制文件——暂不可内联预览，请下载查看": {
    en: "Binary file — no inline preview; use download",
  },
  "文件加载失败：{d}": { en: "Failed to load file: {d}" },
  "下载失败：{d}": { en: "Download failed: {d}" },
  "MFGraph 网关路由未接通（Controller 尚无 /api/v1/mfgraph 路由）——产物面板暂不可用": {
    en: "MFGraph gateway route not wired (Controller lacks /api/v1/mfgraph route) — artifacts panel unavailable",
  },
  // 0.5.2-beta7.2：not_deployed 退役（404 JSON 细分为 no_project /
  // contract_gap / not_found，见 mfgraph.ts classifyFailure）。
  "MFGraph 鉴权失败（401/403）——请检查内核鉴权配置": {
    en: "MFGraph auth failed (401/403) — check kernel auth config",
  },
  "MFGraph ID 格式错误（26 位 ULID 校验失败）——客户端数据异常，请刷新": {
    en: "MFGraph ID format error (26-char ULID validation failed) — client data anomaly, refresh",
  },
  "MFGraph 需要项目上下文（X-Atf-Project）——请从项目视图进入后重试": {
    en: "MFGraph requires project context (X-Atf-Project) — enter via a project view and retry",
  },
  "MFGraph 不支持该端点（模块版本漂移或端点表变更）——请核对内核版本": {
    en: "MFGraph endpoint unsupported (module version drift / endpoint-table change) — check kernel version",
  },
  "MFGraph 资源未找到（跨项目访问或快照已失效）": {
    en: "MFGraph resource not found (cross-project access or expired snapshot)",
  },
  "暂无工作区（MFGraph 无产物事件）": {
    en: "No workspaces (no MFGraph artifact events)",
  },
  "MFGraph 暂不可用": { en: "MFGraph temporarily unavailable" },
  // ── beta9.19 F3 · dashboard 看板卡体富信息（SC/agentteams-dashboard
  // tasks-section.tsx TaskCard 卡体 port）── 验收结果徽章标签中「成功 /
  // 需修订 / 阻塞」复用既有字典键（millforge/workflow/admin 域，避免跨文件
  // 重键触 i18n 门红），此处只收唯一标签 + 相对时间/来源/子任务进度行键。
  "刚刚": { en: "just now" },
  "{n} 分钟前": { en: "{n} min ago" },
  "{n} 小时前": { en: "{n} h ago" },
  "成功 (附注)": { en: "Success (notes)" },
  "子任务 {c}/{t} 完成": { en: "Subtasks {c}/{t} done" },
  "来源:": { en: "Source:" },

  // ── 拓扑三级视图（D+ 派生拓扑，2026-11-24）──
  // 注：团队/项目/任务/项目群/进行中/阻塞/完成 等通用键在 general/kanban/
  // chat/admin 域已有唯一定义（i18n 门要求跨域键唯一），此处不重复声明。
  "执行者": { en: "Executor" },
  "显示执行者": { en: "Show executor nodes" },
  "显示执行者节点与执行关系": { en: "Show executor nodes and execution links" },
  "节点左条 = 状态": { en: "Node left bar = status" },
  "项目总图": { en: "Portfolio" },
  "子项目图": { en: "Project graph" },
  "最近": { en: "Recent" },
  "拖动排序": { en: "Drag to reorder" },
  "没有匹配的项目": { en: "No matching projects" },
  "任务 DAG": { en: "Task DAG" },
  // "项目群" 通用键在 kanban 域已有定义（跨域唯一）。
  "团队范围（ACL）": { en: "Team scope (ACL)" },
  "全部可见（ACL）": { en: "All visible (ACL)" },
  "关系": { en: "links" },
  "归属视图（非依赖关系）": { en: "Affiliation view (not dependencies)" },
  // 进行中/阻塞/完成 通用键在 chat/admin/kanban 域已有定义（跨域唯一）。
  "所属": { en: "Belongs to" },
  "包含": { en: "Contains" },
  "项": { en: "items" },
  "暂无拓扑数据——项目/任务登记后自动出现": { en: "No topology data yet — it appears once projects/tasks are registered" },
  "点击圆点查看该点：状态 / 计数 / 关系": { en: "Tap a dot to see its status, counts and relations" },
  "点击节点卡片查看状态 / 计数 / 关系": { en: "Click a node card to see its status, counts and relations" },

  // ── beta9.40 B-4：项目转换事件流（服务侧 F1 /projects/{uid}/events，B25/B26 双面）──
  "转换事件（{n}）": { en: "Transition events ({n})" },
  "转换事件读取端点未部署": {
    en: "Transition-events read endpoint not deployed on this controller",
  },
  "暂无转换事件——任务状态变化写入后自动出现": {
    en: "No transition events yet — they appear once task state changes are written",
  },

  // ── beta9.28：项目房间可点/可加入 + 房间归属分类 + 工作流右栏动作 ──
  "团队级房间（{n}）": { en: "Team-level rooms ({n})" },
  "未选择项目——先选择左侧项目查看该项目房间（项目群 / 任务房 / 源房 / DM）": {
    en: "No project selected — pick a project on the left to see its rooms (project group / task room / source room / DM)",
  },
  "暂无团队级房间——选择左侧项目查看该项目房间": {
    en: "No team-level rooms — pick a project on the left to see its rooms",
  },
  "团队：{team}": { en: "Team: {team}" },
  "归属：{team}": { en: "Belongs to: {team}" },
  "归属：{project} · {team}": { en: "Belongs to: {project} · {team}" },
  "按项目/团队归属过滤：未归属房间不展示": {
    en: "Filtered by project/team attribution: unattributed rooms are hidden",
  },
  "已隐藏 {n} 个来源未知房间": { en: "{n} unknown-origin room(s) hidden" },
  "未加入——点击加入后打开聊天": { en: "Not joined — click Join to open the chat" },
  "加入": { en: "Join" },
  "加入并打开": { en: "Join & open" },
  "加入失败：{e}": { en: "Join failed: {e}" },
  "DM": { en: "DM" },
  "DM（群）": { en: "DM (group)" },
  "DM（私聊）": { en: "DM (direct)" },
  "群聊（{n}）": { en: "Groups ({n})" },
  "全部（{n}）": { en: "All ({n})" },
  "私聊（{n}）": { en: "DMs ({n})" },
  "打开任务看板": { en: "Open task board" },
  "打开该项目的工作流看板/拓扑": {
    en: "Open this project's workflow board / topology",
  },
  "看板/拓扑": { en: "Board / topology" },
  "在工作流看板/拓扑中打开": { en: "Open in workflow board / topology" },

  // ── beta9.30 拓扑重设计（T1-T6）：项目页右栏拓扑面 / 节点详情 / 右栏宽度 ──
  "选中左侧项目后，这里显示该项目的任务拓扑": {
    en: "Select a project on the left to see its task topology",
  },
  "任务看板：全部项目与任务按状态分列；点击任务卡查看巡检与产物": {
    en: "Task board: all projects and tasks grouped by status; click a task card for inspection and artifacts",
  },
  "在产物中打开": { en: "Open in artifacts" },
  "拖动调整工作流/产物栏宽度": { en: "Drag to resize the workflow/artifacts panel" },
  "横向": { en: "Horizontal" },
  "纵向": { en: "Vertical" },
  "点击节点查看该任务的详情": {
    en: "Click a node to see the task details",
  },
  "元信息": { en: "Metadata" },
  "上游依赖": { en: "Upstream" },
  "下游节点": { en: "Downstream" },
  "房间归属": { en: "Room" },
  "该节点暂无事件": { en: "No events for this node yet" },
  "该节点尚未关联任务明细": {
    en: "No task detail is linked to this node yet",
  },
  "打开房间": { en: "Open room" },
  "已加入，但房间列表尚未同步——请稍后刷新重试": {
    en: "Joined, but the room list has not synced yet — refresh and retry in a moment",
  },

  // ── beta9.31 T7：MFGraph git 风格图（产物 tab「图形」子视图）──
  "图形": { en: "Graph" },
  "该项目暂无 MFGraph 事件——模块已接通，等待首个 workspace 提交": {
    en: "No MFGraph events for this project yet — the module is connected, waiting for the first workspace commit",
  },
  "MFGraph 未接通——图形不可用": {
    en: "MFGraph is not connected — the graph is unavailable",
  },
  "MFGraph 事件加载失败": { en: "Failed to load MFGraph events" },
  "{ev} 个事件 · {ws} 条分支线": {
    en: "{ev} events · {ws} branch lanes",
  },
  "未归属工作区": { en: "Unattributed workspace" },
  "点击查看快照详情": { en: "Click to view the snapshot detail" },
  "该事件无快照": { en: "No snapshot for this event" },
  "快照详情": { en: "Snapshot detail" },
  "快照详情加载失败": { en: "Failed to load the snapshot detail" },
  "该快照暂无文件": { en: "This snapshot has no files yet" },
  "作者": { en: "Author" },
  // ── beta9.33：房间加入错误语义化 + 项目页右栏作用域空态 ──
  "该房间属于服务器 {s}（非本环境），无法加入": {
    en: "This room belongs to server {s} (not this environment) and cannot be joined",
  },
  "登录状态已失效——请刷新页面后重试": {
    en: "Session expired — reload the page and retry",
  },
  "该房间为私有且当前账号未被邀请，无法直接加入": {
    en: "This room is private and your account has not been invited — it cannot be joined directly",
  },
  "无法连接该房间所在服务器（房间可能已失效或服务器名不匹配）": {
    en: "Cannot reach the server hosting this room (the room may be stale or its server name does not match)",
  },
  "选中左侧项目后，这里显示该项目的产物": {
    en: "Select a project in the left column to show its artifacts here",
  },
  "项目作用域": { en: "Project scope" },
  // beta9.41 P11：首页工作流总图面（全高 Drawer，TOPO-Q5 裁定）。
  "工作流总图": { en: "Workflow overview" },
  "点项目节点进入项目页，点任务节点巡检": {
    en: "Click a project node to open its page; click a task node to inspect",
  },
  // beta9.48（WORKFLOW-GRAV-REDESIGN D2/D3/D6）：拓扑边三型图例 + 卡住/空态/规格。
  "卡住": { en: "Stuck" },
  "执行": { en: "Executes" },
  "归属": { en: "Affiliation" },
  "规格": { en: "Spec" },
  "该项目还没有任务": { en: "This project has no tasks yet" },
  "服务域任务行 / DAG 节点登记后自动出现": {
    en: "Service task rows / DAG nodes will appear automatically once registered",
  },
  // beta9.132：首页/项目页共用聚合拓扑（AggregateTopology）新增文案。
  "任务组": { en: "Task group" },
  "项目主房": { en: "Project main room" },
  "未分配任务组": { en: "Unassigned tasks" },
  "未归属主任务": { en: "Orphan tasks" },
  "图例": { en: "Legend" },
  "图例与操作": { en: "Legend and controls" },
  "查看图例与操作": { en: "View legend and controls" },
  "执行中（流光）": { en: "Running (flow)" },
  "已指派": { en: "Assigned" },
  "已完成": { en: "Completed" },
  "阻塞/失败": { en: "Blocked / failed" },
  "重置视图": { en: "Reset view" },
  "适应画布": { en: "Fit view" },
  "工作流拓扑画布": { en: "Workflow topology canvas" },
  "鼠标滚轮缩放": { en: "Mouse wheel zoom" },
  "鼠标滚轮：缩放；Ctrl/⌘+滚轮仍缩放；Shift+滚轮横向滚动": {
    en: "Mouse wheel: zoom; Ctrl/⌘+wheel still zooms; Shift+wheel scrolls sideways",
  },
  "鼠标滚轮：纵向滚动；Ctrl/⌘+滚轮缩放；Shift+滚轮横向滚动": {
    en: "Mouse wheel: scrolls vertically; Ctrl/⌘+wheel zooms; Shift+wheel scrolls sideways",
  },
  "触控板：双指滑动平移；捏合缩放": {
    en: "Trackpad: two-finger scroll pans; pinch zooms",
  },
  "拖动空白处平移；触屏单指平移、双指捏合；键盘 +/− 缩放、方向键平移、F 适应画布、0 回到 100%": {
    en: "Drag empty space to pan. Touch: one-finger pan, two-finger pinch. Keyboard: +/− zoom, arrows pan, F fit, 0 reset to 100%",
  },
  "浏览器可能无法区分鼠标滚轮与触控板双指滑动；个别设备行为可能不同。": {
    en: "Browsers may not distinguish a mouse wheel from two-finger trackpad scrolling; behavior may vary by device.",
  },
  "拖动调整高度": { en: "Drag to resize height" },
  "双击查看详情": { en: "Double-click for details" },
  "双击打开项目页": { en: "Double-click to open project" },
  "双击巡检任务": { en: "Double-click to inspect task" },
  "直接下级": { en: "Direct children" },
  "状态分布": { en: "Status distribution" },
  "状态历史": { en: "Status history" },
  "项目 ID": { en: "Project ID" },
  "团队 ID": { en: "Team ID" },
  "节点 ID": { en: "Node ID" },
  "任务数": { en: "Task count" },
  "项目关系图": { en: "Project map" },
  "全屏": { en: "Full screen" },
  "全屏项目关系图": { en: "Full-screen project map" },
  "展开子拓扑": { en: "Expand subgraph" },
  "收起子拓扑": { en: "Collapse subgraph" },
  "打开群": { en: "Open room group" },
  "所属项目": { en: "Project" },
  "下级": { en: "Children" },
  "事件流": { en: "Event timeline" },
  "暂无事件": { en: "No events" },
  "信号事件": { en: "Signal events" },
  "暂无信号事件": { en: "No signal events" },
  "房间": { en: "Room" },
  "计划": { en: "Planned" },
  "标识": { en: "ID" },
  "当前项目拓扑": { en: "Current project topology" },
  "当前项目：{p}": { en: "Current project: {p}" },
  "从左侧项目树选择项目后显示图形": { en: "Select a project from the left project tree to display the graph" },
  "全部分组": { en: "All groups" },
  "筛选分组": { en: "Filter by group" },
  "分组管理": { en: "Group management" },
  "暂无分组": { en: "No groups yet" },
  "上移": { en: "Move up" },
  "下移": { en: "Move down" },
  "管理分组": { en: "Manage groups" },
  "取消置顶": { en: "Unpin" },
  "新建分组": { en: "New group" },
  "分组操作": { en: "Group actions" },
  "项目操作": { en: "Project actions" },
  "筛选": { en: "Filters" },
  "筛选与排序": { en: "Filter & sort" },
  "拖到这里移出分组": { en: "Drop here to remove from group" },
  "分组": { en: "Group" },
  "分组名称": { en: "Group name" },
  "移入分组": { en: "Move to group" },
  // ：固定来源分组（QwenPaw 会话 cron/subagents 分组等价物；
  // 来自 project meta source 分类，无来源/歧义不归组）。
  "定时任务": { en: "Cron" },
  "子代理": { en: "Subagents" },
  "Manager 派发": { en: "Manager dispatch" },
  // ── 项目页右栏「历史」：快照历史 + 任务转换事件（两个独立数据源）──
  "历史": { en: "History" },
  "项目历史": { en: "Project history" },
  "快照历史": { en: "Snapshot history" },
  "转换事件": { en: "Transition events" },
  "操作人": { en: "Operator" },
  "原始 JSON（只读）": { en: "Raw JSON (read-only)" },
  "（内容过长，已截断显示）": { en: "(Content too long — truncated)" },
  "该快照没有可显示的摘要字段——下面是原始 JSON": {
    en: "This snapshot has no summary fields to display — the raw JSON follows",
  },
  "该控制器未提供项目历史读取端点——快照历史不可用": {
    en: "This Controller does not expose the project history read endpoint — snapshot history is unavailable",
  },
  "该项目不在快照历史存储中——可能是不存在或快照已被清理；服务域项目的快照由服务面读取": {
    en: "This project is not in the snapshot history store — it may not exist or its snapshots were pruned; service-plane snapshots are read from the service",
  },
  "项目不在快照历史存储中，无法读取快照": {
    en: "The project is not in the snapshot history store; the snapshot cannot be read",
  },
  "项目 id 跨团队重名——请带上团队信息后重试": {
    en: "Project ID is ambiguous across teams — retry with the team information",
  },
  "该快照已不存在——可能已被清理": { en: "The snapshot no longer exists — it may have been pruned" },
  "该控制器未提供单快照读取端点": {
    en: "This Controller does not expose the single-snapshot read endpoint",
  },
  "快照历史加载失败：{e}": { en: "Failed to load snapshot history: {e}" },
  "快照详情加载失败：{e}": { en: "Failed to load the snapshot detail: {e}" },
  "事件流加载失败：{e}": { en: "Failed to load the event timeline: {e}" },
  "暂无快照——项目创建与干预（暂停/恢复/重规划等）写入后会出现在这里": {
    en: "No snapshots yet — they appear here once a project is created or an intervention (pause/resume/replan/…) is recorded",
  },
  "选中左侧项目后，这里显示该项目的快照历史与任务转换事件": {
    en: "Select a project in the left column to show its snapshot history and task transition events here",
  },
  "数据来源：快照历史 = 对象存储的干预快照（旧代际项目）+ 服务域的 project_history_snapshots（project.created 与状态转换）；任务转换事件 = 服务域任务状态事件流": {
    en: "Sources: snapshot history = object-storage intervention snapshots (legacy projects) + service-plane project_history_snapshots (project.created and state transitions); task transition events = the service-domain task status event stream",
  },
  "隐藏项目右栏（工作流/产物/历史）": {
    en: "Hide project side rail (workflow / artifacts / history)",
  },
  "显示项目右栏（工作流/产物/历史）": {
    en: "Show project side rail (workflow / artifacts / history)",
  },
  "收起项目右栏": { en: "Collapse project side rail" },
  "展开项目右栏": { en: "Expand project side rail" },
  // ── 项目成员 / ACL 管理（ProjectMembersModal）──
  "项目成员": { en: "Project members" },
  "项目所有者": { en: "Project owner" },
  "所有者": { en: "Owner" },
  "管理员": { en: "Admin" },
  "审核者": { en: "Reviewer" },
  "贡献者": { en: "Contributor" },
  "读者": { en: "Reader" },
  "所有者团队：{team}": { en: "Owner team: {team}" },
  "所有者仅存在于历史字段，尚无直接成员行。": {
    en: "The owner exists only in legacy fields; there is no direct owner member row yet.",
  },
  "该项目尚未设置所有者。": { en: "No owner is set for this project yet." },
  "该项目尚无所有者；L1 管理员可添加一名人类成员并选择「所有者」补齐，之后由所有者转让。": {
    en: "This project has no owner yet; an L1 admin can add a human member with the “Owner” role to establish one, after which ownership moves via transfer.",
  },
  "项目成员接口不可用": { en: "Project member API unavailable" },
  "当前 Controller 未提供项目 ACL 接口，或该项目对当前账号不可见（404）。": {
    en: "This Controller does not expose the project ACL API, or the project is not visible to this account (404).",
  },
  "加载项目成员失败": { en: "Failed to load project members" },
  "正在加载项目成员…": { en: "Loading project members…" },
  "当前仅可查看项目成员": { en: "You can only view project members" },
  "只有项目所有者/管理员或 L1 管理员可以修改成员；实际权限由后端校验。": {
    en: "Only project owners/admins or L1 admins can modify members; the backend verifies permissions.",
  },
  "添加授权": { en: "Add access" },
  "principal 用户名或 human_uid": { en: "principal username or human_uid" },
  "人员列表不可用（通常需要 L1 管理员权限）；可直接输入 principal 用户名或 human_uid。": {
    en: "People list unavailable (usually requires L1 admin); type the principal username or human_uid directly.",
  },
  "团队（名称或 team_uid）": { en: "Team (name or team_uid)" },
  "团队列表不可用；可直接输入团队名或 team_uid。": {
    en: "Team list unavailable; type the team name or team_uid directly.",
  },
  "直接成员（{n}）": { en: "Direct members ({n})" },
  "团队授权（{n}）": { en: "Team grants ({n})" },
  "尚无直接成员": { en: "No direct members yet" },
  "尚无团队授权": { en: "No team grants yet" },
  "工作区范围：{scope}": { en: "Workspace scope: {scope}" },
  "workspace_scope 由服务端登记，是否执行以及执行范围以服务端为准。": {
    en: "workspace_scope is recorded by the service; whether and how it is enforced is decided by the service.",
  },
  "转让所有权": { en: "Transfer ownership" },
  "权限不足（403）": { en: "Permission denied (403)" },
  "项目或成员不存在（404）": { en: "Project or member not found (404)" },
  "操作冲突（409）": { en: "Conflict (409)" },
  "请求无效": { en: "Invalid request" },
  "服务端错误": { en: "Server error" },
  "网络请求失败": { en: "Network request failed" },
  "请输入 principal": { en: "Enter a principal" },
  "请输入团队名或 team_uid": { en: "Enter the team name or team_uid" },
  "已添加成员": { en: "Member added" },
  "已添加团队授权": { en: "Team grant added" },
  "已更新成员角色": { en: "Member role updated" },
  "已更新团队权限": { en: "Team access updated" },
  "已移除成员": { en: "Member removed" },
  "已移除团队授权": { en: "Team grant removed" },
  "已转让项目所有权": { en: "Project ownership transferred" },
  "已退出项目": { en: "Left the project" },
  "移除项目成员？": { en: "Remove project member?" },
  "将移除「{name}」的项目直接成员身份；团队授权仍可能赋予其访问权限。": {
    en: "Removes “{name}” as a direct project member; team grants may still grant access.",
  },
  "移除团队授权？": { en: "Remove team grant?" },
  "将移除团队「{team}」的项目授权（{mode}）。": {
    en: "Removes team “{team}” project grant ({mode}).",
  },
  "转让项目所有权？": { en: "Transfer project ownership?" },
  "将把项目所有权转让给「{name}」；转让后你将成为项目管理员。此操作不可撤销。": {
    en: "Transfers project ownership to “{name}”; you become project admin afterward. This cannot be undone.",
  },
  "转让": { en: "Transfer" },
  "退出项目？": { en: "Leave project?" },
  "退出后将失去当前项目的直接成员权限；团队授权需要管理员移除。": {
    en: "Leaving removes your direct project membership; a team grant must be removed by an admin.",
  },
  "退出项目": { en: "Leave project" },
  "项目所有者需先转让所有权才能退出。": {
    en: "The project owner must transfer ownership before leaving.",
  },
  "返回项目产物": { en: "Back to project artifacts" },
  "项目成员已被其他人修改（412），请刷新后重试": {
    en: "Project members were changed by someone else (412). Refresh and retry.",
  },
  "项目成员已被其他人修改，已刷新，请重试": {
    en: "Project members were changed by someone else; refreshed. Please retry.",
  },
  "任务评审": { en: "Task review" },
  "评审备注": { en: "Review note" },
  "评审备注（必填）": { en: "Review note (required)" },
  "评审作用于当前提交": { en: "Review applies to the current submission" },
  "读取任务评审失败": { en: "Failed to load task review" },
  "请填写评审备注": { en: "Enter a review note" },
  "退回修改": { en: "Request revision" },
  "已接受": { en: "Accepted" },
  "已退回修改": { en: "Revision requested" },
  "等待人工确认：请在任务房的审批卡上批准或拒绝该提交。": {
    en: "Waiting for human approval: approve or reject this submission on the approval card in the task room.",
  },
  "人工确认已通过": { en: "Human approval granted" },
  "人工确认已拒绝": { en: "Human approval declined" },

  "返工": { en: "Rework" },
  "返工要求（必填）": { en: "Rework requirements (required)" },
  "返工原因（必填，将通知团队）": { en: "Rework reason (required; notifies the team)" },
  "确认返工": { en: "Confirm rework" },
  "已提交返工": { en: "Rework submitted" },
  "返工失败": { en: "Rework failed" },
  "将重新打开该执行步骤及依赖它的下游；上游和并行任务的结果保留。": {
    en: "This will reopen the execution step and its dependent downstream steps; upstream and parallel results are preserved.",
  },
  "重新打开该执行步骤及依赖它的下游": { en: "Reopen this execution step and its downstream dependents" },

  "审批详情": { en: "Approval details" },
  "查看全文": { en: "View full text" },
  "详情": { en: "Details" },


  // task status / history vocabulary shared by cards and inspection
  "已准备": { en: "Prepared" },
  "主任务节点": { en: "Main task" },
  "子任务节点": { en: "Subtask" },
  "准备任务": { en: "Prepare task" },
  "派发任务": { en: "Assign task" },
  "开始任务": { en: "Start task" },
  "提交任务": { en: "Submit task" },
  "验收任务": { en: "Review task" },
  "验收通过": { en: "Accept task" },
  "验收退回": { en: "Reject task" },
  "退回返工": { en: "Request rework" },
  "完成任务": { en: "Complete task" },
  "续租": { en: "Renew lease" },
  "租约到期": { en: "Lease expired" },
  "{n} 个任务组": { en: "{n} task groups" },
  "{n} 个任务": { en: "{n} tasks" },
  "上级任务": { en: "Parent task" },
  "技术信息": { en: "Technical details" },
  "任务 ID": { en: "Task ID" },
  "1 个任务组": { en: "1 task group" },
  "1 个任务": { en: "1 task" },
  "未命名项目": { en: "Unnamed project" },
  "未命名子项目": { en: "Unnamed subproject" },
  "未命名群": { en: "Unnamed room" },
  "暂无子项目或任务": { en: "No subprojects or tasks yet" },
  "展开子项目和任务": { en: "Expand subprojects and tasks" },
  "收起子项目和任务": { en: "Collapse subprojects and tasks" },
  "归属：{project}": { en: "Belongs to: {project}" },
  "任务组 → 房间 → 任务；悬停看概览，单击展开；": { en: "Task groups → rooms → tasks; hover for a quick overview, click to expand;" },
  "蓝色虚线箭头 = 任务依赖": { en: "Blue dashed arrow = task dependency" },
  "项目 → 任务组 → 房间 → 任务；悬停看概览，单击展开；双击项目进项目页、其他节点看详情；▸ 展开子拓扑；": { en: "Projects → task groups → rooms → tasks; hover for a quick overview, click to expand; double-click a project for its page, other nodes for details; ▸ expands the subgraph;" },
  // ── 本次执行输入（9.575）──
  "本次执行输入（只读）": { en: "Execution input (read-only)" },
  "约 {n} tokens": { en: "About {n} tokens" },
  "合计约 {n} tokens（估算，字符数/4）": { en: "Total about {n} tokens (estimate, chars/4)" },
  "条": { en: "entries" },
  "历史记录": { en: "History" },
  // ── 模板版本面板（9.595–9.599）──
  "模板版本加载失败": { en: "Failed to load template versions" },
  "查看版本 v{n} 的差异": { en: "View diff for version v{n}" },
  "差异加载失败": { en: "Failed to load diff" },
};
