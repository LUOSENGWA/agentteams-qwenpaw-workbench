## 0.5.2-beta9.213（1.2.9+ 统一线 · 批次 9 子批 213：前后端契约回归修复 ×3 · 2026-12-09）

- **团队 Attention 数据恢复**（round-118 F-1）：`fetchTeamAttention` 旧版只认 `rows` 信封，controller 现役契约 = `{team_id, items, count, truncated}` ⇒ NotificationCenter 团队视图恒渲染 0 行（静默数据丢失）。现 `items` 优先 + `rows`/裸数组回退。
- **Checkpoint 不支持识别**（round-118 F-3）：旧 controller 部署对未知 /api/v1 路径返回 200 + text/html 时，现明确归类为 route-not-supported（走现有 notSupported 占位面）而非静默空对象；content-type 检测先于 shape 回退。
- **房间改名功能恢复**（round-119 F2-1）：CS-API state-event 端点按 Matrix 规范直接返回 power-level 内容（顶层平铺 users/events/... 键），旧版按事件信封读恒得 null ⇒ 任何房间改名保存按钮恒禁用 + 误导告警。现双形态兼容；同时更正旧注释「Tuwunel 落库异常 = 平台侧已知问题」误判（实为前端 shape 误读）。
- 门禁：tsc --noEmit exit 0 ×3；三世界逻辑仿真（d41 实形 / 信封形 / 空形）；controller items 信封活体复验（d41 team-attention top-keys = [count, items, team_id, truncated]）。
- 契约审计 wave-1 + wave-2 = 20 读面全 PASS（state/r1-2/tmp/CONTRACT-AUDIT-R118.md + CONTRACT-AUDIT2-R119.md）。

## 0.5.2-beta9.210（1.2.9+ 统一线 · 批次 6 子批 210：项目历史双源面板 · 2026-12-08）

- **项目历史右栏第三 tab**：项目页右侧栏新增「历史」tab（工作流 / 产物 / 历史），并在 ProjectOverview 头部提供「项目历史」按钮；侧栏、窄屏抽屉、展开抽屉三种布局共用持久化的右栏 tab 状态。
- **双源、不合并、不臆造**：快照历史（legacy OSS `history/{unixNano}.json`，列表 + 只读详情 + 原始 JSON 折叠）与任务转换事件（service 域 `GET /projects/{id}/events`，倒序时间线）分开展示并明确标注来源；service-backed 项目的 history 404、旧 Controller 路由缺失、空列表、快照已删除、跨团队歧义等状态分别诚实呈现。
- **纯函数数据层**：19 位纳秒时间戳 BigInt 换算、快照排序/摘要抽取、原始 JSON 截断与循环引用兜底、错误分类、事件倒序全部可单测；新增 7 个单测。
- 项目列表按固定来源分组、组内排序（d8cf4ba，同批补记）。
- 退役无引用的 `WorkflowEventsTimeline` 组件（signal-events API 仍被 AggregateTopology 使用），新增 i18n 中英词条。
- 门禁：tsc / node-native 单测 / bundler / pending-parse / i18n（缺 0 重 0）/ a11y 21/21 / vite build 全绿（r56 gate 8/8）。
