# 团队管理

原五个子 tab（团队（n） / 用户（n） / Manager（n） / 频道 / 技能中心）已归并进现行「管理」tab：左栏域——团队管理 / 人员管理 / 文件管理 / 产物管理 / 集群管理 / 知识库 / 技能中心 / 模型（仅 L1 管理员）/ 自检 / 配置 / 外部 Agent / 编码执行。对应关系：**用户（n）→ 人员管理域；Manager（n）→ 团队管理域团队列表中的「Manager」行 + Manager 详情；频道 → Worker 详情「频道配置」卡；技能中心 → 团队设置「团队技能」节**（Worker 详情内另有 Worker×技能 / MCP 矩阵）。团队结构数据源 = 真实 Team/Worker CRD（L1 全量 / L2 可访问范围）。

（beta9.18 IA 对齐，2026-11-24；0.5.2-beta9.422：移除 CRD 管理域，创建团队/新建 Worker 归团队管理，新建用户归人员管理）

## 团队列表 / Worker 树（团队管理域）

- **团队列表 + Worker 树**：每个团队下挂真实 Worker 结构（spawn 树按正源填充），Worker 卡显示运行状态/阶段；**spawn 树节点显示「工具白名单 / 技能白名单」标签**（v0.5.0-beta.13：数据 = 子 Agent 派发时的工具收窄，由 Worker 运行时持久化、经 Controller spawn 聚合端点透传；**Controller 无该端点或数据缺失时不显示——零噪音**，可见条件见 [Controller 版本兼容](./15-controller-compatibility.md)）
- **Worker 模型内联编辑**（v0.5.0-beta.9 起）：Worker 卡上直接改模型（provider 不动、diff 只发改动、保存走 `PUT /workers` 合并语义、保存后回读校验）；换绑 Worker 会重新拉基线
- **模型候选下拉 = 并集**（v0.5.0-beta.12 起，v0.5.0-beta.12 扩到 Manager 表）：建 Worker 弹窗/建队行/团队配置内联三入口 + Manager 表模型列（v0.5.0-beta.12）共用同一候选并集（`../modelUnion` 共享模块，同一写前校验）= ① 网关 alias（路由可解析，经 L1 Higress 账号的 Console 会话从 Higress AI routes + providers 实时取）② 内置 alias（AgentTeams 官方 16 别名）③ 在服 SGLang ∪ 在用模型；无 Console 会话时 alias 层隐藏，**token 模式下显式提示**（v0.5.0-beta.12：CRD 面板顶 + Manager 表上方黄条——配 admin 账号密码可读，或等），自由输入照旧
- **建队 / 入职 / 改配 / 删除**（L1）：创建入口归位——团队管理「创建团队 / 新建 Worker」、人员管理「新建用户」；创建流程内置防线：建队行级 model/SOUL 先落 Worker CR 再建 Team、写前三入口校验（路径形态硬拒）、创建自检（CRD 回读 + 阶段轮询）
- **房间基线警示**：刚配置完成、房间基线未建立时，页顶显示警示横幅（此时首页「发起任务」只有 Manager 入口）
- **Worker 行 phase/runtime 徽章**（v0.5.0-beta.12 起）：Worker 行显示 `phase` 状态点 + `runtime`（+版本），数据 = Worker CR 字段，admin 数据未加载时回退 team-structure 透传，零新请求；**1:1 Worker 房间的聊天头**同样有 phase/runtime 双徽章
- **私聊直跳个人房间**（v0.5.0-beta.12 起）：点 Worker「私聊」优先直跳该 Worker 的个人房间（CR `roomID`）——Worker 容器无法接受 Matrix 邀请，新建 DM 房间 Worker 进不来（死路）；无 `roomID` 才回退新建 DM

## 用户列表（人员管理域）

Human CRD 列表：Matrix 人类账号 + 权限等级（level 1 admin / level 2 普通成员）。Controller 的 Matrix 认证只放行 level 2——等级不对的账号用 L2 模式会 401（见 [配置参考](./12-config.md)）。

