// general 域 i18n 字典（自 i18n.ts 按域拆分）：页面框架。

export const generalDict: Record<string, { en: string }> = {
  // ── 页面框架 ──
  "团队": { en: "Teams" },
  "工作流": { en: "Workflows" },
  "产物": { en: "Artifacts" },
  "聊天": { en: "Chat" },
  "团队管理": { en: "Team Management" },
  "团队 / 成员 / Worker": { en: "Teams / members / workers" },
  "更多": { en: "More" },
  // ── P0-5 四 tab 收敛：顶栏标题 / 副标题 / 待处理状态条模板 ──
  "团队工作台": { en: "Team Workbench" },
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
  "（当前：{r}）": { en: "(current: {r})" },
  "：无": { en: ": none" },
};
