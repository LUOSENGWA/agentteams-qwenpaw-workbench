# AgentTeams Workbench 文档

AgentTeams Workbench（`agentteams-qwenpaw-workbench`，中文名 **AT工作台**）是 AgentTeams（HiClaw）集群在 QwenPaw 里的**一站式团队协作工作台**：团队管理、工作流跟踪、项目产物、团队知识库与知识图谱、团队聊天、审批与通知、技能与 MCP 管理，全部在一个控制台页面（或独立桌面窗口）里完成——不改宿主一行代码。

- 英文文档：[README-en.md](./README-en.md)
- 版本：v0.5.2-beta9.540（支持 QwenPaw 2.0 – 2.x (<3.0.0)）

## 快速开始（3 步）

1. **安装**：`qwenpaw plugin install agentteams-qwenpaw-workbench-v0.5.2-beta9.540.zip`（详见 [安装与升级](./01-install.md)）
2. **配置**：打开插件页 → 配置 tab → 默认 Matrix 登录模式（L2，无需 token）；需要全量管理权再填管理员 token（L1）（详见 [5 分钟上手](./02-quickstart.md)）
3. **开工**：首页看全局概览、发起任务、处理审批；「项目」tab 内进团队群聊、跟踪当前项目工作流与产物

## 功能文档

| # | 文档 | 内容 |
|---|------|------|
| 01 | [安装与升级](./01-install.md) | 前置条件、安装 / 升级 / 卸载、双版本兼容 |
| 02 | [5 分钟上手](./02-quickstart.md) | 首次配置、L1/L2 权限选择 |
| 03 | [首页](./03-home.md) | 协作总览、发起任务、概览卡、待审批 |
| 04 | [团队管理](./04-teams.md) | 「管理」tab 团队管理域：团队列表（含 Manager 行）/ 团队拓扑 / Worker·Manager 详情 / 团队设置（含团队技能）；邻域人员管理 |
| 05 | [工作流](./05-workflows.md) | 任务看板（**独立页**：首页快捷操作行「任务看板」按钮入口，首页 tab 内容区独占渲染 = 全局看板单独，beta9.20；beta9.17-9.18 曾为顶层 tab）+ 项目页右栏「工作流」子 tab（当前项目工作流，打开属该项目的房间自动切该房间作用域、无选择器列，beta9.19） |
| 06 | [产物与项目](./06-artifacts.md) | 产物两面：首页房间附件（Matrix 面）+「项目」tab 右栏「产物」子 tab（MFGraph 面） |
| 07 | [知识库](./07-knowledge.md) | 四分类浏览、跨 Agent 搜索、2D/3D 知识图谱 |
| 08 | [团队聊天](./08-chat.md) | 全部时间序、线程、房间管理、消息搜索 |
| 09 | [审批](./09-approvals.md) | 插件内审批 + 宿主收件箱审批桥（@ 机制详解） |
| 10 | [通知](./10-notifications.md) | 通知中心、房间邀请、桌面提醒 |
| 11 | [技能中心与 MCP](./11-skills.md) | 技能目录、Worker×技能矩阵、MCP 矩阵 |
| 12 | [配置参考](./12-config.md) | 单入口（一个地址 + 一个 L1 管理员账号）、旧多地址迁移/兼容、L1/L2 权限矩阵 |
| 13 | [自检与运维](./13-selfcheck-ops.md) | L0-L3 分层自检、集群负载 |
| 14 | [架构与安全](./14-architecture.md) | 进程内代理、零凭据原则、已知限制 |
| 15 | [Controller 版本兼容](./15-controller-compatibility.md) | 为什么有些功能看不到：功能 × Controller 版本要求矩阵、缺失时表现 |

## 环境要求

| 组件 | 要求 |
|------|------|
| QwenPaw 宿主 | 2.0 – 2.x (<3.0.0)（2.0 下 2.1+ 新功能自动降级） |
| AgentTeams 集群 | AgentTeams 单一入口（Higress，推荐，D41）或旧版 Controller（API 正源）+ Matrix homeserver（房间/聊天） |
| 浏览器 | 现代 Chromium 系（3D 图谱需 WebGL，缺失自动回退 2D） |

## 许可

[Apache-2.0](../LICENSE)