## Manager 行 / Manager 详情（团队管理域）

Manager 实例列表与状态。Manager 是团队内的协调者（收发消息、房间管理、Worker 状态巡检），不是人类账号。

- **模型列可编辑**（v0.5.0-beta.12 起，对齐 dashboard Manager 编辑弹窗）：同一模型并集下拉 + 写前校验；保存走 `PUT /managers/{name} {model}`（Controller 合并语义——只写非空字段，provider 保持原值）；改完由 Controller 调和重启 Manager 容器生效（分钟级）
- **运行时列**（v0.5.0-beta.12 起）：每个 Manager 显示自己的 `runtime`（Manager CR 字段，零新端点）——运行时管理归团队管理（管理页不再放多运行时卡）
- **详情面板**（v0.5.0-beta.12 起）：点 Manager 行打开，显示 镜像/版本/MXID/个人房间 + **私聊（直跳个人房间）** + **日志**（L1，最近 300 行，走既有 docker-logs 代理，零新端点）

## 频道配置（Worker 详情「频道配置」卡）

**Worker 频道配置**（上游 AgentTeams 频道端点合并后自动点亮；未合并时为 404 占位卡——预期行为）：

- **schema 驱动表单 / JSON 双模式**：每个 Worker 的频道（QQ/钉钉等）配置卡，表单与 JSON 同源互转
- **启用 / 停用、健康检查、重启**：对单个 Worker 的频道通道操作
- **二维码扫码授权**：扫码后凭据自动回填到配置（人不需要手抄 token）
- **保存前冲突预检**：与 Worker 现有配置比对，冲突先提示
- **PUT 热加载回读校验**：保存后回读确认生效
- 2.0 宿主下 worker 级 404 自动跳过（不报错）

## 技能中心（团队设置「团队技能」节 / Worker 详情）

三节：技能目录 / Worker×技能矩阵 / MCP 矩阵。详见 [技能中心与 MCP](./11-skills.md)。

## 房间分类与项目绑定

房间分类（项目页房间列表，`TeamOverview.tsx`）：

- **顶层两类**：**团队群**（成员数 > 2）vs **DM 私聊**（≤2 人）；顶层 Segmented 切换为「全部（n）/ 团队群（n）/ 私聊（n）」（按 `member_count` 分派，未填充按 0 计）。
- **私聊视图再分区**：有 L1 管理数据提供的角色映射时，私聊视图按对象角色（Leader / Worker / Manager / 其他）列表下方 chips 筛选；无角色数据时自动退回扁平列表。

项目↔房间绑定（`TeamOverviewCards.tsx` GroupCard）：

- **卡片名称下的项目名是派生关系**：群卡片名称下方的项目名行（Folder 图标 + `projectTitles.join("、")`）= Controller 工作流事件的 **room_id → 项目 title 映射**；无绑定项目 = 该行不渲染（不占行）。绑定由事件数据驱动（登记/任务事件携带 room_id），**不是房间属性**——前端没有「把项目绑到房间」的写操作。
- **房间命名惯例 ≠ 绑定机制**：d41 环境的任务房间名形如 `"TASK: <project-key>-..."`（前缀含项目 key），这是命名约定；绑定靠上述事件映射，不靠房间名解析。
- **为什么卡片上的项目名可能消失**：房间绑定的项目未登记进工作流事件（项目被删 / 事件数据缺失）时，映射断裂，项目名行不再渲染——这是**映射缺失，不是数据丢失**；房间本身与其中消息完整无损。

## 权限

| 操作 | L2 | L1 |
|------|:---:|:---:|
| 查看团队/Worker（可访问范围） | ✅ | ✅ |
| 模型编辑（CRD 三入口 + Manager 表） | ❌（Worker 卡只读展示） | ✅ |
| 建队/入职/改配/删除（CRD） | ❌ | ✅ |
| 频道配置写操作 | 限本团队 | ✅ |
| 技能矩阵 / MCP 矩阵写 | 限本团队 | ✅ |
