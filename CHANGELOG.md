# 0.5.2-beta9.571（2026-12-24）：维护性 beta bump（无行为变更）

- 无功能/行为变更；按 0.5.2 beta 线持续 bump 重新打包（dist 重建），便于 QP002/QP003 更新到最新构建。

# 0.5.2-beta9.570（2026-12-24）：cluster-info 容器解析错误文案（L2 不再误报「找不到容器」）

- `_controller_container()` 返回 `(name, image, err)`：Docker API 非 200 时带出 `Docker API 403` 等原因；`_higress_version` 的「找不到容器」错误仅在没有权限问题时使用。
- 验证：QP003（L2）`cluster-info` → `higress_version_error: "Docker API 403"`；QP002（L1）仍读到 `agentteams_version`（`all-useful-20261222d`）。

# 0.5.2-beta9.569（2026-12-24）：集群信息（AgentTeams/Higress 版本）兼容 embedded 部署 + 镜像兜底

- **背景**：`cluster-info` 的容器探测写死 `agentteams-controller` 容器；embedded/all-in-one 部署（控制器跑在 embedded 容器里，容器名由部署决定，如 `r185-embedded`）→ Docker API 404 → Higress/AgentTeams 版本都读不到（L2 账号仍按预期 403）。
- **改动**：`_controller_container()` 先找 `agentteams-controller`/`agentteams-embedded`，再回退到名字以 `embedded` 结尾或镜像含 `agentteams-embedded`/`agentteams-controller` 的容器；image tag 与 Higress 探测都用解析到的容器。Higress 探测在容器内无 `HIGRESS_VERSION`/`/etc/higress_version`（旧镜像）时回退到宿主 `higress/all-in-one` 镜像 tag（新增 source `image`，前端显示「镜像标签」）。
- **验证**：`py_compile`、`tsc --noEmit`、`vite build`；QP002（L1）`cluster-info` 现在能读到 AgentTeams 版本（embedded 镜像 tag）；Higress 版本在容器无 env/文件且无 all-in-one 镜像时仍为 null（等重建 embedded 镜像，AgentTeams #2030 已加 `HIGRESS_VERSION`/文件）。

# 0.5.2-beta9.568（2026-12-24）：Worker 头像 Matrix 同步失败也可点「重试同步」

- **背景**：9.567 给团队头像的同步失败加了「重试同步」按钮；Worker 头像保存失败（Matrix profile 同步失败）只有错误文案，重试只能再点「保存」。
- **改动**：`WorkerAvatarEditor` 的 Worker 同步失败分支也设置失败动作 → 错误提示旁出现「重试同步」（重发同一保存请求）；文案仍带 `matrixError` 详情，不误导。
- **验证**：`npx tsc --noEmit` 0 错、`vite build` 通过；QP002/QP003 热更新 9.568；QP003 冒烟 0 pageerror。

# 0.5.2-beta9.567（2026-12-24）：团队头像同步失败后的「重试同步」入口

- **背景**：9.566 在团队头像同步失败时保留头像并提示，但重试只能靠用户再点「保存」/「恢复默认」；Dashboard（#435）在同一失败场景提供了「重试同步」按钮。
- **改动**：`WorkerAvatarEditor` 记录失败动作（保存 / 恢复默认），在错误提示旁渲染「重试同步」按钮，点击重发同一保存 / 恢复请求；换图、换预设或再次操作后清除；Worker 既有的 Matrix 同步失败提示不带该按钮。
- **验证**：`npx tsc --noEmit` 0 错、`vite build` 通过；QP002/QP003 热更新 9.567；QP003 浏览器冒烟 0 pageerror。

# 0.5.2-beta9.566（2026-12-24）：团队头像同步到主房间失败时给出提示（不误报成功）

- **背景**：Core #2010 起，团队头像写入/恢复后 Controller 会尽力把头像同步到团队主房间，并在响应里返回 `matrixSynced` / `matrixError`（旧版不返回）。头像编辑器此前只检查 Worker 头像的同步结果，切换或恢复团队头像时同步失败会被当成成功。
- **改动**：`teamAvatar.ts` 的 `TeamAvatarSaveResult` 补 `matrixSynced` / `matrixError`，`deleteTeamAvatar` 返回删除结果；`WorkerAvatarEditor` 在团队头像保存 / 恢复默认收到明确的 `matrixSynced: false` 时保留已保存 / 已重置的头像，提示「头像已保存（或已重置），但尚未同步到其他设备」并保持对话框打开（再次保存 / 恢复默认即重试）；`matrixSynced: true` 或旧版无字段仍按成功处理。团队说明文案改为"写入共享存储并同步到团队主房间"。
- **验证**：`npx tsc --noEmit` 0 错、`vite build` 通过；QP003 浏览器：头像编辑器正常打开、0 pageerror（live 控制器同步成功路径）。

# 0.5.2-beta9.565（2026-12-24）：成员面板 / 标题栏成员条头像优先共享 Worker / Manager 头像

- **背景**：消息气泡（9.556/9.557）、成员详情卡（9.562）、@ 候选（9.563）、线程摘要（9.564）已优先共享存储头像；房间「成员」面板与标题栏右侧成员头像条仍只读 Matrix 头像（未设置即首字母）。
- **改动**：新增 `SharedMemberAvatar`（`useSharedWorkerAvatar || useSharedManagerAvatar || Matrix 头像`，回退首字母）；`RoomChatSidebar` 成员面板行、`MemberStrip`（标题栏成员条）改用它；`RoomChatHeader` 把 `memberWorkerNames` / `memberManagerNames` 传给成员条。
- **验证**：`npx tsc --noEmit` 0 错、`vite build` 通过；QP003 浏览器：进入房间、成员面板与标题栏成员条渲染正常、0 pageerror。

# 0.5.2-beta9.564（2026-12-24）：线程摘要里「最后回复人」头像优先共享 Worker / Manager 头像

- **背景**：消息气泡（9.556/9.557）、成员详情卡（9.562）、@ 候选（9.563）已优先共享存储头像；消息行下方线程摘要里的最后回复人小头像（18px）仍只显示首字母。
- **改动**：`RoomChatMessageRow.tsx` 新增 `ThreadSummaryAvatar`（`useSharedWorkerAvatar(workerName) || useSharedManagerAvatar(managerName)`，回退首字母）；按 `memberWorkerNames` / `memberManagerNames` 取映射（行已持有这两个 prop）。
- **验证**：`npx tsc --noEmit` 0 错、`vite build` 通过；QP003 浏览器：`应用→AT工作台` 渲染、版本 9.564、0 pageerror。

# 0.5.2-beta9.563（2026-12-24）：@ 候选列表头像优先共享 Worker / Manager 头像

- **背景**：消息头像（9.556/9.557）与成员详情卡（9.562）已优先共享存储头像；聊天输入框的「@ 提及」候选行仍只显示首字母，同一个成员在候选列表里又是另一副头像。
- **改动**：`RoomChatComposer.tsx` 新增 `MentionAvatar`（`useSharedWorkerAvatar(workerName) || useSharedManagerAvatar(managerName)`，无共享头像回退首字母）；候选行按 `p.memberWorkerNames` / `p.memberManagerNames` 取映射。
- **验证**：`npx tsc --noEmit` 0 错、`vite build` 通过；QP003 浏览器：聊天输入 `@` 弹出候选、`0 pageerror`。

# 0.5.2-beta9.562（2026-12-24）：成员详情卡头像优先共享 Worker / Manager 头像

- **背景**：消息头像已优先共享存储头像（9.556 Worker / 9.557 Manager），但点开消息头像弹出的「成员详情」卡仍只读 Matrix `avatar_url`，同一成员在气泡与详情卡里头像不一致（未设 Matrix 头像时详情卡还是字母回退）。
- **改动**：`MemberDetail.tsx` 用 `useSharedWorkerAvatar(workerName) || useSharedManagerAvatar(managerName) || avatarSrc`（与聊天气泡同口径，矩阵头像作回退）；`RoomChatSidebar.tsx` 把 `p.memberManagerNames?.[detailMxid]` 作为 `managerName` 传入。
- **验证**：`npx tsc --noEmit` 0 错、`npm run build` 通过；QP002 浏览器：点消息头像 → 成员详情卡显示共享头像（不再是字母回退）、0 pageerror。

# 0.5.2-beta9.561（2026-12-24）：Manager 详情面板头部显示共享 Manager 头像

- **背景**：Manage 页 Managers 列表行（9.560）已显示共享 Manager 头像；点开 Manager 后详情面板头部仍是固定紫色「M」徽标。
- **改动**：`ManagerDetailPane.tsx` 新增 `ManagerHeaderAvatar`（`useSharedManagerAvatar`；40px 瓦片，有头像显示图片、未设置回退「M」）。
- **验证**：`npx tsc --noEmit` 0 错、`npm run build` 通过；QP002 浏览器：Manage → 点 Manager → 详情面板头部显示共享头像；QP003 无 Manager 入口（L2 设计内）。

# 0.5.2-beta9.560（2026-12-24）：Manage 页 Manager 行显示共享 Manager 头像

- **背景**：Chat/Projects 的助手行已显示共享 Manager 头像（9.555 起），Manage 页「Managers」列表仍固定显示紫色「M」徽标，两处不一致。
- **改动**：`TeamSection.tsx` 新增 `ManagerAvatarBadge`（`useSharedManagerAvatar`；有头像显示图片，未设置回退紫色「M」徽标）。
- **验证**：`npx tsc --noEmit` 0 错、`npm run build` 通过；QP002 浏览器：Manage → Managers 行显示已设置的 Manager 头像。

# 0.5.2-beta9.559（2026-12-24）：Manager 头像保存后对话框不再误报 Matrix 同步失败

- **背景**：Manager 头像保存成功（Controller 200）后，编辑器弹出「头像已保存，Matrix 同步失败：未知错误」且对话框不关闭——`save()` 对非 Team 目标都检查 `matrixSynced === false`，而 Manager 头像响应不带 Matrix 镜像（`matrixSynced=false`），被误判为 Worker 的同步失败。
- **改动**：`save()` 只在 Worker 头像上检查 `matrixSynced`（`!isTeam && !isManager`）；Manager 的说明文案改为「选择预设或上传图片；保存后写入共享存储。」（与 Team 同口径，不再声称 Matrix 镜像）。
- **验证**：`npx tsc --noEmit` 0 错、`npm run build` 通过；QP002 浏览器：Manager 头像保存 → 成功提示、对话框关闭、助手行头像更新。

# 0.5.2-beta9.558（2026-12-24）：共享头像缓存释放 object URL（内存）

- **背景**：`useWorkerAvatar` 的共享头像缓存把 `URL.createObjectURL(blob)` 的 URL 存进 Map；缓存淘汰/替换或头像变更（`notifyAvatarChanged`）时只删除条目、**不 revoke**，被淘汰的 blob 会一直保留到页面关闭（长会话内存累积）。
- **改动**：新增 `release(key)`（删除条目并 `URL.revokeObjectURL`）；`remember` 替换已有条目与淘汰最旧条目时调用 `release`；`notifyAvatarChanged` 改为 `release`；过期的 fetch 结果（generation 已变）不再缓存，直接 revoke 并返回 `null`。
- **验证**：`npx tsc --noEmit` 0 错、`npm run build` 通过；QP002/QP003 部署后头像显示正常（助手行/团队分组/Chat 消息头像）。

# 0.5.2-beta9.557（2026-12-23）：聊天消息头像优先共享存储 Worker 头像

- **背景**：`SenderAvatar`（群聊消息头像）只读 Matrix profile 头像（`member.avatar_url`）；Worker 头像经共享存储设置后要靠 Controller 的 Matrix 镜像才同步，镜像失败或历史数据时消息头像会落后。
- **改动**：`SenderAvatar` 优先使用 `useSharedWorkerAvatar(workerName)` 的共享头像（与 9.556 的 Manager 优先同口径），无共享头像时回落 Matrix profile 头像；Manager 优先与 Worker 优先互不干扰（同一发送者只会命中一种）。
- **验证**：`npx tsc --noEmit` 0 错、`npm run build` 通过；QP002 浏览器验证：打开房间正常（live 房间无历史消息，消息行头像以类型检查 + 9.555/9.556 已验证的同一 hook 路径为准）。

# 0.5.2-beta9.556（2026-12-23）：聊天消息头像优先共享存储 Manager 头像

- **背景**：`SenderAvatar`（群聊消息头像）只读 Matrix profile 头像（`member.avatar_url`）；Manager 头像（9.555 起共享存储）不会出现在消息头像上。
- **改动**：`useWorkbenchMessages` 新增 `memberManagerNames`（MXID → Manager 名，源 `adminData.managers`）；经 `RoomChat` → `RoomChatCore` → `RoomChatMessages`/`RoomChatThread` → `TurnHeader` 透传 `managerName`；`SenderAvatar` 优先使用 `useSharedManagerAvatar` 的共享头像，无共享头像时回落 Matrix profile 头像。
- **验证**：`npx tsc --noEmit` 0 错、`npm run build` 通过；QP002 浏览器验证：Manager（`default`）消息头像显示共享头像。

# 0.5.2-beta9.555（2026-12-23）：Manager 头像（显示 + L1 更换）

- **背景**：Worker/Team 头像已共享存储；Manager（助手）行此前只有机器人图标，没有自己的头像面。
- **改动**：Controller 新增 `GET/PUT/DELETE /api/v1/managers/{name}/avatar`（共享 OSS `agentteams-config/avatars/managers/<name>`；写权限仅 L1 admin；读走 Manager 读范围；DELETE 幂等；#2010 分支 `feat/worker-avatar-shared`）；工作台助手行显示共享 Manager 头像（未设置回退机器人图标），L1 显示「更换 Manager 头像」入口（`project-assistant-avatar-edit-<name>`），复用 `WorkerAvatarEditor`（manager 目标），保存/删除后 `notifyManagerAvatarChanged` 刷新。
- **验证**：Controller handler 测试 15/15（新增 Manager 3 例）；`npx tsc --noEmit` 0 错；QP002 浏览器验证：助手行显示 Manager 头像、L1 打开编辑器即显示当前头像、保存后 `GET /api/v1/managers/<name>/avatar` 200。

# 0.5.2-beta9.554（2026-12-23）：头像编辑器打开时显示当前头像

- **背景**：`WorkerAvatarEditor` 打开时预览区只显示字母（未选预设/文件时），看不到目标当前已设置的头像，难以判断要改什么。
- **改动**：打开编辑器时先读共享存储当前头像（`fetchTeamAvatarBlob` / `fetchWorkerAvatarBlob`），作为初始预览；未设置（404）或越权时保持字母回退；用户选预设或文件后预览随之切换。预览的 object URL 在卸载时释放。
- **验证**：`npx tsc --noEmit` 0 错、`npm run build` 通过；QP002 浏览器验证：`deepteam`（已设置团队头像）打开编辑器即显示当前头像；`dsh-lab`（已恢复默认）显示字母。

# 0.5.2-beta9.553（2026-12-23）：头像编辑器「恢复默认」（删除共享头像）

- **背景**：头像一旦设置只能覆盖，不能撤销（设计中的「删除/重置」缺口）；此前测试中设置的 `dsh-lab` 团队头像与 `deepworker` Worker 头像无法干净复原。
- **改动**：Controller 新增 `DELETE /api/v1/workers/{name}/avatar` 与 `DELETE /api/v1/teams/{name}/avatar`（幂等；写权限与 PUT 一致：L1 admin / L2 团队所有者，越权 404 隐藏；Matrix profile 头像不清）；头像编辑器页脚新增「恢复默认」按钮（`WorkerAvatarEditor`），删除后 `notify*AvatarChanged` 刷新共享缓存，回到 Leader 回退/字母回退。前端新增 `deleteWorkerAvatar` / `deleteTeamAvatar`。
- **验证**：`npx tsc --noEmit` 0 错；Controller handler 测试 12/12（新增 DELETE 2 例）；QP002/QP003 浏览器验证：`dsh-lab`（团队）与 `deepworker`（Worker）「恢复默认」后 GET 404、左栏回退。

# 0.5.2-beta9.552（2026-12-23）：Chat Worker 卡片可直接更换 Worker 头像

- **背景**：9.551 给团队分组头加了头像编辑入口；Worker 头像的编辑入口此前只在「管理 → Worker 详情」。
- **改动**：`ChatTeamNav` 的 `WorkerCard`（Worker 卡片）新增「更换 Worker 头像」入口 `chat-worker-avatar-edit-<name>`——仅 L1 admin 或 L2 human 显示（与团队头像入口同权；写权限仍由 Controller 按 Worker 所属团队校验）；复用 `WorkerAvatarEditor`（worker 目标），保存后 `notifyWorkerAvatarChanged` 刷新共享头像缓存，左栏/团队头即时更新。
- **验证**：`npx tsc --noEmit` 0 错、`npm run build` 通过；QP002/QP003 浏览器验证（L1 与 L2 所有者各有入口；`deepworker` 选预设保存后 Worker 头像 200）。

# 0.5.2-beta9.551（2026-12-23）：Chat 团队分组头可直接更换团队头像

- **背景**：9.549 的团队头像编辑入口在「管理 → 团队」；在「聊天」左栏看到团队头像想换时需要切到管理页。
- **改动**：`ChatTeamNav` 团队分组头（`未分组` 除外）新增「更换团队头像」入口（`chat-team-avatar-edit-<team>`）——仅 L1 admin 或 L2 human 显示（与 Manage 同权；写权限仍由 Controller 按团队归属校验）；复用 `WorkerAvatarEditor`（team 目标），保存后 `notifyTeamAvatarChanged` 刷新共享头像缓存，左栏/团队头/列表即时更新。
- **验证**：`npx tsc --noEmit` 0 错、`npm run build` 通过；QP002/QP003 浏览器验证（L1 与 L2 所有者各有入口；`未分组` 无入口；保存后团队头像即时刷新）。

# 0.5.2-beta9.550（2026-12-23）：Chat 团队分组头像回退 Leader 头像

- **背景**：9.549 的 Chat 左栏团队分组头只显示团队头像（未设置回落团队名首字母）；设计口径是「团队头像 → Leader 的 Worker 头像 → 字母」，与 Manage 团队列表/详情一致。
- **改动**：`ChatTeamNav` 的 `TeamAvatar` 增加 `leaderName`——在团队头像未设置（404）时回退该团队 Leader 的共享 Worker 头像（`useSharedWorkerAvatar`），仍无则回落团队名首字母；调用处从已排序的团队 Worker 里取 role=leader 的名字。
- **验证**：`npx tsc --noEmit` 0 错、`npm run build` 通过；QP002/QP003 部署后浏览器回归（团队头像已设/未设两种情况）。

# 0.5.2-beta9.549（2026-12-23）：团队头像（显示 + 更换）

- **背景**：团队行图标此前复用 Leader 的 Worker 头像，团队没有自己的头像；Controller 已提供共享 Team 头像接口（`GET/PUT /api/v1/teams/{name}/avatar`，OSS + ETag；写权限 = admin 或该团队 L2 owner）。
- **改动**：
  - `api/domains/teamAvatar.ts`：新增 Team 头像读写（`/agentteams-proxy/controller/api/v1/teams/{name}/avatar`）。
  - `useWorkerAvatar.ts`：头像缓存/hook 泛化为 `kind`（worker / team）键——`useSharedWorkerAvatar` / `useSharedTeamAvatar`、`notifyWorkerAvatarChanged` / `notifyTeamAvatarChanged`；worker 与 team 共用同一条 fetch/cache 路径。
  - `ChatTeamNav`：团队分组头显示团队头像（未设置回退团队名首字母）。
  - `TeamSection`：团队列表行与团队头显示团队头像（优先级：团队头像 → Leader 的 Worker 头像 → Team 图标）；团队头新增「更换团队头像」入口（**团队所有者**：L1 admin 或 L2 自己团队，`canManage`；与 Controller 写权限一致）→ 复用头像选择器（预设 / 上传），保存后刷新团队树。
  - `WorkerAvatarEditor`：支持 team 目标（写入 Team 头像；Team 头像暂不做 Matrix 同步，因此不提示 Matrix 同步失败）。
  - i18n：`更换团队头像`、Team 保存说明。
- **验证**：`npx tsc --noEmit` 0 错、`npm run build` 通过；QP002/003 部署 9.549；**QP002 L1 实测**：Manage → Team Management → `r185-e2e-team` → 「更换团队头像」（Picture 按钮，data-testid `team-avatar-edit`）→ 选预设 DeepSeek → 保存 → 团队头与团队列表行头像更新；controller `GET /api/v1/teams/r185-e2e-team/avatar` → **200（10828B WebP）**；Chat tab 团队分组头显示团队头像（其余团队 404 回退首字母、有 Leader 头像的团队回退 Leader 头像）；**QP003 L2 实测（团队所有者）**：团队头出现「更换团队头像」入口（`canManage`，L2 自己团队）→ 选 DeepSeek 预设 → 保存 → `PUT /api/v1/teams/deepteam/avatar` **200**（此前 404）→ GET 200；L2 看不到非自己团队的团队列表；两实例 pageerror 0。

# 0.5.2-beta9.548（2026-12-23）：Chat 只列项目外会话 + Chat 下不显示项目右栏

- **背景**：9.547 的分级 Chat 把「归属团队」的房间都列进 col2（含项目房间/任务房），且 Chat 打开房间时右栏仍显示 工作流/产物/历史（单智能体工作流尚未设计）。
- **改动**：
  - `ChatScopeRooms`：只列**项目外**会话（`owner == null`）——团队作用域与 Worker 作用域均过滤掉项目房间/任务房（它们归 Projects tab）。
  - `ChatTeamNav`：团队计数改为项目外会话数（不再含项目房间）。
  - `WorkbenchPage`：新增 `col1Tab` 状态（Projects | Chat）；Chat tab 下右栏不显示（`railOpen && col1Tab === "projects"`）且隐藏顶部「右栏开合」按钮；切回 Projects 恢复原状态（不改持久化值）。
  - `ProjectSidebar`：新增 `onRailTabChange` 回调上报 col1 子 tab 切换。
- **验证**：`npx tsc --noEmit` 0 错、`npm run build` 通过；QP002 实测：Chat tab 团队计数 = 项目外（deepteam 15、未分组 39、atp2-133850-team 6…）、无 `[data-rail-tab]`/无右栏按钮、deepteam → Worker（deepworker/mf-27b-dev/r183nextgen）→ 13 个 DM 房间 → 点房间开聊；切回 Projects 后右栏（工作流/产物/历史）与按钮恢复；errs 0。

# 0.5.2-beta9.547（2026-12-23）：聊天左栏分级（团队分组 → Worker 卡片 → 房间 → 聊天）

- **背景**：col1「聊天」tab 原为按团队分组的平铺会话列表（`ChatConversationList`），没有下级，头像为字母占位。
- **改动**：
  - 新增 `ChatTeamNav`（col1）：团队分组可折叠（团队名 + 房间数）；展开后是 Worker 卡片（Leader 优先，含 Worker/Critic 角色与「我」标记），头像优先读共享 Worker 头像（`useSharedWorkerAvatar`），未设置回退字母。
  - 新增 `ChatScopeRooms`（col2）：选中**团队** → 归属该团队的群（含相关项目群/任务房）；选中 **Worker** → 成员含其 MXID 的房间（含个人房）；行内显示头像/类型/最近消息/时间/未读，点房间进入右侧聊天。
  - `ProjectSidebar`：聊天 tab 下 col2 使用 `ChatScopeRooms`（窄屏选中作用域后直接显示房间列表 + 返回）。
  - 提取 `lib/avatarLetter.ts` 去重；删除已被替换的 `ChatConversationList.tsx`。
  - i18n 新增 5 键（选择左侧团队或 Worker 查看房间 / 该团队暂无房间 / 该 Worker 暂无房间 / 暂无 Worker / 我）。
- **验证**：`npx tsc --noEmit` 0 错、`npm run build` 通过；QP002 实测：7 个团队分组、团队 → col2 14 房、Worker → col2 13 房、点房间开聊，errs 0（4xx 仅 404 未设置头像）。

# 0.5.2-beta9.546（2026-12-23）：Home 快捷卡补 `data-testid`（11 张卡全部可稳定定位）

- **背景**：Home 快捷卡（`QuickBtn`，`HomePage.tsx`）此前仅 4 张带 `testId`（`home-quick-workflows / home-quick-board / home-quick-assistant / home-quick-agentteams-chat`），UI 回归用文本匹配不稳定（弹层遮挡/加载时序）。
- **改动**：`frontend/src/components/HomePage.tsx` 为其余 7 张卡补 `testId`：`home-quick-new-task`（发起任务）、`home-quick-open-chat`（打开群聊）、`home-quick-search`（全局搜索）、`home-quick-notifications`（通知中心）、`home-quick-knowledge`（知识库）、`home-quick-skills`（技能中心）、`home-quick-setup`（快速配置）；不改行为。
- **验证**：`npm run build`（vite）通过；QP002/QP003 部署后按 `data-testid` 逐卡点击实测（见下）。

# 0.5.2-beta9.545（2026-12-23）：「聊天」tab 类型标签与 i18n 补全

- **改动**：`ChatConversationList` 类型标签改为 `DM` / `群聊`（英文 Group；此前 group 用「群」键在英文下显示 Room）；补全 `i18n/domains/general.ts` 中「群聊」「项目 / 聊天」「搜索会话」「没有匹配的会话」「暂无会话——团队群 / DM 出现后显示」「团队 · {team}」的英文键。
- **验证**：`npm run build`（vite）通过；QP002/003 部署后 live UI 实测：英文下类型标签为 `Group` / `DM`（QP002），中文下为 `群聊` / `DM`（QP003）；新键英文补全生效；页面错误 0、无 4xx。

# 0.5.2-beta9.544（2026-12-23）：左栏「项目 | 聊天」连排 tab——「聊天」tab 为 dashboard 风格会话列表

- **需求**（用户）：不应把「团队 / DM」分组列表塞在项目列表上方；应在「项目」旁加连排切换 tab，切到「聊天」后显示传统 dashboard 式会话列表。
- **实现**：① `ProjectSidebar` col1 顶部「团队 / DM」分组改为**「项目 | 聊天」连排 tab**（`data-testid="col1-tabs"` / `"col1-tab-projects"` / `"col1-tab-chat"`）；「项目」tab 保留原项目列表、排序、筛选、分组、拖拽；② 新增 `ChatConversationList`（col1「聊天」tab）：dashboard 风格会话列表——按团队分组，行 = 首字头像 + 会话名 + 类型（群/DM）+ 最近消息摘要 + 时间/未读徽标，点行直接打开该房间（`onOpenRoom`）；支持「搜索会话」；数据沿用 `rooms` + `roomAttribution` 权威归属（来源未知不展示）；③ 移除 `roomScope` 作用域机制（`ProjectSidebar` / `TeamRoomsPanel` / `WorkbenchPage` 的 scope props 与「范围」chip），col2 团队级房间恢复展示全部可归属的团队级房间。
- **验证**：`npm run build`（vite）通过；QP002/003 部署后 live UI 实测：QP002（L1）Projects 页左栏出现 `项目 | 聊天` 连排 tab（`data-testid=col1-tabs` / `col1-tab-projects` / `col1-tab-chat`）；「聊天」tab 列出团队分组会话（`团队 · atp2-133850-team (6)` 等，行=首字头像+名称+Group/DM+最近消息+时间/未读徽标）；点会话行打开该房间（Back 出现）；页面错误 0、无 4xx。QP003（L2）同已验证（中文 tab `项目 | 聊天`、`团队 · deepteam (1)`）。

# 0.5.2-beta9.543（2026-12-23）：左栏「团队 / DM」分组——按团队 / Worker 过滤第二栏团队级房间

- **需求**：顶层改为「项目」后，团队级群/DM 只能整列摊在第二栏（beta9.542 恢复）；用户提议左栏加「团队」「DM」分组，第二栏展示对应团队与 Worker 的群。
- **实现**：① `ProjectSidebar` col1 顶部新增「团队 / DM」分组（团队行 = 团队级房间范围；其下 Worker 行 = 该 Worker 的 DM 范围；「全部」清除）；② `TeamRoomsPanel` 新增 `scope`（`{kind:"team"}` / `{kind:"dm", mxid}`）按团队 / DM 成员过滤，标题旁显示范围标签（✕ 清除）；③ `WorkbenchPage` 持有 `roomScope` 状态并接线（选中范围时清空项目选中，col2 走团队级房间）。
- **验证**：`npm run build`（vite）通过；QP002/003 部署后 live UI 实测（见下）。
# 0.5.2-beta9.542（2026-12-23）：顶层「项目」下团队级群/DM 找回——未选项目时始终显示团队级房间面板

- **现象**：顶层改为「项目」后，新拉的团队级群/DM（无项目归属）在项目页找不到：未选项目时 col2 只显示「未选择项目——先选择左侧项目…」占位；团队级房间面板（TeamRoomsPanel）仅在「完全没有项目」的工作区才出现（beta9.28 起）。
- **修复**：`WorkbenchPage.tsx` 未选项目时始终渲染 `TeamRoomsPanel`（团队级房间：按团队分组 + 群/DM 分类；只渲染能归属到团队的房间，来源未知仍过滤，不回退到全量房间摊开）。
- **验证**：`npm run build`（vite）通过；dist 重建；待 QP002/003 实测。

# 0.5.2-beta9.541（2026-12-23）：file-sync 人文件镜像「永久失败」根因修复——带引号 ETag 与裸 etag 比较误判 + presign 501 哨兵重试豁免

- **现象**：QP002（L1 admin）文件镜像自 2026-12-18 起每 ~5min generation 重复 `failed:3 / remaining:3 / partial:true`（3 个 preview fixture 文件，conflicts.log 累计 2999 行 presign 501 retry_exhausted 噪音）。每轮：presign GET 501 → 烧 4 次退避重试 → 回落直连 GET → 200 字节拿全 → **TOCTOU 守卫丢弃** → 下轮照旧，文件永远落不了地。
- **根因**（连接器侧；controller 侧 RFC 合规）：controller 文件下载响应的 `ETag` 响应头**带引号**（`httputil.EtagQuoted`，如 `"dab1d573…"`），而 manifest/state 存的是**裸 etag**（无引号 md5 hex）。`_download_direct` 的 TOCTOU 守卫直接比原始字符串（`str(resp_etag) != str(remote_etag)`）→ 引号形式永远「不匹配」→ 已成功下载的字节永远被丢弃 → `_download` 恒返回 False。单测漏检原因：既有下载用例走 presign-200 路径或直连 200 **不带 ETag 头**，从未覆盖「200 + 带引号 ETag 头 + manifest 裸 etag」的生产形态。
- **修复**：① 新增 `_canonical_etag()`（剥 RFC 9110 §8.8 弱指示符 `W/` 与包裹双引号），TOCTOU 守卫两侧规范化后比较；② `_call()` 重试循环中 presign 探测（GET `?presign=1`）撞上 controller 文档化降级哨兵 `501 presign_unsupported`（`_is_presign_unsupported`）= 稳定条件 → 立即返回不重试（与 manifest 探测「501 → 降级、不重试」同款惯例）；**真实瞬时故障（500/502/503）仍走常规退避重试**，语义不变（既有 retry-exhaust 用例保真）。
- **回归测试**：新增 `test_direct_download_quoted_etag_header_not_mismatch`（生产形态：presign 501 → 直连 200 + 带引号 ETag 头 + manifest 裸 etag → 下载成功、state 记裸 etag、presign 探测恰好一次拨号）。
- **验证**：pytest 9.2.0（Python 3.14）sync 相关 6 套件 **86/86**（test_sync_engine 43 含新例 / test_sync_backpressure 7 含 retry-exhaust 语义例 / test_sync_store / test_sync_triggers / test_sync_last_sender / test_teams_sync_etag）；纯 Python 后端变更，前端源码零改动，dist 仅版本串更新（vite build 15.5s 通过，`node --check` OK，内嵌 `0.5.2-beta9.541`）。
- **live 验证**：QP002/QP003 热部署后 QP002 首个 generation（3228）`changed:3, downloaded:3, retries:0, remaining:0, partial:false`——3 文件镜像落地（3991/606720/1787 字节，size 与 controller 直读一致）；watch 触发轮 `skipped:3`（已同步不再重复写）；conflicts.log 无新增 501 retry_exhausted 行。QP003（L2 human=`l2-tester`，file 面 403、files:0）同步部署保持一致性。

# 0.5.2-beta9.540（2026-12-23）：HITL 待确认 → worker 会话灯 `waiting_user`（第四态，ATHP-ACTIVITY C6）

- **四态派生**：`workerActivity.ts` 增加 `waiting_user`（位置/优先级与 dashboard `worker-session-state.ts` 同向量：inactive-phase 强制 idle ＞ `waitingUser` 输入 / 心跳 `agentStatus === "waiting_user"` → waiting_user ＞ 心跳/session/typing → running ＞ 10min 衰减 → done ＞ idle）；`.538`/`.539` 三态语义全保留，既有调用方不传新参数时行为不变。
- **数据源 = 工作台 HITL 观察面（pending store）**：未解决且未过期、带 sender 的待办项 → 对应 Worker 琥珀常亮（不算运行中、不呼吸）。零新增轮询请求：读既有 attention 轮询（30s）已同步的 pending store。
- **attention 项 sender 回填**：controller attention 行**没有 worker 字段**（2026-12-23 对部署态 controller payload 结构实测，项目视角与团队视角均无）→ sender 缺失的 attention 项按其 task_id 对应服务域任务行的执行人（assignee_id / metadata_json.assigned_to，两形态：纯名或 MXID）回填：走既有端点 `GET /api/v1/tasks?project_uid=P`（30s 缓存），仅对有 pending 项的项目一次性取数（每轮 ≤3 项目防突发；无待办项目零请求）；取数失败保 sender 缺失（灯不亮、卡片照常显示问句）——诚实降级。
- **渲染**：`WorkerSessionDot` 琥珀 #faad14 常亮（C6 契约：琥珀、不呼吸）+ Tooltip「等待人工确认 / Waiting for human input」。
- **团队房语义不变**：`waiting_user` 不计入团队房 running（房间活动语义保持原样）。
- **验证**：真 tsc（TypeScript 5.9.3）0 错；vitest 门 11 文件 143/143（含新增 9 例：与 dashboard 同优先级向量 + attention→任务执行人 join）；真 vitest 全量 868 passed / 9 failed（与 `.539` 同基线失败集合，无新增）；vite build 通过，dist/index.js 语法校验 OK（内嵌 `0.5.2-beta9.540` 版本串）。

# 0.5.2-beta9.539（2026-12-22）：修复 .538 运行时 `TICK_MS is not defined`

- **根因**：9.538 把纯派生拆进 `frontend/src/workerActivity.ts` 时，`TICK_MS`（15s 老化 tick）既未 export 也未在 `workerSessionState.ts` import；hook 里 `usePoller({ intervalMs: TICK_MS })` 运行时报 `ReferenceError: TICK_MS is not defined`（整页渲染错误）。`WorkerHeartbeatInfo` 同样未 export（真 tsc 报 TS2459）。
- **修复**：`workerActivity.ts` 导出 `TICK_MS` 与 `WorkerHeartbeatInfo`；`workerSessionState.ts` 从 `./workerActivity` 导入 `TICK_MS`。
- **验证**：真 tsc（`node node_modules/typescript/bin/tsc --noEmit`，TypeScript 5.9.3）**0 错**（此前 `.bin/tsc` 是坏软链，'tsc 0' 并非真跑——9.538 因此漏过）；`node scripts/vitest-gate.mjs` 全通；真 vitest 859 passed/9 failed（4 文件，与 .537 干净基线同集合）；vite build；L1/L2 instances 热加载 9.539 后浏览器无 `TICK_MS` 报错。

# 0.5.2-beta9.538（2026-12-22）：A17 呼吸灯——worker 容器 phase 覆盖 + 团队房心跳 running 与 per-worker 同源

- **worker 灯跟随容器 phase**：`Stopped`/`Failed`/`Sleeping`/`Pending` 强制 idle（容器已停时，滞留的 typing keep-alive 或 10min done 衰减不再亮蓝/绿；与 dashboard `INACTIVE_PHASES` 同规则）。
- **心跳传进派生**：`useWorkerSessionStates` 把 worker 列表 `phase` 一并放进心跳索引（与 `agentStatus`/`runningTaskCount`/`lastRunAt`/`lastFinishAt` 同源）；团队房 running 改用 `workerMxidSetRunning`——任一 Worker 派生 running（心跳/session/typing 同源）即亮，不再只看 typing（无 per-worker 映射时回退 `room.typing`），心跳 running 但 typing 帧间隙的 Worker 也能在房间头显示。
- **纯派生抽到 `frontend/src/workerActivity.ts`**（无 React/host/window 依赖；契约：非活跃 phase → idle；心跳 running → running；session running → running；typing → running；`lastFinishAt` 或该 Worker 自己最后消息 ≤10min → done；其余 idle）；`workerSessionState.ts` 保留 hook 与同值 re-export。新增 `frontend/tests/worker-activity.vitest.test.ts`（7 例）并纳入 vitest 门。
- **验证**：`node scripts/vitest-gate.mjs` 全量通过（含新 7/7）；真 vitest 全量 `tests` = 859 passed / 9 failed（4 文件，与 `.537` 干净基线同集合：既有 gate 局限/环境类）；`tsc --noEmit` 0 错。

# 0.5.2-beta9.537（2026-12-22）：话题面板空白的根因修复——m.replace 生效内容与 progress_only 过程帧

- **现象**：聊天「话题/Thread」面板打开后只剩标题「话题 · N 条回复」和一行 turn header，正文与回复整片空白（L1 instance 实测 Manager 房间 3 replies/2 replies 两个话题面板均如此）。
- **根因（三处，都在前端共享管线）**：
  1. `fetchRoomMessages` 的 `m.replace` 编辑聚合只把 `m.new_content` 用于 `body/msgtype/formatted`；`org.agentteams.progress_only`、`org.agentteams.run`（运行块）、`execution` 等 content 派生字段仍取**原事件** content。协议约定编辑生效内容 = `m.new_content`（qwenpaw channel `_edit_matrix_event`：最终编辑显式把 `progress_only` 清为 false、`msgtype` 改 `m.text`；native 进度协议 `progress.py`：`tool_call` 的 running→succeeded/failed 状态更新写进 `m.new_content.org.agentteams.run`）。结果占位根「处理中...」最终编辑成结论后仍带 `progressOnly: true`，工具调用也永远停在 running。
  2. `splitTurn` 把 `progressOnly` 消息在读取 `runBlocks` 前整条跳过。进度协议里思考/工具/结束哨兵帧都带 `progress_only: true`，于是话题面板（正文与过程条都由 `splitTurn` 产出）没有任何可渲染内容 → 空白。
  3. `refreshMessages` 合并用 `mergeForward(base, page.messages)`——同 event_id 一律保留缓存旧对象，新解析被丢弃；poll 增量又只收新 id。插件后端 SQLite chat 缓存跨会话持久，旧解析（`progressOnly:true`/旧 `runBlocks`）会一直压住新结果（`putCachedMessages` 只在有新事件时落库），既有消息的编辑永远刷不进来。
- **修复**：① `m.replace` 聚合以 `m.new_content` 合并后的有效内容为准（`progressOnly`/`runBlocks`/`execution`/mentions/审批/workflow 等），线程与引用关系仍取原事件 `m.relates_to`；② `splitTurn` 对 `progressOnly` 帧仍解析结构化 `runBlocks`（thinking → 过程折叠条、tool_call → 工具调用），仅 `text` 块不产出正文答案；无块占位根（「处理中...」）仍进 answers（面板渲染紧凑「运行过程」状态行），其余进度状态帧不渲染正文；③ 新增 `mergeRefresh`：同 event_id 以本次服务器解析为准（仅当解析结果变化才换对象，未变保持身份、无变化返回原引用），`refreshMessages`/`pollMessages`/SSE 批量合并改用它；poll 增量同时纳入既有消息的更新，最新已读用页面最新一条。
- **验证**：node tests 419/419；vitest 门 10 文件 127/127（新增 `chat-progress-edit` 8 例：最终编辑清 progress_only、tool_call 状态取 new_content、progressOnly 结构化块进过程条、占位根仍进 answers、非 progressOnly text 块照常、mergeRefresh 新解析胜出/身份稳定/无变化同引用/空 prev）；i18n DICT=4574 缺 0 重 0；tsc 0；vite build；L1 instance 热加载 .537 后 Manager 房两个话题面板均渲染最终正文 + 过程折叠条（思考 3 次/2 次），不再空白。

# 0.5.2-beta9.536（2026-12-22）：TASK-C §4 图标替换——UI emoji/字形图标改语义 SVG

- **任务事件卡**（TaskEventCard）：事件类型前导字形（🚀/✅/❌/⏱）换成 components/icons.tsx 既有语义 SVG（SendIcon 派遣 / CheckIcon 完成 / CloseIcon 失败 / ClockIcon 超时），并补上 emoji 原有的扫视区分语义色（完成绿 #52c41a / 失败红 #ff4d4f / 超时橙 #fa8c16，派遣中性文字色）。
- **Worker 内置工具卡**（WorkerTools）：工具图标的末级兜底字形（后端未返回 tool.icon 时显示）▤/◉/◫/◈/⚙/⇅/⚒ 改同库语义 SVG（files=文件页 / web=链接 / media=图片 / agents=机器人 / runtime=齿轮 / migration=刷新 / other=扳手）；lucide 主图标与中间级后端 emoji 回退不变。
- **产物空态**（WorkbenchPage）：右栏「产物」tab 未选项目时的空态字形 📦 改 PackageIcon（主题次级文字色、opacity 0.45，尺寸与原一致）。
- **口径**：只换「UI 图标」。协议解析里的 emoji（消息体识别的 🔧/🛡️/✅/❌ 标记与 Severity 色点）、发出的消息内容（验收/返工提示文案）、聊天快捷反应（QUICK_REACTIONS）、⚠ 警示文案属内容/协议语义，非图标目标，一律不动。
- **验证**：node tests 419/419（含 legacy）、i18n DICT=4574 缺 0 重 0、tsc 0、vite build、后端 pytest 1080/1080。

## 0.5.2-beta9.535（2026-12-21）：拓扑点击即时反馈与任务抽屉布局增强

- **即时点击**：单击立即选中/展开，不再使用点击/双击判定等待。浏览器判定为双击时，第二击或 dblclick 回滚第一击的选中/展开，再打开项目页、任务巡检或节点抽屉，避免双击把拓扑展开又收起。
- **任务抽屉**：宽度 `min(480px, 100vw)`；根网格 `minmax(0, 1fr)` + 任意断行，长房间链接、标题和摘要不再造成横向滚动。新增“概览”（依赖任务、交付物、状态历史）、任务 ID 复制、创建者（有则显示）和“执行者”标注。
- **节点抽屉**：同样加入最小宽度/换行约束，长标题不再撑宽。
- **验证**：node 419/419、legacy 63/63、i18n DICT=4574 缺 0 重 0、tsc、build；L1/L2 instances 热加载 .535 后单击立即选中/展开，双击后选中与节点数不变并正常打开抽屉，任务抽屉 480px 无横向溢出，键盘与触屏兜底通过，0 pageerror。

## 0.5.2-beta9.534（2026-12-21）：工作流拓扑悬停收敛与节点抽屉信息增强

- **交互收敛**：桌面鼠标移除单击选中后的信息浮层，悬停概览成为唯一快捷信息入口；单击只负责选中/展开，双击继续进入项目页、任务巡检或节点详情。触屏点按和键盘激活保留原有信息浮层作为无障碍兜底。
- **减少重复**：移除节点原生 `title` 提示，避免浏览器 tooltip 与自定义悬停卡重复；悬停卡补齐下级数、任务数、依赖数和按节点类型区分的双击提示，已选节点也仍可悬停查看。
- **双击抽屉**：任务组/房间/项目节点的信息抽屉按层展示：类型/状态标签、祖先路径、摘要、任务数/直接下级/依赖数概览、任务状态分布、依赖任务、可点击的直接下级、技术信息（项目/团队/房间/任务/节点 ID）；动作区提供打开项目、打开房间、任务巡检、展开/收起子拓扑。
- **任务巡检**：补充所属项目上下文；原有摘要/任务说明、执行恢复、产物、验收、状态历史、文件/trace 区域保持不变。
- **验证**：node tests 417/417、legacy 63/63、i18n DICT=4573 缺 0 重 0、tsc、vite build；L1/L2 instances hot-reload 后悬停卡出现、鼠标单击无点击弹层、信息抽屉字段齐全、0 pageerror。

## 0.5.2-beta9.533（2026-12-21）：AgentTeams 任务房人工验收卡

- **适配**：AgentTeams 1.2.9+/1.3.0 任务的 `org.agentteams.approval` 卡增加 `runtime:"task"`、`reply_format:"task_review"` 形态；工作台现在在任务房卡上提供批准/拒绝，不再忽略该卡或让任务停在 `humanApproval=pending`。
- **决策路径**：批准/拒绝通过控制器 `POST /api/v1/tasks/{id}/review-decision` 提交，携带 `submissionId`、`requestId`、卡消息 `eventId` 与 `decision`；不发送旧文本命令/【干预答复】。成功后进入已提交态，控制器后续终态卡刷新；失败保留操作并显示错误，可重试。
- **任务详情**：读取任务资源的 `humanApproval`；待人工确认时显示等待提示并隐藏队长验收按钮，人工拒绝同样只显示状态，人工通过后保留原有队长评审操作，避免在人工门未解除时发无效请求。
- **待办/attention**：由 `requireHumanApproval` 产生的审批记录不再提供文本答复，改用任务房审批卡；普通 attention 的选项/自由文本/按钮保持原状。
- **兼容**：旧控制器没有 `task_review`/`humanApproval` 时行为保持旧版（字段缺席、无该卡）；旧的结构化运行时审批与 legacy 审批不变。
- **验证**：后端 pytest 1080 passed；`node --test tests/*.test.mts` 409/409；legacy node tests 63/63；tsc 0；i18n DICT=4571 缺少 0 重复 0；vite build。

## 0.5.2-beta9.532（2026-12-21）：拓扑滚轮交互：触控板不设模式，只保留“鼠标滚轮缩放”开关

- **纠正**：9.462 的 `滚轮缩放 / 触控板平移` 把两种手势当成两个对等模式；实际触控板应始终使用标准多指手势（双指滑动平移、捏合缩放），只有鼠标滚轮需要偏好。本轮移除任何“触控板模式”。
- **业界对照**：Figma 用 `Preferences > Use scroll wheel zoom`（默认滚轮滚动、Ctrl/⌘+滚轮缩放、Shift+滚轮横向）；draw.io 用单一 `Zoom with Mouse Wheel` 开关，触控板双指仍平移，但官方注明 Chromium/Firefox（macOS/Windows）及 Windows 精度触控板能区分，Safari/Linux 与无 precision 驱动的旧 Windows 触控板不能。W3C pointerevents#596 确认浏览器没有可靠的 `isTrackpad` 类型，只能启发式区分。tldraw/Excalidraw 采用显式 Mouse/Trackpad 偏好，本轮不采用（不设触控板模式）。
- **实现**：移除“输入设备：鼠标 | 触控板”分段控件。只保留固定标签的“鼠标滚轮缩放”开关，默认关；关 = 鼠标滚轮纵向滚动，开 = 鼠标滚轮缩放。Ctrl/⌘+滚轮始终缩放，Shift+滚轮始终横向滚动，横向/斜向滚轮始终平移；触控板不参与该开关（双指滑动平移、捏合缩放）。开关开启时只对带明确鼠标滚轮特征的事件（Firefox LINE/PAGE、Chromium 经典 ±120 notch、非 momentum）应用缩放；歧义事件按触控板平移处理，个别高精度鼠标仍可用 Ctrl/⌘+滚轮缩放。
- **界面/可访问性**：帮助拆为鼠标滚轮、触控板、共用快捷键三行；`?` 弹层补充浏览器可能无法区分设备的说明。删除旧 `Wheel zoom / Trackpad pan / 当前…切换…` 文案；开关使用固定可访问名称。只对 `any-pointer: fine` 的设备显示鼠标专用开关。
- **验证**：tsc 0；`node --test tests/*.test.mts` 401/401（topology 10/10）；i18n gate DICT=4566 缺 0 重 0；vite build。

## 0.5.2-beta9.531（2026-12-21）：项目分组/归档/置顶/排序改为 AgentTeams DB（Y-22，per-human project-org 文档）

- **谁的问题**：工作台的用户项目分组、归档、置顶、排序模式、自定义全局序、组内序此前只存浏览器 localStorage（`wb.projectOrg.v1` + `agentteams-qwenpaw-workbench:proj-*`），换浏览器/清缓存/换设备即丢，且不是 DB 级；2026-12-20 用户明确要求 DB 化。
- **前端**：新增 `api/domains/projectOrg.ts`（GET/PUT `/agentteams-proxy/controller/api/v1/project-org`，读 ETag、写 `If-Match`，409/404/401/403/offline 分类）与单一 `lib/projectOrgStore.ts` 文档 store（org+sort 一份文档、单飞写队列、乐观更新）；`lib/projectOrg.ts` / `projectSort.ts` 原公开 API 保持兼容 facade。localStorage 旧键降级为初始/离线缓存；仅当远端 `version==0` 且本地有旧数据时做一次幂等导入（owner 级导入标记、`If-Match: org-0`；失败/409 不丢本地、不清远端）。identity reset 清缓存并重拉。侧栏/总览抽屉/产物三处加同步状态提示（冲突可“重试同步/载入服务端版本”，旧 controller 404/405 显式“仅本机（未同步）”，401/403 权限错误，网络失败 offline）；分组交互语义不变。
- **后端依赖**：AgentTeams service/controller `feat/f046-project-org-db`（F-046）：`work` 迁移 `0063-project-org.sql` 三表（state/groups/items）；`GET/PUT /internal/v1/project-org` + controller `GET/PUT /api/v1/project-org`；owner 仅来自 claims 的 human（含 L1 `system+X-Atf-Human`，经 `res.humans` 规范化为 human_uid）；按项目 ACL 一次性过滤可见项目（不可见引用 GET 丢弃/PUT 404）；ETag `org-<version>`、PUT 缺 If-Match 428/陈旧 409+当前 ETag；operations catalog + `skills/task-operations/SKILL.md` 同步（109 ops）；新增 `docs/PROJECT-ORG.md`。旧 controller 无此路由时前端诚实 local-only。
- **连接器**：`agentteams_connector` 通用代理补透传条件/幂等请求头（`If-Match` / `If-None-Match` / `Idempotency-Key`；白名单，cookies/任意头不转发）。此前通用代理只带 Authorization，浏览器侧 ETag 写会一律 428；这同时修既有项目 meta/ACL 条件写的同一链路。新增 proxy 回归测试。
- **验证**：workbench tsc、node 400/400（+18）、project-sort/group-order/source 20/20、vitest account-identity-cache 1/1 + i18n-coverage 2/2 + a11y 36/36、i18n DICT 4568/缺0/重0；service `go test ./...` PASS（含 operations drift）；controller auth/taskforge/server（43s）PASS；迁移集成测试 MySQL 8 PASS（work tables=41）；seekdb 临时库 DDL 3 表创建成功并已清理。
- **边界**：本轮不自动合并冲突（提供显式二选一）；GITHUB 推送/live 部署在后续步骤；不改变分组 UI 交互。

## 0.5.2-beta9.530（2026-12-21）：首页有 root 的纵向拓扑连线路由根治（左轨/门架/左干）

- **现象**：9.529 把叶子任务纵向堆叠后，卡片排列不再拉长单列，但纵向连线仍从父卡中心直接落向每个后代：被换行折叠的 task group 行（root→第 2~5 排）的连线会从前面各排卡片背后垂直穿过；同一 room 下多张纵向堆叠 task 的连线穿过第一张 task。视觉上像“上一张卡片连着下一排 task group / 上一张 task 连着下一张 task”，整棵树像一串错接的链，而非一棵树。
- **根因（对照 Sandglass `panorama/layout.ts` 的 `stack()`）**：Sandglass 的组→叶子连线是**左侧立杆**（`M x+6 stem V middle(leaf) … h`）从叶子左侧进入，不再穿过堆叠卡片；多排 task group 应采用**侧轨 + 每排横向门架**挂接，而不是每个 child 一条纵穿整棵子树的直线。现实现只对齐了“叶子纵向堆叠”，没有对齐“连线沿空隙走”。
- **修复**：新增纯函数 `aggregateVerticalRouting.ts::planAggVerticalRoutes`，纵向 containment 边按兄弟排布形态路由：
  - 单个 child：直落（偏心时一次折线）；
  - 单排同层兄弟：父卡下沿一条横向总线（母线）再落到每个 child；
  - 多排换行兄弟：父卡左缘向下→左侧立轨（位于整棵子树左侧空隙），逐排横向门架→落到该排每个 child；
  - 纵向堆叠的单 child 链（room→多个 task）：左侧立杆 + 横向短接头，从每个 child 的**左缘中点**进入，不再穿过上方已画卡片。
  - 接入 `AggregateTopology` 的 containment 边渲染；hover 命中的仍是同一条路径。布局位置（9.529 的列/排布）不变。
- **依据**：Sandglass down 模式 `src/views/projects/panorama/layout.ts` 的 `stack()` 左杆 + `root → left spine → phase` 连接；Org Chart 业界标准（Reingold–Tilford tidy tree / Buchheim；宽扇出用 2-col stack/list，parent→children 共享 bus 或中心 spine，不从卡片背后穿过）。
- **验证**：live 836 真实几何：旧实现探针抽样命中卡片内部 **747** 处（14 组“边×无关卡片”：root→换行 task group、room→第二张 task 为主）；新路由对同一批 boxes/edges 抽样 **0** 命中。新增 `aggregate-vertical-routing.test.mts` 4 例（换行兄弟、堆叠叶子、单排母线、单 child）。
- **纵向紧凑卡**：vertical 模式统一用 compact 卡（124×56，两行标题；宽于 420px 的画布上项目根例外 160 宽以保留项目名，<420 仍 124）：836 画布由 3 列×5 排 task group 变为 **5 列×3 排**，canvas scrollHeight 2872→**1842**；390 phone 保持 2 列（4306）；只放宽卡片密度，不改默认展开层级（narrow rail `<420` 的默认浅层规则不变）。
- **展开时保持适配**：vertical 下用户未手动平移/缩放前，展开节点后重做 width-fit（横向不触发，避免缩到 0.25）；修复 390 上打开项目后右列被裁切的回归（sw 339→301 ≤ 303）。

## 0.5.2-beta9.529（2026-12-21）：纵向拓扑叶子排布对照 Sandglass 修正，回退 9.528 展开限制

- **回退 9.528**：项目根仍展开完整后代（含房间/任务）；“一次展开所有后代”不是根因。
- **真根因**：`layoutVerticalRootTree` 把同层 leaf tasks（任务）横向铺开；一个 room 下两张任务卡就把 subtree 宽撑到 324px，task-group 子树随之膨胀。带 project root 的纵向总图里，15 个 task group 的子树宽超过 wrapWidth，只能一行一个，形成用户看到的超长纵向链。Sandglass 的 down 模式（`src/views/projects/panorama/layout.ts`）把 leaf 在父列内纵向堆叠，phase/group 才按可用宽度换行。
- **修复**：vertical 模式下，非 project 节点的 leaf children 纵向堆叠（每列一个任务）；非 leaf 的 task group 兄弟仍按宽度多列换行。这样 room/task-group 子树保持卡片宽度，root 下的任务组能共享行，完整展开后代仍然保留。project 节点本身继续按宽换行，保持 44 项目/大组合览网格。
- **测试**：新增 `aggregate-layout` 用例：任务组下两个 room/task 兄弟仍同一行、leaf tasks 纵向堆叠；node 378/378、tsc 通过。

## 0.5.2-beta9.528（2026-12-21，已于 9.529 回退）：首页工作流总图项目节点逐层展开，避免一次铺开整棵子树

- 工作流总图（首页 Workflow overview Drawer）里，点击项目节点现在只展开其直属任务组；不再把 15 任务组 + 15 房间 + 29 任务一次性全部展开（103 节点）。任务组展开仍会显示房间→任务链；项目页右栏原来的展开行为保持不变。
- 修复“Children: 15”与画面一次出现几十个后代不一致的问题，减少首页/团队 scope 大项目展开时的乱与卡顿。
- 新增回归断言（`topology-stability`）；无需数据/契约变更。

## 0.5.2-beta9.527（2026-12-21）：移除知识库聚合模式说明提示

- 知识库聚合模式下的 `Aggregating N scopes` / `Aggregate mode` 信息 Alert 去掉（行内聚合开关与聚合中计数仍保留；失败/部分失败告警仍保留）。
- 同步清理仅该 Alert 使用的 6 条 i18n 文案，不保留死条目。

## 0.5.2-beta9.526（2026-12-21）：右栏拓扑“无限刷新/闪卡”真根因修复（滚动条反馈环 + 父级 render 重建）

- **复现与根因**：headed Chromium（经典 15px 滚动条）、1920×1200、项目右栏宽 640 时，右栏拓扑以约 16ms 周期无限震荡：`compactChrome` 由实测 `canvasBox.w < 620` 决定；显示说明/图例行使滚动区内容增高 → 出现滚动条，把可用宽度从 624 压到 609 → 触发 compact 隐藏说明行 → 滚动条消失、宽度回到 624 …… 形成 ResizeObserver↔滚动条反馈环。6s 内 ResizeObserver 回调 375 次、拓扑子树 DOM mutation 5444 次，用户看到“一直无限刷新/闪卡/CPU 爆”。headless Chromium 默认 overlay 滚动条（宽 0），所以 9.525 的 idle 探测看不到。
- **修复**：项目页右栏工作流滚动容器常驻 `scrollbar-gutter: stable`（滚动条显隐不再改变画布宽度）；`AggregateTopology` 的 `orgGroups`/`projectOrder` 默认改为模块级空数组（原解构里的 `= []` 每次父级 render 都新建数组，使 nodes/layout 全部 memo 失效）；`useGraphViewport` 返回 memo 化 viewport、稳定 `hasUserMoved`/`resetUserMoved`，`applyViewport` 对相同 zoom/pan 直接 no-op，fit layout effect 不再依赖每轮新建的 viewport 对象；ResizeObserver 的 `setCanvasBox` 尺寸不变复用旧对象；团队 scope 的 teamEvents/topologyOrder 用 useMemo 钉住。
- **顺带**：service task 拉取失败清空内容签名，下一次相同成功响应不再被误吞；流光动画只在悬停边下声明（静止图 0 个 topo-edge-flow Animation），`html[data-wb-fx="off"]` 下卡片过渡/入场动画/流光全停。
- **验证**：tsc/build；node 377/377（含新增 `topology-stability` 5 测试）；topology 9/9；default 8/8；merge 13+12+2；a11y 36/36；i18n DICT 4565/缺0/重0。live L1/L2 instances 均 `0.5.2-beta9.526`：L1 instance 15 根→展开 59 节点（15 房间/29 任务/14 依赖），L2 instance 13→52；headed Chromium 1920×1200 + rail 638/640：修复前 canvas 609↔624 每 ~16ms 振荡、6s 375 RO/5444 拓扑 DOM mutation，修复后 canvas 稳定 607/609、0 RO；60s idle 拓扑子树 0 DOM mutation、raf=0、ro=0、0 流光 Animation；仅悬停边 1 条流光，移开即停；collapse/expand 59↔56↔59、L2 instance 房间跳转 200 并返回，0 pageerror。证据 `internal notes`。

## 0.5.2-beta9.525（2026-12-20）：项目页恢复房间层 + 真实任务依赖边 + 修右栏持续流光刷新

- **纠正 9.522 的两个过度收窄**：项目页是 `rootless` 仅指“不画最顶部项目节点”，不是隐藏房间层。项目页 project 已恢复房间层（`hideProject` only），链路为任务组→房间→任务；任务组卡的子项数仍按真实任务数计（不因多出房间层变成“1 task”）。顶部项目节点仍不画。
- **真实任务依赖边**：Aggregate 数据模型读取 `main_task_id`（执行→主任务）与 `depends_on`，在任务卡可见时画任务→任务依赖；任务被折叠时映射到最近可见的任务组/房间并按两端去重，跨组依赖不会消失。依赖为蓝色虚线箭头（与灰色包含线区分），图例/说明/选中卡“依赖: n”同步；这是叠加在包含链路上的真实边，现在图同时显示任务状态、房间/任务结构、任务依赖。
- **右栏“无限刷新/卡爆”根因与修复**：9.522 (e642404) 移除了 `TopologyFlow` 的暂停墙，改成所有 running 边一直动画；鼠标停在画布/房间层上时右栏持续重绘，CPU 飙升。现恢复“默认 paused、仅悬停那条边才播流光”，单 glint（10/90）并降低重绘；不再有整张图持续流光。另对 36s workflow 轮询返回的相同 service task 行做内容签名去重，避免同数据重建/重 fit 右栏图；本机 40s 空跑无请求回环、无 DOM mutation。
- **房间名称**：group room label 优先用 `projectRooms` 权威 title / room cache 名称并去 `TASK:/PROJECT:/任务：/项目：` 前缀；不再把 source room_name 当成 group room 标签。
- 验证：tsc/build；node 372/372；topology 9/9；default 8/8；merge 13+12+2；a11y 36/36；i18n DICT 4565/缺0/重0；L1 instance T11 展开：18 节点、1 room、2 tasks、1 dep arrow（main→exec）、flow animation paused；L2 instance 9.525 smoke。

## 0.5.2-beta9.524（2026-12-20）：左栏展开 DB 子项目/任务名 + 任务房去 TASK 前缀/自动换行

- 左栏项目箭头：现在展开 `work.project_nodes`（**DB 子项目**，`GET /projects/{id}/nodes`）+ 任务；任务按 `main_task_id` 分组缩进，主/子任务都显示人类标题。不再显示 `task-xxx` / 长 ULID；无标题回退“未命名任务”。箭头对所有项目可见；DB 子项目空时仍显示任务/空态。子项目节点行只显示名称（tooltip 也用名称）。
- 第二栏任务群 / 项目概览房间区：任务房优先显示任务标题，去掉 `TASK:`/`任务：`、`PROJECT:`/`项目：` 和尾部短任务 id；任务名**自动换行**（不再单行省略）。归属行只显示项目标题，不再显示 team ULID；任务巡检 Drawer 的 Room 名同口径清理。`ProjectRoomsColumn`、`ProjectOverview`、`TaskInspectionDrawer` 共用 `lib/projectRooms.ts` 的 `roomDisplayName`。
- 显式记录（未实现）：**项目分组/归档/置顶/组内顺序仍是 localStorage**，AgentTeams DB 没有 project_groups 表/API。已写入 `TODO.md` 与 `方案与设计/AgentTeams/1.2.6-1.2.9+/17-产品线/工作台-项目分组DB化缺口-20261220.md`；本轮不改 service/controller。左侧自定义分组 UI 暂保留，但不能声称 DB 级/跨设备。
- 测试：新增 `roomDisplayName`（task 标题优先、TASK/全角前缀、短 id 清理、PROJECT 前缀）与 `taskDisplayTitle`（标题=ID 不显示）单测；node 370。L1 instance live：可创建临时 DB 子项目→左栏展开显示名称→删除后恢复 nodes=[]；项目页无可见 `TASK:` 前缀；任务名在 160px/422px 宽度下分别换行（54px/36px 高）；无 pageerror。L2 instance smoke 9.524。

## 0.5.2-beta9.523（2026-12-20）：共享卡片/共享详情重构 + 多尺寸/触屏密度 + 任务阅读层

- 拓扑架构：抽出纯数据模型 `aggregateModel.ts`（`buildAggTree`，房间名由调用方传入，可纯测试）和共享 `AggregateNodeCard`；Home/团队/项目页只保留 **一套 Aggregate 拓扑、一套卡片、一套详情**。删除已无消费者的 `topologyModel.ts`/`DagTopo.tsx`、内联 `NodeDetailPanel` 及对应死测试；`nodeWorkflowDetail` 收敛为任务产物投影。
- 卡片信息：compact（<420px，304 右栏）为 124×56 两行标题卡；regular 为 48px 单行卡。卡片只保留“类型图标 + 标题 + 状态词 + 子项数/执行者”，去掉状态圆点重复、原始 ID、kind 文本堆叠；主任务/子任务由 `taskKind` 推断并用 `↳` 前缀与 `Main task/Subtask` 区分。状态统一走 `statusMeta`（planned/prepared/assigned/in_progress/submitted/revision/completed/cancelled 等同一词表与色）。子项数带单位，窄栏在展开箭头旁显示数字。
- 画布尺寸：compact 边距 8、根间距 8、卡片 56、fit padding 4，304px 右栏 15 个任务组两块列在 **100%** 显示（此前 78%）；两行标题可读。触屏设备最低 fit 95%，避免大总览把卡片缩到 44px 以下；粗指针缩放/Fit/弹窗按钮最小 44px，触屏隐藏无意义的 Wheel/Trackpad 切换。鼠标滚轮缩放、触控板平移、触控单指平移/双指捏合均保留；DPR 2 下图元/文本仍按 CSS px 清晰绘制。
- 任务详情：项目页任务“任务巡检”及双击任务卡统一打开全站 `TaskInspectionDrawer`（460px，小屏 100vw）；删除项目页内联 NodeDetailPanel。标题改为任务标题，状态/类型/执行者/房间/上级任务人类可读；摘要与规格用 Markdown 渲染并去重；任务历史翻译状态/动作/执行者；依赖显示任务标题；任务 ID、房间 ID、项目 ID、tracing 过滤提示移入“技术信息”折叠区；保留“在产物中打开”、任务文件、任务 trace、运行时/评审/取消等能力。
- Aggregate 双击节点概览不再抓取/铺陈原始项目/任务事件与 projectId/roomId；保留摘要、子节点、打开项目/群/任务巡检入口。项目页转换事件折叠并翻译状态与动作。
- 参考核对：React Flow（自定义节点/键盘/工具栏）、AntV G6（CollapseExpand/AutoAdaptLabel）、n8n（节点详情与键盘）、Langflow/Figma（渐进披露、移动端手势）、Sandglass（阶段全景）、SC Dashboard/RepositoryGraph；UI/UX 使用 Anthropic frontend-design + UI/UX Pro Max 检查口径。
- 验证：tsc/build；node 367/367；topology 9/9；default 8/8；service merge 13/13；room attribution 12/12；project workflow merge 2/2；a11y 36/36；i18n DICT 4554 缺0重0。L1 instance 304 右栏：15 个任务组根、0 项目节点、100% 两列、卡片 124×56；触屏（DPR2）粗指针、44px 控件、单指平移与双指捏合验证；L2 instance smoke 9.523。证据 `internal notes`。

## 0.5.2-beta9.522（2026-12-20）：项目页复用首页拓扑（去项目根）+ 左栏纯列表 + 流/边修复

- 项目页右栏改回**与首页同一套 `AggregateTopology`**，选中项目传 `hideProject + hideRooms`：顶层直接是任务组卡，点任务组展开任务；项目名只留在面板头，图里不再重复项目根。仍保留同一套缩放/适配/平移、节点 hover、任务巡检与详情；Expand 后是同一张图的大窗口，不再有另画的项目 DAG 网格。删除实验性的 `ProjectTaskDag` 模型/组件/测试。房间层沿用项目页既有 `hideRooms` 口径，不额外增加一层。
- 删除已无消费者的 `TopologyView`、`topologyFocusLayout`、`topologyStatusGlyph` 和 zoom-only 辅助（约 2.4k 行）；9.521 的窄栏焦点卡路径随之退役，不再与首页维护两套项目页图。
- 左栏只做项目列表：移除 List/Graph 切换、Graph 缩略图与全屏项目关系图；恢复组头、可见排序（Recent/Name/Custom）、Filters、＋新建分组；拖拽常开并在开始拖动时自动切到自定义排序，保留拖拽抓手、落点线、`aria-expanded` 与空搜索文案。
- 窄栏 compact 根节点间距 12（304px 可放两列任务组卡）；首页/团队/项目三处共用 AggregateTopology 的 flow、zoom、`layoutAggTree`。流光恢复多段连续虚线、取消 hover 暂停；halo/边宽按屏幕恒定，hover/离开立即更新。
- 参考核对：SC `dashboard-modules` 的 ProjectDagSvg/RepositoryGraph、**Sandglass**（阶段全景：项目作为外框、顶层是阶段卡、展开/折叠与 zoom/fit；项目关系图另做追查）、UI/UX Pro Max 与 Anthropic frontend-design 检查口径。用户明确选择“首页拓扑去掉顶层”，不再采用自绘簇状 DAG。
- 验证：tsc/build；node 361/361、topology 22/22、default 8/8、a11y 36/36、i18n DICT 4533/缺0/重0；L1 instance（L1）1440：15 张任务组根卡、无 project 节点、两列，点组后 16 节点，Task inspection 打开详情；Expand 大窗保持同图；L2 instance（L2）页面 9.522、13 张任务组根卡、无 project 节点；两机 pageerror 0。左栏无 Graph，组头/排序/筛选/新建分组/拖拽可用。证据 `internal notes`。

## 0.5.2-beta9.521（2026-12-20）：窄栏焦点卡片 + 去全屏抽屉 + 动效性能

- 窄栏缩放恢复语义扩展：`containerW < 560` 且 zoom 过点→卡阈值时，仅焦点节点在原位展开为 160×80 焦点卡片，其他节点保持点阵；不再全量排成一列。焦点卡片中心沿用节点中心缩放焦点，滚轮在 153%→187% 仍锁定同一节点；点击 Expand 后进入全量卡片大窗口。
- 删除 Task DAG 的 Full screen 按钮/第二层 Drawer（Expand 已是工作流派生的大窗口）；展开后不再有嵌套抽屉。全屏项目关系图（左侧项目 Graph 视图）保留。
- 动效性能：去掉节点 pulse 的无限 box-shadow 动画，改静态 accent 光晕；连线流光改为单条 glint，仅 canvas hover/focus 时播放，`console_effects=off`/减少动态时停播。项目页 4s 主线程 TaskDuration 采样 0.578s→0.124s（约 -79%，含宿主 RunningGlow），不再每帧重绘大范围阴影。
- a11y：Manage→Worker 的 RuntimeHandoff Select、工作流总图的 org/status/sort Segmented 与分组 Select 补可访问名称；a11y 静态门 36/36。
- 验证：tsc/build、a11y 36/36、node 371/371、topology 21/21、default 8/8、i18n 缺0重0；L1 instance 1440/1024/390 与 L2 instance 1440 回归 pageerror 0；Expand 后 full-screen 按钮 0；焦点卡片存在时其余节点仍为 dots。
## 0.5.2-beta9.520（2026-12-20）：窄栏不再卡片重排 + 卡片布局防退化

- 复现：304px 右栏放大到 187% 后进入全量卡片布局，29 个节点 `x` 全为 1083、`y` 一路到 1263——就是一列卡片。根因是 `layoutGraph` 用容器宽度算卡片 wrap，304px 只够 1 张 172px 卡，所有层都退化成单列。
- 修复：窄画布（`containerW < 560`）不再进入卡片层，保持密集点阵；卡片详情走全屏或节点浮层。宽画布/全屏卡片布局强制至少 2 个 cross slot（172×80 卡至少 2 列/2 行），避免短高画布退化成一横线。
- 性能：304px 右栏不再发生 30 节点全量卡片重排和边 morph；全屏继续按焦点 BFS 波次重排。节点中心缩放焦点、目标布局同焦点、顶栏稳定、可见盒路由、3.6px 屏幕恒定箭头保持不变。
- 验证：node 371/371、topology 21/21、default 8/8、service-merge 22/22、project-merge 2/2、a11y 35/35、i18n 4528/3659 缺0重0、tsc/build；1440 rail 放大到 187% 仍 `dot`、uniqueX 9/uniqueY 7、非直线；全屏 1277×740 card uniqueX 9/uniqueY 7；0 pageerror。
- 未做：窄栏卡片焦点查看（当前用全屏/浮层）；边过渡仍逐帧 DOM 重算；无 `workflow_edges`/subproject 外键。

## 0.5.2-beta9.519（2026-12-20）：节点聚焦缩放 + 焦点重排波次

- 焦点缩放统一为对象语义：滚轮/捏合中点落在节点上时，**以该节点中心为缩放枢轴**；锁住焦点节点直到手势移开/超时，圆点缩小也不切到邻点；空画布才用原始指针/中点。这样指针在节点边缘缩放时，节点中心不再先漂再停。
- 连续缩放实测（1440×900 全屏，指针对节点偏心 0.25/0.75）：z .482→.6028→.7535→.9419 跨语义切换，节点中心累计漂移 **<0.01px**（实测 0.0074px）；反向 z .64→.8→.64→.512 漂移 **<0.01px**（实测 0.004px）；指针屏幕位置固定。
- 语义切换镜头 pan 不变，聚焦节点中心展开；其他节点按图距离 BFS 分组起跳：焦点 0ms、邻接 144ms、再外圈 168/192/216ms；卡片内容再用 +240ms。全部可见节点参与重排（默认 30；Executor 开 32），受视图裁切的节点也在 CSS 动画但不可见。
- 顶栏稳定 / 可见盒路由 / 屏幕恒定 3.6px 依赖箭头 / 边碰撞 0 / 共用画布壳和焦点几何沿用 9.518。
- 验证：node 370/370、topology 21/21、default 8/8、service-merge 22/22、project-merge 2/2、a11y 35/35、i18n 4528/3659 缺0重0、tsc/build；1440 rail/全屏 0 pageerror。
- 未做：边过渡仍逐帧 DOM 重算；没有按视口裁剪节点；`workflow_edges=0` 与 task↔subproject 外键仍是数据线缺口。

## 0.5.2-beta9.518（2026-12-20）：焦点对象中心 / 顶栏稳定 / 可见盒路由 / 拓扑画布壳复用

- 焦点语义缩放改为**对象中心**：连续滚轮/捏合期间指针世界位置保持（实测 <0.001px），语义切换不移动镜头，焦点节点中心保持并原位展开；真实指针/捏合 source 优先于远处选中节点。否定“按指针局部比例平移卡片”的方案（172px 卡、指针 f≈0.3 会让卡片中心侧跳约 40px，造成人眼失焦）。
- 焦点先展开：焦点节点几何 0ms / 内容 70ms，其他节点几何 140ms / 内容 380ms，620ms 收尾；边逐帧跟随实际 DOM 盒，节点 refs 只收集一次；`prefers-reduced-motion` 走最终路径。
- 右栏顶栏稳定：Executor 开关从顶栏移入画布工具条，304px rail dot/card 顶栏均 60px、画布 top 不变；不再因为切卡多换一行而整体下移约 30px。
- 路由改用可见节点盒：compact 24px 圆点（与 30px 槽分离）、card 172×80；最终路径与过渡路径同源（compactInset 0），避免过渡结束再跳 3px。依赖箭头 marker 4.5→屏幕恒定约 3.6px；执行/归属无箭头；1440 rail dot/card 边节点碰撞采样 0 hits。
- 复用：新增 `TopologyCanvasSurface`（Aggregate/TopologyView 共用画布壳）与 `topologyFocusLayout`（纯焦点几何）；继续共享 viewport/selection/popover/routing/flow/zoom bar。拓扑模型仍分开（包含树 vs 依赖 DAG）。
- 全链路语义测试：新增 project chain 2 条（project 只连依赖根；depends 链；executor opt-in；room 是属性不造节点）。
- 验收：node 369/369、default 8/8、topology 21/21、service-merge 22/22、project-merge 2/2、a11y 35/35、i18n 4528/3659 缺0重0、tsc/build；1440 rail 与 1277×740 全屏 0 pageerror。
- 未做：边过渡仍逐帧 DOM 重算（非纯几何 morph）；`workflow_edges=0` 与 task↔subproject 外键缺口仍属数据线。

## 0.5.2-beta9.517（2026-12-20）：消息渲染去噪声（progress-only / 短 reasoning）+ 打开置底验收

- Matrix 执行状态帧不再渲染成消息：识别 `org.agentteams.progress_only=true`（以及带 `com.agentteams.execution` 的 running/failed/completed/stopped… `m.notice` 帧），在正文渲染与未读计数中吸收；任务房的 8 条裸 `running`/`failed` 行消失，只保留有语义的失败说明/最终消息。
- worker 短 `m.notice` 推理帧（<200 字符）：当同 turn 已有工具调用/长思考时并入过程条，不再以 italic 独立行刷屏；纯文本 turn 的短 notice 仍保留。
- 新增 `ChatMessage.progressOnly` 归一化字段与 `splitTurn` 过滤；新增 chat-render2 vitest 4 条（progress-only 不入 answers、短 notice 在有/无工具 turn 的差异、progress-only 不误判思考），chat-render2 28/28、node 365/365。
- 打开自动置底多入口验收：项目群、任务房（切房）、Inbox、刷新恢复持久化房间均 gap=0；真实 wheel 上翻后仍可停止跟随并回到最新。
- 未做：纯 `m.text` 中间叙述仍按真实消息显示（未伪装成 thinking）；执行状态未额外做成 turn 状态标签。

## 0.5.2-beta9.516（2026-12-20）：群聊消息/置底 + 点→卡边跟随 + 拓扑复用 + 启动向导

- 群聊消息：群房间每条消息显示紧凑头像（1:1 保持 Element 式合并）；头像复用 28px gutter，不增加行高；sender 稳定配色；消息/卡片最大宽 `min(82%,760px)` 防 1920 过长行。
- 置底：修复 `vwinMetaRef` 先写后判断导致换房双 rAF 永不触发；批量追加按条计未读；平滑置底 1.6s 超时强制 instant 落底；ResizeObserver 只观察旧子节点 → 增加 MutationObserver 接管 task 事件卡/日期条等后插入子节点；只有真实用户滚轮/触摸/滚动条/键盘才取消 following，布局锚定和程序化滚动不再误判上翻；搜索/引用跳转显式 releaseFollowing；新增 `chatNewMessages` 纯逻辑+4 测试。
- 点→卡：节点 CSS 过渡期间每帧读真实 DOM 盒，重算边路径/障碍，边端点和障碍跟随节点；箭头 marker 5.5→4.5；边默认透明度分级（依赖 .74 / 执行 .68 / 归属 .42）。
- 复用：新增 `TopologyZoomBar` 共享组件，首页 Aggregate 与项目 TopologyView 共用 −/%/+/适应/重置；现有共享视口、选择、边绘制、流光、弹窗、避障继续保留。
- 项目启动：新建任务向导改为「当前步骤标题 + 三段进度 + n/3」（替换手机上占半屏的竖向 Steps，也避免长标签截断）；校验错误点击下一步后才出现；模式卡 `minmax(160px,1fr)` 自适应并排且文案去掉 room_id 细节；Modal 内容限高滚动、footer 常驻；入口列表 `min(220px,32vh)`。
- 全屏 DAG：全屏抽屉内画布用视口高度起步（`min(760, innerHeight-160)`），直接以卡片模式起步避免首量宽度后 dot→card 再 fit 到小图；右栏仍记忆用户拖拽高度。
- 未做：点→卡边路径仍是逐帧重算（非路径字符串 morph）；DAG 全局 barycenter/crossing minimization 仍未做。

## 0.5.2-beta9.515（2026-12-20）：极窄项目列细节 + 隐藏动效收尾

- 项目列 `<250px` 时隐藏项目计数、`<320px` 时筛选按钮收成 `⋯` 图标，避免极窄列出现“F…”截断；标题/List-Graph/筛选入口仍保留。
- 点/卡切换降低动效：点内字形用 `.topo-node-glyph` 单独淡出；`prefers-reduced-motion` 同时关闭节点几何、内容、字形过渡与 pulse。
- 验收默认 30 节点/29 边、Executor 开关 32/58；点→卡切换锚点实测 1.1px 内；Aggregate 树线中性化+总线；composer 单容器。

## 0.5.2-beta9.514（2026-12-20）：项目列表按列宽收工具栏

- 项目列表工具栏改为按**项目列自身宽度**决策：`<420px` 使用紧凑 Filters 菜单（团队/排序/归档/分组/新建分组）；桌面双列、平板 1024、窄窗不再把筛选控件挤出列。
- 保留项目列表 List/Graph、Filters 菜单和搜索；桌面宽列仍可展开完整控件。
- 回归：构建/类型/i18n；1024/768/1440 无横向溢出。

## 0.5.2-beta9.513（2026-12-20）：Aggregate 树线中性化 + 总线 + 底部让位修正

- Aggregate 包含树：边不再按子节点状态染成彩虹色/虚线；统一中性“包含”结构线，只有运行中流线保留状态色；同一父节点的子边共享总线再分叉（tree bus）；图例改为包含 / 执行中流光 / 节点左条=状态。
- 底部：快捷条 44+safe 让位只在主容器真正吃满视口时启用；直接嵌入宿主页、主容器在快捷条上方结束时不再留 44px 空白。手机群聊 composer 到底栏间距从约 60px 降到约 16–20px。
- 测试：`project-workspace-layout.test.mts`（768 单窗、1024/1280 聊天最小宽、1440 四栏、超大侧栏退让）与 `topology-edge-ports.test.mts`（端口分离/lane/纵向端口）。

## 0.5.2-beta9.512（2026-12-20）：点→卡几何过渡 + 连线降噪

- 语义切换：点/卡共用同一 DOM 节点，left/top/width/height/border-radius/border/background/box-shadow 260ms 几何过渡；点内状态字形淡出，卡片信息延迟 70ms 淡入；去掉整图 scale(0.94) 闪动。
- 失焦修复：语义切换锚点优先选中/悬停，其次最近 900ms 的真实滚轮/捏合锚点，最后才回退画布中心；`useGraphViewport` 记录缩放锚点。
- 连线：执行者节点默认隐藏（任务卡显示“执行者 · name”），header 可明确打开；图例改为依赖/执行/归属显隐按钮；多边节点独立端口，lane 3→7 档；保留箭头/线型/类型区分。
- Web 适配：项目页内容驱动布局（聊天最小 560），768–1023 单窗，1024 聊天≥560，1440 四栏仅当左+右+聊天最小宽满足；底部安全区占位按 44px+safe-area。
- 群聊 composer：一个圆角容器，@ 改为工具按钮；去掉常驻 @标签/空操作行/群聊上下文环；短 placeholder，发送图标按钮。

## 0.5.2-beta9.511（2026-12-20）：Web 内容驱动布局 + 群聊 composer 重构

- 项目页聊天最小宽 560；左栏默认 460 可收窄；右栏并排需满足最小聊天宽，否则 Drawer；1024 以下单窗。
- 群聊 composer 初版重构（永久 @标签改按钮、单容器、图标发送、短 placeholder）；i18n 新增“输入消息”。

## 0.5.2-beta9.510（2026-12-20）：手机项目筛选收进 ⋯、底栏短标签

- 项目列表手机：团队/排序/归档/分组/新建分组收进一个筛选菜单；第一行只留标题 + 列表/图 + 筛选，去掉横向溢出截断；桌面筛选不变。
- 底部快捷条「接入/纳管」手机显示短标签「接入」，避免英文底栏换行。

## 0.5.2-beta9.509（2026-12-20）：手机 composer 收紧

- 手机隐藏常驻 @成员标签（输入 @ 仍触发候选；侧栏成员仍可点击）；语音/引用按钮内联输入行，去掉空的操作行；隐藏手机上下文圆环。
- 手机默认隐藏工具调用（⋯ 菜单可显示）；房间头返回图标化、标题两行截断；活动轨只留项目/状态/任务计数。

## 0.5.2-beta9.508（2026-12-20）：手机房间头/活动轨/默认隐藏工具

- 手机房间 compact header 返回改图标、房间名最多两行；活动轨只留项目/状态/任务进度，隐藏任务 chip；手机默认隐藏工具调用（⋯ 菜单可恢复）。
- 项目房间行单行化：隐藏重复团队归属、标签缩小；输入区短 placeholder 保持。
- 对应 9.507 的手机项目概览/导航压缩。

## 0.5.2-beta9.507（2026-12-20）：手机 UI 空间/信息层级首轮

- 手机（≤600）隐藏顶部重复五标签（底部快捷条为唯一一级导航），项目右栏按钮移到 Workbench header。
- 手机隐藏账户昵称；待处理横幅压成单行（不再展开四类明细）。
- 项目概览：手机隐藏文字型成员/历史按钮改为 ⋯ 菜单；元信息 5 卡压成两列紧凑键值；房间行减 padding、隐藏项目标题重复归属，只留团队；行高降低。
- 房间头：手机返回/项目文件/搜索/发起任务改图标/短文案；隐藏隐藏工具开关、成员头像条、runtime tag；成员数仍可点。
- 房间任务事件卡：去掉 0s 文案；优先显示任务标题（无标题才用摘要/taskId）；手机缩小 padding/font。
- 输入框手机短 placeholder（避免 4 行）；项目列表筛选行手机横向单行滚动。

## 0.5.2-beta9.506（2026-12-20）：点阵 glyph 纯模块

- `dotStatusGlyph` 从 topologyModel 拆到 `topologyStatusGlyph.ts`，node 单测不拉 i18n 依赖；行为不变。

## 0.5.2-beta9.505（2026-12-20）：锚点可见性守卫生

- 选中点已滑出画布时改为锚画布中心最近节点，避免把焦点锁在屏幕外。

## 0.5.2-beta9.504（2026-12-20）：锚点取上一次实际可见快照

- 模式切换以最后已绘制布局/视口为锚，保留选中的点在缩放前一刻的屏幕位置；不改布局/数据语义。

## 0.5.2-beta9.503（2026-12-20）：焦点锚定缩放过渡 + 点阵状态字形

- 点阵↔卡片切换不再 opacity 渐隐：记录选中/悬停/画布中心节点，切后调整 pan 保持焦点屏幕位置，新布局以该点做 0.94→1 的 170ms 缩放落位。
- 点阵任务点增加状态字形（✓/▶/!/×/⊘/↻），颜色+形状+字形三重编码；不塞文字。
- 新增 viewport `setViewport`；保留 9.502 共享视口/毛玻璃。

## 0.5.2-beta9.502（2026-12-20）：更明显的毛玻璃 + 共享视口策略

- 节点弹窗 glass 加强：渐变 surface 78%→62%、backdrop-filter blur(24px) saturate(1.55)、1px 高光边框与内高光/阴影。
- 方向/缩放 detail 阈值提炼为 `topologyViewport.ts` 纯函数；Aggregate/TopologyView 共用方向判定（Aggregate 保留 720 最小宽）并新增单测。
- 不改数据/路由语义。

## 0.5.2-beta9.501（2026-12-20）：stale edge hover 守卫

- zoom 切模式使 executor 边消失时，旧 hover id 不再压暗全部边。

## 0.5.2-beta9.500（2026-12-20）：语义缩放收尾

- 点阵/卡片按容器尺寸 + zoom 滞回；方向按画布比例独立决定；detail/orientation 变化使用 180ms 淡入。
- 该版本包含 9.499 的边 hover、compact 箭头贴点、fit identity 稳定化。

## 0.5.2-beta9.499（2026-12-20）：缩放语义节点/边 hover/compact 箭头贴点

- 点阵↔卡片不再等于纵向↔横向：方向由画布比例决定；点阵/卡片由容器尺寸 + zoom 滞回阈值决定（180ms 淡入），并保持 fit 不因 detail 切换回弹。
- compact 边端点到 24px 圆点边界（源 3px inset、目标 2px gap），修复箭头悬空；卡片保持 7px。
- 项目/首页边加透明命中区，鼠标 hover 边时加粗/高亮并压暗其他边；触屏不触发 hover。
- 新增共享 `TopologyEdge` 命中路径与 `data-topo-edge=hit`。

## 0.5.2-beta9.498（2026-12-20）：共享边可观测性

- TopologyEdgePath 输出 `data-topo-edge=line|halo`，回归可直接选取基础边采样；视觉不变。

## 0.5.2-beta9.497（2026-12-20）：归属边可读性

- belongs 归属虚线由 border 提升为 textSecondary（图例同步），在 304/390 紧凑视图下仍可辨，不抢依赖/执行边。

## 0.5.2-beta9.496（2026-12-20）：共享边绘制组件 + 交叉断桥底衬

- 新增 workflowboard/TopologyEdgePath：项目/首页统一边路径绘制；画布底色细底衬为实线交叉提供断桥间隙，提升可读性。
- 依赖/执行/归属三型仍由颜色、线宽、虚线区分；不改路由/选择语义。

## 0.5.2-beta9.495（2026-12-20）：拓扑连线/箭头收敛 + 毛玻璃节点弹窗

- 修复 SVG marker 默认 markerUnits=strokeWidth 导致箭头被线宽放大：依赖箭头改为 userSpaceOnUse 5.5px 小箭头、refX=8 贴合端点。
- 执行边与首页包含边不再挂箭头，靠色/线宽/虚线/车道区分；项目边按 belongs/executes/depends 分车道，减少打架。
- 节点弹窗改为毛玻璃：共享 TopologyPopover 使用半透明 surface + backdrop-filter blur，内容容器透明；项目/首页共用。
- 不改数据/路由/选择语义。

## 0.5.2-beta9.494（2026-12-20）：真实任务依赖读路径（depends_on）

- service `/internal/v1/tasks?include_depends=1` 批量读 `task_dependencies`，taskView 增加 `depends_on`；不传参数时零额外查询、既有调用不变。
- Workbench ServiceTaskRow/TaskDetail/fetch/merge 透传 `depends_on`；面板请求带 `include_depends=1`；真实依赖可由项目 DAG 消费。
- 不改变调度/写入语义；live 数据仍无依赖行时保持派生 main_task_id DAG。

## 0.5.2-beta9.493（2026-12-20）：React #310 防回归门

- 新增 `tests/topology-hook-order.test.mts`：静态检查 TopologyView/AggregateTopology 所有 hooks 均位于 early return 之前；空态→有数据 hook 顺序回归将直接失败。
- TopologyView/Aggregate 空态分支加 hook-order guard 注释；运行时语义不变。

## 0.5.2-beta9.492（2026-12-20）：修复 React #310（TopologyView hook 顺序）

- 空态/单项目空态 early return 下移到 posById/orderedEdges/routedEdges 等 hooks 之后，保证空项目→有任务时 hook 数量恒定；修复 9.490/9.491 引入的 “Rendered more hooks than during the previous render”。
- 不改布局/路由/弹窗/流光语义。

## 0.5.2-beta9.491（2026-12-20）：TopologyFlow 记忆化

- `TopologyFlow` 改为 `React.memo`：未变化的活跃边不再随无关 hover/selection 重渲染；与 9.490 的 layout 级路由缓存配套。

## 0.5.2-beta9.490（2026-12-20）：拓扑热路径缓存 + 屎山清理

- 性能：TopologyView 的 posById/orderedEdges/routedEdges 按 layout memo；Aggregate 的 routedEdges 按 layout memo。hover/选中/弹窗动画不再重算全部避障路由和路径字符串。
- 清理：移除无用 `agg-glow` SVG filter；修正 WorkbenchPage 的 AggregateTreeList 漂移注释；修正 Aggregate“画布下方详情”旧注释。
- 布局/避障/圆角/多粒子/弹窗语义不变。

## 0.5.2-beta9.489（2026-12-20）：Aggregate 接入共享避障路由

- `topologyRouting` 支持每节点可变宽高；`AggregateTopology` 包含树边改用同一套圆角/避障/外侧 gutter 路由，fit bounds 加 pad；Aggregate 不再使用独立的 verticalPath/orthPath。
- 首页和项目页共享 viewport/selection/popover/flow/rounded-obstacle routing；包含树与 Task DAG 语义仍分开。

## 0.5.2-beta9.488（2026-12-20）：compact 点触屏命中区

- compact 圆点增加 `topo-dot`；`pointer: coarse` 下用伪元素把 24px 视觉点扩成 touch hit area（约 56px 世界坐标），不改变鼠标/触摸板视觉与布局。
- 手机/平板上的节点选择、弹窗、背景取消复用同一 selection/popover 逻辑。

## 0.5.2-beta9.487（2026-12-20）：横向卡片外侧 gutter 避障

- 横向卡片 DAG 的内部通道可能被多列节点占满；避障 router 增加布局外侧 gutter，并同步扩大 fit bounds，保证绕行边不被裁切。
- 项目 DAG 在 304/640 均优先走节点间空隙；无空隙才绕外侧。

## 0.5.2-beta9.486（2026-12-20）：DAG 交错列 gutter 避障修正

- 修复 layout 行块中心对齐造成的交错列：避障候选 gutter 改为按当前边的 y/x 范围筛节点，不再要求全局列对齐；live 边从 4 点直连变为 6 点绕行。
- 保留共享 `TopologyFlow`/`TopologyPopover`/selection hook；Aggregate 首页复用同一交互与多粒子流光。

## 0.5.2-beta9.485（2026-12-20）：拓扑交互原语模块化 + 避障路由 + 弹窗动画 + 多粒子流光

- 新增共享原语：`useTopologySelection`（选择/反向关闭动画）、`TopologyPopover`（锚定浮层 + scale 进出场）、`topologyPopover`（统一定位）、`TopologyFlow`（多粒子流光 + halo）；`TopologyView` 与首页 `AggregateTopology` 接入，不合并两者不同语义模型。
- 项目 DAG 连线增加节点避障路由（`topologyRouting`）：直连穿过节点时走列/行 gutter；圆角折线、车道偏移、箭头保留。
- 流光改为 2/8 dash、pathLength=100（10 个连续粒子）；不再单粒追光。
- 节点点击弹出锚定画布内的详细信息浮层，缩放从节点位置进出；空白、Esc、关闭按钮、再次点击均触发反向动画；拖拽不误清选择。首页 Aggregate 同步改为画布浮层，移除底部选中条。
- 共享 `TopologyFlow` 替换 Aggregate 原单 comet 流光。

## 0.5.2-beta9.484（2026-12-20）：节点卡低价值信息下移

- 节点卡只显示有标题的房间；完整 room ID / task ID / 完整 MXID 放详情和 tooltip。无执行者的 task 卡片 meta 显示短 ID（10 字符），有执行者时显示短执行者名。
- 详情卡补房间信息（roomTitle 或 room 本地名，title 保留完整 room ID）。

## 0.5.2-beta9.483（2026-12-20）：节点卡执行者短名

- 节点卡/详情里的执行者与 executor 节点显示 MXID 本地短名（如 mobiledev-lead），完整 MXID 保留在 tooltip/节点标题；避免长 ID 截断。

## 0.5.2-beta9.482（2026-12-20）：Task DAG 节点信息 / 空白取消选择 / 流光增强

- 节点卡信息重排：kind + 本地化状态、标题、compact 显示执行者；task ID 移入 tooltip/详情；project 计数/房间保留；状态标签统一中文（计划/已分配/执行中/进行中/完成/失败/阻塞/已取消）。
- compact 点按 kind 区分形状（project 方形、task 圆形、executor 方形）；详情卡保留 task ID、assignedTo、所属/包含。
- 画布空白点击 / Esc / 再次点击节点均清除选择，并关闭项目页内联 NodeDetailPanel；拖动画布不触发。
- 活跃路径流光增加蓝色/主题色 halo（9px、0.12 opacity）与更清晰 2.4px 移动光段；渲染顺序 belongs→executes→depends。

## 0.5.2-beta9.481（2026-12-20）：compact DAG 入口流光

- compact 隐藏 executor 后补项目入口→运行中根任务的 belongs 流光（蓝色 overlay，底边仍为归属虚线）；默认 304 重新有 1 条活跃路径流光。

## 0.5.2-beta9.480（2026-12-20）：Task DAG 圆角折线 + 分轨 + compact 去噪

- 项目 DAG 连线改圆角正交折线（rank 12/8，电路板风格），按边型/序号做小车道偏移，减少平行线重叠。
- compact 概览隐藏 executor 节点及 task→executor 执行边（304/525 从 32节点/58边降为 30节点/29边），640/全屏卡片保留执行者节点；compact 节点详情显示 assignedTo。
- 图例按实际边型显示（不再显示不存在的 Executes/归属）；flat/flow/pulse/dim 仍保留。

## 0.5.2-beta9.479（2026-12-20）：Task DAG 平滑连线

- 项目 DAG 的 depends/executes/belongs 边改为 cubic Bezier 平滑曲线，参考 dsh-workflow-canvas/Dify；箭头、归属虚线、活跃流光 overlay 保留。

## 0.5.2-beta9.478（2026-12-20）：Task DAG 节点/连线/流光优化

- 活跃链路流光只挂在 depends（target running + source done）与 executes（source running），不在 58 条边上全动。
- 运行节点 pulse ring；选中/悬停时压暗无关节点/边（参考 dsh-workflow-canvas 的 dim 规则）；卡片补状态文字。
- 尊重 prefers-reduced-motion；不新增数据请求，仍使用 project 派生 DAG。

## 0.5.2-beta9.477（2026-12-20）：compact Task DAG 完整 fit

- compact dots（304/525px）Task DAG 改用 both-axis fit，避免只按宽度 fit 时下半层被裁掉；全屏/宽栏卡片仍按原高度 fit。
- 实测 304/525 初始 fit 后可见全部 32 节点/58 边，仍可点击/缩放/平移。

## 0.5.2-beta9.476（2026-12-20）：Task DAG 全屏视图

- 项目页 Task DAG 增加“全屏”入口，打开 92vw Drawer，内部仍使用 project 级 DAG（宽屏节点卡）；点击任务关闭 Drawer 并回到面板内 NodeDetailPanel。
- TopologyView 新增可选 `onOpenFullscreen`，其他承载面不受影响。

## 0.5.2-beta9.475（2026-12-20）：项目 DAG 标签明确化

- TopologyView project 级层级按钮从“子项目图/Project graph”改为“任务 DAG/Task DAG”，与已恢复的任务依赖 DAG 语义一致；依赖/执行/归属边图例保持不变。

## 0.5.2-beta9.474（2026-12-20）：恢复项目依赖 DAG

- 按用户方向纠正：移除 9.472/9.473 的窄栏缩进列表，项目页右栏恢复 `TopologyView` project 级 DAG（项目入口→任务→执行者，`main_task_id`/`depends_on` 依赖边）。
- 优化 `buildProjectGraph`：project 只连依赖根任务（不再 star hub）；支持 `depends_on`/`dependsOn`；`layoutGraph` 改 longest-path 分层；窄栏 compact dots、宽栏节点卡。
- 删除 AggregateTreeList 组件/纯逻辑/单测与列表 i18n；保留 AggregateTopology 给 overview/团队范围图。

## 0.5.2-beta9.473（2026-12-20）：缩进树键盘导航

- AggregateTreeList 增加 ARIA tree 键盘操作：↑/↓ 移动、→ 展开/进入首个子节点、← 收起/回父节点、Home/End；Enter/Space 仍走原生按钮激活。

## 0.5.2-beta9.472（2026-12-20）：窄栏项目树改缩进列表

- 项目页右栏 `railW < 640` 时改用 `AggregateTreeList`：项目→任务组→群→工作流逐层缩进，原生滚动，不再把卡片树塞进窄画布。
- 默认展开项目根；任务组/群点击展开；顶部 `展开全部/收起全部`；行内状态、类型、子项数；双击项目/群打开；任务行点击进入 NodeDetailPanel。
- 显式保留群层（不再 `hideRooms`）；宽栏仍用 AggregateTopology；两者共用 `buildAggTree`。清理 ProjectWorkflowPanel/WorkbenchPage 过时 TopologyView/DagTopo 注释。

## 0.5.2-beta9.471（2026-12-20）：初始拓扑 fit 无空白

- visible 只从根节点增长到子节点时无条件重算 fit，不再被子节点加载前的用户状态或旧尺度卡住。

## 0.5.2-beta9.470（2026-12-20）：窄栏拓扑可发现性 + fit 稳定

- compact 阈值统一为 canvas <620px（与紧凑 chrome 一致）；525px 右栏也为 124px 任务组卡、3 列，默认只显示项目→任务组。
- 节点增加 ▸/▾ 展开提示，明确任务组的子工作流可点击展开。
- 修复初始只加载根节点时 fit 停留在根节点、子节点到达后不重算导致的上方大空白。

## 0.5.2-beta9.469（2026-12-20）：修复窄栏纵向拓扑单列化

- 根因：304px 默认右栏按 170px 卡宽只能放 1 列，29 个任务组被排成 45 行单列，分支关系看起来消失。
- 窄栏（canvas <420px）改用 124px compact 卡、12px 间距，并保证最小两列 wrap；默认只展开项目→任务组，工作流点击任务组再展开，避免每个子树把列撑满。
- 全宽/525 右栏布局与可见层保持旧行为。

## 0.5.2-beta9.468（2026-12-20）：项目列表房间/任务摘要 + 向导去 N+1

- service `/projects` 列表新增 `room_id`（primary res.project_rooms 批量）、`source_room_id`（origin 列）与 `task_count`（批量聚合）；live 44 项目中 room 37、source 11、count 26。
- 新任务向导：已有 `room_id` 的项目不再逐项目请求 `/rooms`；仅缺失/旧 controller 行回退，保留旧两代兼容。

## 0.5.2-beta9.467（2026-12-20）：右栏 scope 行减负

- 项目页右栏只在任务房作用域显示当前房间名；“全项目”作用域不再重复显示项目房长名（截图中的 `Full project PROJECT: ...` 行）。

## 0.5.2-beta9.466（2026-12-20）：纵向拓扑换行与紧凑画布外信息

- AggregateTopology 纵向布局改为递归块布局：同层兄弟块按 wrapWidth 换行，父节点居中于子块；窄右栏不再把一棵项目的兄弟树排成超宽单行。
- 容器 <620px（项目页右栏 / 手机宽度）时收起长说明、图例、滚轮帮助；移到工具栏的滚轮模式和 `?` 图例/操作浮层；空子项目卡改为单行无边框，去掉空态说明。
- 横向布局保持旧算法与旧测试语义。

## 0.5.2-beta9.465（2026-12-20）：i18n 补齐与重复键清理

- 补 `权重`、`Worker 运行时`、`删除 Worker` 的英文条目，i18n coverage 2/2。
- 清理 KB 域与 workflow/manage 域重复的 4 个键（团队范围/分组名称/搜索项目/刷新绑定态），i18n 门恢复 DICT=4516、缺=0、重=0。

## 0.5.2-beta9.464（2026-12-20）：rooms 取数收敛与拓扑资源优化

- 合并项目页 rooms 取数 effect：只在展开/切换选中项目时取数，不再随 workflow 数组每次刷新重复发请求或替换 rooms 对象。
- Graph 全屏 Drawer 打开时隐藏内联缩略 TopologyView，避免两份图同时运行布局/ResizeObserver/指针监听；关闭后恢复。
- AggregateTopology 进入集合仅在新增节点时更新，空增量为 no-op，减少展开时的无谓渲染。
- service 任务读模型 origin_room_id 增加 Store.Get 54 列真实读路径回归测试；更新过期的 room 归属注释。

## 0.5.2-beta9.463（2026-12-20）：Graph 缩略图全屏入口

- 项目页左栏 Graph 视图加“全屏”按钮，打开 92vw Drawer 渲染完整 TopologyView；点击项目选择后关闭；240px 缩略图保留，但不再只能看 56 点缩略。

## 0.5.2-beta9.462（2026-12-20）：拓扑交互与项目全链路

- 滚轮默认改为缩放（光标锚定）；Shift+滚轮/横向触控板平移；拖拽、触屏单指平移/双指捏合保留；新增“滚轮缩放/触控板平移”持久切换（Miro 式鼠标/触控板模式），Ctrl/Cmd+滚轮与捏合始终缩放。
- AggregateTopology 展开新增节点淡入/位置过渡，并把焦点移到第一个新子节点；TopologyView 嵌套项目图淡入并聚焦首节点，尊重 prefers-reduced-motion。
- Aggregate 双击项目进项目页（其他节点看详情）；修正提示；项目行显示任务数；选中项目时刷新 /rooms 缓存，不再永久写死。
- 服务任务行直接透出 origin_room_id，前端 merge 在无 /rooms 权威绑定时使用；仍以 /rooms 绑定优先。

## 0.5.2-beta9.461（2026-12-20）：拓扑布局优化（窄容器换行 + 轴向 fit）

- TopologyView 增加容器级 compact 模式（窄容器点阵）与层内换行：纵向流限制横向宽度、横向流限制纵向高度；纵向按宽 fit、横向按高 fit，避免窄 Graph 视图 8686px 宽/25% 缩放。
- AggregateTopology 初始 fit 按方向优先保证横向/纵向可读（620px 下 scale 1、竖向滚动），Fit 按钮同样按轴向适配。
- 增加 layoutGraph 换行与 graphViewport 轴向 fit 单测；无图布局契约不变。

## 0.5.2-beta9.460（2026-12-20）：项目页横向溢出 / 滚轮被误判修复

- 右栏头部允许换行、按钮不被压缩，消除 320px 右栏下英文标签总宽超出导致的横向溢出。
- 页面级 antd tabpane 禁止横向滚动；全局 wheel 委托只作用于真正的 tab 条（顶栏 / antd Tabs nav），不再把项目页容器当横向滚动条。

## 0.5.2-beta9.459（2026-12-20）：千锻自定义需求页 a11y

- 成员/任务类型/运行时/团队名/痛点/LLM JSON 输入补 label。
- MillforgeCustomTab 纳入 a11y 门禁；不改业务逻辑。

## 0.5.2-beta9.458（2026-12-20）：Coding CLI 配置面板 a11y

- secret、数组 JSON、bool/string 控件使用字段 path 作为 label；JSON 补丁文本域补 label。
- WorkerCodingCliPanelEditor 纳入 a11y 门禁；不改业务逻辑。

## 0.5.2-beta9.457（2026-12-20）：OpsPanel a11y

- 集群/SGLang/日志刷新图标按钮补 aria-label；日志组件 Select、级别 Segmented、自动滚动 Switch 补 label。
- OpsPanel 纳入 a11y 门禁；不改业务逻辑。

## 0.5.2-beta9.456（2026-12-20）：知识库页 a11y

- 搜索框、数据面/归属类型/Scope 选择补 label；搜索结果与知识树节点补 button 语义与 Enter/Space。
- KnowledgeBase 纳入 a11y 门禁；不改业务逻辑。

## 0.5.2-beta9.455（2026-12-20）：Human CRD 表单 a11y

- 账号/显示名/邮箱/备注、权限/团队/Worker 选择补 label；L2 团队/Worker 上限 InputNumber 补明确 label。
- CrdHumanForm 纳入 a11y 门禁；不改业务逻辑。

## 0.5.2-beta9.454（2026-12-20）：Team CRD 表单 a11y

- 创建团队字段、Worker 行 mode/name/runtime/role/删除、SOUL、心跳输入/开关补 label。
- CrdTeamForm 纳入 a11y 门禁；不改业务逻辑。

## 0.5.2-beta9.453（2026-12-20）：Schema 字段渲染器 a11y

- 数组/record/object 及 string/enum/bool/secret 控件使用字段 label 或明确名称；补 Select/Switch/Password/TextArea 的 label。
- SchemaField 纳入 a11y 门禁；不改业务逻辑。

## 0.5.2-beta9.452（2026-12-20）：网关创建弹窗 a11y

- Provider/Route 两个弹窗的输入、选择、开关、文本域全部补 label（含阈值/权重/模型映射等）。
- GatewayCreateModals 纳入 a11y 门禁；不改业务逻辑。

## 0.5.2-beta9.451（2026-12-20）：模型编辑弹窗 a11y

- 通用字段 Select/Switch/Input 使用字段 label；子代理同模 Switch、Provider/Model 选择补 label。
- ModelEditModal 纳入 a11y 门禁；不改业务逻辑。

## 0.5.2-beta9.450（2026-12-20）：模块更新面板 a11y

- TargetPick、版本选择、源/仓库/ref/通道控件补 label。
- ModuleUpdatesBody 纳入 a11y 门禁；不改业务逻辑。

## 0.5.2-beta9.449（2026-12-20）：Worker 频道面板 a11y

- Worker 选择、频道启用、bot_prefix、字段 Switch/Password/Input、新字段名/值补 label。
- WorkerChannels 纳入 a11y 门禁；不改业务逻辑。

## 0.5.2-beta9.448（2026-12-20）：Manager 详情面板 a11y

- 配置摘要卡补 button/键盘；CfgField、文档编辑、Skills、MCP/env 行输入补 label。
- ManagerDetailPane 纳入 a11y 门禁；不改业务逻辑。

## 0.5.2-beta9.447（2026-12-20）：Worker 环境变量面板 a11y

- env 键/值输入、RTE 过滤、变量分组、MCP 选择、LLM 心跳开关补 label；RTE 展开 header 补 button 语义与键盘。
- WorkerEnvPanel 纳入 a11y 门禁；不改业务逻辑。

## 0.5.2-beta9.446（2026-12-20）：新建任务向导 a11y

- 入口/模式选择卡补 button 语义与 Enter/Space；项目 Select、标题/描述/期望输入补 label。
- HomePageNewTask 纳入 a11y 门禁；不改业务逻辑。

## 0.5.2-beta9.445（2026-12-20）：删除外部 Agent 同步清理本地名册

- 删除成功后从本地名册 fallback 移除该 ID，避免旧 Controller 回退时把已删除 Agent 重新显示。

## 0.5.2-beta9.444（2026-12-20）：外部 Agent 删除

- 选中外部 Agent 后可确认删除；调用 Controller DELETE（撤销 Matrix 身份/flag 任务后删 CR）。
- 删除后刷新权威列表；finalizer 仍由后续 Controller 工作补。

## 0.5.2-beta9.443（2026-12-20）：ExternalAgent 权威列表刷新

- External Agent 名册增加刷新按钮，调用 Controller `GET /api/v1/agents` 权威列表；旧 Controller 404/405 继续回退本地名册。
- 更新 externalAgent API 注释，移除“Controller 无列表端点”的过期说明；不改 Controller 协议。

## 0.5.2-beta9.442（2026-12-20）：外部智能体管理 a11y

- ExternalSection 的刷新绑定态/刷新接入码图标按钮补 aria-label；Agent 名、Owner、团队、角色、显示名输入控件补 label。
- ExternalSection 纳入 a11y 门禁；不改业务逻辑。

## 0.5.2-beta9.441（2026-12-20）：项目侧栏 a11y

- ProjectSidebar 的视图/团队/排序/归档/分组/搜索控件补 label；助手/分组/项目/子任务行补 button 语义与键盘激活。
- ProjectSidebar 纳入 a11y 门禁；不改业务逻辑。

## 0.5.2-beta9.440（2026-12-20）：L2 审批持久化权限提示

- L2/只读账号设置 OFF/AUTO 时，Worker CR 写入 403 改为明确提示：仅运行期生效，持久化需 L1 管理员；其他 CR 错误仍 warning。
- 不改 controller 权限边界。

## 0.5.2-beta9.439（2026-12-20）：通知/审批/运行配置 a11y

- NotificationCenter 3 个可点卡片补 button 语义/键盘；通知筛选、团队视角、待处理 Segmented/Select 补 label。
- ApprovalCard 拒绝原因输入补 aria-label；WorkerRuntimeConfigView 运行配置 header 可键盘展开。
- 三文件纳入 a11y 静态门禁；不改业务逻辑。

## 0.5.2-beta9.438（2026-12-20）：审批控件 a11y

- 四档审批卡片补 `role=button` / 可聚焦 / Enter/Space；刷新图标按钮补 aria-label。
- ApprovalControl 纳入 a11y 静态门禁；不改业务逻辑。

## 0.5.2-beta9.437（2026-12-20）：审批 OFF/AUTO 写入 Worker CR 持久化

- 审批控件设置 OFF/AUTO 成功后同步 Worker CR `approvalMode`（OFF=allow、AUTO=ask），重启后按 CR 恢复。
- STRICT/SMART 仍为运行期设置，UI 明确提示重启后由 Worker CR 决定；失败时提示 CR 写入错误。
- 不改后端/协议。

## 0.5.2-beta9.436（2026-12-20）：首页/技能中心 a11y 补齐

- 首页团队/任务进展/Worker/产物卡片与房间行补 `role=button`、可聚焦、Enter/Space；TeamOverviewCards 房间卡同样处理。
- SkillCenter 团队选择器补可读 label；HomePage/TeamOverviewCards/SkillCenter 加入 a11y 静态门禁。
- 不改业务逻辑/后端。

## 0.5.2-beta9.435（2026-12-20）：首页快捷卡可访问性

- 首页快捷卡从仅 `div onClick` 改为 button 语义：`role=button`、可聚焦、Enter/Space 触发；鼠标行为不变。
- 把首页快捷卡纳入 a11y 静态门禁，防止后续回归。
- 不改业务逻辑/后端。

## 0.5.2-beta9.434（2026-12-20）：TaskForge 通用审批入口

- 首页新增任务审批卡：读取 Controller `GET /api/v1/approvals?status=pending`，支持查看详情、批准/拒绝（`POST /api/v1/approvals/{id}`，If-Match version）。
- 权限/批准语义完全由服务端 ACL 与审批表控制；前端只展示当前登录用户可见的 pending 项。
- 复用 ApprovalDetailModal；不改审批后端、房间审批链路或其他入口。

## 0.5.2-beta9.433（2026-12-19）：审批全文详情 + 发送中锁

- 首页/房间审批卡新增“详情/查看全文”弹窗，展示完整审批正文；房间审批动作加 in-flight 锁，避免重复发送。
- 审批协议不变；仍走现有房间命令链路。

## 0.5.2-beta9.432（2026-12-19）：重规划 DAG 预检

- 重规划弹窗提交前校验重复/缺失 taskId、未知依赖、依赖环；错误在弹窗内显示并阻止提交。
- 缺负责人仅提示，不阻断；服务端仍是最终权威。
- 校验逻辑独立为纯模块，补 node 单测。

## 0.5.2-beta9.431（2026-12-19）：任务返工并重放下游

- Task Inspection Drawer 对已完成执行节点提供返工入口；填写返工要求与原因，复用 `/api/v1/tasks/{id}/rework`。
- 复用服务端 TeamLeader 权限、accepted submission 校验和下游重放语义；不改 controller/service。

## 0.5.2-beta9.430（2026-12-19）：任务评审/接受 UI

- Task Inspection Drawer 对 `submitted` 任务增加评审卡：读取精确 `submissionId`，填写备注后 Accept 或 Request revision。
- 通过 Controller 现有 `/tasks/{id}/accept|reject` 路径，权限仍由服务端校验；不改 connector/controller/ACL。

## 0.5.2-beta9.429（2026-12-19）：legacy 多地址自助改密自动重登

- QP connector 自助改密在 legacy 多地址模式下补充 Matrix 重新登录（single-entry 的 `ensure_admin_session` 在 legacy 会 skipped，导致改密后本地 token 失效）。
- 成功后更新 `matrix.*`、清理控制器/聚合缓存并重启 sync；失败则保留新本地密码并返回 warning。

## 0.5.2-beta9.428（2026-12-19）：当前登录账号自助改密

- Settings 新增「修改我的密码」：当前账号输入当前密码、新密码并确认；L2/非 systemAdmin L1 可用，root Admin 仍走管理员密码轮换。
- Controller 新增 `POST /api/v1/me/password`：校验当前 Matrix 密码，成功后调用 Matrix reset（吊销旧会话）；systemAdmin/外部身份被拒绝。
- QP connector 新增 `/me/password`：成功后若当前入口账号就是该账号，更新本地密码并 force re-login。
- 普通人员 reset 仍由管理员在 People 操作；本轮不改变 Admin `logout_devices=false` 策略。

## 0.5.2-beta9.427（2026-12-19）：Admin 人员列表改密指引

- People 人员详情对 systemAdmin 账号显示明确指引：系统管理员密码请在「设置」→「入口管理员与 HTTPS」中修改，人员列表不提供密码重置。
- 补充 HumanInfo.systemAdmin 类型；不改变管理员密码轮换/普通 reset 行为。

## 0.5.2-beta9.426（2026-12-19）：L2 上限输入自适应宽度 + 垂直居中

- 根节点改为 `flex:1`（最小 80px），不再固定 110/120px 宽度。
- 统一根节点与 input 高度为 30px，input 垂直居中、文字水平居中（修复宿主 antd 根高 24px/input 30px 导致数字贴底）。
- 版本 bump 用于回归验证。

## 0.5.2-beta9.425（2026-12-19）：L2 创建上限输入居中修复

- 修正 beta9.424：宿主 antd InputNumber 不转发 `classNames.input`；改为根节点 `className`，用 `.wb-l2-limit input` 样式将团队/Worker 上限数字居中。
- 版本 bump 用于重测居中效果。

## 0.5.2-beta9.424（2026-12-19）：L2 创建上限数字居中 + 改密语义

- L2 创建权限的上限数字输入框（团队上限 / Worker 上限）在创建表单和人员权限弹窗中改为居中对齐。
- 管理员密码轮换维持既有语义：当前登录入口账号同步本地密码并强制重登；其他账号的密码重置成功后旧会话失效，需用新密码重新登录。
- 管理员（systemAdmin）继续不走人员列表重置，走入口管理员密码轮换；非 systemAdmin 的 L1/L2 可通过人员列表重置。

## 0.5.2-beta9.423（2026-12-19）：L2 创建权限表单移植到 9.422 基线

- 将 `canCreateTeams`/`maxTeams`/`canCreateWorkers`/`maxWorkers` 四项 L1 控制的 L2 创建权限移植到当前 9.422 基线：`CrdHumanForm` 仅 L2 档位显示，`HumanAccessModal` 同步编辑与提交。
- 仅移植已验收的 L2 表单/API 类型变更；保留 9.422 的资源创建入口与其余工作台功能。
- 不引入旧 9.216 的 dist/版本号/changelog；按当前基线重新构建。

## 0.5.2-beta9.422（2026-12-19）：团队/人员管理接管资源创建

- 移除「CRD 管理」导航域与页面；团队管理新增「创建团队」「新建 Worker」入口，人员管理新增「新建用户」入口；创建表单复用原有 `useTeamCrd`/`useHumanCrd`/`useModelCatalog` 与 `Crd*Form`，不复制业务逻辑。
- 旧持久化 `manageSection=crd` 自动回落到团队管理；团队/人员管理内创建仍以 Controller 管理员 token + L1 资源控制权限为门。
- 同步设置页「CRD 管理」文案为「管理 / 团队/人员管理」，并补 i18n 条目。
- 边界：仅迁创建入口与信息架构；Worker/Team/Human 的 CRD→DB 后端写权威切换不在本批。

## 0.5.2-beta9.421（2026-12-19）：媒体 caption 与视频封面/操作菜单（适配 Dashboard #403/#404）

- 图片、视频、文件卡的回复正文在 `content.filename` 存在且 `body` 不同时作为 Markdown caption 显示在附件前；原有图片灯箱/缩放、文件查看与下载保留，图片灯箱入口改为可键盘聚焦的按钮。
- 视频：`info.thumbnail_url`（mxc）或首帧显示封面，封面显示播放按钮和时长，开始内联播放后才显示原生 controls；hover/键盘焦点显示文件名；右上「文件操作」菜单保留大小/类型详情与下载。工作台聊天内没有既有个人/团队保存动作，本次未新增保存入口。
- 新增 `RoomMessage.thumbnail_url` 映射、`formatMediaDuration` 及媒体 caption/封面/映射测试。
- 门禁：tsc 0；默认 vitest 9/9 文件全绿（chat-render2 24/24、chat-messages-shape 3/3）；media-gallery 21/21；node --test 332/332；a11y 13/13；i18n `DICT=4434` 缺0/重0；build 880 modules。本地临时 harness Playwright 功能断言 18/18 通过（console 断言仅捕获既有 icon 属性警告与 harness 桩 404）。未跑 L1 instance live。
- 边界：不改发送/steer/审批/Markdown/媒体灯箱实现；未移植 Dashboard 的 Matrix Range 代理（工作台媒体走 blob objectURL）和跨事件 attachment 组装；未改 state 与方案文档。

## 0.5.2-beta9.420（2026-12-19）：项目侧栏长项目名被挤压

- 修复「项目」侧栏项目行：项目名不再与群数/时间/状态/操作菜单挤在同一 flex 行；改为标题独占上行、元信息（群数/时间/状态）下移第二行，操作菜单仍在右上。长项目名按词/字正常换行，不被压成逐字换行。
- live L1 instance 实测（227px 行宽）：修复前标题宽 93px/高 61px；修复后标题宽 173px/高 36px（2 行），元信息在标题下方；1280/1600/1800 视口一致；0 pageerror。
- 门禁：tsc 0；默认 vitest 8/8；a11y 13/13；project-workflow 2/2；i18n `DICT=4432` 缺0/重0；build 880 modules。
- 边界：只调整项目行排版，不改项目排序、分组、展开子任务与操作菜单行为。

## 0.5.2-beta9.419（2026-12-19）：MCP 部署目录选择器

- 新增可复用 `McpCatalogPicker`：读取 Controller MCP 目录，过滤当前已有 name；选中后把 `name/url/transport` 预填到编辑草稿；404/403 隐藏；不自动保存、不替代注册表 CRUD。
- 接入 Manager「MCP Servers」弹窗与 Skill Center 单 Worker MCP 抽屉（`McpEditDrawer`）。
- 新增 3 条 i18n；node **332/332**；tsc 0；默认 vitest 8/8；chat-run-blocks 26/26；i18n `DICT=4432`；build **880 modules**。L1 instance live：Manager → MCP Servers 弹窗从目录选择 `reme` 后草稿出现该行，0 pageerror；L1/L2 instances `.419` version-ok。
- 边界：只做部署目录到草稿的预填；MinIO 注册表 CRUD、受管 MCP 资产动作仍未移植；选择器不会自动保存。

## 0.5.2-beta9.418（2026-12-19）：MCP 部署目录只读视图

- 新增 `frontend/src/api/domains/mcp.ts` 的 `fetchMcpCatalog()`：消费 Controller `GET /api/v1/mcp-servers`（服务、来源、传输、受信任、接线 Worker）。
- Skill Center 新增「MCP 部署目录（只读）」卡：显示服务/受信任/来源/transport/URL/接线 Worker；404/403 隐藏，其余读取失败显示警告。
- 新增 6 条 i18n；未改后端/connector。
- 验证：node **332/332**；tsc 0；默认 vitest 8/8；chat-run-blocks 26/26；i18n `DICT=4429`；build **879 modules**。L1 instance live：Manage → Skill Center 显示 MCP deployment catalog、`reme`、Trusted、`pi-lab-w1 · dsh-lab`；0 pageerror；L1/L2 instances `.418` version-ok。
- 边界：仅只读部署目录；MinIO 注册表 CRUD/受管 MCP 资产动作仍未移植；MCP 接线改动仍通过 Worker/Manager 配置进行。

## 0.5.2-beta9.417（2026-12-19）：DSH 原生模型高级条目

- DSH「插件与功能」新增「DSH 原生模型（高级）」组：`llm-deepseek`（Base URL、模型表、最大输出、推理强度、重试策略、默认上下文窗口、流空闲超时）与 `llm-pi-ai`（providers）。
- Worker 统一模型选择器保持不变；`agent-default-model`/`session-title-llm` 未进入该组；API key/账号条目继续只由网关/环境注入，不渲染凭据表单；动态 catalog 仍过滤模型类条目。
- 新增 DSH 模型条目元数据测试；更新「插件与功能」说明与 `模型/Provider` 文案；补 21 条 i18n。
- 验证：node **332/332**；tsc 0；默认 vitest 8/8；chat-run-blocks 26/26；i18n `DICT=4423`；build **877 modules**。L1 instance live 打开 dsh-lab-lead → Runtime config → Plugins & features，显示 `DSH native models (advanced)`、DeepSeek model backend、Pi AI provider table、Base URL/Model table/Retry policy；0 pageerror；L1/L2 instances `.417` version-ok。
- 边界：未新建 DSH Models 独立页；API key/账号仍 env/网关只读；`agent-default-model`/`session-title-llm` 仍由统一运行时模型配置管理。

## 0.5.2-beta9.416（2026-12-19）：ModelAccess 授权目录元数据

- 将 ModelPicker 的模型目录 hook 抽到共享 `lib/useModelCatalogMeta.ts`（5 分钟缓存、失败静默、`catalogMetaBits`），ModelPicker 行为不变。
- ModelAccessEditor：Main model 选中 provider/model 后显示 `provider / model: 上下文 · 工具调用 · 推理 · 输入`；只读授权行也显示目录元数据（无匹配则隐藏）。
- 验证：node **331/331**；tsc 0；默认 vitest 8/8；chat-run-blocks 26/26；i18n 4402；build **877 modules**；connector 全量 **1079 passed**。L1 instance live（route mock 目录）Manager 模型配置与 People → admin → Model access → 添加 scope 选择 `openai-compat/qwen3.6-27b-fp8` 均显示元数据；0 pageerror；L1/L2 instances `.416` version-ok。
- 边界：真实目录 197 templates/0 entries、现有 live 授权均为空，元数据正路径使用 route mock 目录验证；无目录/无权限仍静默降级。

## 0.5.2-beta9.415（2026-12-19）：ModelPicker 平台模型目录元数据

- 新增 `frontend/src/lib/modelCatalogMeta.ts`：从 `/model-catalog` 的 entries/templates 构建查找表；`(provider, model)` 精确项优先，模板名称/alias/带前缀模型名兜底；输出上下文窗口、最大输出、工具调用、推理、输入类型、计费信息。
- ModelPicker 通过 5 分钟共享缓存的 hook（失败静默）读取目录；选中模型后在非 inline 模式下方展示 `上下文 · 工具调用 · 推理 · 输入` 元数据；无需目录权限的 L2/旧 controller 行为不变。
- 新增 2 项 node 测试覆盖 entry 优先、alias/模板兜底、空选择与未知模型。
- 验证：node **331/331**；tsc 0；i18n 4402；build **876 modules**；L1 instance live 使用 route mock 目录（qwen3.6-27b-fp8 模板）打开 Manager 模型配置弹窗，显示 `Context: 262,144 · Tool call: ✓ · Reasoning: ✓ · Input: text/image`，0 pageerror；L1/L2 instances `.415` version-ok。真实目录当前 197 templates/0 entries，现有模型无模板匹配。

## 0.5.2-beta9.414（2026-12-19）：inbox 服务端增量游标

- Connector 新增 `GET /agentteams-proxy/inbox/events?since=<秒>`：读取宿主 `inbox_store`，只返回 `created_at >= since` 的事件并带回 `total/unread_count`；`since` 非法返回 400；宿主不可用返回 `available:false`。
- 前端 NotificationCenter 的 30s 轮询改走增量端点：首次、过滤切换、增量不可用/失败回退全量 `load`；SSE 刷新与手动刷新仍走全量以保证读状态/删除状态收敛。
- 验证：connector 新增 2 项测试；全量 `pytest -q` **1079 passed**；node **329/329**；tsc 0；i18n 4402；build 875。L1 instance live：写入 `source_id=workbench-incremental-test-414` 的测试通知，`/inbox/events?since=now-10` 能查到该通知并返回 total/unread；随后测试通知清理为 0；Playwright 实测 Inbox 轮询发出 `/agentteams-proxy/inbox/events?since=…`；0 pageerror；L1/L2 instances `.414` version-ok。
- 边界：游标为时间戳而非 opaque cursor，同一秒的边界事件会重拉但前端按 id 去重；SSE/手动刷新仍用全量；宿主不可用走全量回退。

## 0.5.2-beta9.413（2026-12-19）：inbox 服务端批量清理

- Connector 新增 `/agentteams-proxy/inbox/cleanup`：服务端扫描宿主收件箱，按 `before` cutoff（可选 `source_id` 精确匹配）批量删除，返回 `deleted/failed`；宿主无 `inbox_store` 或失败返回 `available:false`。
- 前端 NotificationCenter 的「清理陈旧（3 天）」优先调用服务端批量端点；旧 connector/不可用时回退原逐条 DELETE。
- 验证：connector 新增 2 项测试；全量 `pytest -q` **1077 passed**；node **329/329**；tsc 0；i18n 4402；build 875。L1 instance live：写入带 `source_id=workbench-cleanup-test-413` 的测试宿主通知，调用 `/inbox/cleanup`（before=now+30）返回 `available:true, deleted:1`，该通知随后不在列表；未影响其他通知；L1/L2 instances `.413` version-ok；0 pageerror。
- 边界：服务端增量游标仍未实现；批量端点只清理命中 cutoff/source_id 的宿主收件箱事件。

## 0.5.2-beta9.412（2026-12-19）：开发小队 Launcher/Dialog（#398）

- Connector 新增 `/agentteams-proxy/development-squad`：服务端抓取 `agentteams.cloud/skills/squads.json` 与官方 manifest，过滤官方 id；失败返回 `available:false`（UI 隐藏）。
- 前端新增 `developmentSquadModel.ts`（官方 manifest 校验、名称/仓库 slug、Dashboard 对齐的 Manager 部署 prompt）与 `developmentSquad.ts`（加载/部署：仅 default Manager Running、账号已加入 Manager 会话，使用带 @mention 的 Manager 私聊发送）。
- Manage → Team Management 顶部新增 Launcher（官方清单按钮），Dialog 支持小队标识/负责仓库/统一模型、角色技能预览、GitHub 授权说明、部署结果/错误提示；部署成功后打开 Manager 会话。
- 验证：connector 新增 2 项测试；全量 `pytest -q` **1075 passed**；node **329/329**；tsc 0；i18n `DICT=4402`；build **875 modules**。L1 instance live：官方清单接口返回 development-squad 1.3.0/debate-squad 1.0.1；Manage→Team Management 显示 Launcher；Dialog 填入 owner/repo 后，send 端点 route mock 捕获 Manager prompt（开发小队/四角色技能/仓库/request id/@manager），未真实发送；0 pageerror。
- 边界：未真实部署小队（send mock）；官方清单依赖外网；Dialog 支持官方全部清单（开发/辩论）；不存在本地硬编码 manifest。

## 0.5.2-beta9.411（2026-12-19）：子运行折叠（#393）

- 运行块 `tool_call` 解析保留 `subagents[]`（id/name/task/status）；ChatIR ToolCall/AggregatedCall 透传，且对旧消息从 `result.agents` 兜底。`ProcessCollapseBar` 按 child id/name 聚合子智能体：同一子智能体的多次工具调用合并为一行，显示任务与最新状态（工作中/已完成/失败等），展开后可看所属工具调用；没有 child 的工具保持原行。
- 过程头新增 `N 个子智能体` / `N 个子智能体工作中` 段；新增 `subagentRows` 纯函数与测试、`chat-run-blocks` 的 subagents/result.agents 断言。
- 验证：node **326/326**；tsc 0；i18n `DICT=4390`；build **872 modules**。L1 instance live：向 `DSH Lab助手` 注入含 `subagents[]` 的 `org.agentteams.run` 消息，展开过程条后可见 Hubble/Bacon 两行、任务与状态，过程头显示 `2 subagent(s)`；0 pageerror。
- 边界：旧消息仅有 `subagent_target` 时以 target 生成单行（“ · ”拆分名称/任务）；无 subagent 的工具行不变；Dashboard 头像图片未移植，使用统一 Robot 图标。

## 0.5.2-beta9.410（2026-12-19）：任务房隐式单执行 steer（#374）

- `WorkbenchPage` 用权威数据计算当前房间是否任务房：`workflowEvents[].taskDetails[].room_id` 或已加载 `/projects/{id}/rooms` 中 `kind=task`；通过 `RoomChat.taskRoom` 传入。
- `RoomChatCore` 新增 `singleExecutionRoom = taskRoom || workerMxids.size === 1`；新增 `implicitGroupSteerTargets`：无 @mention、房间为任务房或单 Worker、且仅有一个活跃 group execution 时，才将该 execution 作为隐式 steer 目标。文本与附件无 reply 路径均改用该判定；多 execution/有 @mentions 不隐式 steer。
- 验证：node **324/324**；tsc 0；i18n `DICT=4384`；build **871 modules**。L1 instance live：任务房 `!NnTOflYcHH065s0vKu…` 注入一条 running `com.agentteams.execution`（group_steer）后发送无 @ 消息，路由 mock 捕获 `com.agentteams.group_control`（action=steer、target run-410-probe）；非任务房 `DSH Lab助手` 注入同一 execution 后发送，未产生 group_control；未真实发送；0 pageerror。
- 边界：任务房标记依赖 workflow 任务房数据或已加载的 `/rooms` `kind=task`；未加载/无法归属任务房的房间不隐式 steer；多个活跃 group execution 时仍要求显式 @。

## 0.5.2-beta9.409（2026-12-19）：Manager credential 卡限定 Manager 私聊

- 新增 `lib/secureInputRoom.ts`：`managerCredentialSender`/`isManagerCredentialRoom` 校验房间 ID 与唯一 Manager.roomID 一致、成员恰好 2 人、当前用户与 Manager 都在成员内；WorkbenchPage 的 `secureInputEnabled` 由 `matrix_l1` 改为 `matrix_l1 && isManagerCredentialRoom(activeRoom, adminData.managers, matrix.user_id)`。
- 修复 #393 安全尾项：此前任意 L1 房间出现 marker 都会渲染安全输入卡；现在只允许 Manager 私聊（2 人、当前用户 + 唯一 Manager）渲染。
- 验证：node **323/323**；tsc 0；i18n `DICT=4384`；build **871 modules**。L1 instance live：`Manager: default`（2 成员）显示既有安全输入过期卡；另一房间 `DSH Lab助手` 注入 Manager 发送的 `[secure_input:…]` marker 后只显示原文、无安全卡；L1/L2 instances `.409` version-ok；0 pageerror。
- 边界：Manager 发送者由「2 人房间 + 唯一 Manager 成员」等价约束，不新增逐消息 sender prop；Manager 不在管理员列表/重名/房间人数不符时不渲染。

## 0.5.2-beta9.408（2026-12-19）：本地 HITL audit 观测记录 + AuditLog 双源合并

- Connector 新增 `hitl_audit.py` 与 `/agentteams-proxy/hitl/audit` GET/POST：本地 JSONL 按当前 Matrix 账号隔离，actor 从 `config.matrix.user_id` 派生；只接受 action/request_key/confirmation_id/room_id/agent_id/runtime/tool_name/answer/elapsed_ms 白名单字段；按 `actor|action|request_key` 幂等；不存 parameters/原始消息；GET 支持 from/to/kind/limit，坏行跳过。
- 前端：pending store 对 approval 项记录 `request`，`resolve(expired)` 记录 `expire`；legacy `sendApprovalCommand` 成功后记录 `answer`（approve/deny）；`RuntimeApprovalCard` 成功后记录 `answer`（approved/rejected，roomId 由调用方传入）。
- AuditLog 改为 controller 事件 + 本地 HITL 事件双源合并：本地行带 `Local HITL` 标识，kind 增加 HITL，controller 404/403 时仍显示本地事件；新增 i18n 键。
- 验证：connector 新增 7 项测试；全量 `pytest -q` **1073 passed**；tsc 0；node **321/321**；默认 vitest 8/8；i18n `DICT=4384 缺=0 重=0`；build **870 modules**。L1 instance live：打开工作台后 pending 审批自动写入 `hitl.request`，Audit 表显示 `hitl` + Local HITL；为 controller audit 注入 404 时本地行仍显示；入口 Approve 用 send/audit 双端点 route mock，验证 `hitl.answer` 请求（legacy key/approve），未真实发送；0 pageerror。
- 边界：本地 audit 是当前账号的本机观测轨迹，不进入 Controller/Dashboard 治理审计；legacy 无原生过期信号，`expire` 只覆盖显式 expired 终态；runtime answer 的 live 验证未单独做（builder 测试覆盖），审批发送用 mock。

## 0.5.2-beta9.407（2026-12-19）：助理提醒通知入队 + 通知跳转提醒事件

- Connector `sync_watcher`：新增 `assistant_reminder_from_content`/`_notify_reminder`；对发给当前用户的 `org.agentteams.assistant_reminder` 写入宿主收件箱（payload 含 `room_id`/`event_id`/sender/recipient/title/request_id/kind），SSE 广播 `assistant_reminder`；同 event_id 去重；基线轮、编辑事件、静音房间跳过；`_append_inbox` 增加可选 payload。
- 前端：SSE 收到 `assistant_reminder` 刷新通知中心；NotificationCenter 的「Open room」把 `payload.event_id` 传给 `onGotoRoom`，可直接跳到提醒原事件。
- 验证：connector 新增 6 项测试；全量 `pytest -q` **1066 passed**；tsc 0；node 319/319；i18n `DICT=4379`；build 869 modules。L1 instance live：通过宿主收件箱写入带 payload 的测试通知，通知中心显示“DSH Lab助手 发来一条提醒”；点击「Open room」切 Projects 并跳到 DSH Lab助手提醒（3 选项卡片可见）；测试通知已删除；0 pageerror。
- 边界：connector 的“新提醒事件 → 收件箱”实时路径仅单测覆盖（未构造真实提醒发送）；本次 live 验证覆盖宿主收件箱通知→前端跳转→提醒卡。

## 0.5.2-beta9.406（2026-12-19）：助理提醒选择卡 + 全局搜索跳转修复

- 新增 `lib/assistantReminder.ts` 解析 `org.agentteams.assistant_reminder`（kind/recipient/requestId/title）；`RoomMessage` 映射保留 marker。
- `AssistantReminderCard`：对 recipient 匹配当前用户的助理提醒，解析正文选项（复用 `pending/parse.parseOptions`），点击选项作为带 @sender 的普通消息回复到提醒根事件（`m.in_reply_to`），不伪造 `com.agentteams.answer`；长选项显示紧凑标签+完整 title，发送后显示已提交。
- 修复全局消息搜索结果 `handleGlobalSearchOpenRoom` 未切到 Projects tab（点击结果只打开 activeRoom 但停在首页）的问题。
- 验证：tsc 0；node 319/319；默认 vitest 8/8；i18n `DICT=4379 缺=0 重=0`；build 869 modules。L1 instance live：搜索 `QA fixture Task` 打开 DSH Lab助手提醒，显示 3 个选项；拦截 send 端点后点击首项，PUT body 带 `@dsh-lab-lead`、选项正文与 `m.in_reply_to` 原事件 `$3mt4mmo...`，UI 显示已提交；0 pageerror。
- 边界：#395 的助理提醒通知入队/OS toast 仍未移植；卡片只读显示与回复已覆盖；提醒编号/选项解析沿用工作台 `parseOptions`。

## 0.5.2-beta9.405（2026-12-19）：ProjectWorkflowPanel 服务行合并回归锁

- 审计 gapscan 次级项“ProjectWorkflowPanel 服务行覆盖 workflow 行”：`.391` 已修 serviceRows 陈旧/刷新，`.393` 已把合并基底从仅 taskDetails 改为统一 `tasksForEvent`（nodes+taskDetails）；本轮补回归测试确认该缺口已闭合，无生产逻辑改动。
- 新增 `frontend/tests/project-workflow-merge.vitest.test.ts` 2 项：node-only workflow 任务在部分服务行下保留；匹配服务行时 workflow 独有字段（result_status/deliverables）保留。
- 验证：tsc 0；node 316/316；默认 vitest 8/8；project-workflow-merge 2/2；i18n `DICT=4378 缺=0 重=0`；build 867 modules；L1/L2 instances `.405` version-ok。
- 台账：从 Y-18 残余与 gapscan 移除 ProjectWorkflowPanel 服务行次级一致性；仍保留 HITL audit、#393/#398/#395/#374、META cutover 等。

## 0.5.2-beta9.404（2026-12-19）：入口 LAN HTTPS 地址二维码（#378 对齐完成）

- Settings 的入口 LAN HTTPS 证书区在证书有效期内显示 `https://<ip>:<port>` 二维码与“App 扫码填入地址”说明，IPv6 自动加方括号、443 省略端口。
- 二维码使用 `qrcode-generator`（纯 JS，无 React import）在组件内生成 SVG path；避免宿主 blob-URL 执行环境的 `import` 限制（最初尝试 qrcode.react 被 `no-module-imports-guard` 拦截，已移除）。
- `lib/entryTls.ts` 新增 `entryTlsUrl` / `entryTlsQrUrl`；`tests/entry-tls.test.mts` 扩为 8 项（含 IPv4/IPv6/443、过期/缺 expires 不显示、二维码几何确定性）。
- 验证：tsc 0；node 316/316；默认 vitest 8/8；i18n `DICT=4378 缺=0 重=0`；build 867 modules。L1 instance live（route mock entry-tls）：QR SVG 渲染、aria-label `Scan to open https://the LAN address:8443`、0 pageerror。
- 边界：L1 instance 未启用 LAN HTTPS，二维码用 route mock 验证；证书申请/上传写路径未改.

## 0.5.2-beta9.403（2026-12-19）：入口证书区网络配置指南链接（#378 对齐补充）

- Settings 的入口 LAN HTTPS 证书区新增“网络配置指南”行，提供 Dashboard 同款三个文档入口：局域网 / 公网访问 / Kubernetes（`agentteams.cloud/docs/network/#lan|tunnel|kubernetes`）。
- 链接统一 `target=_blank` + `rel=noopener noreferrer`，不引入新依赖；i18n 新增 3 个键。
- 验证：tsc 0；node 313/313；默认 vitest 8/8；i18n `DICT=4376 缺=0 重=0`；build 865 modules。L1 instance live（entry-tls route mock）：Settings 渲染三条链接，href/target/rel 正确，0 pageerror。
- 边界：#378 仍未完成 QR 码（App 扫码填入地址）；证书申请/上传写路径未改；L1 instance 未启用 LAN HTTPS，证书区仍用 mock 验证。

## 0.5.2-beta9.402（2026-12-19）：入口 LAN HTTPS 覆盖检查（#378 对齐部分）

- `lib/entryTls.ts` 新增纯函数 `literalIP` / `entryTlsCovered`：解析 IPv4/IPv6 字面量，并检查当前入口证书的 `ips`（兼容旧单值 `ip`）是否覆盖目标 IP。
- 设置页加载 `entry-tls` 时，目标 IP 默认优先当前 LAN 访问 IP（跳过 127.0.0.1/::1），否则回退当前证书 IP。
- 证书区域新增覆盖告警：目标 IP 未被当前证书覆盖时，自动生成证书提示“重新自签”，上传证书提示“上传包含该 IP 的证书”。
- 验证：tsc 0；node 313/313（entry-tls 由 3 项扩为 5 项）；默认 vitest 8/8；i18n `DICT=4373 缺=0 重=0`；build 865 modules。L1 instance live（route mock entry-tls）：设置页显示证书并输入 the LAN address 后出现 “The current certificate does not cover the LAN address. Re-generate it.”，0 pageerror。
- 边界：L1 instance 当前未启用 LAN HTTPS，覆盖告警用 mock 验证；未移植 QR 码/网络指南；证书申请/上传写路径未在本轮改写。

## 0.5.2-beta9.401（2026-12-19）：L2 只读平台模型目录入口

- 完整 Models 管理域仍保持 L1-only（网关配置/写入不动）；在 Manage 页头对 L2（`isAdmin === false`）增加“平台模型目录”按钮，打开 90vw Drawer 渲染现有只读 `ModelCatalogPanel`。
- L2 复用同一 `/api/v1/model-catalog` 数据与 404/403/加载失败降级，不新增后端端点、不暴露 gateway 写路径。
- 验证：tsc 0；node 311/311；默认 vitest 8/8；i18n `DICT=4371 缺=0 重=0`；build 865 modules。L2 instance L2 live：Manage 页头出现“平台模型目录”，点击后目录显示版本 2026.12.16.1、模板数 197，0 pageerror。
- 边界：L2 的 Models 管理域仍不可见（工具/路由写操作仍 L1）；ModelPicker 的目录元数据映射仍未做；entries live 仍为 0。

## 0.5.2-beta9.400（2026-12-19）：@mention 全 MXID 识别 + /board 台账纠偏

- 发送侧 `detectMentions` 抽到 `lib/mentions.ts`（纯函数，node 可测），在 localpart/displayname 基础上补齐完整 Matrix ID（含带端口域名）匹配；保留词边界，`@sys` 不会误中 `@sys-dev`。
- 修复 gapscan 次级项“detectMentions 仍 localpart 匹配”；新增 `tests/mentions.test.mts` 3 项。
- 台账审计：`/board` 第二套 Kanban 的 `parentTaskId` 已在 `.393` 恢复（`kanban-task-source.vitest` 覆盖）；本轮 L1 instance 深链 live 验证 `/plugin/agentteams-qwenpaw-workbench/board` HTTP 200，140 个 task room 卡、0 pageerror；从 YELLOW/Y-18、gapscan 与地图残余项移除该陈旧缺口。无新增 /board 代码改动。
- 验证：tsc 0；node 311/311；默认 vitest 8/8；i18n `DICT=4371 缺=0 重=0`；build 865 modules；board live 通过。
- 边界：仍未做 HITL audit 后端写面、`/board` 其他 Dashboard 对齐项、ModelPicker/L2 目录入口；detectMentions 只覆盖发送侧，服务端仍以 `m.mentions` 为权威。

## 0.5.2-beta9.399（2026-12-19）：待处理审批行内展开处理

- 统一待处理的 `room_message` 审批行新增“处理审批”展开：
  - 展开时才按 roomId/eventId 读取原 Matrix 事件（`GET /matrix/rooms/{room}/event/{event}`），结果只存在组件 state，不写 pending store/localStorage。
  - runtime 结构化审批复用 `RuntimeApprovalCard`（`org.agentteams.approval`，保留完整 request/context/answer 协议）；legacy 文本审批复用规范 `/approval approve|deny` / `/approve|拒绝` 命令，发带 @ 与 reply-to 的消息。
  - 发送成功后保持“已提交，等待 Agent 确认”，不把 sent 当成已处理；由现有 `approval_resolved`/runtime 终态事件关闭项。缺 sender/event/room 时 fail-closed。
  - 新增 `fetchRoomEventSnapshot`（含 `m.replace` 载体重归一到根事件 id + `m.new_content`）和 `lib/approvalEvent.ts`；`RoomChatShared.parseApproval` 改为复用同一命令解析。
- 验证：tsc 0；node 308/308（approval-event 3 项）；默认 vitest 8/8；i18n `DICT=4371 缺=0 重=0`；build 864 modules。L1 instance live：现有 legacy 审批展开后显示正文与 Approve/Deny 按钮，无识别/读取错误、0 pageerror；另在 Playwright 拦截 send 端点下点击 Approve，验证发出 PUT 命令（@ + m.in_reply_to 根事件）、UI 显示已提交；真实后端未收到发送请求。pending store 展开前后长度一致且不含 `org.agentteams.approval`。
- 边界：未做 HITL audit 后端写路径（现无 BFF 端点）；未在 live 上发真实审批命令；runtime 结构化审批尚未在 live 有实项，协议复用现有已测卡片。

## 0.5.2-beta9.398（2026-12-19）：通知中心 inbox 分页与本地计数同步

- `NotificationCenter` 通知事件流从固定 50 条改为可“加载更多”：读取 `total`/`offset`，每页 50，追加时按 id 去重；底部显示 `已加载 {n} / {m}` 与加载更多按钮。
- 30s/SSE/手动刷新保留已加载尾页：刷新第一页与已加载尾部合并（首屏/筛选切换时 reset），避免轮询把用户翻出的历史冲掉；筛选切换重置列表。
- 本地计数同步：标记单条已读时 `unread` 递减，`unreadOnly` 过滤下同时移除该项并递减 `total`；删除时 `total` 递减，未读项同时递减 `unread`，并同步 `onUnreadCount`。API 侧 total/unread 仍为权威后续轮询源。
- 新增纯 helpers `frontend/src/lib/inboxPaging.ts`（首屏合并/追加去重/已读与删除计数）与 `tests/inbox-paging.test.mts` 4 项。
- 验证：tsc 0；node 305/305；默认 vitest 8/8；i18n `DICT=4368 缺=0 重=0`；build 862 modules；L1 instance live：Inbox 全部 914，初始 `Loaded 50/914`，点击 Load more 后 `Loaded 100/914`、0 pageerror。
- 边界：宿主无批量删除端点，“清理陈旧”仍只能扫描当前已加载页；未做真正的服务端增量同步游标。

## 0.5.2-beta9.397（2026-12-19）：registry-only 项目主区回退

- 抽出 `frontend/src/lib/projectRegistry.ts`（`workflowEventFromSummary` / `mergeRegistryProjects`），ProjectSidebar 与 WorkbenchPage 共用同一合并口径。
- WorkbenchPage 共享拉取 `/api/v1/projects` 注册表（30s 缓存、60s 周期），ProjectSidebar 通过 `registryProjects` prop 使用；不再由侧栏独立拉取。
- `selectedProjectEv` 改为从 workflowEvents + registry 合并结果查找：仅注册表存在、尚无 workflow/DAG 的空项目选中后主区正常显示项目概览/0 任务/空房间，不再“左侧能选、主区空白”。
- 测试：新增 `project-registry.test.mts` 2 项；node 301/301；默认 vitest 8/8；tsc 0；i18n `DICT=4367 缺=0 重=0`；build 861 modules。
- L1 instance live mock：注入仅注册表项目 `Registry Only Test`（Projects 45），侧栏出现并可选中；主区显示项目头、`0 task(s)`、空房间，无“Select a project”空白、0 pageerror（`internal notes`）。
- 边界：registry-only 项目进入工作流/任务总图仍取决于后端 workflow 真实数据；不伪造任务/DAG；下次继续 inbox 分页/HITL/其他 gap。

## 0.5.2-beta9.396（2026-12-19）：DSH 插件 enable/disable UI 补齐

- `startWorkerDshPluginOperation` 扩展 action `enable | disable` 与 `plugin` 字段，按 Controller 现役 `cordis.patch.yml` 禁用覆盖契约提交；仍走统一 operation task 轮询与缓存失效。
- `WorkerDshPluginsPanel`：
  - 依据 `patchLayer` 的 `{id, disabled:true}` 派生插件禁用态；A 列对已禁用插件显示 `已禁用` Tag。
  - 每行新增 启用/禁用 按钮及二次确认；核心适配器（`agentteams-teamharness*`）禁止从 UI 禁用，但若已被外部禁用仍可启用。
  - 操作结果仍由既有任务轮询刷新插件库存/entry surface，不新增写路径。
- 新增 `lib/dshPluginPatch.ts` 与 `tests/dsh-plugin-toggle.vitest.test.ts`（helper 禁用检测 + enable 请求 action/plugin body）。
- 验证：tsc 0；node 299/299；默认 vitest 8/8；dsh-plugin-toggle 2/2；model-catalog 2/2；paging 2/2；topology 19/19；kanban 2/2；a11y 13/13；i18n `DICT=4367 缺=0 重=0`；build 860 modules；L1/L2 instances `.396` 热更新。
- 边界：未在 live worker 上实际执行插件启停（避免改动正在测试的 DSH worker）；Controller 现役 image 代码已含 enable/disable，待安全窗口做写入验证。

## 0.5.2-beta9.395（2026-12-19）：任务列表 >200 分页收口（service/controller/connector/前端）

- 服务端契约（AgentTeams 本地分支 `feat/task-list-pagination-20261219` @ `d9be4a3c1`，镜像 `task-pagination-20261219`）：service task.list 增加 `offset`，响应 additive 增加 `limit`/`offset`/`has_more`；默认 50/上限 200 与未带 offset 的旧单页路径保持；`has_more` 保守表示底层还有行（worker/ACL 在查询后过滤，客户端按有效 limit 推进）。
- Controller：gateway 白名单转发 `offset`；内部 `ListProjectTasks`、sync/reconcile、ListTaskDocs 同步改为分页聚合/去重，避免元数据镜像、项目关闭检查和任务恢复只看前 200/50 行；operation catalog 与 task skill 文档加入 offset。
- Connector：新增 `task_paging.fetch_all_tasks`；`projects_workflow` 全局/逐项目任务枚举与 `attention_api` 全链路翻页；移除 attention 的 200 条硬切；旧 service/controller 无 `has_more` 时保持单页兼容。
- 前端：`fetchProjectServiceTasks` / `fetchProjectWorkflow` 的 task/v1 回落统一走 `fetchAllTaskRows`（`limit=200&offset=0` 起页，按服务端有效 limit 推进、按 id 去重、500 页保护）；旧 Controller 静默丢 offset 时仍按单页工作。
- 测试：service task 分页 handler + service 全量 `go test ./...`；controller gateway 白名单 + client 分页 + controller 全量 `go test ./...`；connector 新增 `test_task_paging.py` 3 项、`projects_workflow` 分页整合 1 项，全量 **1060 passed**；前端新增 `workflow-task-paging.vitest.test.ts` 2/2；node 299/299、默认 vitest 8/8、model-catalog 2/2、topology 19/19、kanban 2/2、a11y 13/13、i18n 4361、build 859 modules。
- 镜像：`agentteams-service:task-pagination-20261219`、`agentteams-controller:task-pagination-20261219`、`agentteams-embedded:task-pagination-20261219` 本地构建完成（不 push）；尚未替换 live 容器（避免打断当前测试会话），部署顺序 service → controller/embedded → workbench。
- 边界：未提供跨 ACL 的精确 `total`；`main_task_id`/`task_kind` 请求过滤未新增；`ListTeamTasks` 当前无调用方未改分页；live 尚未切新镜像。

## 0.5.2-beta9.394（2026-12-19）：平台模型目录（Model Catalog）只读接入

- 新增 `api/domains/modelCatalog.ts`：`fetchModelCatalog` / 类型，消费 Controller `GET /api/v1/model-catalog`（模板库 + entries），支持 provider/model/templateId 查询；空参数不发送。
- Models 页新增“平台模型目录”入口 + 90vw Drawer：显示目录版本、模板数、只读标记、搜索、刷新；模板表展示模型/提供方/上下文窗口/最大输出/输入模态/工具调用/推理/计费/过期，展开行显示 provenance/source/unknownFields；有 entries 时显示条目表（provider/model/template/能力/计费/provenance）。
- 降级：404 显示“模型目录端点未部署”、403 显示“当前身份无权读取模型目录”、其他显示加载失败并可刷新，不阻塞原网关配置页；旧 Controller 无端点时安全退化。
- 测试：新增 `model-catalog.vitest.test.ts` 2/2（路径/查询编码/空参数）；tsc 0；node 299/299；默认 vitest 8/8；topology/service-merge 19/19；kanban 2/2；a11y 13/13；i18n `DICT=4361 缺=0 重=0`；build **859 modules**；L1 instance live 目录 197 模板/版本 2026.12.16.1、搜索 qwen3.8 命中 2 行、0 pageerror；mock 404 降级文案通过；L2 instance 端点 200。
- 边界：ModelPicker/ModelAccess 的目录元数据映射未做；L2 的管理导航仍不暴露 Models 域；模板/条目写入不在本只读切片；entries 当前 live 为 0。

## 0.5.2-beta9.393（2026-12-19）：任务源统一——nodes/taskDetails 共用单一派生器

- 新增 `lib/workflowTasks.ts`：`workflowTaskEntries` / `tasksForEvent` 统一 nodes-only、details-only、两者都有三种事件；node.id/node.task 与 taskDetails.task_id 忽略大小写匹配，detail 字段优先（状态/标题/验收/任务房），缺失字段由 node 补，无 detail 的 node 合成任务行，无 node 的 detail 追加。避免同一条任务在两代际间重复或漏算。
- 替换消费方：Board `boardTasksFromEvents`、项目工作流作用域/项目头计数、ProjectSidebar 子任务、拓扑 `topologyModel`、AggregateTopology、NodeDetailPanel、TaskInspectionDrawer、WorkflowOverviewDrawer 巡检定位；历史 Kanban `eventsToBoard` 同步走统一派生，并恢复 execution 行的 `parentTaskId=main_task_id`（此前恒 undefined）。
- 测试：新增 5 条 `workflow-task-source` 断言（nodes-only、details-only、mixed 大小写、node.task 解析、项目作用域计数），node **299/299**；tsc 0；默认 vitest 8/8 + topology/service-merge 19/19 + kanban-task-source 2/2；a11y 13/13；i18n `DICT=4348 缺=0 重=0`；build 857 modules。
- 边界：`/board` 仍走第二套 Kanban（本轮仅修任务源与 parentTaskId）；registry-only 项目主内容、META cutover、Model Catalog、DSH enable/disable、HITL 行内审批/审计、inbox 分页仍开放。

## 0.5.2-beta9.392（2026-12-19）：本地身份视图彻底重置 + 外部 Agent ownerHuman/delegatedTeams 适配

- 身份切换：`handleIdentityReset` 在 `onLoginSuccess` 之外清掉 activeRoom、messages/messagesEnd/hasMore、selectedProject/selectedTeam、expandedProjects、roomsByProject、任务看板开合、全局搜索、pending jump 等旧账号视图状态；`onLoginSuccess` 本身也清 activeRoom/selectedRunId；导入配置成功后走同一路径（不再只 refreshConfig）。
- 外部 Agent：创建表单新增归属人（Owner Human，默认当前 controller-auth.name，可选 L1 Human 列表）与委托团队（可选多选）；请求体带 `ownerHuman` 与 `delegatedTeams`，详情显示归属人/委托团队。后端 assistant/worker 的 ownerHuman 必填约束现可由工作台满足；ManagePage 传当前 Human 与 L1 humans 列表。
- 英文修正：通用按钮 `tr("创建")` 英文从 `Created` 改为 `Create`。
- 测试：tsc 0；node 294/294；默认 vitest 8/8 + account-identity-cache 1/1；a11y 13/13；i18n `DICT=4348 缺=0 重=0`；build 856 modules；L1 instance mock 外部 Agent 创建请求实测 `ownerHuman=admin`、`delegatedTeams=["deepteam"]`、`role=assistant`，UI 创建成功且无 pageerror；账号切换 mock 重新验证 pending 清空/rooms 重取；L2 instance `.392` version-ok。
- 边界：任务列表 >200 分页、registry-only 项目、`/board` 第二套 Kanban、任务源一致性、META cutover/workflow DAG/traces/provenance、HITL 行内审批/审计、Model Catalog 接入、DSH 插件 enable/disable、通知 inbox 分页仍未做。

## 0.5.2-beta9.391（2026-12-19）：多账号切换状态/缓存收口 + 项目工作流面板刷新

- 账号切换：Accounts “切换”成功后走 `onLoginSuccess`（清 rooms / workerTree / adminData / workflowEvents / attention / pending，再重取），不再只刷新 config 留下上个账号数据；Account API 成功切号仍清 requestCache + memory LRU。
- Matrix 登录：新增 `loginWorkbenchAccount`，登录成功后统一 `clearAll()` + `lruClear()` + `invalidateTags(["auth-status"])` + profile 事件，避免 `onLoginSuccess` 清 React state 后又被前端 TTL 缓存顶回旧账号数据；profile 事件补 `dispatchEvent` 能力判断（Node shim 安全）。
- 项目工作流面板：service 任务行不再只在 project id 变化时取一次；workflow 快照更新、TaskInspectionDrawer `onDone`、MetaEditorModal `onSaved` 都会触发重新取数（保持同项目时不闪空态），修复服务行覆盖新状态/巡检与备注回写后本地仍陈旧。
- 统一入口：已核对入口双槽（LAN/WAN）+ `address_mode`（auto/lan/wan）+ 每槽服务认证/basic/bearer 设置面仍在；多账号页现有 Switch/Rename/Remove 与切换验证由 mock accounts + mock activate Playwright 走通，确认切换后旧 pending 被清并重新拉 rooms。
- 测试：tsc 0；node **294/294**；默认 vitest 8/8 + new `account-identity-cache` 1/1；a11y 13/13；i18n `DICT=4342 缺=0 重=0`；vite build **856 modules**；L1/L2 instances `.391` 热更新；Projects 面板选中项目 smoke、账号切换 mock、SSE 缓存穿透等 Playwright 验证通过。
- 边界：registry-only 项目选中后主内容、`/board` 第二套 Kanban、Board/项目头/侧栏/拓扑任务源一致性、task List >200 分页、META cutover/workflow DAG/traces/provenance、统一 pending 中 legacy approval 的行动按钮仍未修。

## 0.5.2-beta9.390（2026-12-19）：统一审批源与 @我 房间级待办——legacy /room-approvals 进池、同 event 去重、通知中心 SSE 绕缓存

- 审批源收口：`/room-approvals`（Worker Tool Guard 文本审批）现在 bootstrap 并 30s 对账进入统一 pending；`approval_request` SSE 立即 upsert，`approval_resolved` 带 `event_id` 精确 resolve。runtime 结构化审批与 legacy 文本审批按同一 Matrix event 去重（runtime 为规范源）；runtime 终态同时封掉 legacy companion id，防止滞后列表复活旧待办。
- 顶栏口径：L1 instance 从 `0 approvals`/首页 `Pending Approvals 1` 变为顶栏 `1 approvals`、pending 列表实际 1 条 approval；`/room-approvals` 列表被截断（`count > 返回页`）时不做缺失移除，完整页才清 legacy 影子（用 remove 而非永久 expire）。
- @我 收口：pending mention 改为按 `rooms.unread_highlight` 全局生成、一房一条（包含未打开房间），移除 RoomChatCore 按活动房间逐消息写入；L1 instance 顶栏 `4 rooms @you` + 1 approval = `Pending (5)`，列表显示 4 条 @你 + 1 条审批，与顶栏一致。
- 通知中心刷新：SSE / 手动刷新 / tab 激活统一先失效 `inbox` + `room-approvals` 缓存再加载；inbox 30s、mentions 30s、approvals 15s 缓存不再吞掉事件驱动刷新。
- Connector：`approval_request` SSE 增 `event_id`；`approval_resolved` 增被移除项的 `event_id`（空项为空串），保持旧字段；新增 4 条测试。connector 全量 **1056 passed**。
- 测试：tsc 0；node **294/294**（新增 legacy approval/event 去重/room mention 用例）；默认 vitest 8/8；a11y 13/13；i18n `DICT=4342 缺=0 重=0`；vite build **856 modules**；L1 instance Playwright：Pending(5) 列表与顶栏一致、mock `approval_request`→`approval_resolved` 精确清除、runtime/legacy 同 event 去重；L2 instance .390 页面 0 pageerror。
- 边界：账号切换/登录缓存、ProjectWorkflowPanel 本地 serviceRows 陈旧、registry-only 项目主内容、`/board` 第二套 Kanban、Board/项目头/侧栏/拓扑任务源不一致、task List >200 分页、META cutover/workflow DAG/traces/provenance，以及热重载首屏竞态仍未修。

## 0.5.2-beta9.389（2026-12-19）：任务/待处理数据流补齐——50 条静默截断、L2 attention 枚举与局部失败误删

- 任务枚举截断根治：`projects-workflow` 与 `/attention` 的 task/v1 列表调用显式带 `limit=200`（service `List` 默认 50/上限 200）；前端项目任务回落同样显式带 `limit=200`。L1 instance 全局任务从 **50** 变为 **123**，任务看板 `123/123`；此前 123 里有 43 条 main 任务在页面不可见。
- L2 attention：全局 `/api/v1/tasks` 403 时改为枚举可见项目 + 逐项目 `/api/v1/tasks?project_uid=...&limit=200`，复用项目列表供 legacy pass；L2 instance L2 `/attention` 不再整域报 403/`items=[]`（现 `errors=[]`、真实数据可用）。项目任务列表回落也显式取满 200。
- 待处理防误删：workflow 降级到 Matrix 投影时不再拿缺少 `interrupts` 的集合做整表 expire；`/attention` 携带 `errors[]`（局部/逐项目失败）时只 upsert、不清空旧 attention/room 影子，避免一次瞬时 403/500 永久丢失待办。
- 工作流刷新链路：SSE `task_status`、手动刷新、tab 切换/看板入口均改为强制穿透前端 30s 缓存；补一条 36s 慢对账，覆盖 task/v1 状态没有 SSE 生产者的空白（>30s 前端缓存 TTL，仍受可见性门控）。
- 首页任务进展：`active` 按进行中统计、`paused/failed/error` 归阻塞、`completed/done/success` 归已完成；L1 instance 由 `0 Running/44 workflows` 变为 `40 Running/4 Completed/44 workflows`。
- 测试：tsc 0；node **290/290**（新增 workflow-stats 纯函数测试）；默认 vitest 8/8；a11y 13/13；i18n `DICT=4342 缺=0 重=0`；connector 定向 **46 passed**（新增 L2 `/tasks` 403 → 项目任务回落）；vite build **853 modules**；L1/L2 instances Playwright 实测（任务板 123/123、L2 attention errors=[]、pending 局部失败/降级后仍保留）。
- 边界：task List 仍无 cursor/offset/total，服务端超过 200 条会再次截断，后续需后端分页；legacy room approvals 仍未合并进统一 pending 计数/列表，@mention 房间级计数与列表仍不同源，账号切换只清半边链路，`TASKFORGE_META_CUTOVER` 的 meta 读写契约仍待修。

## 0.5.2-beta9.388（2026-12-19）：结构化运行时工具审批并入统一待处理池 + qwen3.8-flash alias

- Connector：room_message SSE 的 `event` 新增清洗后的 `approval` 摘要（identity / status / display 字段，剥离 `parameters` 与未知键，支持 `m.new_content` 编辑事件）；复用既有 SSE，不加新路由。
- 前端：运行时工具审批进入统一 pending store（顶栏待处理角标、通知中心「待处理」、系统通知、去房间）。稳定 id `runtime:room:sender:request:context`；活动房间时间线与非活动房间 SSE 共用同一 transition；approved/rejected/cancelled/expired 精确移出；仅落盘摘要，不保存 `parameters`；pending 标题显示工具名。
- 对齐：AgentTeams v1.3.0/main（#1935）与 Dashboard #401 的 `qwen3.8-flash` 内置模型 alias 补入模型目录（17 个 builtin，保留 qwen3.6-plus）。
- 测试：tsc 0；node 289/289；默认 vitest 门 8/8；a11y 13/13；i18n DICT=4342 缺0重0；connector 定向 18 passed + sync 套件 129 passed；vite build（852 modules）。
- 边界：HITL 审计上报仍需后端写路径（本轮未做）；非活动房间离线 bootstrap 仍依赖现有 `/room-approvals`/打开房间，实时路径已覆盖。

## 0.5.2-beta9.387（2026-12-19）：工作流拓扑手势/光标锚点与展示优化（Figma/OpenPencil 画布约定）

- 共享拓扑视口层：滚轮/触控板双指滑动平移，Shift+滚轮横向平移，Ctrl/⌘+滚轮或捏合以光标为锚缩放；不引入显式模式开关；拖动空白/触屏单指平移、触屏双指捏合、中间键拖拽；节点点击与拖拽互相不误触，手势结束后抑制 trailing click。
- 真实 Fit：按可见节点实际包围盒居中适配，移除 0.7 的假 fit 下限与固定 3 层宽度；保留 100% 重置；项目根子树按包围盒多列打包（L1 instance 的 43 个项目由单列变为 5×9），初始仅在用户未交互时自动 fit。
- 打包/切换修正：换行宽度按画布宽度自适应（窄屏不再强制 1160 造成横向裁切）；分组标签锚定到该组第一个项目；自动 fit 在数据 identity 变化、未交互的 resize/orientation 变化时重算，展开子拓扑不抢视口。
- 键盘/可访问性：+/-、0、F、方向键、Shift+方向键；节点改为原生 button 并补 aria-label/aria-expanded/aria-pressed；键盘聚焦自动平移到可视区；工具栏 aria-label；reduced-motion 下关闭 SVG 流光 animate；TopologyView 复用同一视口层并补 fit/焦点。
- 测试：tsc 0；`node --test tests/*.test.mts` **284/284**（新增 `topology-viewport` 6 项 + `aggregate-layout` 4 项）；默认 vitest 门 8/8；a11y 13/13；i18n `DICT=4342 缺=0 重=0`；vite build（851 modules）；L1/L2 instances Playwright 实测（滚轮平移、Ctrl/⌘+滚轮锚点、Shift+滚轮、触屏平移/双指捏合、fit/100%、节点点击）。

## 0.5.2-beta9.386（2026-12-19）：聊天草稿附件预览与活动执行媒体 steer（Dashboard #355 对齐）

- 本地文件选择/拖拽先进入草稿附件栏，不再即时上传；图片显示缩略图，文本/PDF/PPT 可通过现有 FilePreview 本地预览，发送前可单独移除。
- 发送时先上传并发送附件，再发送文本/引用；活动执行中按 `steerMedia`（直聊）或 `group_steer_media`（群聊）能力附带 direct/group media steer 控制，文件发送失败时保留草稿。
- FilePreview 支持直接读取本地 `File`，不依赖已上传的 mxc/HTTP 地址；本地草稿预览隐藏下载按钮。
- 发送期间加锁，避免重复 Enter 重复上传；部分成功或并发新增只移除实际发送的文件，失败草稿保留；群聊 media steer 同时要求 `group_steer` + `group_steer_media` 且回复属于当前 run。
- 测试：tsc 0；`node --test tests/*.test.mts` **274/274**；新增 `execution-control` 媒体 steer/回复目标用例与 `attachment-file` 图片判定用例；默认 vitest 门 8/8；a11y 13/13；i18n `DICT=4339 缺=0 重=0`；vite build（848 modules）。

## 0.5.2-beta9.385（2026-12-18）：Worker 失败信息脱敏与外部管理门控补齐 + 成员刷新缓存竞态

- Dashboard #367 对齐补齐：`retrying` / `create_failed` 不再展示原始 registry `message`，仅保留安全的镜像拉取摘要；失败/外部管理限制覆盖 Worker 详情、运行配置面板、团队列表的 ensure-ready 与独立 Worker 模型弹窗，避免通过 toast 链接或其它入口绕过。
- 成员实时刷新修复：`requestCache` 增加可选 `dedup:false`；`fetchRoomInfo(roomId, true)` 强制刷时不再复用旧的在飞 `/info` Promise，旧请求的 finally 也不会误删新请求。
- 清理：删除脆弱的 `worker-lifecycle-wiring` 源码 grep 测试、移除未使用字段 `WorkerInfo.lastTaskSummary` 与 `SubagentDisplay.action`。
- 测试：tsc 0；`node --test tests/*.test.mts` **271/271**；新增 `request-cache-dedup.test.mts`，更新 worker-lifecycle 脱敏用例；默认 vitest 门 8/8；i18n `DICT=4335 缺=0 重=0`；vite build。

## 0.5.2-beta9.384（2026-12-18）：Worker 生命周期失败摘要与外部管理动作门控（Dashboard #367 对齐切片）

- Worker 详情显示 `retrying` / `create_failed` / `Failed` 的生命周期失败摘要；镜像拉取错误只回显镜像名与 HTTP 状态，避免原 message 泄露 registry 凭据。
- 外部管理 Worker（`containerManaged=false`）显示“外部管理”标签，并禁用唤醒/休眠/重启/拉起就绪等容器动作；删除仍保留。
- 测试：tsc 0；`node --test tests/*.test.mts` **271/271**；新增 `worker-lifecycle.test.mts` 与 wiring 源码断言；默认 vitest 门 8/8；i18n `DICT=4335 缺=0 重=0`；vite build。

## 0.5.2-beta9.383（2026-12-18）：LAN 入口证书根指纹与下载（Dashboard #387）

- 入口 LAN HTTPS 为本地自签证书时，在设置页显示根证书指纹并提供 `.crt` 下载；仅在安全上下文、且服务端返回生成证书时展示，避免不安全入口伪造信任信息。
- 根证书缺失时仍显示指纹但不提供下载链接；与 Dashboard #387 保持同一安全前提，不改变证书签发/上传流程。
- 测试：tsc 0；`node --test tests/*.test.mts` **268/268**；新增 `entry-tls.test.mts` 覆盖安全上下文、生成标记、指纹与 data URL；i18n `DICT=4330 缺=0 重=0`；默认 vitest 门；vite build。

## 0.5.2-beta9.382（2026-12-18）：上下文用量紧凑显示 + 晚到快照一次重试（Dashboard #380/#390）

- Dashboard #390：上下文用量的已用/窗口数字改为 K/M 紧凑显示（最多 1/2 位小数），占比保留一位小数，极低占比显示 `<0.1%`；`unavailable` 但已有合法窗口时显示 `0 / window · 0%` 摘要，不再重复提示“暂无样本”。
- Dashboard #380：回复完成（`sending true→false`）后首次上下文查询若仍有 Agent 为 `unavailable`，1 秒后只补查一次；错误行、换房/卸载/新发送会清掉定时器，不引入常驻轮询。
- 测试：tsc 0；`node --test tests/*.test.mts` **265/265**；`chat-context.test.mts` **8/8**（新增 K/M、百分比边界、晚到快照判断）；默认 vitest 门；i18n `DICT=4327 缺=0 重=0`；vite build。

## 0.5.2-beta9.381（2026-12-18）：子智能体身份与任务标题（Dashboard #389）

- 运行时 `tool_call` 块保留 `subagent_action` / `subagent_target`，过程折叠条展开行把子智能体工具显示为「创建子智能体 · 目标」等可读标题；同时兼容 native `spawn_agent` + `arguments.target` 与 normalized `subagent_action` 两种 runtime 形态。
- 未识别的工具继续显示原工具名；补充 6 个子智能体动作 i18n 词条（创建/发送消息/恢复/等待/关闭/通用操作）。新标题长文本截断并用 title 展示完整值。
- 测试：tsc 0；`node --test tests/*.test.mts` 263/263；`chat-run-blocks.vitest.test.ts` 25/25（新增解析、分类和渲染用例）；i18n `DICT=4327 缺=0 重=0`；vite build。

## 0.5.2-beta9.380（2026-12-18）：typed run ending 去重 + 任务房成员实时刷新

- 对齐 Dashboard #388：运行时块新增 `end`（`completed`/`quiet`/`failed`/`cancelled`）；`completed`/`quiet` 不再回落正文，也不生成重复结束气泡；`failed`/`cancelled` 走现有运行结束条。旧 `error` 仍只接受 `cancelled`/`failed`/`quiet`，并兼容 `message` 与嵌套 payload 标题。
- 对齐 Dashboard #399：SSE `room_list_update` 检测到 `member_count` 变化时，按需强制重取 `/matrix/rooms/{id}/info`，同步房间列表与当前 `activeRoom` 的成员表；切换房间时用房间级请求序号丢弃过期响应。成员条、@ 提及和上下文用量即时看到新 Worker。
- 测试：tsc；`node --test tests/*.test.mts` 263/263；`chat-run-blocks.vitest.test.ts` 22/22；默认 vitest 门；i18n `DICT=4321 缺=0 重=0`；vite build；新增 `room-membership.test.mts` 3 项。

## 0.5.2-beta9.379（2026-12-18）：首页身份行按真实 Controller 认证级别显示

- 首页身份行改为使用已解析的 Controller 权限级别（L1 全量/L2 授权范围），不再只根据是否配置 `controller_token` 推断；Matrix L1 管理员（如 L1 instance）显示「Controller L1 全量」，L2 保持「Controller L2 授权范围」。
- `/controller-auth` 未返回时保留 `controller_token` 回退，兼容旧控制器和首次加载；登录、凭据选择与任务 ACL 行为不变。
- 测试：tsc；node 260/260；相关 vitest 门；vite build（851 modules）；L1 instance（L1）/L2 instance（L2）首页身份行实测。

## 0.5.2-beta9.378（2026-12-18）：Worker/团队列表统一使用共享头像

- 新增共享 Worker 头像读取 hook：优先 Controller 共享存储，未设置时回退 Matrix profile；Manage 团队列表（团队图标=Leader 头像）、成员行与 Worker 详情头部同源，避免头像更新后 Matrix 同步/房间刷新前出现两个不同头像。
- Worker 头像保存时广播失效事件，列表与详情立即重读同一共享头像；按 Worker 名缓存并去重请求，读取失败保持 Matrix/首字母回退。
- 说明：团队目前没有独立头像字段；团队行头像表示 Leader 的 Worker 头像，设置 Leader 头像即可更新团队图标。
- 测试：tsc；i18n 缺 0 重 0；node 260/260；vitest 门（task-handoff-retry 8/8、a11y 13/13）；build；L1 instance 浏览器 mock 验证团队行、成员行与详情头像字节一致（共享头像 fixture）、0 pageerror。

## 0.5.2-beta9.377（2026-12-18）：失败首轮任务派发的恢复入口（AgentTeams #1958 / Dashboard #402）

- 任务详情 Sheet / 任务巡检抽屉新增失败首轮 handoff 提示：主任务 `pending` 且任务资源返回 `task.notifications.handoff.status=failed` 时展示错误；仅在控制器为管理员/所属 Manager 发放 `retryNativeId` 时显示「重新派发原任务」。
- 重试调用 `POST /api/v1/tasks/{id}/retry-handoff?team=...`（body `{nativeId}`），与 Dashboard #402 同语义；成功后刷新通知并提示，失败显示服务端错误信息。
- 任务详情每 5s 轮询任务资源（只在抽屉打开且主任务 `pending` 时）；旧控制器无 `notifications.handoff` 或 404 时静默不显示；新增 API 域测试 8 项（路径/team、404 隐藏、非法 nativeId 拒绝、POST body）。

## 0.5.2-beta9.376（2026-12-18）：结构化 HITL 答复 + secure-input

- `org.agentteams.approval` 工具审批卡（RuntimeApprovalCard）：批准/拒绝、severity/risk/parameters、结构化 `com.agentteams.answer`（kind=tool_approval，带 context_id/agent_id/actor/tool_name）或旧 runtime 命令映射；`needs receipt` 状态由时间线归并（审批终态 / 自己的答复提交），不把发送成功当作 Agent 已接受。
- `org.agentteams.run` confirmation 扩展：questions/options/multi_select/requested_of/reply_format/status/severity/risk_details；Ask User 选项+自由输入 → `com.agentteams.answer`（kind=ask_user，lossless responses）；独立答复提交、终态回执、requested_of 门控；legacy 卡仍保留 Matrix 回复提示；带结构化 confirmation 的 attention 不再生成旧启发式 pending/决策卡，避免双卡。
- secure-input：精确单行 `[secure_input:<32hex>]` 卡片（仅 Matrix L1 会话），浏览器 WebCrypto AES-256-GCM + RSA-OAEP-SHA256 加密，BFF `GET/POST /agentteams-proxy/secure-inputs/{id}[/submit|cancel]` 始终使用用户 Matrix token、32hex/无 query/no-store/65s/12KiB、不跟随 3xx、状态原样透传；聊天只发非敏感回执，凭据不进消息/日志。
- 修状态恢复：重开插件恢复上次房间时先预置 displayed-room 守卫再取消息，恢复的房间不再先显示“暂无消息”。
- 测试：BFF pytest 7 项；全量后端 1043 passed；node 260/260；vitest chat-run-blocks 18/18、hitl-protocol 3/3、a11y 13/13；Playwright mock（L1 instance）验证 secure-input 信封可解密、聊天发送中无明文、tool_approval/ask_user 载荷字段正确、0 pageerror。
## 0.5.2-beta9.375（2026-12-18）：附件 PDF/PPT/PPTX 预览

- FilePreview 新增 PDF / PPT / PPTX 分支（50MB 上限）：PDF 沿用 QwenPaw 宿主同款浏览器原生 `<embed type="application/pdf">`；PPT/PPTX 使用纯前端 `@web-ppt/core`（0.8.0，MIT）解析并以 SVG 渲染，支持 .ppt 与 .pptx，不依赖 LibreOffice / 服务端转换。
- 单文件 bundle 内联 PPT 渲染器（无动态 import），PPT 页可上一页/下一页；SVG 注入前移除 script/foreignObject/事件属性/外链导航；解析失败保留下载兜底。文件页 previewable 新增 pdf/ppt/pptx。
- 说明：QwenPaw 宿主当前没有插件可调用的文件预览 API，且其 FilePreview 不支持 PPT；PDF 使用宿主同款原生 embed，未新增 PDF 第三方库。
## 0.5.2-beta9.374（2026-12-18）：L2 团队所有者可改自有团队 Worker 头像

- 工作台 Worker 头像入口门控从 L1-only `canControl` 改为 `canManage`（L1 或 L2 自有团队），与 Controller 新的 L2 作用域校验对齐；L2 的本人头像继续走 Matrix profile。
- AgentTeams `feat/worker-avatar-shared` @ `59c86403c`：L2 human 只能改自己 accessibleTeams 内 Worker 的头像，越权 Worker 返回 404；L1 admin 不受限；team leader/worker/L3 不可写。live 集成分支已 cherry-pick 两个头像提交并换装 `extperm-20261227-avatar`。
## 0.5.2-beta9.373（2026-12-18）：Worker 头像共享（A→B）

- 上游 AgentTeams 分支 `feat/worker-avatar-shared`（基于 main `bc66b6bd5`，commit `4818bd799`）：新增 `GET/PUT /api/v1/workers/{name}/avatar`；Controller 共享 OSS 存储（`agentteams-config/avatars/workers/<name>`）+ 用 Worker 自己的 Matrix token 上传媒体并写 profile avatar_url；写入仅 Controller admin，读取沿用 Worker 读权限；Matrix 同步失败仍保留图片并返回 `matrixSynced:false` / `matrixError`。
- 工作台：Worker 详情新增 L1「更换头像」入口；打开详情时读共享头像（404 回退 Matrix 头像）；选择器提供 Dashboard PR #275 的 8 款模型娘预设（160×160 WebP 内联，保留许可与署名）和图片上传；保存后经 Controller 同步 Matrix。新增 `workerAvatar` API 域与 `WorkerAvatarEditor`。
- 边界：Controller 分支尚未并入 live（QP001 仍 beta1）；Manager 头像、删除/重置头像、服务端预设目录未做；仅 Worker。
- 测试：AgentTeams `go test ./internal/server`（含 6 个 WorkerAvatar 用例）与 `go build ./cmd/controller`；工作台 tsc、i18n、node 250、a11y 13/13、build。
## 0.5.2-beta9.372（2026-12-18）：Steer / 停止单 Agent（AT 1.3.0）对齐

- 解析消息 `com.agentteams.execution`；1:1 房间活跃执行时出站文本自动附带 `com.agentteams.control` steer；群聊按 @ 提及（或房间仅一个 Agent）附带 `com.agentteams.group_control`。
- composer 显示「执行中」bar：直聊单按钮 stop，群聊逐个可停 Agent；stop 直发控制不重复 steer。
- 新增 `execution-control.test.mts` 6 项纯函数测试。
- 测试：前端 node 250/250；tsc；i18n；build；后端无改动（1036）。

## 0.5.2-beta9.371（2026-12-18）：Agent 展示名（Dashboard #287）对齐

- Worker 树透传 `workerName`/`identity`；前端 `workerDisplayName()` 优先显式 workerName，其次解析 IDENTITY.md `Name:`（跳过 fenced code 与模板占位），最后回落 CR 名；新增 `worker-display-name.test.mts`（3 项）。
- 接入：Worker 详情标题/通知、团队树成员行与搜索、Worker 会话下拉、首页新任务 leader、命令面板、上下文面板。
- 测试：后端 1036（teams/structure 增加 identity 断言）；前端 node 244/244；tsc；i18n；build。

## 0.5.2-beta9.370（2026-12-18）：头像功能审计加固（Human Matrix profile + 校验 + 共享缓存）

- 明确范围：只改当前登录 human 的 Matrix profile（非 Worker/Manager；上游 Worker/Manager 头像仅 Dashboard 本地存储，无共享通道）。
- 服务端：`/matrix/upload` 支持 `purpose=avatar`，校验 PNG/JPEG/WebP/GIF、≤2MB、文件魔数；profile 路由抽取 whoami/目标 helper 去重；7 项回归测试（GET/PUT/401/400/502/校验/魔数）。
- 前端：`ProfileAvatarEditor` 与顶部头像共用 module 级缓存 + in-flight 去重（头部/设置各挂一次只发 1 次 `/matrix/profile/me`）；切账号/登录/导入配置统一事件刷新。
- 测试：后端 1040+（本分支全量）passed；前端 node 全量；tsc；i18n；build。

## 0.5.2-beta9.369（2026-12-18）：宿主左侧导航名称改为 AT工作台

- 与登录线 beta5 / 对齐线 beta1 同步：QwenPaw 左侧菜单条目由「团队工作台」改为「AT工作台」（`registerRoutes`/`menu.add` label；英文模式仍走 translate → AgentTeams Workbench）。

## 0.5.2-beta9.368（2026-12-18）：未来分支并入登录安全加固 + 个人头像；基于对齐分支

- 合入登录线 0.5.2-beta4：凭据落盘加密（QwenPaw secret_store，`ENC:`）、换 Matrix 用户/切账号/L2 清旧共享 controller_token/console_session、读取时一次性迁移明文凭据、账号切换清前端/controller 缓存。
- 对齐 Dashboard 个人头像：`/matrix/profile/me`、`/matrix/profile/avatar`（复用 `/matrix/upload`）；设置页「更换头像」+ 顶部头像/显示名。
- 本分支基于 `feat/workbench-0.5.2`（0.5.2-beta1 对齐分支）并保留 beta9 全量功能（秘书任务工具/KB/产物等）。
- 测试：后端（含登录线安全测试）通过；前端 node 全量通过（含 v4 信封/上下文测试）；tsc；i18n；build。

## 0.5.2-beta9.367（2026-12-18）：移植登录线 v4 加密备份（每次导出密码，对齐鸿蒙 App）

- 完整备份导出/导入改为每次密码的 v4 自包含密文信封（AES-256-GCM；PBKDF2-SHA256 派生 KEK 包裹随机 CEK）；明文凭据不进响应、密码不落盘；旧明文/错密码/篡改 400 可读错误。
- 删除持久备份密码（export_key.json / `/config/export-password*`）与设置页旧密码状态/设置/清除 UI；导出弹窗先输本次密码再出密文；导入弹窗输入导出时设置的密码；独立宿主（local）同格式（WebCrypto）。
- 与登录线（0.5.2-beta2）同源；本分支既有的 L2 管理入口隐藏/无管理员提示保持。
- 测试：后端 `pytest tests/` 1025 passed；前端 node 241/241（含 v4 WebCrypto roundtrip）；a11y 13/13；tsc；i18n 4254 缺0 重0；build。

## 0.5.2-beta9.366（2026-12-18）：会话上下文用量环 + 压缩/取消（Controller 1.3.0 / Dashboard #390）

- 聊天输入框左侧新增上下文用量环（阈值 <50% 绿 / ≥50% 黄 / ≥65% 橙 / ≥80% 红；群聊取房间内已知 Agent 最大占比并显示成员图标）；点击打开面板：逐 Agent 显示状态、已用/窗口 token、不可用/不支持/只读说明。
- 动作：压缩…（二次确认，提示摘要可能遗漏细节、Matrix 聊天历史保留）；队列中「取消排队」；排队/压缩中/繁忙时面板可见时每 3 秒刷新，空闲不轮询；进房、回复完成、手动刷新也会刷新。
- 身份发现：Worker 列表 + Manager 列表（L2 无 Manager 权限时忽略），与房间成员求交；`GET/POST /api/v1/chat/context[/compact|/cancel]` 经 Controller 代理。
- 测试：前端 node 239/239（+6：比例/阈值/轮询相位/状态映射/成员求交/manager 解析）；a11y 13/13；tsc rc0；i18n DICT=4264 缺0 重0；build OK。
- 备注：live QwenPaw 运行时当前返回 `{status:"unsupported"}`（Context 能力未启用），面板如实显示「不支持」。

## 0.5.2-beta9.365（插件更名：AgentTeams Workbench / 中文 AT工作台；宿主显示名 AgentTeams）

- 插件 `name` 改为 **AgentTeams**（QwenPaw 宿主侧边栏/插件列表显示名）；新增 `name_i18n`（`zh-CN`: **AT工作台**、`en-US`: **AgentTeams Workbench**）。
- 工作台内标题 i18n：中文 **AT工作台** / 英文 **AgentTeams Workbench**（首页标题与页头）。
- README / docs 标题同步：AgentTeams Workbench（AT工作台）；描述（zh/en）更新。
- 测试：前端 node 233/233；a11y 13/13；tsc；i18n 门；build。

## 0.5.2-beta9.364（2026-12-18）：任务文件/Trace 区加载态（不再先闪「不可用」）

- `TaskFileTraceSections`：加载中用 `undefined` 表示，显示「加载中…」；失败/旧 Controller 才显示不可用；空清单显示「暂无任务文件」。
- 测试：前端 node 233/233；a11y 13/13；tsc rc0；i18n 门；build。

## 0.5.2-beta9.363（2026-12-18）：修复任务文件/Trace 查询误带 team_id（404）

- 任务文件/Trace 读接口的 `?team=` 是**团队 CR 名**（如 `deepteam`），不是工作流事件的 `team_id`（ULID）；此前 UI 带 ULID → 404 `task not found`（现役巡检 Drawer 显示「不可用」）。
- `fetchTaskFiles`/`fetchTaskTraces` 改为不带 team（任务 id 唯一即可；跨团队重名才会 409）；`TaskFileTraceSections` 只接收 taskId。实测（L2 instance 看板巡检 Drawer）：任务文件正常显示「暂无任务文件」，Trace 显示「不可用」（exec 任务 400 main task required）。
- 测试：前端 node 233/233；a11y 13/13；tsc rc0；i18n 门；build。

## 0.5.2-beta9.362（2026-12-18）：任务文件 / Trace 接入现役看板巡检 Drawer

- 现役任务看板（首页「任务看板」的 WorkflowBoard → 任务巡检 Drawer）新增「任务文件」「任务 Trace」两段（此前只在 KanbanPage 的旧任务详情里）。
- 抽出共用组件 `components/TaskFileTraceSections.tsx`（巡检 Drawer 与 Kanban 任务详情复用）；`fetchTaskFiles` / `fetchTaskTraces` 移入 `api/domains/workflow.ts`（经 `../api` 导出）。
- 测试：前端 node 233/233；a11y 13/13；tsc rc0；i18n 门通过；build OK。

## 0.5.2-beta9.361（2026-12-18）：账号切换免重登（缓存每账号 Matrix 会话）+ 不再双重登录

- 账号档案新增 `matrix_user_id`/`matrix_access_token`/`matrix_device_id`（GET /accounts 对 token 脱敏为 `***`）；切换账号时若该账号缓存会话仍匹配用户名，直接用会话验证，**不再密码登录**（对齐鸿蒙 A2「切换不重登」）；会话缺失/失效才走一次登录，并把新会话回写该账号档案。
- 切换不再先 `verify_entry` 再 `ensure_admin_session(force)`（旧流程失败时一次切换会打两次登录，容易触发 Matrix 429）；现在只登录一次，失败回滚入口/账密/会话字段，当前账号保持原样。
- 保存该账号配置但没带会话时，保留已缓存会话（不无谓清空）。切换成功响应新增 `sessionReused`。
- 测试：后端全量 **1025 passed**（新增 4 例：会话存取脱敏、保留缓存会话、免登录切换、强制登录单次）；前端 node 233/233；a11y 13/13；tsc；i18n；build。

## 0.5.2-beta9.360（2026-12-18）：切换账号后配置页跟随预填（账号 + 服务器 + 每槽认证 + 地址模式）

- 设置页回填键从「仅 `matrix.user_id`」扩为「`user_id` + `entry_url` + `entry_url_wan` + `address_mode` + `admin_username` + `config_schema` + 每槽认证方式/用户名」（`lib/settingsBackfill.ts`，纯函数 + 2 例 node 测试）——切换账号（含同用户名跨服务器）或换入口/认证方式后，配置页重新预填当前账号与服务器信息（入口双槽、地址模式、每槽认证、Matrix 账号、密码占位符）。
- 实测（L2 instance 单页会话内切换）：`l2-tester` → `admin@qp002` → Matrix 账号变 `admin`、当前身份 `@admin`（L1）；切回 `l2-tester` 恢复；0 page errors。
- 测试：前端 node 233/233（新增 2 例）；a11y 13/13；tsc rc0；i18n 门通过；build OK。

## 0.5.2-beta9.359（2026-12-18）：健康报告零值时间显示为 «—»

- Worker/Manager 健康报告 `checked_at` 为 Go 零值（`0001-01-01T00:00:00Z`，如 Manager `missing_report`）时显示 `—`，不显示无意义日期。
## 0.5.2-beta9.358（2026-12-18）：适配 Harness 健康探测（Worker / Manager）

- `crd` API：`probeWorkerHealth`（`POST /workers/{name}/health/probe`）、`fetchManagerHealth`（`GET /managers/{name}/health`）、`probeManagerHealth`（`POST /managers/{name}/health/probe`）。
- Worker 环境/网关卡：新增「健康探测」按钮（202 入队 → 复用健康报告轮询直到 `request_id` 匹配或到期）；显示最近健康报告（status/reason/checked）；旧 Controller/无报告如实显示。
- Manager 详情：新增「模型健康（Harness）」卡（报告 + 健康探测 202 轮询 + 错误/到期提示；L1 门控）。i18n 新增 11 键。
- 测试：前端 node 231/231；a11y 13/13；tsc rc0；i18n DICT=4249 缺0 重0；build OK。

## 0.5.2-beta9.357（2026-12-18）：适配 1.2.9+ 任务文件 / Trace 读面（秘书 tasks 工具 + 看板任务详情）

- 秘书 tasks 工具新增只读动作：`files`（`GET /api/v1/tasks/{id}/files` 文件清单；带 `file_name` 读文本，支持 `file_offset`/`file_version` 续读、`file_limit` 4–32768）、`traces`（`GET /api/v1/tasks/{id}/traces`，可带 `include_related`；输出 traces/evidence/links/gaps 摘要，含 gaps 提示）。
- 看板任务详情抽屉新增「任务文件」「任务 Trace」两段（打开即加载；旧 Controller / 服务不可达 / 非主任务诚实降级显示；Trace 显示 traces/evidence/links/gaps）。
- 测试：后端全量 **1021 passed**（新增 6 例 tasks 工具测试）；前端 node 231/231；a11y 13/13；tsc rc0；i18n DICT=4238 缺0 重0；build OK。

## 0.5.2-beta9.356（2026-12-18）：适配 AgentTeams 1.3.0 入口管理——管理员密码轮换 + 入口 LAN HTTPS

- 后端新增入口管理域：`GET/POST /admin/password`、`GET/POST /admin/entry-tls` 代理到 Controller `/api/v1/admin/*`（缺省用 Matrix/Controller 凭据；旧 Controller 404 → `available:false` 诚实降级；未启用 LAN HTTPS → `not_enabled`）。
- 管理员密码轮换：校验 8–128 位/新旧不同；成功且本地入口账号就是被轮换的管理员账号时，自动同步本地 `admin_password` 与账号档案并强制重登（轮换后旧 token 可能失效）。
- 设置页新增「入口管理员与 HTTPS」卡（单入口模式）：密码轮换（当前/新/确认 + 就地错误与成功回执）；入口 LAN HTTPS 证书（IP + 自动生成本地 CA 或上传证书/私钥 PEM；显示端口/IP/到期/指纹；未启用时显示原因）。
- 测试：后端全量 `pytest tests/` **1015 passed**（新增 `tests/test_admin_api.py` 8 例）；前端 node 231/231；a11y 13/13；tsc rc0；i18n DICT=4231 缺0 重0；build OK。

## 0.5.2-beta9.355（2026-12-18）：登录失败分类/限流原因透传 + 回归单测

- `entry_auth.verify_entry` 失败结果透传 `reason`（`rate_limited` / `gateway_auth` / `matrix_auth` / `slot_auth_overrides_bearer` 等）与 `retry_after`，调用方可按原因做提示/冷却。
- 新增单测：429 限流文案与 `retry_after_ms` 秒数换算、登录 401 的「网关认证被拒」vs「Matrix 账号密码错」、`verify-entry` 复用现有会话（不产生登录请求）、`probe_me` 地址认证覆盖 Bearer 分类。

## 0.5.2-beta9.354（2026-12-18）：网关/地址认证挡住 /me 时不再重复密码登录（省 Matrix 登录配额）

- `entry_auth.ensure_admin_session` / `verify_entry` 复用现有 token 时：若 `GET /api/v1/me` 返回「网关认证被拒」或「每槽地址认证覆盖了 Bearer」（`reason=gateway_auth` / `slot_auth_overrides_bearer`）→ 直接返回该诊断，不再回落密码登录（同一网关同样会挡住 /me，且会消耗 Matrix 登录配额导致 429）。
- 影响：单入口槽配了 Basic/API Key 但网关不放行 `/api` 时，点「测试连接」/保存不会反复触发 Matrix 密码登录；提示保持为地址认证问题的定位。

## 0.5.2-beta9.353（2026-12-18）：登录限流（429）诊断 + 测试连接复用会话 + 添加账号独立对话框 + 添加不切换不改当前账号

- Matrix 登录 429：识别 `M_LIMIT_EXCEEDED` / `retry_after_ms` → 明确报「Matrix 登录被限流（HTTP 429），约 N 秒后可重试——这是 Matrix homeserver 的密码登录限流，不是账号密码错误」，不再与「入口不可达」混报（旧文案为「入口地址不可达或登录失败（HTTP 429）」）。
- 测试连接复用会话：`/config/verify-entry` 与已存配置完全一致（同入口双槽/地址模式/每槽鉴权/账号/密码）且现有 Matrix token 仍在时，先用 token 调 `GET {entry}/api/v1/me` 验证（返回 `reused_session:true`），不再做一次密码登录，避免连续点「测试连接」触发 429。
- 账号与服务器 UI：添加账号移出「账号与服务器」列表对话框 → 独立「添加账号与服务器」对话框（顶部卡片「添加账号」或列表底部「添加账号」均打开）；添加成功关闭对话框。
- `POST /accounts` 在 `activate=false` 时不再让 upsert 悄悄改当前账号（恢复原 current）；新增 `accounts_store.set_current`。
- 实测（QP001）：入口登录持续 429 时，`/config/verify-entry`（账密=已存）走 token 复用直接返回 L1 身份、不再产生登录请求。

## 0.5.2-beta9.352（2026-12-18）：/api/v1/me 401 也分清「地址认证覆盖 Bearer」与「身份被拒」

- 入口 `/api/v1/me` 返回 401 时再分类：①网关认证被拒（`GET /_matrix/client/versions` 同样 401）→ 该槽认证凭据问题；②该槽配了 Basic/API Key（A8b 每槽地址认证会覆盖 Authorization）→ Controller 收不到 Matrix Bearer，提示该部署的 `/api` 路由需透传 Authorization 或取消该槽地址认证；③其余才报「Matrix 身份被 Controller 拒绝（401）」。
- `/controller-auth` 探测补 `authOverride` 标记：设置页状态文案不再把「网关凭据替换了 Bearer」误报成「Matrix 身份未被 Controller 接受」。
- 实测：某槽 Basic 认证通过（`/_matrix` 能 200）但 `/api/v1/me` 401（Authorization 被 Basic 覆盖）时，能给出该定位；同一 token 走 LAN 槽 `/me` 200。

## 0.5.2-beta9.351（2026-12-18）：登录失败诊断分清网关/账号 + 旧身份清理 + 统一入口与旧多地址二选一 + 账号与服务器重做

- 登录诊断：入口登录 401/403 时用同候选 + 同请求头探测 `GET /_matrix/client/versions`——网关层拒绝（Caddy Basic 等）与 Matrix 账号密码错误分开报：「入口网关认证被拒（该槽的 Basic/API Key 凭据无效，不是 Matrix 账号密码问题）」/「入口要求网关认证但该槽是服务自身认证」/「管理员账号或密码不正确」。
- 旧身份：入口账号与现有 Matrix token 身份不一致、登录又失败 → 清掉旧 token（界面不再显示 @admin 当前身份）；设置页「当前身份」旁显示「⚠ 与入口账号不一致」。
- 改账号不重填密码：已存密码只对同一个账号有效——PUT 改 `admin_username` 但密码留空 → 400「管理员账号已变更…请填写新账号的密码」；前端校验/密码占位符同步（账号变了不再显示「已保存 · 留空保持不变」）。
- 二选一（单入口 vs 旧多地址）：单入口激活时旧凭据一律忽略——`controller_token`/env token、Higress Console 会话/地址、`/config/verify-admin` 全部关闭；网关管理只走 Controller `/api/v1/gateway`；`/config` 与 `/auth-status` 不再回旧 token/旧会话（文件保留，清空入口可回退）；`/config/test` 单入口用 Matrix token 且不探测 Higress；设置页隐藏旧 Matrix/Controller/Higress 地址、Controller token、Higress 认证、Matrix 手工登录，并显示已忽略说明。
- 账号与服务器（对齐鸿蒙 A2 + 业界账号切换）：切换前先验证（verify_entry）→ 验证失败不切换、当前账号不变、错误就地显示；切换极端失败回滚；当前账号禁止移除；新增 `PATCH /accounts/{id}`（改名/改密需验密）；`POST /accounts` 缺省用当前服务器（只填账密），支持「其他服务器」带内网/外网/地址模式/每槽认证；弹窗按服务器分组（host + 地址模式 + WAN）、当前标记、内联错误、改名；保存配置后自动刷新账号列表。
- 测试：后端全量 `pytest tests/` **1002 passed**（新增改账号需新密码、单入口旧凭据忽略、`/config` 隐藏旧字段等）；前端 node 231/231；a11y 13/13；i18n DICT=4193 缺0 重0；tsc rc0；build OK。

## 0.5.2-beta9.350（2026-12-18）：账号弹窗输入框补 aria-label（a11y 门回归修复）+ KB 层级静态测试对齐 names-only

- 修复：`.348` 账号与服务器弹窗的 5 个输入框只有 placeholder、缺 aria-label（a11y-static 门：设置页 2 文件检查失败）→ 补 `aria-label`（账号名称/内网入口地址/外网入口地址/Matrix 账号/Matrix 密码），新增 i18n 键「账号名称」。
- 测试：`knowledge-hierarchy.test.mts` 有 2 条静态断言停留在 `.330` names-only 改版前（`hierarchyNodePlaneInfo(` / `仅分组`）→ 对齐现行为（doesNotMatch），前端 `node --test` 231/231。
- 回归：后端全量 `pytest tests/` **999 passed**（host venv：pytest/pytest-asyncio/pyyaml/jsonschema）；vitest-shim 门 67 文件（除既有环境限制文件外全绿）；a11y-static 13/13；tsc rc0；i18n 4177/0/0；build OK。

## 0.5.2-beta9.349（2026-12-18）：统一入口登录收口——只需一个 Matrix 账号/密码（不再要求 Higress Console 地址/凭据）

- 登录链路核对：统一入口后登录 = 入口地址（±外网槽/每槽鉴权）+ 一个 Matrix 账号/密码 → `POST {entry}/_matrix/client/v3/login` 换 token → `GET {entry}/api/v1/me` 得 `permissionLevel`（1=L1 管理，2/3 只读）；该 token 同时用于 Controller 管理面（Bearer）与 Matrix 数据面。网关/模型管理走 Controller `/api/v1/gateway/ai/*`（同一 L1 Matrix token）；Higress Console 地址/账号/会话仅为旧版 Controller（无 `/api/v1/gateway`，回退 404/405/501）保留。
- 设置页：统一入口模式下隐藏「Higress Console 地址」「② Higress Console 认证」与凭据总览里的两条 Higress 行；高级折叠标题/说明改为单入口口径（入口 + Matrix 账号即可；Controller token 仅旧版回退）。
- 后端：单入口模式下 `/config/verify-admin` 的「账号+密码」Higress Console 验证路径直接拒绝（提示用入口 Matrix 登录），避免该路径把 `admin_username`/`admin_password`（即入口登录账号）覆写成 Console 账号；controller token 路径与旧多地址模式不变。
- 验证：L1 instance（L1 admin）`/gateway/ai-providers` 返回 `available:true`（走 Controller），且 `console_session` 空、`gateway_admin_urls` 空；`/controller-auth` = `matrix_l1`/`credentialSource=matrix`；L2 instance（L2）gateway 403（预期）；页面不再出现 Higress Console 认证段。

## 0.5.2-beta9.348（2026-12-18）：多账号保存与一键切换（对齐鸿蒙 App A2）

- 新增本地账号档案 `accounts.json`（与 config.json 同目录、600 权限）：账号 = 统一入口双槽（内/外网）+ 每槽鉴权 + 地址模式 + 管理员账号/密码；`serverKey` = 地址集短指纹 + 账号名；秘密仅本机保存，GET 一律 `***`。
- 新增 API：`GET /accounts`（脱敏列表 + 当前）、`POST /accounts`（添加：先用账密做入口登录校验；`activate=true` 可直接切换）、`POST /accounts/{id}/activate`（切换：写 config → 自动登录 → 清数据缓存/按需重启同步游标）、`DELETE /accounts/{id}`；PUT /config 成功后自动把当前配置同步进账号档案（同账号名 + 地址集兼容时原地迁移，不产生重复行）。
- 设置页新增「账号与服务器」：当前账号摘要 + 「管理账号」弹窗（列表 / 切换 / 移除 / 添加并切换）。
- 分支：`feat/workbench-login`（登录/账号线；未 push）。

## 0.5.2-beta9.347（2026-12-18）：统一入口支持内外网双地址 + 内外网选择策略 + 每槽鉴权（对齐鸿蒙 App A8/A8b）

- 配置：新增 `entry_url_wan`（外网入口；`entry_url` = 内网槽，旧单入口零迁移）与 `entry_auth_lan` / `entry_auth_wan`（`none` 服务自身认证 / `basic` 用户名+密码 / `bearer` API Key）；统一入口 = 任一槽非空；controller/matrix 派生列表 = `[内网, 外网]` 非空保序去重，带鉴权的槽输出 `{url, auth}` 条目（复用既有地址条目鉴权）。
- 路由：`address_mode`（auto/lan/wan）对统一入口双槽生效（auto 健康缓存优先；固定档只用对应槽、失败不自动切换、不跨槽 failover）。
- 入口登录/验证/自检：候选按地址模式取槽；每槽按自身 auth 附带 Authorization；验证/探测返回命中的 `base`；`/config/verify-entry` 接受内/外网双槽 + 每槽鉴权 + 地址模式。
- 合并语义：PUT 缺键保持；`null`/`""`/`{type:"none"}` 清除；`***`/空 secret 同槽同类型继承（Basic 同用户名）；类型切换不继承；清 URL 自动清鉴权；鉴权/模式变化不改 config_schema、不清会话。GET 脱敏 `***`；`credential_state` 增 `entry_auth_lan`/`entry_auth_wan`。
- 设置页：统一入口卡片改为内网/外网双输入 + 每槽认证方式菜单（复用地址鉴权编辑器）+ 内外网选择策略（自动/固定内网/固定外网）；保存/回填/测试连接带双槽与鉴权；i18n 键 base/en 同步。
- 兼容：旧单入口（仅 `entry_url`）与旧多地址（legacy）配置路径不变。
- 修复：配置读缓存此前存「原始落盘 raw」并在命中时直接返回，导致统一入口派生列表/每槽鉴权/默认值归一化只在首次读取生效；现缓存归一化后的 merged，命中与未命中同语义（live 核对：缓存命中后 controller_urls 仍为派生值）。

## 0.5.2-beta9.346（2026-12-18）：秘书任务工具支持查看关注请求

- `agentteams_qwenpaw_workbench_tasks` 新增 `action=attention`（task_id 必填，只读）：读取 controller `GET /api/v1/tasks/{id}/attention`，展示 attention_id/kind/question/attempt/options/suggested/timeout/resolved 状态；默认 10 条、上限 50。
- 无记录返回“暂无关注请求”；仅读取，不改权限/动作集合；补格式化单元测试。

## 0.5.2-beta9.345（2026-12-18）：契约探测文档对齐 live 现状

- 修正 `docs/07-knowledge.md` / `docs/12-config.md` / `docs/15-controller-compatibility.md` 中「`knowledge/scopes`、`model-access` 未实现」的过时表述：2026-12-18 live 实测经工作台代理两者均返回 200（L1/L2）；`origin/main`（`bc66b6bd5`）已注册 `model-access`、尚未注册 `knowledge/scopes`。
- 行为不变：探测 404/405 才隐藏入口；401/403/5xx/网络仍视为可用（0.5.2-beta9.288 起的路由能力门控），诚实降级语义保持。

## 0.5.2-beta9.344（2026-12-18）：秘书任务工具支持查看评审

- `agentteams_qwenpaw_workbench_tasks` 新增 `action=reviews`（task_id 必填，只读）：读取 controller `GET /api/v1/tasks/{id}/reviews`，展示评审 verdict/reviewer/note/review_id/时间；默认 10 条、上限 50。
- 支持 controller 的 `{review: {...}}` 单条与 `{reviews: [...]}` 列表两种响应形状；无记录返回“暂无评审记录”。仅读取，不改权限/动作集合；补格式化单元测试。

## 0.5.2-beta9.343（2026-12-18）：任务列表支持状态过滤

- `agentteams_qwenpaw_workbench_tasks` 的 `action=list` 新增可选 `status` 参数（如 `in_progress`、`submitted`、`completed`）；只过滤工具返回的任务列表，controller 权限/返回集合不变，不传时行为不变。
- 无匹配时返回明确提示；补单元测试（状态过滤 + 无匹配）。

## 0.5.2-beta9.342（2026-12-18）：秘书任务工具登记产物

- `agentteams_qwenpaw_workbench_tasks` 新增 `action=artifact_register`（task_id 必填）：把产物引用（artifact_name/artifact_key/artifact_sha256，可带 artifact_size）POST 到 `/api/v1/tasks/{id}/artifacts` 登记；客户端校验相对安全 object key 与 64-hex sha256。
- L2 instance L2 live：Agent 写文件 → sha256sum → 登记（artifact `01MA3C0NG12G2E5E6V685N1F34`）→ artifacts 确认 3 产物。外部绑定 create/reassign 仍 403（设计边界）。

## 0.5.2-beta9.341（2026-12-18）：秘书任务工具支持时间线

- `agentteams_qwenpaw_workbench_tasks` 新增 `action=timeline`（task_id 必填，只读）：读取 controller `GET /api/v1/tasks/{id}/timeline`，格式化最近任务事件（seq/kind/actor/状态迁移/时间），默认 10 条、上限 50。
- L2 instance L2 live：exec-64b46908… 返回 10 条事件（created → … → completed）。

## 0.5.2-beta9.340（2026-12-18）：任务产物 sha256 不再截断

- 修复 .339 产物列表把 sha256 截成前 12 位的问题；现在返回完整 64 位 sha256，避免 Agent 只能引用截断哈希。
- 仅输出格式修正；产物接口/权限/action 集合不变。

## 0.5.2-beta9.339（2026-12-18）：任务工具支持产物列表

- `agentteams_qwenpaw_workbench_tasks` 新增 `action=artifacts`（task_id 必填，只读列出任务产物名称/大小/sha256/object_key）；仍不提供产物写入或文件上传。
- 复用本地 external binding token 与 controller external task API；L2 instance L2 对 `exec-64b46908…` 的 artifact `e2e-l2-secretary-result.txt` 可读。
- 补任务产物格式化测试；默认工具开关不变。

## 0.5.2-beta9.338（2026-12-18）：首页「AgentTeams 会话」快捷入口

- 首页快捷操作新增「AgentTeams 会话」：经 QwenPaw 宿主 API 创建/复用自定义分组 `AgentTeams` 和普通 console chat `AgentTeams 秘书`（固定 session_id `agentteams-secretary`），然后打开该 chat。
- 使用普通 console chat 而非 PawApp app-owned chat（后者主侧栏默认隐藏）；chat 的 `user_id` 取当前 console 会话，找不到时回落 `default`。
- 该入口只创建/复用分组与会话，不自动改 Agent 工具开关；工具仍需在 QwenPaw Agent 工具面板启用。新增 i18n 4 键。

## 0.5.2-beta9.337（2026-12-18）：状态工具复用 teams/sync 缓存（T-15 效率首项）

- `agentteams_qwenpaw_workbench_status` 在缓存新鲜（60s、同用户）时直接复用 teams/sync 的 rooms/worker_tree 数据，不再每次自己打一整轮 Matrix /sync + direct_rooms；缓存无效/过期时仍走原一次性同步。
- 账号切换由 router.invalidate_data_caches() 清理缓存；工具仍返回原有 overview/rooms/teams 格式。
- 效率基线：容器内直调 status ≈3.2s，memory/knowledge/tasks ≈0.01–0.02s；缓存命中路径在 live 验证。

## 0.5.2-beta9.336（2026-12-18）：知识库搜索/内容读取

- `agentteams_qwenpaw_workbench_knowledge` 新增 `action=search`（需 `scope` + `query`，可选 `mode=keyword|hybrid`）与 `action=content`（需 `scope` + `path`）；返回命中片段/分数/降级标记，或单节点内容（2000 字符内，超长标注截断）。
- 复用本地 external assistant binding token 与 controller knowledge 只读接口；权限仍由 controller 判定；默认工具开关不变。
- 补 knowledge search/content formatter 测试；L1 instance 实测 `team:deepteam` 搜索 W4 与读取 atomic-memory 节点成功。

## 0.5.2-beta9.335（2026-12-18）：工具审查 Low 项修正

- 外部绑定的 `expiresAt` 过期时，记忆/知识/任务工具直接返回“绑定已过期，请重新 /join”，不再继续拨号后只显示通用 401；401 错误文案补充绑定过期/吊销提示。
- 任务动作（claim/progress/submit）后的详情刷新失败时，回退格式化优先读回执里的 `task_id`，避免再次出现 `id: ?`。
- 补工具回归测试：token 不出现在输出、过期绑定拒绝、未知 action 拒绝、task_id 回退。
- 未改进度动作的 failover 重试语义（controller 侧幂等面待后续）；知识树分页/limit 仍为服务端页内相对值。

## 0.5.2-beta9.334（2026-12-18）：秘书任务工具动作后刷新任务详情

- `agentteams_qwenpaw_workbench_tasks` 的 `claim/progress/submit` 动作后补一次 GET 任务详情，修复部分控制器动作回执不含完整 task 时 Agent 只看到 `id: ?`/空标题的问题。
- 不改任务权限与动作集合；仅改进返回给 Agent 的详情可读性。

## 0.5.2-beta9.333（2026-12-18）：QwenPaw 秘书 AgentTeams 任务工具

- 新增 agent 工具 `agentteams_qwenpaw_workbench_tasks`：支持 `action=list|get|claim|progress|submit`，按当前外部绑定身份查询/推进分配给自己的 AgentTeams 任务；task_id 必填（除 list），progress 可带 notes，submit 可带 summary/result_status。
- 复用本地 external binding token 和 controller failover client；不暴露 token；任务权限仍由 controller 的 external task API 裁定（不提供 create/approve/accept/cancel）。
- 默认关闭；L1/L2 instances 启用后可自然语言查询任务。补任务格式化/边界测试。

## 0.5.2-beta9.332（2026-12-18）：QwenPaw 秘书记忆/KB 工具（Phase 1 owner 锚点）

- 新增 agent 工具 `agentteams_qwenpaw_workbench_memory`（action=anchors|entries）和 `agentteams_qwenpaw_workbench_knowledge`（action=scopes|tree）；复用本地 external assistant binding token，读取 owner 的 human/team/project 锚点，绑定/权限由 controller 裁定。
- 工具默认关闭；在 QwenPaw Agent 工具面板启用后，Agent 可在对话中按需查询当前秘书可读的记忆与知识库范围；token 不暴露给模型。
- 补纯函数/绑定角色回归测试；不改变 Matrix 状态工具和现有代理路由。

## 0.5.2-beta9.331（2026-12-18）：工作台插件 × QwenPaw 宿主联动（paw.chat 团队助理）

- 注册 PawApp 并开启标准能力（app id `agentteams-qwenpaw-workbench`），暴露宿主作用域的 chat/通知路由；原 `/agentteams-proxy/*` 路由保持不变，旧宿主自动降级。
- 首页新增「问本机助手」入口与弹窗：通过 `window.QwenPaw.paw.forApp("agentteams-qwenpaw-workbench").chat()` 调用本机 QwenPaw Agent，可在 Agent 工具启用 `agentteams_qwenpaw_workbench_status` 后查询团队/项目/任务状态。
- 修复状态工具 `agentteams_qwenpaw_workbench_status` 对当前 `worker_tree` 列表形状的兼容（原先按 dict 读取，导致工具报 `'list' object has no attribute 'get'`）。
- 这是工作台插件↔QwenPaw 正向 AT 联动（宿主联动）的首个入口；反向的 Matrix @提及与审批/收件箱桥沿用现有实现。

## 0.5.2-beta9.330（2026-12-18）：知识库层级选择器只显示名称

- 层级选择器（归属职责/对象/下一级）的下拉项只显示节点名称：去掉数据面（ReMe/PC）、「仅分组 · 可聚合 N 个 scope」以及未索引/不可读/仅展示/当前数据面无数据等后缀；节点可选中/禁用与聚合逻辑不变。

## 0.5.2-beta9.329（2026-12-17）：L2 的 projects-workflow 逐项目任务成功回退

- 团队级身份（L2）全局 `/api/v1/tasks` 无权限时，聚合器改为逐项目 `/api/v1/tasks?project_uid=…` 拉取并装配 tasks_detail（不再回落旧 workflow 面）；L2 任务看板可显示已登记任务。

## 0.5.2-beta9.328（2026-12-17）：知识库数据面二选一 + 选择器搜索 + 项目排序对齐

- 数据面去掉「全部」，只保留 **PC / ReMe** 二选一（默认 PC，避免下层选项过多）。
- 选择器（数据面/归属/对象/下一级）都支持**输入即过滤**（不区分大小写子串匹配 label，业界 combobox 常规做法）。
- 知识库的 Project 选项按**项目页同一排序**（最近/名称/自定义，取 projects 列表的 updated_at 与应用内 project sort 设置）排列；团队/人保持默认服务端顺序。

## 0.5.2-beta9.327（2026-12-17）：知识库分组节点数据面标签修正

- 仅分组容器（自身无可打开 scope）在「全部数据面」下按子树 scope 的平面显示（子树全 ReMe → 显示 ReMe，不再误标 PC；如某个只有 agent 记忆的项目）。
- 同步选择器测试预期。

## 0.5.2-beta9.326（2026-12-17）：助手分组图标/名称/i18n 修正

- 助手分组改用 `RobotIcon` 图标、显示名按 dashboard 口径显示「AT 助手」（多 Manager 时 `AT 助手 · <name>`）；补 i18n 词条。
- 补齐 .323 role 必选新增的 4 个 i18n 键（assistant/worker 标签、角色提示、说明文案）。

## 0.5.2-beta9.325（2026-12-17）：项目列表顶部「助手」分组 + 侧栏排版收紧

- 项目列表顶部新增**助手分组**（列出全部 Manager，点击 DM），与 dashboard 的助手分组同口径（admin 可见）。
- 侧栏筛选区收紧：行内边距/间距减小、团队与分组下拉宽度收紧（不再占多行）。

## 0.5.2-beta9.324（2026-12-17）：多助手入口 + 项目排序兜底

- 新建任务向导列出**全部 Manager 助手**（admin 与 dashboard 顶部助手口径一致），此前只取第一个。
- 项目「最近」排序 key = max(workflow updated_at, project updated_at)（workflow updated_at 多为空导致 ts 恒 0、排序退化）。

## 0.5.2-beta9.323（2026-12-17）：外部 Agent 角色必选

- 管理页创建外部 Agent 时 **role 不再默认 assistant**，必须显式选择（assistant=秘书 / worker=团队成员）；未选择时拒绝创建并提示。
- 说明文案同步「秘书（owner 绑定）/ worker（归团队管）」口径；相关源码契约测试更新。

## 0.5.2-beta9.322（2026-12-17）：版本号 bump

- 仅版本号 bump（0.5.2-beta9.321 → 0.5.2-beta9.322），无功能变更；等待下一轮功能性改动携带发布。
- **Verification**：—（仅版本字符串）；dist 版本字符串同步。

## 0.5.2-beta9.321（2026-12-16）：KB 全层级子树聚合（PC/ReMe 逐层可聚合）与数据面正确标签

- **聚合语义改为整棵子树（含自身）**：数据面 P 下，任一节点（human/team/project/project_node/agent…）的聚合集合 = 该节点子树中所有 kind 映射到 P 的 `/knowledge/scopes` scope，包含节点自身匹配 scope，按 scope id 去重；不再只看直接 children，也不再排除 human/project_node。PC = human/team/project；ReMe = 其后代 agent scope。human 不再被排除，单个 human 可聚合自己的整棵子树；team/project/project_node 在 ReMe 下均可聚合其 agent 后代（把 QwenPaw001 旧 Team Merged Graph 的团队级 ReMe 聚合扩展为每一级）。聚合按钮显示 `聚合 (N)` / `聚合中 (N)` 与 `data-aggregate-count`，链上每个非空聚合集合的已选层级都有入口（含叶子自身 scope）。
- **所有层级可选、无自身 scope 容器可导航**：层级选择状态由 scopeId 改为节点路径 key（`kind:id/…`），project_node 等无自身 scope 的容器可通过 `hierarchyPathForKey` 解析/保留链路；不再因 `!node.scopeId` 丢弃选择。容器是否可用由当前数据面子树 `/knowledge/scopes` 覆盖决定；选中无自身可打开 scope 的容器时显示明确提示与可聚合 scope 数（不空白）。数据面/根切换、remembered scope 与默认自动下钻继续使用同一链路逻辑；PC 路径、ReMe agent 路径、ACL 交集、tree/graph 合并与 stale/TTL 不变。
- **标签按活动数据面**：活动数据面 pc/reme 下，节点子树有匹配 scope 时按该面标注；ReMe 下 human/team/project/project_node 即使自身 scope 是 PC，也显示 `ReMe` 且带 `仅分组 · 可聚合 N 个 scope`，不会再错误标注 PC。plane=all 用节点自身 dataPlane。子树无匹配 scope 的节点禁用并显示 `当前数据面无数据`（保留未索引/不可读/仅展示状态后缀）。`aggregatable` 字段保留作诊断，但 UI 聚合入口改由 `/knowledge/scopes` 子树覆盖推导，覆盖 controller 将 human/project_node 标 false 的旧契约（后端 API 未改）。
- **提示与测试**：聚合 alert 文案改为“子树/匹配当前数据面（含自身）”。新增/更新 `knowledge-hierarchy.test.mts`（18 项：子树含自身/去重/PC-ReMe-all、ReMe human/team/project/project_node 聚合、聚合入口不再受 controller flag 限制、标签 planeInfo、节点 key 解析）和 `knowledge-hierarchy-selector.test.mts`（jsdom：ReMe 逐层标签/聚合数量、human/project_node 可选择可聚合、无 scope 容器、PC 路径与回退、每层聚合开关、空态）。
- **验证**：`npx tsc --noEmit` 0；node `.mts` 全套 **229/229**；i18n gate `DICT=4135 使用=3363 缺=0 重=0`；vitest-gate 8/8；`npm run build` 804 modules / `dist/index.js` 4,283,844 bytes（含新版本与 hierarchyAggregateScopes）；BFF/Python 未改（本环境无 pytest/fastapi，未跑 Python 套件）。
- **Version**：plugin.json + frontend/package.json → 0.5.2-beta9.321；dist rebuilt。

## 0.5.2-beta9.320（2026-12-16）：KB 行内“聚合下一级”与自适应级联

- **聚合交互重构（按用户原话：只聚合该行选中节点的下一级）**：级联为 数据面 → 归属 → 具体对象（team/human/project）→ 下一级 → …。从具体对象行（L3）起，每个有选中节点的行内并排放一个「聚合/聚合中」开关；打开后聚合**该行选中节点的即时 children** 中在 `/knowledge/scopes` 可读、且匹配当前数据面的 scopes。**不是整棵子树**：例如 team 行只聚合直接 project/agent 子级（project 下的 agent 不在内），project 行聚合其直接 agent；这条在测试中明确锁定。下一级无 children 时开关不显示；有 children 但当前数据面无可用下一级 scope 时开关禁用；human 行不显示聚合开关，human 下 team/project/agent 行正常。
- **行内聚合状态机**：任意时刻全局最多一个行内聚合；打开某行后该行下一级及更深选择器禁用（保留当前值，关闭即恢复）；当前行开关是唯一“退出”入口，已移除底部单独「聚合/退出聚合」按钮及聚合提示条上的「退出聚合」按钮（legacy 平铺筛选仍保留其聚合勾选）。聚合开启时数据面、归属、上层/当前行选择器仍可用；任何这些选择变化或归属/数据面变化都会先自动关闭聚合（避免无效节点）。上层行的开关可切换聚合目标（仍保证一个 active）；更下层开关禁用。聚合视图继续沿用 .312 的 tree+graph 合并/去重/部分失败逻辑，搜索与 scope 内搜索按现有规则禁用。
- **容器标签**：human/team/project 自身 scope 未索引、不可读、缺失或当前数据面不可打开时，不再显示「不可读 / 未索引」，而显示「仅分组」（英文 Grouping only）；只有叶子 agent 才显示「不可读 / 未索引 / 当前数据面不可选」，project_node 仍为「仅展示」。可导航容器仍保持可选、可下钻。
- **默认/空态**：默认选择改为优先找顶层对象自身 scope 在当前数据面可打开者；若全局都没有，则选有可读子孙的容器并自动下钻到第一个**可打开**的子孙 scope（避免主区空白；只有可读但未索引时停在容器并显示下一级选项/提示）。ReMe 面默认会落到可打开 agent；atp2 自身无 scope 时不再默认停在空 team。remembered scope 仍要求整条路径可导航且末端 own scope 可打开。归属切换与数据面切换也使用同一优先策略（数据面切换会保留可导航容器前缀，并在无 own scope 时自动下钻到新数据面的第一个可打开子孙）。
- **自适应布局**：去掉标签固定 64px、对象 select 固定 minWidth 300、数据面/归属固定 130/170 宽度；行改为 flexWrap + gap + minWidth:0，标签按内容自适应，长选择器 flex 伸缩（maxWidth 100%），聚合开关 flexShrink:0 与选择器同排；窄屏整体换行/堆叠。DOM/行结构与 select 样式已在 jsdom 测试中断言（flex wrap、flex 样式、不再有固定宽度）；未做真实视觉截图回归。
- **测试**：`knowledge-hierarchy.test.mts` 16 项（行内“下一级”聚合与即时 children 边界、PC/ReMe/All 过滤、team atp2 → agent → team 聚合、默认 own-openable 优先/自动下钻、数据面链）；`knowledge-hierarchy-selector.test.mts` jsdom 交互（行内开关、下一级/更深 select 禁用、最多一个与切换、上层选择/归属/数据面自动关闭、human 无开关、容器「仅分组」标签、自适应结构、空态）；node `.mts` 全套 **227/227**；i18n gate `DICT=4133 使用=3361 缺=0 重=0`；vitest-gate 8/8；`vite build` 821 modules / 4,300.25 kB；BFF 未改（Python 选定回归沿用 94 passed）。
- **Version**：plugin.json + frontend/package.json → 0.5.2-beta9.320；dist rebuilt。

## 0.5.2-beta9.319（2026-12-16）：修复 KB 容器导航/团队聚合/数据面回归

- **恢复数据面选择器**：层级级联顶部重新提供「数据面」下拉（全部 / PC / ReMe）。PC = human/team/project 的 PC scopes；ReMe = agent scopes；全部 = 两者。数据面用于过滤“自身可打开 scope”和聚合集合（以及叶子节点的可选性），不再作为平铺筛选。
- **容器可导航**：human / team / project 作为关系容器，即使自身不在 `/knowledge/scopes`、未索引或不可读，只要有 children 就始终可选并继续下钻（选项标记自身状态；project_node 仅展示禁用）。只有叶子 scope（agent，或无子级的容器）需要自身在 `/knowledge/scopes` 中且已索引、数据面匹配才可选；数据面不匹配的叶子（PC 面下的 agent 等）显示「当前数据面不可选」并禁用。修复 live 场景：team atp2 自身无 team scope 时仍可进入并选择可读 agent atp2-133850-lead。
- **当前 scope 语义**：当前 KB scope 只在选中节点自身 scope 在 `/knowledge/scopes` 中、已索引且符合当前数据面时更新；无自身 scope 的容器被选只用于展开/聚合，当前 scope 置空（不打开无效 scope）。层级选择与当前 scope 分离，root/plane 切换时保留可导航容器前缀（必要时回退到当前根首个可用对象）。
- **聚合修正**：去掉 `hierarchyAggregateScopes` 的“节点自身必须 available”门槛；team/project/agent 仍按 API `aggregatable` 可聚合，human/project_node 不聚合。聚合集合 = 该节点子树中 `scopesMap` 存在、按当前数据面过滤的可读 scopes（含未索引但可读的子孙；不可读、human、project_node 不计入），集合为空则按钮禁用。ReMe 面下团队聚合 = 子树 ReMe agent scopes（含自身无 scope 的团队）；PC 面下 = PC scopes；全部 = 两者；human 自身无聚合按钮，但其下 team/project/agent 可聚合。聚合按钮仍只作用于当前最深层选中节点；要聚合 team 需停在 team（此时其子树可读 agent 计入）。
- **默认/空态**：默认团队根优先选“自身 available 或有可读子孙”的顶层对象；自身无 scope 但有可读子孙的对象照常选中并显示下一级。无 remembered scope 时自动默认；remembered scope 仅在整条路径可导航且末端自身 scope 可打开时保留。空入口/当前数据面无可用 scope 仍给出提示。
- **测试**：`knowledge-hierarchy.test.mts` 15 项（新增/更新数据面聚合、容器导航、team atp2 无自身 scope → agent atp2-133850-lead → aggregate team 集合含该 agent、human 无自身 scope 仍可下钻且子团队可聚合、数据面链截断/当前 scope 规则）；`knowledge-hierarchy-selector.test.mts` jsdom 交互（数据面选择器、team atp2 容器→可读 agent→team 聚合按钮目标、PC 面 agent 禁用/聚合禁用、级联重置/分组/human 无聚合）。node `.mts` 全套 226；i18n gate DICT=4132 使用=3360；vitest-gate 8/8；vite build；BFF 未改（Python 选定回归沿用 .317 的 94 passed）。
- **Version**：plugin.json + frontend/package.json → 0.5.2-beta9.319；dist rebuilt。

## 0.5.2-beta9.318（2026-12-16）：KB 选择器改为逐级级联下拉（按 controller hierarchy 关系）

- **移除关系树展示**：`.317` 的整树展开/每节点聚合按钮不再使用；`KnowledgeHierarchySelector` 改为一级一个 `Select`：第 1 级归属（团队默认 / 个人（human）/ 项目）→ 第 2 级当前归属的具体对象（team / human / project，可搜索）→ 第 3 级起只有上一选中节点有 `children` 才出现“下一级”下拉；children 按 kind 分组（项目 / 项目节点 / 智能体等）并逐项显示 label、PC/ReMe、未索引/不可读/仅展示；不可读、未索引和 project_node 选项禁用；可继续下钻到叶子（human→team→project→agent 等路径）。
- **级联与 scope**：当前选中 scope = 最深层选中且有 scopeId 的节点；更改上层选择时链路按新 selectedScope 自动截断，下级选择重置。归属根切换时父层重置并选中新入口首个可用顶层对象；无 remembered scope 时初始选团队根首个可用顶层对象（team 不可用则 humans→projects）；remembered scope 仅在整条路径节点均可用（在 `/knowledge/scopes` 且已索引）时保留。每级 Select 均 `showSearch`，并显示当前路径面包屑；空入口/无可打开 scope 显示提示。
- **聚合**：只保留当前最深层选中节点上的单个聚合按钮；仅 `aggregatable=true` 的 team/project/agent 节点显示（human、project_node 不显示）。聚合集合仍为该节点子树中在 `/knowledge/scopes` 内的可读 scopes（含未索引但可读的子孙，排除不可读、human、project_node），沿用 .312/.317 的 tree+graph 合并、去重、部分失败提示与聚合 alert；聚合时选择/搜索禁用，可退出。**取舍**：不强制 leaf-only（停留在 team/project 且仍有 children 时仍可聚合），按 API 的 `aggregatable`（团队可聚合）优先；按钮始终对应当前最深层节点及其子树。
- **fallback 不变**：层级 API 不可用/404 仍回落 .312「数据面 → 归属类型 → scope」平铺选择器；两套条件渲染，不同时出现。搜索、内容、知识树展示未改动。
- **测试**：新增/更新 `knowledge-hierarchy.test.mts`（12 项：解析/展平/级联路径与重置/children 分组/根默认/交集/aggregatable/聚合集合/feature 接线）、`knowledge-hierarchy-selector.test.mts`（jsdom 交互：逐级 Select、上下级重置、按 kind 分组、禁用项、PC/ReMe、聚合当前节点）；node `.mts` 全套 223、i18n gate DICT=4131 使用=3359、vitest-gate 8/8、vite build；BFF/缓存未改，Python 选定回归沿用 .317 的 94 passed。
- **Version**：plugin.json + frontend/package.json → 0.5.2-beta9.318；dist rebuilt。

## 0.5.2-beta9.317（2026-12-16）：知识库关系树导航（controller hierarchy API）＋ .312 平铺回落

- **BFF hierarchy 透传**：新增 `GET /knowledge/hierarchy`（插件前端 `/agentteams-proxy/knowledge/hierarchy`），透传 controller `GET /api/v1/knowledge/hierarchy`。正缓存 90s、负缓存 15s（`HierarchyTTLCache` 支持注入 clock 便于测试）；404/405/501 或 controller 不可达返回 `200 {available:false, reason:...}`；无 token 返回 `available:false`。`?force=1` 绕过缓存，供页面手动刷新；当前无 KB 写事件，采用 TTL + 手动刷新（未加写后失效 hook）。
- **关系树 UI**：新增 `KnowledgeHierarchySelector`；入口可选团队（默认优先，team 空时自动按 humans→projects 回退）/ 个人（human）/ 项目，展示 controller 的 humans/teams/projects 子树；无 remembered scope 时默认选中团队子树首个可用节点（remembered 仍在树中则保留并把入口切到其关系根）。节点显示 kind、label、数据面 PC/ReMe、role/nodeType 等；project_node 仅展示（scopeId=null，不可选/不可聚合）；human 节点本身不可聚合，但其下 team/project/agent 可聚合。
- **与 /knowledge/scopes 求交集**：`hierarchyNodeStatus` 区分 available / unindexed / unreadable / display_only；仅 available（在 scopes catalog 且 indexed）可打开；未索引与不可读节点标色并禁用。聚合按钮只在 aggregatable=true 的 team/project/agent 节点出现（不可读/未索引节点按钮禁用）；聚合集合 = 该节点（须自身 available）子树里在 `/knowledge/scopes` 内的可读 scopes（含未索引子孙，不含 human/project_node），继续走 .312 的 tree+graph 合并、去重、部分失败提示与聚合 alert；聚合时 scope 选择与搜索禁用，可退出聚合。
- **feature-detect fallback**：`isKnowledgeHierarchyAvailable` 为 false/请求失败时保留现有 .312「数据面 → 归属类型 → scope」平铺选择器，二者条件渲染、不同时出现；挂载先显示现有选择器，层级可用后原子替换。搜索仍在单 scope 且非聚合时可用。
- **测试**：新增 `knowledge-hierarchy.test.mts`（10 项：解析/展平/根默认/交集/aggregatable/聚合并集/标签/fallback 接线）、`knowledge-hierarchy-selector.test.mts`（SSR 组件：聚合按钮与禁用、PC/ReMe、未索引/不可读/仅展示）、`tests/test_knowledge_hierarchy.py`（4 项：正负 TTL、force、404 负缓存、无 token）；node `.mts` 全套 221、i18n gate DICT=4126 使用=3355、vitest-gate 8/8、Python 相关 94。
- **Gap**：controller PR #1910（feat/service 的 `GET /api/v1/knowledge/hierarchy`）尚未合入/部署 live，无法做真实 controller live 验证；本版通过 BFF/前端单测覆盖 `available:false` 回落。human 入口沿用 .315 的「个人（human）」标签。
- **Version**：plugin.json + frontend/package.json → 0.5.2-beta9.317；dist rebuilt。

## 0.5.2-beta9.316（2026-12-16）：工作区文件编辑按 KB allowlist 门控（#1870 item 4 移植）

- **Policy 对等移植**：新增 `frontend/src/lib/workspaceFilesPolicy.ts`，与 controller `validateKbPath(path, true)` 对齐：仅 `MEMORY.md`（仅顶层单文件）、`memory/**`、`digest/**` 可写；≤4 段、每段 ≤255 UTF-8 字节、拒绝 `.`/`..`/空段/隐藏路径/反斜杠/NUL/绝对路径；错误文案与 controller 一致；单测覆盖全部正反例。
- **Worker 文件面板门控**：`WorkerWorkspaceFilesPanel` 仅在「文本 preview_kind 且路径可写」时显示编辑/保存；其余文件只读预览与下载，并显示工作台风格提示「该路径不在知识库可写范围（{scope}）内，仅支持只读预览与下载。」（i18n 中英同步）。文本文件也提供下载按钮；非 KB 文本预览/下载走插件 KB 只读通道，避免 controller file-content/file-download 的 allowlist 400。若出现非 KB 路径（如未来的顶层 AGENTS.md/SOUL.md），不会显示保存入口。
- **写预检**：`writeWorkspaceFile` 在前端先做同一 allowlist 校验，非法路径不发请求；工作台 BFF（generic controller catch-all）新增 Python 镜像 `agentteams_connector/workspace_files_policy.py`，在 `workspace-files/file-content` PUT 转给 controller 前先 400，controller 仍是最终权威。Dashboard 的专门 BFF 路由在插件侧不存在（写入复用 generic catch-all），本次按实际结构在 catch-all 加门。
- **顶层文件说明**：当前 Worker 文件面板（.55 起）只提供 memory / digest 两个根；controller tree 不接受空 path，因此它原本就不列出顶层 AGENTS.md/SOUL.md（不是本次隐藏）。ManagerDetailPane 的 SOUL/AGENTS 走 `updateManager`（Manager CR API），不经过 workspace-files；Worker CR 表单的 soul/agents 字段也走 CR。若后续要恢复 dashboard 同款顶层只读树，需要另开 UI/读通道（插件 KB Docker ls/file 或 controller 读端点）。
- **测试**：新增 `frontend/tests/workspace-files-policy.test.mts`（3 组全量正反例）、`frontend/tests/workspace-files-panel.test.mts`（jsdom 交互：非 KB 无编辑/保存；KB 路径可编辑→保存，下载可用）；`workspace-files.vitest.test.ts` 增补写预检与只读通道用例（13/13）；新增 `tests/test_workspace_files_policy.py`（含 BFF 前置拒绝/放行，48 passed）。
- **Verification**：tsc / i18n gate（DICT=4118 使用=3348 缺=0 重=0）/ node `.mts` 210 / vitest-gate 默认 8/8 与 workspace-files 13/13 / vite build；Python 相关 124 passed（含新增 48）。
- **Version**：plugin.json + frontend/package.json → 0.5.2-beta9.316；dist rebuilt。

## 0.5.2-beta9.315（2026-12-16）：KB scope 选择器 human 标签本地化

- Knowledge 页 scope kind 与分组标签的 human 文案由「个人」/「个人 · PC」改为「个人（human）」/「个人（human）· PC」，英文映射为「Human」/「Human · PC」；团队 / 项目 / 智能体文案保持不变。`scopeKindLabel`、`scopeGroupLabel` 与测试同步。
- **Verification**：tsc / i18n 门 / node `.mts` 全套 / vitest-gate / vite build。
- **Version**：plugin.json + frontend/package.json → 0.5.2-beta9.315；dist rebuilt。

## 0.5.2-beta9.314（2026-12-16）：Provider 类型对齐 Console，移除无效 pathPrefix，缓存 consumer/schema 骨架

- **Provider 类型对齐**：本地临时清单从 31 改为 Console 实际可用的 **26** 类（移除 hunyuan / spark / cloudflare / deepl / together-ai）；这 5 类不再出现在新建类型下拉；不加入 Console 无 handler 的 core-only 7 类。编辑遗留禁用类型记录时以禁用项回显。
- **schema 取数骨架（feature-detect）**：BFF 新增 `GET /gateway/ai-provider-types`（尝试 upstream `GET /v1/ai/provider-types`，controller 优先 / Console 回退）；BFF 与前端对可用结果缓存 15 分钟、不可用结果短负缓存 60 秒；Provider 类型下拉优先使用远端 schema，缺 API 时回落本地 Console-enabled 清单（不把假设 API 当成已可用）。
- **删除无效写入**：不再把 `rawConfigs.pathPrefix` 当受控字段写入/回显（core 无该字段）；它和 `providerBasePath` 等未知键保留在高级 rawConfigs JSON 中。Base URL 仅 OpenAI 类型展示。`providerRequiresToken` 收窄为 legacy hint 且不再阻塞创建（凭据由网关裁决）；`providerEndpointSummary` 只展示显式自定义端点，不再抄 Console 默认地址。
- **缓存安全**：`fetchGatewayConsumers` 加 60s 缓存（失败不写）；Provider 响应在进入前端缓存/返回表单前递归移除 `tokens`、`apiTokens`、`awsAccessKey`、`awsSecretKey`、`vertexAuthKey`（Console 回退路径不脱敏）。
- **BFF**：新增 `gateway_schema_cache.py`（TTL + 每 key 单飞）；`gateway_api.py` 增加 schema 路由、schema cache key 含 controller/gateway 身份；source 语义保持。
- **测试**：`gateway-model.test.mts` 增至 18 项（类型集合、schema 解析、凭据脱敏、consumer 解析、缓存接线等）；BFF 增加 provider-types 透传/负缓存测试；Python gateway 测试 36 passed（test_controller_auth_dual）。
- **Verification**：tsc / i18n 门 / node `.mts` 全套 206 / vitest-gate 8/8 / vite build；Python gateway 相关 70 passed。
- **Version**：plugin.json + frontend/package.json → 0.5.2-beta9.314；dist rebuilt。

## 0.5.2-beta9.313（2026-12-16）：模型网关编辑补齐与非破坏性合并

- **Provider 编辑**：类型列表补全为 Higress SDK 的 31 种（新增 ai360 / deepl）；Provider 名称按 Controller 连接 ID 规则做前端校验；令牌对 Ollama / VLLM / 自定义 OpenAI URL 等按该策略不再强制；令牌故障转移补齐阈值、间隔与超时字段，编辑时未修改的阈值与 healthCheckTimeout 原样保留；Base URL/路径前缀只对 OpenAI 类型展示；新增高级 rawConfigs JSON，用于编辑 customSettings/类型专属等未结构化字段，保存时与未知键合并，不再静默丢失。
- **Route 编辑**：编辑不再重建整条路由；未展示的 domains、headerPredicates、urlParamPredicates、fallbackConfig、cors、headerControl、proxyNextUpstream、customConfigs、customLabels 经 merge 保留；认证保留非 key-auth 的凭据类型；授权 Consumer 改为 Controller 名单下拉（名单不可用时仍可标签输入）；上游权重（含单上游）始终校验总和为 100；fallbackConfig 受 Controller `fallbackConfigWritable` 门控：未开放时提示、保存移除该字段，UI 不伪称可写。
- **模型管理页**：BFF 透传 source（controller / console），页面按真实来源显示，不再把 Controller 写面误标为「Higress Console（透传）」；Provider/Route 增加 type/protocol/endpoint/credentials 与 path/modelPredicates/fallback 等只读列，并可展开查看原始记录（Provider 详情脱敏）。
- **模型弹窗**：展示所选 provider/model 的网关解析（route → provider/target、provider 类型/协议、在用标记、内置 alias / 未解析 / 不在候选等状态）；L1 可对所选模型做上游连通性探测（Controller `POST /api/v1/gateway/assets/models`，只验证连通性，不代表 Worker 网关授权或模型能力）。
- **模型授权**：People 授权弹窗在网关模型目录不可用时给出提示，说明无法校验或新增 Provider/模型。
- 新增 `frontend/tests/gateway-model.test.mts`（13 项纯函数测试），覆盖 rawConfigs/tokenFailover 保留、route 合并、权重校验、类型列表、凭据脱敏、探测解析等。
- **Verification**：tsc / i18n 门 / node `.mts` 全套 / vitest-gate 8/8 / vite build；Python 网关相关单测 68 passed。
- **Version**：plugin.json + frontend/package.json → 0.5.2-beta9.313；dist rebuilt。

## 0.5.2-beta9.312（2026-12-16）：KB 多级 scope 选择器与聚合视图

- Knowledge 页 scope 选择器改为三级级联：数据面（全部 / PC / ReMe）→ 归属类型（随数据面动态：PC→个人/团队/项目，ReMe→智能体）→ scope（保留 label/id/kind/数据面搜索与未索引/显示空 scope）。Level1 改变时 Level2 重置为「全部类型」，Level3 自动切换到筛选内可用 scope 并提示；筛选无可用 scope 时清空并提示。
- 新增「聚合」开关：对当前 Level1+Level2 过滤后的全部 scope 并发拉取（上限 4，tree+graph 扁平任务池）并合并为单一视图；节点 id/边端点加 `<scope>::` 前缀避免冲突、保留 `scope` 归属，节点/边去重，stale/degraded 取 OR。0/1 个 scope、部分 scope 拉取失败均有提示。
- 聚合模式下关闭 scope 选择与 scope 内搜索（提示关闭聚合后恢复）；点击聚合视图节点仍可按节点所属 scope 打开内容，内容面板显示来源 scope。单 scope 的搜索/内容查看逻辑保留。
- 新增纯函数测试（多级过滤/级联、聚合 scope 集合、tree/graph 合并去重、并发上限）；i18n 新键同步。
- **Verification**：tsc / i18n 门 / node `.mts` 全套 / vitest-gate / vite build；UI 待安装 live 复验。
- **Version**：plugin.json + frontend/package.json → 0.5.2-beta9.312；dist rebuilt。

## 0.5.2-beta9.311（2026-12-16）：KB scope 选择器区分 ReMe / PC 数据面

- Knowledge 页 scope 选择器分组标题与选中 scope 标签显示数据面（个人 · PC / 团队 · PC / 项目 · PC / 智能体 · ReMe（私有），tooltip 说明来源）；默认 scope 改为纯函数选择（记住上次 → L2 优先本人 human → 首个已索引 scope → 最后回退列表首项）。
- 未索引（无 `indexed_at`）scope 默认隐藏并加「显示空 scope」开关；当前选中保留、全空时仍显示并提示；selector 搜索可匹配 label / id / kind 标签 / 数据面；无 scope 时禁用 scope 内搜索并新增搜索按钮。
- 知识树 group 与搜索命中 kind 增加中文映射（原子记忆 / 记忆 / 摘要等，保留 key）；空态文案本地化；i18n 新增键。
- **Verification**：tsc / i18n 门 / node `.mts` / vitest-gate（i18n-coverage）/ vite build；UI 待安装 live 复验。
- **Version**：plugin.json + frontend/package.json → 0.5.2-beta9.311；dist rebuilt。

## 0.5.2-beta9.310（2026-12-16）：版本号 bump

- 仅版本号 bump（0.5.2-beta9.309 → 0.5.2-beta9.310）；无功能变更。

## 0.5.2-beta9.309（2026-12-16）：版本号 bump

- 仅版本号 bump（0.5.2-beta9.308 → 0.5.2-beta9.309），无功能变更；等待下一轮功能性改动携带发布。
- **Verification**：—（仅版本字符串）；dist 版本字符串同步。

## 0.5.2-beta9.308（2026-12-16）：Pi v10 设置英文翻译

- 为 Pi v10 新增的 9 个设置字段及 9 条帮助文案补英文（runtimeConfig 字典）；中文源标签在英文 UI 中不再回落中文。
- **Verification**：tsc / i18n DICT=4040 缺 0 / node `.mts` / build；live 文案待复验。
- **Version**：plugin.json + frontend/package.json → 0.5.2-beta9.308；dist rebuilt。

## 0.5.2-beta9.307（2026-12-15）：模型高级字段控件与中文标签

- 统一模型弹窗的模型路由字段按 normalize 后的 enum 属性渲染 Select（wire/steering/followUp 等不再退化为文本 Input），并使用运行时字段中文标题。
- **Verification**：tsc / i18n / vite build；model modal enum live pending。
- **Version**：plugin.json + frontend/package.json → 0.5.2-beta9.307；dist rebuilt。

## 0.5.2-beta9.306（2026-12-15）：DSH 原生功能进入运行配置；模型设置收敛到统一弹窗

- DSH「运行时配置」卡现在包含 `WorkerDshFeaturesSection`（Agent 循环/团队/子代理/Shell/Web/压缩/系统提示等原生卡片）与 full entry catalog；Worker 插件卡只保留 profile 插件库存/安装/卸载。DSH 运行时配置不再只有 10 个固定键。
- DSH/Pi 的模型路由设置（baseUrl/wire/maxTokens/contextWindow/reasoning）从 Runtime Config 移入统一「模型配置」弹窗的「模型路由设置（运行时）」区，与模型选择器同一次保存；运行时配置不再出现第二个模型页签。
- Pi surface 扩展（后端 v10 配合）：retry maxAgentDelayMs/provider maxRetryDelayMs、branchSummary、codemode mode/inlineBudget、enableSkillCommands、steering/followUp modes；renderer 同步物化到 settings.json。
- **Verification**：tsc / i18n / node `.mts` / vitest-gate / vite build；标的后端 Pi v10/知识库自动索引需镜像重建后 live 复验。
- **Version**：plugin.json + frontend/package.json → 0.5.2-beta9.306；dist rebuilt。

## 0.5.2-beta9.305（2026-12-15）：Pi/DSH 生效说明与 v9 对齐

- Pi 运行配置的 apply reason 不再写“Pi v8 全部 restart”：模型/设置/MCP 说明为 bridge 重渲染 + 回收 idle room 后下一轮生效；运行限额仍重启。DSH restart 说明明确仅 maxTokens/wire/turnTimeout 等容器 env 绑定字段。
- **Verification**：tsc / i18n / node `.mts` / runtime-labels / vite build；live 说明文案待复验。
- **Version**：plugin.json + frontend/package.json → 0.5.2-beta9.305；dist rebuilt。

## 0.5.2-beta9.304（2026-12-15）：统一模型选择器接入当前在用模型目录

- controller `model-access` 现在返回 `catalog`：当前 Worker/Manager spec 里实际引用的模型（至少包含当前 Worker 模型），并只在成功枚举时把 `catalogUnavailable` 置 false；Higress/SGLang 目录仍可叠加，不回退成猜的 provider。
- Worker 模型配置弹窗把该 catalog 并入统一选择器候选；L1 管理员不再只看到当前一个模型，DSH/Pi 使用同一 ModelPicker（仍不新建运行时专属模型表）。
- **Verification**：tsc / i18n / node `.mts` / vitest-gate / vite build；controller 单测；live 待验证。
- **Version**：plugin.json + frontend/package.json → 0.5.2-beta9.304；dist rebuilt。

## 0.5.2-beta9.303（2026-12-15）：Pi 模型保存改为下一轮生效

- Pi worker bridge 在 runtime.yaml 变化时重跑 renderer，并回收 idle room 进程；模型、设置、MCP 的新值由下一轮新起的 room 进程加载，无需重启 Worker 容器（运行限额仍需重启）。
- 统一模型选择器保存提示按运行时 apply 表显示：qwenpaw 立即、DSH/Pi 下一轮、其余仍重启。`r2-restart` 回归同步。
- **Verification**：tsc / i18n / node `.mts` / vitest-gate / vite build；Pi 镜像与 live 待验证。
- **Version**：plugin.json + frontend/package.json → 0.5.2-beta9.303；dist rebuilt。

## 0.5.2-beta9.302（2026-12-15）：DSH 模型条目不再重复展示

- DSH 动态插件配置目录继续提供全部非模型 entry；`llm-*`、`agent-default-model`、`session-title-llm` 等模型/Provider 条目改由 Worker 统一「模型配置」选择器管理，不再在动态表单里重复一套模型输入。
- 目录保留完整 inventory 计数与提示（模型条目数量），非模型条目仍按插件分组、可搜索、可选枚举、可查看只读原因。
- **Verification**：tsc / i18n / node `.mts` / vitest-gate / vite build；QP live 待验证。
- **Version**：plugin.json + frontend/package.json → 0.5.2-beta9.302；dist rebuilt。

## 0.5.2-beta9.301（2026-12-15）：L2 全局产物页信任项目 ACL

- 全局 Manage→产物管理不再叠加 accessibleTeams 的 `team_id` 预过滤；QA 多人项目（直接 reviewer + 团队）和 R182 Test Project（human/no-team + 直接 reader）在 L2 instance 的 L2 视图可见。项目范围仍由 controller/service 项目 ACL 返回的清单决定。
- 保留项目右栏产物与既有宽/窄屏行为；不改变 L1 全量视图。
- **Verification**：tsc / i18n / node `.mts` / vitest-gate / vite build；QP live 待验证。
- **Version**：plugin.json + frontend/package.json → 0.5.2-beta9.301；dist rebuilt。

## 0.5.2-beta9.300（2026-12-15）：DSH/Pi 配置面全量插件目录与枚举/生效方式 UX

- **DSH 全量条目**：不再把 50+ 可写条目藏在「原生配置项（entries）」的无分组清单里。新增「全部插件配置（按提供插件分组）」（`WorkerDshEntryCatalog`）：按 `entry.name` 分组、跨插件/条目/字段/说明搜索、全部/可写/只读过滤、诚实计数（总数 / schemaful / 可写 / 只读无字段 / 无 schema / patch 数）与 inventory hash、schema sha 展示；可写条目保留表单/JSON 编辑入口，schemaful 非可写与无 schema 条目只读展示、不造控件。常用 8 张「插件与功能」卡保留。
- **枚举/选项元数据**：工作台从 worker 的 raw `dsh-schema` dump 归一化 enum/const/union/bounds/description/required/default，补全仅返回 types/defaults 的 controller；同时消费新 controller 的 `field_meta` 与新增 `entry.enums` / `entry.descriptions`（优先级：field_meta > entry 映射 > raw dump 推导）。schemaful 可写条目按元数据渲染 Select / Switch / 数值 / JSON，枚举字段不再当自由文本；无 schema 标签的字段仍用 humanize 兜底。
- **profile patch 状态**：条目卡/目录行显示「已写入 patch / 使用默认值」，条目编辑器展示当前 patch JSON、未保存标记、校验与 JSON 回退（保留既有保存链路）。
- **刷新**：插件 install/remove 同时失效 `worker-dsh-plugins` / `worker-dsh-schema` / `worker-dsh-entry-surface` 并立即重拉；inventory hash/schema 变化在面板顶部提示，目录条目与表单随插件集合刷新；插件配置保存、条目保存、Pi 包 install/remove/update/enable/disable 均显式失效并重读。
- **Pi v8 / 生效方式**：新增 Pi/DSH 运行配置中文 face/字段标签与帮助（`model.wire`、`settings.*`、`mcp.servers`、`runtime.*` 等）；`RuntimeConfigPanel` 增加按后端 applies 的生效方式图例与说明，`SchemaField` 为 hot 显示绿色「热生效」；模型 id/provider 仍只走统一 ModelPicker，不新增 DSH/Pi 专属模型表单；Pi 包面板注明扩展 manifest 无 config schema，避免假表单。
- **生效审计（未改 backend）**：DSH 动态 profile-patch entry = next-turn（bridge 每轮启动新 dsh 进程并重读 profile patch；新 controller 响应 `applies=next-turn`，旧响应不回退成 restart）；Pi v8 全部 restart（entrypoint 仅在容器启动时物化 `models.json`/`settings.json`/`mcp.json`）；integration controller 的 DSH surface v12 仍把 prompt/mcp/skills/model 声明为 restart（dsh-config-truth 分支 v9 的 next-turn 未进该 integration，需 backend 合入/部署后才能 UI 标 next-turn）。
- **剩余（backend / out of scope）**：DSH 默认 worker 镜像 env 未切 rc.2c（新建 worker 仍可能用旧镜像）；Pi 上游扩展 manifest 不声明 config schema；DSH runtime surface 的 prompt/mcp/skills next-turn 对齐需 backend；DSH 插件 enable/disable 后端已有但工作台仍未接 UI；记忆/KB 不在本轮范围。
- **测试**：新增 `frontend/tests/dshSchemaSurface.test.mts`（5）与 `frontend/tests/dshEntryCatalog.test.mts`（7），扩展 `frontend/tests/runtime-labels.test.ts`（9）；node `.mts` 171/171、tsc 0、i18n DICT=4013 缺0重0、vitest-gate 8/8、vite build OK（816 modules，dist 4,148.18 kB）。
- **Version**：plugin.json + frontend/package.json → 0.5.2-beta9.300；dist rebuilt。

## 0.5.2-beta9.299（2026-12-15）：admin 新建项目 owner 回退解析

- L1 admin 会话的 Matrix 身份对 controller `/api/v1/me` 是 401（不是 Human Matrix identity），.298 的 owner 解析仍为空。改为 `/me` 失败时用 Matrix `user_id` 匹配 controller human 列表（active），取 Human CR name 作为 `owner_human_uid`；admin 会话现在可创建项目。
- 匹配失败仍不伪造 owner，由 service 校验报错；standalone 不探测。
- **Verification**：Python projects_api tests / tsc / i18n / node `.mts` / vitest-gate / vite build；QP live 待验证。
- **Version**：plugin.json + frontend/package.json → 0.5.2-beta9.299；dist rebuilt。

## 0.5.2-beta9.298（2026-12-15）：修复新建项目缺少人类 owner 导致 400

- 项目创建代理在创建项目房间后，用当前 Matrix 会话 token 通过 controller `/api/v1/me` 解析登录 human，并在 `POST /api/v1/projects` body 携带 `owner_human_uid`；修复 L1 交互会话因 controller system 身份被 service 以 `owner_human_uid is required` 拒绝的问题。
- 仅非 standalone 项目解析；/me 失败时不伪造 owner，仍由 service 校验报错。
- **Verification**：Python projects_api tests / tsc / i18n / node `.mts` / vitest-gate / vite build。
- **Version**：plugin.json + frontend/package.json → 0.5.2-beta9.298；dist rebuilt。

## 0.5.2-beta9.297（2026-12-15）：项目成员 UI 发送 If-Match

- 项目成员弹窗的 add/PATCH/DELETE/transfer/leave 请求携带 `If-Match: acl-<acl_version>`；服务端 412 时提示成员已被他人修改、刷新并重试，不吞错误。
- 保留 409/403/404 及可选 If-Match 的服务端语义；`invite_to_room=true` 仍不发送。
- **Verification**：tsc / i18n / node `.mts` / vitest-gate / vite build。
- **Version**：plugin.json + frontend/package.json → 0.5.2-beta9.297；dist rebuilt。

## 0.5.2-beta9.296（2026-12-15）：产物宽屏 master-detail 回归修复

- 修复 .295 在宽屏全局产物页点选项目后隐藏左树造成的“整页跳转”感：宽屏恢复左树+右栏 master-detail，点项目只更新右栏；窄屏仍使用既有 drill-in（listOpen），触屏/鼠标交互不回归。
- 保留 .295 的两项有效修正：项目页右栏（project 作用域）产物不显示左侧树；左树项目标题不再显示 completed 标签挡住名称。
- **Verification**：tsc / i18n / node `.mts` / vitest-gate / vite build。
- **Version**：plugin.json + frontend/package.json → 0.5.2-beta9.296；dist rebuilt。

## 0.5.2-beta9.295（2026-12-15）：产物左栏与项目内产物布局修正

- 产物左栏项目标题不再显示 completed 状态标签，释放项目名显示宽度（状态仍在顶层/项目视图可见）。
- 进入项目后的产物主区不再保留左侧项目/工作区树：全局产物页可返回项目列表，项目右栏的项目产物直接显示所选项目的工作区/文件；项目内仅保留返回工作区入口。
- 全局产物默认停留在项目列表（不再自动选中第一个项目后同时占用左栏），选择项目后进入项目内产物视图。
- **Verification**：tsc / i18n / node `.mts` / vitest-gate / vite build。
- **Version**：plugin.json + frontend/package.json → 0.5.2-beta9.295；dist rebuilt。

## 0.5.2-beta9.294（2026-12-15）：项目成员弹窗细节修正

- 修复有历史 owner 字段但没有直接 owner 成员行时，同时显示「历史 owner」和「尚无所有者」的矛盾提示。
- 加宽成员角色/团队访问模式选择器，避免 `Read-only` / `Read/Write` 标签截断。
- 验证：tsc / i18n / node `.mts` / vitest-gate / vite build。
- **版本**：plugin.json + frontend/package.json → 0.5.2-beta9.294；dist 重建。

## 0.5.2-beta9.293（2026-12-15）：项目成员 / ACL 管理 UI

- **入口**：项目概览头部「项目成员」与项目页右栏「成员」打开项目成员弹窗；所有项目成员可查看，接口缺失/不可见（404）与 403 等错误如实提示。
- **展示**：项目所有者（含仅有历史字段、尚无直接成员行时的提示及所有者团队）、直接成员角色、团队授权 `access_mode`/`workspace_scope`，以及加载/刷新/空态/错误状态。
- **管理（前端仅对 L1 管理员或直接 project owner/admin 显示，后端始终是权限权威）**：添加人类成员（L1 人员列表可用时给候选，否则提示原因并允许自由输入 principal 用户名/human_uid）、添加团队授权（团队候选或自由输入 + rw/ro）、修改成员角色/团队访问模式、移除成员/团队、所有者转让（仅直接 owner，二次确认，旧 owner 降为 admin）、非所有者退出（二次确认）。L1 管理员可为尚无所有者的项目添加首个 owner；不发送 `invite_to_room`，团队授权不带 role。
- **实现**：新增 `frontend/src/lib/projectAcl.ts`（响应归一、角色/访问模式别名、身份候选与能力门控、请求体/路径构造、错误分类）、`frontend/src/api/domains/projectAcl.ts`（GET/POST/PATCH/DELETE/transfer-owner/leave）与 `frontend/src/components/ProjectMembersModal.tsx`；`ProjectOverview.tsx` / `ProjectWorkspace.tsx` / `WorkbenchPage.tsx` 接线；i18n 增补项目成员文案。
- **测试**：新增 `frontend/tests/project-acl.test.mts`（映射/门控/请求构造/源码接线）、`frontend/tests/project-acl-api.test.mts`（HTTP 方法/路径/请求体）与 `frontend/tests/project-members-renderer.test.mts`（SSR：owner / L1 / 直接 admin / 只读 / 退出）；全量 node `.mts` 159 通过。
- **验证**：tsc 0 / i18n 门 DICT=3920 缺0重0 / node `.mts` 159 / vitest-gate 8/8 / vite build OK（811 modules）。
- **已知边界**：人员列表仍为 L1-only，L2 owner 以自由输入 principal 补齐；`workspace_scope` 目前仅登记展示，文件级范围执行以服务端为准；旧 ACL 行若使用 Controller 名称/Matrix 账号/Human CR 名之外的 human_uid，前端可能只显示只读（不猜测身份，后端仍校验）；无 owner 的历史项目需 L1 管理员先补齐 owner 才能执行所有权转让。
- **版本**：plugin.json + frontend/package.json → 0.5.2-beta9.293；dist 重建。

## 0.5.2-beta9.292（2026-12-15）：AgentTeams 新品牌 Logo

- **工作台内**：顶栏、首页标题等使用新的 AgentTeams 绿色 A 标识；资产为 128×128 方形画布内的透明 mark（沿用 `frontend/src/assets/agentteams-logo.svg` 路径，现有 28/24/18px 展示不拉伸）。
- **QwenPaw App Center**：`plugin.json meta.pawapp.icon_url` 更换为新品牌黑色 app icon（1024 PNG 内嵌 data URI）；保留 `icon` emoji 作为加载失败回退。
- **验证**：tsc/i18n/node `.mts` 144/vitest-gate 8/vite build（851 modules）；L1/L2 instances health 版本 `.292`。
- **版本**：plugin.json + frontend/package.json → 0.5.2-beta9.292；dist 重建。

## 0.5.2-beta9.291（2026-12-15）：Controller 路由能力探测——旧 Controller 隐藏新功能

- **能力探测**：知识库探测 `GET /api/v1/knowledge/scopes`（404/405 → 隐藏，其余状态视为可用）；外部 Agent 探测 `GET /api/v1/agents`（404 → 隐藏，200/405 → 可用，401/403/5xx/网络不隐藏）。探测经工作台 Controller 代理执行，结果按 `config_rev` + 认证身份缓存，配置/登录变化时重新探测；不设版本号门。DSH 插件库存按 Worker 探测 `dsh-plugins`/`dsh-config-surface`，仅 `controller_too_old` 视为路由缺失。
- **隐藏门控**：旧 Controller 上隐藏管理栏「知识库」行、首页知识库快捷入口及管理页知识库域/深链；隐藏顶层「接入/纳管」tab、移动端快捷入口、管理栏「外部 Agent」行及管理页外部 Agent 域/深链；保存的 tab/管理域会自动重定向到兼容入口。知识库不恢复旧 `/kb/*` 通道。
- **DSH 面板**：缺少 DSH 插件端点时不再渲染插件库存面板与 `controller_too_old` 提示；DSH entry-surface 配置（旧 shape 回退）保留为「DSH 功能配置」，两者都缺失时不再渲染该卡。
- **测试**：新增 `frontend/tests/controllerCapabilities.test.mts`（探测分类、缓存 key、门控纯函数、源码接线与 ManageRail SSR 隐藏断言）；i18n 增补两条 DSH 配置文案。
- **版本**：plugin.json + frontend/package.json → 0.5.2-beta9.291；dist 重建。

## 0.5.2-beta9.290（2026-12-14）：工作台插件新增「接入/纳管」用户入口，并补全外部 Agent 管理面（接入码撤销 / Agent 列表诚实降级 / 团队显式选择）。

- **用户入口（顶层 tab `join`）**：新增 `components/JoinSection.tsx` 与纯函数层 `lib/joinEntry.ts`。提供接入码输入（`type=password`，提交后清空，绝不写 localStorage/不打印日志）与一键入群，走既有 `/agentteams-proxy/join/{exchange,status,revoke}`；绑定态徽章区分已绑定/未绑定/已撤销（后端 `binding-state.json` 非秘密标记在撤销/失效后保留 revoked，不与人类 L1/L2 登录混用）；绑定后展示本机 QwenPaw 助手身份（名称/团队/角色/Matrix 账号/Homeserver/有效期/房间数/本地频道 Agent），并可解除绑定（撤销）。页面明确说明这是外部纳管 Agent 身份，人类 L1/L2 登录仍在「配置」页单独管理。
- **团队与任务入口**：绑定后只读展示助手团队/角色；助手任务/进度接口尚未就绪（等待 controller 的 Team/Task/auth 支持），页面给出明确占位而非伪造任务数据，也未新造任何端点（现有 workbench 任务 API 是人类登录态作用域，不能冒充助手任务）。
- **管理面（L1，Manage > 外部 Agent / 接入码）**：接 `#1811` 的接入码撤销端点（`POST /agents/{id}/join-codes/{codeId}/revoke`）；Agent 列表优先尝试 `GET /api/v1/agents`，遇到 404/405 诚实回退本地名册并显示降级文案；创建表单用 `GET /teams` 团队下拉、不再默认 `d41`、未选团队禁用创建（团队列表不可用时自由输入仍必填）；文案标注外部纳管助手（owner=human，runtime=qwenpaw），默认角色 assistant。
- **后端安全**：`/join/status` 增加非秘密本地身份（matrix `{userId,homeserverUrl}`、rooms、channelAgentId）与 `state=bound|unbound|revoked`；仍绝不回显 accessToken/password/bindingToken（单测断言）。
- **测试**：新增 `frontend/tests/externalAgentEntry.test.mts`（状态映射、安全白名单/交换响应脱敏、入口与 tab 接线、管理面无 d41/显式选团队/撤销/assistant 标注）与 `frontend/tests/joinSectionRenderer.test.mts`（SSR：password 输入、已绑定身份、未绑定/已撤销、秘密不进入 DOM）；扩展 `tests/test_join_api_1681.py`（status 安全身份/撤销标记/新跳转清标记）。tsc 0 / i18n 门 DICT=3862 缺0重0 / vitest-gate 8/8 / node tests 135/135 / vite build OK（806 modules）/ pytest 899 passed（join 专项 19 passed）。
- **验证**：新增 `ui-external-agent-entry-probe.py`：live 验证接入/纳管 tab、password 接入码输入、live `/join/status` 与绑定态；路由 mock 验证已绑定身份展示、一键入群（含一次性 Matrix accessToken/password/bindingToken 哨兵）不泄漏到页面/控制台/localStorage/HTML、撤销后徽章与身份移除，0 page errors；L1 管理面校验 owner=human/runtime=qwenpaw、GET /agents 列表尝试降级文案、团队选择不默认 d41。既有探针 `ui-runtime-config-surface` / `ui-dsh-entries` / `ui-a10-topology-rooms` / `ui-project-sort-group-sync` / `ui-kb-service-cutover` 均 PASS。双端部署 .290（备份 `.bak-beta9.289`），health 与 `/api/plugins` manifest 均为 0.5.2-beta9.290 active/enabled/loaded。
- **已知边界**：controller `#1811` 核心（Team 成员 / Task 指派与进度 / binding-token 鉴权 / assistant 角色行为）仍在进行；当前只完成绑定闭环与真实身份展示，本地助手创建/接收真实任务需等待 ext-agent-team-auth PR；`GET /api/v1/agents` 列表端点尚不存在（已做诚实回退）；完整 live E2E 待上述落地。
- **版本**：plugin.json + frontend/package.json → 0.5.2-beta9.290；dist 重建。

## 0.5.2-beta9.289（2026-12-14）：DSH 配置真相——统一字段渲染器消费 controller field_meta，入口/插件/模型生效语义按 applies 展示。

- **统一渲染器/校验器**：新增 `frontend/src/lib/dshFieldSchema.ts`（field_meta 归一、控件决策、嵌套枚举/说明提示、与服务端同形的校验）与 `components/DshSchemaFieldEditor.tsx`。`DshEntryFieldEditor.tsx` 与 `DshPluginConfigForm.tsx` 收敛为同一渲染器的薄适配器（插件 configSchema 归一为同一字段形状），删除插件表单里重复的 enum/boolean/number 控件逻辑。enum/const→Select、boolean→Switch、integer/number→InputNumber（min/max/exclusive 边界与 step）、union（如 integer|"provider-managed"）→取值形式选择+数值控件、object/array→JSON 编辑器（嵌套 enum/description 提示）、required 标记、description/pattern/取值范围/default/nullable（可设/取消 null）；旧 controller 无 field_meta 时按 `types` 回退到文本/开关/数字/JSON。表单与 JSON 模式保存前都跑本地校验，格式为 `field <path>: <reason>`，服务端 422 message 原样展示。
- **生效语义**：DSH entry 与插件配置写响应按 `applies` 展示「下一轮生效」（新 controller ok；旧 controller 的硬编码 restartRequired=true 不再误导，DSH profile patch 在下一 DSH 进程读取）；`lifecycle.ts` 按 runtime 表返回模型保存文案——qwenpaw 立即生效、deepseek-harness 下一轮生效、Pi 重启后生效并给出「立即重启」动作。DSH entry 编辑器逐字段显示入口 applies 徽标；运行配置面继续消费 surface `applies`/pendingRestart 的逐字段 next-turn/restart 提示（maxTokens/wire/turnTimeout 等真实需重启项保持重启提示）。
- **测试**：新增 `frontend/tests/dshFieldSchema.test.mts`（10 用例：enum/union/数值边界/required/nullable/嵌套/插件 schema/无 field_meta 回退/apply 语义/源码接线）与 `frontend/tests/dshFieldRenderer.test.mts`（SSR：enum/union/数字/必填/下一轮标签、不同 metadata 回退、插件表单共用渲染器）；扩展 `frontend/tests/dshEntryDraft.test.mts`（enum/union/nullable 往返、required 默认值落盘、显式 null）；`frontend/tests/r2-restart.test.ts` 更新 DSH next-turn 与 per-runtime apply 表。tsc 0 / i18n 门 DICT=3829 缺0重0 / vitest-gate 8/8 / node tests 127/127 / vite build OK（804 modules）。
- **验证**：新增 `ui-dsh-field-meta-probe.py`：live surface 111 entries、field_meta=0/applies=0（controller 镜像待重建）时验证 legacy 回退可打开 entry 编辑器；路由 mock field_meta 下 Select×2、InputNumber×1、Switch×2、JSON 编辑器×1、必填/下一轮生效/description/pattern/nullable/嵌套提示全部 PASS。既有探针 `ui-runtime-config-surface`/`ui-dsh-entries`/`ui-a10-topology-rooms`/`ui-project-sort-group-sync`/`ui-kb-service-cutover`（L1 instance、L2 instance）均 PASS。双端部署 .289（备份 `.bak-beta9.288`），health 与 `/api/plugins` manifest 均为 0.5.2-beta9.289 active/enabled/loaded。
- **已知边界**：live controller 镜像尚未包含新 field_meta/applies；重建部署后同一渲染器自动切换到动态 Select/union/边界控件。controller PR #1780 的 body 仍是旧版本（由 lead 处理）。
- **版本**：plugin.json + frontend/package.json → 0.5.2-beta9.289；dist 重建。

## 0.5.2-beta9.288（2026-12-14）：知识库页切到统一 service Knowledge API（按 scope），移除 QwenPaw 运行时与 L2 客户端门控。

- **统一数据面**：`frontend/src/api/domains/kb.ts` 改调用 `/agentteams-proxy/controller/api/v1/knowledge/{scopes,{scope}/tree,graph,content,search}`；新增 `lib/knowledgeService.ts` 对冻结响应做防御性映射、按 kind/group 分组、GraphCard 视图转换与失败分类（401/403/503/404）。旧插件 `/agentteams-proxy/kb/*` 调用从该页彻底移除，不做静默 legacy fallback。
- **页面（只读 scope 视图）**：`components/KnowledgeBase.tsx` 改为四锚点 scope 选择器（human/team/project/agent）+ 知识树（cursor 加载更多）+ 图谱 + 内容预览/下载 + 当前 scope 搜索；展示 stale、indexed_at、capabilities；空投影、加载态与各类错误均有明确提示。保留原 GraphCard 视觉与交互。
- **权限/运行时**：删除 `if (!isAdmin)` L2 拦截与“L2 团队只读视图待接入”提示；页面只按 service 返回的 scopes 渲染，L1/L2 由 service authz 决定，不再按 runtime 拦截。KB 页移除 RuntimeNotice / `isQwenpawOnlyDisabled` 与 KB 专用“知识文件视图仅支持 QwenPaw 运行时”文案；通用 RuntimeNotice 继续用于真正 QwenPaw-only 的功能。
- **退役**：删除旧 `kb/RemoteKbView.tsx`、`kb/parts.tsx`、`kb/persist.ts` 与旧 KB API 类型/函数；`kb/types.ts` 仅保留 GraphCard 节点类型；清理旧 KB i18n key 并补充新 scope 视图文案（DICT=3817 缺0重0）。
- **测试**：新增 `frontend/tests/knowledge-service-cutover.test.mts`（6 用例：响应映射/分组/图卡视图/失败分类/无旧通道与无 runtime、L2 门控源码断言）；tsc 0 / i18n 门 DICT=3817 缺0重0 / vitest-gate 8/8 / node tests 113/113 / vite build OK。
- **验证**：新增 `ui-kb-service-cutover-probe.py`（L1 instance L1：scopes 200 + 空态 PASS；L2 instance L2：不再客户端拦截、调用 scopes 收到 controller 403 并显示权限提示、无旧 `/kb/` 调用、无页面错误）；`ui-kb-service-nonempty-mock-probe.py` 以路由 mock 验证 scope/tree/graph/content/search 全链路 PASS；原有四探针（runtime-config-surface、dsh-entries、a10-topology-rooms、project-sort-group-sync）均 PASS；双端部署 .288 并核对 health/manifest。
- **已知边界**：service Knowledge API 已支持 L2/leader/worker 的 scope 级读鉴权，但 controller `internal/auth/authorizer.go` 当前未注册 `knowledge` 资源 kind，knowledge 路由对 L2 返回 403（本轮按协调规则未改 controller）；controller 放行读动作后 L2 才会拿到服务端 scoped scopes。知识投影为空（scopes=[]），页面显示“服务端尚未建立知识投影”，需配置 PC/ReMe 并 reindex（P0-2）后才有数据。
- **版本**：plugin.json + frontend/package.json → 0.5.2-beta9.288；dist 重建。

## 0.5.2-beta9.287（2026-12-14）：外部纳管 Agent 的 `/join` 将 Matrix 频道配置接入本地 Agent，聊天回复不再输出密码。

- **频道接线**：新增 `agentteams_connector/join_channel.py`，通过宿主既有配置 API（`load_agent_config` / `save_agent_config`、`ChannelConfig` / `MatrixConfig`）把 exchange 返回的 `homeserver` / `user_id` / `access_token` / `password` 写入当前（或目标）Agent 的 `channels.matrix` 并启用；`/join` 使用 `HookContext.agent_id`，HTTP exchange 支持可选 `agentId`（缺省回退活动 Agent），宿主 config watcher 随后热加载频道。
- **凭据脱敏**：`/join` 聊天回复只返回 team/role、账号、homeserver 与频道应用结果摘要，不再把 `matrix.password` 拼进聊天消息；密码、access token、绑定 token 仅保留在本地 `binding.json`（目录 700、文件 600）与设计内的 HTTP 响应中。
- **归一化与清理**：统一 exchange/status/reply 的 team/role 解析（修复显示“团队：None”），`binding.json` 保存 team/role 与应用得到的 `channelAgentId`；绑定路径按 `config._CONFIG_DIR` 动态派生；revoke、status 401/403（含 admin unbind 后检测）与 startup 绑定检查失效时，删除本地绑定并按绑定 userId 清理对应 Agent 的 Matrix 频道身份。
- **测试**：新增 `tests/test_join_api_1681.py`（16 用例）；全量 pytest **896 passed**（1 warning）；`py_compile` / `git diff --check` 通过。
- **验证**：tsc 0 / i18n 门（DICT=3828 缺0重0）/ vitest-gate 8/8 / node 测试 16/16 / vite build OK；双端部署 .287 并核对 health/manifest。
- **版本**：plugin.json + frontend/package.json → 0.5.2-beta9.287；dist 重建。

## 0.5.2-beta9.286（2026-12-14）：项目排序/分组跨页同步——项目页左栏、首页工作流总图、项目页团队范围图、产物面板统一持久化排序与分组顺序。

- **单一排序源**：`lib/projectSort.ts` 新增 `useProjectSortSettings`（同页自定义事件 + 跨标签页 storage 订阅）；项目页左栏排序 Segmented 首次从 `readProjectSort` 初始化、切换即 `writeProjectSort` 持久化（此前项目页从不写该设置，首页总图只读存储，两页排序状态与顺序漂移）。首页总图与产物面板复用同一设置并实时刷新。
- **分组显示顺序单一实现**：新增 `lib/projectViewOrder.ts` 的 `orderProjectDisplay` / `projectTopologyOrder`，统一「排序 → 用户组/固定来源组/未分组桶顺序 → 组内顺序（仅自定义排序）」；项目左栏、首页总图、项目页团队范围图与产物面板共用。首页总图分组筛选改用 `projectGroupBuckets`（含固定来源组与有效分组），`AggregateTopology` 组标签按组 id 去重、仅在调用方提供分组投影时渲染。
- **首页总图**：新增与项目页同一份排序 Segmented（时间/名称/自定义）；`projectOrder` 现含分组顺序 + 组内顺序，不再与项目页分组错位。
- **产物面板**：删除重复的 customOrder 读取器，排序模式接入共享持久化设置；全局产物树分组改用共享 helper（用户组 → 固定来源组 → 未分组，按项目分组顺序，修复原先按组名排序与固定来源组缺席）。
- **测试**：新增 `frontend/tests/project-sort-group-sync.test.ts`（排序持久化/订阅、分组桶顺序 + 组内顺序、拓扑投影、接线断言；7 用例）。
- **验证**：tsc 0 / i18n 门（DICT=3828 缺0重0，无新增 key）/ vitest-gate 8/8 / 新 node 单测 7/7 / vite build OK。
- **版本**：plugin.json + frontend/package.json → 0.5.2-beta9.286；dist 重建。

## 0.5.2-beta9.285（2026-12-14）：插件/包写操作后热跟随运行时配置面 + 清理 Pi 配置卡残留。

- **`manage/ResourceCards.tsx`**：新增 `surfaceTick` 与 `refreshSurface`，`WorkerPackagesPanel` / `WorkerDshPluginsPanel` 写成功后回调父级重探测运行时 surface，能力卡按新声明热跟随，无需刷新页面。
- **Pi v8 配置面**：沿用通用 `WorkerRuntimeConfigSurface` / `RuntimeConfigPanel`（model / settings / mcp / runtime 全部由 controller surface 驱动），未新增 Pi 专属表单；DSH 动态 entry 面仍走 `dsh-config-surface`（Pi 扩展 manifest 无 schema，controller 未提供等价 entry 面）。
- **清理**：删除 `PiConfigCard` 遗留注释与 5 个失效 i18n 键；`WorkerDshEntrySurfaceResult` 去掉已废弃的 `allowlist` 字段，保留 schema-driven writable 语义。
- **测试**：新增 `frontend/tests/runtime-surface-refresh.test.mts`（Pi v8 face 分桶、写后重探测接线、残留清理）。
- **验证**：tsc 0 / i18n 门（DICT=3828 缺0重0）/ vitest-gate 8/8 / vite build OK。
- **版本**：plugin.json + frontend/package.json → 0.5.2-beta9.285；dist 重建。

## 0.5.2-beta9.284（2026-12-14）：修复 DSH entry 配置保存被旧隐藏 key 卡 422、以及 JSON↔Form 切换静默丢失 JSON 编辑。

- **`lib/dshEntryDraft.ts`**：`buildDshEntryConfig` 改为只从 `entry.fields`（schema 暴露字段）构建 payload，不再 `{ ...current }` 把旧 patch 里的隐藏/未知 key 原样回传；新增 `filterDshEntryFields` / `parseDshEntryConfigText` / `dshEntryDraftFromConfig`，JSON 模式保存同样裁掉未知 key，JSON→Form 切换解析当前 JSON 并应用到草稿（保留字段删除与“未设置”语义）。
- **`WorkerDshPluginsPanel.tsx`**：表单 / JSON 切换不再把 draft 重置回 initial；JSON 解析失败或字段类型不符时留在 JSON 模式并显示错误；注释移除 allowlist 残留（改为 schema-driven）。
- **测试**：新增 `frontend/tests/dshEntryDraft.test.mts`（5 用例：隐藏 key 过滤、默认值/null 保留、JSON→Form 保留编辑与删除语义、非法类型拒绝、JSON 解析与字段过滤）。
- **i18n**：无新增 key，DICT 不变。
- **验证**：tsc 0 / i18n 门绿 / vitest-gate 8/8 / node --test 5/5 / vite build OK；双端部署 .284 并核对 health；`ui-dsh-config-v2-probe.py` 与 `ui-dsh-entries-probe.py` 通过。
- **版本**：plugin.json + frontend/package.json → 0.5.2-beta9.284；dist 重建。

## 0.5.2-beta9.283（2026-12-14）：DSH 原生配置改为结构化「插件与功能」设置（Agent 循环 / Agent 团队 / 子代理 / Shell / Web 搜索与抓取 / 上下文压缩 / 系统提示词）；模型与 Provider 继续走统一 ModelPicker，Native entries 保留全量兜底与 JSON 编辑。

- **`WorkerDshPluginsPanel.tsx`**：在「Worker 插件（DSH）」内新增 surface 驱动的「插件与功能」折叠区：按 DSH 原生插件分组（agent-loop / agent-team / subagent / bash-sandbox / web / web-fetch-http / compaction-basic / system-prompt），字段按 surface `types` 出 Switch / InputNumber / Input / JSON 控件，标签与帮助走 i18n；每个 entry 独立保存（只写改动字段并保留既有 loader patch），写后重拉 surface 热刷新。
- **新增 `DshEntryFieldEditor.tsx` / `WorkerDshFeaturesSection.tsx` / `lib/dshEntryDraft.ts` / `lib/dshFeatureMeta.ts`**：共享字段控件与 entry 草稿/载荷构建；「原生配置项（entries）」全量列表、inventory hash 与字段编辑器保留，编辑器新增「表单 / JSON」切换与结构化条目的「高级 JSON 编辑」入口，原生字段编辑仍按类型驱动。
- **模型/Provider 不另造 DSH 表单**：Worker 模型配置继续复用统一 `ModelPicker`（`WorkerDetailPane` / `ManagerDetailPane` → `ModelEditModal` → `ModelPicker` → `PUT /workers/{name}`），DSH / Pi 与其它运行时同一入口；`llm-deepseek` / `llm-pi-ai` / `agent-default-model` / `session-title-llm` 等模型条目仍可在 Native entries 兜底中编辑。
- **i18n**：新增 105 个 en 键；i18n 门 DICT=3834 缺=0 重=0。
- **验证**：tsc 0 / i18n 门绿 / vitest-gate 8/8 / vite build OK；双端部署 .283 并核对 health；既有 Native entries 探针通过；新增 Playwright 检查结构化插件区渲染与统一模型选择器入口。
- **版本**：plugin.json + frontend/package.json → 0.5.2-beta9.283；dist 重建。

## 0.5.2-beta9.282（2026-12-14）：拓扑 Room 节点使用房间缓存中的权威房名（无 room_name 时回退 Room 缓存，再到任务组标题）。

## 0.5.2-beta9.281（2026-12-14）：工作流拓扑大数据默认折叠（P3）——项目根 >12 时默认只显示项目层（点击根展开子树），小数据仍默认 3 层。

## 0.5.2-beta9.280（2026-12-14）：`invalidate_data_caches` 账号切换时补清 `_room_name_cache` / `_room_name_neg`（此前漏清）。

## 0.5.2-beta9.279（1.2.9+ 统一线 · 批次 9 子批 279：房间改名后 connector 房名缓存失效（S 面补齐）· 2026-12-14）

- **`approval_api.py` catch-all proxy**：matrix state 写入成功且路径为 `/state/m.room.name` 时，pop `_room_name_cache[roomId]`（live_api 的房名缓存无 TTL → 改名后仍读旧名）。
- **验证**：py_compile OK；双端部署 + restart → health 双端 .279。
- **版本**：plugin.json + frontend/package.json → 0.5.2-beta9.279；dist 重建。
## 0.5.2-beta9.278（1.2.9+ 统一线 · 批次 9 子批 278：工作流拓扑卡片改版（名字让位、机读 ID 移至 hover）+ zoom 下限 0.55→0.70 · 2026-12-14）

> 背景（三面议评估 P1/P2）：纵向拓扑 @55% 缩放时卡片 98px 宽 → 名字被截到 ~11-12 字符；第二行「Kind · 机读 ID」占半卡（hover 弹层已显示 sub）；根因 = 状态标签挤在名字行右侧 + 卡片高 50 + zoomToFit 下限 0.55。

- **AggregateTopology.tsx 卡片改版**：name 行去掉状态标签（全宽给名字）；第二行改为「状态（状态色）· 节点种类」，机读 ID 不再上卡面（hover 弹层仍显示 sub）；`CARD_H` 50→40（层距不变，行更紧凑）。
- **zoomToFit**：自适应缩放下限 0.55→**0.70**（信息太多时改滚动/平移，不再缩到难读的 55%）。
- **验证**：tsc 0 / i18n 门（未新增 tr 字面量）/ vite build OK；双端部署 .278 + health 双端 .278。
- **版本**：plugin.json + frontend/package.json → 0.5.2-beta9.278；dist 重建。
## 0.5.2-beta9.277（1.2.9+ 统一线 · 批次 9 子批 277：DSH 插件写操作后 entry surface 缓存失效（热刷新补齐）· 2026-12-14）

> 背景（A 面动态 entry surface 的「热跟随」缺口）：`.276` 的「Native entries」读 `dsh-config-surface` 走 30s 缓存（tag `worker-dsh-entry-surface`），但 DSH 插件 install/remove（异步任务）与插件配置写入只失效 `worker-dsh-plugins` ⇒ 插件集合变化后（inventory_hash 应变）面板 30s 内仍显示旧 entry 列表。

- **`worker.ts`**：`startWorkerDshPluginOperation`（install/remove POST）与 `updateWorkerDshPluginConfig`（插件配置 PUT）成功后同时失效 `worker-dsh-entry-surface`（与 `worker-dsh-plugins` 同批）；插件操作完成回执后 `load()` 重新拉取的 surface 即为最新 inventory（无需刷新页面）。
- **验证**：tsc 0 / i18n 门 DICT=3729 缺0重0 / vitest-gate 8/8 / vite build OK；双端部署 .277 + health 双端 .277。
- **版本**：plugin.json + frontend/package.json → 0.5.2-beta9.277；dist 重建。

## 0.5.2-beta9.276（1.2.9+ 统一线 · 批次 9 子批 276：DSH 原生配置项动态表单（dsh-config-surface 消费；插件即配置面第一步 UI）· 2026-12-14）

> 背景（用户「Pi/DSH 配置面还没做好」+ controller 动态 entry-config surface）：DSH headless profile 的配置面由 loader entries 构成（live dump 111 entries/77 schemaful），此前工作台只能查看 Profile schema 只读折叠区，无法配置原生设置（Agent loop/Subagent/Shell/Web search 等）。本批把 controller 的 dsh-config-surface 接到工作台：Worker 插件（DSH）面板新增「原生配置项（entries）」折叠区，按 allowlist 列出可写 entry（agent-loop/subagent/bash-sandbox/web/web-fetch-http/compaction-basic/system-prompt），字段/默认值/类型来自 worker 自己的 dump schema。

- **API 域 `worker.ts`**：新增 `fetchWorkerDshEntrySurface`（GET `/agentteams-proxy/workers/{w}/dsh-config-surface`，30s 缓存）+ `updateWorkerDshEntryConfig`（PUT `{id, config}`，写成功后失效 worker-dsh-entry-surface / worker-dsh-plugins / worker-dsh-schema 标签）。
- **后端代理 `worker_dsh_plugins_api.py`**：新增 GET/PUT `/workers/{worker}/dsh-config-surface`（Controller 代理；GET 404 → `available=false, reason=controller_too_old` 诚实降级；worker 名/entry id 正则门控）。
- **`WorkerDshPluginsPanel.tsx`**：新增「原生配置项（entries）」折叠区（inventory hash + 可写计数 + 每个可写 entry 的字段摘要与「配置」按钮）；编辑器 Modal 按字段类型出控件（boolean → Switch / integer,number → InputNumber / string → Input / 其它 → JSON TextArea），初始值取 loader patch 现值否则取默认值，保存调 PUT；写后提示「已保存（重启 worker 后生效）」。allowlist/字段/凭据校验由 controller 裁决（400/422 原样透传展示）。
- **i18n**：新增 7 个键（`missing.ts` 补齐），i18n 门 DICT=3729 缺=0 重=0。
- **验证**：tsc 0/i18n 门绿/vitest-gate 8/8/vite build OK；live UI（L1 instance L1）：DSH worker 详情 → Worker Plugins →「原生配置项（entries）」列出 7 个可写 entry 并可打开字段编辑器；GET 返回 111 entries/77 schemaful/inventory_hash 18c56e5c…。
- **版本**：plugin.json + frontend/package.json → 0.5.2-beta9.276；dist 重建。

## 0.5.2-beta9.275（1.2.9+ 统一线 · 批次 9 子批 275：Inbox 审批卡正文人性化（审批消息模板 → 紧凑单行，用户不再见字面 `**` 星号与 ``` 围栏）· 2026-12-14）

> 背景（视图深度回归发现 + 定性）：Inbox 审批卡此前裸渲染 `{a.body}`（NotificationCenter L517），而 Worker tool-guard 审批消息本身是固定模板结构化 markdown（`🛡️ **Approval Required**` + `• **Tool**: \`Bash\`` + Severity/Findings + Risk Details + Parameters ```json``` 块，/room-approvals 活体 4 条全同形态）⇒ 用户可见字面 `**` 星号与代码围栏。全 workbench = 产品级 plain-text 渲染决策（chat 消息流同样裸显），本批按 D8（beta9.13）`humanizeInboxBody` 渲染层修复先例扩第④分支（审批模板紧凑化），不改写入侧。

- **util.ts `humanizeInboxBody` 扩④分支**：gate = 含 `🛡️` 标记 + 含 `Approval Required`（旧版「⏳ Waiting for approval」形态不命中 = 原样保留；宿主通知事件 body 带「sender：」前缀——「manager：🛡️ **Approval Required**…」——故 gate 用 `includes` 非 `startsWith`，活体 Notification Center 宿主事件取证）→ 提取 Tool/Severity/首条风险发现 → 紧凑单行「🛡️ 审批请求：Bash · 🔴 HIGH — Shell command contains 'rm' which may cause data loss」；模板残缺 → 降级行不崩。
- **NotificationCenter.tsx L517**：审批卡正文 `{a.body}` → `{humanizeInboxBody(a.body)}`（mentions/events 早已走该函数，审批卡 = 唯一裸渲染调用点）。
- **测试**：新 `frontend/tests/inbox-humanize-approval.test.ts`，9 用例 12 断言（活体模板紧凑化 / 无 Risk Details 降级 / 模板残缺降级 / **宿主事件「sender：」前缀形态** / 旧版形态原样 / 普通文本原样 / 既有①🔧 分支回归 / 既有③裸 JSON 分支回归 / 空输入）。
- **验证**：tsc 0 / i18n DICT=3722 缺=0 重=0 / vitest-gate 8/8 / 新单测 8 断言 ok / vite build OK（dist +374B）。
- **版本**：plugin.json + frontend/package.json → 0.5.2-beta9.275；dist 重建。

## 0.5.2-beta9.274（1.2.9+ 统一线 · 批次 9 子批 274：CHANGELOG-en 补齐收口发布 · 2026-12-14）

> 背景（.273 代际 UI 深度回归电池发现的缺陷）：英文 changelog 自 2026-12-11 的 beta9.217 条目后冻结——.218~.273 共 56 个批次（含 .253「版本线补齐」桥接条目与 .254~.273 完整条目）从未写入英文文件，而 CHANGELOG.md（zh）一直维持到 .273。Changelog modal 按 locale 选文档（zh = CHANGELOG.md / en = CHANGELOG-en.md，beta9.85 机制），英文 locale 用户看到的是落后数十代际的更新日志。本批把缺失的英文条目补齐（镜像中文文件）并重建嵌入内容。

- **CHANGELOG-en.md 补齐**：.253~.273 完整条目（拓扑修复 .258~.260/runtime config pending-restart .257/intake 任务注册 .256/项目侧栏注册表合并 .255/新项目房间绑定 .254/新项目走项目房接口 .261/i18n 门回绿 .262/DSH profile schema 只读面 .263~.264/房间消息链路 .265~.271/sync task deque.pop 修复 .272/跨房间异步守卫 .273）+ 镜像中文 .253「版本线补齐」惯例的桥接指针条目（.218~.252 逐批记录见 internal notes notes items 946-1221）。
- **版本**：plugin.json + frontend/package.json → 0.5.2-beta9.274；dist 重建 = 首个内嵌英文 changelog 与中文文件一致的完整 bundle。
- **验证**：真实浏览器 UI 电池——英文 locale Changelog modal 打开且顶部 = .274/.273 条目（A3 = PASS）；zh locale 内容不变；UI↔API 项目计数交叉核 = 39/39。

## 0.5.2-beta9.273（1.2.9+ 统一线 · 批次 9 子批 273：跨房间异步守卫（发送中切房 → 旧房消息刷到新房屏上的既有竞态）· 2026-12-14）

> 背景：.271/.272 房间消息链路收口时记录在案、未修的唯一前端缺陷（审计文档「既有竞态记录」节）：切房后发送响应回来时，`handleSend` 闭包捕获的旧 `activeRoom` → `refreshMessages(oldRoom)` → `setMessages` 把旧房消息写到当前显示的新房屏幕上。

- **问题定性**：6 个异步动作回调（发送/审批/反应/发文件/编辑/撤回）的闭包在创建时捕获 `activeRoom`；`await` 期间用户切房后响应返回，闭包里的房间已过期。`refreshMessages(room)` 内部写屏面状态（messages / messagesEnd / hasMore / loading / roomError / 缓存标记）从不校验请求房间是否仍是当前在屏房间 → 旧房数据写进新房屏幕，`messagesRef`（屏面状态镜像）也混成错房数组——后续 SSE 直合/轮询/未读逻辑全部在错房数据上运算。`pollMessages`（轮询响应在切房后返回）与 `loadMore`（翻页取数在切房后返回）有同类屏面写入。
- **修复**：`useWorkbenchMessages` 内新增 `displayedRoomIdRef` = 当前在屏房间 room_id 的同步镜像（effect 随 activeRoom 更新）。`refreshMessages` / `pollMessages` / `loadMore` 在异步落地瞬间读此 ref：请求房间 ≠ 在屏房间 → 只写该房自己的数据面（历史游标 `hist.commit` / 模块缓存 `setCachedMessages` / 落盘 `putCachedMessages`），不碰任何屏面状态；已读回执也只对当前在屏房间发（已离开的旧房不误发已读）。开房间路径（`openRoom` / `handleGotoRoom` / 邀请接受流程）在 `refreshMessages` 前同步预置该 ref（`setActiveRoom` 瞬间 ref 尚未随 state 更新），开房首屏写入不被守卫误挡。
- **验证**：tsc 0 / i18n DICT=3722 缺=0 重=0 / vitest-gate 默认集 8/8 + chat 家族 11 文件 125 用例全绿（roomHistory 状态机 / mergeForward / stripInflightPending / 缓存原语零回归）/ vite build OK。后端无改动（.272 聚焦家族 150 passed 基线不变）。
- **版本**：0.5.2-beta9.273；dist 重建。

## 0.5.2-beta9.272（1.2.9+ 统一线 · 批次 9 子批 272：sync task 猝死根因修复（deque.pop 索引误用）· 2026-12-14）

> 背景：.271 部署后 OPT-2 live 突发验证失败——L1 instance 连发 6+ 条消息（PUT 均返回 event_id），SSE 监听窗口完整覆盖发送时刻却 **0 个 data 帧**。排障（03:43-04:04Z，探针实证链）：

- `/debug/dial-stats`：`/_matrix/client/v3/sync` count **停在 1**（仅重启后首轮全量 2.2MB，此后 10min+ 零请求）；
- 容器内 `ss -tnp`：到 homeserver（the homeserver）**零 TCP 连接**（两次采样）；
- 临时探针（仅容器侧，事后还原）：loop-top 探针仅打 1 次；细粒度探针打到 P4（「processing 118 rooms」）后无 P5；task done-callback 抓到 **`TypeError('deque.pop() takes no arguments (1 given)')`**；
- 对照实验：容器外用插件同款 filter+token 直打 homeserver `/sync` = 7 条突发事件全可见 → homeserver/filter/网络均正常，**唯一病灶在进程内 sync task**。

**根因（既有 bug，自 v0.5.0-beta.12.3 首个版本携带，git blame 实证）**：`_approval_buffer` 是 `collections.deque(maxlen=50)`，`_resolve_approval` 移除匹配项时写 `_approval_buffer.pop(i)`——`deque.pop()` 不接受索引参数，一到该分支必抛 TypeError。事故链：容器重启 → 首轮 baseline payload（118 房 × 最新 10 条）含**历史审批请求**（他人 worker，`_approval_buffer` 被填充）+ 后续出现**同房间 /approval 命令消息** → `_resolve_approval` 命中 `pop(i)` → sync task 死亡 → 此后 /sync 归零、room_message/mention/approval/room_list_update 广播**全灭**（前端靠切房拉取/60s 兜底/手动刷新维持「看起来在更新」）。触发条件 = payload 内「先有他人审批请求进缓冲、后有同房间审批命令」——L1 instance 这类长存容器每次重启必中。

- **修复①（本体）**：`_resolve_approval` 两处 `pop(i)` → `removed = _approval_buffer[i]; del _approval_buffer[i]`（deque 支持索引读与索引删除，语义不变：精确匹配优先、房间兜底移除最早一条）。
- **修复②（护栏）**：sync 事件循环 body（117 行）包入 try/except——单条事件处理抛异常只记 warning（room+event_id）不再拖死整个 sync task。本次排障耗时 ~1h 的教训制度化：外部 homeserver payload 属不可信数据面，任何单事件故障不得升级为链路全灭。
- **测试**：新增 `tests/test_approval_buffer_deque_fix.py` 4 用例（原事故路径精确匹配移除/无 reply 链兜底移除最早/空缓冲 no-op+广播保留/多房间精确匹配优先不误删）。
- **验证**：聚焦家族（chat_db+dial_gate×2+broadcast_16_23+room_list_diff+storage_api+sync 家族 5+mention_inbox_d8+新文件）**150 passed**；部署容器 live 复验（SSE 帧恢复 + UI 侧并发实测）。
- **版本**：0.5.2-beta9.272；dist 重建。

## 0.5.2-beta9.271（1.2.9+ 统一线 · 批次 9 子批 271：房间消息链路 OPT-1~4 · 2026-12-14）

> 背景：房间消息链路全链路审计（获取/更新/渲染/存储/刷新/交互；目标文档 `internal notes`）确认四个实存缺陷，本批全部修掉。

- **OPT-1（P1，用户可见 bug）发送成功后 pending 双渲染泄漏**：旧路径 `handleSend` 成功后只调 `refreshMessages`，而 `mergeForward` 按 `event_id` 去重——乐观副本的假 id（`pending-*`）永不命中正式 id → 「发送中…」spinner 永久保留 + 正式事件双渲染；假 id 还随 `setCachedMessages` 进模块级 messagesCache（切房切回仍在）。修 = 新增纯函数 `roomHistory.stripInflightPending`（只剥 `pending===true` 且 id `pending-` 前缀的在飞副本；failed 态保留）+ `handleSend` 成功路径立即移除乐观副本（正式事件经 SSE 主路补上，16.23 起自己的消息也广播）+ `refreshMessages`/`loadMore` 合并基底先剥在飞副本。
- **OPT-2 突发丢帧**：Matrix `/sync` timeline `limit=2` 的语义 = 每个 30s 窗口内每房只回**最新 2 条**——窗口内某房新事件 >2 条时被裁事件不进 `room_message` 广播/mention 检测/审批解析（活跃房无拉取触发，中间段不可见，直到切 tab/可见性变化/断连 60s 兜底）。`limit` 2→10 覆盖 agent 突发输出绝大多数；>10 条/30s/房的极端情形由前端既有 catchup 触发器收口。代价 = 初始 sync 体积回升（仅启动一次，非稳态每轮）。
- **OPT-3 已读回执风暴**：SSE 直合路径活跃房每条消息一次回执（实测 ~2 msg/s = 2 POST/s，每次回执 = 后端 2 份 account-data 写）→ 按房间 trailing debounce 1.5s：突发合并为一次回执（只发窗口内最新 event）。回执是尽力语义（未读 badge 清零略延迟，Element 同款取舍）。
- **OPT-4 failed 消息死路**：failed 行被 hover 操作条显式排除且全链路无 retry handler（红「!」纯展示，失败消息永久滞留）。failed 行 hover 新增「重发/移除」条：重发 = 移除 failed 条目后按原 body/回复/线程/文件引用走 handleSend 乐观路径；移除 = 屏幕 + 模块级缓存清掉（failed 副本不进 chat.db，模块级缓存须显式清，否则「移除」只生效一次）。
- **文档回填（OPT-5）**：10-26 研究文档《消息管道重构-研究-20261026》追加「落地状态回填」节（R1/R2/R4①/R4② 已落地，防误读未落地）；`originalJump.ts` 注释「120 页≈6000 条」→「20 页≈2000 条」（PAGE_SIZE=100/页）；`工作台插件-版本索引.md` 补 9.230–9.271 补记行（逐版以本仓 CHANGELOG 为准）。
- **测试**：新增 `frontend/tests/chat-send-pending-lifecycle.vitest.test.ts` 7 用例（剥离语义/failed 保留/mergeForward 组合/完整生命周期）；`test_dial_gate_14_6.test_sync_filter_slim_and_typed` 按新契约更新（limit∈(2,10]）。
- **验证**：tsc 0 / i18n DICT=3722 缺=0 重=0 / vitest-gate 7/7 + chat 家族 19/19 / roomHistory 冒烟全绿 / vite build OK / 后端 pytest（chat_db+storage_api+broadcast_16_23+room_list_diff+sync 家族+dial_gate）133 passed；全量套件 870 passed / 2 既有失败（KB 权限语义 + task_kind 断言过期，与本轮无关）。
- **版本**：0.5.2-beta9.271；dist 重建。

## 0.5.2-beta9.270（房间消息：追平/翻页/批量/缓存/ETag · 2026-12-14）

- **消息追平**：poll 固定 10 条 → `fetchRoomMessagesCatchup`（50/页、最多 10 页/500 条，命中已知 event 即停）。
- **两代契约**：后端 `room_messages` 同时返回 raw `chunk/end/start` 与裁剪 `messages`；前端优先 chunk，缺失时归一化，修复新房间空白/无法翻页。
- **翻页游标**：后端透传 `from`/`dir` 到 Matrix `/messages`，`loadOlder`/追平可真正向历史推进。
- **批量写/渲染**：SSE 每条 m.text 一次 PUT → 250ms 按房合并；每条 setMessages → 80ms 合并。
- **房间列表**：`/teams/sync` 稳定 ETag + 304；`TeamOverview` 分区/排序 useMemo。

## 0.5.2-beta9.269（1.2.9+ 统一线 · 批次 9 子批 269：房间列表分区 memo · 2026-12-14）

> 背景：RoomList 在任意父级状态变化时都会重算 100 房的分区/排序（mainRooms/groups/dms/allByRecent）。

- `sortRooms` → `useCallback([roomSort])`；`mainRooms/groups/dms/allByRecent` → `useMemo([rooms, favorites, sortRooms])`，房间数据不变时零重排。
- 版本 0.5.2-beta9.269；dist 重建。

## 0.5.2-beta9.268（1.2.9+ 统一线 · 批次 9 子批 268：teams/sync ETag/304 · 2026-12-14）

> 背景：前端 `fetchTeamsSync` 已按 ETag 发条件请求，但 connector `/teams/sync` 从未返回 ETag → 每次 15s 再验证都回 200 全量房间树。

- **后端**：`/teams/sync` 返回稳定 ETag（排除 cached/elapsed 的 payload sha256）+ `Cache-Control: no-cache`；`If-None-Match` 命中 → **304 空体**；`force=true` 仍 200 全量。
- **效果**：稳态房间列表再验证从全量 JSON 降为 304；live L1 instance `ETag → 304`、force 200。
- **版本**：0.5.2-beta9.268；dist 重建。

## 0.5.2-beta9.267（1.2.9+ 统一线 · 批次 9 子批 267：房间消息翻页/追平游标 · 2026-12-14）

> 背景：.266 已让聊天页拿到 raw chunk/end；但 connector `room_messages` 未接收 `from`/`dir`，每次仍回最新页 → “Load earlier messages”/断连追平实际无法前进。

- **后端**：`GET /matrix/rooms/{id}/messages` 增加 `from`（Matrix 翻页游标）与 `dir`（b/f，非法回退 b），透传到 Matrix `/messages`；仍返回 chunk/end/start + messages。
- **效果**：loadOlder、fetchRoomMessagesCatchup、visibility 追平可真正向历史推进；live 两页 event 集合不同、end 有效。
- **版本**：0.5.2-beta9.267；dist 重建。

## 0.5.2-beta9.266（1.2.9+ 统一线 · 批次 9 子批 266：房间消息两代契约修复 · 2026-12-14）

> 背景：聊天页 `fetchRoomMessages` 只读 raw Matrix `chunk`，而 connector 的 `room_messages` 只返回裁剪后的 `messages`（无 content/end）→ 新房间/无缓存房间会静默空白，且无法翻页。

- **后端契约**：`GET /matrix/rooms/{id}/messages` 同时返回 `chunk`/`end`/`start`（raw Matrix，供 workbench 映射编辑/线程/附件/翻页）与 `messages`（DSH 会话时间线，向后兼容）。
- **前端兼容**：`fetchRoomMessages` 优先 raw `chunk`；缺失时把 `messages` 归一成最小 `m.room.message`，不再空白。
- **测试**：新增 `chat-messages-shape` 2 用例（chunk 保 content/formatted/end；messages 归一化）。
- **版本**：0.5.2-beta9.266；dist 重建。

## 0.5.2-beta9.265（1.2.9+ 统一线 · 批次 9 子批 265：房间消息追平 / 批量存储 / 批量渲染 · 2026-12-14）

> 背景：房间数据/消息的获取、刷新、存储、渲染链路审计。已有 SSE 事件驱动 + 600ms 合并 + 60s 断连兜底 + ETag 房间列表 + 本地 SQLite 缓存 + 渲染窗口，保留不动；修三个实存热点。

- **消息追平（fetch/refresh）**：`pollMessages` 原固定 `limit=10`，断连/复杂事件后 >10 条新消息会丢中间段；新增 `fetchRoomMessagesCatchup`，从最新页向更早翻到命中已知 event（50/页、最多 6 页），升序去重合并。
- **持久化批处理（store）**：SSE 每条 m.text 原一次 `PUT /storage/chat`；改为 250ms 按房间合并批量 upsert，写入次数按突发量下降。
- **渲染批处理（render）**：活跃房简单消息原每帧一次 `setMessages`；改为 80ms 合并一次 `mergeForward`，房间切换丢弃 UI 批（缓存已独立落盘）。
- **版本**：0.5.2-beta9.265；dist 重建。
- **验证**：tsc/i18n/vite；新增 `chat-catchup` 3 用例；L1 20/20、DSH 13/13、vitest 8/8。

## 0.5.2-beta9.264（1.2.9+ 统一线 · 批次 9 子批 264：DSH schema entry_count · 2026-12-14）

> 背景：DSH schema 只读面补 entry 数量，UI 直接显示 profile 实际 entry 数。

- **schema 面板**：sha256 行追加 `{n} entries`（controller 计算，不在前端猜测）。
- **controller/代理**：`/dsh-schema` 返回 `entry_count`（best-effort，失败时省略）。
- **版本**：0.5.2-beta9.264；dist 重建。
- **验证**：live `dsh-lab-lead` entry_count=111；tsc/i18n/vite。

## 0.5.2-beta9.263（1.2.9+ 统一线 · 批次 9 子批 263：DSH profile schema 只读面 · 2026-12-14）

> 背景：DSH 动态 schema P0 的 B 阶段——controller 已提供 `GET /workers/{name}/dsh-schema`，工作台需要可见入口。

- **Worker 插件（DSH）面板**：新增「Profile schema（只读）」折叠区，展示 schema sha256 + raw JSON Schema；不返回 composed config 值。
- **后端代理**：新增 `GET /workers/{worker}/dsh-schema`，旧 controller 404 → `{available:false, reason:"controller_too_old"}`，无 token → `no_token`。
- **版本**：plugin.json + frontend/package.json + dist → 0.5.2-beta9.263。
- **验证**：tsc / i18n 缺0重0 / vite build / L1 20/20 / DSH 13/13 / vitest 8/8 / 后端 pytest 30 passed。

## 0.5.2-beta9.262（1.2.9+ 统一线 · 批次 9 子批 262：i18n 门回绿 + 新项目失败文案复用 · 2026-12-13）

> 背景：.261 新增的「注册要求」与项目创建失败提示未进字典，i18n 门缺 2 条。

- **i18n**：补 `注册要求` 英文字典；新项目失败提示复用既有 `项目创建失败：{e}（可重试——房间会复用）`，去重不新增近义串。
- **版本**：plugin.json + frontend/package.json + dist/index.js → 0.5.2-beta9.262。
- **验证**：tsc --noEmit / i18n 门缺0重0 / vite build / wizard 23 项 / 后端 2 项 / jsdom 电池 20+13 全绿。

## 0.5.2-beta9.261（1.2.9+ 统一线 · 批次 9 子批 261：新项目走项目房创建接口，DM 不再当项目房 · 2026-12-13）

> 背景：架构审查确认 beta9.254–.256 把新建项目向导的 DM 绑成项目房，违反「团队房/worker 房/DM 禁止作项目房」。项目创建必须走项目创建接口，项目房由 service 创建事务登记；工作台只负责在 Matrix 平面建项目房（room.meta roomKind=project_room）并调用创建接口。

- **新项目向导**：改为插件后端 `POST /api/agentteams-proxy/projects/create`：先建项目房（邀请所选 Leader/Manager）→ 再调控制器项目创建接口带 `project_room_id`；不再调用 `bindProjectRoom(DM)`。DM/注册 Leader DM 只作为 `source_room_id`（provenance），intake 发进项目房。
- **项目房列表**：服务端 `rooms` 只返回权威 `project_rooms` 绑定；legacy meta/origin/task origin 移入独立 `provenance` 字段，UI 不再把 DM 显示成项目房。
- **版本**：plugin.json + frontend/package.json + dist/index.js → 0.5.2-beta9.261。
- **验证**：`tsc --noEmit`/wizard 23 项纯函数测试/插件后端 2 项新路由测试/vite build 通过；待 live 部署后补 L1 instance/003 UI 截图。

## 0.5.2-beta9.260（1.2.9+ 统一线 · 批次 9 子批 260：拓扑纵向行距放宽，箭头脱离分支线 · 2026-12-14）

> 背景：.259 箭头仍在分支线附近——纵向行距 CARD_H+22 下，分支到子卡的可用高度不足以同时容纳 marker 与间距。

- **纵向行距 22→36**（`rowStep = CARD_H + 36`），`verticalPath` 分支偏移 min(8, gap/3)；箭头 marker 与横向分支线之间留出明确间距，视觉上落在子卡上方。
- **版本**：plugin.json + frontend/package.json + dist/index.js → 0.5.2-beta9.260。
- **验证**：项目页 DAG 箭头不再与分支横线相交。
## 0.5.2-beta9.259（1.2.9+ 统一线 · 批次 9 子批 259：拓扑箭头不再压分支线 · 2026-12-14）

> 背景：。258 去掉重复边后箭头仍呈漏斗——纵向布局紧凑行距下 midY 到子节点只剩 4px，短于 marker 长度，箭头基座穿过横向分支线。

- **纵向分支线靠近父节点**：`verticalPath` 的 midY 改为 `y1 + min(6, max(2, gap/3))`，末端到子节点保留 ≥ 7px，箭头 marker 完整落在分支线下方。
- **版本**：plugin.json + frontend/package.json + dist/index.js → 0.5.2-beta9.259。
- **验证**：项目页 DAG 箭头位于子卡上方、不再与横向分支线相交。
## 0.5.2-beta9.258（1.2.9+ 统一线 · 批次 9 子批 258：项目拓扑重复边/箭头漏斗修复 · 2026-12-14）

> 背景：项目页右侧工作流拓扑里，父子连线中点的箭头看起来像"漏斗/位置错位"。根因 = `layoutAggTree` 纵向分支在通用布局 `roots.forEach(place)` 之后又执行 `placeRoot`，同一批边被 push 两次（6 条边渲染成 12 个 path），箭头 marker 重复叠加在分支线上。

- **去重纵向布局边**：纵向分支独占自己的 `placeRoot` 边生成；通用 `place` 仅用于横向布局。拓扑每条边只渲染一次。
- **版本**：plugin.json + frontend/package.json + dist/index.js → 0.5.2-beta9.258。
- **验证**：项目页 DAG 的 SVG `path[marker-end]` 数量 = 边数（不再 ×2）；箭头不再叠成漏斗。
## 0.5.2-beta9.257（1.2.9+ 统一线 · 批次 9 子批 257：runtime config 重开保留 pending restart · 2026-12-14）

> 背景：DSH/Pi runtime config 写值后返回 pendingRestart，但关闭 Worker 详情再打开时卡片只留 footer 一行「待生效」，pending 键清单与「立即重启」按钮消失（load() 把 pendingKeys 重置为空，未读取 GET /config 的 pendingRestart）。用户会以为保存丢失或无法完成重启生效。

- **load() 回填 pendingRestart**：GET /api/members/{name}/config 成功后 `setPendingKeys(config.pendingRestart)`；重开卡片仍显示待生效键与「立即重启」。
- **版本**：plugin.json + frontend/package.json + dist/index.js → 0.5.2-beta9.257。
- **部署**：L1 instance（L1）/ L2 instance（L2）热部署 .257；用 DSH worker 的 pending 状态验证重开卡片仍有重启入口。

## 0.5.2-beta9.256（1.2.9+ 统一线 · 批次 9 子批 256：intake 显式注册 public task · 2026-12-14）

> 背景：E2E-254 项目已建、房间已绑定，但 Leader 收到 intake 后直接开始排查/执行，未调用 agt task create → 项目 0 task、project_uid 链路空。根因之一为旧 worker 镜像无 agt task 子命令（已另案修镜像），同时 intake 文案没有把"先注册任务"写成硬要求。

- **intake 增加注册要求行**：新建项目模式在【项目ID】后追加【注册要求】先执行 agt task create --title "..." --leader <leader> --project-id <uid> --spec "见本群原始需求" 注册任务，再开始执行；完成后回复 task id。标签走 tr("注册要求")，i18n 可覆盖。
- **版本**：plugin.json + frontend/package.json + dist/index.js → 0.5.2-beta9.256。
- **部署**：L1 instance（L1）/ L2 instance（L2）热部署 .256；E2E 观察 leader 是否注册 task 并带 project_uid。

## 0.5.2-beta9.255（1.2.9+ 统一线 · 批次 9 子批 255：项目侧栏合并项目注册表 · 2026-12-14）

> 背景：ProjectSidebar 只消费 workflowEvents（有 workflow 事件的项目）。向导新建的空项目没有 DAG 事件，project 页侧栏不显示（实测 UI Projects (4) 不含新建的 E2E-254 项目），用户会认为项目"创建失败/消失"。

- **项目侧栏合并 registry**：ProjectSidebar 以 fetchProjectSummaries（GET /api/v1/projects，30s 缓存）拉项目注册表，与 workflowEvents 按 project_id 去重合并；workflow 行优先（有实时 DAG/状态），registry 行补空项目（runId=project_id、title=name、status/team_id 透传）。60s 轮询刷新。
- **验证**：新建 E2E 项目在 Projects 侧栏出现并可选中；无 workflow 事件的空项目可进入项目页看房间（GET /rooms 已返回 kind=project）。
- **版本**：plugin.json + frontend/package.json + dist/index.js → 0.5.2-beta9.255。
- **部署**：L1 instance（L1）/ L2 instance（L2）热部署 .255，UI/API 冒烟随发布执行。

## 0.5.2-beta9.254（1.2.9+ 统一线 · 批次 9 子批 254：新项目向导房间绑定 + controller rooms 契约收口 · 2026-12-14）

> 背景：project_rooms 是项目→房间的事实源，但新任务向导创建项目时只写 projects.origin_room_id（provenance），从未写 project_rooms → 项目页空、任务归属反查不到项目。be.253 之前 workbench 侧只有 GET /projects/{id}/rooms 读面，没有绑定写面。

- **新项目向导绑定 intake 房间**：HomePageNewTask 在 POST /projects 成功后调用新增的 bindProjectRoom(project_uid, dm.room_id, role=project, is_primary=true)（PUT /api/v1/projects/{id}/rooms）；失败仅告警不阻塞（项目/房间已就绪，可手动补绑）。绑定后项目页 rail 立即有房间，任务 intake 可从 project_rooms 反查项目。
- **controller rooms 契约**：service 修 putProjectRoom/deleteProjectRoom 的 ref 解析顺序（先 GetProjectByRef 再按 UID 授权），project_key 寻址不再 404；by-UID/by-key 均 201/200（实测）。
- **版本**：plugin.json + frontend/package.json + dist/index.js → 0.5.2-beta9.254。
- **部署**：L1 instance（L1）/ L2 instance（L2）双实例部署 .254，health/UI 冒烟与前后端回归随发布执行。

## 0.5.2-beta9.253（1.2.9+ 统一线 · 版本线补齐 · 2026-12-14）

> 说明：.218-.252 的逐项变更记录见 internal notes notes（items 946-1221）；本条补当前版本线顶值，避免 CHANGELOG 停在 .217 与活体版本脱节。

- **版本**：plugin.json + frontend/package.json + dist/index.js → 0.5.2-beta9.253；无新增功能改动（承接已交付的 DSH 会话面/子代理会话/会话删除、MCP 与 Skills 能力卡、Runtime config 动态面等）。
- **部署**：L1 instance（L1）/L2 instance（L2）双实例已部署 .253；health 双端 .253、UI 冒烟双端通过、回归电池 L1 20/20 + DSH 13/13 EXIT 0。

## 0.5.2-beta9.217（1.2.9+ 统一线 · 批次 9 子批 217：非 QwenPaw 运行时「会话」崩溃修复 + 入口卡禁用 · 2026-12-11）

> **背景（用户报）**：deepseek-harness worker 点「会话」卡整页白屏（「会话甚至会崩溃」）。根因 = Controller `/workers/{name}/chats` 对非 qwenpaw worker 恒 400（"worker chats are only supported for qwenpaw workers"）→ 前端 WorkerChats `load()` catch → `setGate("err")` → 重渲染命中 4 个 gate 早退 return 先于剩余 3 个 hooks（useMemo + useCallback×2）= React「Rendered fewer hooks than expected」= 组件树卸载白屏。潜伏数月原因 = QwenPaw worker /chats 恒 200，gate 恒空，早退永不命中。

- **修一**：WorkerChats 4 个 gate 早退块整体下移至最后一个 hook（copyParts）之后 = 所有 hooks 无条件执行、hook 数恒定；UI 行为零变化（同状态渲染同 Alert/ChatDetail）。
- **修二**：WorkerDetailPane「会话」入口卡在非 QwenPaw 运行时禁用（矩阵兄弟面板 CheckpointCard 同款惯用法，对 runtimeGuard v2 8 面板规格「禁用+说明」口径）：disabled + onClick 守卫（不发起拨号）+ 副标题换「仅 QwenPaw 运行时可用」+ not-allowed cursor + opacity 0.65；WorkerChatsModal 内 gate Alert 保留 = 纵深防御。
- **验证**：jsdom live-data harness DSH 场景 12/12 PASS（含「会话」卡禁用 + 说明文案断言）+ 原 20/20 UI harness 无回归 + tsc --noEmit clean；全前端扫描 = 唯一同类违规实例子（CommandPalette 候选 = 误报）。
- **版本**：plugin.json + frontend/package.json → 0.5.2-beta9.217；dist 重建 = 首个含上述双修复的完整 bundle。
- **部署**：等用户拍板（U-5）= 更新容器插件文件 + 重启 QwenPaw host 进程（workbench 短暂不可用）。

## 0.5.2-beta9.216（1.2.9+ 统一线 · 批次 9 子批 216：正源收口发布 · 2026-12-11）

> **背景（版本线审计结论）**：guide repo（git 正源）止于 beta9.213；用户实例（L1/L2 instances）活体跑 beta9.215——.214/.215 两轮 bump 从未提交进 git，源码真相漂移。本子批 = 收口发布：把活体 .215 的唯一真实代码变更（useMediaObjectUrl ref-count 泄漏修复）+ .214 拍板但从未执行的死代码删除（GAP-23）一并落进正源并重建 dist。

- **GAP-23 死代码删除执行**（.214 拍板「删死代码」，当时因「dist 重建待依赖安装」未落地）：`chat.ts` m.reaction 聚合块整体移除（proxy 对房间 /messages 默认注入 `filter={types:[m.room.message]}`，m.reaction 事件永远到不了前端 = 死代码）。`Message.reactions` 类型字段 + `ReactionChips` 显示组件保留（无数据时渲染空）；`sendReaction` 快捷表情发送面 = 独立产品面，不动。
- **useMediaObjectUrl ref-count 泄漏修复**（活体 .215 的唯一真实代码变更，经 bundle 反汇编定位）：非缓存媒体 objectURL 的引用计数自增移进 `alive` 守卫。旧版（= .213/.214 bundle 语义）在 `.then` 回调里先无条件自增、后判 alive——组件在 in-flight 期间卸载时 cleanup 已跑（计数未动），回调随后仍自增 → `nonCachedOwners` 计数永不归零 → objectURL 永不 revoke（媒体 blob 长驻，长会话单调爬坡）。现卸载后到达的回调整体 no-op。
- **版本与文档收口**：.214/.215 补记条目（见下）；`plugin.json` + `frontend/package.json` → 0.5.2-beta9.216（版本真相源 = plugin.json，connector /health 动态读取）；dist 重建 = 本条目首个被完整重建的收口 bundle。
- **部署**：L1 instance（L1）+ L2 instance（L2）双实例更新（旧 dist 备份 `index.js.bak-beta9.215`）；前后端联合回归（post-switch RustFS 栈）随发布执行。

## 0.5.2-beta9.215（1.2.9+ 统一线 · 批次 9 子批 215：媒体 objectURL ref-count 泄漏修复 · 2026-12-10，补记）

> 本条目为**补记**：.215 于 2026-12-10 直接在实例侧就地构建部署，从未提交进 guide repo（源码真相漂移，beta9.216 收口）。修复内容经活体 bundle 反汇编（minified shape 对比 .214）定位，语义如下：

- **useMediaObjectUrl ref-count 泄漏修复**：非缓存（超 300 cap）媒体 objectURL 的引用计数（`nonCachedOwners`）自增移进 alive 守卫——in-flight 期间卸载的组件不再虚增计数（旧版计数永不归零 → objectURL 永不 revoke = 媒体 blob 长驻泄漏）。详见 beta9.216 条目。

## 0.5.2-beta9.214（1.2.9+ 统一线 · 批次 9 子批 214：删除 m.reaction 聚合死代码 · 2026-12-09，补记）

> 本条目原文自活体 .214 bundle 内嵌 CHANGELOG 文本提取（`WorkbenchPage.tsx` 构建期 `?raw` 内联机制）。

- 删除 chat.ts 中不可达的 m.reaction 聚合逻辑（GAP-23，用户拍板「删死代码」）：proxy 对房间 /messages 默认注入 filter={types:[m.room.message]}，m.reaction 事件永远到不了前端，聚合 = 死代码。Message.reactions 类型字段 + ReactionChips 显示组件保留（无数据时渲染空；快捷表情发送面 = 独立产品面，不动）。
- dist 重建 = 待依赖安装（pnpm store on NTFS 边界）；版本号 + CHANGELOG 先行。
- **执行状态（补记澄清）**：死代码删除当时**未实际执行**（dist 未重建，代码未删）——.213/.214/.215 三代 bundle 均仍含聚合代码；由 beta9.216 收口执行。

## 0.5.2-beta9.213（1.2.9+ 统一线 · 批次 9 子批 213：前后端契约回归修复 ×3 · 2026-12-09）

- **团队 Attention 数据恢复**（F-1）：`fetchTeamAttention` 旧版只认 `rows` 信封，controller 现役契约 = `{team_id, items, count, truncated}` ⇒ NotificationCenter 团队视图恒渲染 0 行（静默数据丢失）。现 `items` 优先 + `rows`/裸数组回退。
- **Checkpoint 不支持识别**（F-3）：旧 controller 部署对未知 /api/v1 路径返回 200 + text/html 时，现明确归类为 route-not-supported（走现有 notSupported 占位面）而非静默空对象；content-type 检测先于 shape 回退。
- **房间改名功能恢复**（F2-1）：CS-API state-event 端点按 Matrix 规范直接返回 power-level 内容（顶层平铺 users/events/... 键），旧版按事件信封读恒得 null ⇒ 任何房间改名保存按钮恒禁用 + 误导告警。现双形态兼容；同时更正旧注释「Tuwunel 落库异常 = 平台侧已知问题」误判（实为前端 shape 误读）。
- 门禁：tsc --noEmit exit 0 ×3；三世界逻辑仿真（d41 实形 / 信封形 / 空形）；controller items 信封活体复验（d41 team-attention top-keys = [count, items, team_id, truncated]）。
- 契约审计 wave-1 + wave-2 = 20 读面全 PASS（internal notes + CONTRACT-AUDIT2-R119.md）。

## 0.5.2-beta9.210（1.2.9+ 统一线 · 批次 6 子批 210：项目历史双源面板 · 2026-12-08）

- **项目历史右栏第三 tab**：项目页右侧栏新增「历史」tab（工作流 / 产物 / 历史），并在 ProjectOverview 头部提供「项目历史」按钮；侧栏、窄屏抽屉、展开抽屉三种布局共用持久化的右栏 tab 状态。
- **双源、不合并、不臆造**：快照历史（legacy OSS `history/{unixNano}.json`，列表 + 只读详情 + 原始 JSON 折叠）与任务转换事件（service 域 `GET /projects/{id}/events`，倒序时间线）分开展示并明确标注来源；service-backed 项目的 history 404、旧 Controller 路由缺失、空列表、快照已删除、跨团队歧义等状态分别诚实呈现。
- **纯函数数据层**：19 位纳秒时间戳 BigInt 换算、快照排序/摘要抽取、原始 JSON 截断与循环引用兜底、错误分类、事件倒序全部可单测；新增 7 个单测。
- 项目列表按固定来源分组、组内排序（d8cf4ba，同批补记）。
- 退役无引用的 `WorkflowEventsTimeline` 组件（signal-events API 仍被 AggregateTopology 使用），新增 i18n 中英词条。
- 门禁：tsc / node-native 单测 / bundler / pending-parse / i18n（缺 0 重 0）/ a11y 21/21 / vite build 全绿（r56 gate 8/8）。
