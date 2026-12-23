// general 域 i18n 字典（自 i18n.ts 按域拆分）：页面框架。

export const generalDict: Record<string, { en: string }> = {
  // ── 页面框架 ──
  "团队": { en: "Teams" },
  "工作流": { en: "Workflows" },
  "产物": { en: "Artifacts" },
  "聊天": { en: "Chat" },
  "群聊": { en: "Group" },
  "项目 / 聊天": { en: "Projects / Chat" },
  "搜索会话": { en: "Search conversations" },
  "选择左侧团队或 Worker 查看房间": {
    en: "Pick a team or Worker on the left to see its rooms",
  },
  "该团队暂无房间": { en: "No rooms for this team yet" },
  "该 Worker 暂无房间": { en: "No rooms for this Worker yet" },
  "暂无 Worker": { en: "No Worker yet" },
  "我": { en: "Me" },
  "没有匹配的会话": { en: "No matching conversations" },
  "暂无会话——团队群 / DM 出现后显示": {
    en: "No conversations yet — team groups / DMs will appear here",
  },
  "团队 · {team}": { en: "Team · {team}" },
  "团队管理": { en: "Team Management" },
  "团队 / 成员 / Worker": { en: "Teams / members / workers" },
  "更多": { en: "More" },
  // ── P0-5 四 tab 收敛：顶栏标题 / 副标题 / 待处理状态条模板 ──
  "多团队工作台（首页/项目/管理/通知）": {
    en: "Multi-team workbench (home / projects / manage / inbox)",
  },
  // 0.5.2-beta7.4：更新日志 Modal（版本行可点击打开）
  "更新日志": { en: "Changelog" },
  "（{i} 待干预 · {a} 待审批 · {c} 待介入 · {r} 个房间 @你）": {
    en: "({i} interventions · {a} approvals · {c} interrupts · {r} rooms @you)",
  },
  // ── 全局命令面板（⌘K，反向对齐 dashboard R1）──
  "人员": { en: "People" },
  "快捷入口": { en: "Quick links" },
  "文件管理与上传": { en: "Files & uploads" },
  "团队群聊": { en: "Team chats" },
  "连接、凭据与自检": { en: "Connections, credentials & self-check" },
  "无匹配结果": { en: "No matches" },
  "换个关键词试试，或使用快捷入口": {
    en: "Try another keyword, or use a quick link",
  },
  "搜索人员 / 团队 / Worker / 项目 / 文件": {
    en: "Search people / teams / workers / projects / files",
  },
  "↑↓ 选择 · Enter 打开 · Esc 关闭": {
    en: "↑↓ to select · Enter to open · Esc to close",
  },
  "文本匹配结果": { en: "Matches" },
  // ── R2 移动端底部快捷条 ──
  "移动端快捷入口": { en: "Mobile quick links" },
  // ── i18n 审计（2026-11-19）：网络/表单兜底文案 ──
  "请求超时（{s}s）——网络或后端冷启动中，稍后点刷新重试": {
    en: "Request timed out ({s}s) — network or backend cold start; refresh and retry in a moment",
  },
  "生效：": { en: "Effective:" },
  // ── QwenPaw host linkage (paw.chat) ──
  "问本机助手": { en: "Ask local assistant" },
  "AgentTeams 会话": { en: "AgentTeams chat" },
  "创建 AgentTeams 分组并打开秘书会话": {
    en: "Create an AgentTeams group and open the secretary chat",
  },
  "已准备 AgentTeams 会话分组": { en: "AgentTeams chat group is ready" },
  "创建 AgentTeams 会话失败": { en: "Failed to create AgentTeams chat" },
  "QwenPaw 宿主联动：调用本机 Agent 查询团队/项目/任务状态": {
    en: "QwenPaw host linkage: ask the local Agent for team/project/task status",
  },
  "输入问题，例如：帮我看看团队进展": {
    en: "Type a question, e.g. show me the team progress",
  },
  "本机 QwenPaw 未提供 paw.chat（请升级 QwenPaw）": {
    en: "This QwenPaw host does not expose paw.chat (please upgrade QwenPaw)",
  },
  "（当前：{r}）": { en: "(current: {r})" },
  "：无": { en: ": none" },
  // ── Y-22 项目分组 DB 化同步状态 ──
  "项目分组同步中…": { en: "Syncing project groups…" },
  "项目分组在别处已更新，本地修改尚未同步": {
    en: "Project groups changed elsewhere; local changes are not synced",
  },
  "项目分组仅保存在本机（服务端未同步）": {
    en: "Project groups are saved on this device only (not synced to the server)",
  },
  "项目分组未同步：没有保存权限": {
    en: "Project groups not synced: no permission to save",
  },
  "项目分组未同步：网络不可用": {
    en: "Project groups not synced: network unavailable",
  },
  "项目分组同步失败": { en: "Project group sync failed" },
  "本地修改尚未同步": { en: "Local changes are not synced" },
  "重试同步": { en: "Retry sync" },
  "载入服务端版本": { en: "Load server version" },
};
