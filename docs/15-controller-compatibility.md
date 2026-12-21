# Controller 版本兼容（为什么有些功能看不到）

工作台的数据来自 AgentTeams Controller。部分功能依赖**较新的 Controller 端点**：你的 Controller 版本没有该端点时，对应 UI **不渲染**或显示 **404 占位卡**——这是**预期行为，不是 bug**。本页列出全部数据依赖型功能与它们的 Controller 要求。

## 快速自查

1. 查你的 Controller 版本：`docker images | grep agentteams`——镜像 tag 含世代 + commit（embedded 单容器栈无 `/etc/agentteams/version` 文件，2026-11-24 双栈实测）；也可看 dashboard 关于页
2. 对照下表：标「**v1.2.3 未含**」的功能**已全部合并入上游 main，将随 v1.2.4 发布**（上游 2026-09-20 前后发布；v1.2.4 的主体内容正是这批功能——升级 Node Controller 到 v1.2.4 后全部自动点亮，插件不用动）。

## 功能 × Controller 要求

| 功能（工作台 UI 位置） | 数据端点 | Controller 要求 | 缺失时的表现 |
|------|------|------|------|
| spawn 树（团队管理→团队，按项目 spawn 聚合） | projects `/spawns` 聚合端点 | **v1.2.3 未含 / v1.2.4 含**（`64a77b5f`） | spawn 树不渲染 |
| spawn 节点「工具/技能白名单」标签（v0.5.0-beta.13） | spawn 端点 `subagent_allowed_tools` / `subagent_skills` 透传 | **v1.2.3 未含 / v1.2.4 含**（同 `64a77b5f`） | 标签不显示（零噪音设计） |
| 频道子 tab（团队管理→频道） | worker 频道配置代理端点 | **v1.2.3 未含 / v1.2.4 含**（#1219） | 404 占位卡（预期行为） |
| Worker runtime 配置编辑 | worker runtime 配置端点 | **v1.2.3 未含 / v1.2.4 含**（#1231） | 入口隐藏 |
| Worker 内置工具设置 | worker tools settings 端点 | **v1.2.3 未含 / v1.2.4 含**（#1255） | 入口隐藏（消费侧待下批） |
| 团队范围 KB 文件读（L2 数据面） | team worker KB 文件端点 | **v1.2.3 未含 / v1.2.4 含**（#1208） | 该层不可用 |
| 审计事件查询 | audit events 端点 | **v1.2.3 未含 / v1.2.4 含**（#1270） | 自动隐藏 |
| 聊天 / 知识图谱 / 工作流 / 模型网关浏览 / CRD 管理 / 审批等 | v1.2.3 已含端点 | **v1.2.3 起** | 正常 |

## v1.2.4 内容（2026-09-19 于上游 main 核，v1.2.3 之后 58 个 commit）

- 上表全部端点 + 本批 PR 的主体：L2 权限体系（capability 基础 #1220/#1237、L2 写面 #1274/#1276、审批 #1216、技能 #1212/#1252）、技能中心扩展（#1238/#1211）、任务状态迁移引擎（#1233）、审计（#1270/#1278）、模型/心跳/MCP 目录端点（#1242/#1247/#1250）、Matrix 群发件人隔离（#1235）、项目工作流渲染+检查 API（#1230）等
- **运行时升级**：QwenPaw Worker runtime → 2.2.1（`4179b9df`）、Manager runtime → QwenPaw 2.2（`d6150f20`）——v1.2.4 的镜像自带新 runtime
- 全部已合并入 main（作者 = LUOSENGWA 为主）；tag 待发布生成

## v1.2.5–v1.2.8 系列端点（0.5.2 适配线，2026-11-19 对上游 v1.2.8 源码核实）

上表覆盖 v1.2.3→v1.2.4 期。工作台 0.5.2 系列适配的是**v1.2.5–v1.2.8 系列**端点（逐条对上游核心 v1.2.8 源码 `dc3c3545` 核实，见 `state/r1-2/WB-1.2.8-GAPSCAN.md`）。**v1.2.8 是历史里程碑；当前适配线已推进到 v1.2.9+/1.3.0**（见下方 v1.2.9+ 小节，2026-12-21 对上游 main `17f9571c6` 复核）。工作台不设版本门——旧 Controller 上这些新功能只是不可见。另注意：适配线已延伸到 **task/v1 代际**（下表，与版本号正交——代际取决于栈是否开 TaskForge 网关切流，而非某个 v1.2.x tag）。

