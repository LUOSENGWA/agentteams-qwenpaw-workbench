// 「管理」页域 i18n 字典（10/29 管理页重构 P8）：原「团队管理 + 运维 + 审计」
// 三顶层 tab 合并为「管理」页后的新增文案（P0–P6 引入；旧 tab 既有键留在
// 原域字典，此处只收本重构新增、且全库字典无键的中文字符串）。

export const manageDict: Record<string, { en: string; zh?: string }> = {
  "部署请求已发送到 Manager": { en: "Deployment request sent to Manager" },
  "部署请求未确认": { en: "Deployment request was not confirmed" },
  "GitHub 授权": { en: "GitHub authorization" },
  "优先复用已有授权。缺少授权时，请在 Manager 私聊的安全输入卡片中填写令牌。": { en: "Reuse existing authorization first. If missing, enter the token in the secure-input card in the private Manager chat." },
  "使用当前集群默认模型": { en: "Use the current cluster default model" },
  "先发布或复用四份角色技能，再创建成员。四个角色统一使用 Codex，工具审批默认自动通过。": { en: "Publish or reuse the four role skills before creating members. All four roles use Codex, and tool approval defaults to auto-approve." },
  "填写 owner/repository，或粘贴 GitHub 仓库链接。": { en: "Enter owner/repository, or paste a GitHub repository URL." },
  "按当前助手提醒周期检查新 Issue，等你确认后再创建任务。": { en: "New issues are checked on the current assistant reminder cadence; tasks are created only after your confirmation." },
  "支持仓库链接或 owner/repository。": { en: "Accepts a repository URL or owner/repository." },
  "清单 v{version} · {description}": { en: "Manifest v{version} · {description}" },
  "用作 Agent 名称前缀。": { en: "Used as the Agent name prefix." },
  "留空使用当前集群默认模型": { en: "Leave blank to use the current cluster default model" },
  "修改": { en: "Modified" },

  // ── beta9.33：「产物管理」全页域（全项目 + MFGraph 总管理面，L1-only）──
  "产物管理": { en: "Artifact Management" },

  // ── 文件列表：Finder 风格列 ──
  "类型": { en: "Kind" },
  "详细类型": { en: "Detailed type" },
  "文件夹": { en: "Folder" },
  "图片": { en: "Image" },
  "文档": { en: "Document" },
  "文本": { en: "Text" },
  "表格": { en: "Spreadsheet" },
  "数据": { en: "Data" },
  "视频": { en: "Video" },
  "音频": { en: "Audio" },
  "压缩包": { en: "Archive" },
  "代码": { en: "Code" },

  // ── 模型授权：多选式录入（F-CFG-4）──
  "选择 Provider（可多选，输入可搜索）": { en: "Select providers (multi, searchable)" },
  "选择模型（可多选，输入可搜索）": { en: "Select models (multi, searchable)" },
  "先选 Provider，再选模型": { en: "Pick providers first, then models" },
  "未选择 = 不授权（fail-closed）": { en: "Nothing selected = no grants (fail-closed)" },

  // ── 运行时配置：能力桶与 face 标题（F-CFG-3）──
  "该运行时没有这部分配置面": { en: "This runtime exposes no fields for this section" },
  "网关": { en: "Gateway" },
  "自动化": { en: "Automation" },
  "技能与插件": { en: "Skills & plugins" },
  "浏览器": { en: "Browser" },
  "可观测": { en: "Observability" },
  "界面": { en: "Interface" },
  "提供方": { en: "Providers" },
  "终端": { en: "Terminal" },
  "数据库": { en: "Database" },
  "语音": { en: "Voice" },
  "安全": { en: "Security" },


  // ── 运行时配置面板（C2 / F-CFG-2）──
  "显示高级": { en: "Show advanced" },
  "已改 {n} 项": { en: "{n} changed" },
  "{n} 个命中": { en: "{n} matches" },
  "暂无可配置字段": { en: "No configurable fields" },
  "删除会话": { en: "Delete session" },
  "删除后该会话的事件时间线不可恢复；worker 会重启以重建房间映射。": { en: "The event timeline is not recoverable; the worker restarts to rebuild room mappings." },
  "删除会话失败": { en: "Failed to delete the session" },
  "运行时绑定（只读）": { en: "Runtime binding (read-only)" },
  "插件/包": { en: "Plugins/packages" },
  "固定 --no-approve（RPC 模式）": { en: "fixed --no-approve (RPC mode)" },
  "使用 Worker Plugins 卡管理": { en: "managed by the Worker Plugins card" },
  "DSH_PERMISSION_MODE（Approval mode 卡）": { en: "DSH_PERMISSION_MODE (Approval mode card)" },
  "房间会话": { en: "Room session" },
  "每个 Matrix 房间一个会话（chat 即会话）": { en: "One session per Matrix room (chat is the session)" },
  "暂无会话": { en: "No sessions yet" },
  "其他会话": { en: "Other sessions" },
  "该 worker 还没有会话": { en: "This worker has no sessions yet" },
  "选择左侧会话查看对话内容": { en: "Select a session on the left to read the conversation" },
  "该会话暂无可见消息": { en: "No visible messages in this session" },
  "房间会话 · 子代理会话（对话=会话）": { en: "Room sessions and subagent sessions (chat = session)" },
  "读取会话详情失败": { en: "Failed to read the session detail" },
  "会话详情": { en: "Session detail" },
  "父会话": { en: "Parent session" },
  "会话（Sessions）": { en: "Sessions" },
  "读取会话失败": { en: "Failed to read sessions" },
  "当前 controller 版本不支持会话清单": { en: "This controller version does not expose the session inventory" },
  "暂无法读取会话清单": { en: "Session inventory is unavailable for now" },
  "该 worker 还没有会话（每收到一条消息生成一个房间会话）": { en: "This worker has no sessions yet (one room session is created per message)" },
  "个人": { en: "Personal" },
  "{n} 条事件": { en: "{n} events" },
  "每 Matrix 房间一个会话 · 含子代理深度（只读）": { en: "One session per Matrix room · subagent depth included (read-only)" },
  "核心适配器不可移除": { en: "Core adapter cannot be removed" },
  "读取插件配置失败": { en: "Failed to read plugin configuration" },
  "配置必须是合法 JSON 对象": { en: "Configuration must be a valid JSON object" },
  "已保存：需重启 DSH 进程加载新配置": { en: "Saved: restart the DSH process to load the new configuration" },
  "保存插件配置失败": { en: "Failed to save plugin configuration" },
  "插件配置：{p}": { en: "Plugin configuration: {p}" },
  "间隔": { en: "Interval" },
  "模型心跳（Worker 字段，异步生效）": { en: "Model heartbeat (worker field, applies asynchronously)" },
  "自主检查（heartbeat）": { en: "Autonomous checks (heartbeat)" },
  "启用模型心跳": { en: "Enable model heartbeat" },
  "已保存：控制器异步 reconcile 后生效（最小间隔 30m）": { en: "Saved: the controller reconciles asynchronously (minimum interval 30m)" },
  "由控制器 Worker 字段驱动；保存后异步 reconcile（含容器重建或配置刷新），最小间隔 30m。": { en: "Driven by the worker field; the controller reconciles asynchronously after saving (container recreation or config refresh). Minimum interval 30m." },
  "上下文": { en: "Context" },
  "记忆": { en: "Memory" },
  "嵌入模型": { en: "Embedding model" },
  "工具执行级别": { en: "Tool execution level" },
  "LLM 重试": { en: "LLM retry" },
  "LLM 限流": { en: "LLM rate limiter" },

  // ── 页壳 / 导航──
  "管理": { en: "Manage" },
  "管理导航": { en: "Manage navigation" },
  "收起左栏": { en: "Collapse rail" },
  "展开左栏": { en: "Expand rail" },
  "人员管理": { en: "People" },
  "CRD 管理": { en: "CRD Management" },
  "集群管理": { en: "Cluster Management" },

  // ── 团队域（P1/P3）──
  "搜索团队 / 成员…": { en: "Search teams / members…" },
  "搜索团队 / 成员": { en: "Search teams / members" },
  "匹配成员": { en: "Matching members" },
  "暂无团队": { en: "No teams yet" },
  "去 CRD 管理创建团队": { en: "Create a team in CRD management" },
  "加入团队房间后这里显示你的团队结构": {
    en: "Join a team room and your team structure appears here",
  },
  "无匹配团队 / 成员": { en: "No matching teams / members" },
  "管理数据未就绪": { en: "Admin data not ready" },
  "该团队不是 Team CR（如「未分组」），千锻注入需要团队目标": {
    en: "This team is not a Team CR (e.g. “Ungrouped”); Millforge injection needs a team target",
  },
  "千锻": { en: "Millforge" },
  "注入 / 模块更新 / 历史": { en: "Inject / module updates / history" },
  "团队设置": { en: "Team Settings" },
  "更换团队头像": { en: "Change team avatar" },
  "更换 Worker 头像": { en: "Change worker avatar" },
  "更换 Manager 头像": { en: "Change manager avatar" },
  "恢复默认": { en: "Reset to default" },
  "已恢复默认头像": { en: "Avatar reset to default" },
  "头像已保存，但尚未同步到其他设备": { en: "Avatar saved, but not yet synced to other devices" },
  "重试同步": { en: "Retry sync" },
  "头像已重置，但尚未同步到其他设备": { en: "Avatar reset, but not yet synced to other devices" },
  "选择预设或上传图片；保存后写入共享存储并同步到团队主房间。": { en: "Pick a preset or upload an image. Saving stores it in shared storage and syncs the team main room." },
  "头像删除失败": { en: "Failed to delete avatar" },
  "选择预设或上传图片；保存后写入共享存储。": {
    en: "Pick a preset or upload an image; it is saved to shared storage.",
  },
  "所选团队已不在最新数据中": { en: "Selected team no longer in the latest data" },
  "回团队列表": { en: "Back to team list" },
  "所选 Worker 已不在最新数据中": { en: "Selected worker no longer in the latest data" },
  "回团队拓扑": { en: "Back to team topology" },
  "选择 Worker / 团队": { en: "Select a worker / team" },
  "点中栏 Worker 节点后这里显示详情": {
    en: "Pick a worker node in the middle column to show details here",
  },
  "团队设置加载中…": { en: "Loading team settings…" },
  // Worker/Manager lifecycle phase 标签（后端枚举值 → 可翻译键；phaseMeta 显示面用）。
  "活跃": { en: "Active" },
  "运行中": { en: "Running" },
  "就绪": { en: "Ready" },
  "启动中": { en: "Starting" },
  "错误": { en: "Error" },
  "已停止": { en: "Stopped" },
  "休眠中": { en: "Sleeping" },
  "Worker 级模型可单独改：当前 {n} 个 Worker 未分组。": {
    en: "Worker-level models can be changed individually: {n} worker(s) are ungrouped now.",
  },
  "打开 Worker 模型设置": { en: "Open worker model settings" },
  "未分组是后端为无 team 的 Worker 造的伪团队（不是 Team CR）——没有团队级设置（描述 / 心跳 / LLM 调优 / 团队技能等）。": {
    en: "“Ungrouped” is a pseudo-team the backend creates for workers without a team (not a Team CR) — no team-level settings (description / heartbeat / LLM tuning / team skills, etc.).",
  },

  // ── Worker 详情（P2/P3）──
  "容器态": { en: "Container state" },
  "legacy": { en: "legacy" },
  "AgentTeams": { en: "AgentTeams" },
  "版本探测失败": { en: "Version probe failed" },
  "重启中": { en: "Restarting" },
  "是": { en: "Yes" },
  "否": { en: "No" },
  "loop 预算": { en: "loop budget" },

  // ── 16.27 B：Worker 详情模型配置卡 ──
  // 注：「模型」「Provider」「保存」「保存失败」「模型 alias（留空=跟随集群默认）」等
  // 复用 workflow/worker/team 域既有键，不重复登记。
  "模型配置": { en: "Model Config" },
  "当前值": { en: "Current" },

  // ── 资源卡（P3/fd26b75）──
  "并发 / 上下文 / shell 组（L1 可编辑）": {
    en: "Concurrency / context / shell group (editable at L1)",
  },
  "环境变量与网关": { en: "Env vars & gateway" },
  "安装 / 升级 / 配置（1.2.5+）": { en: "Install / upgrade / configure (1.2.5+)" },
  "{n} 个变量 · 模型 / MCP 网关探测": {
    en: "{n} env var(s) · model / MCP gateway probe",
  },
  "spec.env · 模型 / MCP 网关探测": { en: "spec.env · model / MCP gateway probe" },
  "{n} 个 server（CRD 声明 + 自注册合并视图）": {
    en: "{n} server(s) (CRD declarations + self-registrations merged)",
  },
  "CRD 声明 + Worker 自注册合并视图": {
    en: "CRD declarations + worker self-registrations (merged view)",
  },
  "id / 名称 / 版本 / 启用（只读表）": { en: "id / name / version / enabled (read-only table)" },
  "已配 {n} 项 · 目录 / 分配矩阵": { en: "{n} configured · catalog / assignment matrix" },
  "目录 / 分配矩阵（MCP 独立卡）": {
    en: "Catalog / assignment matrix (MCP is a separate card)",
  },
  "内置工具启用列表": { en: "Built-in tool enable list" },
  "频道配置 + 二维码授权": { en: "Channel config + QR-code auth" },
  "审批模式": { en: "Approval mode" },
  "审批档位（QwenPaw 独有）": { en: "Approval levels (QwenPaw-only)" },
  "QwenPaw 运行时就地升级（L1 · 二次确认）": {
    en: "In-place QwenPaw runtime upgrade (L1 · double confirm)",
  },
  // 非 QwenPaw 运行时能力卡 desc（surface 驱动口径，与 cfg 卡同句式）
  "该运行时的 MCP 配置面（surface 驱动）": {
    en: "This runtime's MCP config surface (surface-driven)",
  },
  "该运行时的工具配置面（surface 驱动）": {
    en: "This runtime's tools config surface (surface-driven)",
  },
  "该运行时的技能配置面（surface 驱动）": {
    en: "This runtime's skills config surface (surface-driven)",
  },
  "该运行时的频道配置面（surface 驱动）": {
    en: "This runtime's channels config surface (surface-driven)",
  },
  "该运行时的审批配置面（surface 驱动）": {
    en: "This runtime's approval config surface (surface-driven)",
  },
  // 1.2.9：surface 卡「读写平面未接通」禁用态 desc（controller member-config
  // 读写只接受其注册的运行时；DSH/Pi 的 surface 已声明但读写未接通）
  "当前 controller 配置读写平面仅支持 {list}（surface 已声明，读写未接通）": {
    en: "This controller's config read/write plane supports only {list} (surface declared, not yet wired)",
  },
  // ── 技能装载/启用异常（1.2.8 运行时自报，非阻塞）──
  "技能异常": { en: "Skill failures" },
  "{n} 项加载异常": { en: "{n} load failure(s)" },
  " · {n} 项加载异常": { en: " · {n} load failure(s)" },
  "{n} 项技能加载/启用异常（非阻塞——已装载技能不受影响）": {
    en: "{n} skill load/enable failures (non-blocking — loaded skills are unaffected)",
  },
  "…另 {n} 项（完整列表见 Worker status）": {
    en: "…plus {n} more (full list in Worker status)",
  },

  // ── CRD 域──
  "创建团队": { en: "Create Team" },
  "新建用户": { en: "New User" },
  "员工入职": { en: "Onboard Human" },
  "管理数据加载中…": { en: "Loading admin data…" },
  "Human CRD 入职（名字 / 团队 / 权限档位）；初始密码只显示一次": {
    en: "Human CRD onboarding (name / team / permission level); the initial password is shown once",
  },
  "Team CRD（Leader + Worker 行 + 模型）+ 创建自检": {
    en: "Team CRD (Leader + worker rows + models) + creation self-check",
  },
  "Worker CRD（名字 + 模型 + SOUL）": { en: "Worker CRD (name + model + SOUL)" },
  "{n} 条记录": { en: "{n} record(s)" },
  "选择 CRD 入口": { en: "Pick a CRD entry" },
  "点中栏入口卡后这里显示对应表单": {
    en: "Pick an entry card in the middle column to show its form here",
  },

  // ── 人员域──
  "人员管理需要 Controller 管理员 token（L1）": {
    en: "People management requires the Controller admin token (L1)",
  },
  "到设置页填 Controller 地址 + 管理员 token 后可查看人员列表、配置团队访问与权限。": {
    en: "Fill in the Controller address + admin token on the Settings page to view people, configure team access & permissions.",
  },
  "搜索人员 / MXID…": { en: "Search people / MXID…" },
  "搜索人员 / MXID": { en: "Search people / MXID" },
  "共 {n} 人": { en: "{n} person(s)" },
  "可访问 {n} 团队": { en: "{n} team(s) accessible" },
  "无匹配人员": { en: "No matching people" },
  "选择人员": { en: "Select a person" },
  "所选人员已不在最新数据中——回中栏人员列表重选": {
    en: "Selected person no longer in the latest data — reselect from the middle column",
  },
  "点中栏人员行后，这里可配置团队访问与权限": {
    en: "Pick a person row in the middle column to configure team access & permissions",
  },
  "团队访问配置": { en: "Team access" },
  "勾选该员工可访问的团队（保存到 Controller 或生成命令）": {
    en: "Tick the teams this human can access (save to Controller or generate a command)",
  },
  "权限设置": { en: "Permissions" },
  "权限档位 / 可访问团队 / 可访问 Worker（生成命令）": {
    en: "Permission level / accessible teams / accessible workers (generates a command)",
  },
  "搜索账号 / 显示名…": { en: "Search account / display name…" },
  "搜索账号 / 显示名": { en: "Search account / display name" },

  // ── 集群域──
  "查看组件日志": { en: "View component logs" },
  "Controller 容器日志（Docker API 代理）": { en: "Controller container logs (Docker API proxy)" },
  "查看审计": { en: "View audit" },
  "Controller 操作审计（GET /api/v1/audit）": {
    en: "Controller operation audit (GET /api/v1/audit)",
  },
  "选择 日志 / 审计": { en: "Pick logs / audit" },
  "点中栏 组件日志 / 审计 卡片查看详情（二级页覆盖本栏）": {
    en: "Pick the component-logs / audit card in the middle column — the detail page covers this pane",
  },

  // ── 16.30：集群域「运行时批量升级」入口卡（+ 面包屑/引导更新）──
  "概览": { en: "Overview" },
  "运行时批量升级": { en: "Runtime batch upgrade" },
  "查看运行时批量升级": { en: "View runtime batch upgrade" },
  "多选 Worker 批量就地升级 qwenpaw 运行时（L1 · 二次确认）": {
    en: "In-place QwenPaw runtime upgrade on multiple selected Workers (L1 · double confirm)",
  },
  "选择 日志 / 审计 / 诊断 / 批量升级": { en: "Pick logs / audit / diagnostics / batch upgrade" },
  "点左栏 组件日志 / 审计 / 诊断 / 批量升级 卡片查看详情": {
    en: "Pick the component-logs / audit / diagnostics / batch-upgrade card in the left column to view details",
  },
  "点中栏 组件日志 / 审计 / 诊断 / 批量升级 卡片查看详情（详情在右栏）": {
    en: "Pick the component-logs / audit / diagnostics / batch-upgrade card in the middle column to view details (shown in the right column)",
  },

  // ── 15.36 xwide 四栏 + 可点面包屑（A 段）──
  // 注：「团队列表」「人员列表」「选择团队」复用 admin/worker 域既有键，不重复登记。
  "入口列表": { en: "Entries" },
  "收起 L1 列表": { en: "Collapse L1 list" },
  "展开 L1 列表": { en: "Expand L1 list" },
  "点列表中的团队查看其拓扑": {
    en: "Pick a team in the list to view its topology",
  },
  "点左侧列表入口显示对应表单": {
    en: "Pick an entry in the left list to show its form",
  },
  "无更深一层": { en: "No deeper level" },
  "CRD 表单在中栏": { en: "The CRD form lives in the middle column" },
  "点左侧列表中的人员配置团队访问与权限": {
    en: "Pick a person in the left list to configure team access & permissions",
  },
  "人员详情在中栏（访问与权限弹窗打开）": {
    en: "Person details live in the middle column (access & permissions open in a modal)",
  },
  "点左栏 组件日志 / 审计 卡片查看详情": {
    en: "Pick the component-logs / audit card in the left column to view details",
  },

  // ── 16.30：四栏 toggle 改管最左域导航 ──
  "收起导航": { en: "Collapse navigation" },
  "展开导航": { en: "Expand navigation" },
  // ── 16.41 批次 1：独立 Worker 可见性（列表底部行 / 上下文卡 / 加入 Worker 卡）──
  "未归属团队的 Worker": { en: "Workers not in any team" },
  "独立 Worker——能运行、能被私聊，不参与团队任务；点名字看详情，在团队设置里可加进团队。": {
    en: "Standalone workers — they can run and receive DMs but take no part in team tasks. Pick a name for details; add to a team from team settings.",
  },
  "未归属团队": { en: "Not in any team" },
  "该 Worker 未归属任何团队（独立 Worker）：能运行、能被私聊，但不参与团队任务。": {
    en: "This worker is not in any team (standalone worker): it can run and receive DMs, but takes no part in team tasks.",
  },
  "加进团队：打开目标团队 → 团队设置 →「加入 Worker」一键加入。": {
    en: "To join a team: open the target team → team settings → “Add Worker” for a one-click join.",
  },
  "加入 Worker（未归属团队的）": { en: "Add worker (not in any team)" },
  "加入本团队": { en: "Add to this team" },
  "无未归属 Worker（未被任何 Team CR 引用的 Worker）——可到 CRD 管理 → 新建 Worker 创建。": {
    en: "No unassigned workers (workers referenced by no Team CR) — create one under CRD management → New Worker.",
  },
  "无未归属 Worker（未被任何 Team CR 引用的 Worker）——可到团队管理 → 新建 Worker 创建。": {
    en: "No unassigned workers (workers referenced by no Team CR) — create one under Team Management → New Worker.",
  },
  "一键加入 = PUT 合并进当前团队成员（保留原有成员，角色 = worker）。": {
    en: "One-click join = PUT-merge into this team’s members (existing members kept, role = worker).",
  },
  "Worker CRD（名字 + 运行时 + 模型）；不指定团队 = 独立 Worker": {
    en: "Worker CRD (name + runtime + model); no team = standalone worker",
  },

  // ── 文件域（#1426 Human Files，nested API 版：humans/{name}/files/{path...}）──
  // 注：「加载中…」「加载失败」「重试」「刷新」「保存」「取消」「已保存」「下载」
  // 「下载失败」「删除」「操作失败」复用各域既有键，不重复登记。
  "文件管理": { en: "Files" },
  "我的文件": { en: "My Files" },
  "回收站": { en: "Trash" },
  "回收站为空": { en: "Trash is empty" },
  "共 {n} 个条目": { en: "{n} entrie(s)" },
  "目录": { en: "Directory" },
  "进入目录": { en: "Enter directory" },
  "上级目录": { en: "Up one level" },
  "大小 {a} · 删除于 {b}": { en: "Size {a} · Deleted {b}" },
  "恢复 / 彻底删除在中栏行操作": {
    en: "Trash entries are operated in the middle column rows",
  },
  "存储配额": { en: "Storage quota" },
  "已用 {a} / 共 {b}": { en: "Used {a} / of {b}" },
  "配额": { en: "Quota" },
  "无限制": { en: "Unlimited" },
  "已用 {a}": { en: "Used {a}" },
  "配额获取失败": { en: "Failed to fetch quota" },
  "上传文件": { en: "Upload file" },
  "上传成功": { en: "Uploaded" },
  "新建文件夹": { en: "New folder" },
  "在 {dir} 下新建": { en: "New in {dir}" },
  "请输入文件夹名": { en: "Enter a folder name" },
  "文件夹已创建": { en: "Folder created" },
  "双击进入目录": { en: "Double-click to enter directory" },
  "目录不支持下载，已跳过 {n} 个": {
    en: "Directories cannot be downloaded; skipped {n}",
  },
  "目录删除暂不支持，已跳过 {n} 个（请逐个删除文件）": {
    en: "Deleting directories is not supported; skipped {n} (delete the files one by one)",
  },
  "设置配额": { en: "Set quota" },
  "设置人类文件存储上限（MB）。": {
    en: "Set the human-file storage limit (MB).",
  },
  "配额（MB）": { en: "Quota (MB)" },
  "请输入有效配额": { en: "Enter a valid quota" },
  "清除配额": { en: "Clear quota" },
  "清除配额？": { en: "Clear the quota?" },
  "清除后人类文件存储无限制。": { en: "After clearing, human-file storage is unlimited." },
  // #1669 删除确认（勾选「移入回收站（可恢复）」/彻底删除）
  "删除文件？": { en: "Delete this file?" },
  "移入回收站（可恢复）": { en: "Move to trash (recoverable)" },
  "将彻底删除，不可恢复": {
    en: "It will be permanently deleted and cannot be recovered",
  },
  "目录删除暂不支持（请逐个删除文件）": {
    en: "Deleting directories is not supported yet (delete the files one by one)",
  },
  "移入回收站？": { en: "Move this file to the trash?" },
  "已移入回收站": { en: "Moved to trash" },
  "恢复文件": { en: "Restore file" },
  "已恢复": { en: "Restored" },
  "彻底删除": { en: "Purge" },
  "彻底删除此项？": { en: "Purge this item?" },
  "已彻底删除": { en: "Purged" },
  // files-batch 多选 + 批量操作（列表/网格；目录不可选）
  "全选": { en: "Select all" },
  "选择 {name}": { en: "Select {name}" },
  "等 {n} 个文件": { en: "and {n} more file(s)" },
  "批量操作": { en: "Batch actions" },
  "已选 {n} 项": { en: "{n} selected" },
  "下载中（{a}/{b}）": { en: "Downloading ({a}/{b})" },
  // files 上传队列（多选并发 ≤2；等待/上传中/成功/失败 + 单项重试）
  "上传队列": { en: "Upload queue" },
  "等待": { en: "Waiting" },
  "上传中": { en: "Uploading" },
  "完成 {a}/{b}": { en: "{a}/{b} done" },
  "失败 {n}": { en: "{n} failed" },
  "清除已完成": { en: "Clear finished" },
  "重试 {name}": { en: "Retry {name}" },
  "取消选择": { en: "Clear selection" },
  // files-ux-r2：按需多选（工具栏开关）+ 窄屏行操作「更多」菜单
  "多选": { en: "Select" },
  "更多操作": { en: "More actions" },
  "删除 {n} 个文件？": { en: "Delete {n} files?" },
  "将移入回收站（可在回收站恢复）": { en: "They will be moved to the trash (recoverable)" },
  "{n} 项{noun}成功": { en: "{n} {noun} succeeded" },
  "{a} 成功 / {b} 失败（{why}）": {
    en: "{a} succeeded / {b} failed ({why})",
  },
  "未知错误": { en: "Unknown error" },
  "仅管理员": { en: "Admin only" },
  "目标路径已存在": { en: "Target path already exists" },
  "覆盖目标路径上的已有文件？（仅管理员）": {
    en: "Overwrite the existing file at the target path? (admin only)",
  },
  "覆盖": { en: "Overwrite" },
  "无权限或不存在": { en: "No access or not found" },
  "当前账号无法访问该 Human 的文件，或 Human 不存在。": {
    en: "The current account cannot access this human's files, or the human does not exist.",
  },
  "无法识别当前用户": { en: "Current user not identified" },
  "请通过 Matrix 登录后再使用文件管理。": {
    en: "Sign in with a Matrix account to use file management.",
  },
  "大小超限（单文件 ≤ 64MiB）": { en: "File exceeds the size limit (64MiB max per file)" },
  "配额已满": { en: "Storage quota is full" },
  "上传失败（大小超限或配额已满）": { en: "Upload failed (size limit or quota full)" },
  "内容冲突（etag 不匹配）——刷新后重试": {
    en: "Content conflict (etag mismatch) — refresh and retry",
  },
  "路径非法": { en: "Invalid path" },
  "此操作不可撤销": { en: "This action cannot be undone" },
  "清空": { en: "Purge" },
  "覆盖上传": { en: "Overwrite upload" },
  "所选文件已不在最新数据中": {
    en: "Selected file no longer in the latest data",
  },
  "选择文件": { en: "Select a file" },
  "点左侧列表中的文件查看操作": {
    en: "Pick a file in the left list to see its actions",
  },
  "点中栏文件行查看下载 / 覆盖 / 删除": {
    en: "Pick a file row in the middle column for download / overwrite / delete",
  },
  "暂无文件": { en: "No files" },
  "大小 {a} · 更新 {b}": { en: "Size {a} · Updated {b}" },
  // ── 文件域 16.67（排版 / 去重）──
  "上传一个文件": { en: "Upload a file" },
  "更新时间": { en: "Updated" },
  "删除时间": { en: "Deleted" },

  // ── 文件域 16.69（master-detail 断点：split / drawer / sheet）──
  "选择文件查看详情": { en: "Select a file to see details" },
  "点列表文件行查看下载 / 覆盖 / 删除": {
    en: "Pick a file row in the list for download / overwrite / delete",
  },
  "选择回收站条目": { en: "Select a trash entry" },
  "点列表行查看恢复 / 彻底删除": {
    en: "Pick a row in the list for restore / purge",
  },
  "此目录为空": { en: "This directory is empty" },
  "上传或新建文件夹后开始管理": {
    en: "Upload a file or create a folder to get started",
  },
  "文件详情": { en: "File details" },
  "回收站条目": { en: "Trash entry" },
  // ── 文件域 files-dnd（拖拽上传 / 详情抽屉 / 回收站搜索排序）──
  "松开上传到 {dir}": { en: "Release to upload to {dir}" },
  "拖入内容超出上限（{n} 个文件 / {size}），已截断": {
    en: "Drop exceeds the limit ({n} files / {size}); truncated",
  },
  "部分目录创建失败（上传仍会尝试）": {
    en: "Some folders could not be created (upload will still be attempted)",
  },
  "路径": { en: "Path" },
  "复制路径": { en: "Copy path" },
  "目录详情": { en: "Folder details" },
  "子项数（已加载）": { en: "Items (loaded)" },
  "无匹配": { en: "No matches" },
  "按原路径/操作人搜索": { en: "Filter by original path / operator" },
  // ── 文件域 H1（#1518 游标列表 / #1519 预签名上传 / #1501 预签名下载 /
  // #1499 同步状态卡）──
  "递归": { en: "Recursive" },
  "当前控制器版本不支持递归列表": {
    en: "This controller version does not support recursive listing",
  },
  "文件超过预签名上传上限（最大 {a}）": {
    en: "File exceeds the presigned upload limit ({a} max)",
  },
  "上传校验失败（checksum 不匹配）——请重新上传": {
    en: "Upload rejected (checksum mismatch) — please re-upload",
  },
  "上传失败（对象不存在）——请重新上传": {
    en: "Upload failed (object missing) — please re-upload",
  },
  "同步状态": { en: "Sync status" },
  "尚未建立清单": { en: "No manifest yet" },
  "该人员未授予 file_sync 能力": {
    en: "This person has not been granted the file_sync capability",
  },
  "文件区 {n} 个文件，清单 {m} 条。清单由本地同步客户端维护，请在本地运行同步客户端对齐。": {
    en: "File area has {n} file(s) but the manifest lists {m}. The manifest is maintained by the local sync client — run it locally to reconcile.",
  },
  "条目": { en: "Entries" },
  "墓碑": { en: "Tombstones" },
  "更新于 {t}（{by}）": { en: "Updated {t} (by {by})" },
  "更新于 {t}": { en: "Updated {t}" },
  // NEW-8：sync 进度 error 态原因（引擎 state().lastError）。
  "上次出错：{e}": { en: "Last error: {e}" },
  "导出清单原文": { en: "Export manifest" },
  "复制清单原文": { en: "Copy manifest" },
  "清单原文已导出": { en: "Manifest exported" },
  "已复制清单原文": { en: "Manifest copied" },
  "清单获取失败": { en: "Failed to fetch manifest" },
  // 「导出失败」复用 settings 域既有键（i18n 字典全局并集）。
  "复制失败（浏览器未授权剪贴板）": {
    en: "Copy failed (browser clipboard not authorized)",
  },

  // ── 文件域 v3（F-V3-1 回收站独立页 + 同步设置弹窗）──
  "原路径": { en: "Original path" },
  "同步设置": { en: "Sync settings" },
  "需要 L1 管理员权限，L2 不读取同步状态": {
    en: "L1 administrator required; L2 does not read sync status",
  },
  "立即同步": { en: "Sync now" },
  "控制器未提供清单接口": {
    en: "Controller provides no manifest API",
  },
  "尚无清单（本地同步客户端未写入）": {
    en: "No manifest yet (local sync client has not written one)",
  },
  "未授予 file_sync 权限": { en: "file_sync permission not granted" },
  "最后写入者": { en: "Last writer" },
  "同步完成：下载 {a} · 上传 {b} · 冲突 {c}": {
    en: "Synced: {a} downloaded · {b} uploaded · {c} conflicts",
  },
  "同步进行中（已有同步任务在跑）": {
    en: "Sync already in progress",
  },
  "已是最新（代数未变化）": {
    en: "Already up to date (generation unchanged)",
  },
  "同步失败": { en: "Sync failed" },
  "镜像目录": { en: "Mirror directory" },

  // ── 文件域 v3（同步设置弹窗只读信息块：同步范围 + 上次运行）──
  // 「上次运行」（creds 域）/「时间」「状态」（kb 域）/「运行中」「空闲」「无」
  // （chat 域）/「未知」（workflow 域）为全局并集既有键，不重复登记。
  "同步范围": { en: "Sync scope" },
  "同步 workspace/{h}/files/**": { en: "Syncs workspace/{h}/files/**" },
  "不同步 memory/、digest/、.trash/、.sync/": {
    en: "Not synced: memory/, digest/, .trash/, .sync/",
  },
  "远端文档不会被本地删除影响": {
    en: "Local deletions do not affect remote documents",
  },
  "冲突": { en: "Conflicts" },

  // ── 危险区：CRD 删除（16.55）──
  "危险区": { en: "Danger zone" },
  "删除人员": { en: "Delete person" },
  "删除团队": { en: "Delete team" },
  "删除人员 {name}": { en: "Delete person {name}" },
  "删除团队 {name}": { en: "Delete team {name}" },
  "删除 Worker {name}": { en: "Delete worker {name}" },
  "删除失败：{msg}": { en: "Delete failed: {msg}" },
  "人员 {name} 已删除": { en: "Person {name} deleted" },
  "Worker {name} 已删除": { en: "Worker {name} deleted" },
  "删除 Human CR：Matrix 账号停用并离开全部房间；文件区保留。不可撤销。": {
    en: "Deleting the Human CR disables the Matrix account and leaves all rooms; the file area is kept. This cannot be undone.",
  },
  "删除 Human CR「{name}」？Matrix 账号将停用并离开全部房间；其文件区对象保留。此操作不可撤销。": {
    en: "Delete Human CR “{name}”? The Matrix account will be deactivated and leave all rooms; its file-area objects are kept. This cannot be undone.",
  },
  "输入 {name} 以确认删除": { en: "Type {name} to confirm deletion" },
  "团队房间与团队配置将删除；成员 Worker 保留（变为未分组）。": {
    en: "The team room and team configuration will be deleted; member workers are kept (they become ungrouped).",
  },
  "删除后 6 秒内可从提示条撤销（按快照重建；房间历史与容器状态不随之恢复）。": {
    en: "You can undo from the toast within 6 seconds (rebuilt from a snapshot; room history and container state are not restored).",
  },
  "成员 Worker 保留（变未分组）；6 秒内可从提示条撤销（按快照重建，房间历史不恢复）。": {
    en: "Member workers are kept (they become ungrouped); undo is available from the toast for 6 seconds (rebuilt from a snapshot; room history is not restored).",
  },
  "删除 Worker CR 及其容器。": {
    en: "Deletes the Worker CR and its container.",
  },
  "Worker 运行时": { en: "Worker runtime" },
  "删除 Worker": { en: "Delete Worker" },
  "重试 / 限流 + 流式超时（流式组热生效）": {
    en: "Retry / rate-limit + stream timeout (stream group applies hot)",
  },
  // 存量漏键（TeamSection / WorkerDetailPane 既有 tr 字面量，本次顺手补齐）。
  "Manager not found": { en: "Manager not found" },
  "Managers": { en: "Managers" },
  "Worker 模型配置": { en: "Worker model configuration" },
  "点击编辑": { en: "Click to edit" },

  // ── 运行时配置面（P8c / G3）──
  "已写入，重启后生效：{keys}": { en: "Written; takes effect after restart: {keys}" },
  "已写入，尚未生效": { en: "Written; not effective yet" },
  "已保存": { en: "Saved" },
  "运行时不接受：{keys}": { en: "Runtime rejects: {keys}" },
  "配置已被他人修改，已重新读取": { en: "Config changed by someone else; reloaded" },
  "存在未知字段：{fields}（请刷新后重试）": { en: "Unknown fields: {fields} (refresh and retry)" },
  "JSON 格式不对": { en: "Invalid JSON" },
  "该运行时暂无配置面（已注册：{supported}）": { en: "This runtime has no config surface yet (registered: {supported})" },
  "读取配置失败": { en: "Failed to load config" },
  "只读：团队 Leader 或策略限制": { en: "Read-only: team leader or policy restriction" },
  "回滚到上次写入": { en: "Roll back previous write" },
  "已生效": { en: "Effective" },
  "待生效": { en: "Pending" },
  "该运行时的配置面（L1 可编辑）": { en: "This runtime's config surface (L1 editable)" },
  "流式超时（热生效，无需重启）": { en: "Stream timeouts (hot, no restart)" },
  "空 = 继承团队/默认": { en: "Empty = inherit team/default" },
  "保存（热生效）": { en: "Save (hot)" },
  "重新读取": { en: "Reload" },
  "已保存（流式超时热生效，无需重启）": { en: "Saved (stream timeouts applied hot, no restart)" },
  "core 技能已由 TeamHarness 提供（AgentTeams 1.2.6+），注入只写 SOUL": {
    en: "The core skill ships with TeamHarness (AgentTeams 1.2.6+); injection writes SOUL only",
  },
  "写入 SOUL（core 技能已由 TeamHarness 提供，无需注入）": {
    en: "Writes SOUL (the core skill is provided by TeamHarness, no injection needed)",
  },
  "无变化（已跳过）": { en: "Unchanged (skipped)" },
  "方式": { en: "Mode" },
  "写入": { en: "Write" },
  "回滚": { en: "Roll back" },
  "操作": { en: "Action" },
  "已回滚 {name} 的 SOUL": { en: "Rolled back the SOUL of {name}" },
  "现有 SOUL 将被覆盖": { en: "Existing SOUL will be overwritten" },
  "覆盖并注入": { en: "Overwrite and inject" },
  "以下 Worker 已有内容不同的 SOUL。确认后将整体覆盖（覆盖前会留底，可在结果里回滚）：": {
    en: "These workers already have a different SOUL. Confirming replaces it entirely (a backup is kept and can be rolled back from the result table):",
  },
  "现有来源": { en: "Existing source" },
  "现有长度": { en: "Length" },
  "现有摘要": { en: "Excerpt" },
  "手工/未知": { en: "Manual/unknown" },
  "若该 Worker 属于某团队，Controller 会拒绝删除（请先从团队移除）。": {
    en: "If the worker belongs to a team, the controller rejects the deletion (remove it from the team first).",
  },

  // ── P8C 运行时 surface 表单（G2：SchemaField / SurfaceForm）──
  "下一轮生效": { en: "Applies next turn" },
  "需重启": { en: "Requires restart" },
  "已设置（不回显）": { en: "Set (not shown)" },
  "通用": { en: "General" },
  "{n} 个配置项": { en: "{n} field(s)" },

  // ── C2b：人员详情「模型授权」（Human CR spec.modelAccess，#1513 管理员面）──
  // 「Provider」「模型」「保存」「取消」「删除」「加载中…」「只读」「可编辑」
  // 「继承自 {x}」「未授权」「BYOK 不支持」「保存失败」复用各域既有键（不重登）。
  "模型授权": { en: "Model access" },
  "主模型 / spawn / Coding CLI（Human CR spec.modelAccess，L1）": {
    en: "Main / spawn / Coding CLI grants (Human CR spec.modelAccess, L1)",
  },
  "模型授权（{name}）": { en: "Model access ({name})" },
  "读取人 CR…": { en: "Reading the Human CR…" },
  "读取模型授权失败": { en: "Failed to load model access" },
  "未配置模型授权（fail-closed）：该人员名下的 Worker 默认全部模型锁定": {
    en: "No model access configured (fail-closed): workers under this person are locked from all models by default",
  },
  "添加作用域并授权 (provider, model) 对后保存；role 留空 = 默认作用域。无值 = fail-closed 全锁。": {
    en: "Add a scope and grant (provider, model) pairs, then save; an empty role means the default scope. No value = fail-closed (all locked).",
  },
  "只读：当前授权由上游继承或策略限制（各分区有原因提示）": {
    en: "Read-only: grants are inherited upstream or restricted by policy (see the per-surface hints for reasons)",
  },
  "修改模型授权需 L1 管理权限（Controller 管理员 token）": {
    en: "Editing model access requires L1 admin access (Controller admin token)",
  },
  "模型授权已保存": { en: "Model access saved" },
  "部分 entries 缺 provider 或 model——补全或删除后再保存": {
    en: "Some entries miss a provider or a model — complete or remove them before saving",
  },
  "写入路径：{via}": { en: "Write via: {via}" },
  "未配置作用域（无值 = fail-closed，全部模型锁定）": {
    en: "No scopes configured (no value = fail-closed, all models locked)",
  },
  "添加作用域": { en: "Add scope" },
  "删除作用域": { en: "Delete scope" },
  "作用域 {n}": { en: "Scope {n}" },
  "role（空 = 默认作用域）": { en: "role (empty = default scope)" },
  "共享表（可选）": { en: "Shared table (optional)" },
  "共享表与内联 entries 二选一，内联 entries 优先": {
    en: "Shared table and inline entries are either/or — inline entries win",
  },
  "已选共享表：{name}（内联 entries 优先）": {
    en: "Shared table selected: {name} (inline entries win)",
  },
  "共享表内容（只读）": { en: "Shared table contents (read-only)" },
  "表为空": { en: "Table is empty" },
  "主模型": { en: "Main model" },
  "spawn / 子代理": { en: "spawn / subagent" },
  "继承主模型（spawn 空值）": { en: "Inherit main model (when spawn is empty)" },
  "继承 spawn 模型（CLI 空值）": { en: "Inherit spawn model (when CLI is empty)" },
  "添加 CLI": { en: "Add CLI" },
  "删除 CLI": { en: "Delete CLI" },
  "CLI 名（如 qwen-code）": { en: "CLI name (e.g. qwen-code)" },
  "未配置 Coding CLI 授权": { en: "No Coding CLI grants" },
  "添加行": { en: "Add row" },
  "删除行": { en: "Delete row" },
  "Provider 与 model 必须成对填写": { en: "Provider and model must be filled as a pair" },
  "无 entries（空 = 不授权）": { en: "No entries (empty = no grant)" },

  // ── H2：人员详情「工作区访问」（Human CR spec.workspaceAccess，#1502 管理员面）──
  // 「保存」「取消」「团队」「只读」「读写」「保存失败」复用各域既有键（不重登）。
  "工作区访问": { en: "Workspace access" },
  "files/** 团队访问（grants/restrictions，L1）": {
    en: "files/** team access (grants/restrictions, L1)",
  },
  "工作区访问（{name}）": { en: "Workspace access ({name})" },
  "读取工作区访问…": { en: "Loading workspace access…" },
  "读取工作区访问失败": { en: "Failed to load workspace access" },
  "工作区访问已保存": { en: "Workspace access saved" },
  "工作区访问存在校验错误——先修正红色提示": {
    en: "Workspace access has validation issues — fix the red items first",
  },
  "当前控制器版本不支持工作区访问（保存未生效）": {
    en: "The current controller version does not support workspace access (save did not take effect)",
  },
  "修改工作区访问需 L1 管理权限（Controller 管理员 token）": {
    en: "Editing workspace access requires L1 admin access (Controller admin token)",
  },
  "团队列表不可用——团队名降级为自由输入": {
    en: "Team list unavailable — team name degrades to free text",
  },
  "默认访问": { en: "Default access" },
  "成员（accessibleTeams ∪ humanMembers）默认对 files/** 读写；grants 仅为非成员团队加授，restrictions 可收窄默认范围（同路径 restriction 优先）。": {
    en: "Member teams (accessibleTeams ∪ humanMembers) have readwrite on files/** by default; grants only raise access for non-member teams, restrictions can narrow the default scope (restrictions win on the same path).",
  },
  "读写 files/**": { en: "Read/Write files/**" },
  "无默认团队（无成员关系且未配置 accessibleTeams）": {
    en: "No default teams (no membership / no accessibleTeams)",
  },
  "默认访问由成员关系派生，不写字段": {
    en: "Default access is derived from membership (no field written)",
  },
  "授予规则": { en: "Grant rules" },
  "为非成员团队加授 files/** 访问（只能加，不能低于默认）": {
    en: "Raise files/** access for non-member teams (raise only, never below default)",
  },
  "限制规则": { en: "Restriction rules" },
  "收窄默认范围（none = 撤销 / read = 降级）": {
    en: "Narrow the default scope (none = revoke / read = cap)",
  },
  "未配置（继承默认）": { en: "Not configured (default inherited)" },
  "添加授予规则": { en: "Add grant rule" },
  "添加限制规则": { en: "Add restriction rule" },
  "删除规则": { en: "Delete rule" },
  "模式": { en: "Mode" },
  "无权限": { en: "No access" },
  "团队名（自由输入）": { en: "Team name (free text)" },
  "添加路径（支持 * 和 **）": { en: "Add path (* and ** supported)" },
  // 16.137：路径「浏览…」目录树选择（WorkspacePathPicker）；「选择目录」
  // 「根目录」「加载中…」「取消」「添加」复用既有键（不重登）。
  "浏览…": { en: "Browse…" },
  "从工作区目录树选择": { en: "Pick from the workspace folder tree" },
  "包含子目录（**）": { en: "Include subdirectories (**)" },
  "无子目录": { en: "No subdirectories" },
  "不可访问": { en: "Unavailable" },
  "无法浏览目录——请手动输入路径": {
    en: "Cannot browse folders — type the path manually",
  },
  "工作区 files/ · 勾选目录生成规则路径": {
    en: "Workspace files/ — check folders to generate rule paths",
  },
  "已选 {n} 个目录": { en: "{n} folder(s) selected" },
  "勾选目录生成规则路径": { en: "Check folders to generate rule paths" },
  "剩余 {m} 条": { en: "{m} slot(s) left" },
  "将添加：{p}": { en: "Will add: {p}" },
  "已达路径上限（16 条）": { en: "Path limit reached (16)" },
  "路径非法：{p}": { en: "Invalid path: {p}" },
  "模式越界：{m}（此列表允许 {allowed}）": {
    en: "Mode out of range: {m} (allowed here: {allowed})",
  },
  "同一团队在列表中重复": { en: "The same team appears twice in this list" },
  "团队不存在：{team}": { en: "Unknown team: {team}" },
  "团队不可为空": { en: "Team must not be empty" },
  "至少需要一条路径": { en: "At least one path is required" },
  "每列表至多 32 条规则（当前 {m}）": { en: "At most 32 rules per list (got {m})" },
  "每规则至多 16 条路径（当前 {m}）": { en: "At most 16 paths per rule (got {m})" },

  // ── 工作区文件（知识库）卡 + 拉起就绪（11/7 接入 workspace-files / ready 端点）──
  "工作区文件": { en: "Workspace files" },
  "memory / digest · 文本可编辑": {
    en: "memory / digest · editable text",
  },
  "根目录": { en: "Root" },
  "保存中…": { en: "Saving…" },
  "已请求拉起 {name}": { en: "Startup requested for {name}" },
  "文件已被修改，请重新读取后再保存": {
    en: "File changed since read — reload it before saving",
  },
  "无写权限（L2 需 workspaceFileAccess=readwrite）": {
    en: "No write permission (L2 needs workspaceFileAccess=readwrite)",
  },
  "Worker 容器不可达（未就绪），请稍后重试": {
    en: "Worker container unreachable (not ready) — retry later",
  },
  "当前 Controller 不支持工作区文件（需 QwenPaw ≥ 2.1）": {
    en: "This controller does not support workspace files (needs QwenPaw ≥ 2.1)",
  },
  "文件不存在或已移出允许列表": {
    en: "File not found or outside the allowlist",
  },
  "该路径不在知识库可写范围（{scope}）内，仅支持只读预览与下载。": {
    en: "This path is outside the knowledge-base write scope ({scope}); only read-only preview and download are available.",
  },
  "下载已开始": { en: "Download started" },
  "（空文件）": { en: "(empty file)" },

  // ── #1536 资源控制入口收敛（非 L1 调用者 → disabled + 统一提示）──
  "仅管理员可创建或删除资源": {
    en: "Only admins can create or delete resources",
  },

  // ── R3：Worker 详情「打开 Tracing」跳转 Dashboard（配置 dashboard_url）──
  "打开 Tracing": { en: "Open Tracing" },
  "打开 Tracing（Dashboard 调用链页面，新窗口）": {
    en: "Open Tracing (Dashboard call-chain page, new window)",
  },

  // ── 文件区第二批：重命名/移动、配额编辑（十进制 MB/GB）、文本在线编辑 ──
  "重命名": { en: "Rename" },
  "移动到…": { en: "Move to…" },
  "移动": { en: "Move" },
  "编辑配额": { en: "Edit quota" },
  "新名称": { en: "New name" },
  "名称非法": { en: "Invalid name" },
  "名称未变化": { en: "Name unchanged" },
  "目标目录": { en: "Target folder" },
  "选择目录": { en: "Choose folder" },
  "目标目录非法": { en: "Invalid target folder" },
  "目标目录与当前目录相同": { en: "Target folder is the current folder" },
  "不能移动到自身或子目录": { en: "Cannot move into itself or a subfolder" },
  "目标已存在": { en: "Target already exists" },
  "「{name}」已存在，覆盖？": { en: "\"{name}\" already exists. Overwrite?" },
  "覆盖保存": { en: "Overwrite" },
  "内容冲突": { en: "Content conflict" },
  "文件已被其他人修改。重新加载会丢弃本地修改；覆盖保存将强制写入。": {
    en: "The file was modified by someone else. Reloading discards your edits; overwrite forces the write.",
  },
  "重新加载（丢弃本地）": { en: "Reload (discard local)" },
  "放弃": { en: "Discard" },
  "继续编辑": { en: "Keep editing" },
  "放弃未保存的修改？": { en: "Discard unsaved changes?" },
  "编辑文本": { en: "Edit text" },
  "文本上限 1 MiB": { en: "Text limit 1 MiB" },
  "文件过大，无法在线编辑（≤1 MiB）": {
    en: "File too large to edit online (≤1 MiB)",
  },
  "（无 ETag，保存不带 If-Match）": { en: "(No ETag; save without If-Match)" },
  "容量": { en: "Capacity" },
  "单位": { en: "Unit" },
  "{n} 个文件": { en: "{n} file(s)" },
  "留空 = 不限；0 = 零额度": { en: "Empty = unlimited; 0 = zero quota" },
  "十进制：1 MB = 1,000,000 bytes，1 GB = 1,000,000,000 bytes": {
    en: "Decimal: 1 MB = 1,000,000 bytes, 1 GB = 1,000,000,000 bytes",
  },
  "当前已用 {a}": { en: "Currently used {a}" },
  "复制中…": { en: "Copying…" },
  "重命名中…": { en: "Renaming…" },
  "已移动": { en: "Moved" },
  "已重命名": { en: "Renamed" },
  "空目录无可移动文件（已跳过）": {
    en: "Empty folder has no files to move (skipped)",
  },
  "部分文件移动失败（成功 {a} / 失败 {b}）": {
    en: "Some files failed to move ({a} succeeded / {b} failed)",
  },
  "只列出已加载目录；可手输其它路径": {
    en: "Only loaded folders are listed; you can type another path",
  },
  "手输相对路径（留空 = 根目录）": {
    en: "Type a relative path (empty = root)",
  },
  "文件大于 8 MiB，重命名/移动可能较慢": {
    en: "File is larger than 8 MiB; rename/move may be slow",
  },

  // ── Worker 子会话 / Manager 容器日志（旧拓扑组件迁入）──
  "子会话": { en: "Sub-sessions" },
  "暂无子会话": { en: "No sub-sessions" },
  "{n} 个子会话": { en: "{n} sub-session(s)" },
  "展开/收起子会话": { en: "Expand/collapse sub-session" },
  "子会话状态": { en: "Sub-session status" },
  // ── Worker 详情「会话」卡：运行时双 tab（智能体 / 子代理）──
  "智能体会话": { en: "Agent chats" },
  "子代理会话": { en: "Subagent chats" },
  "暂无子代理会话（该 Worker 当前没有子代理会话）": {
    en: "No subagent chats (this Worker has none right now)",
  },
  "容器日志": { en: "Container logs" },
  "该 Manager 无容器日志端点（Controller 未提供）": {
    en: "This Manager has no container-log endpoint (not provided by the Controller)",
  },
  "无权限查看日志": { en: "No permission to view logs" },
  // ── 集群页：控制器卡（/status 计数 + /version 版本，P1）──
  "控制器": { en: "Controller" },
  "部署模式": { en: "Deployment mode" },
  "Controller 版本": { en: "Controller version" },
  "dev（镜像未注入版本）": { en: "dev (image has no injected version)" },
  "Controller 实时快照（60s 缓存）": {
    en: "Controller live snapshot (60s cache)",
  },
  // ── 人员详情：初始密码（#1481 列表剥离，详情端点才返回）──
  "初始密码": { en: "Initial password" },
  "读取失败：{err}": { en: "Failed to load: {err}" },
  "未保存/由 SSO 或 AppService 管理": {
    en: "Not stored / managed by SSO or AppService",
  },
  "这是入职时生成的初始密码，可能已因改密而失效；敏感信息，请勿转发或写入工单。修改后的密码不在此处。": {
    en: "This is the initial password generated at onboarding; it may already be invalid if the password was changed. It is sensitive — do not forward it or paste it into tickets. Passwords changed later are not shown here.",
  },
  // ── 重置密码（1.2.8 #1665，仅平台 Admin）──
  "重置密码": { en: "Reset Password" },
  "新密码 8–128 字符；成功后旧初始密码即失效（仅平台 Admin）": {
    en: "New password, 8–128 characters; the old initial password is invalidated once the reset succeeds (platform Admin only)",
  },
  "人员 {name} 的密码已重置": { en: "Password for {name} has been reset" },
  "重置密码 — {name}": { en: "Reset password — {name}" },
  "确认重置": { en: "Confirm reset" },
  "新密码": { en: "New password" },
  "新密码 8–128 个字符。重置后该人员下次登录须用新密码；此前生成的初始密码立即失效。操作记入审计日志。": {
    en: "New password, 8–128 characters. After the reset, this person must log in with the new password; the previously generated initial password is invalidated immediately. The action is recorded in the audit log.",
  },
  "密码需为 8–128 个字符": { en: "Password must be 8–128 characters" },
  "密码不能全为空白字符": { en: "Password cannot be all whitespace" },
  // ── 0.5.1 发版前清理批：Manager 详情状态卡 / 模型设置高级区英文词键（调用点为英文词，补 zh 回中）──
  "Temperature": { en: "Temperature", zh: "温度" },
  "Phase": { en: "Phase", zh: "阶段" },
  "State": { en: "State", zh: "状态" },
  "Runtime": { en: "Runtime", zh: "运行时" },
  "Image": { en: "Image", zh: "镜像" },
  "Version": { en: "Version", zh: "版本" },
  // ── i18n 审计（2026-11-19）：meta 校验 / 排序 aria 补 en ──
  "meta 不能为空（清空请用空对象 {}）": { en: "meta must not be empty (use an empty object {} to clear it)" },
  "不是合法 JSON，无法保存": { en: "Not valid JSON — cannot save" },
  "meta 必须是 JSON 对象（不接受数组/标量）": { en: "meta must be a JSON object (arrays/scalars not accepted)" },
  "升序": { en: "Ascending" },
  "降序": { en: "Descending" },

  // ── 运行时切换卡（0.5.2-beta2，#263/#1655 runtime handoff）──
  "运行时切换（Harness）": { en: "Runtime switch (Harness)" },
  "当前运行时": { en: "Current runtime" },
  "请求": { en: "Request" },
  "正在读取交接状态…": { en: "Reading handoff state…" },
  "读取交接状态失败": { en: "Failed to read handoff state" },
  "（存量）": { en: "(legacy)" },
  "目标实例启动异常": { en: "Target instance failed to start" },
  "选择目标运行时": { en: "Select target runtime" },
  "开始切换": { en: "Start switch" },
  "确认运行时切换？": { en: "Confirm runtime switch?" },
  "将停止当前实例并从目标运行时重新拉起；进行中的任务会被中断，状态尽量保存后恢复。": { en: "The current instance will be stopped and restarted from the target runtime; in-progress tasks will be interrupted. State is saved and restored where possible." },
  "提交切换请求失败": { en: "Failed to submit the switch request" },
  "{name} 已切换到 {r}": { en: "{name} switched to {r}" },
  // phase 状态文案（与 dashboard worker-runtime-handoff.tsx 同口径 +
  // 补 source_lost（1.2.8 状态机实读））：
  "预检中": { en: "Preflight" },
  "停止领取新工作": { en: "Draining (no new work)" },
  "已保存检查点": { en: "Checkpoint saved" },
  "源实例失联": { en: "Source instance lost" },
  "正在停止旧实例": { en: "Stopping old instance" },
  "已确认旧实例停止": { en: "Old instance stopped" },
  "正在创建目标实例": { en: "Creating target instance" },
  "等待新实例就绪": { en: "Waiting for new instance" },
  "运行时已切换": { en: "Runtime switched" },
  // ── 0.5.2-beta4：#1651 P1-③ 运行时诊断（v1.2.8 monitoring 端点）──
  "运行时诊断": { en: "Runtime diagnostics" },
  "查看运行时诊断": { en: "View runtime diagnostics" },
  "监控目标表（指标采样 + 容器日志）": { en: "Monitoring targets (metrics + container logs)" },
  "此 Controller 未部署 monitoring 路由（需 v1.2.8+）；「组件日志」卡（Docker API 代理）仍可用": {
    en: "This controller has no monitoring routes (requires v1.2.8+); the Component logs card (Docker API proxy) still works",
  },
  "无监控数据源（embedded 模式需 Docker socket）；「组件日志」卡（Docker API 代理）仍可用": {
    en: "No monitoring data source (embedded mode needs a Docker socket); the Component logs card (Docker API proxy) still works",
  },
  "当前账号无监控读取权限（需 Manager/Admin）": { en: "Current account lacks monitoring read permission (Manager/Admin required)" },
  "读取监控快照失败": { en: "Failed to load monitoring snapshot" },
  "组件": { en: "Component" },
  "查看日志": { en: "View logs" },
  "收起日志": { en: "Hide logs" },
  "加载中…": { en: "Loading…" },
  "暂无目标": { en: "No targets" },
  "CPU {c}%": { en: "CPU {c}%" },
  "内存 {u}/{l}MB": { en: "Memory {u}/{l}MB" },
  "内存 {u}MB": { en: "Memory {u}MB" },
  "重启 {n}": { en: "Restarts: {n}" },
  "OOM": { en: "OOM killed" },
  "第 {p} / {tp} 页（共 {n}）": { en: "Page {p} / {tp} ({n} total)" },
  "上一页": { en: "Previous page" },
  "下一页": { en: "Next page" },
  "采样于 {time}": { en: "Sampled at {time}" },
  "监控模式：{m}": { en: "Monitoring mode: {m}" },
  "容器不存在或已移除": { en: "Container does not exist (or was removed)" },
  "该目标无容器数据源": { en: "This target has no container data source" },
  "日志已截断（仅最近 {n} 行）": { en: "Logs truncated (latest {n} lines only)" },
  "日志已脱敏（Bearer/Basic 与常见 secret 模式）": { en: "Logs are redacted server-side (Bearer/Basic + common secret patterns)" },
  "后台轮询失败（显示上次快照）": { en: "Background polling failed (showing last snapshot)" },
  "重取日志": { en: "Re-fetch logs" },
  "指标采集错误": { en: "Metrics usage error" },
  "可用": { en: "Available" },
  "容器缺失": { en: "Container missing" },
  "采样失败": { en: "Sampling failed" },
  "不支持": { en: "Unsupported" },
  "重读": { en: "Re-read" },

  // ── #1681 Phase 1: external-Agent domain (L1-only admin face)──
  "外部 Agent": { en: "External Agent" },
  // 全局编码执行记录（dashboard coding-runs 页对齐面，L1）。
  "编码执行": { en: "Coding runs" },
  "需要 L1 管理员身份才能管理外部 Agent": { en: "L1 admin identity required to manage external Agents" },
  "本机绑定态（外部纳管 Agent 视角）": { en: "Local binding state (external managed-Agent view)" },
  "本机已绑定为": { en: "This machine is bound as" },
  "本机未绑定": { en: "This machine is unbound" },
  "在目标 QwenPaw 宿主聊天框输入 /join <接入码> 完成绑定": { en: "Type /join <join-code> in the target QwenPaw host chat box to complete binding" },
  "外部 Agent 名册": { en: "External Agent roster" },
  "Controller 无列表端点 = 本页维护的本地名册（逐 Agent 权威读）": { en: "Controller has no list endpoint = local roster maintained by this page (authoritative read per Agent)" },
  "名册为空——先在下方创建外部 Agent": { en: "Roster is empty - create an external Agent below first" },
  "创建外部 Agent（C-1）": { en: "Create external Agent (C-1)" },
  "Agent 名（id，小写字母/数字/-）": { en: "Agent name (id, lowercase letters/digits/-)" },
  "归属人（Owner Human）": { en: "Owner (Owner Human)" },
  "请选择归属人": { en: "Select owner" },
  "归属人（ownerHuman）必填": { en: "Owner (ownerHuman) is required" },
  "归属人": { en: "Owner" },
  "委托团队（可选）": { en: "Delegated teams (optional)" },
  "委托团队": { en: "Delegated teams" },
  "显示名（可选）": { en: "Display name (optional)" },
  "创建中…": { en: "Creating..." },
  "先在左侧选中一个外部 Agent，再发码 / 列码 / 解绑": { en: "Select an external Agent on the left first, then issue / list codes / unbind" },
  "新接入码（仅此一次明文，复制后不可再查看）": { en: "New join code (one-time plaintext; cannot be viewed again after copying)" },
  "签发接入码（C-2，默认 24h）": { en: "Issue join code (C-2, default 24h)" },
  "解绑（C-7）": { en: "Unbind (C-7)" },
  "接入码列表（C-3，不含明文）": { en: "Join codes (C-3, no plaintext)" },
  "暂无接入码": { en: "No join codes yet" },
  "过期": { en: "Expired" },

  // ── #1681 Phase 1 EN parity round-2（round-14 UI harness E2 根因面：
  //    通知/对话层硬编码 CJK 全量 tr() 化 + 登记）──
  "已签发": { en: "Issued" },
  "已消费": { en: "Consumed" },
  "已撤销": { en: "Revoked" },
  "已绑定": { en: "Bound" },
  "Agent 名与团队名必填": { en: "Agent name and team name are required" },
  "Agent 创建成功：": { en: "Agent created successfully:" },
  "接入码已签发（仅此一次明文展示，请立即复制并交付给目标 QwenPaw 宿主）": { en: "Join code issued (plaintext shown only this once - copy it now and hand it to the target QwenPaw host)" },
  "Controller 未返回接入码": { en: "Controller did not return a join code" },
  "确认解绑该外部 Agent？其绑定凭证将立即失效。": { en: "Confirm unbinding this external Agent? Its binding credential will be invalidated immediately." },
  "已解绑：": { en: "Unbound: " },
  "解绑指令已送达": { en: "Unbind command delivered" },
  "凭证有效期至": { en: "credential valid until" },
  "请求失败": { en: "Request failed" },

  // ── #1681 / 0.5.2-beta9.290: user-facing Join/Onboarding entry + admin
  //    external-agent section (controller list attempt / join-code revoke) ──
  "接入/纳管": { en: "Join / Onboarding" },
  "接入": { en: "Join" },
  "此入口绑定的是本机 QwenPaw 助手的 AgentTeams 身份（外部纳管 Agent），不是人类管理员/用户登录；人类 L1/L2 登录在「配置」页单独管理，两套凭证互不混用。": {
    en: "This entry binds the local QwenPaw assistant's AgentTeams identity (an external managed Agent), not the human admin/user login. Human L1/L2 login is managed separately on the Configuration page; the two credential sets never mix.",
  },
  "输入接入码并一键入群，把本机 QwenPaw 助手接入 AgentTeams（也可在聊天框输入 /join <接入码>）。接入码只提交给本机插件，不在页面或日志回显。": {
    en: "Enter a join code and click one-click join to connect the local QwenPaw assistant to AgentTeams (or type /join <join-code> in chat). The join code is submitted only to the local plugin and is never echoed in the page or logs.",
  },
  "接入码（Token）": { en: "Join code (token)" },
  "JN-…": { en: "JN-…" },
  "一键入群": { en: "One-click join" },
  "入群中…": { en: "Joining..." },
  "请输入接入码": { en: "Enter a join code" },
  "本机助手绑定态": { en: "Local assistant binding state" },
  "刷新绑定态": { en: "Refresh binding state" },
  "助手名称": { en: "Assistant name" },
  "助手": { en: "Assistants" },
  "assistant（秘书）": { en: "assistant (secretary)" },
  "worker（团队成员）": { en: "worker (team member)" },
  "请选择角色": { en: "Select a role" },
  "外部纳管 Agent（owner=human，runtime=qwenpaw；role 必选：assistant=秘书（owner 绑定），worker=团队成员（归团队管））。": { en: "External agent (owner=human, runtime=qwenpaw; role is required: assistant=secretary (owner-bound), worker=team member (team-managed))." },
  "AT 助手": { en: "AT Assistant" },
  "与助手私聊": { en: "Chat with the assistant" },
  "Homeserver": { en: "Homeserver" },
  "本机 Matrix 频道 Agent": { en: "Local Matrix channel Agent" },
  "已加入房间": { en: "Joined rooms" },
  "解除绑定（撤销）": { en: "Remove binding (revoke)" },
  "确认解除本机绑定？本机助手的绑定凭证将立即失效。": {
    en: "Remove the local binding? The local assistant's binding credential will be invalidated immediately.",
  },
  "已解除本机绑定（已撤销）": { en: "Local binding removed (revoked)" },
  "绑定成功：本机 QwenPaw 助手已接入 AgentTeams": {
    en: "Binding succeeded: the local QwenPaw assistant is now connected to AgentTeams",
  },
  "本机绑定已撤销或已失效；可重新输入接入码完成绑定（同一 Agent 身份保留，无需重新创建）。": {
    en: "The local binding was revoked or is no longer valid; enter a new join code to bind again (the same Agent identity is kept, no need to recreate it).",
  },
  "本机尚未绑定。输入接入码完成绑定，或在 QwenPaw 聊天框输入 /join <接入码>。": {
    en: "This machine is not bound. Enter a join code to bind, or type /join <join-code> in the QwenPaw chat.",
  },
  "团队与任务": { en: "Team & tasks" },
  "助手任务/进度接口尚未就绪（等待 controller 的 Team/Task/auth 支持）；当前只展示真实绑定身份，不伪造任务数据。": {
    en: "Assistant task/progress API not ready yet (waiting for controller Team/Task/auth support); only the real bound identity is shown and no task data is fabricated.",
  },
  "绑定后在这里显示本机助手的团队与任务。": {
    en: "After binding, the local assistant's team and tasks will appear here.",
  },
  "外部纳管助手 Agent（owner=human，runtime=qwenpaw；role=assistant 为本地助手，worker 为团队成员）。": {
    en: "Externally managed assistant Agent (owner=human, runtime=qwenpaw; role=assistant is the local assistant, worker is a team member).",
  },
  "Controller Agent 列表（GET /api/v1/agents，权威）": {
    en: "Controller Agent list (GET /api/v1/agents, authoritative)",
  },
  "Controller 无 Agent 列表端点（GET /api/v1/agents → 404/405）= 本地名册（逐 Agent 权威读）": {
    en: "Controller has no Agent list endpoint (GET /api/v1/agents → 404/405) = local roster (authoritative read per Agent)",
  },
  "Controller 尚未提供 Agent 列表 API，已诚实回退本地名册；不显示未验证的 Agent。": {
    en: "The Controller does not provide an Agent list API yet; honestly falling back to the local roster. Unverified Agents are not displayed.",
  },
  "读取 Controller Agent 列表失败，回退本地名册：": {
    en: "Failed to read the Controller Agent list; falling back to the local roster: ",
  },
  "请选择团队": { en: "Select a team" },
  "团队名": { en: "Team name" },
  "团队列表不可用，请手动输入团队名": {
    en: "Team list unavailable; enter the team name manually",
  },
  "确认撤销该接入码？撤销后立即失效，不可再兑换。": {
    en: "Revoke this join code? It becomes invalid immediately and can no longer be exchanged.",
  },
  "接入码已撤销": { en: "Join code revoked" },
  "健康探测": { en: "Health probe" },
  "健康探测 = 请求 Manager 的 Harness 重新做一次模型数据面检查（POST /managers/{name}/health/probe → 202 入队，harness 30s 内回写 GET /health）；不改配置。": { en: "Health probe asks the Manager's Harness to re-run a model data-plane check (POST /managers/{name}/health/probe → 202 queued; the harness writes GET /health within 30s); no config changes." },
  "健康探测成功": { en: "Health probe passed" },
  "健康探测未通过": { en: "Health probe failed" },
  "健康检查已入队（request {id}），等待 Manager 镜像回报…": { en: "Health check queued (request {id}); waiting for the Manager image to report…" },
  "健康检查已入队（request {id}），等待 Worker 镜像回报…": { en: "Health check queued (request {id}); waiting for the Worker image to report…" },
  "无报告": { en: "No report" },
  "暂无健康报告（旧 Controller / 镜像未回报）": { en: "No health report yet (old Controller / image has not reported)" },
  "最近健康报告：{status} · {reason} · {checked}": { en: "Latest health report: {status} · {reason} · {checked}" },
  "模型健康（Harness）": { en: "Model health (Harness)" },
  "请求窗口已到期，Manager 镜像未回报健康报告（request {id}）": { en: "Request window expired; the Manager image did not report a health result (request {id})" },
  "模型娘": { en: "Model girls" },
  "头像系列": { en: "Avatar series" },
  "头像预览": { en: "Avatar preview" },
  "预设头像": { en: "Preset avatars" },
  "选择预设或上传图片；保存后写入共享存储，并通过 Matrix profile 同步给其他客户端。": { en: "Pick a preset or upload an image. Saving stores it in shared storage and mirrors it to the Worker's Matrix profile for other clients." },
  "头像已保存，Matrix 同步失败：{err}": { en: "Avatar saved, but Matrix sync failed: {err}" },
  "L2 创建权限（L1 控制）": { en: "L2 creation permissions (controlled by L1)" },
  "可新建团队": { en: "Can create teams" },
  "可新建 Worker": { en: "Can create workers" },
  "上限（0=不限）": { en: "Limit (0 = unlimited)" },

  "系统管理员密码请在「设置」→「入口管理员与 HTTPS」中修改；人员列表不提供密码重置。": { en: "Change the system administrator password in Settings → Entry administrator & HTTPS; the people list does not reset it." },

};
