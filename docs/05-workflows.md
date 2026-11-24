# 工作流

团队任务/工作流的执行视图（L2 限可访问项目）。数据源按**代际**区分——见下节「数据源（双轨 · 代际）」。

## 数据源（双轨 · 代际）

数据面有**两个代际**，前端用**双轨**读取：

- **legacy 代际**：Controller projects/workflows 面为正源（spawn/OSS `meta.json`），项目按名称寻址；
- **task/v1 代际**：TaskForge 服务为正源，项目/任务按 uid 寻址（`project_uid` / 任务 id）。

| 面 | 数据路径 | 说明 |
|----|----------|------|
| 列表级（项目列表 / 右栏 / 首页「任务进展」卡 / 看板） | 连接器聚合端点 `GET /agentteams-proxy/projects-workflow` | 双代际扫描装配：`projects` 列表 + `workflows[project_uid]`（= `nodes` / `edges` / `interrupts` / `tasks_detail` / `title` / `status` / `summary`）；新代际按一次 `GET /api/v1/tasks` 以 `project_uid` 分组 |
| 明细级（单项目卡 / 任务检查抽屉） | 主轨 = Controller `GET /api/v1/projects/{id}/workflow`；task/v1 代际下该端点 404 → fallback `GET /api/v1/tasks?project_uid={id}` 本地装配 `tasks_detail` | beta9.8 修复 fallback 参数名（`?project=` → `?project_uid=`）；非 404 错误照常抛出 |

- **beta9.10**：看板 / 工作流看板视图在 `nodes` 为空时回退消费 `tasks_detail` 合成任务行——planning 态项目不再全空板（实机 d41 环境看板「已完成」列出现任务行）。
- **beta9.17/9.18 IA 变更（双轨数据源本身不变）**：① 新增顶层「看板」tab = 全局看板独立顶层视图；② 旧顶层「工作流」tab 退役——项目作用域工作流移入「项目」tab 右栏「工作流」子 tab；③ 事件列表/卡片视图早在 v0.5.0-beta.16.16 退役（见下节「现行视图」）。

## 现行视图：两个面

beta9.17 起工作流视图拆成两个面（事件列表/卡片视图已退役，v0.5.0-beta.16.16；旧「四种视图」表作废；Mermaid 视图并入拓扑退役）：

1. **「看板」tab = 全局看板**（beta9.17 新增独立顶层视图）——全局 WorkflowBoard 全宽渲染：所有项目和任务跨项目混排的任务看板 + 项目轨。内部 antd.Segmented 切换 **看板 / 拓扑** 两视图，**视图选择与拓扑选中的 runId 跨刷新记忆**（与顶栏 tab 同一 ui-state 机制）。
2. **「项目」tab 右栏「工作流」子 tab = 当前项目工作流**（beta9.17）——项目头（标题 + 状态 + 任务数）+ 任务 DAG + 任务明细列表；未选中 = 空态 +「打开全局看板（所有项目和任务）」按钮（跳「看板」tab）。数据 = 全局快照的 `workflowEvents[runId]`，零额外请求。

### 看板 / 拓扑 = master-detail（v0.5.0-beta.13 重构）

- **左：项目列表**（时间/状态/名称排序，独立滚动）；**右：项目详情**——点击选中，不跳转页面
- **拓扑 = 自上而下分层 DAG**（不再力导向图）：就绪态高亮 + 外部依赖标注
- **任务检查抽屉**：点任务看 当前 worker/runtime、最新产物、状态迁移时间线、耗时
- **会话内工作流卡 live 化**：房间帖出的工作流卡每 15s 叠加 Controller 实时数据 + LIVE 徽标（降级轨道有意不挂徽标）

- 切到「看板」/「项目」tab 立即静默刷新（2s 去抖）；更新主路 = SSE `task_status` 事件驱动（旧 15s 兜底轮询已退役），SSE 断连期 60s 兜底轮询接管
- 拓扑里选的 runId 失效（工作流结束/重建）时自动兜底到第一个有节点的工作流，不会白屏

（beta9.18 IA 对齐，2026-11-24）

## 拓扑视图细节

- 每个工作流一棵执行树：节点 = 执行节点（Worker 任务单元，按 spawn 正源填充），边 = 派发/依赖关系
- 拓扑视图里只有有节点的项目画 DAG（任务图为空时给出诚实说明：项目可能还在 planning）
- 点击节点查看详情

## 任务看板独立页

侧边栏「任务看板」是拆出主工作台的**独立页**（路由 `/plugin/agentteams-qwenpaw-workbench/board`，菜单项 id `agentteams-qwenpaw-workbench.board-entry`——beta9.9 修复菜单 id 与 route id 撞名导致的死条目）。数据面复用既有端点（项目摘要 + 连接器聚合工作流快照 + 任务级 `GET /tasks/{id}/meta?team=`，5s 轮询），**零新增 HTTP 面**；看板在 `nodes` 为空时同样走 beta9.10 的 `tasks_detail` 回退。（勿与插件内部顶层「看板」tab 混淆——后者是工作台内的全局视图。）

## 与其他页的关系

- 首页「任务进展」卡 = 同一数据面（连接器聚合 + 双轨）的计数摘要，点进去落「项目」tab 右栏「工作流」子 tab（当前项目工作流）
- 「项目」tab 右栏「产物」子 tab 按项目聚合交付物，工作流是过程、产物是结果
- L2 用户只能看到自己账号可访问的项目；L1 全量