### v1.2.5+ 已消费（0.5.2 既有）

| 功能（工作台 UI 位置） | 数据端点 | 缺失时的表现 |
|------|------|------|
| Worker 环境变量（env 编辑 / 生效环境回读） | `PUT /workers/{name}`（`env`/`envEditable`） | 旧控制器静默忽略字段（保存不报错、值不生效） |
| Worker 网关身份探测 + Consumer 鉴权修复 | `POST /workers/{name}/gateway-probe` · `POST /gateway/consumers/{id}/bind`（路径参数为 `{id}`，前端传 `worker-<name>`） | 错误码原样显示（404/501 = 旧控制器） |
| Coding CLI 安装 / 升级 / 配置 | worker coding-cli 系列端点 | 入口隐藏 |
| Worker 检查点 / 项目干预时间线 | `/workers/{name}/checkpoints/{graph,status}` · `/projects/{p}/history` | 404/405 → 时间线不渲染（诚实降级） |
| 技能中心（目录 / 分配矩阵） | skills 系列端点 | 入口隐藏 |
| LLM 调优（重试 / 限速 / 流式空闲超时） | `PUT /workers/{name}` 字段级合并 | 旧控制器静默忽略未知字段 |
| Worker 频道 / 工作区文件 / 配额 / 模型授权 | channel proxy · wfiles · quota · modelAccess 系列端点 | 自动隐藏 / 404 占位卡 |

### v1.2.8 新增（0.5.2 beta 系列，增量适配）

| 功能（工作台 UI 位置） | 数据端点 | 缺失时的表现 |
|------|------|------|
| 运行时诊断（集群 → 运行时诊断） | `GET /monitoring` · `GET /monitoring/{kind}/{name}/logs` | 404/405 → 提示 + 回落「组件日志」卡（Docker API 代理） |
| 运行时交接（Worker 详情 → 运行时切换） | `GET/POST /workers/{name}/runtime-handoff`（ETag） | 404/405 → 入口隐藏 |
| Manager 模型连通性（Manager 详情 → 模型连通性卡） | `GET /managers/{name}/model-status` · `POST /managers/{name}/gateway-probe` | 状态行不显示；探测按钮显错误码 |
| OpenClaw 自主检查开关（Worker 环境面板） | `PUT /workers/{name}` `llmHeartbeatEnabled` | 旧控制器忽略该字段（读不回 → 开关回弹） |
| 技能加载异常徽标（Worker 状态卡 / 技能面板） | `GET /workers` status 的 `skillWarnings` | 无字段 → 徽标 / 提示不显示 |
| 重置密码（人员 → 重置密码） | `POST /humans/{name}/reset-password` + 列表行 `passwordResetAvailable` | 无字段 → 入口隐藏（不触发路由） |
| task-rooms 归档族 | task-rooms 归档端点 | Controller 默认 15 天自动归档已完成任务房；工作台尚无归档列表/恢复入口（P1），归档房会从 Matrix sync 消失 |

- `POST /gateway/assets/...（模型/MCP 目录探测）` 是 **dashboard 侧**端点，工作台不直接消费，未列入上表。
- `GET /api/v1/tasks/recoverable`（中断任务可恢复性）：**存在性取决于 Controller 世代**——night-line（d41 alpha10.21 实测 = 403 契约体，要求 worker/team-leader 服务账号身份）= 已注册；**当前 1.2.9+ main 已注册该路由（工作台仍不消费）**。工作台未消费（前端无调用点），两种世代下均不进入上表消费矩阵；此处仅说明端点存在性。
- 「旧 Controller」= v1.2.7 及更早任一版本；缺失时一律「隐藏或原样显示错误码」——不崩、不编造数据。


### v1.2.9+/1.3.0 新增能力（0.5.2-beta9.533 已适配任务房人工验收）

| 能力 | 控制器契约 | 旧 Controller 下行为 |
|---|---|---|
| 任务房人工验收卡 | 任务房 `org.agentteams.approval` 卡：`runtime:"task"` / `reply_format:"task_review"` / `task_id` / `request_id` / `context_id`(submission) / `status`。工作台批准/拒绝调用 `POST /api/v1/tasks/{id}/review-decision`（body：`submissionId`、`requestId`、卡消息 `eventId`、`decision`） | 无此类卡；旧运行时审批与 legacy 审批不变 |
| 任务人工确认状态 | `GET /api/v1/tasks/{id}` 返回 `humanApproval`（`pending`/`approved`/`rejected`）；`pending` 时任务评审区显示等待提示并隐藏队长验收操作 | 无 `humanApproval` 字段时按原评审动作显示 |
| 待办 attention | `requireHumanApproval` 生成的 approval attention 只能跳任务房审批卡，不提供文本答复 | 旧 attention 条目规则不变 |
| 其它已消费能力 | `/workers/{name}/health/probe` 与 Manager 健康探测、chat/context 与 compact/cancel、任务文件/`traces`、Steer、任务 review/accept/rework/replan、模型/MCP 目录、HITL/secure-input、开发小队、DSH 配置面 | 路由缺失时隐藏或降级 |

