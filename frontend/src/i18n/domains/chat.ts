// chat 域 i18n 字典（自 i18n.ts 按域拆分）：聊天（消息/已读回执/分栏/内置工具/事件流态）。

export const chatDict: Record<string, { en: string }> = {
  // ── ──
  "收藏（{n}）": { en: "Favourites ({n})" },
  "助理提醒": { en: "Assistant reminder" },
  "处理审批": { en: "Handle approval" },
  "无法识别该审批事件": { en: "Could not recognize this approval event" },
  "审批事件读取失败": { en: "Failed to load the approval event" },
  // ── 第三批：线程面板 / 动画相关 ──
  "话题": { en: "Thread" },
  "回复此话题…（Enter 发送，Shift+Enter 换行）": {
    en: "Reply to thread… (Enter to send, Shift+Enter for newline)",
  },
  "暂无回复": { en: "No replies yet" },
  "关闭话题": { en: "Close thread" },
  // ── 第四批：一键置底（，Element JumpToLatestButton 同款）──
  "回到最新消息": { en: "Back to latest" },
  "条新消息": { en: "new messages" },
  "查看": { en: "View" },
  "查看中": { en: "Viewing" },
  "跳转到原消息": { en: "Jump to original message" },
  // ── 第四批：工具调用/审批/通知/日期/树 ──
  "今天": { en: "Today" },
  "昨天": { en: "Yesterday" },
  "周日": { en: "Sun" },
  "周一": { en: "Mon" },
  "周二": { en: "Tue" },
  "周三": { en: "Wed" },
  "周四": { en: "Thu" },
  "周五": { en: "Fri" },
  "周六": { en: "Sat" },
  "{y}年{m}月{d}日": { en: "{y}-{m}-{d}" },
  "工具调用": { en: "Tool call" },
  "工具调用审批": { en: "Tool approval" },
  "工具调用需要审批": { en: "Tool call needs approval" },
  "已批准": { en: "Approved" },
  "已拒绝": { en: "Denied" },
  "拒绝": { en: "Deny" },
  "已复制": { en: "Copied" },
  "提及": { en: "Mention" },
  "发送文件/图片": { en: "Send file/image" },
  "添加文件/图片": { en: "Add file/image" },
  "待发送附件": { en: "Attachments to send" },
  "预览附件": { en: "Preview attachment" },
  "移除附件": { en: "Remove attachment" },
  "文件操作": { en: "File actions" },
  "播放视频": { en: "Play video" },
  "停止执行": { en: "Stop execution" },
  "正在停止执行": { en: "Stopping execution" },
  "停止 {name}": { en: "Stop {name}" },
  "停止当前执行": { en: "Stop current execution" },
  "终止本轮执行": { en: "Terminate this round" },
  "取消回复": { en: "Cancel reply" },
  "点击展开工具调用详情": { en: "Click to expand tool-call details" },
  "展开全文（{kb} KB）↓": { en: "Show full text ({kb} KB) ↓" },
  "领": { en: "L" },
  "工": { en: "W" },
  "审": { en: "C" },
  "待命": { en: "Idle" },
  "进行中": { en: "Running" },
  "未获取到团队数据——检查 Controller 地址与 token": {
    en: "No team data — check the Controller address and token",
  },
  "暂未发现团队房间——加入团队房间后这里显示你的团队结构": {
    en: "No team rooms found — join a team room to see your team structure here",
  },
  // ── cancelled 独立态 + 房间排序 + 事件流空态 ──
  "尚未配置 Matrix 地址——先去「配置」tab 填写并保存，再跑自检。": { en: "Matrix address not configured — fill in and save in the Settings tab first, then run the check." },
  "时间 ↓": { en: "Recent ↓" },
  "提及（{n}）": { en: "Mentions ({n})" },
  "暂无转换事件——平台侧 Controller 事件摄取尚未接通（端点只读、写入链路未部署，存量项目均为空），此面板当前恒为空。任务状态请查看上方拓扑/看板。": {
    en: "No transition events — the Controller-side event ingestion is not wired up yet (endpoint is read-only, write path not deployed, all existing projects are empty), so this panel is currently always empty. See the topology/board above for task status.",
  },
  "暂无工作流数据": { en: "No workflow data" },
  "共 {n} 条工作流": { en: "{n} workflows" },
  "暂无 Worker 数据": { en: "No worker data" },
  "共 {n} 个团队": { en: "{n} teams" },
  "个产物": { en: "artifacts" },
  "最近动态": { en: "Recent Activity" },
  "暂无房间消息": { en: "No room messages" },
  "（非文本消息）": { en: "(non-text message)" },
  "运行 {a} · 排队 {b}": { en: "Running {a} · Queued {b}" },
  "启动页": { en: "Startup Page" },
  "上次打开的页面": { en: "Last opened page" },
  "任务审批": { en: "Task Approvals" },
  "暂无任务审批请求": { en: "No pending task approvals" },
  "审批类型": { en: "Action" },
  "请求人": { en: "Requester" },
  "审批状态": { en: "Status" },
  "所需角色": { en: "Required role" },
  "待审批": { en: "Pending Approvals" },
  "暂无待审批请求": { en: "No pending approvals" },
  "空闲": { en: "Idle" },
  "排队": { en: "Queued" },
  "运行": { en: "Running" },
  "吞吐": { en: "Throughput" },
  "暂无负载数据": { en: "No load data" },
  "显存：权重 {a}G · KV {b}G · 图 {c}G": { en: "VRAM: weights {a}G · KV {b}G · graph {c}G" },
  "更新于 {time}": { en: "Updated at {time}" },
  "SGLang {v} · 每 rank {n} 卡": { en: "SGLang {v} · {n} GPU(s) per rank" },
  "KV 占用": { en: "KV usage" },
  "自动刷新 15 秒": { en: "Auto-refresh 15s" },
  "{n} 行 · 更新于 {time}": { en: "{n} lines · updated at {time}" },
  "拖动调整宽度": { en: "Drag to resize" },
  // ── 已读回执──
  "未找到该消息的上下文——可手动加载更早消息后重试": {
    en: "No context found for this message — try loading earlier messages and retry",
  },
  "定位失败——原消息上下文拉取出错，可手动加载更早消息后重试": {
    en: "Locating failed — error fetching the original message context; try loading earlier messages and retry",
  },
  "去房间": { en: "Open room" },
  "一键全部已读（m.read + m.fully_read 双写，清 Element 侧未读）": {
    en: "Mark all rooms read (dual write m.read + m.fully_read, clears Element unread)",
  },
  // ── 12.14：聊天分栏（强制开关 + 自检诊断）──
  "聊天页面强制左右分栏": { en: "Force side-by-side chat layout" },
  "聊天布局诊断（客户端）": { en: "Chat layout diagnostics (client-side)" },
  "重新测量": { en: "Measure again" },
  "排查「聊天分栏/滚动」问题时：把上面几行原样发我（数字即现场）。": { en: "When debugging chat split/scroll issues: send me those lines verbatim (the numbers are the scene)." },
  "名称": { en: "Name" },
  "添加提供商": { en: "Add provider" },
  "添加路由": { en: "Add route" },
  "协议": { en: "Protocol" },
  "令牌（每行一个）": { en: "Tokens (one per line)" },
  "Base URL（可选）": { en: "Base URL (optional)" },
  "路径前缀（可选）": { en: "Path prefix (optional)" },
  "模型映射（每行 pattern=目标模型，可选）": { en: "Model mapping (pattern=target per line, optional)" },
  "模型映射 pattern=目标（可选）": { en: "Model mapping pattern=target (optional)" },
  "令牌故障转移（可选）": { en: "Token failover (optional)" },
  "健康检查模型（可选）": { en: "Health-check model (optional)" },
  "路径匹配": { en: "Path match" },
  "请求模型匹配（每行 EQUAL:模型 / PRE:前缀，可选）": { en: "Model predicates (EQUAL:model / PRE:prefix per line, optional)" },
  "上游": { en: "Upstreams" },
  "提供商": { en: "Provider" },
  "添加上游": { en: "Add upstream" },
  "启用认证": { en: "Enable auth" },
  "授权 Consumer（每行一个，可选）": { en: "Allowed consumers (one per line, optional)" },
  "取消": { en: "Cancel" },
  // 去重对齐原 DICT 生效值：manage 域同键 "Created" 在合并序中在后（先展示），
  // 删其定义后此处须保留 "Created" 以零行为变化。
  "创建": { en: "Create" },
  "创建失败": { en: "Create failed" },
  "名称不能为空": { en: "Name is required" },
  "至少需要一个凭据": { en: "At least one token is required" },
  "至少需要一个上游": { en: "At least one upstream is required" },
  "多个上游的权重总和必须为 100": { en: "Upstream weights must sum to 100" },
  "认证启用时至少需要一种凭据类型": { en: "Enable at least one credential type when auth is on" },
  "已创建提供商「{n}」": { en: "Provider \u201c{n}\u201d created" },
  "已创建路由「{n}」": { en: "Route \u201c{n}\u201d created" },
  "添加/编辑/删除经 Console 会话透传到 Higress Console（与 dashboard 模型管理面同款端点）": { en: "Create/edit/delete pass through the Console session to Higress Console (same endpoints as the dashboard model management)" },
  "当前为只读——编辑/删除需管理员账号密码验证（Console 会话）后开放": { en: "Read-only now — enable editing/deletion after admin account verification (Console session)" },
  "删除路由「{n}」？": { en: "Delete route \"{n}\"?" },
  "删除提供商「{n}」？": { en: "Delete provider \"{n}\"?" },
  "已删除路由「{n}」": { en: "Route \"{n}\" deleted" },
  "已删除提供商「{n}」": { en: "Provider \"{n}\" deleted" },
  "已更新路由「{n}」": { en: "Route \"{n}\" updated" },
  "已更新提供商「{n}」": { en: "Provider \"{n}\" updated" },
  "删除失败": { en: "Delete failed" },
  "更新失败": { en: "Update failed" },
  "编辑模式：名称不可修改（按原名称提交）": { en: "Edit mode: name is fixed (submitted under the original name)" },
  "编辑提供商": { en: "Edit Provider" },
  "编辑路由": { en: "Edit Route" },
  "令牌（每行一个，留空=保持现有凭据）": { en: "Tokens (one per line; empty = keep current credentials)" },
  "模型网关数据暂不可用（Controller 返回 5xx）——请检查 Controller 的网关后端配置（Higress Console 可达性与凭据），稍后重试": { en: "Model gateway data temporarily unavailable (Controller returned 5xx) — check the Controller's gateway backend (Higress Console reachability and credentials) and retry" },


  // ── 内置工具（消费 #1255）──
  "工具": { en: "Tools" },
  "重试": { en: "Retry" },
  "描述": { en: "Description" },
  "（无描述）": { en: "(no description)" },
  "装载渠道": { en: "Loaded via" },
  "异步执行": { en: "Async execution" },
  "需配置": { en: "Needs config" },
  "{w} 已启用": { en: "{w} enabled" },
  "{w} 已停用": { en: "{w} disabled" },
  "{w} 异步执行已启用": { en: "{w} async execution enabled" },
  "{w} 异步执行已停用": { en: "{w} async execution disabled" },
  "修改失败：{m}": { en: "Update failed: {m}" },
  "当前角色仅可查看工具设置，不能修改（Controller 拒绝）": {
    en: "Current role can only view tool settings, not modify them (rejected by Controller)",
  },
  "当前角色仅可查看工具设置，不能修改（团队 Leader 只读 / L2 限本团队）": {
    en: "Current role can only view tool settings, not modify them (team leader read-only / L2 limited to own teams)",
  },
  "内置工具 API 不可用（Controller 版本较低或无该 Worker 访问权）": {
    en: "Built-in tools API unavailable (older Controller or no access to this worker)",
  },
  "当前 Controller 版本（未合并 #1255 的版本）无此 API，或当前账号无该 Worker 的访问权。升级 Controller 后本节自动点亮。": {
    en: "The current Controller (pre-#1255) has no such API, or the current account has no access to this worker. This section activates automatically after upgrading the Controller.",
  },
  "内置工具加载失败": { en: "Failed to load built-in tools" },
  "会话": { en: "Conversations" },
  "会话列表": { en: "Chat list" },
  "当前账号在此 Worker 的可见范围内没有活跃会话（L2 仅自己所在房间）": {
    en: "No active sessions visible to this account for this worker (L2 is limited to your own rooms)",
  },
  // 
  "运行配置": { en: "Runtime config" },
  "OpenClaw 运行配置": { en: "OpenClaw runtime config" },
  "Hermes 运行配置": { en: "Hermes runtime config" },
  "当前控制器版本不支持该运行时配置面（控制器支持：{list}）": {
    en: "This controller version does not support the config surface for this runtime (supported: {list})",
  },
  "运行配置不可用": { en: "Runtime config unavailable" },
  "该 Worker 不支持运行配置": { en: "This worker does not support runtime config" },
  "仅 spec.runtime = qwenpaw 的 Worker 支持。": {
    en: "Only workers with spec.runtime = qwenpaw are supported.",
  },
  // ── O2：OpenClaw 配置面板（通配条目 / 动态行 / 过滤 / 只读）──
  "添加条目": { en: "Add entry" },
  "条目名": { en: "Entry name" },
  "添加一行": { en: "Add row" },
  "键": { en: "Key" },
  "值": { en: "Value" },
  "复合结构，暂不支持编辑": { en: "Composite structure, not editable yet" },
  "已设置，未修改时保持原值": { en: "Set — kept when unchanged" },
  "仅看已修改": { en: "Show changed only" },
  "搜索字段…": { en: "Search fields…" },
  // ── ──
  "已到最早的消息": { en: "You've reached the earliest messages" },
  "等待输入": { en: "Awaiting input" },
  "Worker 正在执行激活 loop": { en: "Worker is running an active loop" },
  "基本": { en: "Basic" },
  "系统": { en: "System" },
  "审批端点有上游路径缺陷（502，修复待合入并重建 Controller）；该账号旧端点无权限——L1 账号可经旧端点读取": {
    en: "The approval endpoint has an upstream path defect (502; fix pending merge and Controller rebuild) and this account cannot use the legacy endpoint — an L1 account can read via it",
  },
  "设置失败：当前 Controller 审批端点有上游路径缺陷（502，修复待合入并重建）；旧端点不可用——{detail}": {
    en: "Save failed: the Controller approval endpoint has an upstream path defect (502; fix pending merge and rebuild) and the legacy endpoint is unavailable — {detail}",
  },
  "{n} 秒": { en: "{n}s" },
  "启用自动重试": { en: "Enable auto-retry" },
  "LLM 调用失败（限流/超时/5xx）时自动重试。关闭后失败立即上抛。": {
    en: "Auto-retry when an LLM call fails (throttling / timeout / 5xx). When off, failures surface immediately.",
  },
  "最大重试次数": { en: "Max retries" },
  // ── 本地聊天缓存（IndexedDB）──
  "显示的是本地缓存——网络消息暂未更新": {
    en: "Showing the local cache — network messages have not updated yet",
  },
  // ── 跳转上下文窗（jumpContext，已退役；键留档）──
  "展开全部上下文": { en: "Expand all context" },
  "条": { en: "events" },
  // ── 批次 3：聊天页优化（过程折叠条 / 任务事件卡）──
  // 过程条父头（17.4）：主标签恒「执行过程」，思考/工具各自计数段，时长挂工具段尾
  "执行过程": { en: "Execution" },
  "思考 {n} 次": { en: "{n} thoughts" },
  "工具 {n} 次 · {x}s": { en: "{n} tool calls · {x}s" },
  "工具 {n} 次": { en: "{n} tool calls" },
  // 思考行标签（m.notice 推理帧并入过程条，逐段折叠）
  "思考": { en: "Thinking" },
  // 结构化运行时块（org.agentteams.run）：confirmation / error 呈现
  "待确认": { en: "Awaiting confirmation" },
  "需在 Matrix 回复审批": { en: "Reply in Matrix to approve" },
  "外部文件": { en: "External files" },
  "运行失败": { en: "Run failed" },
  "静默结束": { en: "Ended quietly" },
  // ── Dashboard #389：子智能体身份/任务标题 ──
  "创建子智能体": { en: "Create subagent" },
  "向子智能体发送消息": { en: "Message subagent" },
  "恢复子智能体": { en: "Resume subagent" },
  "等待子智能体": { en: "Wait for subagent" },
  "关闭子智能体": { en: "Close subagent" },
  "子智能体操作": { en: "Subagent action" },
  "{n} 个子智能体": { en: "{n} subagent(s)" },
  "{n} 个子智能体工作中": { en: "{n} subagent(s) working" },
  "创建中": { en: "Creating" },
  "工作中": { en: "Working" },
  "已关闭": { en: "Closed" },
  "结果未确认": { en: "Result unconfirmed" },
  "进行中…": { en: "In progress…" },
  "点击展开思考过程": { en: "Click to expand thinking" },
  "点击展开思考过程与工具调用详情": {
    en: "Click to expand thinking and tool-call details",
  },
  "{x}s": { en: "{x}s" },
  "{w} 已派遣": { en: "{w} dispatched" },
  "{w} 完成": { en: "{w} done" },
  "{w} 失败": { en: "{w} failed" },
  "{w} 超时": { en: "{w} timed out" },
  // ── 16.46：刻度轨退化文字条（>500 turn）──
  "共 {n} 回合 · 点击回底部": { en: "{n} turns · click to jump to bottom" },
  // ── C1a-1：模型设置统一「先 Provider 后模型」──
  // 失配=不可保存（provider+model 原子对）：提示 div 与保存拦截 message
  // 复用本键（不另设第二套文案）。
  "该模型不属于所选 Provider（不可保存：请调整 Provider 或重新选择模型）": {
    en: "Model does not belong to the selected Provider (cannot save: adjust the Provider or reselect the model)",
  },
  "模型与 Provider 失配（不可保存，请调整后重试）：{list}": {
    en: "Model/Provider mismatch (cannot save; adjust and retry): {list}",
  },
  "Provider 决定实际转发目标（仅模型 alias 不够）": {
    en: "The Provider decides the actual forwarding target (the model alias alone is not enough)",
  },
  "Provider 与模型成对刷写；留空=不改": {
    en: "Provider and model are painted as a pair; empty = leave unchanged",
  },
  // ── M1：模型设置入口补全覆盖 + 创建 Worker 改成只创建（C1a-2）──
  "创建 Worker": { en: "Create worker" },
  "Worker 已创建": { en: "Worker created" },
  "Worker 已创建——未配模型（跟随集群默认）": {
    en: "Worker created — no model set (follows cluster default)",
  },
  "加入团队请在团队配置的成员列表中操作": {
    en: "To add it to a team, edit the member list in team configuration",
  },
  // 辅助键（创建表单底部提示）：
  "创建后由 Controller 调和器拉镜像起容器（数分钟就绪）。": {
    en: "The Controller reconciler pulls the image and starts the container after creation (ready in minutes).",
  },
  "Provider（留空=跟随默认）": { en: "Provider (empty = follow default)" },
  // ── #1477 消费侧：Worker 列表瘦身（fields=spec,status）+ 写前读 detail ──
  "正在读取 Worker 配置…": { en: "Loading worker config…" },
  "未读取到 Provider（保存时保持不变）": { en: "Provider not read (kept unchanged on save)" },
  "读取 Worker 配置失败": { en: "Failed to load worker config" },
  "展开后加载": { en: "Load on expand" },
  "无": { en: "None" },
  // ── #1473 消费侧：重启动作 + 主模型热应用文案 ──
  "重启": { en: "Restart" },
  "重启 Worker {name}？": { en: "Restart Worker {name}?" },
  "重启 Manager {name}？": { en: "Restart Manager {name}?" },
  "停止并重新启动容器：运行中的进程重新读配置；进行中的任务会被中断。": {
    en: "Stop and restart the container: running processes re-read their config; in-flight tasks will be interrupted.",
  },
  "{name} 重启中": { en: "{name} is restarting" },
  "立即重启": { en: "Restart now" },
  "已发送重启": { en: "Restart sent" },
  "模型已保存（立即生效）": { en: "Model saved (effective immediately)" },
  // ── Q：工作区容量配额迁到人员管理（设置入口在人员详情；其余键复用已有：
  // 保存/取消/已保存/刷新/加载中…/配额（MB）/请输入有效配额/清除配额/清除配额？）──
  "工作区容量配额": { en: "Workspace storage quota" },
  "已用 {a} / 上限 {b}": { en: "Used {a} / limit {b}" },
  "无限制 · 已用 {a}": { en: "Unlimited · used {a}" },
  "设置配额（MB）": { en: "Set quota (MB)" },
  "清除后该人员文件存储无限制。": {
    en: "After clearing, this person's file storage is unlimited.",
  },
  "容量配额在「人员管理」中设置": { en: "Storage quota is set in People management" },
  "配额读取失败（可点开重试）": {
    en: "Failed to fetch quota (click to open to retry)",
  },
  // ── A1b：团队视角（#1503）通知中心「待处理」页签 ──
  // 复用既有键：全部（worker.ts）/ 加载中…（creds.ts）/ 去房间（本文件），不重复。
  "全部（聚合）": { en: "All (aggregated)" },
  "团队视角": { en: "Team view" },
  "待处理": { en: "Pending" },
  "逾期": { en: "Overdue" },
  "已解决": { en: "Resolved" },
  "聚合视图": { en: "Aggregated view" },
  "当前控制器不支持团队视角（需 #1503）": {
    en: "This controller does not support the team view (#1503 required)",
  },
  "{n} 个项目读取失败已跳过": { en: "{n} project(s) skipped — failed to read" },
  "未发送通知": { en: "No notification sent" },
  "已发送": { en: "Sent" },
  "房间已接受": { en: "Room accepted" },
  "通道已接受": { en: "Channel accepted" },


  // ── C1a-2：模型设置增加 CodingCLI 条目（先 Provider 后模型；provider 落
  // model.baseUrl；其余键复用既有：未配置/重试/加载中…/已保存/刷新/取消/保存/Provider/模型）──
  "CodingCLI 模型": { en: "CodingCLI models" },
  "跟随 Worker": { en: "Follow worker" },
  "跟随子代理": { en: "Follow subagent" },
  "跟随模式": { en: "Follow mode" },
  "可用提供商": { en: "Available providers" },
  "跟随主模型": { en: "Follows main model" },
  "跟随目标模型未设置，无法保存": { en: "Follow target model is not set; cannot save" },
  "独立": { en: "Independent" },
  "该 CLI 不支持 Provider 维度（扁平模型名）": {
    en: "This CLI has no Provider dimension (flat model name)",
  },
  "当前没有独立 Provider 条目；可跟随 Worker / 子代理，或在 Coding CLI settings 里配置 modelProviders。": {
    en: "No independent provider entries yet — follow the worker/subagent, or configure modelProviders in Coding CLI settings.",
  },
  "CLI settings 暂无 modelProviders 条目；可选 Worker Provider 候选（只写模型名，不写 baseUrl），或跟随 Worker / 子代理。": {
    en: "No modelProviders entries in CLI settings; choose a Worker provider candidate (writes the model name only, no baseUrl), or follow the worker/subagent.",
  },
  "Provider 条目由 Coding CLI 面板维护（L1）": {
    en: "Provider entries are maintained in the Coding CLI panel (L1)",
  },

  // ── C2：Model Access（#1513）授权/继承/锁定展示 ──
  // 复用既有键：只读（worker.ts）；保存/取消/修改等已存在，不重复。
  "可编辑": { en: "Editable" },
  "继承自 {x}": { en: "Inherited from {x}" },
  "未授权": { en: "Not granted" },
  "BYOK 不支持": { en: "BYOK unsupported" },
  "当前账号未被授予任何模型，请联系管理员（Model Access）": {
    en: "This account has no model grants — contact an admin (Model Access)",
  },
  "模型目录暂不可用": { en: "Model catalog unavailable" },
  "该组合不在授权范围": { en: "This combination is outside the granted set" },

  // ── X1c / N：地址免填协议（scheme-less 地址自动识别）──
  "192.168.1.10:6866 或 ctlr.example.com:7113（host:port，自动识别 https / http）": {
    en: "192.168.1.10:6866 or ctlr.example.com:7113 (host:port, https / http auto-detected)",
  },
  "未写协议时 https 优先（探测失败回退 http），显式 http:// 不升级": {
    en: "Without a scheme, https is tried first (falls back to http); an explicit http:// is never upgraded",
  },

  // ── R15 聊天团队/房间切换 + R13 任务备注 ──
  "团队切换": { en: "Team" },
  "房间切换": { en: "Room" },
  "切换团队/房间": { en: "Switch team / room" },
  "其他房间": { en: "Other rooms" },
  "备注": { en: "Notes" },
  "打开任务备注（meta.json）": { en: "Open task notes (meta.json)" },

  // ── R11 语音输入（Web Speech API）──
  "语音输入": { en: "Voice input" },
  "停止语音输入": { en: "Stop voice input" },
  "正在听…": { en: "Listening…" },
  "未获得麦克风权限，请在浏览器设置中允许后重试": {
    en: "Microphone permission denied. Allow it in your browser settings and try again.",
  },
  "未找到可用的麦克风": { en: "No microphone available" },
  "没有识别到语音，请再试一次": {
    en: "No speech detected. Please try again.",
  },
  "语音识别网络错误，请检查网络后重试": {
    en: "Speech recognition network error. Check your connection and try again.",
  },
  "语音识别出错，请重试": {
    en: "Speech recognition failed. Please try again.",
  },
  // ── 聊天图片灯箱（应用内查看器：缩放/切图/下载）──
  "图片预览": { en: "Image preview" },
  "图片加载失败": { en: "Failed to load image" },
  "上一张": { en: "Previous" },
  "下一张": { en: "Next" },
  // ── run-ending 哨兵收尾条（dashboard parseRunEnding 三类文案；
  // 「任务已取消」用 workflow.ts 存量键，tr 跨域解析，此处不重复）──
  "已处理（无回复）": { en: "Processed (no reply)" },
  "任务异常": { en: "Task failed" },
  // ── 正在输入指示（dashboard typing-indicator 3 档文案；
  // en 复数数走 {x}=N-1 双占位）──
  "{n} 正在输入": { en: "{n} is typing" },
  "{a} 和 {b} 正在输入": { en: "{a} and {b} are typing" },
  "{a} 和其他 {x} 人正在输入": { en: "{a} and {x} others are typing" },
  // ── i18n 审计（2026-11-19）：文件预览 / 发起任务草稿 / 下载上传 ──
  "正在加载消息…": { en: "Loading messages…" },
  "代理抓取 HTTP {s}": { en: "Proxy fetch HTTP {s}" },
  "代理抓取 {e}": { en: "Proxy fetch {e}" },
  "直连 HTTP {s}": { en: "Direct fetch HTTP {s}" },
  "直连 {e}": { en: "Direct fetch {e}" },
  "无可用请求路径（mxc 需媒体代理，直链需 http）": {
    en: "No usable request path (mxc URLs need the media proxy; direct links need http)",
  },
  "图片超过 8MB，请直接下载": { en: "Image exceeds 8MB — please download it instead" },
  "Excel 文件超过 4MB，请直接下载": { en: "Excel file exceeds 4MB — please download it instead" },
  "预览解析失败：{e}": { en: "Preview parse failed: {e}" },
  "文本超过 2MB，请直接下载": { en: "Text exceeds 2MB — please download it instead" },
  "内容是网页而非 markdown（附件地址指向页面兜底，或文件本身是 HTML），请让发送方重新上传": {
    en: "Content is a web page, not markdown (the attachment URL points to a fallback page, or the file itself is HTML) — ask the sender to re-upload",
  },
  "文件超过 2MB，请直接下载": { en: "File exceeds 2MB — please download it instead" },
  "二进制文件，请直接下载": { en: "Binary file — please download it instead" },
  "该附件没有可用的文件地址": { en: "This attachment has no usable file URL" },
  "原始值：": { en: "Raw value:" },
  "发送方可能用了非 Matrix 的直链且已失效。请在聊天里点「下载」按钮，或让 Worker 重新上传文件。": {
    en: "The sender may have used a non-Matrix direct link that has since expired. Click “Download” in chat, or ask the worker to re-upload.",
  },
  "文件内容拉取失败": { en: "Failed to fetch file content" },
  "原始地址：{u}": { en: "Original URL: {u}" },
  "新窗口打开原链接": { en: "Open original link in a new window" },
  "加载预览…": { en: "Loading preview…" },
  "PDF 预览": { en: "PDF preview" },
  "PPT 预览": { en: "PPT preview" },
  "文档超过 50MB，请直接下载": { en: "Document exceeds 50MB; please download directly" },
  "列{n}": { en: "Column {n}" },
  "@{name} 你好，我想发起一个新任务：\n\n【任务目标】\n（在这里描述你要做什么，例如：调研竞品 X 的定价策略并输出报告）\n\n【期望产出】\n（例如：一份 Markdown 报告，周五前）\n\n请先确认需求，有不清楚的直接问我。": {
    en: "@{name} Hi, I'd like to start a new task:\n\n[Goal]\n(Describe what you want done, e.g. research competitor X's pricing and produce a report)\n\n[Expected output]\n(e.g. a Markdown report by Friday)\n\nPlease confirm the requirements first — ask me directly if anything is unclear.",
  },
  "操作系统「下载」文件夹（桌面版不提供下载列表，如 Windows C:\\Users\\<用户名>\\Downloads）": {
    en: "The OS “Downloads” folder (the desktop app has no download list, e.g. Windows C:\\Users\\<user>\\Downloads)",
  },
  "浏览器默认下载目录": { en: "The browser's default download folder" },
  "已下载到{w}：{f}": { en: "Saved to {w}: {f}" },
  "上传失败 HTTP {s}": { en: "Upload failed HTTP {s}" },
  "表格为空": { en: "Table is empty" },
  "仅显示前 {a} 行（共 {b} 行），完整内容请下载": {
    en: "Showing first {a} rows ({b} total) — download for the full content",
  },
  "不是有效的 xlsx 文件：{e}": { en: "Not a valid xlsx file: {e}" },
  "xlsx 内未找到工作表数据": { en: "No worksheet data found in the xlsx" },
  "工作表为空": { en: "Worksheet is empty" },
  // ── OPT-4（.271）失败消息出口 ──
  "重发": { en: "Resend" },
  "重发失败消息": { en: "Resend failed message" },
  "移除失败消息": { en: "Remove failed message" },
  // ── 网关 Provider/Route 表单字段与只读详情、模型目录提示 ──
  "1-40 位小写字母/数字/连字符，首尾为字母或数字": {
    en: "1-40 lowercase letters, digits or hyphens; must start and end with a letter or digit",
  },
  "Provider 名称只能使用 1-40 位小写字母/数字/连字符，且首尾必须是字母或数字": {
    en: "Provider name must be 1-40 lowercase letters, digits or hyphens, starting and ending with a letter or digit",
  },
  "高级 rawConfigs 必须是 JSON 对象": { en: "Advanced rawConfigs must be a JSON object" },
  "高级 rawConfigs（JSON，可选；仅未结构化字段）": {
    en: "Advanced rawConfigs (JSON, optional; unstructured fields only)",
  },
  "保留并编辑未列出的 Higress rawConfigs 字段（如 customSettings、类型专属字段、providerBasePath）；openaiCustomUrl/modelMapping 由上方控件管理。": {
    en: "Preserve and edit Higress rawConfigs fields not listed above (e.g. customSettings, type-specific fields, providerBasePath); openaiCustomUrl/modelMapping are managed by the controls above.",
  },
  "{t}（当前网关不可用）": { en: "{t} (unavailable in this gateway)" },
  "仅 OpenAI 类型使用 Base URL；其他类型的专属字段（含 providerBasePath）请写在下方的 rawConfigs JSON。": {
    en: "Base URL applies to OpenAI providers only; put type-specific fields (including providerBasePath) in the rawConfigs JSON below.",
  },
  "最少连续失败次数（令牌不可用阈值）": { en: "Min consecutive failures to mark a token down" },
  "最少连续成功次数（令牌恢复阈值）": { en: "Min consecutive successes to mark a token up" },
  "健康检测间隔（毫秒）": { en: "Health-check interval (ms)" },
  "健康检测超时（毫秒）": { en: "Health-check timeout (ms)" },
  "启用令牌故障转移时需填写完整阈值与超时": {
    en: "Fill in all thresholds and timeouts when token failover is enabled",
  },
  "已配置 {n} 个凭据": { en: "{n} credentials configured" },
  "上游权重总和必须为 100": { en: "Upstream weights must sum to 100" },
  "授权 Consumer（可选，可多选/输入）": { en: "Allowed consumers (optional; select or type)" },
  "选择或输入 Consumer 名称": { en: "Select or type a consumer name" },
  "Controller 未开放降级配置写入（AGENTTEAMS_HIGRESS_FALLBACK_CONFIG_WRITE_ENABLED）；编辑并保存路由会移除现有 fallbackConfig。": {
    en: "Controller has not enabled fallback config writes (AGENTTEAMS_HIGRESS_FALLBACK_CONFIG_WRITE_ENABLED); saving a route removes its existing fallbackConfig.",
  },
  "Controller 未开放降级配置写入；保存路由将移除现有 fallbackConfig，且本表单不编辑降级策略。": {
    en: "Controller has not enabled fallback config writes; saving the route removes its existing fallbackConfig, and this form does not edit fallback strategy.",
  },
  "现有降级配置将保留（本表单不编辑降级策略）。": {
    en: "The existing fallback config will be preserved (this form does not edit it).",
  },
  "端点": { en: "Endpoint" },
  "凭据": { en: "Credentials" },
  "模型匹配": { en: "Model predicates" },
  "降级策略": { en: "Fallback strategy" },
  "Controller 网关管理 API（读写）": { en: "Controller gateway API (read/write)" },
  "网关管理（读写）": { en: "Gateway management (read/write)" },
  "添加/编辑/删除经网关管理面透传到 Higress（Controller 网关管理 API 优先，旧版回退 Higress Console 会话）": {
    en: "Add/edit/delete are passed through the gateway management surface to Higress (Controller gateway API first, falling back to a legacy Higress Console session)",
  },
  "当前数据来自 Controller 只读路由目录；编辑/删除需要可用的 Controller 网关管理权限或 Higress Console 会话": {
    en: "This data comes from the Controller read-only route catalog; editing/deleting needs Controller gateway management access or a Higress Console session",
  },
  "模型网关数据不可用——网关管理凭据未配置且 Controller 版本过旧（需含 #1242 路由目录端点）": {
    en: "Model gateway data unavailable — no gateway management credentials, and the Controller is too old (needs the #1242 route-catalog endpoint)",
  },
  "模型目录暂不可用：无法校验或新增 Provider/模型，仅可保留或移除现有授权": {
    en: "Model catalog unavailable: cannot validate or add providers/models; existing grants can only be kept or removed",
  },
  "降级配置可写": { en: "Fallback config writable" },
  "降级配置只读": { en: "Fallback config read-only" },
  "会话上下文用量": { en: "Conversation context usage" },
  "压缩…": { en: "Compact…" },
  "压缩失败：{e}": { en: "Compaction failed: {e}" },
  "取消失败：{e}": { en: "Cancel failed: {e}" },
  "取消排队": { en: "Cancel queued work" },
  "只读：该身份不能压缩/取消": { en: "Read-only: this identity cannot compact or cancel" },
  "已用 {u} / 窗口 {w}（{p}%）": { en: "Used {u} / window {w} ({p}%)" },
  "暂无可用会话样本": { en: "No reliable context sample" },
  "查询失败": { en: "Query failed" },
  "查询失败：{e}": { en: "Query failed: {e}" },
  "确认压缩": { en: "Compact" },
  "确认压缩该会话？摘要可能遗漏细节；Matrix 聊天历史仍保留。": { en: "Compact this session? A summary may omit details; Matrix chat history is kept." },
  "该会话正在生成回复，压缩会排在本轮结束后执行。": { en: "This session is replying; compaction queues after this turn." },
  "该运行时暂不支持会话上下文查询/压缩": { en: "This runtime does not support context usage or compaction yet" },

  // HITL / secure-input
  "安全输入": { en: "Secure input" },
  "当前账号无权填写。": { en: "This account is not allowed to fill this in." },
  "申请已过期，请让平台助手重新发起。": { en: "This request has expired; ask the platform assistant to create a new one." },
  "暂时无法读取安全申请，请检查登录和服务版本。": { en: "Cannot read the secure request now; check sign-in and service version." },
  "连接已变化，请重新发起。": { en: "The connection changed; start a new request." },
  "同名连接已存在。": { en: "A connection with this name already exists." },
  "已保存，请验证连接。": { en: "Saved; verify the connection." },
  "已取消。": { en: "Cancelled." },
  "凭证未保存。": { en: "The credential was not saved." },
  "未完成，请检查配置。": { en: "Not completed; check the configuration." },
  "安全输入 · {name} · {result}": { en: "Secure input · {name} · {result}" },
  "未能通知平台助手，请在会话中告知处理结果。": { en: "Could not notify the platform assistant; tell it the result in the conversation." },
  "请使用 HTTPS 或本机地址打开。": { en: "Open this over HTTPS or localhost." },
  "未确认提交结果，已重新查询。请勿在聊天中粘贴密钥。": { en: "The submission result is unconfirmed; rechecking. Do not paste secrets into chat." },
  "请先登录会话。": { en: "Sign in to the session first." },
  "正在读取安全申请…": { en: "Reading secure request…" },
  "用于授权 GitHub 连接。": { en: "Used to authorize the GitHub connection." },
  "用于配置模型连接。": { en: "Used to configure the model connection." },
  "用于更新此 MCP 连接的后端认证。": { en: "Used to update this MCP connection's backend authentication." },
  "用于授权此连接。": { en: "Used to authorize this connection." },
  "正在保存…": { en: "Saving…" },
  "同名资源已存在，未覆盖": { en: "A resource with this name already exists; not overwritten." },
  "未完成，请检查处理结果": { en: "Not completed; check the processing result." },
  "目标连接": { en: "Target connection" },
  "请输入凭证": { en: "Enter credential" },
  "凭证加密提交，不会发到聊天，也不会作为模型输入。": { en: "The credential is encrypted on submit; it is not sent to chat or used as model input." },
  "确认提交": { en: "Submit" },
  "批准请求 {id}": { en: "Approve request {id}" },
  "拒绝请求 {id}": { en: "Reject request {id}" },
  "审批请求已超时": { en: "Approval request timed out" },
  "已提交，等待 Agent 确认": { en: "Submitted; waiting for Agent confirmation" },
  "已提交，等待确认": { en: "Submitted; waiting for confirmation" },
  "提交答复": { en: "Submit answer" },
  "补充说明（可选）": { en: "Additional note (optional)" },
  "请输入答复": { en: "Enter answer" },
  "已答复": { en: "Answered" },
  "仅 {name} 可答复": { en: "Only {name} can answer" },
  "等待指定处理人答复": { en: "Waiting for the designated recipient" },
  "请求答复": { en: "Request answer" },
};
