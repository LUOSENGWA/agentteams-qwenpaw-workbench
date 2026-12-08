## 0.5.2-beta9.210（1.2.9+ 统一线 · 批次 6 子批 210：项目历史双源面板 · 2026-12-08）

- **项目历史右栏第三 tab**：项目页右侧栏新增「历史」tab（工作流 / 产物 / 历史），并在 ProjectOverview 头部提供「项目历史」按钮；侧栏、窄屏抽屉、展开抽屉三种布局共用持久化的右栏 tab 状态。
- **双源、不合并、不臆造**：快照历史（legacy OSS `history/{unixNano}.json`，列表 + 只读详情 + 原始 JSON 折叠）与任务转换事件（service 域 `GET /projects/{id}/events`，倒序时间线）分开展示并明确标注来源；service-backed 项目的 history 404、旧 Controller 路由缺失、空列表、快照已删除、跨团队歧义等状态分别诚实呈现。
- **纯函数数据层**：19 位纳秒时间戳 BigInt 换算、快照排序/摘要抽取、原始 JSON 截断与循环引用兜底、错误分类、事件倒序全部可单测；新增 7 个单测。
- 退役无引用的 `WorkflowEventsTimeline` 组件（signal-events API 仍被 AggregateTopology 使用），新增 i18n 中英词条。
- 门禁：tsc / node-native 单测 / bundler / pending-parse / i18n（缺 0 重 0）/ a11y 21/21 / vite build 全绿（r56 gate 8/8）。