**仍未消费（P1）**：完成的任务房默认 15 天后自动归档。工作台尚未消费 `GET /api/v1/task-rooms/archived`、`GET /api/v1/task-rooms/{roomId}/archive`、`POST /api/v1/task-rooms/{roomId}/unarchive`；归档后房间会从 Matrix sync/工作台会话列表消失，缺“已归档任务房”恢复入口。

## 0.5.2-beta9.288 起的路由能力门控（旧 Controller 隐藏新功能）

从 0.5.2-beta9.288（知识库）、beta9.290（接入/纳管 + 外部 Agent）起，工作台对依赖新 Controller 路由的**新功能入口**做路由能力探测：**只按路由是否存在判定，不用版本号**。探测经工作台 Controller 代理执行；结果在前端缓存，配置 revision 变化（保存 / 验证 / 登录）时重新探测。旧 Controller 上这些新功能入口不渲染；旧 Controller 兼容的核心功能（项目 / 团队 / Worker 详情 / 聊天等）不受影响。

| 新功能（工作台 UI 位置） | 探测端点（经 Controller 代理） | 隐藏判定 | 其他结果（鉴权 / 网络 / 5xx） |
|------|------|------|------|
| 知识库（0.5.2-beta9.288；管理 → 知识库、首页快捷入口） | `GET /api/v1/knowledge/scopes` | 404/405 → 隐藏：管理 rail 行不渲染，保存的管理域或深链重定向到团队域；**不回退旧 `/agentteams-proxy/kb/*` 文件通道** | 仍视为可用（不因 401/403/503/网络抖动隐藏） |
| 接入/纳管顶层 tab + 管理 → 外部 Agent（0.5.2-beta9.290） | `GET /api/v1/agents` | 404 → 隐藏（顶层 tab、移动端快捷入口、管理 rail 行、管理域 / 深链重定向到首页 / 团队域） | 200 与 405 视为可用（405 = 路由存在：上游 #1811 当前只有 POST /agents 与 GET /agents/{id}，暂无 GET 列表方法）；401/403/5xx/网络不隐藏 |
| DSH 插件库存面板（Worker 详情 → 插件；上游 #1780） | 逐 Worker `GET /api/v1/workers/{worker}/dsh-plugins`（404 → 代理 `available:false, reason=controller_too_old`） | 路由缺失 → 不渲染 DSH 插件库存面板（含 `controller_too_old` 提示）；若该 Worker 还有 `dsh-config-surface` 配置面，则只保留「DSH 功能配置」入口 | 鉴权 / 网络等无法判定缺失时不隐藏 |

- DSH entry-surface 配置面（`dsh-config-surface`）保留旧 shape 回退，不因 DSH 插件库存端点缺失而隐藏；只有 `dsh-plugins` 与 `dsh-config-surface` 都缺失时，DSH 插件 / 配置卡才整体不出现。
- 这些探测只决定**新功能入口是否渲染**，不会改变旧 Controller 上核心功能的可用性，也不会触发任何旧通道回退。
- 401/403/5xx/网络失败不等于「路由不存在」：这些结果不会隐藏功能，避免因鉴权或网络抖动误伤新 Controller。

## task/v1 代际（TaskForge cutover 栈）

> 上表（v1.2.3→v1.2.8）= **legacy 代际**的端点线。task/v1 代际的端点取决于栈是否启用 TaskForge 网关与切流开关，与具体 v1.2.x tag 正交。工作台 0.5.2-beta9.x 系列**实际消费**以下 task/v1 代际端点（三形态 = main 线 / night-legacy 线 / night+cutover 网关切流线；明细以三层审计 `state/r1-2/WB-API-AUDIT-20261123.md` §1/§2 总表为准）：
>
> - **legacy 代际**：项目按名称寻址，spawn/OSS `meta.json` 正源；
> - **task/v1 代际**：TaskForge 服务正源，项目/任务按 uid 寻址（`project_uid` / 任务 id）。

| 端点族 | 路径 | main 线 | night-legacy 线 | night+cutover（网关切流） | 说明 |
|------|------|:---:|:---:|:---:|------|
| uid 项目面 | `GET/POST /api/v1/projects` | ✅ | 条件注册（取决于切流开关） | ✅（网关转发 service） | 项目列表/创建；task/v1 代际栈上返回 uid 面项目 |
| 任务列表（项目维度） | `GET /api/v1/tasks?project_uid=` | ✅ | ✅（未切流时） | ✅（网关） | 前端明细级 fallback 数据源 + 连接器聚合端点的新代际路径 |
| task-scope 族 | `GET /tasks/{id}` · files `GET/POST` · `complete`/`cancel`/`accept`/`plan`/`reject`/`submit`/`begin` · meta `GET/PUT` | ✅ | ✅（个别端点受切流开关门控） | ✅（网关） | 任务取消（X-1 迁移后）三形态均通 |
| task-scope attention | `POST/GET /tasks/{id}/attention` · `POST /tasks/{id}/attention/resolve` | — | — | ✅ 仅 | 404/403 → 前端回落 legacy 房间面（双轨，不构成悬空） |
| task-scope 产物/进展 | `GET /tasks/{id}/artifacts` · `POST /tasks/{id}/progress/artifacts` | — | — | ✅ 存在 | 端点存在但**工作台当前未消费**（前端无调用点） |
| 项目 meta 写 | `PUT /api/v1/projects/{id}/meta`（If-Match CAS） | ✅ | **移除（U4-4）** | ✅（网关恢复） | night-legacy 栈上项目 meta 写为悬空（前端无能力门控） |
| 项目生命周期写 | `POST /projects/{id}/pause` / `resume` / `complete` / `replan` / `cancel`（+ `POST /projects` 创建） | ✅ | **移除（U4-4）** | ✅（网关恢复，转发 service） | 按钮只按项目状态门控、不按能力门控，见 [产物与项目](./06-artifacts.md) |
| 项目房间权威端点 | `GET /api/v1/projects/{id}/rooms` | — | ⚠️ night-only | ⚠️ night-only | 端点未部署时前端从工作流快照推导项目房间（不报错） |
| 项目 meta 调和 | `GET /api/v1/projects/{id}/meta:reconcile` | — | ⚠️ night-only | ⚠️ night-only | night 线专属端点 |
| 项目产物 rail | `GET /api/v1/mfgraph/…`（events / workspaces / snapshots 族） | — | — | ✅ 仅（网关） | 项目页 Artifacts rail 数据面；main / night-legacy 栈 = 诚实空态（见 [产物与项目](./06-artifacts.md)） |

### 契约缺口探测（诚实降级）

前端会主动探测、缺失时不抛错的端点（知识库 `scopes` 的路由能力门控见上一节）：

| 探测端点 | UI 用途 | 探测结果处理 |
|------|------|------|
| `GET /api/v1/model-access?worker=` | 单 Worker 模型授权信息 | 404 → 降级为「无授权信息」（`unsupported=true`），UI 不炸 |

**2026-12-18 实测（live r182 `extperm-20261227`，均经工作台代理）**：`knowledge/scopes` L1/admin 200（4,520 B）、外部 L2 200（331 B，scope = `human:l2-tester`）；`model-access?worker=deepworker` 200（709 B / 754 B）。`origin/main`（`bc66b6bd5`）已注册 `model-access`、未注册 `knowledge/scopes` → main 线知识库入口仍按 404 隐藏（设计如此，端点实现后自动点亮）。

这类探测属「诚实降级」设计：**端点缺失不算错误**；上游实现后对应 UI 自动点亮。

## 规则（工作台侧无版本门）

- 工作台**不做版本门**：一律「数据在才渲染，不在就不渲染」——旧 Controller 上新功能 = 不可见（不是报错），新 Controller 上老功能 = 全可见。
- 依赖新路由的新功能入口使用路由能力探测：知识库 / 接入纳管 / 外部 Agent / DSH 插件库存按上表隐藏；401/403/5xx/网络失败不隐藏；知识库入口不提供旧的 `/agentteams-proxy/kb/*` 回退。
- 升级 Controller 不需要重装/升级工作台插件：端点出现后，对应 UI 自动点亮（频道子 tab 有内置 404 占位卡过渡）。
- 上表「上游 #号」= AgentTeams 上游 PR 号；commit 号 = 合并进 main 的引用点（2026-09-19 核）。
