## 0.5.2-beta9.616（2026-12-27）：修 i18n 字典重复键（`名称`/`条`）——`i18n-gate` 归零（0 缺/0 重）；`条` 保留 workflow 的 `entries`（移除 chat 中未使用的 `events` 条目）；version 载体对齐（package-lock 同步 9.616）。

## 0.5.2-beta9.615（2026-12-27）：`TemplateVersionsPanel` “处理中…” 指示覆盖恢复（原仅差异 fetch）。

## 0.5.2-beta9.614（2026-12-27）：补模板版本面板 3 条缺失的英文翻译（i18n-coverage 通过）。

## 0.5.2-beta9.613（2026-12-27）：`TemplateVersionsPanel` 点已绑定版本清旧提示；修复面板测试 4b/6c/6b 预存失败（陈旧断言 + 场景键）。

## 0.5.2-beta9.612（2026-12-27）：`TemplateVersionsPanel` `loadVersions` 改用 loading 状态（修复 9.607 守卫丢弃模板切换请求的回归）。

## 0.5.2-beta9.611（2026-12-27）：`TemplateVersionsPanel` 模板变化时忽略恢复的陈旧列表 resolve。

## 0.5.2-beta9.610（2026-12-27）：`TemplateVersionsPanel` 忽略旧绑定版本的差异迟到 resolve（防陈旧摘要复活）。

## 0.5.2-beta9.609（2026-12-27）：`TemplateVersionsPanel` 点已绑定版本时清掉旧差异错误态。

## 0.5.2-beta9.608（2026-12-27）：`TemplateVersionsPanel` 绑定版本变化时清 `restoreFailed`（防陈旧重试态）。

## 0.5.2-beta9.607（2026-12-27）：`TemplateVersionsPanel` `loadVersions` 防重复 in-flight fetch（重试双击不再并发）。

## 0.5.2-beta9.606（2026-12-27）：`TemplateVersionsPanel` 差异摘要对缺失数组字段做 `?? []` 防护。

## 0.5.2-beta9.605（2026-12-27）：`TemplateVersionsPanel` 恢复成功后清掉已查看的差异（防重复恢复旧摘要）。

## 0.5.2-beta9.604（2026-12-27）：`restoreDraft` 恢复进行中防重入（重试按钮双击不再重复触发）。

## 0.5.2-beta9.603（2026-12-27）：修复 9.600：`antd.Tag` 无 `disabled` prop（被丢弃）；`inspectVersion` 改回调守卫 busy/restoring，标签改 `aria-disabled`。

## 0.5.2-beta9.602（2026-12-27）：恢复草稿前清掉旧差异错误态。

## 0.5.2-beta9.601（2026-12-27）：`TemplateVersionsPanel` 恢复草稿失败时显示重试按钮。

## 0.5.2-beta9.600（2026-12-27）：差异 fetch / 恢复进行中禁用版本标签（防重复点击竞态）。

## 0.5.2-beta9.599（2026-12-27）：模板版本标签支持键盘操作（Enter/Space + aria-label）。

## 0.5.2-beta9.598（2026-12-27）：恢复按钮用独立 `restoring` 状态（原与差异 fetch 共用 `busy`）。

## 0.5.2-beta9.597（2026-12-27）：`TemplateVersionsPanel` 结果提示加 `role=status` + `aria-live=polite`，读屏可播报恢复结果。

## 0.5.2-beta9.596（2026-12-27）：`TemplateVersionsPanel` 新差异加载时先清旧差异（不再残留上一个版本的摘要）。

## 0.5.2-beta9.595（2026-12-27）：`TemplateVersionsPanel` 差异加载失败显示错误态 + 重试按钮（此前静默丢弃恢复按钮）。

## 0.5.2-beta9.594（2026-12-27）：`TemplateVersionsPanel` 版本列表加载失败显示错误态 + 重试按钮（此前静默挂起）。

## 0.5.2-beta9.593（2026-12-27）：恢复当前绑定版本（changed=false）不再谎称生成草稿，提示「已是当前版本」。

## 0.5.2-beta9.592（2026-12-26）：`TemplateVersionsToggle` 改为真 `<button>` + `aria-expanded`（键盘可达，原为 span role=button）。

## 0.5.2-beta9.591（2026-12-26）：仅版本号 bump — 无功能变更；9.590 不变。

## 0.5.2-beta9.590（2026-12-26）：仅版本号 bump — 无功能变更；9.589 面板与测试不变。

## 0.5.2-beta9.589（2026-12-26）：模板版本面板拆组件 + 交互回归 — 抽出 `TemplateVersionsPanel`，补 jsdom 交互测试

- 重构：开关（`TemplateVersionsToggle`）与列表/差异/恢复（`TemplateVersionsPanel`）从 `ProjectWorkflowPanel` 抽出；主面板只留展开态与接线；换绑时清旧差异。
- 测试：新增 `tests/template-versions-panel.test.mts`（开关/列表/绑定高亮/差异/恢复刷新/换绑清空/空态）；9.588 静态守卫改为“接线”断言。基线 9.588。

## 0.5.2-beta9.589（2026-12-26）：模板版本面板 — 项目工作流面板新增模板版本列表、与当前版本的差异摘要、恢复为草稿（T-59 UI）

- UI：头部「模板版本」开关 → 版本 tag 列表（当前版本高亮）→ 差异摘要（节点/边增删改计数）→ 恢复为草稿（成功后刷新列表）。基线 9.587。

## 0.5.2-beta9.587（2026-12-26）：模板版本 API — `fetchTemplateVersions` / `fetchTemplateDiff` / `restoreTemplateDraft`（T-59 前端接线）

- API：走 controller 网关 `/api/v1/templates/{tid}/versions`、`/versions/{v}/diff?against=`、`/versions/{v}/restore-draft`。基线 9.586。

## 0.5.2-beta9.586（2026-12-26）：Home 产物换源 — `fetchArtifacts` 优先全局 registry（`GET /api/v1/artifacts`），不可达降级 Matrix 扫描

- 换源：registry 行映射为 `Artifact`（artifact_id→event_id、object_key→url、name→filename）；Matrix 扫描保留为降级。基线 9.585。

## 0.5.2-beta9.585（2026-12-26）：搜索框 Esc 清空 — 搜索框按 Esc 清空搜索词

- 快捷键：与 9.580 Enter 首个匹配跳转组合。基线 9.584。

## 0.5.2-beta9.584（2026-12-26）：分组折叠持久化 — 折叠状态存 localStorage（COLLAPSE_KEY），刷新后保留

- 持久化：与 9.577 收藏同款惰性初始化 + 写回；默认展开。基线 9.583。

## 0.5.2-beta9.583（2026-12-26）：房间卡分组折叠 — 团队组头部点击折叠/展开（按团队记忆，默认展开）

- 折叠：折叠时不渲染组内房间；与搜索/筛选/排序/收藏组合。基线 9.582。

## 0.5.2-beta9.582（2026-12-26）：工作流模板版本前端展示 — 项目工作流面板头部显示模板版本（`template_id`/`template_version` 透传）

- 展示：`WorkflowEvent.templateId/templateVersion` 由 `mapProjectWorkflow` 从 service 读响应填充；未绑模板缺省。基线 9.581。

## 0.5.2-beta9.581（2026-12-26）：房间卡“只看未读” — 工具栏新增只看未读开关（只显示未读数 > 0 的房间）

- 过滤：作用于收藏组与普通组，与 9.573 搜索、9.578 类别筛选、9.579 未读优先组合。基线 9.580。

## 0.5.2-beta9.580（2026-12-26）：搜索框回车跳转 — 搜索框按 Enter 打开首个匹配房间（与 9.573 搜索、9.578 类别筛选、9.579 未读优先组合）

- 跳转：回车打开 `visibleGroups[0].rooms[0]`；无匹配时不动作。基线 9.579。

## 0.5.2-beta9.579（2026-12-26）：房间卡“未读优先”排序 — 排序下拉新增未读优先（未读数降序、再最近活动、再名称）

- 排序：与 9.576 最近活动/名称、9.573 搜索、9.578 类别筛选、9.577 收藏组合。基线 9.578。

## 0.5.2-beta9.578（2026-12-26）：房间卡类别筛选 — 全部/项目群/任务房/来源房/DM（与搜索、排序、收藏组合）

- 筛选：左栏新增类别下拉，只影响组内房间，不影响归属过滤。基线 9.577。

## 0.5.2-beta9.577（2026-12-26）：房间收藏 — 左栏星标切换、收藏组置顶（本地持久化 `agentteams-qwenpaw-workbench:favorites`）

- 收藏：每行星标切换，收藏组置顶显示；搜索时不影响过滤。基线 9.576。

## 0.5.2-beta9.576（2026-12-26）：房间卡本地排序 — 团队级房间组内按“最近活动”或“名称”排序（与 9.573 搜索组合）

- 排序：左栏新增排序下拉（最近活动/名称），只影响组内顺序，不影响归属过滤与搜索。基线 9.575。

## 0.5.2-beta9.575（2026-12-26）：任务巡检“本次执行输入（只读）”面板 — 从任务说明/摘要/交付物/依赖/历史组装来源行 + token 估算（字符数/4）

- 只读起步：不改执行、不加排除/固定；数据仅来自当前任务明细。基线 9.574。

## 0.5.2-beta9.574（2026-12-26）：审批详情按 id 拉取 — 详情弹窗展示决定/到期等完整字段（后端已有 `GET /approvals/{id}`；拉取失败回退列表项）

- 审批详情：打开时按 `approval_id` 拉取完整记录，展示决定、决定人、决定来源、到期、决定时间；拉取失败回退列表项。基线 9.573。

## 0.5.2-beta9.573（2026-12-26）：房间卡搜索 — TeamRoomsPanel 按房间名/归属团队过滤（空组不渲染；无匹配专属空态）

- 房间卡搜索：未选择项目时左栏新增搜索框，按房间名或归属团队（不区分大小写）过滤团队级房间组；无匹配时显示专属空态；邀请区不受搜索影响。基线 9.572。

## 0.5.2-beta9.572（2026-12-25）：R3 项目身份 — 服务端铸造 `project_uid`、任务视图携带 `project_key`、房间 meta 同步到 `project_uid`

- R3 项目身份：新建项目时由服务铸造 `project_uid`（26 字符 ULID）；任务视图携带 `project_key`（`project_id` 仍为规范 uid）；项目房间 `room.meta` 同步到 `project_uid` / `project_key`。基线 9.571。

## 0.5.2-beta9.571（2026-12-24）：维护性 beta bump（无行为变更）

- 无功能/行为变更；按 0.5.2 beta 线持续 bump 重新打包（dist 重建），便于 QP002/QP003 更新到最新构建。

## 0.5.2-beta9.570（2026-12-24）：cluster-info 容器解析错误文案（L2 不再误报「找不到容器」）

- `_controller_container()` 返回 `(name, image, err)`：Docker API 非 200 时带出 `Docker API 403` 等原因；`_higress_version` 的「找不到容器」错误仅在没有权限问题时使用。
- 验证：QP003（L2）`cluster-info` → `higress_version_error: "Docker API 403"`；QP002（L1）仍读到 `agentteams_version`（`all-useful-20261222d`）。

## 0.5.2-beta9.569（2026-12-24）：集群信息（AgentTeams/Higress 版本）兼容 embedded 部署 + 镜像兜底

- **背景**：`cluster-info` 的容器探测写死 `agentteams-controller` 容器；embedded/all-in-one 部署（控制器跑在 embedded 容器里，容器名由部署决定，如 `r185-embedded`）→ Docker API 404 → Higress/AgentTeams 版本都读不到（L2 账号仍按预期 403）。
- **改动**：`_controller_container()` 先找 `agentteams-controller`/`agentteams-embedded`，再回退到名字以 `embedded` 结尾或镜像含 `agentteams-embedded`/`agentteams-controller` 的容器；image tag 与 Higress 探测都用解析到的容器。Higress 探测在容器内无 `HIGRESS_VERSION`/`/etc/higress_version`（旧镜像）时回退到宿主 `higress/all-in-one` 镜像 tag（新增 source `image`，前端显示「镜像标签」）。
- **验证**：`py_compile`、`tsc --noEmit`、`vite build`；QP002（L1）`cluster-info` 现在能读到 AgentTeams 版本（embedded 镜像 tag）；Higress 版本在容器无 env/文件且无 all-in-one 镜像时仍为 null（等重建 embedded 镜像，AgentTeams #2030 已加 `HIGRESS_VERSION`/文件）。

## 0.5.2-beta9.568（2026-12-24）：Worker 头像 Matrix 同步失败也可点「重试同步」

- **背景**：9.567 给团队头像的同步失败加了「重试同步」按钮；Worker 头像保存失败（Matrix profile 同步失败）只有错误文案，重试只能再点「保存」。
- **改动**：`WorkerAvatarEditor` 的 Worker 同步失败分支也设置失败动作 → 错误提示旁出现「重试同步」（重发同一保存请求）；文案仍带 `matrixError` 详情，不误导。
- **验证**：`npx tsc --noEmit` 0 错、`vite build` 通过；QP002/QP003 热更新 9.568；QP003 冒烟 0 pageerror。

## 0.5.2-beta9.567（2026-12-24）：团队头像同步失败后的「重试同步」入口

- **背景**：9.566 在团队头像同步失败时保留头像并提示，但重试只能靠用户再点「保存」/「恢复默认」；Dashboard（#435）在同一失败场景提供了「重试同步」按钮。
- **改动**：`WorkerAvatarEditor` 记录失败动作（保存 / 恢复默认），在错误提示旁渲染「重试同步」按钮，点击重发同一保存 / 恢复请求；换图、换预设或再次操作后清除；Worker 既有的 Matrix 同步失败提示不带该按钮。
- **验证**：`npx tsc --noEmit` 0 错、`vite build` 通过；QP002/QP003 热更新 9.567；QP003 浏览器冒烟 0 pageerror。

## 0.5.2-beta9.566（2026-12-24）：团队头像同步到主房间失败时给出提示（不误报成功）

- **背景**：Core #2010 起，团队头像写入/恢复后 Controller 会尽力把头像同步到团队主房间，并在响应里返回 `matrixSynced` / `matrixError`（旧版不返回）。头像编辑器此前只检查 Worker 头像的同步结果，切换或恢复团队头像时同步失败会被当成成功。
- **改动**：`teamAvatar.ts` 的 `TeamAvatarSaveResult` 补 `matrixSynced` / `matrixError`，`deleteTeamAvatar` 返回删除结果；`WorkerAvatarEditor` 在团队头像保存 / 恢复默认收到明确的 `matrixSynced: false` 时保留已保存 / 已重置的头像，提示「头像已保存（或已重置），但尚未同步到其他设备」并保持对话框打开（再次保存 / 恢复默认即重试）；`matrixSynced: true` 或旧版无字段仍按成功处理。团队说明文案改为"写入共享存储并同步到团队主房间"。
- **验证**：`npx tsc --noEmit` 0 错、`vite build` 通过；QP003 浏览器：头像编辑器正常打开、0 pageerror（live 控制器同步成功路径）。

## 0.5.2-beta9.565（2026-12-24）：成员面板 / 标题栏成员条头像优先共享 Worker / Manager 头像

- **背景**：消息气泡（9.556/9.557）、成员详情卡（9.562）、@ 候选（9.563）、线程摘要（9.564）已优先共享存储头像；房间「成员」面板与标题栏右侧成员头像条仍只读 Matrix 头像（未设置即首字母）。
- **改动**：新增 `SharedMemberAvatar`（`useSharedWorkerAvatar || useSharedManagerAvatar || Matrix 头像`，回退首字母）；`RoomChatSidebar` 成员面板行、`MemberStrip`（标题栏成员条）改用它；`RoomChatHeader` 把 `memberWorkerNames` / `memberManagerNames` 传给成员条。
- **验证**：`npx tsc --noEmit` 0 错、`vite build` 通过；QP003 浏览器：进入房间、成员面板与标题栏成员条渲染正常、0 pageerror。

## 0.5.2-beta9.564（2026-12-24）：线程摘要里「最后回复人」头像优先共享 Worker / Manager 头像

- **背景**：消息气泡（9.556/9.557）、成员详情卡（9.562）、@ 候选（9.563）已优先共享存储头像；消息行下方线程摘要里的最后回复人小头像（18px）仍只显示首字母。
- **改动**：`RoomChatMessageRow.tsx` 新增 `ThreadSummaryAvatar`（`useSharedWorkerAvatar(workerName) || useSharedManagerAvatar(managerName)`，回退首字母）；按 `memberWorkerNames` / `memberManagerNames` 取映射（行已持有这两个 prop）。
- **验证**：`npx tsc --noEmit` 0 错、`vite build` 通过；QP003 浏览器：`应用→AT工作台` 渲染、版本 9.564、0 pageerror。

## 0.5.2-beta9.563（2026-12-24）：@ 候选列表头像优先共享 Worker / Manager 头像

- **背景**：消息头像（9.556/9.557）与成员详情卡（9.562）已优先共享存储头像；聊天输入框的「@ 提及」候选行仍只显示首字母，同一个成员在候选列表里又是另一副头像。
- **改动**：`RoomChatComposer.tsx` 新增 `MentionAvatar`（`useSharedWorkerAvatar(workerName) || useSharedManagerAvatar(managerName)`，无共享头像回退首字母）；候选行按 `p.memberWorkerNames` / `p.memberManagerNames` 取映射。
- **验证**：`npx tsc --noEmit` 0 错、`vite build` 通过；QP003 浏览器：聊天输入 `@` 弹出候选、`0 pageerror`。

## 0.5.2-beta9.562（2026-12-24）：成员详情卡头像优先共享 Worker / Manager 头像

- **背景**：消息头像已优先共享存储头像（9.556 Worker / 9.557 Manager），但点开消息头像弹出的「成员详情」卡仍只读 Matrix `avatar_url`，同一成员在气泡与详情卡里头像不一致（未设 Matrix 头像时详情卡还是字母回退）。
- **改动**：`MemberDetail.tsx` 用 `useSharedWorkerAvatar(workerName) || useSharedManagerAvatar(managerName) || avatarSrc`（与聊天气泡同口径，矩阵头像作回退）；`RoomChatSidebar.tsx` 把 `p.memberManagerNames?.[detailMxid]` 作为 `managerName` 传入。
- **验证**：`npx tsc --noEmit` 0 错、`npm run build` 通过；QP002 浏览器：点消息头像 → 成员详情卡显示共享头像（不再是字母回退）、0 pageerror。

## 0.5.2-beta9.561（2026-12-24）：Manager 详情面板头部显示共享 Manager 头像

- **背景**：Manage 页 Managers 列表行（9.560）已显示共享 Manager 头像；点开 Manager 后详情面板头部仍是固定紫色「M」徽标。
- **改动**：`ManagerDetailPane.tsx` 新增 `ManagerHeaderAvatar`（`useSharedManagerAvatar`；40px 瓦片，有头像显示图片、未设置回退「M」）。
- **验证**：`npx tsc --noEmit` 0 错、`npm run build` 通过；QP002 浏览器：Manage → 点 Manager → 详情面板头部显示共享头像；QP003 无 Manager 入口（L2 设计内）。

## 0.5.2-beta9.560（2026-12-24）：Manage 页 Manager 行显示共享 Manager 头像

- **背景**：Chat/Projects 的助手行已显示共享 Manager 头像（9.555 起），Manage 页「Managers」列表仍固定显示紫色「M」徽标，两处不一致。
- **改动**：`TeamSection.tsx` 新增 `ManagerAvatarBadge`（`useSharedManagerAvatar`；有头像显示图片，未设置回退紫色「M」徽标）。
- **验证**：`npx tsc --noEmit` 0 错、`npm run build` 通过；QP002 浏览器：Manage → Managers 行显示已设置的 Manager 头像。

## 0.5.2-beta9.559（2026-12-24）：Manager 头像保存后对话框不再误报 Matrix 同步失败

- **背景**：Manager 头像保存成功（Controller 200）后，编辑器弹出「头像已保存，Matrix 同步失败：未知错误」且对话框不关闭——`save()` 对非 Team 目标都检查 `matrixSynced === false`，而 Manager 头像响应不带 Matrix 镜像（`matrixSynced=false`），被误判为 Worker 的同步失败。
- **改动**：`save()` 只在 Worker 头像上检查 `matrixSynced`（`!isTeam && !isManager`）；Manager 的说明文案改为「选择预设或上传图片；保存后写入共享存储。」（与 Team 同口径，不再声称 Matrix 镜像）。
- **验证**：`npx tsc --noEmit` 0 错、`npm run build` 通过；QP002 浏览器：Manager 头像保存 → 成功提示、对话框关闭、助手行头像更新。

## 0.5.2-beta9.558（2026-12-24）：共享头像缓存释放 object URL（内存）

- **背景**：`useWorkerAvatar` 的共享头像缓存把 `URL.createObjectURL(blob)` 的 URL 存进 Map；缓存淘汰/替换或头像变更（`notifyAvatarChanged`）时只删除条目、**不 revoke**，被淘汰的 blob 会一直保留到页面关闭（长会话内存累积）。
- **改动**：新增 `release(key)`（删除条目并 `URL.revokeObjectURL`）；`remember` 替换已有条目与淘汰最旧条目时调用 `release`；`notifyAvatarChanged` 改为 `release`；过期的 fetch 结果（generation 已变）不再缓存，直接 revoke 并返回 `null`。
- **验证**：`npx tsc --noEmit` 0 错、`npm run build` 通过；QP002/QP003 部署后头像显示正常（助手行/团队分组/Chat 消息头像）。

## 0.5.2-beta9.557（2026-12-23）：聊天消息头像优先共享存储 Worker 头像

- **背景**：`SenderAvatar`（群聊消息头像）只读 Matrix profile 头像（`member.avatar_url`）；Worker 头像经共享存储设置后要靠 Controller 的 Matrix 镜像才同步，镜像失败或历史数据时消息头像会落后。
- **改动**：`SenderAvatar` 优先使用 `useSharedWorkerAvatar(workerName)` 的共享头像（与 9.556 的 Manager 优先同口径），无共享头像时回落 Matrix profile 头像；Manager 优先与 Worker 优先互不干扰（同一发送者只会命中一种）。
- **验证**：`npx tsc --noEmit` 0 错、`npm run build` 通过；QP002 浏览器验证：打开房间正常（live 房间无历史消息，消息行头像以类型检查 + 9.555/9.556 已验证的同一 hook 路径为准）。

## 0.5.2-beta9.556（2026-12-23）：聊天消息头像优先共享存储 Manager 头像

- **背景**：`SenderAvatar`（群聊消息头像）只读 Matrix profile 头像（`member.avatar_url`）；Manager 头像（9.555 起共享存储）不会出现在消息头像上。
- **改动**：`useWorkbenchMessages` 新增 `memberManagerNames`（MXID → Manager 名，源 `adminData.managers`）；经 `RoomChat` → `RoomChatCore` → `RoomChatMessages`/`RoomChatThread` → `TurnHeader` 透传 `managerName`；`SenderAvatar` 优先使用 `useSharedManagerAvatar` 的共享头像，无共享头像时回落 Matrix profile 头像。
- **验证**：`npx tsc --noEmit` 0 错、`npm run build` 通过；QP002 浏览器验证：Manager（`default`）消息头像显示共享头像。

## 0.5.2-beta9.555（2026-12-23）：Manager 头像（显示 + L1 更换）

- **背景**：Worker/Team 头像已共享存储；Manager（助手）行此前只有机器人图标，没有自己的头像面。
- **改动**：Controller 新增 `GET/PUT/DELETE /api/v1/managers/{name}/avatar`（共享 OSS `agentteams-config/avatars/managers/<name>`；写权限仅 L1 admin；读走 Manager 读范围；DELETE 幂等；#2010 分支 `feat/worker-avatar-shared`）；工作台助手行显示共享 Manager 头像（未设置回退机器人图标），L1 显示「更换 Manager 头像」入口（`project-assistant-avatar-edit-<name>`），复用 `WorkerAvatarEditor`（manager 目标），保存/删除后 `notifyManagerAvatarChanged` 刷新。
- **验证**：Controller handler 测试 15/15（新增 Manager 3 例）；`npx tsc --noEmit` 0 错；QP002 浏览器验证：助手行显示 Manager 头像、L1 打开编辑器即显示当前头像、保存后 `GET /api/v1/managers/<name>/avatar` 200。

## 0.5.2-beta9.554（2026-12-23）：头像编辑器打开时显示当前头像

- **背景**：`WorkerAvatarEditor` 打开时预览区只显示字母（未选预设/文件时），看不到目标当前已设置的头像，难以判断要改什么。
- **改动**：打开编辑器时先读共享存储当前头像（`fetchTeamAvatarBlob` / `fetchWorkerAvatarBlob`），作为初始预览；未设置（404）或越权时保持字母回退；用户选预设或文件后预览随之切换。预览的 object URL 在卸载时释放。
- **验证**：`npx tsc --noEmit` 0 错、`npm run build` 通过；QP002 浏览器验证：`deepteam`（已设置团队头像）打开编辑器即显示当前头像；`dsh-lab`（已恢复默认）显示字母。

## 0.5.2-beta9.553（2026-12-23）：头像编辑器「恢复默认」（删除共享头像）

- **背景**：头像一旦设置只能覆盖，不能撤销（设计中的「删除/重置」缺口）；此前测试中设置的 `dsh-lab` 团队头像与 `deepworker` Worker 头像无法干净复原。
- **改动**：Controller 新增 `DELETE /api/v1/workers/{name}/avatar` 与 `DELETE /api/v1/teams/{name}/avatar`（幂等；写权限与 PUT 一致：L1 admin / L2 团队所有者，越权 404 隐藏；Matrix profile 头像不清）；头像编辑器页脚新增「恢复默认」按钮（`WorkerAvatarEditor`），删除后 `notify*AvatarChanged` 刷新共享缓存，回到 Leader 回退/字母回退。前端新增 `deleteWorkerAvatar` / `deleteTeamAvatar`。
- **验证**：`npx tsc --noEmit` 0 错；Controller handler 测试 12/12（新增 DELETE 2 例）；QP002/QP003 浏览器验证：`dsh-lab`（团队）与 `deepworker`（Worker）「恢复默认」后 GET 404、左栏回退。

## 0.5.2-beta9.552（2026-12-23）：Chat Worker 卡片可直接更换 Worker 头像

- **背景**：9.551 给团队分组头加了头像编辑入口；Worker 头像的编辑入口此前只在「管理 → Worker 详情」。
- **改动**：`ChatTeamNav` 的 `WorkerCard`（Worker 卡片）新增「更换 Worker 头像」入口 `chat-worker-avatar-edit-<name>`——仅 L1 admin 或 L2 human 显示（与团队头像入口同权；写权限仍由 Controller 按 Worker 所属团队校验）；复用 `WorkerAvatarEditor`（worker 目标），保存后 `notifyWorkerAvatarChanged` 刷新共享头像缓存，左栏/团队头即时更新。
- **验证**：`npx tsc --noEmit` 0 错、`npm run build` 通过；QP002/QP003 浏览器验证（L1 与 L2 所有者各有入口；`deepworker` 选预设保存后 Worker 头像 200）。

## 0.5.2-beta9.551（2026-12-23）：Chat 团队分组头可直接更换团队头像

- **背景**：9.549 的团队头像编辑入口在「管理 → 团队」；在「聊天」左栏看到团队头像想换时需要切到管理页。
- **改动**：`ChatTeamNav` 团队分组头（`未分组` 除外）新增「更换团队头像」入口（`chat-team-avatar-edit-<team>`）——仅 L1 admin 或 L2 human 显示（与 Manage 同权；写权限仍由 Controller 按团队归属校验）；复用 `WorkerAvatarEditor`（team 目标），保存后 `notifyTeamAvatarChanged` 刷新共享头像缓存，左栏/团队头/列表即时更新。
- **验证**：`npx tsc --noEmit` 0 错、`npm run build` 通过；QP002/QP003 浏览器验证（L1 与 L2 所有者各有入口；`未分组` 无入口；保存后团队头像即时刷新）。

## 0.5.2-beta9.550（2026-12-23）：Chat 团队分组头像回退 Leader 头像

- **背景**：9.549 的 Chat 左栏团队分组头只显示团队头像（未设置回落团队名首字母）；设计口径是「团队头像 → Leader 的 Worker 头像 → 字母」，与 Manage 团队列表/详情一致。
- **改动**：`ChatTeamNav` 的 `TeamAvatar` 增加 `leaderName`——在团队头像未设置（404）时回退该团队 Leader 的共享 Worker 头像（`useSharedWorkerAvatar`），仍无则回落团队名首字母；调用处从已排序的团队 Worker 里取 role=leader 的名字。
- **验证**：`npx tsc --noEmit` 0 错、`npm run build` 通过；QP002/QP003 部署后浏览器回归（团队头像已设/未设两种情况）。

## 0.5.2-beta9.549（2026-12-23）：团队头像（显示 + 更换）

- **背景**：团队行图标此前复用 Leader 的 Worker 头像，团队没有自己的头像；Controller 已提供共享 Team 头像接口（`GET/PUT /api/v1/teams/{name}/avatar`，OSS + ETag；写权限 = admin 或该团队 L2 owner）。
- **改动**：
  - `api/domains/teamAvatar.ts`：新增 Team 头像读写（`/agentteams-proxy/controller/api/v1/teams/{name}/avatar`）。
  - `useWorkerAvatar.ts`：头像缓存/hook 泛化为 `kind`（worker / team）键——`useSharedWorkerAvatar` / `useSharedTeamAvatar`、`notifyWorkerAvatarChanged` / `notifyTeamAvatarChanged`；worker 与 team 共用同一条 fetch/cache 路径。
  - `ChatTeamNav`：团队分组头显示团队头像（未设置回退团队名首字母）。
  - `TeamSection`：团队列表行与团队头显示团队头像（优先级：团队头像 → Leader 的 Worker 头像 → Team 图标）；团队头新增「更换团队头像」入口（**团队所有者**：L1 admin 或 L2 自己团队，`canManage`；与 Controller 写权限一致）→ 复用头像选择器（预设 / 上传），保存后刷新团队树。
  - `WorkerAvatarEditor`：支持 team 目标（写入 Team 头像；Team 头像暂不做 Matrix 同步，因此不提示 Matrix 同步失败）。
  - i18n：`更换团队头像`、Team 保存说明。
- **验证**：`npx tsc --noEmit` 0 错、`npm run build` 通过；QP002/003 部署 9.549；**QP002 L1 实测**：Manage → Team Management → `r185-e2e-team` → 「更换团队头像」（Picture 按钮，data-testid `team-avatar-edit`）→ 选预设 DeepSeek → 保存 → 团队头与团队列表行头像更新；controller `GET /api/v1/teams/r185-e2e-team/avatar` → **200（10828B WebP）**；Chat tab 团队分组头显示团队头像（其余团队 404 回退首字母、有 Leader 头像的团队回退 Leader 头像）；**QP003 L2 实测（团队所有者）**：团队头出现「更换团队头像」入口（`canManage`，L2 自己团队）→ 选 DeepSeek 预设 → 保存 → `PUT /api/v1/teams/deepteam/avatar` **200**（此前 404）→ GET 200；L2 看不到非自己团队的团队列表；两实例 pageerror 0。

## 0.5.2-beta9.548（2026-12-23）：Chat 只列项目外会话 + Chat 下不显示项目右栏

- **背景**：9.547 的分级 Chat 把「归属团队」的房间都列进 col2（含项目房间/任务房），且 Chat 打开房间时右栏仍显示 工作流/产物/历史（单智能体工作流尚未设计）。
- **改动**：
  - `ChatScopeRooms`：只列**项目外**会话（`owner == null`）——团队作用域与 Worker 作用域均过滤掉项目房间/任务房（它们归 Projects tab）。
  - `ChatTeamNav`：团队计数改为项目外会话数（不再含项目房间）。
  - `WorkbenchPage`：新增 `col1Tab` 状态（Projects | Chat）；Chat tab 下右栏不显示（`railOpen && col1Tab === "projects"`）且隐藏顶部「右栏开合」按钮；切回 Projects 恢复原状态（不改持久化值）。
  - `ProjectSidebar`：新增 `onRailTabChange` 回调上报 col1 子 tab 切换。
- **验证**：`npx tsc --noEmit` 0 错、`npm run build` 通过；QP002 实测：Chat tab 团队计数 = 项目外（deepteam 15、未分组 39、atp2-133850-team 6…）、无 `[data-rail-tab]`/无右栏按钮、deepteam → Worker（deepworker/mf-27b-dev/r183nextgen）→ 13 个 DM 房间 → 点房间开聊；切回 Projects 后右栏（工作流/产物/历史）与按钮恢复；errs 0。

## 0.5.2-beta9.547（2026-12-23）：聊天左栏分级（团队分组 → Worker 卡片 → 房间 → 聊天）

- **背景**：col1「聊天」tab 原为按团队分组的平铺会话列表（`ChatConversationList`），没有下级，头像为字母占位。
- **改动**：
  - 新增 `ChatTeamNav`（col1）：团队分组可折叠（团队名 + 房间数）；展开后是 Worker 卡片（Leader 优先，含 Worker/Critic 角色与「我」标记），头像优先读共享 Worker 头像（`useSharedWorkerAvatar`），未设置回退字母。
  - 新增 `ChatScopeRooms`（col2）：选中**团队** → 归属该团队的群（含相关项目群/任务房）；选中 **Worker** → 成员含其 MXID 的房间（含个人房）；行内显示头像/类型/最近消息/时间/未读，点房间进入右侧聊天。
  - `ProjectSidebar`：聊天 tab 下 col2 使用 `ChatScopeRooms`（窄屏选中作用域后直接显示房间列表 + 返回）。
  - 提取 `lib/avatarLetter.ts` 去重；删除已被替换的 `ChatConversationList.tsx`。
  - i18n 新增 5 键（选择左侧团队或 Worker 查看房间 / 该团队暂无房间 / 该 Worker 暂无房间 / 暂无 Worker / 我）。
- **验证**：`npx tsc --noEmit` 0 错、`npm run build` 通过；QP002 实测：7 个团队分组、团队 → col2 14 房、Worker → col2 13 房、点房间开聊，errs 0（4xx 仅 404 未设置头像）。

## 0.5.2-beta9.546（2026-12-23）：Home 快捷卡补 `data-testid`（11 张卡全部可稳定定位）

- **背景**：Home 快捷卡（`QuickBtn`，`HomePage.tsx`）此前仅 4 张带 `testId`（`home-quick-workflows / home-quick-board / home-quick-assistant / home-quick-agentteams-chat`），UI 回归用文本匹配不稳定（弹层遮挡/加载时序）。
- **改动**：`frontend/src/components/HomePage.tsx` 为其余 7 张卡补 `testId`：`home-quick-new-task`（发起任务）、`home-quick-open-chat`（打开群聊）、`home-quick-search`（全局搜索）、`home-quick-notifications`（通知中心）、`home-quick-knowledge`（知识库）、`home-quick-skills`（技能中心）、`home-quick-setup`（快速配置）；不改行为。
- **验证**：`npm run build`（vite）通过；QP002/QP003 部署后按 `data-testid` 逐卡点击实测（见下）。

## 0.5.2-beta9.545（2026-12-23）：「聊天」tab 类型标签与 i18n 补全

- **改动**：`ChatConversationList` 类型标签改为 `DM` / `群聊`（英文 Group；此前 group 用「群」键在英文下显示 Room）；补全 `i18n/domains/general.ts` 中「群聊」「项目 / 聊天」「搜索会话」「没有匹配的会话」「暂无会话——团队群 / DM 出现后显示」「团队 · {team}」的英文键。
- **验证**：`npm run build`（vite）通过；QP002/003 部署后 live UI 实测：英文下类型标签为 `Group` / `DM`（QP002），中文下为 `群聊` / `DM`（QP003）；新键英文补全生效；页面错误 0、无 4xx。

## 0.5.2-beta9.544（2026-12-23）：左栏「项目 | 聊天」连排 tab——「聊天」tab 为 dashboard 风格会话列表

- **需求**（用户）：不应把「团队 / DM」分组列表塞在项目列表上方；应在「项目」旁加连排切换 tab，切到「聊天」后显示传统 dashboard 式会话列表。
- **实现**：① `ProjectSidebar` col1 顶部「团队 / DM」分组改为**「项目 | 聊天」连排 tab**（`data-testid="col1-tabs"` / `"col1-tab-projects"` / `"col1-tab-chat"`）；「项目」tab 保留原项目列表、排序、筛选、分组、拖拽；② 新增 `ChatConversationList`（col1「聊天」tab）：dashboard 风格会话列表——按团队分组，行 = 首字头像 + 会话名 + 类型（群/DM）+ 最近消息摘要 + 时间/未读徽标，点行直接打开该房间（`onOpenRoom`）；支持「搜索会话」；数据沿用 `rooms` + `roomAttribution` 权威归属（来源未知不展示）；③ 移除 `roomScope` 作用域机制（`ProjectSidebar` / `TeamRoomsPanel` / `WorkbenchPage` 的 scope props 与「范围」chip），col2 团队级房间恢复展示全部可归属的团队级房间。
- **验证**：`npm run build`（vite）通过；QP002/003 部署后 live UI 实测：QP002（L1）Projects 页左栏出现 `项目 | 聊天` 连排 tab（`data-testid=col1-tabs` / `col1-tab-projects` / `col1-tab-chat`）；「聊天」tab 列出团队分组会话（`团队 · atp2-133850-team (6)` 等，行=首字头像+名称+Group/DM+最近消息+时间/未读徽标）；点会话行打开该房间（Back 出现）；页面错误 0、无 4xx。QP003（L2）同已验证（中文 tab `项目 | 聊天`、`团队 · deepteam (1)`）。

## 0.5.2-beta9.543（2026-12-23）：左栏「团队 / DM」分组——按团队 / Worker 过滤第二栏团队级房间

- **需求**：顶层改为「项目」后，团队级群/DM 只能整列摊在第二栏（beta9.542 恢复）；用户提议左栏加「团队」「DM」分组，第二栏展示对应团队与 Worker 的群。
- **实现**：① `ProjectSidebar` col1 顶部新增「团队 / DM」分组（团队行 = 团队级房间范围；其下 Worker 行 = 该 Worker 的 DM 范围；「全部」清除）；② `TeamRoomsPanel` 新增 `scope`（`{kind:"team"}` / `{kind:"dm", mxid}`）按团队 / DM 成员过滤，标题旁显示范围标签（✕ 清除）；③ `WorkbenchPage` 持有 `roomScope` 状态并接线（选中范围时清空项目选中，col2 走团队级房间）。
- **验证**：`npm run build`（vite）通过；QP002/003 部署后 live UI 实测（见下）。
## 0.5.2-beta9.542（2026-12-23）：顶层「项目」下团队级群/DM 找回——未选项目时始终显示团队级房间面板

- **现象**：顶层改为「项目」后，新拉的团队级群/DM（无项目归属）在项目页找不到：未选项目时 col2 只显示「未选择项目——先选择左侧项目…」占位；团队级房间面板（TeamRoomsPanel）仅在「完全没有项目」的工作区才出现（beta9.28 起）。
- **修复**：`WorkbenchPage.tsx` 未选项目时始终渲染 `TeamRoomsPanel`（团队级房间：按团队分组 + 群/DM 分类；只渲染能归属到团队的房间，来源未知仍过滤，不回退到全量房间摊开）。
- **验证**：`npm run build`（vite）通过；dist 重建；待 QP002/003 实测。

## 0.5.2-beta9.541（2026-12-23）：file-sync 人文件镜像「永久失败」根因修复——带引号 ETag 与裸 etag 比较误判 + presign 501 哨兵重试豁免

- **现象**：QP002（L1 admin）文件镜像自 2026-12-18 起每 ~5min generation 重复 `failed:3 / remaining:3 / partial:true`（3 个 preview fixture 文件，conflicts.log 累计 2999 行 presign 501 retry_exhausted 噪音）。每轮：presign GET 501 → 烧 4 次退避重试 → 回落直连 GET → 200 字节拿全 → **TOCTOU 守卫丢弃** → 下轮照旧，文件永远落不了地。
- **根因**（连接器侧；controller 侧 RFC 合规）：controller 文件下载响应的 `ETag` 响应头**带引号**（`httputil.EtagQuoted`，如 `"dab1d573…"`），而 manifest/state 存的是**裸 etag**（无引号 md5 hex）。`_download_direct` 的 TOCTOU 守卫直接比原始字符串（`str(resp_etag) != str(remote_etag)`）→ 引号形式永远「不匹配」→ 已成功下载的字节永远被丢弃 → `_download` 恒返回 False。单测漏检原因：既有下载用例走 presign-200 路径或直连 200 **不带 ETag 头**，从未覆盖「200 + 带引号 ETag 头 + manifest 裸 etag」的生产形态。
- **修复**：① 新增 `_canonical_etag()`（剥 RFC 9110 §8.8 弱指示符 `W/` 与包裹双引号），TOCTOU 守卫两侧规范化后比较；② `_call()` 重试循环中 presign 探测（GET `?presign=1`）撞上 controller 文档化降级哨兵 `501 presign_unsupported`（`_is_presign_unsupported`）= 稳定条件 → 立即返回不重试（与 manifest 探测「501 → 降级、不重试」同款惯例）；**真实瞬时故障（500/502/503）仍走常规退避重试**，语义不变（既有 retry-exhaust 用例保真）。
- **回归测试**：新增 `test_direct_download_quoted_etag_header_not_mismatch`（生产形态：presign 501 → 直连 200 + 带引号 ETag 头 + manifest 裸 etag → 下载成功、state 记裸 etag、presign 探测恰好一次拨号）。
- **验证**：pytest 9.2.0（Python 3.14）sync 相关 6 套件 **86/86**（test_sync_engine 43 含新例 / test_sync_backpressure 7 含 retry-exhaust 语义例 / test_sync_store / test_sync_triggers / test_sync_last_sender / test_teams_sync_etag）；纯 Python 后端变更，前端源码零改动，dist 仅版本串更新（vite build 15.5s 通过，`node --check` OK，内嵌 `0.5.2-beta9.541`）。
- **live 验证**：QP002/QP003 热部署后 QP002 首个 generation（3228）`changed:3, downloaded:3, retries:0, remaining:0, partial:false`——3 文件镜像落地（3991/606720/1787 字节，size 与 controller 直读一致）；watch 触发轮 `skipped:3`（已同步不再重复写）；conflicts.log 无新增 501 retry_exhausted 行。QP003（L2 human=`l2-tester`，file 面 403、files:0）同步部署保持一致性。

## 0.5.2-beta9.540（2026-12-23）：HITL 待确认 → worker 会话灯 `waiting_user`（第四态，ATHP-ACTIVITY C6）

- **四态派生**：`workerActivity.ts` 增加 `waiting_user`（位置/优先级与 dashboard `worker-session-state.ts` 同向量：inactive-phase 强制 idle ＞ `waitingUser` 输入 / 心跳 `agentStatus === "waiting_user"` → waiting_user ＞ 心跳/session/typing → running ＞ 10min 衰减 → done ＞ idle）；`.538`/`.539` 三态语义全保留，既有调用方不传新参数时行为不变。
- **数据源 = 工作台 HITL 观察面（pending store）**：未解决且未过期、带 sender 的待办项 → 对应 Worker 琥珀常亮（不算运行中、不呼吸）。零新增轮询请求：读既有 attention 轮询（30s）已同步的 pending store。
- **attention 项 sender 回填**：controller attention 行**没有 worker 字段**（2026-12-23 对部署态 controller payload 结构实测，项目视角与团队视角均无）→ sender 缺失的 attention 项按其 task_id 对应服务域任务行的执行人（assignee_id / metadata_json.assigned_to，两形态：纯名或 MXID）回填：走既有端点 `GET /api/v1/tasks?project_uid=P`（30s 缓存），仅对有 pending 项的项目一次性取数（每轮 ≤3 项目防突发；无待办项目零请求）；取数失败保 sender 缺失（灯不亮、卡片照常显示问句）——诚实降级。
- **渲染**：`WorkerSessionDot` 琥珀 #faad14 常亮（C6 契约：琥珀、不呼吸）+ Tooltip「等待人工确认 / Waiting for human input」。
- **团队房语义不变**：`waiting_user` 不计入团队房 running（房间活动语义保持原样）。
- **验证**：真 tsc（TypeScript 5.9.3）0 错；vitest 门 11 文件 143/143（含新增 9 例：与 dashboard 同优先级向量 + attention→任务执行人 join）；真 vitest 全量 868 passed / 9 failed（与 `.539` 同基线失败集合，无新增）；vite build 通过，dist/index.js 语法校验 OK（内嵌 `0.5.2-beta9.540` 版本串）。

## 0.5.2-beta9.539（2026-12-22）：修复 .538 运行时 `TICK_MS is not defined`

- **根因**：9.538 把纯派生拆进 `frontend/src/workerActivity.ts` 时，`TICK_MS`（15s 老化 tick）既未 export 也未在 `workerSessionState.ts` import；hook 里 `usePoller({ intervalMs: TICK_MS })` 运行时报 `ReferenceError: TICK_MS is not defined`（整页渲染错误）。`WorkerHeartbeatInfo` 同样未 export（真 tsc 报 TS2459）。
- **修复**：`workerActivity.ts` 导出 `TICK_MS` 与 `WorkerHeartbeatInfo`；`workerSessionState.ts` 从 `./workerActivity` 导入 `TICK_MS`。
- **验证**：真 tsc（`node node_modules/typescript/bin/tsc --noEmit`，TypeScript 5.9.3）**0 错**（此前 `.bin/tsc` 是坏软链，'tsc 0' 并非真跑——9.538 因此漏过）；`node scripts/vitest-gate.mjs` 全通；真 vitest 859 passed/9 failed（4 文件，与 .537 干净基线同集合）；vite build；L1/L2 instances 热加载 9.539 后浏览器无 `TICK_MS` 报错。

## 0.5.2-beta9.538（2026-12-22）：A17 呼吸灯——worker 容器 phase 覆盖 + 团队房心跳 running 与 per-worker 同源

- **worker 灯跟随容器 phase**：`Stopped`/`Failed`/`Sleeping`/`Pending` 强制 idle（容器已停时，滞留的 typing keep-alive 或 10min done 衰减不再亮蓝/绿；与 dashboard `INACTIVE_PHASES` 同规则）。
- **心跳传进派生**：`useWorkerSessionStates` 把 worker 列表 `phase` 一并放进心跳索引（与 `agentStatus`/`runningTaskCount`/`lastRunAt`/`lastFinishAt` 同源）；团队房 running 改用 `workerMxidSetRunning`——任一 Worker 派生 running（心跳/session/typing 同源）即亮，不再只看 typing（无 per-worker 映射时回退 `room.typing`），心跳 running 但 typing 帧间隙的 Worker 也能在房间头显示。
- **纯派生抽到 `frontend/src/workerActivity.ts`**（无 React/host/window 依赖；契约：非活跃 phase → idle；心跳 running → running；session running → running；typing → running；`lastFinishAt` 或该 Worker 自己最后消息 ≤10min → done；其余 idle）；`workerSessionState.ts` 保留 hook 与同值 re-export。新增 `frontend/tests/worker-activity.vitest.test.ts`（7 例）并纳入 vitest 门。
- **验证**：`node scripts/vitest-gate.mjs` 全量通过（含新 7/7）；真 vitest 全量 `tests` = 859 passed / 9 failed（4 文件，与 `.537` 干净基线同集合：既有 gate 局限/环境类）；`tsc --noEmit` 0 错。

## 0.5.2-beta9.537（2026-12-22）：话题面板空白的根因修复——m.replace 生效内容与 progress_only 过程帧

- **现象**：聊天「话题/Thread」面板打开后只剩标题「话题 · N 条回复」和一行 turn header，正文与回复整片空白（L1 instance 实测 Manager 房间 3 replies/2 replies 两个话题面板均如此）。
- **根因（三处，都在前端共享管线）**：
  1. `fetchRoomMessages` 的 `m.replace` 编辑聚合只把 `m.new_content` 用于 `body/msgtype/formatted`；`org.agentteams.progress_only`、`org.agentteams.run`（运行块）、`execution` 等 content 派生字段仍取**原事件** content。协议约定编辑生效内容 = `m.new_content`（qwenpaw channel `_edit_matrix_event`：最终编辑显式把 `progress_only` 清为 false、`msgtype` 改 `m.text`；native 进度协议 `progress.py`：`tool_call` 的 running→succeeded/failed 状态更新写进 `m.new_content.org.agentteams.run`）。结果占位根「处理中...」最终编辑成结论后仍带 `progressOnly: true`，工具调用也永远停在 running。
  2. `splitTurn` 把 `progressOnly` 消息在读取 `runBlocks` 前整条跳过。进度协议里思考/工具/结束哨兵帧都带 `progress_only: true`，于是话题面板（正文与过程条都由 `splitTurn` 产出）没有任何可渲染内容 → 空白。
  3. `refreshMessages` 合并用 `mergeForward(base, page.messages)`——同 event_id 一律保留缓存旧对象，新解析被丢弃；poll 增量又只收新 id。插件后端 SQLite chat 缓存跨会话持久，旧解析（`progressOnly:true`/旧 `runBlocks`）会一直压住新结果（`putCachedMessages` 只在有新事件时落库），既有消息的编辑永远刷不进来。
- **修复**：① `m.replace` 聚合以 `m.new_content` 合并后的有效内容为准（`progressOnly`/`runBlocks`/`execution`/mentions/审批/workflow 等），线程与引用关系仍取原事件 `m.relates_to`；② `splitTurn` 对 `progressOnly` 帧仍解析结构化 `runBlocks`（thinking → 过程折叠条、tool_call → 工具调用），仅 `text` 块不产出正文答案；无块占位根（「处理中...」）仍进 answers（面板渲染紧凑「运行过程」状态行），其余进度状态帧不渲染正文；③ 新增 `mergeRefresh`：同 event_id 以本次服务器解析为准（仅当解析结果变化才换对象，未变保持身份、无变化返回原引用），`refreshMessages`/`pollMessages`/SSE 批量合并改用它；poll 增量同时纳入既有消息的更新，最新已读用页面最新一条。
- **验证**：node tests 419/419；vitest 门 10 文件 127/127（新增 `chat-progress-edit` 8 例：最终编辑清 progress_only、tool_call 状态取 new_content、progressOnly 结构化块进过程条、占位根仍进 answers、非 progressOnly text 块照常、mergeRefresh 新解析胜出/身份稳定/无变化同引用/空 prev）；i18n DICT=4574 缺 0 重 0；tsc 0；vite build；L1 instance 热加载 .537 后 Manager 房两个话题面板均渲染最终正文 + 过程折叠条（思考 3 次/2 次），不再空白。

## 0.5.2-beta9.536（2026-12-22）：TASK-C §4 图标替换——UI emoji/字形图标改语义 SVG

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

---

> 以下为 `main` 交付线的发布记录（0.5.2-beta2 / beta1 / 0.5.1 及更早），与上方 0.5.2-beta9 未来版本线并行维护。0.5.2-beta2 面向 AgentTeams 1.3.1；0.5.2-beta9 线面向 AgentTeams 1.3.2。

## 0.5.2-beta2（AgentTeams 1.3.1 对齐 + 共享头像 + 任务房验收/持续/重试 + 房间用量/头像预设 + 归档/诊断/产物卡 · 2026-12-25）

基于 `v0.5.2-beta1`（面向 AgentTeams 1.3.0）继续，**面向 AgentTeams 1.3.1**；不含 `feat/workbench-0.5.2`（0.5.2-beta9 未来版本线）的功能（如 R3 `project_uid`/`project_key`）。

**AgentTeams 1.3.1 对齐（工作台相关 1.3.0→1.3.1 增量）**
- **任务房人工验收卡**：`org.agentteams.approval` 的 `runtime:"task"` / `reply_format:"task_review"` 渲染「批准/拒绝」；`POST /api/v1/tasks/{id}/review-decision`（`{submissionId,requestId,eventId,decision}`，仅 2xx `status:"submitted"` 视为成功）；任务详情展示 `humanApproval`/`submissionId`/`candidate`/`review`，验收卡先显示提交标题与影响；attention 的 `kind=approval` 不再接受 DECISION/【干预答复】文本，改为引导到任务房审批卡；重复提交/终态/错误码（400/403/404/405/409）可读。
- **任务详情资源 `GET /api/v1/tasks/{id}?team=`**：持久模式（Persist）、执行代次（`executionGeneration`）、恢复/重试上下文（`recovery`）、handoff 通知状态（`notifications.handoff`）等。`POST /tasks/{id}/persist`（L1/团队 admin；`{mode:"follow_up"|"off",goal}`）；`POST /tasks/{id}/retry-execution`（需 in_progress + active recovery + checkpoint；`{mainTaskId,generation,reason}`）；`POST /tasks/{id}/retry-handoff`（`{nativeId:"matrix:$..."}`）；均校验回执并刷新。本轮不消费 `/api/v1/tasks` 列表（任务列表 UI 不在范围）；实机该列表 503 已定位为上游单个坏 `meta.json` 使 `appendMainTasks` 全表失败（见 Known limitations/上游），不是“API 不存在”。
- **任务房归档/恢复/删除**：`GET /api/v1/task-rooms/archived` + `POST /api/v1/task-rooms/{roomId}/archive|unarchive|delete`；聊天左栏「已归档任务房」入口、房间信息抽屉归档区（归档≠删除、15 天自动归档说明、权限门控）；归档/取消归档后强制刷新房间列表。
- **Worker 运行诊断**（管理员按需）：`GET /api/v1/monitoring/worker/{name}`；显示 `lastExit`（存在时）与实时 CPU/内存采样；无轮询、无权限时不显示。
- **任务产物下载卡**：`org.agentteams.task_artifact`（`m.notice`；大文件 / 敏感 / `referenceOnly`）；忽略 marker 自带 url，按校验字段走 `GET /tasks/{id}/files?team=&artifactId=&version=` 鉴权下载；敏感确认；`TaskFileTraceSections` 补下载入口。
- **消息格式与提醒**：附件+报告单事件（`body` 作为报告 Markdown 渲染，不再当文件名丢弃）；`com.agentteams.image_album` 多图相册（`version=1`、2–20 图校验、异常回退单图、灯箱/说明/懒加载）；`org.agentteams.assistant_reminder` 结构化提醒卡；内部 `org.agentteams.coordination` 投影/摘要不进聊天正文。
- **共享头像**（Controller 共享 OSS）：`GET/PUT/DELETE /api/v1/workers|teams|managers/{name}/avatar`（ETag、`matrixSynced`/`matrixError`）；Worker/Team 头像在聊天团队头、Worker 卡片、消息/成员详情/成员面板/@ 候选/线程摘要、Manage 行与详情统一显示（优先共享、回退 Matrix/首字母）；Worker/Team/Manager 编辑器（恢复默认、同步失败提示与「重试同步」）；objectURL 缓存与回收。
- **头像预设画廊**：`GET /api/v1/avatars/presets?kind=human|agent` + `GET /api/v1/avatars/{kind}/{id}`（PNG 代理 + ETag/304、懒加载）；个人头像 6 系列 94 预设（默认 open-peeps 6×4）；Worker/Team/Manager 3 系列 30 预设（animal/pixelbot/model-girl）；接口不可用时回退上传/内置素材。
- **房间 Token 用量**：`GET /api/v1/chat/usage?room_id=`（`input/output/cached/turns/updated/workers`）；浮层显示总量、输入/输出、缓存命中率、per-worker 占比与未归属；打开时 10s 轮询、隐藏页跳过；`404/405` → `{available:false}` 中性降级（老房间无用量数据时不报错）。
- **模型目录**：补 `qwen3.8-flash` builtin alias（17 个，保留既有 16 个）。
- **兼容/修复**：QwenPaw 2.3.x L0 版本门禁改为 `plugin.json` 声明范围（不再误报）；后台 dialer 拨号前主动探测 controller 能力（修 file-sync 每 5 分钟 401）；file-sync ETag 规范化 + presign 501 哨兵免重试；L2 会话恒用自身 Matrix token（`matrix_scoped`）；cluster-info 兼容 embedded 部署（回退 `embedded` 容器/镜像 tag）；sync 触发测试时序（轮询 `last_result`）。

**P2 追加（2026-12-25 · Dashboard #407/#420/#421/#424/#425/#428/#429 + AT P2-5/7/8）**
- **targeted secure inputs + 回执**（#420/AT P2-7）：`agent-env`/`mcp-header`/`model-key` 新 provider + `field`/`target` 绑定校验（非法绑定按「当前账号无权填写」处理）；用户回执（`m.reference`/`org.agentteams.secure_input_receipt`/txn）从聊天隐藏并在卡片显示「安全输入回执 · target · 你已提交/你已取消/未保存」；回执正文规范中文（不随 UI 语言翻译）。
- **任务 meta 写保护提示**（AT P2-8）：`persist`/`task_archived`/`task_deleting`/review decision 等服务端字段只读显示 + 专用动作提示；改动只读字段阻止保存并列出字段；403 detail 分类可读文案。
- **团队共享文件受保护写**（#429/AT P2-5）：管理员上传/新建文件夹/复制/移动/删除；`PUT` create-only（`If-None-Match:*`）+ 读回 SHA-256 校验；`DELETE` 带 `X-File-SHA256`；`tasks/`、`projects/` 保护、`L2`/非管理员 fail-closed；只读宿主读通道 403 时中性降级并禁用写入口。
- **Agent 导出只读 + 副本校验**（#428）：默认个人列表/搜索/回收站过滤 `.agent-exports`，新增只读「Agent 文件」浏览/预览/下载；`.agent-exports` 下写/删/恢复 fail-closed（前端 + connector 403）；重命名/移动先读回校验每个目标 SHA-256 再删源；删除带 `X-File-SHA256`。
- **助手独立会话**（#421/AT P2-4）：Manager/Leader 1:1 标题栏「独立会话」抽屉——进行中/已归档、新建（标题/首条消息）、打开、重命名、归档/恢复、永久删除（二次确认）；`/assistant/conversations` GET/POST/PATCH/DELETE（目录 `mainRoomId` 为权威）；401/403/404/409 隐藏入口、5xx 中性提示；不代发首条消息；不移植头像迁移/poses。
- **语音导航**（#425/AT P2-3）：`POST /navigation/resolve` → 工作台动作（页签/房间/看板状态与负责人筛选/搜索/已归档任务房/文件搜索预填/房间内滚底·成员·搜索）；纯草稿指令只填不发；**语音路径零 handleSend**；502/503/失败回填草稿 + 限频提示；`continuous`/`AssistantRail` 不搬。
- **完整原图缓存**（#407）：IndexedDB `agentteams-chat-originals`（512MiB/512 条 LRU、按账号+路径 key、无 token、切账号清理）；预览/下载/相册共享完整 200 响应；`/media/proxy?url=` 直链与工作区路径不缓存；range/206/部分响应不缓存；失败静默 fallback。
- **文件/任务文件预览对齐**（#424 子集）：图片/视频首帧缩略图（网格/列表/树/详情、懒加载、≤16MiB、失败回退）；`FilePreview` 视频内播分支（≤128MiB 守卫、下载兜底）；任务文件按发布路径分组 + 任务文件「审稿预览」入口（敏感仅下载）；`previewable` 纳入视频。**未做**：artifact-library/任务文件夹（工作台无该子系统）、HTML 沙箱预览、文档封面、聊天气泡缩略图。
- **#438 审片工作区**：AT 1.3.1 无 `preview/` producer（`preview/current.json`/草稿缺失）→ 不建专用工作区；提供 `reviewWorkspacePlan` 就绪判定 + 任务文件「审稿预览」入口，待 producer 后再接。

**团队管理 / 私聊提示 / 管理页刷新（round-1647 追加）**
- **Team Admin 设置/展示**：管理 → 团队管理 → 团队设置新增「团队管理员（Team Admin）」下拉（候选来自 `admin.humans`，可清空；显示名称 + MXID；非 L1 只读）；保存语义（未改动不发；`{name,matrixUserId?}`；清空发 `{admin:null}`）；发起任务·选择 Leader 弹窗新增「仅团队管理员可对话」提示 + 到团队设置的指引；未设 Team Admin 的 Leader 行有标记；Manager 跨团队入口不适用。
- **管理页鉴权/刷新提速**：`/controller-auth` 去掉冗余 `/me` 探针（4.0–4.9s→~1.5s，缓存 4ms）；`unreachable` 2s 短缓存 + `/me` 单次重试；前端乐观 SWR、2/4/8/15s 重试、60s 低频刷新、admin `fresh` 强制回源；L1 门控与 adminData 解耦（AdminDataGate）；workers spec/status 并行、spawns 2 / avatar 3 并发限制、sglang 失败退避 15s（刷新风暴治理）。

**审计修复（2026-12-25 hold 轮）**
- **独立会话 store 生命周期**：只随 scope 重建（`openRoom`/`makeId`/`api` 经 ref 取最新值），修活动房每条消息/房间列表刷新导致 store 重建 → 抽屉被关、新建草稿丢失、目录重复拉取。
- **发起任务弹窗**：Leader 行改 `role="radio"` + `aria-checked` + Tab/Enter/Space 可选；列表容器 `minmax(0,1fr)` + 行 `minWidth:0`，390px 下不再横向溢出；提示病句修正。
- **其他**：Team Admin 下拉补 accessible name；安全输入/上下文用量轮询在后台标签页停止；错误 detail 提取收敛到 `httpErrorDetail`；发行包移除无效 sourcemap（`dist/*.map` 本就在 `.gitignore`）。
- **请求编排根因修复（第二轮）**：`/attention` 并发 miss 单飞 + TTL 45s（严格大于前端 30s 轮询，避免每轮同拍穿透 1+N 扇出）；两路后台聚合器改**需求租约**（启动保留一轮 warm，120s 内无 `/workers-status`、`/projects-workflow` 请求则静默，端点调用续租）；修复 `asyncio.Event.wait(timeout)` 在 `BgTicker._run` 与 `address_probe._run` 两处后台循环的根因（Python 3.11 不接受 timeout → 任务首次调度 TypeError，tick 实际从未运行）；Team Admin 配置保存改为等页头 adminData 刷新完成后再提示「已保存」（消除 toast 已保存/页头仍「未设置」的相反结论）。
- **首屏/后台请求与不可逆 UI 根因修复（第三轮）**：`/artifacts` 全量扫描改为一次扫描共享一个 `GatedAsyncClient`（此前每房新建连接；并发仍 `sem(6)`），首页产物首拉 4s→8s 让关键请求先完成；管理面 `fresh` 场景分流（写后 `strong` / 手动 `fresh` / 静默轮询与切 tab 走 `cachedFetch` 30s TTL+SWR，TTL 内零请求、过期先回旧值再 `If-None-Match` 条件复验）；预热门只对已确认/缓存的 L1 生效（L2/L3 不再白 warm 5 路），L2 取数跳过无权限的 `humans`/`managers`（每轮少 2 路）；`/worker-spawns` 20 路只在管理页激活时预取（此前挂载/任意 tab 切换即打，切到管理页补载）；根渲染 memo 修复（`HomePage`/`NotificationCenter` 两处内联回调 `useCallback` 稳定化；worker 会话 15s 老化 tick 仅在存在 `done` 态时运行）；验收卡「批准交付/拒绝交付」改两步入确认（首击不提交、确认区明示终态不可撤回、取消可退出、失败恢复按钮可重试；工具审批保持一步）。
- **轮询退避与对象 URL 生命周期根因修复（第四轮）**：`usePoller` 新增「显式返回 `false` 即本轮失败」契约，`useCachedPolling` 在失败（抛错或 null/undefined）时保留旧值并上报失败 → 退避首次真正生效（按 2× 封顶 `backoffMaxMs`）；接入 HomePage 审批/SGLang（移除手工 15s 失败档）、登录态 `auth-status`（失败不再吞成 null）、`/health`、侧栏审批 backstop、NotificationCenter inbox；`RoomUsage`、`SecureInputCard`、`RoomContextUsage` 的 `setInterval` 全部迁到 `usePoller`（打开 poke、后台暂停、失败退避/防堆积）；新增 `lib/objectUrlPool.ts`（LRU + 挂载方引用计数延迟回收 + 在飞去重 + 失效版本），`useAvatarUrl` 超 300 条不再泄漏、`useWorkerAvatar` 修 FIFO 淘汰与淘汰/变更时误 revoke 在用 URL；新增对象池 8 项单测、`useCachedPolling` 真实定时器退避行为测试、poller 冒烟第 9 断言。
- **原文件缓存 LRU 写放大根因修复（第五轮 / 审计 F10）**：DB schema v1→v2 增轻量 `meta` 仓（key → `{session,size,time}`），首次使用从 `files` 一次回填（兼容存量 v1 数据）；写入淘汰集从**内存 LRU 索引**一次算出，只写 blob+meta、只删待淘汰 key（不再每次写入全量游标扫描）；命中改**只读事务**（不再重写含 blob 的整行），LRU time 在内存更新并防抖批量落 `meta`（写事务也会合并脏命中）；清空/切账号时 files+meta 同事务删除并丢弃内存索引；测试用内存 IDB 支持版本升级，媒体原文件测试 27 项（新增「命中刷新 LRU：读过的旧条目优先保留、blob 行不重写」）。
- **Controller/BFF 客户端单一实现（第六轮，审计 P1-4/P2-12）**：`ctl_client._ordered_request` 成为唯一拨号核心（ordered 地址、逐地址凭据覆盖、判障 failover、超时与注入点）；`ctl_json` 与新增 `ctl_request_raw` 共用它（`matrix_controller_get`、`secure_input_api._controller_request` 删除各自 failover 循环，只保留参数/错误映射）；`controller_auth.controller_bearer` 统一凭据兜底（审批透传与任务房共用）；BFF 的 `_json`/`_upstream_detail` 收拢到 `routers/_bff_common.py`（头像预设/房间用量）；`_if_none_match` 改用 `conditional.etag_matches`；`file_sync_engine` 的 `_canonical_etag`/`_current_user_localpart` 复用 `conditional.canonical_etag`/`entry_auth._user_localpart`。测试：`ctl_client` 新增 failover/凭据/单实现断言，新增 ETag 归一测试；pytest **947 passed**。
- **团队共享文件读回/路径原语去重（第七轮，审计 P1-3）**：`team_files_api.py` 的 `/team-file` 与 `/team-file-raw` 抽出唯一 `_tf_read_shared`（token 校验、路径白名单、敏感 404、容器/共享目录定位、Docker 状态映射），两 handler 只保留各自的大小上限/二进制判定/文案；前端新增 `lib/relPath.ts`（`normalizeRelPath/joinRelPath/parentDir/baseName/isSubPath`），`manage/files/pathMove.ts` 与 `lib/teamFileActions.ts` 共用（`.keep`/`tasks/`/`projects/` 保护、覆盖策略仍留在各自模块）；新增 `rel-path.test.mts`；`team_files` 27 项、路径相关 vitest 全绿。
- **头像 API 与编辑器逻辑收拢（第八轮，审计 P1-2）**：新增 `api/domains/avatarShared.ts`（`createAvatarApi(kind)` 统一 workers/teams/managers 的路径、GET 404→null/其他非 2xx 抛 `HTTP <status>`、PUT 原始字节与 Content-Type、DELETE；`matrixSynced`/`matrixError` 原样透传），`workerAvatar`/`managerAvatar`/`teamAvatar` 改薄包装且导出名/类型不变；新增 `lib/avatarDraft.ts`（文件校验先类型后 2MB、预设取图、错误映射、保存/删除的 Matrix 同步失败与重试提示、team>manager>worker 目标解析），Profile/Worker 编辑器共用，Matrix profile 与共享存储两条路径及 UI 差异保留；Worker 预览 effect 依赖补 `isManager` 修同名切换漏刷新；新增 `avatar-api.vitest.test.ts`（10）与 `avatar-draft.test.mts`（10）。
- **团队共享文件校验/删除编排去重（第八轮，审计 P1-3 余项）**：新增 `lib/verifiedTransfer.ts`（`readBackMatches` 读回摘要比对、`removeEachWithDigest` 按序带摘要删除并回报首个失败）；`manage/files/pathMove.ts` 与 `lib/teamFileActions.ts` 共用这两步，两套上层语义保持不变（pathMove 批量先写后删+删源失败回滚新文件；teamFileActions create-only/全部校验通过后删源/失败保留原件；step/code/文案与 `.keep`/受保护路径策略仍在各自模块）；`files-batch2` 新增 2 个 `runMoves` 删源失败回滚与回滚失败用例（29 通过），新增 `verified-transfer.test.mts`（3）。
- **语义色/对比度主题化（第八轮，审计 UI-06）**：`theme.ts` 新增 `warn`（亮 `#ad4e00` 对白 5.43:1、暗 `#faad14` 对 `#141414` 9.70:1），`fail` 亮色校准为 `#cf1322`（5.57:1；暗 `#f87171` 6.66:1）；未设 Team Admin、持久受阻、待核对、待人工验收等警告统一 `t.warn`；RuntimeApprovalCard/SecureInputCard/Worker OOM/错误提示换 `t.fail`；FilePreview/DocumentPreview 的 #666/#999 错误/空/加载文字换 `t.text`；不改文案/交互/布局，RuntimeApprovalCard 的 UI-03 二次确认保持。
- **形状守卫与 task-id 单一实现（第八轮，审计 P2-6）**：新增 `lib/parse.ts`（`isRecord`/`optStr` 不 trim/`optTrimmedStr`/`optFiniteNumber`/`optNonNegNumber`）与 `lib/taskIds.ts`（对齐 Controller `isSafeTaskID`，首字符字母数字）；8 个 domain/lib 文件删本地 `isRecord` 并复用，`taskReview`/`runtimeHitl`/`taskArtifact` 的 task-id 校验统一（`context_id` 保留宽松字符集，不收紧协议）；新增 `parse-taskids.test.mts`（2）。Node 直测模块的相对 import 用 `.ts` 扩展名并启用 `allowImportingTsExtensions`（tsc `noEmit`），修复 `--experimental-strip-types` 下的模块解析。
- **验证口径小修（第八轮）**：`vitest-gate` 默认集纳入 `avatar-api.vitest.test.ts` 与 `files-batch2.vitest.test.ts`（27/74 文件）；修正 `team-model-panel.test.ts` 中因 Team Admin 下拉而失效的「无 antd.Select」旧断言（限定唯一 Select 为 Team Admin）。
- **看板筛选迁出语音模块（第九轮，审计 P2-5）**：新增 `workflowboard/filter.ts` 承载 `TaskBoardFilter`/`NODE_STATUS_GROUPS`/`TASK_FILTER_LABELS`/`filterBoardEvents`/`compactText` 等；`WorkflowBoard`、`workflowboard/types`、`WorkbenchPage` 改从看板模块导入；`lib/voiceNavigation.ts` 保留兼容 re-export 并复用 `compactText`，workflowboard 不再反向依赖语音导航；`voice-navigation` 测试补 4 项（迁移同一实现/筛选行为/状态口径差异/依赖方向）。
- **媒体类型/扩展名判定单一来源（第九轮，审计 P2-9）**：新增 `lib/mediaKinds.ts`（图片/视频/音频/文本扩展集、`extOfName`/`extOfBaseName`、各判定、`previewKindFor`、缩略图预算、caption 白名单、last_body 标记）；`manage/files/mediaKinds.ts` 保留兼容 re-export；`mediaGallery`/`mediaCaption`/`TeamOverviewShared`/`ArtifactsShared`/`reviewWorkspace`/`FilePreview` 等改用单一来源，保留各口径差异（灯箱视频多 ogv/mkv、caption 文档/压缩包/heic、last_body 正则、Artifacts 图片集不含 avif、caption 点段边界）；新增 `media-kinds.test.mts`（14）。
- **任务动作错误映射与归档编排统一（第九轮，审计 P2-10）**：新增 `lib/taskActionError.ts`（回执无效 → `byStatus` → 409 `conflict` → detail/fallback 固定顺序），`TaskExecutionRetry`/`TaskPersistSection`/`TaskHandoffRetry`/`RuntimeApprovalCard` 四处错误映射收敛（各自 400/403/404·405 文案、409 detail 特判、验收绑定前置校验保留）；新增 `lib/taskRoomArchiveAction.ts` 的 `runTaskRoomArchiveMutation`，两任务房归档组件共用 mutate→回执/错误/notice 编排，各自 busy key、刷新/onChanged 顺序保留；新增 `task-action-error.test.mts`（2）。a11y 静态门扩到 18 个 beta2 新组件（含 SecureInputCard 字段名、ProjectFiles 预览键盘可达）。
- **文件浏览面板统一与 UI-09/10/11/04（第九轮，审计 P2-11 + UI）**：新增 `components/FileBrowserShared.tsx`（`FileBreadcrumb`/`FileRow`/`FileListStatus`，写操作由调用方传入）；`AgentExportsDialog`/`TeamSharedFiles`/`ProjectFiles` 共用，保留只读 vs 可写/受保护目录/403 语义；去掉重复标题/关闭/刷新（刷新项目文件/刷新共享文件各 1）；切目录 loading 清空旧条目并禁用操作；删除确认 danger、多文件上传 loading +「上传中…（n/m）」+ 锁行操作；主操作/行操作/关闭按钮触控 ≥44px（抽屉/弹窗关闭 X 在粗指针下补 44px）；新增 `file-browser-shared.vitest.test.ts`（14），更新 agent-exports/team-file-actions 断言。
- **助手会话/相册/产物卡/诊断/验收状态 UI（第九轮，审计 UI-04/09/12/13/14/15）**：AssistantTopics 按钮 ≥44px、面板头去重、永久删除行内确认自动聚焦/ Esc 取消/ Tab 圈定/确认期间禁用同行恢复与删除；AlbumGallery 主图改原生 button（Enter/Space 开灯箱、aria-label 预览名）；TaskArtifactCard 大文件/敏感确认显示「下载中…」并 aria-busy/防双击；Worker 运行态与评审状态枚举中文映射（未知回退原文、去重、走 tr），Worker 诊断 404/405 合并不支持提示且不显示刷新；补 `assistant-topics-dom` 焦点行为测试、`album-gallery-a11y`（5）、`task-approval-status-ui`，扩展 task-artifact-ui/worker-diagnostics-ui。
- **验证口径（第九轮，审计 P1-1/P1-2）**：新增 `scripts/test-all.mjs` 自动发现全部 76 个 vitest + 35 个 node:test 文件，显式排除 6 个（2 个需 jsdom：process-bar-ux/chat-room-isolation；4 个用 vi.mock/fake timers：ckpt-fallback/cluster-meta-api/cluster-meta-card/manage-checkpoint-card，均写明根因，依据失效会自动恢复执行）；`vitest-gate` 补 `.svg/.webp` dataurl loader、`import.meta.url` 指向测试源文件、top-level await 自动回退 ESM（banner 兜 createRequire/__dirname）且默认 CJS 路径不变；`vitest-shim-runner` 设 `__vitest_worker__`、加载失败明确 FAIL；`chat-parity-finish` 的 RoomChatBubbles formatted_body 接线断言更新为合法的 3 处（secure.before + ATTENTION + 主气泡）；`package.json` 增 `test`/`test:gate`。默认 27 文件门保持不变。
- **知识图谱性能优化（第十轮；用户口径：只优化性能、默认 3D 不变）**：节点视觉共享单位几何（core/glow/orbit/pick 由每节点 4 个几何 → 全图 4 个；材质仍逐节点独立）；`SpriteText` 配置期间暂缓 `_genCanvas`，每标签 canvas 重绘 9→2；2070 节点 visual 构建实测约 401–417ms→84–106ms（−74%～−80%）、几何 8280→4、标签重绘 18630→4140；默认 3D 视图跳过 `clusterGridLayout`（切 2D 才算，2070 节点省 ~5.2ms + 布局中间结构），2D 缩放/聚焦/切回语义保留；>500 节点 DPR 封顶 1.5→1.25（dpr2 像素 −30.6%）、首次挂载先双 rAF 上遮罩再同步 warmup（warmup/物理/收敛/暂停策略未改）；新增 `graph3d-perf.test.mts`（7）与 `graph3dPerf.smoke.mjs`（与 19f568b7 基线同进程对比）。默认视图/交互/全节点标签/拾取/轨道环/光晕保持。
- **PPT 预览对齐 Dashboard 可移植做法（第十轮；用户口径：看 Dashboard 怎么做）**：核实 Dashboard 用 `@extend-ai/react-pptx@0.6.2`（10.3MB wasm + ~5.3MB 字体动态分包 + worker + 动态 import + Next.js 静态资源），工作台单文件 Blob 插件受 `noModuleImportsGuard` 禁 import 且包仅 ~5MB → **不引入该依赖/动态 import**，继续 `@web-ppt/core@0.8.0`（纯 JS；支持 .ppt/.pptx）；采用 Dashboard 可移植做法：解析一次 + 每页 sanitize SVG 有界 LRU(32)（主画面/缩略图共用）、缩略图 IntersectionObserver 懒渲染（可见才 render、离开释放 DOM、当前项 aria-current 并滚动可见）、键盘（Arrows/Home/End/PageUp/Down，排除输入区/修饰键/长按 repeat）与画布滚轮翻页（400ms 节流/4px 惯性过滤/首末页不接管、不碰 Esc）、加载/错误/取消/不重复 onError；新增 `lib/pptxPreview.ts`、`pptx-preview.test.mts`（15）、`pptxPreviewPerf.smoke.mjs`（32 次访问/15 唯一页：render 32→15 −53%、耗时约 2.0×；首屏缩略图 6 次 vs eager 80）；缩略图/aria 文案补 i18n（DICT+2）；PDF 仍原生 embed；`document-preview.test.mts` 更新契约。
- **P1-2 余项：头像回退链收拢（第十轮）**：`useWorkerAvatar.ts` 新增纯函数 `resolveMemberAvatarSrc`（team→leader→worker→manager→matrix→undefined）与 `useMemberAvatarSrc`（共享头像→Matrix mxc blob→首字母，共享已命中缓存时跳过 Matrix 请求）；替换 SharedMemberAvatar、ChatSwitcher.TeamAvatar、RoomChatComposer.MentionAvatar、RoomChatMessageRow.ThreadSummaryAvatar、MemberDetail 头部、RoomChatBubbles.SenderAvatar、TeamSection.MgAvatar/ManagerAvatarBadge、ManagerDetailPane.ManagerHeaderAvatar 的重复解析，渲染外壳/尺寸/样式/children/状态灯/选择器全保留；新增 `avatar-shell.test.mts`（21，真 hook+JSDOM）与 `avatar-shell.vitest.test.ts`（15）。
- **UI-14 余项与 ManagePage 轮询失败退避（第十轮）**：RuntimeApprovalCard 新增 `severityLabel`（CRITICAL/HIGH/MEDIUM/LOW/INFO → 严重/高/中/低/提示，大小写无关、未知回退原文、走 tr；配色/Tag/UI-03 二次确认不变；i18n +5 键）；`refreshTree`/`refreshAdmin` 返回 `Promise<boolean>` 成败，新增纯 helper `managePoll.ts`（并发两路、任一 false/抛错→本轮 false），ManagePage poller 接回 `usePoller` 失败退避（30s→60s→120s，成功清零），admin 2–15s 重试/手动报错/非 admin 成功语义保留；新增 `manage-poll-report.test.mts`（5）+ task-review-ui severity 用例。tree 静默失败仍无可见横幅（保持旧语义，仅退避）。
- **验证口径（第十轮）**：shim runner 支持 `@vitest-environment jsdom`（运行时从 node_modules 加载 jsdom，不打包），`process-bar-ux`、`chat-room-isolation` 从排除恢复并通过 → 排除 6→4（仅剩 vi.mock/fake timers 4 个）；gate/node 单文件 120s 超时兜底；legacy 独立脚本 4 败根因修复（陈旧 i18n 单源、webp loader/TSX 打包、目录 type fixture、#1544 304 缓存跟随接线）→ 31/31 通过；`jsdom@31.2.0` 声明为 devDependency 并更新 lockfile；a11y 静态门扩至 21 文件（GraphCard/Graph3D/DocumentPreview），Graph3D 自动旋转 Switch 补 aria-label。

- **包体瘦身（第十一轮）：3D 依赖死路径 stub**：在既有 `three/webgpu` stub 上新增 7 个最小替身（`polished`、`tinycolor2`、`ngraph.graph`/`ngraph.forcelayout`、`TrackballControls`/`FlyControls`、`float-tooltip`）；每个候选先按 `Graph3DEngine`/three-forcegraph/three-render-objects 源码逐层确认调用面，默认 3D（orbit + d3 + 空 label/tooltip）不变。实测 `dist/index.js` 3,680,132→3,563,101 bytes（−3.18%）、`gzip -9` 1,112,174→1,077,839（−3.09%）、vite modules 846→749；sourcemap sources 615→544（ngraph/polished/tinycolor2/float-tooltip/preact/d3-selection/@babel runtime/Trackball/Fly 共 78 个真实模块出包）。新增 `tests/bundle-slim.test.mts`（11；含 polished/tinycolor 对真实包 148 命名色逐值对照 + 死路径契约守卫）。
- **死代码与陈旧脚手架清理（第十一轮）**：删除 14 个 tracked 文件（133,111 bytes / 2,984 行）——无挂载点的 `SpawnMessages` 消息链路（组件 + `getSpawnMessages`/类型 + `foldMessageContent`/`classifySpawnMsgError`/`spawnHasMoreCount` + 16 个 vitest 用例）、`MyScopeCard`、退役的 `jumpContextWindow` + smoke、只被 `api.ts` re-export 且无消费者的 `templates` API 域、6 个旧 dev 审计页、2 份陈旧 TASK 任务书；`legacy-migrate` 去掉 4 个死 helper 用例（保留 17 个活断言）；另移除 `icons.tsx` 中未使用的 `AppIcon` export（非整文件删除）。新增 `tests/no-dead-source.test.mts`：AST 扫描 src 死文件 + API 域级“barrel-only 死域”门（入口/`.d.ts` 之外无 allowlist）；`src/pending/parse.test.ts` 的 26 个 check 迁为 `tests/pending-parse.test.mts`（node:test，26 用例）。
- **可选 runtime 发布包（第十一轮）**：`tools/pack-plugin-zip.sh` 新增 `--runtime`（allowlist = 10 个根级运行时/合规文件 + `agentteams_connector/**`，输出 `...-runtime.zip`，不覆盖全量包）与 `--check`（只读 `git ls-files` 的防漏门：所有 tracked 文件必须显式归类，未知/新类型直接失败；校验 entry、connector 全量、顶层 `.py`、禁 pycache），**默认全量 tracked 规矩不变**；选择逻辑抽到 `tools/package_manifest.py`，新增 `tests/test_package_runtime.py`（48）。基于基线快照的试验包 75 条目 / 1,561,933 bytes（较 884 条目全量包 −69.29%）；`dist/index.js` 占 runtime 包压缩后 71.04%。
- **验证口径（第十一轮）**：`test-all` 现为 vitest **72/76 文件、1022/1022 用例**（4 个 vi.mock/fake timers 显式排除）+ node:test **42/42 文件、304/304 用例**；默认 `vitest-gate` 27/467；`pytest` 947→**995**（+48 packaging 防漏门）。

- **文件上传/详情修复（第十二轮）**：修复 2/3 栏布局下 files 域同时挂载 mid + right 双实例导致的「所选文件已不在最新数据中」（right 实例状态停在根目录；2/3 栏改为 mid 单实例持详情，4 栏保持不变；同时消掉重复 files/quota/trash 请求与轮询）；上传到树选中目标目录时不再只刷新当前根目录——队列项记录目标 `dir`，成功回调按 目标==当前 → 强制刷新当前目录 / 目标!=当前 → `enterDir(target,{force:true})`（树缓存随 dirPath 重置），并让新上传文件行 `scrollIntoView` 滚入视野 + 1.6s 高亮；`enterDir` 归一尾斜杠，上传队列 `path` 不再拼出 `docs//a.txt`；新增 `files-upload-target-refresh.vitest.test.ts`（13）并更新 files-layout/actions/upload-queue 测试。1366 下详情为 Drawer、1600 保持内联 split、1200 为 Drawer、1 栏 Sheet；3D/PPT/其余域未动。
- **1.3.1 零遗留收口（第十三轮，审计 A1–A3）**：`.agent-exports` 写保护先做路径归一（反复 percent-decode、反斜杠/连续斜杠/`.`/`..` 折叠）再匹配，覆盖点段/编码绕过；回收站恢复 `POST .../trash/{id}/restore` 转发前查同上游 trash 列表确认原路径：`.agent-exports` 403、列表失败/无法确认 502 fail-closed、安全路径正常恢复（+38 pytest）；`RoomUsage` 图例与饼图共用 `sliceColor`，>6 Worker 不再取模错配（+3 node）；attention 两条房间路径透传 `submissionId`（事件 content/正文 `submissionId=`；1.3.1 事件/API 实际无该字段，Controller 未来补），`attentionPendingKind` 以 `APPROVAL` kind 为权威信号，canonical attention 按 taskId 覆盖 room 影子（不再要求同 kind；+22 node/+4 pytest）；发布文档（`docs/README`、`docs/01-install`、`docs/14-architecture` 中英）版本/安装 ZIP/兼容范围更新到 `v0.5.2-beta2` / QwenPaw 2.0–2.3。

**范围外（未做/后续）**：R3 `project_uid`/`project_key`（未来 AgentTeams 版本，仍在 `feat/workbench-0.5.2` 线）；任务列表 UI（Controller 有 `GET /api/v1/tasks`，本轮不做）；#438 专用审片工作区（AT 1.3.1 无 `preview/` producer，仅就绪判定 + 任务文件审稿预览入口）；#424 的 artifact-library/任务文件夹/HTML 沙箱预览/文档封面；#425 的连续语音/AssistantRail；#421 的头像迁移/poses；视频 Range 播放（代理无 Range，仅完整 200 缓存）；其余可选 P2 见 PR/审计证据。

**已知限制（摘要）**：4 个使用 vi.mock/fake timers 的 vitest 文件仍未在真实 vitest 下运行；本地 vitest 为 shim；2070 节点为 synthetic benchmark，真实 2070 KB 浏览器压力与 DPR 1.25 观感未验；触控/焦点未真机；tree 失败提示、WorkerDetailPane 头像入口、源码正则测试债保留；runtime 包可选、旧 loader 未验证且不含 docs/CHANGELOG；上游 1.3.1 既有问题（单个坏 meta 致 `GET /api/v1/tasks` 全表 503、legacy TeamAdmin initialPassword 脱节、无自助改密/重置、attention 事件/API 不返回 submissionId）转未来版本；A3 的文本答复门控仍依赖 submissionId/当前验收问句；审计 P2 代码健康债（secure marker 解析重复、`shared.ts` Headers 潜伏分支、`taskMetaGuard` 镜像、超长组件、`dist/index.js` tracked、两处本地 error-body 解析）保留为工程债。

**验证**（最终 head）：`tsc --noEmit` 0；`i18n-gate` DICT=3508 缺 0 重 0；`vitest-gate` **27 文件 / 467 用例通过**（本地注册门）；`test-all`：vitest **73 文件 / 1036 用例通过**（77 个中显式排除 4 个，均为 vi.mock/fake timers）+ `node:test` **43 文件 / 329 用例通过**；`pytest` **1037 passed**；`vite build` OK（749 modules）；`dist/index.js` 3,566,032 bytes（`gzip -9` 1,078,767）；全量发行包 **884 条目**、可选 runtime 包 **75 条目**（不含 sourcemap）；QwenPaw 2.3.1 + AgentTeams 1.3.1 实机复验记录见 PR/证据；全量/runtime 资产的 bytes/sha256 见 GitHub Release（全量 884 条目；runtime 75 条目 / 1,532,091 bytes sha256 `a66f5fdd…`，不含 docs/CHANGELOG）。

## 0.5.2-beta1（AgentTeams 1.3.0 对齐 + HITL/secure-input + PDF/PPT 预览 · 2026-12-18）

基于统一入口/登录线，补齐 AgentTeams 1.3.0 适配、Dashboard 缺口，以及 P1 的 HITL/secure-input 与附件预览；版本号保持 `0.5.2-beta1`。

**登录线基础**
- 统一入口内外网双地址 / 每槽认证 / 多账号切换 / 单入口登录收口（入口与账号语义见登录线条目）。
- 每次导出密码的 v4 密文信封导入导出、L2 隐藏管理域、TeamSection hooks 修复、凭据落盘加密与换人/L2 凭据卫生、宿主侧栏 AT工作台。

**AgentTeams 1.3.0 对齐**
- 入口管理员密码轮换 + LAN HTTPS；Worker/Manager Harness 健康报告与探测；任务文件/Trace（任务巡检抽屉）；聊天上下文用量/压缩/取消。
- Agent 展示名（Dashboard #287）：Worker 树透传 `workerName`/`identity`；前端 `workerDisplayName()` 优先显式名，其次 `IDENTITY.md` 的 `Name:`，最后 CR 名；已接入 Worker 详情/团队树/Worker 会话/首页新任务/命令面板/上下文面板。
- Steer / 停止单 Agent（AT 1.3.0）：解析 `com.agentteams.execution`；1:1 活跃执行时附带 `com.agentteams.control` steer，群聊按 @ 提及附带 `com.agentteams.group_control`；composer 显示执行中停止按钮并直发 stop 控制。

**Dashboard 缺口与头像**
- 个人头像：上传 → Matrix profile `avatar_url`，头部/账号卡显示；`/matrix/upload` 增加 `purpose=avatar` 服务端校验（≤2MB、PNG/JPEG/WebP/GIF、魔数）；前端共享 profile 缓存并去重请求，切账号/登录/导入后刷新；只改当前登录 human 的 Matrix profile（不改 Worker/Manager）。

**P1：附件预览**
- PDF 沿用 QwenPaw 宿主同款浏览器原生 `<embed>`；PPT/PPTX 使用 `@web-ppt/core` 0.8.0 纯前端解析 + SVG（支持 `.ppt`，50MB 上限，上一页/下一页，SVG 清理，下载兜底）；文件页 `previewable` 增加 pdf/ppt/pptx。
- 说明：QwenPaw 宿主 FilePreview 仅支持 image/PDF/md/html/csv（无 PPT、无插件可调用预览 API）；PDF 复用宿主同款原生 embed，未引入 pdfjs；PPT 仅补最小前端库。

**P1：HITL / secure-input**
- `org.agentteams.approval` 工具审批卡：结构化 `com.agentteams.answer`（kind=tool_approval，带 context_id/agent_id/actor/tool_name）或旧 runtime 命令映射；审批终态与自己的提交按时间线归并，不把发送成功当 Agent 接受。
- `org.agentteams.run` confirmation：questions/options/多选/自由输入/requested_of/reply_format/status/severity/risk_details；Ask User 选项+自由输入 → `com.agentteams.answer`（kind=ask_user，lossless `responses`）；支持终态回执与 `requested_of` 门控；结构化 attention 不再生成旧启发式 pending/决策卡。
- secure-input：精确单行 `[secure_input:<32hex>]` 卡片（仅 Matrix L1）；浏览器 WebCrypto AES-256-GCM + RSA-OAEP-SHA256；BFF 固定路径 `GET/POST /agentteams-proxy/secure-inputs/{id}[/submit|cancel]` 始终用用户 Matrix token、32hex/无 query/no-store/65s/12KiB、拒绝 3xx、上游状态透传；聊天只发非敏感回执，凭据不进消息/日志。

**兼容性与版本**
- 新增 `@web-ppt/core` 0.8.0（MIT），`THIRD-PARTY-NOTICES` 与 bundle banner 已登记；无 PDF 第三方库；无 schema 迁移。
- 本分支不包含未来开发分支上的其他功能（秘书任务工具/KB/产物等）。
- 版本载体：`plugin.json`、`frontend/package.json`、`frontend/package-lock.json`、`README.md` / `README-en.md` = `0.5.2-beta1`；dist 已重建。

**验证**
- 后端 `pytest tests/` 847 passed；node 37/37；files-actions 6/6；a11y 13/13；chat-run-blocks 18/18；hitl-protocol 3/3；tsc；i18n 缺0 重0；`vite build`。

## 0.5.2-alpha.1（D41 单一入口设置：一个入口地址 + 一个 L1 管理员账号 · 2026-11-17）

AgentTeams 已收敛为单一入口（Higress 统一暴露一个地址：`/api` → Controller、`/_matrix` → Matrix、`/v1` → 模型网关，Console 不对外）。设置页从「多套地址 + 多套凭据」收敛为**一个入口地址 + 一个管理员账号**，其余地址由入口派生。

- **设置页三字段**：AgentTeams 入口地址 / 管理员账号（L1）/ 管理员密码；「保存并验证入口」= 保存 + 自动登录 + `GET /api/v1/me` 确认 L1；「测试连接」可用草稿值直接验证（不落盘）
- **后端 config 收敛**：新增 `entry_url`（`config_schema`: single/legacy）；入口存在时派生 `controller_urls`/`matrix_homeservers` 为同一 origin（Controller=`/api/v1`、Matrix=`/_matrix`），旧多地址字段保留读取、不硬删；旧配置迁移写回新字段并记 `legacy_migrated`（清空入口 = 回退旧形态）
- **单账号自动会话**：管理员账密即 Matrix 账号（L1），保存后自动 `POST /_matrix/client/v3/login` 换 token 并落盘 `matrix.*`（脱敏，永不回前端），Controller 管理面/聊天/通知直接可用；旧 controller_token / console_session 仍作为高级兼容配置生效
- **前端**：旧多地址/凭据配置收进「高级 / 兼容配置」折叠区（默认收起，字段与保存逻辑保留）；单入口草稿校验（URL/必填/账号密码）纯函数化并加 node 单测
- **测试**：后端新增 `tests/test_single_entry_config.py`（归一/迁移/派生/redact/PUT 校验/自动登录/controller_auth 与 attention 经入口地址）与 `tests/test_entry_auth.py`（登录/me/L1 判定/token 复用/落盘）；前端 `tsc --noEmit` + `vite build` + `node --test tests/entryDraft.test.mts`

## 0.5.1（首个正式版：聊天对齐收口 · 模型成对写入 · 发版前审计清理 · 2026-11-17）

首个正式版，脱离 `0.5.0-beta` 线：内容 = `0.5.0-beta.17.2`–`17.6` 聊天线 + 模型 provider/model 成对写入强制执行 + 发版前全量审计清理。逐版明细见下方各 `beta.17.x` 条目，发布说明见 `方案与设计/工作台插件/release/RELEASE-v0.5.1.md`。

**聊天渲染（对齐 dashboard）**
- turn 级单头 + 过程前置 + tool 分组 + 思考折叠（17.2–17.4）：思考段为可折叠子项（BrainIcon +「思考」行，点开看全文、默认折叠，交互与工具调用行一致）；父条头「执行过程 · 思考 X 次 · 工具 X 次」（思考/工具各自计数段，时长挂工具段尾）
- 过程条父头窄宽自动换行（17.5）：计数段整体折行（段内不断行、点号随段），chevron 保持末行右端
- 渲染源优先 `formatted_body`：`mdPlain.htmlToPlainText`（dashboard 1:1 移植：`<br>`→软换行、`</li>`→行、表格→GFM、`pre`→fence、表格单元格内 `br` 支持）；`MdText` 有 `formattedBody` 时走转换文本、否则回退纯文本 body —— 修复 HTML 软换行丢失（三方审计 P2-1）
- run-ending 三哨兵（已处理/已取消/处理异常）渲染收尾条（兼容生产 `m.notice`）；typing 指示三态；刻度 M/D 日期；窄宽房间名省略
- 已读回执：开房首屏 `m.read` + `m.fully_read` 双写（去重 ref）→ 列表角标即时清零；轮询新消息补发回执（P3-2）

**聊天页换房隔离（per-room 重构，17.6）**
- `key={room_id}` remount：换房整树重建（贴底/锚定/话题/窗口/fileRefs 随房重建），开群即置底、话题面板不跨房残留（draft 已有 per-room localStorage，无回归）
- 换房消息切换 `useEffect` → `useLayoutEffect`：新房消息 paint 前落地，消灭「新房头 + 旧房消息」陈旧帧
- `useStickToBottom` 换房首观察保护（`skipPrependOnce`）：换房后首条 firstId 观察按新房处理，防旧房 firstId 残留误判前插
- 线程状态 room-scoped：`THREAD_STATE_KEY` 加 room_id 维度，仅同房恢复 thread（旧格式无 room_id 不恢复 thread，width 照旧）；面板卸载清报（`onThreadPanelLayout(false, 0)`）
- 窗口棘轮按房打标 `scopedMinWindowTops(messagesRoomId, roomId, value)`：父侧 `messagesRoomId` 随切房 effect 落地后才视为有效值，防 remount 首渲染读到旧房 `minWindowTops` 被单向棘轮（`if m > windowLimit`）永久抬高新房渲染窗
- 删除冗余换房重置 effect：逐项重置值核对与初值一致（remount 即初值，reset 恒 no-op）

**模型（provider 成对写入强制执行）**
- provider 无条件跟随模型归属：模型可反查 configured alias 归属即跟随（删旧 `if (auto && !prov)` / `!p && m` 保护）；不可反查（local/builtin/留空）不动当前 provider
- 失配禁保存覆盖全部写路径：StandaloneWorkerModels / ModelEditModal / doCreateWorker / doCfg（批量整批不发）/ doSaveTeam（判据 = merge 后有效 pair，仅本轮实际写 model/provider 的行参与，只改 SOUL 或未触碰的存量失配行不误伤）
- 失配文案统一「不可保存：请调整 Provider 或重新选择模型」（zh/en 登记）；新增 16 条回归测试；顺手修 `m1-model-entries` 存量坏测试（C1a-2 换 ModelPicker 后断言未更新，main 上亦崩）

**死代码清理（879 行）**
- 删 `CrdListTables`(255) / `SpawnTreeCard`(416，WorkerDetailPane 已改 WorkerChatsModal) / `WorkerResourcePanel`(208)；`legacy-migrate` 保留「新详情不引用 SpawnTreeCard」文本守卫、`spawn-messages` 精简 SpawnMessages 断言；`a11yStatic` 为功能性静态门保留

**i18n 归零**
- 补 8 缺键：Temperature/Phase/Version/Image/State/Runtime 中文补齐（原回退显示英文），「L3 · Worker」「API Key（Bearer）」en=zh 原样入表
- 去重 12 键（跨域文件值逐键一致，删冗余定义）→ **缺 0 / 重 0**，DICT=2909

**触控与深浅色**
- Thread「回到最新消息」浮钮改 44×44 命中盒（外层承担 onClick/role/aria-label，视觉圆保持 32）
- 文件页 `--hf-btn-min` fallback 40→44px（format / FileOpsDialogs×3 / TrashDialog×4；变量无 CSS 定义，实际生效值即 fallback）
- theme 新增 `ok`/`fail` 语义 token（light 沿用 `#30a46c`/`#e5484d`，dark 用 `#4ade80`/`#f87171` 提对比）；`RoomChatBubbles` 5 处硬编码状态色清零（双 red/双 green 归一）

**测试**：tsc 0 · canonical 8/8 · i18n 缺 0 重 0（DICT=2909 / 使用 2547）· 聊天专项 10/10 · provider 专项 16/16 · think-fold 16/16 · build 绿（dist `7bf7432d65a4`；`chat-room-isolation` 容器内 esbuild svg loader 限制已注记、宿主 vite 原生支持）· 真机 E2E 通过（置底/话题不跨房复活/HTML 分段/角标即时清/44px/失配拦截）

## 0.5.0-beta.17.6（2026-11-16）

**聊天页换房状态隔离（per-room 隔离重构）**
- key={room_id} remount：换房即整树重建，房内状态（贴底/锚定/话题/窗口/fileRefs 等）随房重建——开群即置底、话题面板不跨房残留（draft 已有 per-room localStorage，无回归）
- 换房消息切换 useEffect → useLayoutEffect：新房消息 paint 前落地，消灭「新房头+旧房消息」陈旧帧
- useStickToBottom 换房首观察保护（skipPrependOnce）：换房后首条 firstId 观察按新房首条处理，防旧房 firstId 残留误判前插（误判前插 + 窗口棘轮扩窗把用户打离底部 = 「开群跳到中间」链路一环）
- 线程状态 room-scoped：THREAD_STATE_KEY 加 room_id 维度，仅同 room 恢复 thread（旧格式无 room_id 不恢复 thread，width 照旧恢复）；话题面板卸载清报（onThreadPanelLayout(false, 0)，父侧分栏宽不再算错）
- 删除冗余换房重置 effect：逐项重置值核对与初值一致（remount 即初值，reset 恒 no-op）

## 0.5.0-beta.17.5（2026-11-16）

**聊天页过程条**
- 父头窄宽自动换行：计数段整体折行（段内不断行、点号随段），chevron 保持末行右端

## 0.5.0-beta.17.4（2026-11-16）

**聊天页过程条**
- 父条头改「执行过程 · 思考 X 次 · 工具 X 次」（思考/工具各自计数段，时长仍挂工具段尾；i18n 同步，旧 3 键删除）

## 0.5.0-beta.17.3（2026-11-16）

**聊天页过程条**
- 思考段逐段改为可折叠子项（BrainIcon +「思考」行，点开看全文，默认折叠；与工具调用行交互一致；父条/子项状态语义不变）

## 0.5.0-beta.17.2（2026-11-16）

**聊天页对齐收尾（chat-parity-finish，11 commits）**
- formatted_body 软换行全数据链（SSE 全量 body + fetch 映射 + MdText/formatted 渲染链）
- 围栏表格渲染；run-ending 三哨兵（已处理/已取消/处理异常）渲染收尾条（兼容生产 m.notice）
- typing 指示三态；刻度 M/D 日期；窄宽房间名省略
- mdPlain：修复表格/代码块/列表三退化，表格单元格内 br 支持
- i18n：移除 chat 域「任务已取消」重复键（权威定义在 workflow 域）

**a11y**
- FilesSection 树/列表两个视图根容器按内置机制豁免（空白点击仅清选中/高亮，非交互控件，与 grid 视图先例一致）

**测试**：tsc 0 · a11y 13/13 · build 0

## 0.5.0-beta.17（2026-11-08）

Beta.17 汇总见 `方案与设计/工作台插件/release/RELEASE-v0.5.0-beta.17.md`。本版覆盖 beta.16 之后的工作台文件/聊天/团队设置/千锻/CodingCLI/管理/同步变化。

**验证**：pytest 738 · tsc 0 · build 0。

## 0.5.0-beta.16.144（敏扫收口 · 2026-11-08）

**安全**
- 清理源码注释中剩余的真实内网示例地址（`httpUrl.ts`），统一为 `192.168.x.x` 占位；发布物零内网 IP/凭据。

**测试**：tsc 0 · build 0；pytest 738（16.142 基线）。

## 0.5.0-beta.16.143（敏扫/文档收口 · 2026-11-08）

**安全/文档**
- 敏感扫描：移除源码注释中的真实内网示例地址，改为 `192.168.x.x` 占位；发布物无内网 IP/凭据。
- README 当前线更新为 `release/16.69`（16.142→16.143），beta.17 release notes 进入 DRAFT 待验收。

**测试**：pytest 738 · tsc 0 · build 0。

## 0.5.0-beta.16.142（CodingCLI 语音模型 · 2026-11-08）

**新增**
- QwenCode 设置增加独立「语音（Voice）」分组，暴露顶层 `voiceModel`：
  - 留空使用 CLI 默认，从未设置过不写盘；清空会删除该键；
  - 仅 QwenCode 显示，opencode/qoder 无该字段则不出现；
  - 说明行标明「QwenCode 语音/转写模型」，与 vision/image 分区区分。

**测试**：pytest 738 passed · tsc 0 · build 0。

## 0.5.0-beta.16.141（文件全局搜索 · 2026-11-08）

**新增**
- 文件管理工具条增加全局搜索：跨目录匹配名称或完整路径，大小写不敏感；至少 2 字符触发，250ms 去抖。
- 结果排序：名称前缀 > 名称包含 > 路径包含；同组目录优先、名称升序（numeric/中文）。
- 首屏最多拉取 1000 条递归列表，支持 nextKey 加载更多；最多展示 200 条并提示继续输入缩小范围。
- 结果行显示名称/相对路径/大小/修改时间与操作；点目录进入、点文件选中详情；Esc 清空。
- 端点不可用（404/403/501）降级为「全局搜索不可用」，当前目录过滤不受影响。

**测试**：tsc 0 · build 0。

## 0.5.0-beta.16.140（文件详情卡圆角 · 2026-11-08）

**样式**
- 选中文件详情、回收站详情、详情空态统一为圆角卡片（10px、border、cardBg、内边距 10），不再裸底贴边。
- 深色/浅色 token 适配；文件页三视图与详情栏内部布局不变。

**测试**：tsc 0 · build 0。

## 0.5.0-beta.16.139（集群页控制器卡 · 2026-11-08）

**新增**
- 集群页顶部「控制器」卡：`GET /api/v1/status` 显示 Worker/Team/Human 计数与部署模式，`GET /api/v1/version` 显示 Controller 版本；60s 缓存，无轮询。
- 401/403 → 整卡隐藏；单端点失败只让对应格显示「—」；`dev` 版本标注「镜像未注入版本」。

**测试**：tsc 0 · build 0。

## 0.5.0-beta.16.138（文件树高亮修复 · 2026-11-08）

**修复**
- 树视图 `focusIndex` 初值改为 -1：刚进入文件页不再默认高亮第一行。
- 文件夹点击后的高亮可取消：点页面/工具栏/面包屑/树内空白、点文件行、按 Esc 都会清 `selectedDir`、键盘焦点与上传目标；上传目标回当前目录。
- 空白点击提升到页面根容器，详情栏（aside）内点击不误清。

**测试**：tsc 0 · build 0。

## 0.5.0-beta.16.137（文件页收口 · 团队设置 UI · 模块更新/桥安装 · 2026-11-08）

**文件管理**
- 详情栏独立成层：不透明背景、sticky、独立滚动、`z-index/isolation`；split 门槛提高到 1320，详情 380，空间不足自动降级 Drawer/Sheet，列表操作不再画进详情栏。
- 列表按**实测列宽**分档：≥900 全列、700–899 隐藏类型/修改、<700 操作收「更多」菜单；表头与行共用同一轨道，操作列不再落入隐式列。
- 默认不显示复选框；Ctrl/Cmd、Shift 或工具栏「多选」才进入多选；无修饰点击只设焦点；空白点击/Esc 清焦点与选择。
- 文件树与路径选择器共享 `TreeRowShell`/`treeModel`；配额弹窗统一 `QuotaEditDialog`（MB/GB 十进制）；`workspacePathPicker` 纯逻辑文件改名，修大小写重名。

**团队设置**
- 基本信息 / LLM 调优 / 团队成员 / 团队技能四个可折叠分区；团队技能默认收起；成员区带人数徽标。
- 保存/改模型/设置模型/添加 Worker/删除等按钮 ≥44–48px + SVG；窄屏单列、全宽 Modal、批量模型自动单列。

**千锻 / CodingCLI**
- 模块更新不再逐版本渲染按钮：可更新/已是最新/版本不一致状态 + 版本下拉（默认最新）+ 单个安装/更新按钮。
- CodingCLI → QwenCode 卡新增「QwenPaw × QwenCode 桥」安装/更新栏：stable/beta/alpha 三频道、版本下拉、单按钮；仅 QwenPaw 运行时显示。

**管理页**
- 迁入 spawn 子会话树/消息、Worker/Manager 私聊、Manager 容器日志；删除旧 `WorkerManageTree/Tables`。

**测试**：tsc 0 · build 0；文件页 node 测试 files-v3-3 12/12、files-layout 9/9；vitest 容器无 CLI 未跑。

# 更新日志 Changelog

本文件记录 agentteams-qwenpaw-workbench 的各版本变更（公开 release 条目）。
English version: [CHANGELOG-en.md](CHANGELOG-en.md)

## 0.5.0-beta.16.135（turn 级聊天渲染 · 2026-11-07）

**变更**
- 一个 worker turn 只渲染一次头像/名字/时间（`TurnHeader`），顺序改为 **header → 过程折叠条 → 最终回答**；过程不再排在答案之后。
- `ProcessCollapseBar` 增加 `active`：进行中自动展开并显示「思考中…/进行中」，结束后自动折叠（用户手动展开过则不强制）。
- 同发送者续行改为 **5 分钟 + 同日 + 同消息族**；同 sender 间隔 **>10 分钟**或跨天断 turn。
- 审批/确认卡保持独立 tile，不折进过程；任务事件卡仍按 ts 交错。
- `RoomChatTurnParts.tsx` 抽出 TurnHeader/日期分隔/未读线，与消息组首行共用同一实现。

**测试**：pytest 738 · vitest 394 · `tsc` 0 · build 0。

## 0.5.0-beta.16.134（思考折叠/文件二批/检查点卡/同步触发 · 2026-11-07）

**新增**
- 聊天：`m.notice` / `Thinking:` 推理消息不再渲染成大段斜体正文；按 turn 收集并入过程折叠条（`🧠 思考过程 · 🔧 N 次工具调用 · X.Xs`），展开先思考后调用，原始 notice 行不出现。
- 文件：重命名/移动（读→写新路径→旧路径进回收站，失败回滚）、配额编辑（**MB/GB 十进制**，1000 进制，留空=不限、0=零）、文本在线编辑（≤1MiB，If-Match，412 冲突选择重载/覆盖）。
- 管理：检查点卡迁入 Worker 详情（懒加载四态：加载/不支持/不可用/空/有数据，只读）。
- 同步：宿主 `watchfiles` 监听 `files/**`（2s 去抖）、Agent 回合结束触发、关机 ≤10s 小文件 flush、`sync_paused` 暂停开关（API+UI），优先级 手动>agent_stop>watch>定时。

**测试**：pytest 738 · vitest 373 · `tsc` 0 · build 0。

## 0.5.0-beta.16.133（聊天 DB/文件 DnD/媒体灯箱/同步背压/管理灯/Tracing/语音 · 2026-11-07）

**新增**
- 聊天记录改 SQLite `cache/chat.db`（WAL，永久保留，JSON 首启迁移；全局 2 GiB LRU）；「加载原消息」context 全量入库，二次零网络。
- 应用内媒体灯箱：缩放/拖拽/切图/下载，图片画廊成组；视频/音频原生播放；附件卡统一。
- 文件：拖拽上传（目录递归）、文件详情抽屉、回收站搜索排序。
- 同步：弱网重试退避（±20% jitter，429/5xx）+ 单轮 30s/200 文件预算 + >8MiB 延后。
- 管理页恢复会话指示灯（团队行 leader / 独立 Worker / 详情头）。
- Worker「打开 Tracing」跳转（配置 `dashboard_url`，无参数拼接；无协议默认 http）。
- 语音输入：Web Speech API，零依赖；不支持则隐藏；interim 不提交、final 追加、不自动发送。

**修复**
- `clampPan` -0 归一；聊天写库失败不污染内存窗口（失败静默且可重试）。

**测试**：pytest 728 · vitest 314 · `tsc` 0 · build 0。

## 0.5.0-beta.16.132（mark-read 422 修复 · 2026-11-07）

**修复**
- `POST /matrix/mark-read` 正常 JSON body 被 422 `loc:["query","req"]`：`MarkReadRequest` 定义在 `build_matrix_router()` 函数内，模块 `from __future__ import annotations` 让 FastAPI 用模块 globals 解析注解时找不到局部类，把 `req` 当成必填 query 参数。类移到模块级；新增 TestClient 回归（body 200/401，不得 422）。
- 同时保留 16.131 的 `Content-Type: application/json` 默认（其他 POST 少头时不再 422）。

**测试**：pytest 681 · vitest 222 · build 0。

## 0.5.0-beta.16.130（#1544/#1545 适配 · 2026-11-07）

**新增/适配**
- 前端文件读取带 `If-None-Match`：304 命中本地 ETag 缓存（LRU 50，无 ETag 不缓存），重复预览不再整份重下。
- 同步引擎 manifest 条件 GET：200 缓存原文 + ETag 到 `.sync/manifest.cache.json`，304 直接复用；缓存缺失/损坏回退全量。
- 文件下载：有远端 etag 时 304 跳过；`.part` 存在时 `Range`+`If-Range` 断点续传（206 追加、200/416 重下），完成后校验 ETag（不一致丢弃）。
- 本地文件缺失但远端未变时从远端恢复（不再因 state etag 相同而跳过）。
- sync/status 调用不变（形状仍五字段，适配 #1545 元数据实现）。

**测试**：pytest 680 · vitest 219 · `tsc` 0 · build 0。

## 0.5.0-beta.16.129（双地址空槽修复 · 2026-11-07）

**修复**
- 只填外网地址时不再被回填到内网：`merge_address_entries` 保留前导空槽占位（`["", "https://wan"]`），尾部空槽压缩；只填内网仍是 `["https://lan"]`，两空为 `[]`。
- 凭据按槽位继承不变（`***` 占位仍取旧秘密），位置不迁移。

**测试**：pytest 672 · vitest 213 · build 0。

## 0.5.0-beta.16.127（地址协议识别 · 2026-11-07）

**修复**
- 设置里填 `host:port`（省略 `https://`）不再被强制补 `http://`：前端原样提交，后端在保存/测试/导入时 **HTTPS 优先**探测，失败回退 HTTP；两者都不通按 HTTPS 保存并提示（安全默认，绝不静默 http）。
- `/config/test` 返回解析后的地址与 `resolved_from`；保存响应带 `warnings`（`scheme_unresolved`），地址框回显最终协议。
- 显式 `http://` / `https://` 一律不覆盖（不升级、不降级）。

**依据**：浏览器地址栏 HTTPS-first（Chrome/Edge/Firefox）、curl `--proto-default https`、nginx 对 TLS 端口收明文返回 400；探测结果按 host:port 缓存 10 分钟。

**测试**：pytest 9（新增协议解析）+ vitest 213 + `tsc` 0 + build 0。

## 0.5.0-beta.16.126（R4 静态 a11y 门 · 2026-11-07）

**新增**
- `lib/a11yStatic.ts`：静态无障碍门——图标按钮必须有 `aria-label`/可读文本、可点 `div` 必须有 role/tabIndex/键盘处理、表单控件必须有 label/aria-label、图片必须有 alt、对比度白名单；`tests/a11y-static.vitest.test.ts` 覆盖 13 条规则，违规直接失败。
- 关键页修复：工作流看板（BoardView / blocks / panels）、文件区（FilesSection）、Worker 详情（WorkerDetailPane）、同步设置弹窗补 aria-label / 键盘可达性。

**测试**：vitest 211 passed · `tsc --noEmit` 0 · `npm run build` 0。

## 0.5.0-beta.16.125（修复模块更新崩溃 · 2026-11-07）

**修复**
- 点开「模块更新」报 `TypeError: ...find is not a function`：上游 `channels.json` 的 `modules` 与每个模块的 `versions` 都是**对象 map**（key=模块名/版本号），插件误按数组消费。
- `api/domains/modules.ts` 新增 `normalizeIndexResponse()`：`getIndex()` 出口统一把两种形态规范化成数组；版本条目从对象 map 还原并保留 artifacts/requires/commit 等字段，且按「优先 zip」补齐 `artifact/sha256`，避免版本按钮全禁用。
- `moduleEntryVersions()` 增加对象 map 兜底；新增真实 beta 形状的回归测试（对象 modules + 对象 versions + bundle pluginId）。

**测试**：vitest 198 passed · `tsc --noEmit` 0 · `npm run build` 0。

## 0.5.0-beta.16.124（千锻工作台重构 · 2026-11-07）

**变更**
- 团队管理 → 团队拓扑的「千锻」入口改为整卡按钮：单个 `<button>`（minHeight 56、hover/focus-visible/disabled、右侧 ›），不再有内嵌「打开千锻注入」小按钮。
- 千锻弹窗改为四个 tab：注入 / 自定义团队 / 模块更新 / 注入历史；每 tab 独立滚动（66vh），弹窗宽 960。
- 模块更新从设置页搬入弹窗：`ModuleUpdatesBody({ defaultTeam, autoLoad })`，团队面默认当前团队，三平面（团队 / manager / worker）全保留；设置页不再挂载。
- 删除无挂载的 `CrdManage.tsx` 与 `ModuleUpdatesPanel` 转发壳；CRD 建队折叠区与行操作保持不变。

**测试**：vitest 195 passed · `tsc --noEmit` 0 · `npm run build` 0。

## 0.5.0-beta.16.123（2026-11-07 · 上传队列 / 树视图批量）

**新增**
- 文件上传队列：并发 3，逐文件进度、取消、重试，失败条目聚合展示；关闭面板不中断在跑上传。
- 树视图批量选择：勾选目录联动其子项（含折叠），批量删除/下载复用 16.120 的批量通道与确认弹窗。

**测试**：vitest 187 passed · `tsc --noEmit` 0 · `npm run build` 0。

## 0.5.0-beta.16.122（2026-11-07 · 团队切换 / 任务备注 / 移动快捷条）

**新增**
- 聊天页顶部团队切换（`ChatSwitcher`）：房间/团队下拉，localStorage 记住上次选择，窄屏自动折叠；无团队时隐藏。
- 任务备注入口（`metaEntry`）：看板任务行与项目标题共用 `MetaEditorModal`，走 #1540 GET 原文+ETag → PUT `If-Match`；控制器未升级（405）时入口自动隐藏。
- 移动端快捷条（`MobileQuickBar`）：≤600px 底部 4 项（文件 / 工作流 / 消息 / 设置），触控目标 44px，含 safe-area 内边距，桌面隐藏。

**说明**
- 16.82–16.121 的逐版变更见 `方案与设计/AgentTeams/下版本1.2.6-1.2.7/12-接入清单/工作台接入清单-20261107.md` §8 版本表（含模型统一选择、文件三视图与排序、批量操作、⌘K 面板、同步范围/增量/冲突、RBAC gating、模型授权错误分类等）；本文件自本节起恢复逐版记录。
- 测试：vitest 171 passed；`tsc --noEmit` 0；`npm run build` 0。

## 0.5.0-beta.16.81（2026-11-07 · 资源卡顺序对齐）

**改进**
- Worker 详情资源卡按 QwenPaw Agent 页顺序排列：运行配置 → MCP → 工具 → 技能 → 频道 → 审批模式 → Coding CLI → 环境变量 → LLM 调优 → Worker 插件 → 运行时升级；
- 非 QwenPaw 运行时，MCP / 工具 / 技能 / 频道 / 审批模式 的说明改为「该运行时的配置面（surface 驱动）」，与实际数据来源一致。

## 0.5.0-beta.16.80（2026-11-07 · 模型授权保存 400 修复）

**修复**
- 保存人员模型授权报 `400 invalid JSON: cannot unmarshal object into ... codingCli of type []v1beta1.ModelAccessCli`：CRD 的 `codingCli` 是**数组**（`{cli, entries, inherit}`），此前按 map 发送。现在写面转数组、读面归一成 map，编辑器内部不变；
- 「添加 CLI」不再生成 `qwen-code-2`：直接取固定三种里第一个没选的（qwen-code / opencode / qoder），三个都加过后按钮禁用。

## 0.5.0-beta.16.79（2026-11-07 · 配置与授权交互修正）

**修复**
- **模型授权 Provider 又被清空**：同步按「内容」比较而不是数组引用（父组件每次渲染都新建数组）；未选 Provider 时模型框禁用；
- **Coding CLI 改为选择框**：Qwen Code / OpenCode / Qoder 三项（已加的不重复出现），不再手填名字；
- **按分组归位**：`approval.* / mcp.* / channels.* / skills.* / tools.*` 这类嵌在 config face 里的分组字段，归到对应能力卡，运行配置不再重复显示；
- **开关宽度**：布尔字段不再被网格拉满整行，保持开关自身宽度。

## 0.5.0-beta.16.78（2026-11-07 · 配置按 face 分组修正）

**修复**
- **模型授权 Provider 选不上**：选择态改为组件自持（不再从已提交的成对值反推）；未选 Provider 时模型框禁用；
- **face 内的分组接上**：surface 字段自带 group（OpenClaw 125 组 / Hermes 182 组，如 `gateway.auth`、`agent.agent_cache`），现在作为该 face 内的分节显示，不再把不同 face 的字段混成一张表、也不再与能力卡重复；
- **LLM 调优卡仅 QwenPaw**：OpenClaw / Hermes 的重试/超时字段在各自 face（models / gateway / agent）里，由运行配置渲染。

**改进**
- 运行配置的 tab 带图标（与能力卡同一套图标语义）。

## 0.5.0-beta.16.77（2026-11-07 · 模型授权改为多选）

**改进**
- 人员详情「模型授权」不再逐行「添加行」：改为**先选 Provider（多选、可搜索）→ 再选模型（多选、可搜索）**；
- 模型候选按所选 Provider 过滤（用网关 alias 归属判定）；无归属信息时回退为完整候选，不隐藏选项；
- 已存在的授权回显为两个多选框的选中值；只读态显示为标签行，不再是禁用的输入框；
- 空选择 = 不授权（fail-closed）提示保留。

## 0.5.0-beta.16.76（2026-11-07 · 文件树视图）

**改进**
- 文件页新增**列表 / 树**视图切换（工具条左侧，选择记在 `manage.filesView`，跨会话保留）；
- 树视图：目录行 chevron 展开/收起、按层级缩进、**展开时按需加载子目录**（失败可就地重试）、行内下载/删除沿用原操作；
- 键盘：↑↓ 移动焦点、→ 仅对目录展开、Enter 选中/展开，行高保持触控 ≥44px；
- 详情栏不变——树只在列表槽内替换，任何宽度下详情仍只渲染一处。

## 0.5.0-beta.16.75（2026-11-07 · OpenClaw/Hermes 配置拆成能力卡）

**改进**
- OpenClaw / Hermes 的配置面按 face 拆到与 QwenPaw 相同的能力卡：**MCP / 工具 / 技能 / 频道 / 审批模式** 各自一张卡，运行配置只剩 config 类 face，并按 face 用 tab 分区；
- 能力卡对非 QwenPaw 运行时由 surface 驱动（没有对应 face 时显示「该运行时没有这部分配置面」），QwenPaw 仍走原面板；
- 运行配置弹窗宽度 720 → 960，弹窗体不再出现横向滚动条（长字段名收缩，tab 条超出时自己滚动）；
- face 标题走 i18n（网关 / 模型 / Agent / 会话 / 自动化 / 浏览器 / 可观测 / 界面 / 工作区 等 11 个新键）。

## 0.5.0-beta.16.74（2026-11-07 · 配置页按 QwenPaw 结构重排 + i18n）

**改进**
- **运行配置用 tab 分区**：reactAgent / Agent Loop / LLM 重试 / LLM 限流 / 上下文 / 记忆 / 嵌入模型 / 工具执行级别，与 QwenPaw 控制台一致；
- **其余能力各自卡片**：MCP / 工具 / 技能 / ACP / 检查点 / 其他 各一张卡，不再混在一张长表里；
- 搜索、显示高级、已改计数、重置统一放在顶部工具行，作用于 tabs 与卡片；
- 分区标题全部走 i18n 字典（新增 10 个键），不再写死中英混排。

**修复**
- 控制器缺少 `ModelAccessTable` CRD 时 `/model-access-tables` 返回 500「no matches for kind」，此前会当错误弹出；现在按「不支持」降级为空态。

## 0.5.0-beta.16.73（2026-11-07 · 运行时配置分组）

**改进**
- 运行时配置从一张平铺长表改为**分组面板**：按 `Config / MCP / Tools / Skills / ACP / Checkpoints / 其他` 分段，`Config` 段内按 reactAgent、agentLoop、llmRetry、llmRateLimiter、context、memory、embeddingModel、toolExecutionLevel 排序；
- 面板自带**段内搜索**、**显示高级**开关、**已改 N 项**提示与**重置**；窄屏（≤720px）段列表折叠为下拉；
- 字段渲染复用既有 `CfgRow` / `SchemaField`，行为与之前一致；保存、回滚、重启、错误提示均未改动。

## 0.5.0-beta.16.72（2026-11-07 · 回收站弹窗 · 刷新语义统一 · 列表去重）

**改进**
- **回收站改成弹窗**：工具条「回收站」按钮（带条目数徽标）打开，不再与主列表争同屏；内含搜索、按删除时间排序、全部恢复、逐条恢复/彻底删除（二次确认）、同名冲突 409 的「覆盖恢复」；窄屏 ≤720px 自动切卡片式。
- **删除后可撤销**：软删成功出现 8 秒撤销条，点一下就恢复，不必打开回收站。
- **列表去重**：四栏宽度下文件页只渲染一份列表（原来左列紧凑列表 + 中列完整列表重复），右栏空态也不再重复放一个上传按钮。
- **刷新语义统一**：工具条刷新、错误重试、各动作后的刷新都走同一个 `reload()`（强制取数、in-flight 去重、落地后补跑被合并的那次），子目录也参与 30 秒轮询，窗口重新获得焦点时静默刷新一次。
- **更新时间列自适应**：控制器不返回 `updatedAt` 时整列不再显示一排「—」。

## 0.5.0-beta.16.71（2026-11-07 · 回收站独立页 / 同步设置弹窗）

**改进**
- **回收站独立成页**：不再与主列表共用 tab 与列头；单独面板展示「原路径 / 大小 / 删除时间 / 操作（恢复、彻底删除）」，视图切换移到标题行。
- **同步设置改弹窗**：页面内的同步状态长条移除，改为工具条「同步设置」按钮打开弹窗——包含同步状态（条目/墓碑/代数/最后写入者）、立即同步、导出清单原文、镜像目录位置说明；控制器未提供清单接口时在弹窗内说明原因。

## 0.5.0-beta.16.70（2026-11-07 · 选择性同步 / 本地取消同步 / 进度）

**新增**
- **同步范围**：`.sync/config.json` 支持 `include`/`exclude`（glob `*` 单层、`**` 多层，默认 `files/**`），并提供 `GET/PUT /agentteams-proxy/sync/config`（路径必须以 `files/` 开头，禁 `..`/空段）。
- **取消同步（只影响本地）**：`POST /agentteams-proxy/sync/unsync` 先取远端证据（有 etag 用 etag，否则按 size），**证据不足直接拒绝**（`remote_missing`），成功仅删除本地镜像——端点内**零 DELETE 调用**，云端文件不受影响。
- **进度快照**：`GET /agentteams-proxy/sync/progress` 返回 `state/files/bytes/speed(5s EMA)/eta/currentPath/queued/failed`，供 UI 显示进度与速度。

## 0.5.0-beta.16.69（2026-11-07 · 文件页布局/动作/删除 · 工作区同步引擎）

**改进**
- **文件页布局**：详情面板全页**只渲染一次**，横屏不再出现重复侧栏；按宽度切换 **≥1200 分栏 / 768–1199 抽屉 / <768 全屏 Sheet**；未选中时右栏显示空态（含上传入口），不再空白。
- **动作与触控**：上传入口统一为一个处理函数与一个文件选择器（工具条/空态/拖拽一致）；行高与按钮达到触控尺寸（44/40，粗指针再放大）；详情内嵌 **FilePreview**（图片/Markdown/表格/文本），不再只有元信息。
- **删除确认**：列表与详情共用同一确认框；勾选「移入回收站」默认可恢复，不勾选则软删后立即彻底删除；**不做前端角色门**；目录行禁用删除（服务端不支持）。

**新增**
- **工作区同步引擎（后端）**：清单代数比对 → 增量下载/上传 → 条件写回清单（`If-Match`，412 下一轮重来）；冲突保留 `*.conflict-<时间戳>`；单写锁 + 退避；控制器无清单接口时只探测一次并标记为未启用。
- 同步镜像落在 **`<工作区>/.qwenpaw/agentteams/`**（随 QwenPaw 备份持久化，且不进入 checkpoint 快照）。

## 0.5.0-beta.16.68（2026-11-07 · 预签名不可用时自动直传）

**修复**
- 旧控制器对 `POST …/files/{path}?presign=1` 返回 **405**（无该路由），而前端只把 500/501 当作「预签名不可用」，导致**上传直接失败**。现在统一由 `shouldFallbackToDirect(status)` 判定：**404/405 与 5xx 回落直传**；`401/403/409/412/413` 不回落（权限/业务限制，回落只会重复报错）。上传与下载共用同一判定。

## 0.5.0-beta.16.67（2026-11-07 · 文件页去重 / 工作区访问）

**改进**
- **文件管理页去重与排版**：删掉重复三次的「我的文件」（页标题/视图切换/面包屑根段）——面包屑只在进入目录后渲染；上传、新建、配额收敛到**唯一一条工具栏**；列表补齐 **更新时间**（回收站显示删除时间）列，目录大小显示 `—`；整行可点进入/选中，行内按钮不再误触；**同步状态卡**只在存在清单时以单行显示（条目·墓碑·代数 + 导出/复制），无清单/未授权时不再占版面。
- **人员「工作区访问」**（#1502 管理员面）：按成员关系继承默认权限，`grants` 只能提权（read / readwrite）、`restrictions` 只能降权（none / read），同路径以 restriction 为准；路径限定 `files/` 下，禁 `..`/绝对路径/顶层保留目录，glob 仅 `*` 与 `**`；保存前按控制器同一套规则校验，保存后**回读校验**——旧控制器静默丢弃未知字段时明确提示「保存未生效」。

**修复**
- 无（16.66 的目录导航/301/超时修复继续保持）

## 0.5.0-beta.16.66（2026-11-06 · 人员文件区 / 模型授权 / 模块更新）

**新增**
- **人员文件区接入新控制器能力**（#1518 / #1519 / #1501 / #1499）：
  - 列表条目带 **size / etag**，支持**递归平铺 + 游标分页**（有下一页才显示「加载更多」）。
  - 上传改**预签名直传 + commit 记账**：大文件字节不再经过控制器；文件超过 `maxBytes` 前端直接拦截；`commit` 409/413 明确提示「需重新上传」。预签名不可用（老控制器）时**自动回落**原有直传。
  - 大文件下载走**预签名短链**，过期自动重取。
  - **同步状态卡**：显示清单代数 / 最后写入者 / 条目与墓碑数；文件数与清单条数不一致时提示「清单由本地同步客户端维护」；可导出清单原文；未授予 `file_sync` 时给出提示。浏览器端**不解析清单条目、不写清单**（服务端只存不合并）。
- **人员详情「模型授权」区**（#1513 管理员面）：role + CodingCLI 两轴；`(provider, model)` **成对**填写；spawn/CLI 支持 **inherit**；可引用共享模型表（只读抽屉预览）；保存前提示「未填 = 未授权（fail-closed）」；`PUT` 不可用时自动降级 `PATCH` merge-patch。
- **设置 → 模块更新**（#1526）：团队面 / Manager 面 / Worker 面三块；可选择 GitHub / GitCode 源、`alpha|beta|stable` 通道与**自有 Fork**；支持**升级与降级**（二次确认并提示 requires 差异）；团队面显示滚动进度与 `consistent` 徽标；错误按 409/502/404/400/503 分别提示；控制器不支持时显示「不支持」而非报错。

**修复**
- 文件区「上级目录」路径拼接：`join("")` → `join("/")`（此前会跳到不存在的目录，表现为打开文件夹失败/反复进出）。
- 文件列表请求跟随 **301**（根目录尾斜杠重定向），修复老控制器上打开文件页即报错。
- connector：控制器**文件读写**超时 30s → **120s**，并接入 catch-all 代理（文件类 read 6s → 120s）——修复约 250KB 上传必现的 502「响应超时」。

## 0.5.0-beta.16.65（2026-11-06 · 模型授权（Model Access）接入 + hermes 运行时配置面）

**新增**
- **模型设置接入 Model Access**（#1513）：主模型 / 子代理 / CodingCLI 三个面各显示授权态——`可编辑` / `继承自 X` / `只读` / `未授权` / `BYOK 不支持`；账号未被授予任何模型时整个模型弹窗只读并提示联系管理员。
  - 授予集合按 **(provider, model) 成对**限制：Provider 与模型不能各取各的（交叉组合直接判为不在授权范围）。
  - 继承中的面只读（spawn 继承主模型、CodingCLI 继承 spawn）；模型目录不可用时给出提示。
  - 控制器尚未提供该接口时**自动退回现有行为**（不显示授权 UI）。
- **hermes 运行时配置面**（#1494）：运行时配置卡按运行时显示标题与图标（OpenClaw / Hermes）；当控制器不支持某运行时的配置面时，提示其**实际支持的运行时列表**并可重试（不再是一句泛泛的加载失败）。

**质量**
- 类型检查 0 错误；node 测试 **218 例 / 14 套**；Python 测试 **593 例**。

## 0.5.0-beta.16.64（2026-11-06 · 列表投影回归修复 + 文件区 301/上传修复 + CodingCLI 模型条目 + 团队待办 + 地址免协议）

**修复（用户可见）**
- **模型设置的 Provider 基线**：列表瘦身投影不含 `modelProvider`，此前会导致弹窗基线为空、保存时把已有 Provider 清空（路由被改到默认网关）。现在 Provider 基线从单 Worker 详情读取，且**空 Provider 永不下发**。
- **环境变量面板**：只有在明确「不可编辑」时才隐藏；此前投影缺 `envEditable` 时整段面板消失。
- **文件区**：目录列表恒带尾斜杠（不再触发控制器 301），并对 301/308 做一次安全跟随（写请求保持原方法，不降级为 GET）。
- **控制器代理三处修复**：保留目录路径尾斜杠；把上游 301 的 `Location` 改写为代理内部路径（此前会把浏览器带到宿主上不存在的路径）；**二进制请求体不再被清空**（此前上传文件会存成 0 字节）。

**新增**
- **模型设置新增 CodingCLI 条目**：按 CLI 展示全局模型与 Provider，**先选 Provider 再选模型**，Provider 落到 `model.baseUrl`（qwen-code 用它消歧同 id 的多个 Provider）。
- **创建 Worker / 团队成员表单改为先 Provider 后模型**；「创建并加入团队」改为诚实的「创建 Worker」（此前只创建却提示已加入团队）。
- **后端地址可省略 `http(s)://`**：只填 IP/域名（可带端口），按端口与主机类型自动识别；固定内网/外网模式下组内回落、**不跨组**。
- **通知中心「待处理」页签新增团队视角**（#1503）：可选团队 + 待处理/逾期/已解决/全部；控制器未部署该端点时自动降级为聚合视图并提示；坏项目跳过数可见。

**质量**
- 全仓「刷新/重试」按钮审计（41 个 / 30 文件）：8 处改为穿透缓存（新增统一 `useForceReload`），其余列出清单。
- 清理重复 i18n 键，**类型检查归零**：此后任何 tsc 报错都是真回归。

## 0.5.0-beta.16.63（2026-11-06 · 工作区容量配额设置迁入人员管理）

**变更**
- **容量配额的设置入口移到「人员管理」**：选中人员后，详情里新增「工作区容量配额」——显示已用量与上限（无上限时标注「无限制」），可直接设置（MB）或清除（清除即无限制）。配额按人保存，只有管理员可改；用量在打开该人员时读取一次，不会预取全部人员。
- **文件区不再承担配额设置**：文件区保留用量进度条与「上传 / 新建文件夹」，设置入口移除并提示去「人员管理」中设置。

**门**
- 7 套纯逻辑测试共 109 例通过；类型检查零新增错误；构建通过。

## 0.5.0-beta.16.62（2026-11-06 · 条件复验统一到共享缓存 + 技能目录条件复验）

**重构 / 性能**
- **去掉重复的条件缓存实现**：worker 列表此前自带一套 ETag 存储，与既有的共享请求缓存（TTL + 标签失效 + `If-None-Match` 条件复验 + 旧值复用）能力重叠。本次删除重复实现，列表与技能目录统一走共享缓存——只有一处条件复验逻辑，避免两套语义漂移。
- **技能目录支持条件复验**：技能目录读取带上 `If-None-Match`，内容未变时服务端回 `304`、前端复用本地数据（仍是同一份缓存语义，写入后按既有标签失效）。
- 说明：控制器同样为 `/version`、`/mcp-servers`、`/gateway/ai-routes` 提供稳定 ETag；本插件不直接读取前两者（MCP 走单 Worker 端点），网关路由此前已具备条件复验。

**门**
- 6 套纯逻辑测试共 96 例通过；类型检查零新增错误；构建通过。

## 0.5.0-beta.16.61（2026-11-06 · Worker 列表并行瘦轮询 + 条件复验；重启与主模型热生效）

**性能**
- **Worker 列表改为并行瘦轮询**：同时请求 `fields=spec`（稳定配置）与 `fields=status`（易变状态），spec 走条件复验（`If-None-Match` → 304 时复用本地字节），status 始终取最新。
  - 行按稳定 `name` 合并，**成员关系以 status 为准**（已删除的 Worker 立即从列表消失）；spec 快照缺少新出现的名字时自动重读一次，仍缺则读取合并视图；控制器不支持或拒绝 `fields` 时自动回退完整列表，行为与旧版一致。
  - 条件缓存仅存于内存、上限 64 条，任何写请求前后清空，身份/连接切换时清空；遇到 304 但本地条目已不存在时自动重取，**不会把 304 变成空数据**。

**新功能**
- **Worker / Manager 详情新增「重启」**：确认后停止并重新启动容器（运行中的任务会被中断），完成后刷新状态；运行时配置卡里「需重启才生效」的提示行新增「立即重启」。
- **主模型保存提示按运行时区分**：QwenPaw worker 改主模型后**立即生效**（控制器进程内热应用），其它运行时仍提示需重启后生效。

## 0.5.0-beta.16.60（2026-11-05 · OpenClaw 运行配置面板 + 模型设置先 Provider 后模型 + Worker 列表瘦身）

**新功能**
- **OpenClaw 运行配置面板**：按运行时自身的 surface 声明原生渲染（16 个面 / 609 个字段），面 → 组 → 字段的父子关系直接来自声明，不做跨运行时映射。
  - 控件覆盖 `number / boolean / secret / array / record / object`（secret 不回显：留空即保持原值），`enum` 作为字符串字段的候选属性渲染。
  - **动态条目**：单通配字段按实际条目渲染为子卡（如各 channel 一张卡），支持「添加条目」；双通配复合结构（如 provider 下的模型列表）整段只读并标注。
  - 表单上方新增**字段搜索**与**仅看已修改**开关；敏感字段整体一次写入，不拆子键。
  - 运行配置卡与 Worker 运行时徽标使用 OpenClaw 图标；其他运行时的展示不变。
- **Worker 列表瘦身**：列表请求改用 `fields=spec,status` 投影（稳定配置 + 易变状态），提示词正文、env、skills、MCP 等大字段不再随列表下发；旧版控制器忽略该参数时行为不变。
  - 技能 / 环境变量 / MCP 的编辑入口改为**先读单 Worker 详情再开放编辑**：详情未就绪时只读并给出加载态，失败显示错误与重试，不以列表行兜底；提交时与已加载的现有值合并，避免覆盖丢失。
  - Worker 展开区的技能 / MCP 改为展开时按需加载，列表本身不逐行请求。

**修复 / 一致性**
- **模型设置统一「先 Provider 后模型」**：Worker / Manager 模型配置、未分组 Worker 模型设置、团队配置的批量画笔（Leader 批 / Workers 批）全部改为 Provider 在前、模型在后；模型候选按所选 Provider 过滤；选择网关 alias 仅在 Provider 为空时自动回填，不覆盖已指定的 Provider；模型与 Provider 不属于同一路由时给出提示（不阻止保存）。
- 团队批量画笔改为 **Provider 与模型成对刷写**，保存链在合并语义下同时下发 `modelProvider`（留空=不改）。

## 0.5.0-beta.16.59（2026-11-04 · 千锻 SOUL 注入护栏：幂等 / 冲突确认 / 留底回滚）

**新功能**
- **注入前预检（只读）**：逐目标读现有 SOUL，返回 `empty / same / differs` 三态（含 sha256、来源 provenance、首 80 字摘要），不写任何东西。
- **同内容真幂等**：与新 SOUL sha256 相同 → 跳过 PUT（不再触发 reconcile、不覆盖手工改动），结果标「无变化（已跳过）」。
- **冲突必须确认**：现有内容不同 → 后端 `409 soul_conflict`（带逐项冲突详情）；UI 弹确认框列出 Worker / 现有来源（千锻 build 或手工）/ 长度 / 摘要，确认后带 `overwrite=true` 再注入。
- **覆盖留底 + 一键回滚**：覆盖前把旧 SOUL 存进插件侧留底（每 worker 保 3 条）；结果表每行带「回滚」，把该 Worker 恢复到覆盖前内容并按 sha256 校验。
- **读回校验加强**：由「SOUL 非空」改为「读回内容 sha256 === 写入内容 sha256」。

**说明**
- 千锻只写 SOUL，不碰 AGENTS.md（后者由控制器以 marker 合并管理）；团队 Leader 仍走模板 marker 合并（marker 外内容保留），普通 Worker 为整体覆盖——结果表的「方式」列会如实标注 apply/overwrite/跳过/回滚。

## 0.5.0-beta.16.58（2026-11-04 · 千锻：源切换修复 + 注入只写 SOUL）

**修复**
- **千锻「源」切换：点「自定义」不再回弹**。原实现把「自定义」当作「写入空 custom_url」，
  而 Segmented 的选中值由 custom_url 派生 → 空值立刻回落到 GitHub/GitCode，表现为点了没反应。
  现改为本地意图态：点「自定义」即刻停在自定义并显示 URL 输入，只有填入 URL 才落盘；
  切换到 GitHub/GitCode 才写 kind 并清空 custom_url。

**变更**
- **千锻注入不再打包/注入 core 技能**：AgentTeams 1.2.6 起 millforge-core 已集成在 TeamHarness，
  注入只写 SOUL。移除建队表单与注入面板里的 core 勾选，请求固定 `core_skill: false`（保留 `apply_soul`），
  界面改为一行说明。

## 0.5.0-beta.16.57（2026-11-04 · 环境变量卡：流式超时可直接编辑并热生效）

**新功能**
- **环境变量卡新增「流式超时（热生效）」快捷编辑**：直接改
  `QWENPAW_LLM_STREAM_FIRST_CONTENT_TIMEOUT` / `QWENPAW_LLM_STREAM_IDLE_TIMEOUT`
  两个值，保存即写 Worker 覆盖并由 Controller 对 qwenpaw 容器 `PATCH /api/envs` 热生效（无需重启）。
  清空 = 清除覆盖（回继承团队/默认）；保存后自动实读一次真值确认已生效。
- 仅 L1 渲染、仅 qwenpaw 运行时渲染（envs API 为 QwenPaw 专有）；字段元数据与校验复用
  LLM 调优的同一份定义，不另造第二份字段表。

## 0.5.0-beta.16.56（2026-11-04 · 按运行时渲染配置面（P8c，插件侧））

**新功能**
- **运行时配置面（surface 驱动）**：Worker 详情不再只对 QwenPaw 提供配置卡。前端先识别
  `worker.runtime`，再拉取该运行时自己的 surface（`GET /api/runtimes/{runtime}/surface`），
  **surface 声明什么就渲染什么**（faces → 分组 → 字段），没有跨运行时字段映射、没有判死表。
  - 字段控件按 `type` 生成（string / int / float / bool / enum / string-list / object 只读）；
  - `applies` 三态徽标：`hot` 无标、`next-turn`「下一轮生效」、`restart`「需重启」；
  - `sensitive` 字段按**原子值**输入，读回掩码 `***` 永不回写；
  - 保存走嵌套 diff + `if-rev` 乐观锁，失败按控制器错误码逐一呈现
    （`stale_rev` 自动重读、`unknown_field` / `no_writable_keys` / `invalid_value` 定位、
    `runtime_unknown` 降级、403 只读、502 可重试）；支持回滚到上一次写入。
  - QwenPaw 继续使用原有分区面板，行为不变；该运行时未声明 surface 时不显示该卡（404/405 静默降级）。

**说明**
- 控制器端的 surface / member-config 路由由上游 PR #1493 提供；未合并前本版该卡不会出现（诚实降级），
  合并后无需再发版即可点亮。

## 0.5.0-beta.16.55（2026-11-04 · 管理页：LLM 调优回归 + CRD 三删 + 文件区 nested API）

**新功能**
- **管理页恢复 LLM 调优面板**：Worker 详情资源卡新增「LLM 调优」（重试 / 限流 + 流式超时）。流式超时组两个环境变量（首段输出 / 输出中断）由 Controller 经 QwenPaw envs API 热生效，保存即生效、无需重启；面板按「Worker 覆盖 → 团队默认 → 容器 env 实读值 → entrypoint 默认」四级链**预填当前生效值**。该面板在管理页重构时丢失（旧管理树仍挂载，新管理页未接）。
- **CRD 删除能力（人员 / Worker / 团队）**：人员详情、团队设置、Worker 详情三处各加危险区删除入口，语义与 Controller 一致——删人员 = Matrix 账号停用 + 离开全部房间（文件区保留）；删团队 = 团队房间与配置删除、成员 Worker 保留（变未分组），并提供 6 秒快照重建撤销；删 Worker = CR 与容器删除，若仍是团队成员则原样透出 Controller 的 409 提示（先从团队移除）。删除入口限 L1 管理员（Controller 终裁）。

**修复**
- **「我的文件」面板对接错误接口**：此前对接的是不存在的扁平端点（`/api/v1/human-files`），整块面板实际不可用。本版按 Controller 真实契约重写为 8 个嵌套端点（`/api/v1/humans/{name}/files/{path...}` 读写删 + `trash` 列表/恢复/彻底删 + `quota` 读写），响应类型与 Go 结构体对齐；回收站恢复冲突（409）支持管理员覆盖确认，超限 / 配额满按错误码显示。

## 0.5.0-beta.16.30（2026-10-29 · 注册为 PawApp）

**修复**
- 插件类型改为 PawApp（type: app）：修复 /apps/<id> 在 Web 端打开报 "PawApp frontend plugin not found"（根因：宿主校验 plugin_type === app；前端路由与后端 API 均不变）

## 0.5.0-beta.16.23（2026-10-26 · 千锻注入修复）

**修复**
- **千锻注入全部失败（HTTP 301 / Controller 不可达）**：`_ctl_call` 的契约是只接收 path（base 由内部按 ordered 地址拼接），但注入链路的历史调用点传的是完整 URL（`f"{base}/api/v1/..."`），入口又拼一次 base → 双 base URL（`https://h:7113https://h:7113/api/v1/...`）→ 网关回 301 或挂到超时，SOUL 更新 / 新建 Worker / core 技能全部失败。现在入口统一归一化为 path+query，兼容完整 URL 与相对路径两种形态。
- **core 技能上传 400（`the zip must contain a single top-level skill directory`）**：core 技能 zip 把 `SKILL.md` / `references/` / `scripts/` 平铺在包根，而控制器要求「单个顶层技能目录」（目录名即技能名，根级条目直接 400）。现在全部条目包在 `millforge-core/` 下。
- **core 技能挂接报「无 skills 数据」**：挂接前用 `GET /api/v1/workers` 读各 Worker 的已分配技能，但控制器返回的键是 `"workers"`（附带 `total`），代码读的是 `"items"` → 名单为空 → 每个 Worker 都被判「无 skills 数据」。改为读 `"workers"`；同时修正单测假 controller（它此前返回 `"items"`，与真实不符，所以漏检）。
- 补回归测试 `test_ctl_call_normalizes_full_url_and_path_only`：无修复时断言复现双 base，有修复时两形态归一为同一单 base URL；I3 core-skill 测试补顶层目录断言。

## 0.5.0-beta.16.22（2026-10-26 · Provider 预填充）

**修复**
- **Provider 没有像 model 一样预填现值**：旧 Controller 的 `WorkerResponse` 不返回 `modelProvider`，导致弹窗里 provider 恒空。现在改为「Controller 的 `modelProvider` 优先；缺失时用所选 alias 的 `binding.providerName` 推导」——与 model 一样预填当前 provider（Controller 重建后仍以真实值为准）。

## 0.5.0-beta.16.20（2026-10-26 · 模型编辑带 Provider（多 Higress Provider））

**修复**
- **多 Higress Provider 下选模型不生效**：Worker CR 的 `model` 只是请求 alias，真正转发由 `modelProvider`（APIG Model API 名）决定。此前模型编辑只发 `model`、provider 不动 → 换了 alias 仍走旧 provider，表现为「选了没用」。现在未分组 Worker 模型弹窗同时提供 **Provider** 选择：选 configured alias 会自动回填对应 Provider（来自 Higress alias→binding.providerName），也可手动选/清空；保存时只下发改动项（`model` + 视情况 `modelProvider`，PUT 合并语义）。

## 0.5.0-beta.16.19（2026-10-26 · 微信扫码直连 iLink，无需重建 Controller）

**修复**
- **微信扫码无需重建 Controller 即可用**：iLink 的 `get_qrcode_status` 是长轮询（服务端挂约 31 秒），Controller 频道代理固定 5s 会掐断。本版让**插件后端直连 iLink** 拉状态（45 秒超时），拿到 `bot_token` 后再走原有频道 `PUT` 落盘（快写，5s 足够）——即使 Controller 未升级，插件里的微信扫码也能完成授权。Controller 侧的 45s 长轮询修复（commit `290195f8`）仍建议下次发版带上，用于统一语义与其它长轮询场景。

## 0.5.0-beta.16.18（2026-10-26 · 频道扫码长轮询 + 未分组 Worker 改模型）

**修复**
- **微信扫码授权卡死**：QwenPaw 的微信扫码登录依赖 iLink `get_qrcode_status` 长轮询（服务端挂起约 30s）。插件后端代理读超时（6s）与 Controller 频道代理（5s）都会在长轮询返回前掐断 → 扫码后拿不到 `confirmed`，手机端提示「请在 OpenClaw 中升级 WeChat 接口版本后再试」。现在三层放行：插件后端 `…/qrcode/status` 读超时 45s、Controller 该路由专用 45s 长轮询客户端、QwenPaw 客户端保持 60s；连续轮询失败会在界面明确提示（不再静默）。
- **未分组（独立）Worker 改不了模型**：无 team 的 Worker 被归入伪团队「未分组」，点齿轮走团队配置入口、在 CRD 团队列表查无 → 弹「团队数据未加载或团队不存在」，而模型只能在该弹窗改。现在「未分组」齿轮打开独立的未分组 Worker 模型弹窗（`PUT /workers/{name}` 只传 `model`，合并语义，provider 等字段不动）。
- **微信频道字段与 QwenPaw Console 对齐**：隐藏 Console 微信抽屉不展示的框架内部字段（`base_url` / `dm_policy` / `group_policy` / `allow_from` / `deny_message` / `dm_disabled` / `group_disabled`），保存时也不再回写这些键。

**验证**：frontend tsc 0 · vite build 单文件 2,092.65 kB（gzip 590.63 kB）· Controller go build/vet 0 + server 包测试全绿（新增长轮询回归测试）· 插件后端 py_compile/import ok

## 0.5.0-beta.16（2026-10-22 · 正式号）

**15.1–15.41 子批合并 release（移动端/竖屏+触屏全适配 + 本地离线模式 + AgentTeams 1.2.5 能力全接入 + Coding CLI 管理全链 + LLM 调优与运行时批量升级 + 卡片化布局审计清零 + 回归修复；pytest 374→456、i18n 1,424→1,616 键）**

- **移动端/竖屏+触屏全适配**：深色模式全面适配（40 处硬编码颜色分档、黑透明文字与灰/黑透明底迁主题 token）+ 触屏信息全可达（58 处 Tooltip 点按可达、44px 触控目标、safe-area）+ 竖屏判定统一（横屏宽屏误判竖屏根修）+ 聊天紧凑头（6+ 控件收进 ⋯ 菜单）+ 竖屏 9 批逐页精修（聊天输入框重构 / 工作流集群重做 / 看板三档布局 / 技能详情弹窗 / 页签滑动根修 / 聊天文件引用 / 审批色收敛）+ 知识图谱触屏手势（双指捏合 / 单指拖动 / 双击聚焦 + 滚轮缩放）+ 首页版本号
- **本地离线模式 + 审计面板**：无 QwenPaw 服务端环境数据域零拨号（入口级不挂载，503 刷屏结构消除）+ 配置域本地留存（凭据脱敏、备份恢复导入）+ 连接测试真两步探测（可达性 / CORS 分层归因）+ 审计 tab（上游持久审计，L1 全量 / L2 本团队，三维过滤 + keyset 分页）
- **AgentTeams 1.2.5 接入 + 两轴宿主契约**：Worker 环境变量编辑 + 网关探测 / 编码执行记录查看器 / 运行时升级面板（预检四道门 + 两阶段就地升级）/ 逐 Worker 运行时版本（容器内实测）+ 两轴宿主契约（host.env.kind + caps，独立模式功能面一致）+ 三源版本一致性门
- **Coding CLI 管理全链**：三 CLI（qwen-code / opencode / qoder）安装 / 升级 / 卸载 + 检查更新（npm registry 宿主侧查询）+ settings 结构化表单（官方 schema 全字段、中英自适应、空态可设）+ 分区卡收放（当前值摘要 + 未保存改动点 + 自适应排列）+ 凭据迁移正位 + 三 CLI 已知坑前置告警
- **LLM 调优 + 运行时批量升级 + 集群版本卡**：LLM 调优面板（Worker + 团队默认双层、10 字段、热生效/重启标注）+ 运行时批量升级（团队分组选择 + 行内当前版本）+ 集群版本卡（AgentTeams + Higress 真实版本、拓扑对齐）+ 检查更新提速 7 倍
- **卡片化 + 布局审计清零**：CLI 卡卡片化手风琴 + 11 页签 × 6 宽度 = 72 格真溢出审计清零 + 44px 触控目标探针 51/51 + 111 条死文案清理 + 房间列表有界加载（76 房 21.9s→5.8~8.6s）+ 事件流即时连接（~15s→0.003s）+ 拖窗口卡顿根修
- **回归修复 + 成员详情卡会话入口**：打开会话详情整界面白屏（14.x 潜伏条件 hook 缺陷根修）/ 房间输入框消失误报「无权限」/ 看板卡片半行裁切 / 窄屏字段溢出 / Coding CLI 三个真实 bug（模型名保存恒禁用 / 数组腐蚀 / 空叶子不剥离）+ Worker 成员详情卡新增「查看会话」按钮（与头像入口同功能同门控）
- **安全硬化 + 技术债（零用户可见）**：完整配置导出/导入门密码（0600 独立存储、默认拒绝）+ 模型格式根因修 + 超时 180s 读回验证 + noUnused 死代码门 + 技术债专批（18 超大文件拆分 / 10 组重复逻辑收编 / 75 冗余导出收编，零用户可见）

**验证**：tsc 0 · vite build 单文件 2,009.70 kB（gzip 567.63 kB，0 import 语句）· pytest 456/456 · i18n 1,616 键 0 缺 0 重 0 空 · harness-cli 50/50 · 137 24/24 · 138 35/35 · 敏感扫 0（staged 新增行 + 全链 80b637d..HEAD message CJK 0 / MARK 0）

## 0.5.0-beta.15.41（2026-10-21 · 成员详情卡查看会话入口）

**新增**
- **成员详情卡「查看会话」按钮**：成员详情卡对 Worker 成员新增「查看会话」按钮——直接打开该 Worker 的完整会话，与聊天内点击头像的「查看会话」同一功能与显示条件。

## 0.5.0-beta.15.40（2026-10-21 · 会话详情白屏崩溃修复）

**修复**
- **打开会话详情整界面白屏**：从 Worker 的会话列表点开任一会话详情（点卡片或「查看」）时，整个插件界面白屏崩溃。此问题自 14.x 起存在，现已从根本上修复，会话详情可正常打开与返回。

## 0.5.0-beta.15.39（2026-10-21 · 聊天回归修复 + 消息流体验优化）

**修复**
- **房间输入框消失**：打开群/DM 房间时误显「你没有在此房间发送消息的权限」、输入框消失、无法发送。现已修复，输入框恢复，可正常输入与发送。

**改进**
- **「置底」按钮更易点按**：上翻消息流时出现的「↓」按钮，点按区域扩大并补上按压反馈，更易命中、按压有回应。
- **新消息徽章封顶**：长会话中「N 条新消息」徽章封顶显示 99，不再随新消息数量无限变长。

## 0.5.0-beta.15.38（2026-10-20 · 技术债专批：超大文件拆分 + 死代码清理 + 重复代码收编）

本批为纯内部代码结构重构（7 批共 20 个提交），UI 与行为与 15.37 完全一致，用户可见变化为零。目标：提升代码可维护性（全量审计发现 18 个 1,100–4,600 行超大文件、6 个死函数、75 处冗余导出、10 组重复代码，本批逐项处理）。

**改进**
- **死代码清理**：删除全仓零引用的函数 6 个与死类型 2 个；去掉 75 处冗余的 export 关键字（模块对外接口不变）；2 处 print 改 logger；2 处导出名与文件名不一致收编。
- **超大文件拆分**：18 个超大文件（1,100–4,599 行）拆为域子模块，全部通过「公共面恒等」验证——
  - 前端 API 层：4,583 行 → 22 行聚合层 + 14 个域模块，228 个公共导出拆前后逐一对齐
  - 多语言字典：2,669 行 → 73 行合并壳 + 10 个域字典，1,616 个键逐键恒等
  - 后端 4 个模块：68 条注册路由逐条恒等，456 个测试零改动
  - 13 个大组件文件：1,139–4,599 行 → 主壳 ≤1,400 行 + 域子文件（逻辑 hook / 渲染 / 常量按职责分离）
- **类型加固**：3D 图谱组件的 11 处 any 全部改为具体类型（0 残留）。
- **重复代码收编**：10 组重复代码收编 7 组为共享组件/helper（余 3 组经分析为「形似神不同」，保留不动避免过度设计）。

**验证**
- 每个拆分文件非空行守恒校验 + 公共面集合 diff 为空（前端 228 导出 / 后端 68 路由 / 1,616 字典键）
- 72 格 DOM 溢出全量扫描 ×11 轮：真溢出 0（与 15.37 基线一致）
- tsc 0 | vite build 593 modules（2,008.60 kB / gzip 567.32 kB）| pytest 456/456 | i18n 门 1,616 键缺 0 重 0 | diff 敏感扫描 0

## 0.5.0-beta.15.37（2026-10-20 · 全量审计修复批：窄屏溢出清零 + 触屏点按达标 + 房间列表提速）

本轮为全量审计（11 个页签 × 6 档宽度 × 深浅两套主题 × 触屏/窄屏截面）后的系统性修复，所有发现逐项定位根因后修复并复测清零。

**修复**
- **房间列表加载慢**：首页/聊天等依赖房间列表的界面，房间较多时（~76 房）加载需 20 秒以上，上游变慢时最坏挂起 2 分钟无响应。现改为有界加载：单次请求限时、并发拉取、最坏约 14 秒内返回（超时先给出已拿到的部分，不再整页卡死）。
- **事件流连接延迟**：首页「事件流：已连接」指示器在弱网/首次打开时最长要等 15 秒才建立，现连接即时建立（首个心跳不再阻塞响应头）。
- **窄屏/竖屏内容被横向裁切**：5 处实测溢出全部清零——首页 SGLang 状态卡与页头行（390/480px）、模型网关路由表（390px）、运维升级版本表（390/480/600px）、知识库 Agent 卡（390px）。路由表与版本表窄屏下可横向滑动查看全列；状态卡与页头行窄屏自动折行/截断，宽屏呈现不变。
- **运维组件日志行**（768px 中屏）：自动刷新开关在页面瞬时加载变宽时会被挤到贴右缘、刷新按钮折行。现该行对瞬时变宽免疫（提示文字可收缩），刷新按钮不再折行。

**新增**
- **触屏点按尺寸档**：在触屏设备（手机/平板）上，按钮、图标钮、输入框、下拉、分段切换、标签页、开关的命中区域统一提升到 ≥44px（业界标准点按目标，此前 24px 左右容易误点）。开关外观不变，仅上下命中区扩大；桌面端（鼠标悬停可用）完全不受影响。
- **复现审计页**：`dev-alltabs-overflow.html`（全页签 × 6 宽度横溢扫描，含触屏复现档 `?touch=1`）与 `dev-theme-input.html`（主题输入/44px 探针），供后续版本回归。

**改进**
- **触屏聊天时间可见**：触屏上聊天消息组的首行（头像+名字行）常显时间，不再需要点按才显示。
- **文案字典与代码收敛**：移除零引用的死文案 111 条（1727→1616）、死图标 1 个；4 处重复的消息发送代码收敛为单一实现（行为逐字节等价，界面无变化）。

**验证**
- **11 页签 × 6 宽度 = 72 格 DOM 全量溢出扫描：真溢出 0**（审计基线：15 格真溢出/50 源/最大 +76px）
- **触屏探针（390px + 触屏档）：9 按钮/19 分段/13 输入/4 下拉/5 开关 = 51/51 达标**，且无新增溢出
- **房间列表实测**：76 房 21.9s → 5.8~8.6s（有界）；事件流首响应 0.003s（此前 ~15s）
- tsc 0 | vite build 514 modules | pytest 456/456 | i18n 门 1616 键缺 0 重 0 | 暂存 diff 敏感扫描 0

## 0.5.0-beta.15.36（2026-10-19 · 团队管理竖屏管理入口行溢出修复——五按钮自动换行，竖屏零溢出）

回应使用反馈：团队管理 → 展开 Worker 后，「运行配置 / 环境变量与网关探测 / Coding CLI / LLM 调优 / 资源管理」这些管理入口在竖屏「没有排列好，会超出容器」。

**修复**
- **竖屏管理入口行超出容器**：竖屏模式下 Worker 管理信息区的五个入口（唤醒/休眠 + 运行配置 + 环境变量 + Coding CLI + LLM 调优）排在同一行 flex 容器里，按钮总宽 461px，390px 手机视口下容器可用宽仅 274px——「Coding CLI」按钮右缘超出容器 69px、「LLM 调优」超出 170px（DOM 实测）。现该行允许换行（390px 下自然折成 3+2 两行，每个按钮完整可见可点），宽屏单行呈现不变。
- **审计页恢复**：15.35 前的清理提交误删了 `dev-overflow.html` / `dev-split.html` 内联脚本的箭头函数空参数列表（`() => {}` 变 `=> {}`），两个溢出审计页无法编译。已恢复原样。

**新增**
- **展开区溢出审计页**（`dev-manage-overflow.html`）：此前审计页只渲染折叠态团队树，Worker 展开区（管理信息 + 五段卡/入口行）是盲区。新审计页双模式——竖屏紧凑按钮行 / 宽屏内联卡——逐入口探针（行 clientWidth vs scrollWidth vs 容器右缘）+ 全量越界元素扫描，多宽度一键量化。

**验证**
- **6 档视口（390/480/600/768/800/1024）DOM 溢出扫描：管理入口行全部归零**（修复前 390px 溢出 187px、480px 溢出 97px；修复后各档 row right ≤ 容器右缘，宽屏 800/1024 内联卡五段零回归）
- tsc 0 | vite build 514 modules | pytest 456/456 | 暂存 diff 敏感扫描 0

## 0.5.0-beta.15.35（2026-10-19 · Coding CLI settings 卡片布局/尺寸动态调整修复——窄屏内容溢出清零）

回应使用反馈：15.34 的分区卡「布局和大小和内容没有动态调整，部分内容超出容器，卡片总体不美观」。逐项修复，全部经 5 档视口（390/500/700/1000/1280）实测量化验证。

**修复**
- **窄屏字段控件溢出分区卡**：字段行是「固定标签宽 + 固定控件宽」的不换行布局，窄卡（竖屏 ~300px）里总宽超出容器——390px 下模型卡溢出 123px、工具卡 100px，控件被裁成窄条。现字段行允许换行 + 标签按内容自适应 + 控件弹性（`flex: 1 1 200px`）——**宽屏标签与控件同行、控件随卡拉伸；窄屏控件自动折到标签下全宽**（移动端表单标准行为）。长字段名（monospace 键名）允许任意断行，不再撑破行宽。
- **极窄容器下分区卡最小宽 300px 撑破**：390px 视口面板内容仅 ~280px，`minmax(300px, 1fr)` 的轨道下限 300px > 容器 → 卡整体溢出 20px。现 `minmax(min(300px, 100%), 1fr)`——容器不足 300px 时允许收缩（≥300px 行为不变）。
- **布局/尺寸链补全**：settings 编辑器根、对象容器、分区卡体、JSON 补丁容器全部轨道 `minmax(0,1fr)`（防 grid 项 min-width:auto 把内容推破容器）；字段行 `min-width:0` + `flex-wrap`。

**改进**
- **分区卡自然高度顶对齐**：`align-items:start`——高（9 字段）矮（1 字段）卡片不再被同行拉成等高，短卡下方留白消失，两列/三列排布更整齐。
- **表单尺寸随容器动态**：文本输入 200px 弹性基线（窄=折行全宽，宽=最多 460px）、枚举下拉 220px 弹性、数字框可缩——同一份代码在 390px 手机到 1280px 桌面都保持完整可用，无断点硬编码。

**验证**
- **5 档视口（390/500/700/1000/1280）DOM 全量溢出扫描 = 0**（修复前：390 +123/+100px、500 +33/+10px、1000 +12px、1280 +12px、390 CLI 卡 +8px）
- tsc 0（noUnused）| vite build | i18n 门 1727 键 | pytest 456/456
- ui-harness-cli **50/50**（S1–S12 全量回归：卡片收放/分区卡/当前值摘要/改动点/自适应/触屏均不受影响）

## 0.5.0-beta.15.34（2026-10-19 · Coding CLI settings 第二层卡片化：分区卡收放 + 当前值摘要 + 自适应排列）

Coding CLI 的 settings 表单从「一长条字段列表」升级为**分区卡**——每个顶层分组（模型/上下文/通用/工具/安全/…）一张可收放卡，与 15.33 的 CLI 卡同构。卡头 = 分组标题 + **当前值摘要**（配置文件/模板里的现有值一瞥可见，收起状态不丢信息）+ **未保存改动点**（该分区有未保存改动时亮起）；**有内容的分区默认展开、空分区默认收起**——现有配置一眼全见，目录空分区不再占屏。每张卡**独立收放**（非手风琴——settings 场景常需两组同看对照改）。

**新增**
- **分区卡收放**：settings 表单内每个顶层分组 = 一张卡。点卡头展开/收起（chevron 指示，`role=button` + `aria-expanded`，读屏可辨）；任意多卡可同时展开，互不影响。
- **卡头当前值摘要（预填当前值）**：卡头显示该分组的现有叶子值（至多 2 项 +「+N」，单行截断）——如 `useRipgrep=true`、`auth.apiKey=•••`（脱敏值显示为 •••）；空分区不显摘要。展开后表单字段值同样预填自当前配置文件。
- **分区未保存改动点**：改动某分区的任意字段（含模型专行）→ 该卡头亮橙色圆点，保存后熄灭——长表单里一眼定位改过哪里。
- **自适应排列**：分区卡网格 `repeat(auto-fit, minmax(300px, 1fr))`——宽屏多列、竖屏/窄屏自动单列，与 CLI 卡同款 auto-fit 无断点。
- **触屏/鼠标双适配**：分区卡头 ≥44px 触控目标 + `userSelect:none`；鼠标 cursor pointer + chevron，无 hover-only 信息。

**修复**
- **字段目录的分组整组漏渲染**：15.32 起顶层分组仅取「无点分的目录顶层键」，而 context/general/ui/modelFamily/goals/memory/agents/mcp/serve/advanced/experimental 等分组在目录里只有点分键（如 `context.autoCompactThreshold`）——**这些分组在文件未设置时整组不显示**。现顶层分组 = 目录键 ∪ 点分键前缀，全组补显（qwen-code 21 组、opencode/qoder 同款逻辑）。

**验证**
- tsc 0（noUnused）| vite build | i18n 门 1727 键 0 缺失 0 重复 | pytest 456/456
- ui-harness-cli **50/50**（新增 S12 分区卡 6 断言：有内容分区默认展开 / 空分区默认收起 / 卡头当前值摘要 / 点卡头展开 / 再点收起 / 字段改动 → 分区未保存改动点）

## 0.5.0-beta.15.33（2026-10-19 · Coding CLI 面板卡片化收放 + 自适应排列 + 触屏/鼠标双适配）

Coding CLI 面板（安装/升级/settings）从「三行列表 + 单 settings 区」重构为**卡片式收放**——每个 CLI 一张卡，点卡头展开即见该 CLI 的 actions（安装/升级/卸载）+ settings 结构化表单，再点收起；**手风琴**语义（同时至多一张卡展开，展开另一张自动收起前一张）。三 CLI 的 settings 字段**全覆盖确认**（qwen-code 107 / opencode 36 / qoder 21，官方 schema 驱动，15.31/15.32 已落，本批复核对齐）。

**新增**
- **卡片式收放**：每个 CLI = 一张卡。卡头 = CLI 名 + 安装状态/版本/更新/鉴权徽标（点=展开/收起，chevron 指示）；展开卡通栏显示该 CLI 的 actions 行 + settings 表单。原来独立的「编辑配置」按钮退役——**展开即见表单**（展开时自动按需拉 settings，已缓存则零请求）。
- **手风琴交互**：点某张卡头展开时，若另一张卡已展开则自动收起——任意时刻至多一张卡展开，长表单不叠罗汉。
- **自适应排列**：卡网格 `repeat(auto-fit, minmax(260px, 1fr))`——宽屏 3 列、中屏 2 列、窄屏 1 列，随容器宽度自动重排，无需断点硬编码。
- **触屏/鼠标双适配**：卡头 ≥44px 触控目标 + `userSelect:none`（防触屏双击选中文字）；actions 按钮 middle 尺寸 + `wb-touch-lg`（命中区扩到 ≥44，视觉尺寸不变）；竖屏 NarrowSheet 内 small 按钮高度底线 32px、去 tap 高亮灰闪。鼠标路径零变化（cursor pointer + chevron，无 hover-only 信息）。

**改进**
- **settings 归属防串卡**：展开卡显示的 settings 按响应自带 `cli` 字段归属判定，切卡 fetch 窗口期内不显示上一张卡的陈旧数据。
- **收起保留缓存**：收起卡只隐藏 DOM 不丢弃已拉取的 settings——重开同卡零请求。
- **三 CLI 覆盖确认**：qwen-code 107 字段 / opencode 36 / qoder 21（官方 schema 全量，目录驱动空态也显），与 dashboard 同源不漂移。

**验证**
- tsc 0（noUnused）| vite build 514 modules | i18n 门 1726 键 0 缺失 0 重复 | pytest 456/456（含版本三源对齐——修复 15.32 漏升 connector 的存量漂移）
- ui-harness-cli **44/44**（新增 S11 卡片化 6 断言：初始全收 / 卡头点击=展开+自动拉 / 手风琴切卡 / 再点收起 / 窄视口 390px 单列 / 宽视口 1280px 多列；mock 补 opencode settings 路由——真实 API 对任意 CLI 可读写，原 mock 只有 qwen-code）

## 0.5.0-beta.15.32（2026-10-18 · Coding CLI 设置表单完整化：字段目录驱动 + 中英自适应 + modelProviders 标注 Higress 托管）

三 CLI 的 settings 表单升级为**字段目录驱动**——官方文档字段清单（类型 + 中英双语文案）登记为目录，**未设置的字段也在表单里显示（空态）**，只有你实际改动并保存的项才写入配置文件；表单同时做**中英自适应**。

**新增**
- **完整设置表单（字段目录驱动）**：qwen-code 覆盖 Web Shell 浏览器内 Settings 页可改字段的主体（约 100 项——model 子字段、模型族、context、tools、memory、agents、mcp、security、serve、advanced、experimental 等）；opencode（server/shell/tools 逐项开关/图片附件/permission 逐项/compaction 等）；qoder（outputStyle/language/ui 全项/model 子字段/tools/security 全项/statusLine）。目录外的字段仍可用 JSON 补丁兜底。
- **表单中英自适应**：字段标签、分组标题、输入提示均带中英双语，随宿主语言自动切换。

**改进**
- **qwen-code `modelProviders` 标注「由 Higress 网关管理（默认跟 Worker）」**：空态表单不再预填路由卡片；文件已有 `modelProviders` 时显示托管提示，路由卡片保留可编辑（网关行为以实际部署为准）。
- **空态 seed 收缩为「有预填意义」的少数项**（模型请求超时 / 审批模式 / 压缩阈值 / 主题 / 自动更新），不再把 CLI 默认值全量写进配置文件。

## 0.5.0-beta.15.31（2026-10-18 · Coding CLI 三 CLI settings 表单按官方 schema 全量补齐 + 废弃凭据字段迁移 + 3 个真实 bug 修复 + UI harness 重做）

三个 CLI 的 settings 表单按**官方 schema 全量补齐**（字段来源全部实读官方文档，不猜），凭据迁到正位，并在过程中用重做的 UI harness 揪出 **3 个真实 bug**（2 个存量回归 + 1 个本批引入）。背景：此前 Qwen Code 的 settings 只显 security / auth / selectedType / JSON 补丁几个字段——15.30 的 seed 模板只有 3 个字段，且凭据字段 `security.auth.apiKey/baseUrl` **官方已标 Deprecated**（0.25.x「New Configuration Format」）。

**新增**
- **三 CLI 空态结构化表单按官方 schema 全量补齐**（`codingCliPresets.ts`，字段来源实证）：
  - **qwen-code**（qwenlm.github.io settings + model-providers 两页全字段表）：`model`（reasoningEffort/maxToolCalls/generationConfig）、`fastModel`、`modelProviders`（凭据正位）、`tools`（approvalMode/shell）、`permissions`（allow/ask/deny）、`context`（autoCompactThreshold）、`mcp`（allowed/excluded）、`mcpServers`、`security`（folderTrust/auth.selectedType）、`telemetry`、`general`、`ui`。
  - **opencode**（opencode.ai/docs/config）：`$schema`/`small_model`/`permission`（edit/bash/webfetch）/`tools`/`mcp`；provider 走 JSON 补丁（项目级才生效的坑保留告警）。
  - **qoder**（docs.qoder.com/cli/settings，qwen-code 同源三层配置）：`outputStyle`/`language`/`ui`（theme/autoThemeSwitching/maxTurns）/`tools`（useRipgrep/shell）/`security`（folderTrust/disableYoloMode）/`mcp`/`mcpServers`。
- **JSON 补丁占位按 CLI 定制**（`patchPlaceholder`）：qwen-code 给 `env` 块 + 模型生成参数示例，opencode 给 provider 示例，qoder 给 mcpServers 示例——把「这个 CLI 最常需要补丁的字段」前置到输入框。

**改进**
- **凭据从废弃字段迁到正位**：qwen-code 不再预填 `security.auth.apiKey`（Deprecated）。API Key 走 **`modelProviders[].envKey` + 顶层 `env` 块**（JSON 补丁写 `{"env":{"OPENAI_API_KEY":"sk-..."}}`）或容器 `~/.qwen/.env`——官方 Model Providers 文档定案。新增**废弃字段检测**：base 里出现非空 `security.auth.apiKey/baseUrl`（含读回的 redacted 形态）→ 红 Alert 提示迁移路径（脱敏值不误报、空串不误报）。
- **`modelProviders` 路由数组改结构化卡片**：原来是整数组 JSON 文本框（「只看到 security/auth」的直接原因之一）。现每 provider 下的模型路由 = 独立卡片（`id`/`name`/`envKey`/`baseUrl`/`wireApi` 表单 + 增删），`envKey` 按 provider 推荐默认值（openai/anthropic/gemini）——「添加路由」从手敲 JSON 变成点选填表。
- **qwen-code `model` 对象 `name` 子键归模型专行管**：树内跳过 `name`（留「← 由上方『模型』行管理」提示行），避免与模型专行双源；保存时 `{name}` 与树内子字段（reasoningEffort/generationConfig）**深合并**（原直覆会丢树里改的子字段）。
- **i18n 修复**：`{cli} settings（结构化表单…）`标题原是硬编码中文（英文模式显中文）→ 改模板键；3 条 CLI 告警文案与新源文本对齐；+7 键（1724 键 0 缺 0 重）。

**修复（3 个真实 bug，均由重做的 UI harness 实证）**
- **【回归，15.27 引入】只改模型名时保存钮恒 disabled**：15.27 加「模型专行」时，模型值只接进 `handleSave`、**漏接编辑器的 `dirty` 判定** → 只改模型名（树字段没动）时 `diffSettings` 为空 → 「无改动」+ 保存钮禁用，**改不动模型**。抽 `modelNameOf()` 助手（对象 `{name}`/扁平串双格式），让 `settingsModel`（读）/`dirty`（判定）/`handleSave`（base 比对）**三处同一口径**，`modelDirty` 并入 `dirty`。
- **【本批引入】`assignPath` 把数组腐蚀成对象**：15.31 路由卡的路径要**穿过数组**（`modelProviders.openai[i].field`），原 `assignPath` 遇 `child` 是 Array 判「非 object」→ `cursor[key]={}` **把整个路由数组覆盖成对象**（`openai:{"0":{...}}`，丢数组结构）。数组是合法容器：保留；仅当中间节点缺失/非法时按**下一键**创建（数字索引→数组、其余→对象）。
- **【本批引入】`stripEmptyLeavesNotInBase` 不递归数组元素**：原只处理「空数组/对象/空串」顶层形态，**数组元素内的对象不剥** → 空态保存时 seed 路由条目 `{id:"",name:"",baseUrl:""}` 原样写盘（脏字段）。现逐元素按对应 base 元素剥离（base 有值的字段主动清空 `""` 保留清除语义；全新条目剥空则移除；剥空成 `[]` 且 base 无此数组则连 key 丢——零脏字段）。

**验证**
- **UI harness `ui-harness-cli.mjs` 重做并转真**（此前 15.30 树编辑器重构后已陈旧、红着没人察觉）：mock GET 响应改真实 `{cli,path,exists,settings}` 形状（原裸 settings 对象被 `getCliSettings` 防御解包成空树 → S4 起全盲）；删 15.28 已退役的 S6 preset 断言；修选择器（保存钮「保存改动」/模型占位/版本占位/JSON 补丁 textarea 排除 antd 隐藏 textarea/模型行走 `input.ant-select-selection-search-input`+Playwright fill）；**+S9**（routes：路由卡片 ×2 + 添加 + model.name 专行提示 + 专行读对象 name + 改路由 → patch 含 modelProviders + redacted 哨兵）+**S10**（seed：预填可见于 input 值 + 保存零脏字段 + model 对象合并）= **36/36 绿、pageerror 0**。
- **纯函数门**（真源码提取执行，非复制）：strip 7 + strip 数组元素 4 + assignPath 4 = **15/15 全绿**。
- **真机 E2E**（本地生产 android-dev，唯一装 qwen-code 的 Worker）：空态 seed 全量保存 → 读回全字段零脏字段；路由完整 + env key 读回脱敏（在盘）；废弃字段检测函数对 redacted/干净/明文三态判定正确；最终态 = model `qwen3.6-27b-fp8` + 路由→本地 SGLang 7113 + `envKey`/`env`，废弃字段已清。
- tsc 0（含 noUnused 门）· vite build 1,977 kB（514 模块）· **pytest 456/456** · i18n 1724 键 0 缺 0 重 · 敏感扫 0 · 版本三源 15.31（`test_version_consistency` 门抓到漏 bump 的 `frontend/package.json`，已补）。

## 0.5.0-beta.15.30（2026-10-18 · 流式超时预填充读空重试 + Coding CLI settings 空态结构化表单真修（含 2 个存量渲染/合并 bug）+ 三 CLI 已知坑告警）

本批 = 15.29 使用反馈 3 件：① LLM 调优「首段输出超时 / 输出中断超时」**有的 Worker 预填充当前值、有的没有**；② Qwen Code settings **还是没法用**（没有结构化表单）；③ 另两个 coding CLI（opencode / qoder）配置**覆盖了吗**？三件全部按层归因、单点修复。

**修复**
- **流式超时「有的有有的没有」= 运行时 env 读 flaky（真根因，非配置差异）**：15.28 已把 stream 组预填链接到 `GET /workers/{name}/runtime-env` 实读容器 PID 1 实际值。但实测该端点**间歇性 flaky**——同镜像/同 runtime 的 29 个 Worker 里 5 个 `count=0`、24 个 `count=55`，同一 Worker 复测 55↔空抖动；深挖发现 flaky 形态是 **docker exec 挂起 ~20-30s 且成串突发**（连读 12 次 3 次挂 20s+、正常读 1.3s），不是简单的空读。空 env/挂起时预填退化为 QwenPaw 内置默认 30s（真实生效值却是 entrypoint 设的 300s），两种都错 → 用户见「有的有有的没有」。修（`runtime_env_api.py`，参考既有 `upgrade_api._probe_cache` 先例）：① **exec cap 8s**（正常 1.3s，挂起 8s 快速失败而非 30s）② **120s TTL 缓存**（env 值只在容器重建 / llm stream hot-apply 时变，首次成功后面板免疫 flaky）③ **stale 回退**（fresh 失败但有历史缓存 → 返旧值，永不返空/不挂——预填链永远拿到真值）④ **`?fresh=1` 绕过**（保存后确认 hot-applied 真值）。+4 回归测试（缓存命中零 re-exec / stale 回退 / 无缓存 502 / fresh 绕过）。**真机 E2E**：alpha-lead 首次 fresh 1.65s→后续 11 次 ~0s 缓存命中；5 worker 实读最大延迟 8.01s（tech-writer 挂起被 8s cap 封顶 502，不 20-30s）。
- **Coding CLI settings「没法用 / 没结构化表单」——真根因是两个存量 bug，不是没字段**：① **树编辑器渲染自 `base` 而非 `draft`**：`SettingsTreeEditor` 的 `topEntries=Object.entries(base)`，而输入框 `onChange` 写 `draft` → 受控值绑 base、编辑态写 draft，**改了值输入框不更新**；更致命的是 `base` 为空（全新 CLI 常态，controller 契约 `exists:false, settings:{}`）时 `topEntries` 恒空 → **表单只剩一行「模型」，没有任何结构化字段**（15.26 换内容驱动树编辑器时丢了 dashboard 的「JSON 补丁」兜底）。修：**改从 `draft` 渲染**（结构+值都反映编辑，首帧与 base 一致、编辑后真实更新）。② **浅合并 clobber**：保存时 `Object.assign(patch, buildSecretPatch(...))` 浅合并——secret 与同层非 secret 字段（qwen-code `security.auth` 的 `apiKey` + `baseUrl`、opencode `provider` 的 `apiKey` + `baseUrl`）互相覆盖，**编辑同层字段时另一个字段的改动被丢**。改 `deepMergePatch`。③ **空态结构化表单（seed 模板）**：base 空时按 CLI 预填常用字段成起点（qwen-code=`security.auth{selectedType/apiKey/baseUrl}`；opencode/qoder 模板留空靠 JSON 补丁）——保存即 PUT merge 创建文件；**恢复 dashboard 的「JSON 补丁」逃逸口**（任意字段，同键以补丁为准，非法即阻止）；seed-secret 路径渲染为密码框、留空保存时**剥离不写空串**（`stripEmptyLeavesNotInBase`：base 该处非空主动清空=保留 ""、seed 预填留空=丢弃）；用户主动清空 base 非空字段仍保留 ""（清除语义）。
- **另两个 coding CLI 覆盖情况（对照 coding-cli-management SKILL.md 实证，非猜测）**：controller 写**全局** `~/.config/opencode/opencode.json`，但 **OpenCode 1.19.0 `run --dir` 只读项目级** `<workspace>/.config/opencode/opencode.json` → 全局配置对 headless 可能不生效；**Qoder 鉴权走 `QODER_PERSONAL_ACCESS_TOKEN` env（非 settings）**，表单只管 model/tools/mcp；**Qwen Code 0.25.1 默认模型 bug**（settings 的 model 可能仍请求 `qwen3.7-max`，自定义网关无此模型 → 403）。三坑以**选中 CLI 时顶部 warning Alert** 前置提示，不藏。

**验证**：tsc 0（含 noUnused 门）· vite build 单文件 1,971 kB（514 模块）· **pytest 456/456**（452 基线 +4 新 runtime-env 测试：缓存命中零 re-exec / stale 回退 / 无缓存 502 / fresh 绕过）· i18n 门 1718 键 0 缺 0 重（含补 15.29 漏注册的 `导出` 键）· 敏感扫 0 · **保存流逻辑独立门 8/8**（qwen-code 空态 seed+apiKey+model 对象格式 + baseUrl 空串剥离 / opencode JSON 补丁 mcp 深合并 + model 扁平串 / 清空 base 非空字段保留 "" + secret 哨兵 `***` 保留）· **真机 E2E**（runtime-env 缓存免疫 + 8s cap 封顶 502；qwen-code 结构化补丁往返落盘 + 空串剥离）· 版本三源一致（15.30）。

## 0.5.0-beta.15.29（2026-10-18 · Coding CLI「设置了也没用」格式根因修 + 运行时升级选择改回团队分组下拉 + tsconfig 死代码门 + 全量屎山清理）

本批 = 15.28 使用反馈 2 件（选 Worker 升级的菜单要**放在下拉菜单里**按团队排列，在菜单里直接看见当前版本/可升级到最新版/是否可更新；Qwen Code settings **还是没法用**）+ 全量屎山交叉检查（对照 10-07 外部审计清单逐项复核）。

**修复**
- **【P0 安全】完整配置含凭据导出/导入加门密码**：宿主 QwenPaw 鉴权可关（本地自用常态）且 8088 绑 `0.0.0.0` → 「同源本地」前提不成立，匿名局域网请求可 `GET /config/export` 拿到整集群 controller_token 等**明文凭据**。完整备份通道（`/config/export` + `/config/import`）加独立门密码：`X-Export-Password` 头 + salted-SHA-256（`hmac.compare_digest` 常量时间）；**未设密码默认拒绝**（secure-by-default，真正关洞而非等补设）；密码只存独立 `export_key.json`（`0600`，**不在 config.json 内** → 导出输出不含密码材料、导入覆盖不清它）。新增设置/状态/清除三端点 + 前端设置/导出前弹窗/导入密码字段 UI。脱敏端点 `GET /config` 不受门影响。`docs/12-config.md` 增「完整备份的门密码」节。
- **Coding CLI「设置了也没用」——model 写入格式根因 + 超时误报失败**：① **model 格式根因**：qwen-code 现行 `~/.qwen/settings.json` 的 `model` 是**对象 `{name}`**（官方「New Configuration Format」文档实证；早期扁平字符串由 CLI 自动迁移），而 opencode/qoder 是**扁平字符串**（controller 测试夹具 `"model":"updated"` 实证）。原代码统一写 `{name}` 对象 → opencode/qoder 读不到（反之亦然），「保存成功但没生效」。改为**按 CLI 区分**：`qwen-code` 写 `{name}`、其余写扁平字符串；**读取双向兼容**（string / `{name}` 都认）。② **超时误报**：controller 的 settings 写入是同步链（exec 读 → merge → mkdir → archive 写 → exec mv → **同步审计落盘 MinIO**），慢盘/审计尾延迟下实测**响应 240s+**（文件本身数秒内已写完）。原前端 30s 超时先放弃 → 用户看到「失败」但文件其实已写（状态不一致）。现超时 30s→180s，且**超时≠失败**：捕获 `isTimeout` 后**读回验证**（逐顶层键比对是否已反映，secret 哨兵 `***` 跳过），已反映=按成功处理并回写基线，未反映=如实报错——不假装成功。
- **运行时升级「选 Worker」改回下拉菜单（撤销 15.28 平铺卡片列）**：15.28 把多选下拉改成了**按团队分组的平铺卡片列**（使用反馈：「要按团队排列，但还是放在下拉菜单里面，而不是就这么列出来」）。改回 **`antd.Select` 多选下拉 + 按团队分组（`options` 分组）**，**每个菜单项行内直接显示** Worker 名 + 当前 qwenpaw 运行时版 `→ 可升级到最新版` + 可升级/最新/未知版本/探测失败标记（「检查更新」探测结果合入菜单项）；`showSearch` + `optionFilterProp="label"` 可搜索，`maxTagCount="responsive"` 自适应。选一个 = 单独升级。

**改进**
- **tsconfig 开启 `noUnusedLocals` + `noUnusedParameters`（死代码门，不靠纪律靠门）**：此前「干净靠纪律」——新门首跑即抓出 **37 处真死变量/参数/局部**（import、state、函数、未用形参），逐一清理：真死删、签名语义保留的形参用 `_` 前缀。从此新增死代码 tsc 直接红。
- **全量屎山清理（对照 10-07 外部审计逐项复核，registry 优先于审计清单）**：① **7 个死脚手架文件**（`harness/entry-1322/1323/1324.tsx` + `page-*.html` + `archive/MermaidDagView-13.24.tsx`，零引用）`git rm`；② **13 个零调用假公共 API** 函数删除（memory 取数簇 5 件无 UI 承载 / upgrade 单探 3 件被 check-all 取代 / team-file 2 件被新端点取代 / controller-version / agent-id-list / channel-types）——**但 `fetchProjectsWorkflow` 被 api.ts 内部 `loadWorkflowProjectsRaw` 自引用，tsc 门当场抓回恢复**（零调用 grep 排除 api.ts 自身漏了内部自引用——门的价值实证）；③ **6 个孤儿导出类型**删除（Memory 系列 / ControllerVersion / Upgrade 单探 3 件 / UpgradeGate 系列），共享类型（`MemorySection`/`TeamsRoomsResponse`）保留；④ **15 个根目录旧 ZIP 归档**到 `archive/`；⑤ **`PREEMBED-EXEMPT.md` 豁免清单优先**——审计误标 `sendInboxNotify`(P1 预留) / `fetchTeamsRooms`(P2 历史替代) 为死码，**registry 在册绝不删**（外部审计没读豁免清单的疏漏）。
- **docs 同步 + 版本三源对齐**：`plugin.py` 模块 docstring 能力清单补全（注册了 4 组 startup/shutdown 背景钩子：地址自动重排 / 收件箱审批桥 / Matrix 代理保活 / 配置权限 600，原只列 3 个用户面能力）；**修复 15.28 漏 bump 的 Python 源**（plugin.json/package.json=15.28 但 `__init__.py` 还停 15.27，三源一致性门正确抓出）——三源统一 15.29。
- **181 审计性能项复核（结论：多为已解决/非真问题，不打地鼠）**：① 「4 处永活轮询」→ 已被统一 `usePoller` 门控体系解决（内置 `!document.hidden`，文档隐藏即停，注释自证「后台零负载」；剩余 always-on 都是合法根级件 index backstop / authPoller 会话保活）；② 「无虚拟滚动」→ 三个最长列表都已 bounded（RoomChat 服务端 `limit`+load-more 前插 / KB 文件 `limit=80`+`maxHeight` / 版本表 ≤30 行），上虚拟滚动库=高风险大改换零收益，**知道什么时候停**。

**验证**：tsc 0（含新 noUnused 门）· vite build 单文件 1,958 kB · **pytest 447/447**（零回归）· i18n 门 1692 键 · 敏感扫 0 · 版本三源一致（15.29）· 真机 E2E：qwen-code settings `model:{name}` 写入 → 读回 `{'name':...}` 一致（对象格式正确落盘），超时读回验证链成立。

## 0.5.0-beta.15.28（2026-10-18 · LLM 流式超时预填真值 + Coding CLI 空配置可设 + 运行时升级单模式退役（团队分组+当前版本+可升级标记）+ 场景模板撤除）

本批 = 15.27 使用反馈 6 件：LLM 调优两个流式超时字段没预填充当前值 / Coding CLI 配置为空时无法设置 / 目标版本菜单要默认收起 / 选 Worker 要按团队排列并显示当前版本和是否可升级 / 单独升级去掉（批量选一个=单独）/ 场景模板撤除（正式承载待 AgentCom 成熟后放团队管理）。

**修复**
- **LLM 调优「首段输出超时 / 输出中断超时」预填充真值（Worker 详情「LLM 调优」段）**：这两字段在 Worker 覆盖与团队默认都为空时由 worker-entrypoint 的 `AGENTTEAMS_LLM_STREAM_TIMEOUT_S` 兜底（实盘 300s，controller 覆写时 hot-apply 进容器 env），原预填链只有 Worker→团队→registry 三层、stream 组无 registry 固定默认 → 恒空。新增**第四层「运行时 env 实际生效值」**：展开面板时经 `GET /workers/{name}/runtime-env`（15.27 端点，只读脱敏）实读 `QWENPAW_LLM_STREAM_FIRST_CONTENT_TIMEOUT / _IDLE_TIMEOUT` 容器实际值并入预填链（worker 覆盖 → 团队 → env 实际值 → registry 兜底）；保存后自动重读 env（hot-apply 生效回读真值）。拉取失败（L2 只读 / 旧 Controller）优雅回退原三层。逻辑门 8 断言全绿（覆盖优先级 / diff 免冗余 / startup 组不受影响）。
- **Coding CLI 配置为空时也能设置（Worker 详情「编码 CLI」段）**：容器重建后 CLI 重装不生成 `~/.qwen/settings.json`（controller 契约 `exists:false, settings:{}`），原空态只有提示文案、模型行被隐藏 →「已经安装了也无法设置」。**空配置也渲染结构化编辑器**：模型行常显（列表选择 + 自由输入），**填模型名保存即 PUT merge 创建 settings 文件**（controller 端 read-modify-merge + 原子写，空文件可创建）；其他字段建后在表单自然出现。配套文案改为「尚无配置文件——填模型名并保存即创建」。

**改进**
- **运行时升级「目标版本」默认收起（运维页）**：版本表格不再挂载即展开 + 即发 PyPI 代理请求——首行只显示「目标版本」+ 已选版本 tag + 「版本表」按钮，点击展开选版本（首次展开才拉列表，「刷新」手动重拉）；收起态保留「刷新」入口。
- **选 Worker 升级按团队排列 + 行内显示当前版本与是否可升级**：多选下拉改为**按团队分组列表**（controller `/workers` 的 `team` 字段分组，空=未分组，组间按团队名排序）；每行 = 复选框 + Worker 名 + **当前 qwenpaw 运行时版**（「检查更新」探测结果直接合入行内，未探测前用缓存秒回）+ **可升级 / 最新 / 未知版本**标记（→ 目标版本提示）。勾选即参与批量升级——**选一个就是单独升级**。
- **单独升级模式退役**：「单 Worker / 批量」切换移除，统一为上述团队分组列表（单 Worker 的轻探/预检 gate 段随之退役——批量流的 check-all + 二次确认已覆盖其能力面；逐 worker job 跟踪卡片保留）。
- **Coding CLI 场景模板撤除**：六场景 preset 按钮 + 建议清单区移除（场景模板的正式承载在 AgentCom 团队管理成熟后）；`codingCliPresets.ts` 六场景数据与 applyPreset 链路一并删除（-250 行）。

**验证**：tsc 0 · vite build 单文件 1,956 kB · **pytest 447/447**（零回归）· i18n 门 1685 键 0 缺 0 重 0 空（清理 14 个模板死键 + 新增 3 键）· LLM env 层逻辑门 8/8（esbuild 真代码）· 敏感扫 0 · 版本三源一致（15.28）。

## 0.5.0-beta.15.27（2026-10-18 · 运行时环境变量预填充 + 检查更新 v3（批量+缓存）+ 目标版本表格 + Coding CLI 模型列表选择）

本批 = 15.26 使用反馈 4 件（QwenPaw 运行时环境变量没预填充 / 检查更新还是很慢 + 选版本应该有个表格 / Coding CLI 设置没接入 + 模型选择应该像 Worker 那样有列表）+ 全量交叉检查。

**新增**
- **运行时环境变量预填充（Worker 详情「环境变量」段）**：新增只读端点 `GET /workers/{name}/runtime-env`（L1 only），经 Controller Docker API 代理 `docker exec` 读**容器 PID 1 实际生效环境**（`/proc/1/environ`，命令固定常量零注入面）。**根因**：Controller `GET /workers/{name}` 详情响应**不回显 `env` 键**（实盘 v1.2.5 实测 detail keys 无 `env`，写路径 `PUT env` 可用）→ 原「自定义变量」区恒空，误判「没配置」。面板新增**「运行时环境」只读区**（懒加载：首次展开才拨号）：展示 QwenPaw_* / AGENTTEAMS_* / 镜像内置 + 已保存自定义变量的**实际生效值**（预填充正源），**敏感键默认脱敏**（`TOKEN/SECRET/GATEWAY_KEY/PASSWORD/…` → 前 4+…+后 4），勾选「显示明文」才 `?reveal=1` 拉明文；支持键名过滤 + 分组（QwenPaw / 平台注入 / 其他）+ 刷新。「自定义变量」区补注：Controller 当前不回显已保存值，保存后以运行时环境为准（容器重建生效）。
- **检查更新 v3（运维页「运行时升级」，一次调用全量本地匹配，冷 6s / 暖 8ms）**：新增 `GET /upgrade/check-all`（L1 only）——服务端对全部 Worker **`asyncio.gather` 真并行轻探**（semaphore 限并发 10）读容器内 qwenpaw 运行时版 + 拉 PyPI 最新稳定版，**逐 Worker 服务端 10 分钟缓存**（升级 run 启动后逐 Worker 失效）+ **worker 列表 60s 缓存**（29-worker 集群该端点实测 2–2.9s，缓存后重复点击三重全命中）。探测命令**廉价化**：主路径读 `qwenpaw-*.dist-info/METADATA` 的 `Version:`（**不起 Python venv**，真机 0.84s vs venv-importlib 2.37s；dist-info 缺失时回退 venv-python），glob 置于双引号外（引号内不展开）。**冷启动 41.6s → 5.9s（7×），暖态 0.008s（8ms）**。前端「检查更新」= **单次调用** + 本地 `compareVersions` 匹配（最新 / 可升级 / 未知 + 逐 Worker 探测失败降级不阻塞整体）；**二次点击 = 命中缓存零 exec（毫秒级）**。运维 tab 激活后**后台延迟 3s 预取**（让出首帧），让首次点击大概率也快。单 Worker 轻探（`/upgrade/check`）与 check-all **共享同一份探测缓存**。取代 15.26 的「N×前端逐 Worker 轻探」。
- **目标版本表格（版本选择，替代自由文本输入）**：新增 `GET /upgrade/versions`（L1 only）——PyPI `releases` 字典按上传时间倒序取前 30 条，每项 `{version, upload_time, size, prerelease, yanked, is_latest}`（预发布判定按版本段匹配 `a/alpha/b/beta/c/rc/dev/pre/preview`，post-release 不算），**与 `/upgrade/latest` 同一份 PyPI 缓存**（零额外网络往返）。前端 `VersionTablePicker`（antd.Table 单选行 + 版本/发布时间/大小/标记四列）替换两处目标版本自由输入；「自定义版本（高级）」保留为任意 tag 兜底。

**改进**
- **Coding CLI 模型列表选择（Worker 详情 Coding CLI 段）**：设置树编辑器新增**模型专行**——与 Worker 模型选择**同一正源** `useModelUnionOptions`（候选 = SGLang 在服 ∪ 当前在用 ∪ 网关 alias 分组）的 `AutoComplete`（列表点选 + 自由输入兜底），**写前校验** `validateModelValue`（路径/URL/空格=error 阻止保存，不在在服列表=warn 放行提示）。保存时按 diff 写入 `model.name`（留空=清除覆盖回退 CLI 默认），**保存摘要回读**（动了模型=明示新值 / 已清除）。CLI 卡片行内新增**模型徽标**（settings 加载后显示当前生效模型，与 Worker 模型列徽标语义一致）。**清理**：删除声明后从未使用的 `modelName` 死 state（15.26 遗留）。

**修正**
- **pytest 缓存隔离扩域**：`upgrade_api` 新增模块级 `_probe_cache`（轻探 10min 缓存）后，同 Worker 名的相邻测试会命中上一测缓存（如 `test_check_light` 后 `test_check_light_unsupported_image` 拿到旧 HAS/HAS）——`conftest._clear_module_caches` 从「仅 router 模块」扩到「router + 全部域模块」的 `*_cache` dict，自动纳入未来新增的模块级缓存。

**验证**：tsc 0 · vite build 单文件 1,978 kB · **pytest 447/447**（+13 新：check-all 200/缓存零 exec+worker 列表缓存/run 失效/PyPI 降级/versions 倒序+预发布+撤回/断网 502/runtime-env 200+脱敏+reveal+403+400/轻探共享缓存）· i18n 门 1696 键 0 缺 0 重 · 敏感扫 0 · 三源版本一致（15.27）· 真机 E2E（29 worker 集群）：check-all 冷 5.9s（原 41.6s）/暖 8ms，29/29 探测到版本；versions 10ms 返回 30 行（最新 2.2.2 + 预发布 2.2.2b6…）；runtime-env 真机脱敏+reveal。

---

## 0.5.0-beta.15.26（2026-10-17 · 检查更新简化 + Coding CLI 结构化设置表单 + 设置响应解包修正 + LLM 调优生效值预填）

本批 = 15.25 使用反馈 4 件（检查更新太慢 / Worker 不占整行 / LLM 调优要预填当前值 / Coding CLI 设置要结构化 + 守 L1/L2 分权）。

**改进**
- **检查更新简化（运维页「运行时升级」批量模式）**：原「检查更新」= 每次对每个 Worker 逐个 `docker exec` 轻探（N 个 = N×延迟，慢的根因）。现改为——**当前版本** = 各 Worker 容器内 qwenpaw 运行时版（首次探一次后**模块级缓存**，后续检查秒回，不再逐次 exec）；**最新稳定版** = 单次 PyPI 查询（**新端点 `GET /upgrade/latest`**，L1 only，服务端 10 分钟缓存，断网回退旧缓存并标 `stale`）。逐 Worker 本地版本比较（`compareVersions`）出「最新 / 可升级 / 未知」状态。**关键定案**：Worker 镜像 tag（如 `v1.2.5`）是 AgentTeams 镜像版，≠qwenpaw 运行时版（如 `2.2.1`），拿镜像 tag 比 PyPI qwenpaw latest 恒误判「可升级」——故当前版本正源是容器内 qwenpaw 版（`/upgrade/latest` 实测 PyPI 最新 `2.2.2`、集群容器内 `2.2.1`）。升级成功后自动清该 Worker 缓存（版本已变，下次重探真值）。
- **Coding CLI 结构化全设置表单（Worker 详情 Coding CLI 段）**：原设置编辑 = 模型名输入 + 密钥栏 + **自由 JSON 补丁**（松散式）。现新增**结构化树编辑器**——递归渲染 settings 树：脱敏密钥 → 密码框（留空=保留已存 / 输入=替换）、对象 → 分组下钻、数组 → JSON 文本、标量 → 类型化输入（布尔开关 / 数字 / 字符串）。**免硬编码各 CLI schema**（qwen-code / opencode / qoder 的 settings 是各自 CLI 自有 JSON，无固定 schema，动态渲染任意字段）。**网络传输减**：保存只发**叶子级 diff 补丁**（只发改动的字段）+ **PUT 响应直接复用**返回的合并后 settings（免再 GET 重拉一次全量）。只读态（L2）整表单禁用。

**修正**
- **Coding CLI settings 响应解包（wrapper-unwrap，真 bug）**：settings 端点真实响应是 **wrapper** `{cli, exists, path, settings}`（`settings` 子树才是配置文件的真树，脱敏哨兵在树内），而非裸树。旧代码把 wrapper 当树用 → ① 模型名恒读空（读 `wrapper.model` 而非 `wrapper.settings.model`）② 密钥字段路径多一层 `settings.` 前缀（会把密钥写到错误嵌套）。现 unwrap 到 `.settings` 作树，diff/密钥补丁按「配置文件相对路径」发（Controller 对真树 deep-merge）。GET/PUT 两端加防御（无 `settings` 键 → 空树，不炸）。

**LLM 调优**
- **生效值预填（Worker 详情「LLM 调优」卡）**：原只显示 Worker **显式覆盖**（未设 = 空 = 灰显 registry 默认）。现展开时拉该 Worker 所属团队 → **解析当前生效值**（Worker 覆盖 → 团队默认 → QwenPaw registry 兜底）预填进字段（看到的是实际生效值，非默认）。写语义改字段级：改值 = 写 Worker 覆盖；改回继承值 = 清除覆盖（不写冗余）；不动 = 无 diff。拉团队失败不阻塞（退化为 Worker → registry 两级）。

**分权（查 Controller 源码定案，无需改前端）**：Coding CLI 面由**服务端强制**——L1（admin/manager）全量 + 读写；L2（team leader）仅自己团队 scope + **只读**（settings PUT / install 返 403）；L3（human）同 L2 团队 scope。前端保持「假设可写 + 403 → 整面只读」既有模式（已正确）。

**验证**：tsc 0 · vite build 单文件 1,965 kB · pytest 434/434（含新增 `/upgrade/latest` 5 例：L1 门 / 成功 / 缓存命中不重复拨号 / 断网回退 stale / 无缓存断网 502）· i18n 门 1672 键 0 缺 0 重 · 敏感扫 0（源码 diff 0 个人标识 / 0 内网 IP；dist 0 内网 IP）· 三源版本一致（15.26）。

---

## 0.5.0-beta.15.25（2026-10-17 · 集群版本卡 + 逐 Worker 运行时升级重接 + LLM 调优面板 + 运行时批量升级 + Coding CLI 检查更新/升级 + 编码执行记录归 Worker 会话）

本批 = 消费 AgentTeams 1.2.5 三块新能力（集群版本可观测 / 运行时在线升级 / LLM 调优）的插件侧 + 编码 CLI 管理面增强。

**新增**
- **集群版本卡（运维页，新端点 `/cluster-info`，L1 only + 10 分钟缓存）**：运维页状态网格上方新增两张版本卡，显示集群两套系统的**真实版本**——「AgentTeams 版本」= agentteams-controller **镜像 tag**（发布版本；`/api/v1/version` 硬编码返回 `dev`，不可用，故走镜像 tag 正源）；「Higress 版本」= 三级探测（容器内 `/etc/higress_version` 文件 → `HIGRESS_VERSION` env → null），**绝不猜**——探测不到显示「—」（悬停看原因，不报错；Higress 无 console REST 版本端点，404 已核）。同时移除团队管理页头的版本徽章（单一信息源，避免两处漂移）。
- **逐 Worker 运行时升级重接（修 v1.2.5 打包缺口）**：原设计代理容器内 `agentteams-upgrade` 插件（127.0.0.1 回环），但 v1.2.5 的 `_prepare_default_plugins` 从未注册该插件（打包缺口，镜像内已核）→ 回环恒 404，结构性死路。现重接为**直接 `docker exec` 内置升级脚本**：「检查更新」= 轻探（当前运行时版本 + 检查脚本可用性，venv python 执行——系统 python 缺 `qwenpaw_worker` 包，已核）；「触发升级」= 分离执行 `upgrade_qwenpaw_runtime.sh --phase pre-restart`（显式绝对路径 `--state-file`/`--pending-file`——docker exec 的 env ≠ app 进程 env，默认路径会把 pending.json 弄成孤儿）；「状态」读磁盘 state 文件 + pending.json（真值，重启后仍存）。**QwenPaw-only 门控**：非 qwenpaw runtime 的 Worker 明确返回 400（带原因）。worker/version/job_id 在拼命令前正则校验（注入面收口）。17 单测（L1 门 / 轻探·全探 / 检查器缺失 404 / qwenpaw-only 400 / 注入 400 零拨号 / run 分离命令形状 / 状态解析 / job_not_found 404）。
- **LLM 调优面板（Worker 级 + 团队默认，双层，AgentTeams 1.2.5+）**：把 dashboard 的 LLM 调优搬进工作台，覆盖继承链全层（Worker 覆盖 → 团队默认 → QwenPaw registry 默认）。10 个 `llm*` 字段，字段级 diff PUT（省略 = 保留 / 空串 = 清除回落 / 值 = 覆盖）；**全字段 L1 only**（L2/L3 账号整段只读，不报错）；2 个 stream 字段热生效（不重建容器）、8 个 startup 字段投影进 env 需容器重建才生效（界面标注）。Worker 详情「LLM 调优」卡（宽屏内联 + 竖屏 sheet，**可折叠**——默认收起、首次展开才惰性加载省请求，与同轨「运行配置 / 环境变量与网关探测 / Coding CLI」段头 x=33 轨对齐）；团队管理 CRD 编辑弹窗「团队 LLM 调优」段（同款字段网格，字段级 diff 并入团队更新体，整组校验）。
- **运行时批量升级（运维页「运行时升级」面板新增「批量」模式）**：面板顶部加「单 Worker｜批量」切换（单 Worker 原流程不动）。批量模式可多选 qwenpaw Worker——点「检查更新」逐个轻探各 Worker 当前运行时版本与就地升级可用性（顺序执行，避免拨号风暴）；填目标版本后「批量升级」按**顺序**触发（一次一个 Worker，避免容器重启互扰），逐个跟踪 job 状态（阶段 / 起止 / 日志尾部），启动自检失败自动回滚——与单 Worker 同款两阶段语义，触发前二次确认。
- **Coding CLI 检查更新 + 升级（Worker 详情 Coding CLI 段）**：段头新增「检查更新」——由**插件后端（宿主）** server-side 查各 CLI 的 npm registry 最新版本（新端点 `/coding-cli/latest`，L1 only + clis 白名单 + 固定 npmjs base 防 SSRF + 5 分钟缓存），**不再让浏览器直连 registry**（操作机在内网可能连不上外网 registry；宿主也连不上时逐项优雅降级为「registry 不可达」，仍可手动填 tag 升级）。每个已装 CLI 的版本徽标旁显示「有更新 → X」/「已是最新」/「registry 最新 X」。已装 CLI 新增「升级」按钮（按所选版本 tag 重装，空 = latest）；版本输入框改为「版本 tag（安装/升级）」语义。**升级仍是发一条 install 指令（消费上游 1.2.5 #1360），无新机制。**
- **编码执行记录归入 Worker 会话区**：运维页移除「编码执行记录」段；Worker 会话抽屉新增第三个 tab「Coding CLI」——与 Active / Archived 会话并列，按当前 Worker 过滤其编码 CLI 执行记录（1.2.5+ 只读 transcript），30 秒可见门控静默轮询（切走即停），点开任意一条看完整日志。数据源与渲染件同运维页同源复用（不漂移）。

**验证**：tsc 0 · vite build 单文件 1,960 kB · pytest 429/429 · i18n 门 1661 键 0 缺 0 重 · 敏感扫 0 · 三源版本一致（15.25）· dist 校验（含 `coding-cli/latest`、`0.5.0-beta.15.25`×2、浏览器直连 registry URL 已删）· 新端点单测：`/cluster-info`（镜像 tag 正源 / 三级 Higress 探测 / L1 门 / 缓存）+ `/upgrade` 重接（17 例）+ `/coding-cli/latest`（8 例：L1 门 / 成功 / 白名单 400 / 缓存 / refresh / registry 500 降级 / 非 JSON 降级 / 子集）

---

## 0.5.0-beta.15.24（2026-10-17 · 逐节点运行时版本 + 设置页两套认证分家 + Coding CLI 管理）

**新增**
- **Worker「运行时版本」改为容器内实测（逐节点探测）**：团队管理页展开任意 Worker，「运行时版本」现在显示该 Worker 容器内实际运行的运行时版本（如 QwenPaw 2.2.1、OpenClaw x.y）——由 Controller 代理容器内执行 `--version` 探测（10 分钟缓存），覆盖 qwenpaw / openclaw 等 runtime 族。宿主上的 QwenPaw 版本与容器内可能不同（如宿主 2.2.2 vs 容器 2.2.1），所以必须逐节点探测而不是读宿主。原「运行时版本」标签显示的其实是 Worker 镜像 tag，语义不准——现在拆成两项：「AgentTeams 版本」= Worker 镜像 tag（CRD image 正源，悬停看完整镜像引用），「运行时版本」= 容器内运行时实测版本。Manager 表的「版本」列同步改名并显示 tag。旧版本 Controller 不提供探测时显示「—」（悬停看原因，不报错）。
- **Coding CLI 管理（Worker 详情新段，AgentTeams 1.2.5+）**：逐 Worker 管理 qwen-code / opencode / qoder 三个编码 CLI——安装（可钉版本，空=latest）、升级、卸载（二次确认），长任务在目标 Worker 容器内执行，面板自动轮询至完成（失败显示 stderr 尾部）。设置编辑：改模型名、填密钥（读回服务端脱敏永不回显，留空=保留已存值）、可选 JSON deep-merge 补丁。内置六个场景 preset（前端/后端/数据/iOS/嵌入式/最小形态）——套用只写模型名等 settings patch；工具链共享卷、环境变量、MCP 只生成「建议清单」需人工确认，绝不自动执行。L2 账号整段只读；旧版本 Controller 显示升级提示（不报错）。
- **设置页两套 L1 认证分家**：Controller 管理员 token（L1 管理面）与 Higress Console 账号+密码（模型面）是两个独立系统的凭证，原先 Higress 段嵌在「L1 管理面」单选模式里，切到 Matrix 登录（L2）就整段隐藏，看起来像一套体系。现在 Higress 段改为独立段——与 L1/L2 模式无关常显，标题与说明明确「即使某部署中两者恰好同值，它们仍是两个不同系统的凭证——不可互相替代」，验证失败回报各归各段（Controller 失败报 Controller 段、Higress 失败报 Higress 段）。

**改进**
- **Worker 详情五段段头对齐**：「运行配置 / 环境变量与网关探测 / Coding CLI / 资源管理 / 工具执行安全」五段图标-标题间距统一，折叠/展开两态标题 x 位置不漂移（段头 x=33 轨）。

**验证**：tsc 0 · vite build 单文件 1,927 kB · pytest 412/412 · i18n 门 1589 键 0 缺 0 重 · 敏感扫 0 · 节点版本端点 10 单测全绿（镜像 tag 正源 / exec 探测 / 缓存 / L1-only 403）

---

## 0.5.0-beta.15.23（2026-10-17 · Worker 详情版本显示 + 拓扑段对齐）

**新增**
- **Worker「运行时版本」**：团队管理展开任意 Worker，信息网格新增「运行时版本」项——显示该 Worker 运行镜像的版本 tag（如 v1.2.5），悬停可见完整镜像引用（registry 路径 + tag）。旧版本 Controller 不提供该字段时显示「—」（不报错）。
- **团队管理页「AgentTeams 版本」徽章**：页面右上显示 AgentTeams Controller 版本（/api/v1/version 端点值；源码构建显示 dev）与部署模式，悬停说明各节点实际发布版本在哪看（Worker 详情「运行时版本」/ Manager 表「版本」列）。

**改进**
- **Worker 详情拓扑段对齐**：「运行配置 / 环境变量与网关探测 / 资源管理 / 工具执行安全」四段统一为同款卡片行——左缘、边框圆角、图标 x 位置逐行对齐，折叠/展开段头标题字号一致，拓扑结构视觉上更严谨。

---

## 0.5.0-beta.15.22（2026-10-17 · 适配 AgentTeams 1.2.5 + 独立模式两轴宿主契约）

**本轮 = 适配 AgentTeams 1.2.5 新能力（三块此前只能从命令行侧看到的东西，现在在界面上直接可见可操作）：① 编码执行记录查看器——委托给编码 CLI 的每一次执行都有记录可回看；② 运行时升级面板——本宿主 QwenPaw 运行时的预检、升级与升级过程跟踪；③ Worker 环境变量与网关探测——每个 Worker 的自定义环境变量可编辑，模型/MCP 网关连通性可一键探测。**

**另含独立模式适配的插件侧（配套 QwenPaw 手机版本地插件宿主壳 v8）：宿主环境契约从 `isOffline` 单布尔升级为两轴模型——轴 A 宿主形态 `host.env.kind`（server/local/desktop，声明式，决定插件后端在不在）＋ 轴 B 能力位 `host.env.caps`（net/secureStore/notify，探测式，端侧桥提供什么）；同时 UI 与代码里的「离线」一律改称「独立」（离线只保留给连通性语义）。**

**新增**
- **Worker 环境变量与网关探测（Worker 管理页新段，1.2.5+）**：展开任意 Worker 可编辑其自定义环境变量——添加/删除键值行，键名规则与系统保留键服务端同款校验；保存为整块替换语义（删除一行=移除该键，清空全部需二次确认），保存后容器重建生效（进行中的任务可能中断，界面明示）。同段内还有「网关探测」：用该 Worker 已保存的模型/MCP 配置与其身份向网关发一次最小请求，验证 Consumer 授权、路由与上游连通，结果显示成功与否、延迟与消费者名——服务端只用已持久化配置拨号，不改动任何配置。仅管理员/Manager 账号可见（L2 账号与旧版本 Controller 自动隐藏该段，不报错）。
- **编码执行记录查看器（运维页新段）**：1.2.5 起，Worker 每次执行编码 CLI 任务（Claude Code / Codex 等）都会留一份执行记录与原始日志。现在在运维页直接看——列表按时间倒序，显示执行时间、所用 CLI、Worker、状态、退出码与日志大小；点开任意一条看详情：元数据网格、本次执行的输入（prompt，仅在记录可读时显示）、完整原始日志。无记录时显示空态；Controller 旧版本未开放该能力时显示提示（不报错）。
- **运行时升级面板（运维页新段）**：本宿主 QwenPaw 运行时的一键升级入口。先做只读预检——显示当前版本、可升级候选（含预发布标记与推荐标记）、每个候选的四道门控（C1 版本解析 / C2 依赖钉定 / C3 兼容补丁 / C4 可选依赖，悬停看证据）与预检告警；确认升级后进入两阶段就地执行（失败自动回滚到旧版本），面板实时跟踪 job 状态（阶段 / 起止时间 / 日志尾部）。触发升级会重启容器并可能中断在跑任务，所以有二次确认。宿主未内置升级服务的实例（旧镜像）显示提示（不报错）。
- **两轴宿主契约（hostEnv.ts）**：`hostKind()` / `hostCaps()` / `isLocalHost()`。旧 shell 无 env 字段时回退 `isOffline` 布尔（15.12 行为）；console 宿主两者皆无 → server，在线路径零改动。入口分流（index.tsx）与配置域模拟层（api.ts → localConfigBackend）统一改用该判定。

**重构（命名与结构，行为不变）**
- `offlineBackend.ts` → `localConfigBackend.ts`、`WorkbenchOfflinePage.tsx` → `StandaloneConfigPage.tsx`；页面标题「本地离线模式」→「独立模式（本机独立宿主）」，banner 文案同步。
- localStorage 持久化键值 `agentteams-qwenpaw-workbench:offline-config` 刻意不变（改键会丢已保存的连接配置），仅常量改名 `LOCAL_CONFIG_KEY`。

**修复**
- **版本号三源不一致**：本批初版包的后端 Python 版本常量漏随发布同步（宿主日志/selfcheck 打印旧版本而前端与安装目录已是新版本）。已同步，并新增三源一致性门（plugin.json / 前端 package.json / Python 版本常量恒等，漏同步即构建门红）。

**验证**：tsc 0 · vite build（dist 1,885 kB）· pytest 402 · i18n 门 1530 键 0 缺失 0 重复 · 敏感扫描 0 · 编码执行记录/运行时升级两面板真机浏览器实证 39 断言全过（列表/详情/空态/404 降级/触发流/轮询推进）· 环境变量与网关探测面板 UI 实证 22 断言全过（键校验三态/整块替换保存/读回基线/清空二次确认/模型探测成功卡/L2 遮蔽/旧 Controller 隐藏）· dist 进包核验（两轴判定代码/独立模式文案/存储键在包内）· 本地实装后 45s 稳态 +21 拨号（判据 <50）

---

## 0.5.0-beta.15.21（2026-10-16 · 知识图谱触屏手势 + 窄屏高度/切换钮修复 + 拓扑滚轮缩放）

**本轮 = 知识图谱 2D 视图补齐手指操作（双指捏合缩放 / 单指拖动 / 点选 / 双击聚焦）+ 窄屏（手机）下知识图谱两处修复（3D/2D 切换钮被挤出屏外、图谱过高占满整屏无法滚动页面）+ 工作流拓扑依赖图补鼠标滚轮缩放。**

**新增**
- **2D 知识图谱手指操作**：2D 图谱此前只能用鼠标操作（滚轮缩放/拖拽/点击）。现在手指也能用——双指捏合缩放（捏合中点锚定）、单指拖动平移、点按选中节点（与鼠标点击同语义：邻接高亮/详情/开文件、点簇根聚焦、点空白取消）、双击聚焦节点邻域。
- **拓扑依赖图鼠标滚轮缩放**：工作流拓扑的依赖图此前只能点工具条 ± 按钮或双指捏合缩放。现在鼠标滚轮也能缩放（光标位置锚定、与捏合同一缩放区间），配合已有的拖动平移/双指捏合，桌面与触屏操作都齐了。

**修复**
- **窄屏知识图谱 3D/2D 切换钮消失**：手机等窄屏下，图谱卡头部的图例、节点数与 3D/2D 切换钮挤在一行放不下，切换钮被挤出屏外——从 3D 点「回到 2D」之后就再也切不回 3D。现在窄屏下图例与节点数移出卡头（图例改在 2D 图内展示），切换钮恒可见。
- **窄屏知识图谱过高占满整屏**：窄屏下图谱高度（3D 480px / 2D 420px）占掉手机屏幕大半，页面没法滚动。现在窄屏下图谱高度降低（3D 300px / 2D 280px），页面可正常滚动。

**验证**：tsc 0 · vite build · pytest 393 · i18n 0 缺失 · 敏感扫描 0 · 冒烟 8 组

---

## 0.5.0-beta.15.20（2026-10-16 · 看板宽屏三列两行 + 卡片高度随内容动态）

**本轮 = 看板布局再调（宽屏 ≥950px 改三列两行、中间宽度保持两列三行、竖屏保持一列六行）+ 看板卡片被纵向压缩遮挡的根因修复（卡片高度随内容动态，文字不再被半行裁切）。**

**修复**
- **看板卡片被纵向压缩遮挡（根因修复）**：卡片正文（项目名一行）原用「两行截断」样式，但该截断样式在现行浏览器里实际未生效——退化成「固定最大高度 + 溢出隐藏」，两行之后会多露出半行残字（截图里「…整e」那种半行裁切），看起来就是卡片被纵向压住、内容被遮挡。现已把截断样式修成真截断（全站 8 处受益，不再露半行残字）；并且看板卡的项目名改为全文展示——卡片高度随内容自动长，任何宽度下内容完整不遮挡，列内超过约 3 卡（宽屏约 2 卡）时列内纵向滚动兜底。竖屏一列六行模式的卡片同用此修复。
- **看板宽屏三列两行**：宽屏（窗口 ≥950px）原为两列三行，现改为**三列两行**——状态列按 3 列排布、每列卡区限高约 2 卡，列=容器 1/3 宽，卡片更宽、文字行数更少。中间宽度（500–949px）保持两列三行，竖屏（<500px）保持一列六行，三种形态的识别断点（500/950）均有单测护栏。

**验证**：tsc 0 · vite build · pytest 393 · i18n 0 缺失 · 敏感扫描 0 · 断点冒烟 18 宽度

---

## 0.5.0-beta.15.19（2026-10-16 · 看板宽屏回两列三行 + 左栏名字自动换行）

**本轮 = 看板布局调回（宽屏的六列一行横滚改回两列三行，解决右列被裁切、卡内文字被裁）+ 三页左栏名字自动换行（项目/房间名不再被省略号截断，卡片高度随内容动态）。**

**修复**
- **看板宽屏回两列三行**：宽屏（窗口 ≥950px）原为「六列一行」布局（每列固定 250px + 横向滚动），整板 8 列要 2000px 宽才放得全——窗口稍窄右侧列（如「已完成」）被裁出视野，且 250px 列内卡片文字换行 3 行以上、被裁切。现在宽屏与中间宽度同为「两列三行」布局（列=容器半宽、整板不横滑、每列约 3 卡限高、超出列内纵向滚动）——窗口越宽列越宽，卡片不再挤、整板不再被裁。两列三行与竖屏一列两种布局的识别与实现本就正常，未改动。
- **三页左栏名字自动换行**：聊天页（群卡片/DM 卡/邀请卡）、产物页（项目/房间）、工作流拓扑与卡片视图左栏的名字，原为单行省略号显示——左栏可拖宽，但拖到多宽都显示不全。现在这些名字自动换行，任何宽度下都显示全名，卡片高度随换行行数动态伸展（项目卡视图的项目名原本就自动换行，三页左栏改为同款换行）。消息预览行与文件名明细行保持原单行样式。

**验证**：tsc 0 · vite build · pytest 393 · i18n 0 缺失 · 敏感扫描 0

---

## 0.5.0-beta.15.18（2026-10-16 · 横屏误判修复 + 知识库/技能中心简化 + 看板巨石拆分）

**本轮 = 修「横屏宽屏被误判竖屏」根因（Desktop OS 窗口模式下 2412px 横屏判成竖屏单列、全页拉长）+ 产品简化（知识库纯远端 / 技能中心只留上传）+ WorkflowBoard 巨石拆分（N-07）。**

**修复**
- **横屏宽屏误判竖屏（根因修）**：QwenPaw 宿主控制台的插件挂载兼容层用了 `display:contents` CSS（不产生布局盒、宽度恒为 0），插件的横竖屏判定沿父容器链取最小宽度时，恒被这层 0 宽拉成 0 → 2412px 横屏被钉死判成竖屏单列（产物/工作流拓扑/聊天/团队管理等全部拉长）。修复：判定遍历父链时跳过 0 宽层（0 宽层本就不约束子元素布局），任意窗口尺寸都取到真实可见宽并随窗口缩放跟随；另加「切 tab 强制重测」+「窗口焦点恢复重测」双兜底。自检诊断卡新增父链逐层宽度输出（0 宽层标注「不计」）——若再复发，一屏定位是哪层把可见宽拉低。

**简化（产品定案）**
- **知识库纯远端**：删「本机宿主 Agent」降级视图与「重新检测」按钮，只留远端团队知识库（Controller 直读 Worker 容器工作区）；远端不可用（无 token / L2 用户 / 无 Worker）时顶部给配置指引，不再降级本机。
- **技能中心删「技能目录」卡**：目录列表/搜索/下载不再呈现（团队实操价值低），只保留「上传技能（zip）」「新建自定义技能」两个入口；Worker 技能分配矩阵不受影响（仍走目录数据层取来源标签）。

**屎山清理**
- **看板 WorkflowBoard 4449 → 759L**：拆 `workflowboard/` 7 模块（DagTopo 607 / BoardView 446 / blocks 418 / panels 359 / timeline 174 / rail 137 / helpers 232 / types 28）；对外契约不变（default export + 具名 WfView）；行为零变（纯搬移）。

**验证**：tsc 0 · vite build 503 模块 · 敏感扫描 0

---

## 0.5.0-beta.15.17（2026-10-15 · 15.x 优化批：聊天文件引用 + 三大巨石拆分 + 审批色值收敛）

**本轮 = beta 15.x 的 UI/性能/技术债收口批：1 个新功能（#87 聊天引用团队共享工作区文件）+ 三大前端巨石拆分（CrdManage/KB/看板 layout）+ 审批严重度色值单源收敛。**

**新增**
- **聊天引用团队共享工作区文件（#87）**：聊天输入框可 `@` 引用团队共享工作区里的文件（FileRefPicker 选择器 + 连接器 `/team-files` 端点），引用以文件徽标呈现、发送时附带文件引用，接收侧可点开查看——补齐「聊天里直接引用工作区文件」的协作闭环。

**屎山清理（三大巨石拆分，行为零变）**
- **团队管理 CrdManage 2540 → 353L**：拆成 `crdmanage/` 15 模块（纯叶子 types/helpers/FieldLabel ← 4 个 hooks ← 8 个渲染组件 ← 主装配层），依赖单向无环；纯搬移 + 锚点定位 + 全标识符审计（0 UNEXPLAINED），主文件瘦为「props → 4 hooks → JSX」装配层。
- **知识库 KB 3162 → 142L**：双栏 KB 容器化 + 拆 9 模块（useKbColHeight 等高容器化），冒烟 160 断言全绿。
- **看板 layout-mode 抽纯模块**：横屏/竖屏布局判定抽成纯函数模块 + 断点回归冒烟（15.15 横屏回归修复的防回归护栏，667<800 不再被卷进竖屏堆叠）。

**修复**
- **审批严重度色值单源收敛（P1-6）**：SEV_COLOR 此前在通知中心/审批卡各持一份、首页又内联 `#ff4d4f` 漂移（同为 CRITICAL/HIGH 两种红）→ 抽 `util.ts` 单源（CRITICAL/HIGH=`#f5222d` antd error 红 / MEDIUM 橙 / LOW 绿），三处审批严重度消费统一走 `sevColor()`（各消费方回退色保留：通知中心灰、审批卡/首页橙）。

**验证**：tsc 0 · vite build 1,860kB · i18n 键全量 · crdmanageHelpers 冒烟 SMOKE_OK（esbuild transform 修脚本缺陷）· kbLayout2d 冒烟 160 绿 · 双态（竖/横）×双输入（触摸/鼠标）抽查·团队管理+工作流页零回归

---

## 0.5.0-beta.15.16（2026-10-15 · 审计面板 A7：消费上游 #1270 持久审计）

**新增「审计」tab——消费 Controller 持久审计存储读侧（上游 #1270 `GET /api/v1/audit`，MinIO JSONL 追加式，覆盖全部入口：dashboard / CLI / API）**

- **审计 tab（新增）**：治理事件只读面板，与 dashboard B6（audit-section）语义对齐但数据路径不同——插件无 BFF 层，前端经连接器 catch-all 直透传 `/api/v1/audit`，作用域由 Controller 服务端强制（**L1 全量** / **L2 `?team=` 必填且跨团队 404 反探测** / worker 身份 403 默认拒绝）。
- **作用域自适应**：团队选项由 Controller 按调用者作用域返回可访问团队（L1=全部、L2=本团队）——「token 即作用域边界」，前端零额外判定。L1 默认「全部团队」可下钻单团队；L2 自动锁定本团队并显「视图限定本团队」徽标。
- **过滤**：类型（全部/能力授权/审批级别/频道/来源）× 时间范围（1 天/7 天/30 天/全部）× 团队三维过滤；keyset 分页「加载更多」（游标走 ref 不进依赖链，防加载更多后被重置回首页）。
- **严重度派生**：Controller 事件无 severity 字段——从 action 语义推导（失败/拒绝/撤销/删除=错误；授权/增改/凭据写入=警告；读取/回读=信息），与 dashboard B6 归一化同思路。
- **诚实降级**：404=旧 Controller 无端点→版本门信息提示（升级后自动可用）；403=身份无权→权限提示；30s 自动刷新（tab 激活门控，切走即停）。

**验证**：tsc 0 · i18n 1,457 键 0 缺 0 重 0 空 · 实盘 audit 端点 200 有真实事件（channel 类目抽样核对字段形状：targetTeam/before/after 可空、capability 前缀、cursor 页满才有）· 三载体 15.16 同步

---

## 0.5.0-beta.15.15（2026-10-15 · 看板横屏回归修复 + 首页版本号）

**横屏看板回归修复：横屏手机（容器宽 500–950）此前被误归入竖屏堆叠布局（横屏 667<800 恒为「窄」，15.13 改 Jira 横滚时把横屏带一并卷进了竖屏交互）——现按实测容器宽三档分流：竖屏（<500）保持 15.11 移动布局；横屏/中间宽度（500–950）恢复「两列定宽网格 + 每列最多 3 卡、超出列内纵向滚动」（看板列固定大小、不压缩、不横滑）；桌面宽屏（≥950）保持 250px Jira 横滚。布局模式由容器实测宽驱动（手机旋转不触发窄/宽判定翻转，快照过期由 ResizeObserver 回调纠偏）。首页欢迎条身份行追加插件版本号（页头版本行竖屏被隐藏，此前手机上无处可查版本）**

- **工作流 · 看板（横屏回归）**：布局判定从「窄(<800)/宽」二档改为按**实测容器宽**三档——`stacked`（W<500，竖屏手机：状态列纵向堆叠全宽 + 列内 165px 卡行横滚，15.11 布局不动）/ `grid2`（500≤W<950，横屏手机 667 / 平板竖屏 / 中间宽度：两列定宽网格 `minmax(0,1fr)`，列=容器半宽**永不压缩、整板不横滑**；每列卡区限高 `min(40vh,320px)`≈3 卡，**超出列内纵向滚动**）/ `jira`（W≥950，桌面：8 列固定 250px 横滚 + 列等高，不动）。回归根因：15.13 为修桌面中间宽度挤竖条把 ≥800 一律改 Jira 横滚，但横屏手机 667px<800 恒判「窄」→ 拿到的是竖屏堆叠布局（横屏被搞烂）。布局模式现由 wrapRef 实测宽 + ResizeObserver 驱动——手机旋转 376↔667 不触发窄/宽快照翻转（两值都 <800），实测宽才是唯一正源。
- **首页 · 版本号**：欢迎条身份行（当前账号 · Controller 级别）末尾追加 `· v0.5.0-beta.x`——页头版本行竖屏被 `!narrow` 隐藏（省竖向空间），此前竖屏手机上插件版本无处可查；现首页恒可见，构建期注入、与页头同源。

**验证**：tsc 0 · 三载体 15.15 同步（plugin.json / 连接器 `__version__` / package.json）

---

## 0.5.0-beta.15.14（2026-10-15 · 竖屏第 9 批 + 离线诊断真拨号：看板细条根修 / clamp 统一 / 发送钮常显 / 话题窗鬼影修 / tab 滚轮 / 配置长 URL 折行 / 离线两步探测）

**竖屏第 9 批 + 离线诊断根修：看板卡「细条」（标题/项目名塌 0 高、只剩 tag 行）根修自卡容器 overflow:hidden + Chromium 154 clamp 双根因；8 处内联文字截断统一为全局标准类（跨 Chromium 版本安全）；聊天输入框发送按钮常显（空时 disabled、不再消失）；窄屏「话题窗鬼影弹出」修复（仅用户在窄屏显式打开的话题才允许自动弹 Drawer）；插件内所有「纯横向滚动条」统一支持鼠标滚轮横滚（全局委托、不抢消息列表、边界放行）；配置页长地址不再撑破窄容器；离线「连接测试」改为真两步探测（可达性 + 是否启用 CORS），分层归因并指向真实开关**

- **工作流 · 看板**：宽屏 / 横屏看板卡「细条」根修——卡容器 `overflow:hidden + display:grid` 使 grid 项 `min-height:auto` 塌 0（Chromium 154 下实盘 20 卡列每卡塌 18px），标题 / 项目名行塌 0 高、只剩 tag 行（即「挤在一起」）。去掉容器级 overflow，标题 / 项目名各自的 clamp div 自带 `overflow:hidden` 限高、tag 行 flexWrap，容器不再兜底。
- **全局 · 文字截断**：8 处内联 `display:-webkit-box + -webkit-line-clamp`（看板卡 / 全局消息搜索 / 通知中心）统一为全局标准类 `wb-clamp-1/2/3`——用标准化 `line-clamp` 属性（Chromium 135+）+ `max-height` 兜底（旧版退化为「硬截断不夹中间」），跨 Chromium 版本行为一致。
- **聊天 · 输入框**：发送按钮**常显**——输入框为空时 disabled（不发），不再随 draft 有无整块消失（旧写法空态整块消失，移动端误以为「没有发送键」）。
- **聊天 · 话题窗**：修「话题窗鬼影弹出」——宽屏窗口收窄时，宽屏内联打开 / 持久化恢复的话题会自动转成 Drawer 弹出；现记住「该话题是否用户在窄屏下显式打开」，仅此种情况才允许 Drawer 自动开，收窄窗口不再弹宽屏打开的话题。
- **全局 · 页签条**：插件内所有「纯横向滚动条」（顶栏 tab 条 / 视图切换 / 技能 tab 条 / antd Tabs nav 等）统一支持**鼠标滚轮横滚**——capture 阶段在 document 委托（一次覆盖全部），不抢消息列表（消息列表仍走纵向滚），横滚到边界且滚轮继续往外时放行（不 preventDefault，页面可正常滚）。
- **配置 · 连接测试（离线）**：离线「连接测试」改为**真两步探测**——① no-cors 探测 = 纯网络可达性（DNS / 路由 / TCP / TLS，「到达服务器但跨域被拦」返回 opaque 不抛错）；② cors 探测 = 服务端是否启用 CORS。分层诚实归因：不可达 = 地址 / 网络问题；可达但未启用 CORS = 浏览器直拨被拦，修复 = 在远程服务端配置 `QWENPAW_CORS_ORIGINS`（上游开关已存在），或在该服务端前配同源反代。离线横幅诊断文案同步修正。
- **配置 · 长地址**：配置页长 URL / 地址不再撑破窄容器（320 / 340 实盘实证横溢）——inline-block + max-width 100% 钳制、URL 内 break-all 断行。

**验证**：tsc 0 · vite build 单文件 1,836.12kB（gzip 513.72kB）· pytest 374/374 · i18n 1436 键 0 缺 0 重 0 空 · 敏感扫 0

---

## 0.5.0-beta.15.13（2026-10-13 · 竖屏第 8 批：拓扑标题随滚 + 技能详情弹窗 + 看板标准列宽 + 页签滑动根修）

**376px 实测第 8 批：工作流拓扑详情标题栏改随内容滚动（不再常驻顶部吃掉纵向空间）；项目看板宽屏/横屏改标准看板布局（状态列固定 250px 不被压窄、放不下一屏横向滑动）——超过三张卡的列在横屏被挤成一条线的问题根修；技能中心（资源管理 + 技能中心两处）技能卡面去描述，改每个技能卡「详情」按钮点开完整信息弹窗；竖屏资源管理技能 tab 的上传/新建按钮移到搜索框下方（不再超宽）；MCP 编辑按钮不再超出容器；运行配置 / 资源管理页签条滑动卡顿根修；配置页认证与登录的 Matrix 登录 / L1 管理面两按钮竖屏改纵向排列**

- **工作流 · 拓扑**：项目拓扑详情（干预/中断/依赖图/事件流）的**标题栏不再常驻顶部**，改为与下方内容一起滚动——竖屏下省下常驻占用的纵向空间，可滚动内容区更大。
- **工作流 · 看板**：宽屏/横屏的看板改为**标准看板布局**（Jira/Trello 同款）——各状态列**固定 250px 宽、不再按屏幕比例压缩**，列高随屏幕高度自适应，一屏放不下的列**横向滑动**查看。此前横屏/中间宽度下超过三张卡的列会被挤成一条窄线；窄屏（手机竖屏）保持移动端看板布局（列纵向堆叠 + 卡横向滑动）。
- **团队管理 · 技能中心（资源管理 + 技能中心）**：技能卡面**去掉两行截断的描述**——每个技能卡（分配卡与展开的物化层行）新增「**详情**」按钮，点开弹窗展示完整描述、来源、版本、运行时 / 装载渠道、使用方。竖屏下资源管理「技能」tab 的**上传技能 / 新建自定义技能两按钮移到搜索框下方**（搜索占整行、两按钮等宽并排），不再超宽挤出弹窗。
- **团队管理 · MCP**：MCP 服务行**编辑按钮不再超出容器**——长服务名 / 地址自动换行收缩，按钮恒在容器内。
- **全局 · 页签滑动**：「运行配置 / 资源管理」等弹窗的**页签条横向滑动卡顿根修**——触屏横滑手势直接声明为横向（免方向采样延迟）并切断滚动链（页签滑到头不再把弹窗内容带着滚）。
- **配置 · 认证与登录**：竖屏下「Matrix 登录（L2，默认）/ L1 管理面」两个长标签**改纵向排列**（宽屏保持横排分段控件），不再超宽。

**验证**：376px / 850px / 1440px 三档视口真数据实测逐项确认 + 宽屏回归 · tsc 0 · vite build 单文件 · i18n 1428 键零重复 · 敏感扫 0 · 运行时冒烟零错误

---

## 0.5.0-beta.15.12（2026-10-13 · 本地离线模式：数据域零拨号 + 配置域本地留存）

**插件在本地环境运行（本地插件宿主、无 QwenPaw 服务端）时的行为根修：503 刷屏从结构上消除——数据域（会话 / 聊天 / 工作流 / 产物）入口级不挂载，无任何数据接口拨号；配置域完整可用——连接配置可先填写并保存（本地留存、凭据脱敏），服务端就绪后经 Web 控制台「备份与恢复 → 导入」应用此配置。console 宿主（在线路径）行为零变化**

- **离线识别**：本地插件宿主 shell 暴露静态离线信号（`QP.host.isOffline`）；插件入口按此信号在渲染时分流——本地宿主挂离线页，console 宿主照旧挂全量工作台。同一份产物两端通用，在线路径零改动。
- **数据域**：离线页不挂载任何数据页组件——无拨号、无 503 报错、无轮询；离线横幅明确说明数据接口不可用的原因与配置的去向。
- **配置域**：离线页内嵌原设置面板，配置读写（GET/PUT）、导出/导入、连接测试、管理员验证走 localStorage 模拟层——凭据脱敏（回显 `***`、不回读明文）、地址条目位置配对合并、保存前凭据缺口拦截、字段枚举降级等语义与服务端连接器逐条对齐；已保存配置在重开插件后仍在（浏览器本地存储）。
- **连接测试（离线）**：各地址行如实报不可达（本地宿主无网络路径），生效地址 / 固定地址的口径计算与线上一致；管理员验证返回明确说明——连接配置可先填写并保存，连上服务端后再验证应用。

**验证**：tsc 0 · vite build 单文件（守卫全过）· 敏感扫 0

---

## 0.5.0-beta.15.11（2026-10-13 · 竖屏第 7 批：看板移动布局 + 产物长名换行 + 弹窗精修 + 容器宽度对齐）

**376px 实测第 7 批：项目看板窄屏改移动端看板布局（状态列纵向堆叠全宽、列内任务卡横向滑动，不再被挤成竖条）；产物页项目长名自动换行完整显示（不再撑宽/截断丢名）；「运行配置 / 资源管理」弹窗 tab 条支持横向滑动、技能列表卡片在弹窗内完整显示不裁剪；知识库视口高度改动态值（手机地址栏伸缩时不再撑出页面）**

- **工作流**：项目看板窄屏（手机竖屏）改为**移动端看板布局**——各状态列（待办/已派发/进行中/…）**纵向堆叠、占满屏宽**，列内任务卡保持固定可读宽度**横向滑动查看**（一次可见两张半，滑动手感与原生列表一致）。此前超过 3 张卡的列会被挤成一条竖线。
- **产物**：项目产物列表的**长项目名自动换行完整显示**（此前超出部分被挤成竖排或撑宽行）；文件名的长串同样换行不截断；产物区**宽度固定为屏幕宽**，内容再多也不产生页面横向滚动。
- **团队管理**：「运行配置 / 资源管理」弹窗内**顶部页签条支持横向滑动**（窄屏放不下时不截断不丢失，末尾页签可从溢出菜单进入）；技能列表卡片在弹窗内**完整显示**——名称、来源标签、说明文字正常换行排布（此前说明文字被挤成单字竖排或超出弹窗被裁）。
- **全局**：各页面容器宽度统一对齐屏幕宽度（含内边距），内容超宽时页面**不再出现横向滚动**；知识库两栏高度改用动态视口值（手机地址栏展开/收起时高度跟手，不再顶出页面）。

**验证**：376px 手机视口真数据实测（看板 / 产物 / 两弹窗 / 页面零横向滚动）+ 1280px 宽屏回归零变化 · tsc 0 · vite build 单文件（468 模块）· 敏感扫 0

---

## 0.5.0-beta.15.10（2026-10-13 · 竖屏第 6 批：上一批 4 件复现问题源码级修复 + 主页工作流卡）

**376px 真机复测第 6 批：上一批报「已修」仍复现的 4 件全部源码级修复——团队管理「运行配置/资源管理」弹窗横向拖拽根因（表单行 150px 固定 label 列 + 140~220px 固定宽控件超弹窗内容宽）改为窄屏纵向布局 + 控件限宽到弹窗；工作流项目拓扑（依赖图）窄屏自动缩放到容器宽（整图一屏可见）+ 节点标题自动换 2 行；看板任务卡 worker 标签自动换行不撑破卡片；拓扑详情标题栏改不透明实底（旧「不透明」实际用的半透明色）滚动不再重叠；团队管理拓扑树 meta 行窄屏整组换行**

- **团队管理**：「运行配置 / 资源管理」弹窗窄屏**不再横向拖拽**——表单行（label + 控件）窄屏**自动转纵向**（label 上、控件下整宽），所有下拉/输入控件**宽度限制到弹窗内容宽**（此前 150px 固定 label 列 + 220px 固定控件合计超出 ~280px 弹窗内容宽，这是横向拖拽的根因）；弹窗内所有容器贴紧弹窗宽度。拓扑树 Worker 行的次要信息（模型/运行时/版本/MXID/spawns 徽标/私聊按钮）窄屏**整组换到第 2 行**，MXID 长串可断行。
- **工作流**：项目拓扑（依赖图）窄屏**自动适配容器宽**——DAG 布局宽（多列 × 200px 节点）超出屏幕时自动缩小到整图一屏可见，捏合/按钮可放大细看（复位 = 回到适配缩放）；DAG 节点标题**自动换 2 行**（此前 14 字硬截断）；拓扑详情**标题栏不透明实底**（上一批误用半透明卡片色，滚动内容仍透出重叠），滚动不再与内容重叠；工具栏**返回按钮恒在最左**、「项目 (xx)」在其右侧；看板任务卡 worker 标签**自动换行/断词**，不再超出卡片容器。
- **主页**：新增「工作流」快捷卡（一键进入项目进展与任务拓扑）。

**验证**：tsc 0 · vite build 单文件（468 模块）· 敏感扫 0

---

## 0.5.0-beta.15.9（2026-10-13 · 竖屏第 5 批：输入框重构 + 文件气泡重排 + 拖窗卡顿根修）

**376px 实测第 5 批：聊天输入框重构（附件/发送内联两侧、删表情、长文本自动增高到 5 行封顶）、文件气泡重排 376 不再挤、紧凑头再收窄 + 返回钮放大；工作流工具栏合并一行 + 看板卡自动换行 + 拓扑返回上提；产物项目拓扑固定屏宽；团队管理弹窗内容贴宽 + tab 条吸顶；主页 7 卡窄屏双列；拖窗口卡顿根因修复**

- **聊天**：输入框行重构——**附件按钮在左、发送按钮内联到输入框右侧**，**表情按钮删除**；输入框上方的小横条（原手动拖高把手）删除，长文本**随内容自动增高、最多 5 行封顶**（不再手动拖）。文件气泡重排为两行——名称行（图标 + 文件名完整换行 + 尺寸）与操作行（下载/查看右对齐），376px 宽度不再挤成一团。竖屏头部再收窄、内容**纵向居中**、**返回按钮放大适配触屏**（约 40px 触区）。
- **工作流**：工具栏合并为一行——「项目 (xx)」选择器与**排序、刷新**按钮同排；拓扑视图的「返回」按钮移到**排序按钮左侧**（旧位置占用一行标题的空间）；标题容器不再透明（向下滚动不再与内容重叠）；项目看板卡内 worker 标签**自动换行**，不再撑破项目卡片容器；任务详情的 worker 显示**短名**（如 @tech-writer，不再跟一长串地址）。
- **产物**：项目产物下的项目拓扑容器**固定为屏幕宽度**（此前每列过宽），超出的文字自动换行。
- **团队管理**：运行配置 / 资源管理做成**竖屏友好弹窗**——内部容器贴紧弹窗宽度，表单项窄屏自动变单列，**顶部标签条吸顶、下方设置内容独立滚动**且贴近弹窗宽度。
- **主页**：7 个快捷卡窄屏**双列等宽**排列（不再拉伸不均），屏幕侧左右外边距收窄。
- **性能**：**拖窗口卡顿根因修复**——此前拖动窗口每变化 1px 整页重算重渲，现在像素只记录不触发重渲、只在跨窄/宽屏阈值瞬间重渲一次，拖窗全程页面保持流畅。

**验证**：tsc 0 · vite build 单文件（468 模块）· 敏感扫 0

---

## 0.5.0-beta.15.8（2026-10-12 · 竖屏第 4 批：各页布局收窄 + 按钮内联 + 卡片不溢出）

**376px 实测第 4 批逐页精修——聊天输入框按钮内联/群名换行/置底按钮恒圆，工作流删标题/排序刷新贴两边/看板两列三卡/卡不溢出/拓扑返回并入标题/worker 短名，产物类型移图标下/操作列纵向，团队管理弹窗内容贴宽**

- **聊天**：输入框下方表情/附件/发送按钮**内联到输入框同一行**（发送紧贴输入框右侧、更矮，宽屏不变）；成员 @tag 栏删「点击成员插入 @点名」提示 + 防纵向拉长；置底按钮改纯圆形（窄屏不再被拉成竖条）；竖屏聊天头部再收窄 + 群名自动换行（长群名完整显示不截断）
- **工作流**：删「工作流」标题（顶部 tab 已有）；排序 + 刷新两按钮贴工具行左右两边；窄屏看板恢复两列 + 每列最多约 3 张卡、超出列内纵向滚动；看板卡不再撑破列宽（长串自动收缩换行）；拓扑图返回按钮并入下方标题栏（删上方重复标题，省纵向空间）；任务详情 worker 显示短名（如 @tech-writer，不再跟一长串地址）
- **产物**：窄屏文件列表把「类型」移到文件图标正下方（省横向，文件名换行更少）；「查看/下载」操作按钮窄屏纵向排列
- **团队管理**：运行配置 / 资源管理弹窗内部容器收紧贴弹窗宽度（两侧不再留大缝），顶部标签窄屏自动横向滚动
- **验证**：tsc 0 · vite build 单文件（468 模块）· 敏感扫 0 · 5 提交（8a6c850/b0b71ba/661d2d0/260e4d6）

---

## 0.5.0-beta.15.7（2026-10-12 · 竖屏工作流集群 + 小件精修 + 拖窗初修）

**竖屏下工作流整页重做（项目列表卡片化 + 看板两列 + 拓扑图手势缩放 + worker 详情弹窗）+ 一批竖屏小件精修 + 拖窗口布局响应初修**

- **竖屏工作流**：项目列表卡片化（窄屏可完整点选）；看板恢复两列布局；拓扑图支持**双指捏合缩放**，节点卡长文本自动换行；worker 详情改弹窗呈现（竖屏不再挤）。
- **竖屏小件**：顶部 tab 栏收窄；聊天输入框降高；@mention 候选弹层限高（长列表不再顶飞）；产物表格列宽收窄。
- **性能（初修）**：拖窗口时布局计算合并到每帧最多一次、子像素变化不再触发整页重渲——窗口拖动响应明显变跟手（彻底根修在 15.9）。

**验证**：tsc 0 · vite build 单文件（468 模块）· 敏感扫 0

---

## 0.5.0-beta.15.6（2026-10-12 · 竖屏触屏打磨：drill-in + 热区 + 防溢出）

**窄屏页面 drill-in 交互（列表→详情 + 返回条）+ 触屏热区扩大 + 竖屏溢出修复，宽屏零回归**

- **窄屏 drill-in**：窄屏下「列表 → 点选 → 详情 + 返回条」的逐层进入方式在更多页面落地，详情页整宽呈现、返回一步到位。
- **触屏热区**：小按钮的点击热区扩大（手指点得中）。
- **防溢出**：一批竖屏横向溢出修复（内容不再顶出屏幕边缘）；宽屏布局零变化。

**验证**：tsc 0 · vite build 单文件（468 模块）· 敏感扫 0

---

## 0.5.0-beta.15.5（2026-10-12 · 竖屏浮层防溢出 + 触屏复制可达）

**竖屏下弹窗/抽屉不再横向溢出屏外（固定像素宽的 Modal/Drawer 自动收进视口）+ 触屏下代码块与会话气泡的复制按钮可达（不再 hover 才显）**

- **竖屏浮层防溢出**：一批弹窗/抽屉（新建网关、团队配置、文件预览、工作流详情等）写死了 420~780px 的宽度——在 390px 手机上会横向溢出、右半截顶到屏幕外看不全。现在给弹窗/抽屉加了「有效宽 = 设定宽与视口宽取小」的约束：手机上一律收进屏幕内（抽屉占满全宽、弹窗留 8px 边距），桌面宽屏完全不变（宽视口下取设定宽 = 原样）。对所有弹窗/抽屉通用，以后新增的自动生效
- **触屏复制可达**：代码块右上角 + 会话气泡里的「复制」按钮，原来是鼠标悬停才浮现——手机上没有「悬停」这个动作，按钮永远看不见也点不到。现在在纯触屏设备上这两个复制按钮常显，随时能点

**验证**：tsc 0 · vite build 单文件（0 import 语句 = 宿主 blob 安全）· pytest 374/374 · i18n 0 新增键 · 5 smoke 全过 · 敏感扫 0

---

## 0.5.0-beta.15.4（2026-10-12 · 竖屏判定统一 + 聊天紧凑头 + 触屏提示按下即关）

**竖屏判定一套统一（聊天单栏 ⇔ 团队卡片化永远同步）+ 竖屏聊天头部压成 1 行（次要控件进「⋯」菜单，把空间还给消息）+ 触屏提示「按下即关」**

- **竖屏判定统一**：以前聊天判「单栏/双栏」用一套逻辑，团队表卡片化/表格横滚渐隐各用另一套（基准还不一致）——出现「聊天已是单栏、团队表却没卡片化」的错位。现在抽成**全插件唯一判定源**（与聊天同源的容器可见宽 < 800），团队表、表格右缘渐隐、聊天全部共用它：聊天切单栏的瞬间，团队表同步变卡片、表格同步显横滚渐隐。以后要调判定，只改这一处
- **竖屏聊天紧凑头**：竖屏聊天头部原来把 房间名+成员数+阶段徽章+项目文件+搜索+⋯菜单+工具开关+成员头像条+发起任务 一排 6+ 个控件挤在一行——390px 下换 3~4 行，把看消息的地方挤得只剩一点点。现在竖屏头部压成 **1 行**：`← 返回 | 房间名(超长省略) | 阶段 | ⋯`，其余次要控件（成员/项目文件/搜索/工具开关/发起任务/重命名/静音/退出）全收进 **⋯ 菜单**（一屏可达）。桌面宽屏头部零改动
- **触屏提示「按下即关」**：以前触屏弹出的提示要「点别处**松手**」才关；现在手指**按到**别处那一刻就关，不等松手——更跟手

**验证**：tsc 0 · vite build 单文件（0 import 语句 = 宿主 blob 安全）· pytest 374/374 · i18n 1,425 键 0 缺 · 5 smoke 全过 · 敏感扫 0

---

## 0.5.0-beta.15.3（2026-10-11 · P1 竖屏精修批）

**竖屏可发现性：tab 栏横滚边缘渐隐（11 tab 窄屏不再「隐形」）+ 团队表窄屏卡片化 + 7 张横滚表右缘渐隐 + 头像菜单唯一右键独有功能（复制 MXID）并入 tap 面板**

- **tab 栏横滚渐隐**：390px 竖屏 11 个 tab 只装 ~4 个——可横滚但无视觉提示。mask-image 四态渐隐（两侧/仅左/仅右/无）由 scroll 事件驱动（scroll-driven animation iOS Safari 支持太晚，用兼容版）；切 tab 自动把目标 tab 滚入可见区（否则高亮在屏外像没选中）；底边线移到渐隐容器外防被 mask 淡掉
- **团队表卡片化**（<576px）：5 列表格在 390px 挤压不可读 → 每队一张卡（名+状态 / Leader+Worker 就绪数 / 成员 Tag 换行），数据层零改动纯渲染分支。核过其余「三表」：Worker=树形、会话=抽屉列表、运维=卡片网格——竖屏本就适配，不动
- **横滚表右缘渐隐**（7 张）：产物/CRD×3/文件预览/人员×2 的 scroll.x 表格在窄屏恒可横滚 → 右缘 16px 灰透明渐变提示「还有更多」（宽屏内容装得下不挂，无假报）
- **头像菜单触屏可用性收尾**：复制 MXID 原只在右键菜单（触屏无右键）→ 并入 tap 可达的快捷面板；其余操作（查看会话/@提及/Worker 配置/私聊）本就在 tap 面板，右键菜单在触屏成为桌面专属增强
- **工作流看板核验**：无拖拽交互（可排序列表非拖拽看板）——WCAG 2.5.7 天然通过，无需替代路径

**验证**：tsc 0 · vite build 单文件 1,795.03kB（gzip 501.31kB，0 import 语句 = 宿主 blob 安全）· pytest 374/374 · i18n 门 ✓ · 5 smoke 全过 · 敏感扫 0

---

## 0.5.0-beta.15.2（2026-10-11 · P0 触屏可达性批）

**触屏信息全可达：58 处 Tooltip 统一走 WbTooltip（触屏 tap 弹出、桌面 hover 不变）+ 高频操作 44px 触控目标 + 消息操作条触屏 tap 化 + 置底钮 safe-area 抬升**

- **WbTooltip 共享包装**：默认 trigger = hover+focus+click——纯触屏（手机/平板/触控笔电）tap 弹出提示，桌面 hover 路径零改动；包**可点按钮**的 6 处自动降级 tap=false（只留 hover+focus）：click 触发会与按钮自身 onClick 同刻双发，触屏 tap 会「执行动作+弹提示」变误触噪音
- **58 处迁移**（17 文件）：状态点/截断 ID/图标钮/模型判定/错误详情等信息型 Tooltip 全部触屏可达（WCAG 1.4.13）
- **44px 触控目标**（.wb-touch-lg，coarse 指针下伪元素扩区、视觉尺寸不变）：聊天发送钮 + 审批应用钮；密集表格行操作保 24px（WCAG 2.5.8 行内+间距豁免，扩了会互相叠压）
- **消息 hover 操作条触屏化**：纯触屏设备（hover:none）tap 消息行切换操作条；桌面鼠标路径零改动
- **safe-area**：聊天两处「置底/N 条新消息」浮动钮 bottom 改 `max(Npx, env(safe-area-inset-bottom))`——notch/手势条设备不再被遮挡
- **触屏 CSS 基建核验**（存量 13.x 已备，本批确认生效）：touch-action: manipulation / tap-highlight 透明 / 嵌套滚动 overscroll-behavior: contain / hover:none 下 hover-only 操作常显

**验证**：tsc 0 · vite build 单文件 1,789.98kB（gzip 499.92kB，0 import 语句）· pytest 374/374 · i18n 1,424 键 0 缺 0 重 · 5 smoke 全过 · 敏感扫 0

---

## 0.5.0-beta.15.1（2026-10-11 · 深色模式适配批）

**深色模式全面适配：首页快捷操作卡透黑 + 卡片微透（深色透黑）+ 全仓硬编码颜色审计——40 处分档、12 处黑透明文字与 9 处灰/黑透明底迁移到主题 token**

- **首页快捷操作卡（用户点名）**：深色档底色从「accent 10% + white」（暗页亮斑）改为 accent 对透明混色（黑底透出）、边框/标签/描述同步改亮向 accent 与次级文字 token
- **卡片微透**：cardBg 浅色档 72% 白（宿主米白底微透）、深色档 5% 白（#141414 黑底透出）——层次靠亮度差而非实色块
- **深色硬伤全清**：亮黄警告条（CRD/Worker 管理）与深琥珀文字、错误横幅（深红字 + 浅红边）、`#333` 近黑文字、`#f5f5f5` 实色底——深色档全部换半透明语义底 + 亮向语义色
- **主题 token 迁移**：12 处 `rgba(0,0,0,x)` 黑透明文字（审批卡/运行时配置/会话步骤行/门控卡）→ `textSecondary`；9 处 `rgba(0,0,0,x)` / `rgba(127,127,127,x)` 底与边框（代码块/诊断卡/进度槽/自检卡）→ `toolBg`/`hoverBg`/`border`
- **语义浅色底加深**：循环 chip（等待用户/进行中）、工作流暂停卡、env 提示条——深色档底色浓度 0.06–0.12 → 0.14–0.16

**验证**：tsc 0 · vite build 单文件 1,790.00kB（gzip 499.72kB，0 import 语句）· pytest 374/374 · 敏感扫 0（注释只写行为/设计/约束）

---

## 0.5.0-beta.15（2026-10-09 · 正式号）

**14.1–14.34 子批合并 release（低带宽全链性能 + 配置/凭证安全硬化 + 部署韧性 + SGLang 可观测 + 技术债清理；pytest 71→374）**

- **低带宽全链性能**：消息实时三件套（断流自愈 / 后台 tab 消息丢失根因修复）+ 外网断连根因（代理 4xx 语义 + 直拨族地址 failover）+ WAN 通用认证（地址级 Basic / API Key 覆盖）；系统性性能批（事件循环阻塞 / 串行往返 / 轮询退避 / 阻塞 DNS / 请求面收敛 / 轮询调度器 / 拨号闸门 / 失效策略分层）；低带宽批（初始 sync 载荷 −65%、消息零回拉、逐路径 bytes 计量、KB 读压缩 + 服务端预热）；controller 请求扇出治理（状态灯 25 路→1、项目工作流 36 路→1）；实测驱动深修（3D 图谱休眠 / 扫描全面增量 / GPU 特效安抚）
- **配置与凭证安全硬化**：凭证记忆 + 外网全族 + 0600 权限 + 本地卷 + 掩码（方案定稿）；**配置钉死**（写审计环 + 409 乐观锁 + 默认值防覆盖守卫——堵默认表单覆盖磁盘的洞）+ 读状态隔离（fresh/read-error 细分：瞬时读失败走 503 重试链、永不呈现默认表单）+ 原子写 + 备份自愈 + 按错误类型判存在 + 凭据自证；Console 会话自动重登（持久账密 + 三闸）；**「401 逼重填密码」根治**：L2「Controller projects」401 = token 路径结构 401（上游仅放行 level-2/3 账号），显形为琥珀预期态 + 明示「无需重新填写密码」——Basic 账密不再被误判为错
- **部署韧性与弱形态**：主题实时跟随 + 首帧一致（跟随 QwenPaw 2.2.2+ 配色）、认证语义 + token 验证韧性、半连通提示（Controller 通 + Matrix 未登录 = 可关闭 info 横幅）、embedded 部署文档入包、群内项目产物同源同速
- **SGLang 可观测**：卡自适应节奏（活跃 1s / 稳定 5s）+ 活动信号 + 双节奏标注 + 首页双胞胎卡补平 +「快照 N 秒前」改脉冲点（每收一帧亮一次）+ 每 DP rank 状态标签 + 吞吐行
- **功能补齐**：模型配置编辑/删除（对齐 dashboard）、工作流渐进落地 + 后台让权、宿主原生顶部通知、运行时提醒 8 面板、行内按钮统一
- **技术债与工程**：技术债体检批（router 域拆分 / 时间格式化收敛 / 死码清理）、版本考古注释清理 1,646→0、测试套件隔离（真实路径写盘洞封口）；pytest 71→**374**，i18n 1,376→**1,424** 键

**验证**：tsc 0 · vite build 单文件 1,785.44kB（gzip 498.14kB，0 import 语句 = 宿主 blob 安全）· pytest 374/374 · i18n 1,424 键 0 缺 0 重 0 空 · 敏感扫 0（commit message + 内容 diff + 全树含 dist 解码）

---

## 0.5.0-beta.14.34（2026-10-09 · 「401 逼重填密码」根治批——预期态显形 + 刷新可感知）

**14.33 批三件修复：① 设置页显示「固定外网 + 已保存」，但 401 逼着重填密码，而 controller 测试明明能连上——排查确认：basic 密码本身是好的（外网 18:40 重存后 7 条 URL 全 200），根因是自检 L2「Controller projects (L2)」恒 401 红叉——该检查走 Matrix token 路径，上游只放行 level-2/3 账号，level-1 管理员恒 401（与外网 Basic 账密无关），而 L1 管理员 token 权威源同刻 200（「controller 能连上」）；旧实现 L1 在 L2 之后探测、无法判预期态，红 ❌「HTTP 401」被读成「密码错」→ 反复重填。② SGLang 刷新感知仍差。③ 「快照 0 秒前」标签要删。本批三件根治：L2 预期态显形（L1 可用时该 401 是设计使然 → ⚠️ 琥珀 + 明示「与 Basic 账密无关，无需重填」）/ config/test 同组交叉核对（同族另一地址 200 可达时 401 行明示「更可能是隧道瞬断，不一定是密码错」）/ SGLang 双卡删 age 文字改脉冲点（每帧亮一次）+ 首页卡补状态标签与吞吐**

### 修复

- **selfcheck L2「401 逼重填密码」根治——预期态显形**：L1 管理员 token 探测提前到 L2 之前；L2 401 且 L1 权威源 200 时判**预期态**（`ok=True, warn=True`，前端 ⚠️ 琥珀而非 ❌ 红叉），detail/hint 点明「本账号为 level-1 管理员，属上游权限设计，与外网/内网 Basic 账密无关，无需重新填写密码」；无 L1 token 或 L1 token 失效时仍按真失败显红（不误判）。L2 整体不再被结构性 401 拖成 ❌
- **config/test 同组交叉核对**：同族另一地址 200 可达（同凭据）时，401 行 detail 追加「同组另一地址 200 可达（同凭据）——更可能是隧道/网关瞬时故障，不一定是密码错」。外网隧道瞬断时边缘网关可能直接 401，旧文案一律「凭据被网关拒绝」→ 用户重填密码白干
- **SGLang 双卡删「快照 N 秒前」+ 改脉冲点**：age 文字在 1s 轮询下恒显 0、无可感知性（用户点名删）→ 绿点每收到一帧负载快照亮一次（remount 重放 `wbSgTick` 动画，空闲数值不变时也看得见在刷）
- **首页「集群负载」卡补感知**：每 DP rank 补状态标签（空闲绿/排队橙/运行蓝，对齐 OpsPanel 卡）+ 吞吐行（tok/s，请求数不变时推理仍在全速跑的第二重信号；0 显「—」）+ 副标「自动刷新（活跃 1s / 稳定 5s）」
- i18n：删孤儿键「快照 N 秒前」、OpsPanel tooltip 换新文案、新增脉冲点提示键（中英）

### 测试

- 新增 `test_14_34_401_perception.py` 5 回归：L1 200+L2 401→预期态（含探测顺序 L1 先 + 显示顺序不变）/ 无 token 仍真失败 / L1 失效仍真失败 / config/test 同组 200 时 401 行追加隧道提示 / 全 401 不追加
- pytest 374 全绿；tsc 0；i18n 门 0 缺 0 重；poller 冒烟过

---

## 0.5.0-beta.14.33（2026-10-09 · 「首页 SGLang 卡补平」批——14.26 修复漏修的双胞胎卡）

**14.26 批修「SGLang 卡刷新感知差」时只修了运维面板那张卡（慢档 15s→5s + 「快照 N 秒前」新鲜度自证），首页的「集群负载」卡是同款双胞胎但同批漏修——慢档仍是 15s，且 state 里根本没有快照时间：空闲时整卡零变化信号（运行/排队冻结 + 无 age 计数），感知就是「不刷」。本批补平：慢档 15s→5s（OpsPanel 同款，14.26 已实证该参数单位是 decode 迭代数非秒，快照忙态 ≥1Hz、陈旧度 <1s，慢档才是真凶）+ 移植快照年龄自证（每轮必刷，独立于 diff 门——空闲时数字不变但「快照 N 秒前」在跳=链路活的证明）**

### 修复

- **首页 SGLang 卡慢档 15000ms → 5000ms**：与 OpsPanel 同名卡对齐（负载在变 1s 快档 / 连续 2 周期不变 5s 慢档），清除 14.26 漏修
- **首页 SGLang 卡移植「快照 N 秒前」新鲜度自证**：per-rank `snapshot_ts` 多 rank 取最新，每轮轮询必刷（独立于 setSglang diff 门，空闲时 age 持续跳动）；i18n 复用既有键（零新增）
- 清除 3 处与当前自适应逻辑矛盾的残留注释（恒定 5s 死逻辑说明 / 1s-15s 档描述）

### 测试

- pytest 369 全绿（真实 config 零触碰——14.32 哨兵同批验证中）；tsc 0；i18n 全覆盖（0 新增键）；敏感扫描 0

---

## 0.5.0-beta.14.32（2026-10-09 · 「测试套件隔离」批——pytest 真实路径写盘洞永久封口）

**10/9 16:39:49 实际事故：全量 pytest 门内 `test_update_config_address_mode`（无隔离直调 `update_config`）对真实 config 连写三次（wan→auto→auto），把用户「固定外网」静默打回 auto。本事故一并解释了 10/8 以来全部「没人动过又变回自动」的磁盘翻转：该测试自 14.1 起每次全量跑（含各测试门跑）都重写真实 config，而 pytest 进程日志被捕获、审计环随进程消失，主日志因此零痕迹（此前多轮误判为「另一会话/外部写入」）。结构性修复：conftest autouse 全量重定向 `_CONFIG_PATH` 到 tmp（与既有 KB 缓存隔离同款）+ session 哨兵（真实 config 文件全运行期 mtime+sha256 零变化，否则全量跑失败并指名事故）+ 肇事测试显式隔离。运行时行为零变化——本批纯测试面**

### 修复

- **conftest autouse `_isolate_real_config`**：所有测试统一把 `_SECRET_DIR`/`_CONFIG_DIR`/`_CONFIG_PATH` 重定向到本测 tmp——直调 `update_config`/`save_config`/HTTP PUT 的任何测试都不可能再碰到真实 secret 目录（个别测试可再覆盖，LIFO 后设生效）
- **session 哨兵 `_real_config_sentinel`**：session 启动快照真实 config 的 mtime+sha256，收尾比对——任何测试再写真实路径 → 整轮失败并指名文件（与 autouse 双保险：一个按路径挡，一个按结果挡）
- **`test_update_config_address_mode` 显式隔离**：肇事测试补上 tmp 重定向 + 事故注释（双保险 + 自文档）

### 测试

- pytest 369 全绿；全量跑前后真实 config 文件 sha256+mtime 逐位一致（外部独立验证，哨兵同判）——本批的门本身就是验证：14.31 批的门跑（16:39:49）正是肇事现场，本批同条件复跑零触碰

---

## 0.5.0-beta.14.31（2026-10-09 · 「fresh 误判洞」修复——14.30 判别器自身的挂载层免疫）

**10/9 16:15 实际故障：DD 重启后冷挂载窗口内首开设置页，再次出现「内外网=自动 + basic 密码要重填」的可编辑表单。14.30 的 fresh/read-error 判别器自身站在同一块不稳的地基上——`Path.exists()` 对「stat 不出来」的路径（EMFILE/EIO）也返回 False，挂载层瞬时故障被误判成「文件从未存在」→ `fresh` → GET 200 + 默认值表单（与 10/8 wipe 同链，入口换成 fresh 假身份）。本批按错误类型重做判别：只有 `FileNotFoundError` = 真不存在（fresh，首启放行不变）；其他任何 OSError = 存在性未知 → 一律 `read-error`（GET 503 + 前端重试链，挂载恢复即自愈）。顺带给默认值兜底加了一条带 errno 的日志（此前这类事件零留痕，排查全靠猜）**

### 修复

- **fresh 判别按错误类型重做（根因）**：`exists()` 布尔吞掉 OSError（CPython 官方语义 "doesn't exist **or can't be accessed**" → False）→ 改为显式 `stat()` 三态判别：成功=present、`FileNotFoundError`=absent（fresh）、其他 OSError=unknown（read-error）。unknown 永不当 absent 处理——「不知道在不在」≠「不在」
- **默认值兜底留痕**：进入默认值兜底（fresh/read-error）时记 WARNING（state+presence+errno）——10/9 16:15 这种事件从此有精确时间戳和 errno 可查，不再靠 mtime 倒推

### 测试

- +5 用例（stat/read/bak 全 EMFILE → read-error 非 fresh / EMFILE 下 GET 503 / 真不存在仍 fresh 不受误伤 / stat 正常但 read EMFILE 无备份 → read-error / EMFILE 后挂载恢复 → 下一次 load 自愈 ok+真实数据）；pytest 369 全绿；tsc 0；敏感扫描 0 新增

---

## 0.5.0-beta.14.30（2026-10-09 · 「默认值假成功」语义堵链批——配置误覆盖根因链封口）

**10/8「内外网变回自动 + 凭据全丢」wipe 根因链的最后封口：加载失败态细分 `fresh`（首启合法可填可存）/ `read-error`（文件在但瞬时读失败=假状态）；`read-error` 下 GET /config 返回 503（默认值永远进不了用户决策面）、保存 409（force_persist 也不豁免）；废除「保存不带修订号=跳过校验」的向后兼容（那是默认表单/脚本直调 API 覆盖磁盘的放行后门，首启不受影响）；顺带修掉一个潜伏缺陷——`load_config` 尾部无条件标 `ok` 把「已从备份恢复」标记抹掉，恢复横幅因此从未显形过；前端加载窗口内整个表单只读显形（与保存按钮禁用、后端 409 三层互备）**

### 修复

- **加载态语义细分（根因）**：原 `defaults-fallback` 把「首启无文件（合法初始态）」和「文件在但读失败（假状态）」混成一个值，前端无法区分「该填」还是「别动」。现细分：`fresh`=主文件从未存在→200+可保存（首写=创建）；`read-error`=文件存在但读失败→GET 503 进重试链，表单不可保存
- **GET /config read-error → 503**：此前瞬时读失败也 200 返回全默认值（假成功）——前端把默认态当成「已保存配置」，用户看到「内外网=自动、密码空」误以为丢了，保存即把默认值盖回磁盘（10/8 wipe 链的起点）。现 503 强制走重试链，重试全败显「加载失败」横幅
- **PUT /config 无修订号保存 → 409（文件存在时）**：此前「不传 config_rev=跳过校验（向后兼容）」允许默认表单/脚本/旧标签页直接覆盖磁盘文件——10/8 wipe 的放行后门。首启（磁盘无文件）放行正常保存
- **read-error 保存 → 409（force_persist 不豁免）**：「显式恢复」的语义是重建缺失文件；read-error 的文件很可能完好，拿默认值盖=wipe 链最后一步。损坏文件的恢复通道=配置导入（显式粘贴，自带备份回滚点）
- **update_config 纵深防线**：read-error 态任何调用路径落盘 → IOError 拒绝（不依赖 HTTP 层拦截）
- **恢复横幅从未显形（潜伏缺陷修复）**：`load_config` 尾部无条件置 `ok` 抹掉了 `restored-from-backup` 标记——「配置已从备份自动恢复，请核对」横幅条件永远不成立。现仅正常磁盘读路径标 `ok`
- **前端加载窗口表单锁**：config 未加载（加载窗口/失败）时整个设置表单 45% 透明+不可交互（横幅保留可点重试）——默认态表单不再呈现「密码框空着像要填」的误导观感；三层防线（表单锁/保存按钮禁用/后端 409）互备，任何一层失效其余仍拦住

### 测试

- 后端 +10 用例（fresh/read-error 状态细分×3、GET 503/fresh 200×2、PUT 409×3（read-error force 不豁免/无 rev 有文件/首启无 rev 放行）、带 rev 正常保存回归、config.py 层纵深拒绝）；14.27 语义变更测试 7 处按新语义重写（含「无 rev 向后兼容」测试反转为 409 断言）；pytest 364 全绿；tsc 0；敏感扫描 0 新增

---

## 0.5.0-beta.14.29（2026-10-09 · 「basic 密码要重新填 / 内外网变回自动」根治批）

**基本认证密码「装新版后要重新填」「切换固定内外网后凭据又没了」的机制根治：配置读取瞬时失败重试（挂载层抖动不再误判文件损坏→跑默认值）+ 防 wipe 守卫（单字段补丁不得抹掉它没碰的磁盘数据，10/8 wipe 机制封锁）+ 凭据存在态自证（设置页逐条显形「已存 / 只存了用户名 / 无」，「要不要重新填」一眼可判）**

### 修复

- **配置读取瞬时失败重试（根因）**：装插件触发 workspace 重载风暴时，NFS/FUSE 挂载层会瞬时返回空/截断内容——原逻辑单次读失败即判「文件损坏」→ 回退默认值（地址模式跳回 auto、地址凭据显示全丢），页面把默认值当成已保存配置显示。现读失败重试一次（0.25s）再判损坏，瞬时抖动不再误触发默认值回退
- **防 wipe 守卫（机制封锁）**：内存基线被瞬时读失败污染（误判损坏→默认值）时，一个单字段补丁（切地址模式 / 登录写会话）落盘 = 把磁盘上的地址列表与凭据整个抹掉（10/8 生产环境：lan→auto 静默改写、密码地址全丢且零日志）。落盘前对照磁盘实况兜底拦截——补丁未触碰、磁盘有值、合并结果会丢的键 → 拒绝落盘并显形报错，磁盘数据原样保留。显式恢复（force_persist）只豁免「默认值盖损坏文件」，不豁免「丢未触碰数据」
- **凭据存在态自证（credential_state）**：GET /config 新增逐条凭据有无标记（redact 前对原始态计算，不泄露值）——地址条目三态 `saved` / `username-only`（只存了用户名、密码缺失）/ `none`；设置页对 `username-only` 显形橙色告警。空白密码框不再「猜是不是丢了」：`saved`=留空即保持不变、`username-only`=真缺要补

### 测试

- 后端 +6 用例（瞬时读失败重试/持续失败仍回退/污染基线防 wipe 拦截/显式携带 family 允许覆盖/credential_state 三态判定/GET 暴露 credential_state）；pytest 354 全绿；tsc 0；i18n 1311 键 0 缺；敏感扫描 0

---

## 0.5.0-beta.14.28（2026-10-09 · 低带宽性能 P0/P1 批 + 代码注释治理）

**全量审计 P0/P1 落地：包体 -25%（WebGPU 死路径剔除）/ 侧栏审批徽标改订阅制（4 拨/分→1）/ 三处空转重渲加值门 / 三处内存泄漏堵口；14.27 复审两缺口补修（SGLang 快照年龄字段取错 / 损坏态恢复路径被拦）；密码字段显示语义（「已保存·留空保持不变」）；代码内版本考古注释全量清理（1646→0）**

### 修复

- **SGLang「快照 N 秒前」取错字段（14.27 补修）**：原取请求处理时刻（≈链路延迟，恒显 0 秒），快照真陈旧时反而掩盖——改取各 rank 真实快照发布时刻（旧版无字段时隐藏年龄）
- **损坏态配置「重新填写后保存」实际被拦（14.27 补修）**：健康横幅的第二条恢复路径被防呆守卫拦下（200 响应但未写盘，误以为已保存）——显式恢复通道：横幅警示下保存携带 force_persist，按钮改「保存（将用当前表单值重建配置文件）」
- **Basic 认证密码「记忆没了」显示语义**：密码安全起见永不回显，空白框≠没记住——改占位符「admin 密码（已保存 · 留空保持不变）」+ 说明行，消除装新版后误以为丢失
- **内存泄漏堵口 ×3**：头像缓存补 300 上限（长会话单调爬坡）；媒体 objectURL 超上限者引用计数、卸载归零才 revoke（原先不可回收 blob）；FilePreview 卸载回收 blob

### 变更

- **包体 -25%**：three 的 2.1MB WebGPU 死路径（3d-force-graph 传递依赖静态 import，插件只走 WebGL 分支）alias 替身剔除——gzip 661.8→497.7KB
- **侧栏审批徽标改订阅制**：真实取数由活跃消费方驱动（SSE 审批事件事件驱动、零额外拨号），图标为纯订阅者 + 60s 兜底（仅页面可见时）——4 拨/分→1 拨/分
- **三处空转重渲加值门**：① 登录态轮询改统一调度器（页面隐藏自动停 + 回前台补刷）+ 字段级值门（原先每 30s 无条件强制重渲主组件）② Worker 状态灯仅 running/时刻真变才更新 ③ SSE 消息帧仅会话抽屉打开时驱动刷新
- **频度降档**：会话抽屉兜底轮询 4s→10s（SSE 是主路）、3D 图谱可见性兜底复查 2s→5s
- **light 特效档**：1.2s 无限呼吸动画暂停（状态点仍可见，语义由颜色/Tooltip 承载）
- **代码注释治理**：移除全部逐版本 changelog 式注释（版本号前缀 / 任务编号 / 验收叙事，1646 行→0），只保留代码本身的「为什么」；变更史统一在 CHANGELOG 与 git 历史

### 测试

- 后端 +2 用例（显式恢复端点/单测）；pytest 348 全绿；tsc 0；i18n 1419 键 0 缺 0 重；敏感扫描 0；bundle gzip 497.7KB

---

## 0.5.0-beta.14.27（2026-10-09 · 配置钉死 + 原生顶部通知 + SGLang 实时性修正）

**三件生产环境反馈 + 配置写路径全量排查：10/8 生产环境「内外网固定变回自动、basic 登录状态没」第三次复发的处置=不再猜观感，穷举全部写路径落观测（谁改的，日志说了算）+ 并发写保护 + 默认值覆盖防呆 + 加载态显形；工具开关改走 QwenPaw 宿主原生顶部 toast（与技能变更同机制）；SGLang 卡 15s「假冻结」证实根因是前端慢档（服务端快照实测 ≥1Hz），慢档 15s→5s + 快照年龄自证**

### 修复

- **配置被静默改写（第三次复发，彻底钉死）**：生产环境排查发现 config.json 在无人操作时被改写（address_mode lan→auto，写路径零日志无从追凶）。本批四道防线：
  1. **写盘审计环**——每次真实写盘（保存/登录/自动重登/导入/自愈恢复）记来源 + 关键字段形态变化（秘密值永不入日志），设置页 GET /config 可见最近 20 条；再犯一次，日志即定凶
  2. **并发写保护（乐观锁）**——页面打开后配置被外部改动（另一 tab/手工编辑/导入/自愈）时保存返回 409，页面显性提示刷新重存，不再静默覆盖新值
  3. **默认值覆盖防呆**——配置主文件损坏且无备份时（后端在跑默认值），任何补丁写不再把全默认值落盘盖掉损坏现场
  4. **加载态显形**——设置页顶部横幅明示「主配置缺失/损坏，当前是默认值/已从备份恢复」，默认值与已保存配置不再混淆
- **Worker 工具开关 → QwenPaw 宿主原生顶部通知**：改工具/异步执行的成功与失败提示，从页面内横幅改为宿主级顶部 toast（与技能安装的「顶部弹窗」同一机制——同页挂载直接复用宿主 antd 通知上下文），失败文案与终态一致
- **SGLang 卡「~15s 才一帧」纠正**：上游源码分析 + 生产实测证明服务端负载快照忙态每秒多帧（空闲也持续保鲜，参数单位是 decode 迭代数而非秒）；「15s 一帧」的根因是插件空闲慢档 15s 本身。慢档 15s→5s（负载恢复最迟 5s 回 1s 实时档），卡片副标改「活跃 1s / 稳定 5s + 快照 N 秒前」——数字不变但秒数在跳 = 数据新鲜只是没变化，断流一眼可辨

### 变更

- 设置页保存请求携带配置修订号（旧版本插件向后兼容）
- GET /config 新增 `config_rev` / `config_health` 字段（诊断 + 前端横幅数据源）

### 测试

- 后端 +13 用例（写盘审计/防呆/乐观锁/健康态）；pytest 345 全绿；tsc 0；i18n 1416 键 0 缺；5 套前端 smoke 全过

---

## 0.5.0-beta.14.26（2026-10-09 · 生产反馈四件批：群内项目产物同源同速 + Console 会话自动重登 + 工具横幅终态一致 + SGLang 卡节奏标注）

**四件生产反馈，每件先归因再修（不逐个打补丁）：同端点不同策略 → 统一缓存层；会话只判死不重登 → 自动重登 + 透明重放；文案只按字段不按值 → 四分支纯函数；标注误导 → 双节奏标注**

- **群内项目文件面板与产物 tab 同源同速**——两处同一 `workflow?includeTasks` 端点，旧版策略分叉：产物 tab 懒加载 + 组件内缓存（点过的不再拉），群内面板却是每次开 Drawer 对当前房间全部项目逐个裸拉（零缓存层，关再开全量重拉）。修：`api.ts` 新增 `fetchProjectWorkflow`（`cachedRequest` 30s TTL + tag `project:{pid}`），两面板同用，30s 内零重复回源、在飞去重合并；手动刷新走 `invalidateTags` 显式失效必穿透。局部 `TaskDetail`/`WorkflowResponse` 提升为共享 `WorkflowTaskDetail`/`WorkflowDetailResponse`（组件渲染代码经别名零改动）。
- **Console 会话自动重登**——根因：Console 管理会话 cookie 有服务端 TTL，过期后旧版**只被动判死、无任何自动重登**，每次插件重载/会话过期必须手动重验证一次；而 admin 账密本就持久化在 `config.json`（600 权限）却从未用于自动恢复。修：`router.console_try_relogin`（持久账密 → Console `/session/login`，与 `/config/verify` 路径 A 同端点同语义）；gateway 透传 401 → 自动重登 + **透明重放本次请求**（调用方看到正常数据，无感）。防风暴三闸：60s 冷却窗 / asyncio.Lock 并发合并 / 400-401-403 凭据错即停（地址无关不逐地址空转）。新会话落盘 + 过期旗清零。「内外网固定变回自动」实查磁盘与 API 均完好（前端首载失败窗由 14.16 起的加载态三态 + 保存门控兜底）。
- **工具开关横幅与终态一致**——根因：toggle 成功文案只按 field 分支、不看 value——关工具仍显示「已启用」，开异步执行显示「已停用」（两字段文案还互相张冠李戴）。修：四分支纯函数 `toolToggleMessage`（`util.ts`，smoke 可测）+ 2 新 i18n 键。
- **SGLang 卡刷新观感**——链路实证无 bug（`/sglang/loads` 无前后端缓存、1s/15s 自适应档工作）；根因=**标注误导**：卡片标「自动刷新 1 秒」但数据源是 SGLang 侧负载快照发布（服务端默认 15s 一帧），数字冻结 14s 被误判卡死，手动刷新读的又是同一快照。修：副标改双节奏「自动刷新（1s/15s 自适应）· 数据快照 ~15s」+ tooltip 讲清数据节奏与调参入口（sglang 容器 `--load-snapshot-publish-interval`）。

**门**：pytest 332/332（+F2 5 例：透明重试/凭据错判死/无凭据不尝试/冷却窗抑制/并发合并）/ tsc 0 / i18n 1,411 键 0 缺 0 重 / 4 套 smoke 全绿（+toolToggle 4 断言）/ 敏感扫描 0。

## 0.5.0-beta.14.25（2026-10-09 · 技术债批：router 域拆分 + 时间格式化收敛 + 测试补齐）

**P0 技术债闭环——6833 行 router 单函数拆为 9 个域路由，行为零变更；时间格式化收敛到 5 个纯函数；两个零测试模块补 42 用例**

## ① build_router 按域拆分（router.py 6833 → 997 行）

背景：全量代码审计（P0）指出 `build_router` 是 5719 行单函数（~50 个嵌套 handler 捕获函数局部状态），任何修改都要在巨型函数内导航，是后续所有后端改动的主要成本。

修：按域拆为 9 个子路由模块（`agentteams_connector/routers/`）——status / teams / config / gateway / matrix / kb / live / approval（含 catch-all 代理尾段，装配最后）。`build_router` 退化为纯装配；可变共享状态（3 个 KB 缓存）由装配方创建、显式传参，不引入模块级可变全局。

零行为变更保证：handler 函数体逐字搬移（仅闭包引用改显式参数）；路由注册序与拆前完全一致（53 条路由表逐条 diff 零差异，含顺序）；全量测试 285 → 327 全绿（+42 新增）。

## ② 时间格式化收敛（10 处 → 5 个纯函数）

`util.ts` 新增 `formatTimeOfDay` / `formatDateTime` / `formatTimeOfDayNo12` / `formatDateShort` / `formatTimeShort` 五个纯函数，10 处散落的手写 `toLocale*`（6 个组件、6 种互不相同的 locale/options 组合）逐处收敛——各调用点 locale 与 options 精确保留，显示输出逐字节不变。WorkerChats 的 `formatTime`（含 Z 后缀 UTC 归一化 + 两级兜底）超出纯函数表达面，按约定保留原样。

## ③ 零测试模块补齐（+42 用例）

- `spawn_tree`（4 个纯函数，此前文件头声称「unit-tested」但无任何测试文件）：38 个表驱动用例——归一化 14 / 会话映射 6（含幂等）/ 角色推断 14（lead 优先于 critic 等优先级链）/ 场景 4。
- `bg_aggregator`（projects_workflow 与 worker_status 共用的后台 tick 调度器，零直连测试）：4 个并发语义用例——单飞不重入 / TTL 去重 + force 穿透 / 无循环静默跳过 / 单轮异常吞掉且复位。

## 门

pytest 327/327（285 基线 + 42 新）/ tsc 0 / i18n 1409 键 0 缺 0 重 0 空 / 敏感扫描 0 / 路由表 53/53 零 diff。

## 0.5.0-beta.14.24（2026-10-08 · 弱部署形态批：半连通提示 + embedded 部署文档）

**在 embedded all-in-one 独立节点（无宿主端口映射、无 Matrix 登录）实测暴露的「静默半连通」盲点——Controller 数据正常而聊天/通知/任务状态受限，此前首页零提示**

## ① 半连通 info 横幅（产品盲点修复）

现象（弱部署形态实测）：Controller 已连通（团队/工作流/Worker 数据全部正常）但 Matrix 未登录（聊天、通知、@提醒、任务状态同步不可用）——首页「Teams 0 rooms 0 unread + Worker 1 teams」混合显示，用户无从得知聊天侧为什么是空的。

修：首页顶部新增可关闭的 info 横幅（条件 = `/auth-status` 的 `matrix_token === "none"` 且 controller 可达），文案区分「数据正常」与「受限项」，附「登录」直达配置页。与既有的「Matrix 登录已失效（error）」「Higress 会话过期（warning）」两条横幅并列、互斥不冲突。关闭态持久化到 localStorage（登录态轮询会重拉数据，不持久化会每次重开打扰）。

## ② embedded all-in-one 部署形态文档（Controller 地址填法）

实测发现：`agentteams-embedded` all-in-one 镜像的 Controller API（容器 8090）**不映射宿主端口**——与生产形态（映射到宿主自选端口，如 6866）不同，插件无从「探测」，此前文档只覆盖生产形态。

修：`docs/12-config` 新增「Embedded all-in-one 部署形态」小节（中英）——同宿主机时取 controller 容器桥网 IP（`docker inspect` 一条命令）填 `http://<桥网IP>:8090`（IP 稳定、重启不丢）；跨主机则需部署侧加端口映射。token 获取路径与生产一致（容器内 `docker exec`，与端口无关）。

## 0.5.0-beta.14.23（2026-10-07 · 14.22 验收反馈批：凭证验证分离 + PATCH 代理透传 + KB 低带宽批量读压缩 + 服务端预热）

**14.22 验收反馈的系统修复——Higress 验证误报 token 错、工具写链路「修改失败：HTTP 405」、KB 外网冷路径慢**

## ① Higress / Controller 凭证验证分离（N1）

根因（源码级）：`verify-admin` 在分支前**无条件**解析 Controller token——
config 里 token 含非法字符时，点 Higress 验证（纯账密链路，路径 A）会被
token 错拦截，两套验证互相牵连。

修：token 解析移入路径 B 内部；路径 A 只验 Console 账密、路径 B 只验
Controller token。两验证器各自独立，一侧凭据错误不再误报另一侧。

## ② 工具写链路 405（N3，beta.12.3 潜伏）

根因（实证）：插件 catch-all 代理的 `methods` 漏了 **PATCH**——
Controller tools 端点恰为 `PATCH /workers/{name}/tools/{tool}`，两个写
入口（WorkerManage 工具 tab + 资源管理面板）全部 `Method Not Allowed`。
WAN 直连 Controller 实测 PUT 200 / PATCH 200，Caddy 与上游清白。

修：catch-all methods 增 PATCH（body 与 POST/PUT 同语义读取）；写路径
（POST/PUT/PATCH/DELETE）非 2xx 记 warning 留痕（方法 + 路径 + 上游状态
+ body 头 200B）——上游方法表不符从此一眼可辨。

## ③ KB 外网冷路径：批量读压缩 + 服务端预热（N2，K1/K2）

根因（实证）：WAN 冷路径 = 1 次 graph 批量读 ≤1.8MB 原文
（5M 带宽 ≈ 3–5s）；暖路径 SWR 8ms 已优。

修：
- **K1 批量读 gzip 信封**：批量读脚本输出升级为 `===GZB1===`
  gzip+base64 信封，1.8MB 原文过链路体积降约 5×；旧协议响应（无 magic
  前缀）原样透传、信封损坏安全回退逐文件路径；帧协议零改动。
- **K2 服务端预热**：`/kb/agents` 响应后后台预热 last-agent 的
  tree+graph（缺失/不在清单/异常均静默跳过，单飞保护）——外网打开
  知识库时缓存大概率已暖。
- 与既有客户端预热（探测成功后并行发，14.18）+ SWR 缓存叠加，
  外网冷路径收敛到秒级内。

## ④ 安全网扩展（13 覆盖点）

- **D4 运行时透传 A1–A7**：docker 主路径与 ctl 兜底路径的
  `runtime`/`runtimeDeprecated` 字段写语义（非空才写键/真值才写键/
  旧 Controller 键缺失而非 null/畸形条目安全跳过）、磁盘缓存命中原样
  透传、401 文案、兜底路径端点级透传。
- **凭据护栏 B1–B6**：`PUT /config` 保存前 400 拦截（类型不匹配=
  同缺口/显式清除 200 + 落盘降级/整单拒不落盘）、`credential_check`
  逐位置形态（str/basic/bearer）。
- 全部测试拨号点由假客户端拦截，零真实 HTTP。

---

## 0.5.0-beta.14.22（2026-10-07 · 14.21 验收反馈批：SGLang 活动信号 + 配置/凭据韧性 + KB 低带宽自适应 + 运行时提醒 8 面板 + 按钮对齐）

**14.21 验收反馈的系统修复——SGLang 吞吐 0 值误导、配置/凭据「已保存但未生效」、KB 外网加载慢、非 QwenPaw 运行时功能糊涂态、按钮观感不对齐**

## ① SGLang 吞吐 0 值语义 + 实时活动信号（F1）

根因（SGLang 源码确认）：`gen_throughput` 是上游 decode 窗口采样
（`metrics_reporter`：连续 30s 无 decode 即归零导出）——推理在跑（KV 仍
在变化）时卡片也可能显示 `0.0 tok/s`，单值误导。

修（OpsPanel SGLang 卡，前端自采样不依赖上游新字段）：
- **KV 活动信号**：前端相邻两次轮询比对 `num_used_tokens`，变化=推理在
  跑 → KV 行前置绿点 `●`（悬停说明「最近一次轮询 KV 占用有变化」）；
- **吞吐 0 值显形**：`0` 显示 `—` + 悬停说明「Decode 窗口采样：上游
  30s 无 decode 报 0，0 不代表空闲——看下方 KV 绿点」；有值照常
  `N tok/s`。
  两信号并显（吞吐=采样窗速率 / 活动=实时占用变化），不再单值误导。

## ② 配置「装完变自动」+ 凭据「已保存仍 401」（F2/F3 同源修复）

根因（安装层排除 + 代码侧两缺口确认）：
- 安装不碰 secret 目录、ZIP 无 config 模板、config 路径固定 → 安装层无
  覆盖；
- **缺口 A = 凭据静默降级**：`merge_address_entries` 在「用户选了覆盖
  凭据（basic/bearer）但凭据为空、且旧条目无同类型可继承凭据」时，落盘
  降级为**无凭据字符串条目**（网关恒 401）而保存响应仍报成功 →
  「显示已保存、实际没凭据」无痕；
- **缺口 B = 配置冷窗**：换容器/重装长窗 >15.5s 重试链 → 配置拉取失败
  → 前端整页落在**默认态**（模式=auto、密码空），用户把默认值当已保存值。

修（后端拦截 + 前端门控/回读校验，双向显形）：
- **保存前凭据意图检查**（`config.credential_gaps`）：选覆盖凭据但凭据空
  且无同类型旧凭据可继承 → `PUT /config` 直接 **400** 点名地址位置
  （「Controller 第 2 个地址选了 Basic 认证（用户名 testuser）但凭据为空…」），
  杜绝静默降级；类型不同（basic↔bearer）= 无字段可继承，同判缺口；
- **保存后回读校验**（`credential_check`）：保存响应带四类地址逐位置落盘
  形态（`str`=无凭据 / `basic` / `bearer`），前端与表单意图逐位置对表，
  不一致=当场警告列出异常位置（成功 toast 后紧跟）；
- **配置冷窗自恢复**：首载重试链失败后转低频后台自恢复（10s 间隔、至多
  6 次=60s），成功即落地回填；
- **未就绪禁止落盘**：配置未加载完成时，地址模式/特效三档的「变更即
  落盘」一键 PUT 全部门控（默认态的 `auto` 不再覆盖已保存模式）。

## ③ KB 外网加载慢——SWR TTL 随网路自适应（F4）

根因：KB 数据量本就小（全量 ~1MB），慢 = 外网 RTT × round-trips
（冷取多次）+ SWR TTL 固定 60s 不适配外网。

修（`kb_swr_ttl_for(address_mode)` 单点，5 处 SWR 消费点统一）：
- 外网（`address_mode=wan`）= **180s** 窗口内重复进知识库零后台拨号；
- 内网/自动档 = **60s**（14.11 基线，数据新鲜度优先）；
- 配置读 `load_config` 读缓存（零磁盘），异常回退内网值（TTL 非安全
  边界，降级无害）。

## ④ 运行时提醒配套（D4）——8 面板矩阵全落（F6）

非 QwenPaw 运行时对 QwenPaw 独有功能「提前禁用/隐藏 + 说清楚」，杜绝
「拨号失败 → 400/502/空白」糊涂态。新增共享判定 `isQwenpawOnlyDisabled`
（空值/qwenpaw 放行不误伤老 worker）+ 统一 `RuntimeNotice` 组件。8 面板：
| # | 面 | 行为 |
|---|---|---|
| 1 | 运行配置 | 既有 `spec.runtime=="qwenpaw"` 门 + 统一说明 |
| 2 | 审批四档 | 禁用卡 + 说明（对齐后端 400 语义，不拨号） |
| 3 | 频道配置 | 禁用页签 + 说明 |
| 4 | 技能 preload | 禁用开关 + 说明（分配层 CRD 视图照读） |
| 5 | 知识库文件 | 降级空态 + 说明（不发起文件/图谱拨号） |
| 6 | 会话窗（worker chats） | 隐藏入口 |
| 7 | 执行时间线（checkpoints） | 禁用入口 + 说明（不拨号） |
| 8 | legacy 实例（`runtimeDeprecated`） | 统一角标「Legacy · 建议升级 QwenPaw」 |

判据唯一来源 = controller API `spec.runtime` + `runtimeDeprecated`
（旧 controller 无字段 = undefined，降级为仅按 runtime 判定）。qwenpaw
路径零行为变化（回归门槛）。

## ⑤ 按钮对齐 QwenPaw 风格（F5）

宿主主题色已随 `ConfigProvider` 落到所有 antd Button（主色 #2563eb 等）；
不对齐的是 3 处手写 native `<button>`（重试/搜索×2，pill 圆角 16 + 自绘
hover 与宿主方形按钮不一致）。切换为 antd Button（继承主题 token，结构
与宿主同款）。

## ⑥ 工程规范

- 代码注释规范化：技术债（technical debt）相关表述统一为正式术语（4 处）；
- 提交正式化 + 脱敏（本批起严格执行；commit 不含内部标识/凭据）。

---

## 0.5.0-beta.14.21（2026-10-07 · 14.20 验收反馈批：工作流渐进落地 + 后台让权 + token 验证韧性 + 行内按钮统一）

**14.20 验收反馈的系统修复——工作流加载慢/与聊天争抢、Controller token 验证 500、行内按钮观感**

## ① 工作流「加载慢」+「加载时聊天也慢」（外网低带宽架构级修复）

根因（源码 + 实测确认）：
1. **整批落地空窗**：`projects-workflow` 聚合器一轮扫 36+ 项目，旧版
   `asyncio.gather` 等**全部**项目完成才一次性写快照——外网（5M WAN）首扫
   1-3 分钟，前端首载状态机在此期间 Spin 空转；
2. **执行中抢占**：后台扫描只在一轮**开始时**检查一次前台负载（inflight>12
   让权）；一轮可持续数十秒，期间用户切去聊天（房间消息单条 0.8-2.5MB），
   后台扇出与前台**共用同一个全局拨号闸（cap 24）+ 同一条 WAN 上行** →
   聊天明显变慢。

修（`projects_workflow.py` 单点）：
- **渐进落地**：项目名单一成功立即写快照（前端首屏只等 1 次 `/projects`
  往返，不再等全量 workflow）；逐项目 `/workflow` 完成即写，谁先完成谁先
  落地，前端 15s 轮询逐步看见（首屏秒级、渐进填满）；单项目失败保旧值、
  收尾清理消失项目——保旧/单飞语义不变；
- **执行中持续让权**：每项拨号前检查全局 async inflight，前台忙（>8）则
  每 0.5s 复检退避、单项最多让 10s（前台闲下来立即继续，预算耗尽不饿死）
  ——后台扫描礼让前台交互成为常态语义。

## ② Controller token 验证 HTTP 500（外网网关瞬时错的误诊 + 韧性）

实测：LAN 活地址 `GET /api/v1/teams`（Bearer JWT）= 200 <1s；外网路径
（Higress 网关 → Controller）偶发 500 = 网关/上游瞬时错（**非 token 问题**）。
旧版把任何非 200 一律报「token 无效」且 3s 超时（5M WAN 偏紧）→ 真 500 被
误诊为凭据错、慢验证「一直转圈要刷新」。

修（`verify-admin` 路径 B）：
- 5xx = 网关/上游瞬时 → 退避 1s **重试一次**（同一活地址再探）；
- 4xx = 凭据/权限（地址无关）→ 立即报「token 无效或凭据错误」，不重试；
- 超时/连接错 = 地址级 → 换下一地址，不重试；
- 超时 3s→5s（WAN 活地址 <1s，给瞬时抖动留余量）；
- **透出 5xx body**：报「外网/网关异常（HTTP 500）：<真实 body>——瞬时的
  网关或上游错误，非 token 问题，请稍后重试或检查外网路径」。

## ③ 行内动作按钮统一（下载/查看等「糊弄感」治理）

根因：产物/消息文件卡/项目文件的「下载」「查看」等行内动作按钮是
`type="text" size="small"` **纯图标**（几乎不可见、无文字），各组件各写
各的（字号 11/padding 各异）。

修：新增统一组件 `ActionBtn`（图标 + 文字标签 + small 可见边框，href/
download/onClick/直链鉴权 blob 下载全支持）；产物表（查看+下载）、消息
文件卡（下载+查看）、项目文件（下载）切换统一规格；操作列宽随文字
自适应。**刷新类（Reload）纯图标按钮保留**（通用交互约定 + Tooltip，
观感合理）。

---

## 0.5.0-beta.14.20（2026-10-07 · 14.19 验收反馈批：主题首帧一致 + 聚合图谱竞态 + 慢路径系统提速 + L2 门控）

**14.19 验收 8 项反馈的系统修复——每项先归因后落点，无点补丁**

## ① 顶部版本号未更新（14.19 验收显示 14.18）

根因：14.19 release 提交（`208d36c`）漏了 `frontend/package.json` 的 bump——dist 构建时
`__PLUGIN_VERSION__` 注入读的是 package.json，于是 14.19 包里显示 14.18。
修：bump 补提交（`8aa2ff4`）+ 本版本 14.20 双载体（plugin.json + package.json）同 bump。

## ② 知识库「团队聚合图谱」首载出非所选团队 worker（问题已久的竞态，三连环）

根因（源码级，与 14.18 修「agent 下拉错列全集群」同族、不同调用点）：
1. `loadMerged` 在团队结构（kbTeams）未落地时若被触发，`team=undefined → agents=""`
   → 后端 `agents` 缺省语义=**全集群**（router.py `kb_graph_merged`：空→`_kb_all_agents`）
   → 返回任意 8 个 agent 的图谱；
2. 触发点=refreshTick（SSE 事件）effect **无 teams 就绪门**——集群活跃时 SSE 秒级到达，
   与慢速 teams 拉取（5M 外网）形成竞态窗口；
3. 错误响应落地后，`!mergedGraph` 守卫**永久挡住**正确范围的重拉——只有切 tab 重挂
   组件复位（=用户看到的「切 tab 才正常」）。

修（单点语义：显示范围恒=所选团队；宁空勿错，与 14.18 scopedAgents 同款语义）：
- `loadMerged`：agents 为空 → 不落请求（清空态返回）——无参拉取从根上不可达；
- 新增 `mergedForRef`（已落地范围）+ `mergedGenRef`（单飞代际）：范围不一致即自愈重拉；
  切团队秒切时旧请求晚到被代际丢弃；
- refreshTick effect 补 teams 就绪门 + **30s 节流**（聚合图后端有 30s SWR 门，
  旧版逐 SSE tick 重拉=新对象引用→GraphCanvas 全量重布局——「加载慢」的持续观感之一）。

**加载慢的边界（诚实说明）**：聚合图谱首载=所选团队各 worker KB 图谱的本地冷计算
（14.19 起 to_thread 并发，semaphore 4）；此后 30s SWR + 磁盘缓存命中即快。
冷计算是本地 CPU/IO 成本，非网络往返——本批消除了「错图重拉」与「逐 tick 重布局」
两个可修因素，冷计算基线保留。

## ③ 保存配置 / 连通性测试又慢（5M 外网线）

归因（实测预算）：探测 timeout 4s × 失败重试 1 次 = **死地址单程 8s**（外网线拨
LAN 死地址=必然超时）。可达地址 <1s 不受影响——慢的全部成本在死地址上。

修（单点 `_probe_with_retry`，四族地址同收）：
- **超时烧满（≥80% 预算）= 确定性死地址 → 不重试**（后台自适应重测负责捡回恢复；
  快失败——拒连/DNS——仍重试，14.12「连通失败重试」的瞬断语义保留）；
- 默认 timeout 4→3s。
死地址单程成本 8s→3s（-63%）；连通性测试最坏墙钟 8.3s→~3s。
回归测试 6 条（tests/test_probe_retry_14_20.py）。

## ④ Controller token 验证「一直转圈圈」

归因：verify-admin 路径 B 按**配置序** [LAN, WAN] 逐地址 8s 超时——外网场景先拨
必死的 LAN（8s）再拨活的 WAN（<1s）= 常态 ~8s+ 空转。

修：
- 新增 `_ordered_ctl_urls`：**working-cache（最后已知可达）前置**，其余原序；
  常态首槽即活地址 <1s 返回；
- 单地址超时 8→3s（最坏 2×8s→2×3s，且死地址不重试）。
回归测试 3 条（working-cache 前置 / 无缓存保序 / 缓存地址已删不注入幽灵）。

## ⑤ 内外网固定「每次打开就是自动模式」+ basic 账密重填

排查确认（本机全链实证）：持久化链 PUT→落盘→回读**完整可用**
（含掩码凭据的位置合并语义：空串/`****` 回传=继承旧值，config.py
`merge_address_entries` L137）——插件层无丢失路径。
用户机器上的症状（模式+账密**一起**回退=整个 PUT 结果丢失）指向插件外因素
（桌面版容器/卷生命周期、或保存静默失败）。插件层无法代查宿主卷，故做
**自验证 UI**：保存钮旁新增持久化自检行——「上次落盘 HH:MM:SS」（config 文件
mtime，后端 14.12 已返回、前端此前从未消费）+ 目录可写性（不可写=橙色告警）+
hover 显示 config 绝对路径。另：完整配置「导出/导入」（14.14）可一键备份/还原。
**用户判读指引**：保存后看自检行时间是否更新 → 重开插件再看模式是否仍在 →
若回退且时间未变=没保存成功（看橙色告警）；时间变了但重开回退=宿主卷被重建
（非插件问题，用导出/导入恢复）。

## ⑥ 主题色贯彻不彻底（「每个组件加载主题色的逻辑和时间不一样」）

根因（架构级）：宿主主题有两条供给链——CSS 变量（宿主 App.tsx 页面加载时写 :root，
**首帧即有**）与 `/config/theme` 网络端点（**要等往返**）。CSS 变量组件首帧即宿主色，
antd token 组件先闪默认橙（#FF7F16）再变宿主色——同屏组件上色时刻不同。

修（单一事实源优先）：`hostTheme.ts` 新增 `syncHostTheme()`——首渲染**同步读**
:root CSS 变量（模块级快照，宿主整页刷新才变）构造 antd token 主题；
`useHostTheme()` 初始态=同步主题（**首帧即宿主色，零闪动**），网络 fetch 降级为
补全（radius 等细节）与旧宿主（无变量）兜底。CSS 变量 accent 优先、fetch 细节合并。
theme.ts 气泡色等既有消费方零改动（自动吃到首帧同步值）。

## ⑦ 连通性测试 Higress 503 橙色提示撑破行

根因：`ConnRow` detail 文案 span `flexShrink: 0` + 无溢出控制——长诊断文案
（503 + 网关说明）把行撑出容器。修：detail span 改可收缩 + 省略号，全文走
hover title（与同 URL span 同款处理，单点一致）。

## ⑧ 模型页不应向 L2 提供

L2（无 Controller token）用户「模型」页全部请求注定失败——入口不该存在。
修：侧栏 tab 按钮 + rc-tabs items 双端按 `hasCtlToken` 过滤；兜底 effect——
记忆 tab=models 的 L2 用户在 config 落地后回首页（config ready 前不判，
避免 L1 用户 config 异步窗口内被误踢；hasCtlToken false→true 翻转语义
14.13 决定不变）。

## 机械收敛批（同包交付）

- 时间格式化 3 副本 → `util.formatChatTime`（7 调用点）；
- 字节 humanize 3 副本 → `util.formatSize`（KB 无空格形态为准）；
- 剪贴板片段 5 处 → `util.copyText`（回调形态，i18n 零新条目）；
- WorkerChats 4s poller 补 tab-active 门（切走即停）；
- 净 -43 行。TS 5.9.3 TS2774 编译器假阳性（函数引用真值判断+分支内普通调用）
  → `typeof` 守卫（最小复现矩阵在验证报告）。

## 门

tsc 0 / poller 冒烟 8 断言 / i18n 1395 键 0 缺 0 重 / pytest 211（+6 新回归）

## 0.5.0-beta.14.19（2026-10-07 · 登录态可观测 + 凭据存储方案定稿 + SGLang 卡自适应节奏 + 前后端深优批）

**14.18 验收反馈批：登录态/凭据生命周期可观测与定稿 + SGLang 负载卡刷新回归的系统修复（自适应节奏）+ 消息/审批/工作流 P0 批 + 前后端性能深优 + 死码治理完成**

## 登录态可观测：401/过期 token 检测 + 状态横幅 + `/auth-status`

行业对标（浏览器 401 重提示 / Matrix token 失效重认证流）：凭据失效不该静默——用户必须能看见「哪条腿断了」并重登。

- **token 过期/401 检测**：轮询/请求层捕获 401 → 登录态横幅（顶部，可关闭）+ 一键跳登录；不再「点了没反应」的静默失效
- **`/api/agentteams-proxy/auth-status`** 公开诊断端点：`{authenticated, mode, detail}`——验收/排障一 curl 确认登录态
- 会话与凭据分离语义固化：**会话**（Higress console_session，进程内/cookie，重启即失效）与**凭据**（basic 账密，持久化）两层分开显示、分开失效——对齐业界 session/credential 分离惯例

## 凭据存储方案（对齐业界成熟做法，深度调研后确定）

调研结论（浏览器 Basic Auth 惯例 / Matrix 访问令牌生命周期 / OS keystore 与 CLI 凭据存储实践）：

| 业界层 | 成熟做法 | 本插件落点 |
|---|---|---|
| 存储首选 | OS 原生 keystore（macOS Keychain / Windows Credential Manager / Linux Secret Service） | **不可达**：插件是宿主壳内 web 前端，宿主 API 面（React/antd/fetch/getApiToken 等）无 keystore 桥——已源码证实 |
| 存储 fallback | 配置文件 + **严格 0600 权限**（业界明确认可的次选标准） | **现行即此**：config.json 600（T5a 已落地 + 回归测试）；卷为本地容器卷，不同步出机 |
| 作用域 | 按地址（origin）隔离凭据 | 每地址条目独立账密（内网/外网各配各的） |
| 显示 | 永不明文回显（掩码 + 「留空=保持不变」） | 掩码显示 + 留空保留（保存不覆盖缺口已修） |
| 失效 | 401 → 重新认证提示 | 本次新增：检测 + 横幅 + 重登入口 |
| 传输 | Basic=Base64 非加密，必须 TLS | 外网走 Higress TLS；内网 LAN 明文（已文档标注取舍） |

**决定**：不引入 WebCrypto 加密（密钥无处安放——同文件=白加密，用户口令=运维插件 UX 反模式）；0600 + 本地卷 + 掩码 + 失效检测 = 无 keystore 桥条件下业界认可的最优组合。若宿主未来暴露 secret 存储 API，迁移成本=一处 read/write 修改点。

## SGLang 负载卡刷新回归的系统修复（自适应节奏）

反馈「SGLang 卡片刷新很慢几乎没有刷新」——根因两重：① 14.17 一刀切 1s→5s 恒定档（为省 5M 行拨号牺牲了仪表活性）② 14.19 初版 diff 门把「更新于」绑成「最后变化时间」，空闲时停摆=假死观感。

系统修复（业界监控采集通式——Prometheus 自适应 scrape / nvidia-smi 活跃采样）：

- **自适应节奏**：数据指纹变化（推理中）→ **1s 快档**（恢复 1s 时代实时感）；连续 2 周期不变（空闲）→ **15s 慢档**（空闲负载本无信息量，省 5M 行拨号）。指纹=归一化 JSON（剥离每帧服务端时钟）
- **「更新于」=最后检查时间**（监控卡活性证明，每检查必跳）——值没变时卡片照样证明自己在看
- **机制**：`createPoller` 新增动态 interval（getter 档，每轮实时读档位），冒烟 P8 覆盖切档语义；首页/OpsPanel 双卡同案
- 实测（本机实拨 `/sglang/loads`）：0.44s/次、负载值逐帧变化（推理中快档触发）、空闲稳定（慢档触发）

## 消息/审批/工作流 P0 批

- **消息渲染窗封顶 150**：长会话 DOM 重渲成本封顶（滚动加载补旧，视口感知不变）
- **审批队列单点缓存**：多面板共享一份轮询结果（原各拉各的）
- **工作流双 poller 合并**：同端点双轮询合一
- **凭据覆盖**：保存凭据的空值覆盖语义统一（留空=保持不变，全表单一致）

## 前端性能深优批

- **裸 `setInterval` 归 `usePoller`**（WorkerChannels 等最后一处）：全前端轮询统一门控体系（切走即停 + 可见性暂停 + 恢复补跑 + 失败退避 + 抖动）
- **theme 对象 memoize**（每渲染新建 → 复用）+ **逐字段比对复用**（全等不重渲）
- **groupTurns 重分组 memo**（result-only 轮次不再每轮 O(n) 重算）
- **合并窗/可见性门**：refreshTick 300ms 合并窗（全集群刷新去抖）、SSE 5 类事件 500ms 合并窗、重连调度可见性感知
- **WorkerRuntimeConfig 拆分 `runtimeCfg/`**（CfgRow/GateParam/GateSection/helpers，单体 -325 行）

## 后端性能批

- **KB tar 解析 `to_thread` 化**（大 KB 不再卡事件循环）
- **`load_config` 读缓存**（高频读路径去重 IO）
- **双聚合器骨架去克隆**（`BgTicker` 骨架 projects_workflow 切换完成，tick 生命周期统一）

## 死码治理 + 豁免治理

- 死码清理批：净删 327 行 + 67 处 export 剥离；预埋接口误删两起事故 → **`PREEMBED-EXEMPT.md` 机器可查豁免清单**落仓（死码审计派单前置检查项；【预埋，勿删】标记与清单双写）

---

## 0.5.0-beta.14.18（2026-10-06 · 主题实时跟随 + 外网凭据全族补齐 + 认证语义 + 首渲竞态）

**14.17 反馈批：主题色与宿主对齐（~99 处 accent 硬编码 CSS 变量化，刷新即一致）+ 外网路径 401 全族补齐（运行日志 502 根因）+ 认证语义拆分 + 知识库首渲竞态修复**

## 主题色与宿主对齐（反馈「插件不少东西没有跟着 QwenPaw 的主题色」）

根因（源码级）：全插件 ~99 处 accent 硬编码（hex/渐变/浅底）——宿主换主题色后，即使刷新页面这层也不变色（这才是「不少东西没跟着」的真身）。

- **accent 全面 CSS 变量化**：`var(--app-accent, #FF7F16)`（fallback 原值，旧宿主无变量时行为不变）；透明浅底 → `color-mix(in srgb, …)`（原 `${PRIMARY}14` hex-alpha 拼接在 var 下会产生非法 CSS，全部改 color-mix）
- **刷新对齐**（宿主实际行为「QwenPaw 好像没有自动刷新，是刷新页面才更新」）：插件与宿主对齐 = **页面加载读一次**，不做实时跟随/轮询——宿主仅刷新生效时（宿主部署行为），跟随逻辑会让插件先于宿主变色造成失配（比不跟随更糟）。宿主刷新时 App.tsx 把生效主题写 `:root` 变量（2.2.2b4 源码实证 `--app-accent` 等），插件页面重挂载自动继承新色——零 JS 重渲染、零轮询
- 保留不动：语义色（成功/错误/警告/灰）、状态灯、分类色板（角色/Agent/类别——换主色会撞色）、canvas/3D 与 SVG attribute 语境（var() 不支持）、antd Tag preset
- 效果：宿主换色后**刷新一次** → 全插件（含此前不跟的 ~99 处）与宿主一致；同页生命周期内与宿主行为完全同步

## 外网路径凭据全族补齐（反馈「运行日志 HTTP 502: Docker API 401」）

根因：`docker-logs` / 审批 exec / 房间列表三处拨号点漏在 14.3「地址覆盖凭据」修复面外——外网固定档（address_mode=wan）只发 Bearer，公网网关 Basic 门拒收 → 401 → 透传 502。

- 全仓 18+ controller/matrix/sglang/gateway 拨号点 **100% 统一走 `_headers_for`**（该地址配了覆盖凭据则替换 Authorization，未配则原样 Bearer）
- 实测：外网 controller 路径 basic-only → 200（修复前 401）；内网 Bearer 路径行为不变
- Higress 连通性测试 5xx 提示加方向：外网 console 多为隧道暴露，503 = 隧道活着但后端瞬断（内网建议地址模式 auto/内网）

## 配置页认证语义拆分（反馈「Higress 的认证和 controller token 认证应该分开吧」/「Matrix 登录和认证卡片是不是重复或者冲突」/「SGLang 要什么凭据」）

- 「认证与登录」卡内两块凭据拆成**视觉独立区**：① Controller 认证（管理面：CRD/全量视图/日志）② Higress Console 认证（模型面：alias/提供商/路由）——各带系统归属与"互不相关"说明
- Matrix 登录加一行关系说明：= AgentTeams 消息系统账号（与 Matrix 地址同一账号，L2 只读），与 QwenPaw 页面自身登录两回事、不冲突
- SGLang 凭据行加悬停说明：本地推理服务通常无认证，仅公网网关 Basic 门才填，默认留空
- 运维页「模型网关路由」卡移除——模型页已有同款「模型网关配置」（功能超集），重复视图删除

## 知识库首渲竞态（反馈「知识库是 alpha-team，可一开始显示 daily-* 等本机 agent，切 tab 才正常」）

根因：初始探测（远端 worker 列表）在飞期间默认渲染"本机宿主 Agent"视图——首帧闪本机列表。现改：探测中一律 loading，探测结束才落远端/本机视图（手动切本机不受影响）。提示文案与实际权限对齐（L1 管理员见全部团队，L2 见自己团队）。

## 性能/调度全量测试（14.18 批）

- 45s 空闲稳态：**+8 拨号 / +8.4KB**（14.17 基线 +44 拨号；判据 <50/<50KB ✅）
- 并发闸 inflight 峰值 13/cap 24；审批扫 joined_rooms 30s TTL 缓存稳态零增量
- `/workers/*/chats` 4s = 会话面板打开时的主动刷新（关面板即停）——非泄漏
- 门：pytest 194/194、tsc 0、i18n 1384 键 0 缺 0 重、敏感 0、dist 2,372.58kB

## 0.5.0-beta.14.17（2026-10-06 · 凭据记忆 + Higress 连通性 + KB 冷时根治 + 低带宽性能批 4）

**凭据记忆重做（每个系统认证独立记忆）+ 连通性测试覆盖 Higress + 知识库冷加载根治（冷时实测 -64%~-78%）+  全量审计性能落码（稳态拨号再降，45s 基线 <50）**

## 凭据记忆重做（—— 反馈「输完 Higress 账号密码，控制器的 basic 认证又要重新输入」）

根因（源码级）：①脱敏 `***` 字面量回显进密码框——用户不清空直接输入 = 拼接串覆盖真凭据 ②回填 effect 依赖 config 引用，任意一次验证/保存/登录触发 config 刷新 → 未保存的表单草稿整体冲掉 ③controller_token 同款字面量回显。

- **空框=保持不变**：秘密字段永不预填（stored 标记 + 提交发 `***` 占位，后端 merge 继承旧值）；占位提示「已保存 · 留空保持不变」
- **显式清除=类型切回「服务自身认证」**（旧「选了类型但密码空=纯 URL」会把已存凭据误清除，已废）
- **回填冻结**：首载/换账号后初始化一次，之后 config 引用变化不再重置表单
- **六系统凭据状态总览卡**：Matrix 登录 / Controller token / Controller 地址凭据 / Higress 账号（Console 会话）/ Higress 地址凭据 / SGLang 地址凭据——绿/灰一眼可见
- 后端零改动（既有 merge 语义自洽，浏览器实测主保存不冲 auth）

## 连通性测试覆盖 Higress（—— 反馈「连通性测试也要测试 Higress」）

- `_probe_gateway`：可达性（GET /）+ **会话三态**（GET /v1/ai/routes：200=有效 / 401|403=已过期需重验 / 404=该版本不支持）
- 四地址族（matrix/controller/sglang/**gateway**）同层全并行——总时长=最慢单地址
- 前端：Higress 行（ok 时也显示 detail=会话态）+ **Higress 双地址各挂凭据编辑器**（四地址族凭据同构，公网入口挂 Basic/key 门时用，随保存落盘）
- 诊断面语义：不参与自动重排（Higress 生效地址由 verify 选定），后台 refresh 不传=零额外开销

## 知识库冷加载根治（K 批 —— 反馈「知识库加载能不能快一点」）

根因（实测）：冷时 tree 13.8–15.1s / graph 12.1s / merged 40.7s——**HTTP 往返次数**（非带宽；KB 数据本地，payload 几 KB~几十 KB）：graph compute 逐 md 文件单独请求（N 次）、tree 4–10 次探测、merged 零缓存。

- **K1 批量读**：`GET /kb/{agent}/files-batch`——单次 exec 分帧批量读（`===FRAME:<size>:<path>` 确定性边界，内容含标记串不串帧）
- **K2 tree 合并探测**：顶层/memory/digest/档案六文件 → 一次 exec `###SECTION:` 分段（原双通道逻辑保留为通道挂 fallback）
- **K3 merged 缓存**：30s TTL + 单飞（键=agent 集合）
- **K5 file 缓存**：30s TTL（文本类；二进制分支不缓存防放大）
- **冷时实测**（部署后 mv 清 kb-cache 首调）：tree 13.8–15.1s→**4.9–5.2s（-64%）**、graph 12.1s→**2.64s（-78%）**；二调 tree 5.8ms（磁盘缓存）/ graph 11.5ms / merged 8.3ms（内存命中，K3 实证）

## 低带宽性能批 4（P 批 ——  全量只读审计落码，逐个修补防护版）

 审计（15 发现，四面：端点缓存/组件渲染/45s 拨号预算/死代码）后按「先查证再动手」终审——3 项 P0 中 2 项被查证降级/改判（见「审计改判记录」），落码全为已实证根因：

- **/v1/loads 轮询 1s→5s**（HomePage+OpsPanel，快慢档合并）：前端最大可控频次，45s 稳态拨号主项（120×/36min→~30×）；5s 刷新对负载曲线仍属"活"
- **审批/＠ bootstrap 扫描缓存 10s→30s**（`_BOOTSTRAP_SCAN_TTL`）：10s TTL vs 15s 轮询=每轮必 miss 全房扫描；30s=半数命中（稳态全房扫描 4.5→~1.5 拨/45s）。**实时性零损失**——新审批/新 @ 走 sync_watcher 事件缓冲（零延迟），TTL 只管插件关闭期间的历史捞回粒度
- **messagesCache FIFO→真 LRU**：读命中刷新次序，热房不再因"插入早"被逐（13.10 全量历史语义不动）
- **媒体 objectURL 模块级缓存+去重**（同头像模式）：切房/滚动重挂不再逐条重拉 blob（300 条上限后只取不缓存）
- **member messages 页上限 10→5**：limit≤20 散在 500 条外=成员近乎沉默，省最坏 5×~250KB 上游拨号
- **i18n 门固化**（`scripts/i18n-gate.mjs`）：0 缺 0 重，排除 setStr 后缀误匹配（此前每批手打内联）

### 审计改判记录（判定 vs 查证终判——不逐个修补证据）

|  判定 | 查证终判 | 依据 |
|---|---|---|
| 「member/messages payload 无瘦身（全历史+全 content）」 | **改判：响应早已投影**（event_id/sender/body[:600]/ts 四字段），27.3MB 实为上游 /messages 翻页拨号（用户触发非常态）；仅落 maxPages 10→5 | router.py 端点体逐行查证 |
| 「后端 1s 单飞缓存」 | **降级 P2 不做**：前端 5s 后并发冷取场景基本消失，单飞机制收益≈0 | 频次推演 |
| 长房列表「P1 渲染面（虚拟化缺失）」 | **P2 暂缓**：实测 30 页（~550-1550 条）snapshot 1.2→1.8s 线性无拐点；真实使用上限≈1000 条；虚拟化与 loadMore 锚定/nearBottom/线程展开（13.14–13.19 五轮回归雷区）冲突 | 浏览器探针实测（TASK:jev-agentteams-research 36.5MB 房） |
| 死代码「fetchTeamsRooms / sendInboxNotify」 | **保留零删除**：两者均带【勿删/预埋】代码标注（排查工具/产物通知预埋），审计"候选"不覆盖显式 | 代码标注 + 方案 v5.29 |

## Verification

- pytest **194/194**（188 既有 +  KBBATCH 6 新）· tsc 0 · i18n 1378 键 0缺0重（固化门）
- 45s 拨号基线 +47（判据 <50 ✓；14.6 =+127）
- 敏感扫描 0
- KB 冷时对照表：已回填（tree -64% / graph -78% / merged 内存 ms 级）

---

## 0.5.0-beta.14.16（2026-10-06 · 反馈批 4 + 深度体检批 · 六修）

**配置记忆根治 / 设置页清理 / L2 门控 / 连通性提速 / 轮询调度修 bug / god-file 瘦身**

- **配置记忆根治（反馈）**：设置页「地址模式/凭据没有记忆」根因
  双修——① 首个 GET /config 失败被静默吞且零重试（装插件重载窗口/WAN 抖动
  命中）→ 3 次退避重试（1.5/4/10s）+ 进行锁；② 首载（null→payload）走高优先
  级落地，低优先 transition 只留静默刷新（修复被高优更新波抢占导致 state 不
  回填）。config 加载态三态化（loading/ready/failed）：加载中/失败横幅
  （含「显示的是默认值，勿直接保存以免覆盖」警示 + 重试钮），config 未就绪时
  保存钮禁用。E2E：真实配置回填全对；不改任何值直接保存 → 磁盘值不被覆盖。
- **设置页宿主 Agent 技能管理区块移除**：SkillsTab 组件（468 行）
  整块移除 + 16 个专属 i18n 键清理；旧「技能」tab 持久化态迁移落首页。
  SkillCenter 团队技能池不受影响。
- **L2 登录模式隐藏 L1 专属区**：Higress Console 地址卡与 SGLang
  「集群负载」卡（原注释标 L1-only 却恒渲染）按登录模式门控；L2 隐藏、
  已配置值持久化不丢。
- **连通性测试提速**：三类地址（matrix/controller/sglang）原三段
  串行 await（WAN 上每段吃满超时+重试≈12.5s，合计≈37.5s）→ 全并行
  （总时长=最慢单地址，≈8.3s）；timeout 默认 6→4s。逐地址语义/凭据/
  重试不变；3 条回归测试。
- **usePoller catch-up 失活门控（深度体检真 bug）**：窗口隐藏期间切走 tab
  → 恢复可见时失活 poller 仍补跑多余 fetch；onVisibility 加 isActive
  前置门（失活只恢复调度链不执行 fn）+ 冒烟断言 P7。
- **god-file 瘦身第一步（深度体检）**：SettingsTab 从 WorkbenchPage.tsx
  抽离独立模块（4813→3200 行；1430 行主体块与父提交逐字一致）；
  i18n DICT 孤立键 −57（全树字面量出现法，动态 tr 场景全保留）。
  纯结构动作，行为零变化。
- **全量自装自测**：11 tab 走查全绿（无 UI 错误）；45s 拨号增量 **+47**
  （14.6 峰值基线 +466/45s，−90%）；响应性 n=89 中位 5ms / max 20ms；
  配置权限 600；pytest 183/183。

## 0.5.0-beta.14.15（2026-10-06 · 全量自验 + 技术债体检批 · 两修）

**PawApp 入口死链修 / 死代码清扫 / 全量自装自测验证**

- **PawApp 入口死链修复**：web console 的 PawApp 加载器按 `plugin_type` 门控
  （`expectedType="app"`），本插件 manifest 含 `meta.tools` → 类型推断为 TOOL →
  直接打开 `/apps/agentteams-qwenpaw-workbench` 报 "PawApp frontend plugin not found"
  （2.2.2b4 实测复现，重试无效）。`meta.pawapp.entry_page` 改为指向全模式可用的
  `/plugin/agentteams-qwenpaw-workbench` 路由；`/apps/` 路由保留给 desktop PawApp
  宿主场景。index.tsx 入口文档同步标注该行为差异。
- **死代码清扫（二体检）**：删 `api.ts` 零引用导出 `fetchWorkerLoopStatus`
  （chat_id 变体——v13.6 起消费点已切 `fetchWorkerLoopStatusBySession`）；
  `sendInboxNotify` 经复查为**有意保留**（注释明示「预埋，勿删」，未来通知触发点入口）不删。
- **14.14 全量自装自测（ZIP 全新安装，生产部署）**：11 tab 走查全绿（首页/聊天/通知/
  工作流/产物/团队管理/知识库/自检/运维/模型/配置，无 console error）；45s 拨号增量
  稳态 +15 / UI 开启 +42（判据 <50 ✓，余量=worker-chats 头像灯 30s 轮询 + sync）；
  响应 max 16ms；KB SWR 缓存 6ms 命中；聚合端点 29 workers/36 projects 出数；
  持久化回读 + 600 权限 + 安装窗零插件 ERROR；pytest 180/180；已装 dist 与仓内逐字节一致。
- 门：tsc 0 · build ✓ · pytest 180/180 · i18n 1442 键 0缺0重。

## 0.5.0-beta.14.14（2026-10-06 · 反馈批 3 · 五修）

**特效跨页生效 / 配置备份导出导入 / KB 首访拖动顺滑 / 连点 Tab CPU −83% / 流式渲染 memo**

- **特效档位跨页生效**：此前档位同步只挂在工作台页——其他 console 页恒为 light（配置=off 也照跑），这是"控制没效果"的真身。现插件启动即拉取配置并**全页生效**（实测：off 档在 /chat 与插件页 动画 0/模糊 0；light 档保留动画+6px 模糊）。
- **配置备份 + 自愈 + 导出/导入**：保存自动写 config.bak.json；主配置缺失/损坏自动恢复；设置页新增「备份与恢复」——导出含凭据完整配置（复制保存）、导入粘贴恢复（先自动备份、拒收脱敏误贴）。一次导出=永别重填。
- **KB 首访拖动卡根治**：dist 级根因=3d-force-graph 引擎在装载后**逐帧 tick 160 帧**（约 2.7s，物理与拖拽同帧竞争）——"一开始卡、过一会/切走回来就顺"的精确机制。修=首帧前预收敛（warmup+alphaMin 调优）：实测引擎停时刻 3390→875ms、拖拽窗物理活动度 0.7→0.00； 暂停/恢复语义全保。
- **连点 Tab 边际 CPU −83%**：`useTabActive` 布尔快照（非本 tab 切换不再全量重渲）×4 面板 + `minPokeMs` poke 节流（半周期内不重复拉）+ 两面板 memo。实测边际 259→45ms/click（重序列）；并拆分证实剩余 ~50% 为宿主 app 底噪（上游议题）。
- **流式渲染 memo**：MdText/InlineMd/workerSessionState 值比较/RoomChat 子件 memo——流式期间已完成行不再逐 token 重解析重渲。
- 门：tsc 0 · build ✓ · pytest 180/180 · i18n 1442 键 0缺0重。

## 0.5.0-beta.14.13（2026-10-05 · 技术债治理批）

**插件全量技术债体检 + 治理：追踪面收敛 / 客户端去重 / 量化留档**

- **知识库切出卡顿根治**：3D 图「切走即停、显示即恢复」+ 修复恢复竞态（回访首帧 1.2-2s → 128-438ms）；团队页轮询加激活门控；6 处刷新 setState 进 startTransition。实测：KB→首页帧断 **66.7→16.8ms 恒定**、切走 GL 绘制 **2983→0/s**、切换窗 CPU 忙占比 71%→29%；工作流「双影」归因+两处样式修复。

- **追踪面**：误追踪的 harness 构建产物（bundle-1323/1324.js，可 esbuild 复现）已 untrack + 忽略（ZIP −~1MB）；
  `.gitignore` 策略补齐；根 ZIP/归档/版本残留扫描全净；零 `console.log/FIXME` 残留。
- **代码面**：`router._ctl_json` 与 `worker_status._ctl_get` 双份「ordered failover」合并为
  **`ctl_client.ctl_json` 单实现**（两处旧名保留薄包装——注入点/调用点零改动）。
- **留档**：`state/plugin-audit-20261005.md`（发现清单 + 处置 + 存量债量化：router.py 5,892 行/133 def、
  god 组件、下轮候选）。
- 门：pytest **170/170** · tsc 0 · i18n 1430。

## 0.5.0-beta.14.12（2026-10-05 · 可用性批）

**保存提速 / 后台让权 / 工作流首载修复 / 特效三档（轻量默认）/ 持久化硬化与诊断**

- **保存配置提速**：`PUT /config` 由「同步跑全地址探测」改为**后台探测**——实测 **4829ms → 百毫秒级**；保存失败明确报错（500 详情）；连通性测试仍为真实探测耗时（但不再卡保存）。
- **后台让权（bg_slot）**：worker 状态/项目工作流/KB 刷新共用后台通道（单飞 + 前台忙时跳过 + 90s 超时放弃）——周期扫描不再打满拨号闸门抢前台（dial-stats 曾实测 peak=cap=24）。
- **工作流首载状态机**：冷启动快照为空 → 「首次聚合中（自动刷新）…」+ 每 3s 自动重拉（≤180s，超时提示手动重试）；手动刷新带 `?refresh=1` 穿透缓存并触发后台补扫——修复「要过很久/刷新才正常」。
- **控制台特效三档（新，默认 light）**：**轻量＝动画全保留（旋转光环照转）+ 玻璃模糊半径封顶 6px（成本∝半径²，约降一个量级）+ 环境光钉静态**；关闭＝全停（最省电）；完整＝上游原样。设置页下拉、切换即自动保存。实测：light=光环运行+模糊 6px / off=全停 / full=原样。
- **持久化硬化 + 诊断**：配置写盘后**回读验证**（不一致即报错——"保存成功"以磁盘为准）；GET /config 增 `configPath/configSavedAt/configWritable`（「设置跳回默认」当场确诊）；新增 `/debug/tasks`（asyncio 任务清单，CPU 循环类定位）。
- 另：修复并发协作中一处 CSS 档位半迁移（fxMode 回填/保存补完）。
- 门：pytest **168/168** · tsc 0 · build ✓ · i18n 1430 键 0缺0重。

## 0.5.0-beta.14.11（2026-10-05 · 反馈批 2）

**模式自动保存 / KB 团队收敛 / KB 变才刷 / 玻璃模糊安抚 / RunningGlow 回归修复**

- **地址模式自动保存**：切换「固定内网/固定外网/自动」即落盘（此前只在点保存时持久化——用户看到"跳回自动"）。实测：UI 切「固定外网」→ 未点保存 → 配置即为 wan。
- **KB 变才刷（conditional revalidation）**：60s 后台刷新前先跑**轻探针**（只列目录条目元数据 name/mtime/size，不读文件内容）——签名一致 → 只重置时钟（**零深扫**）；变了才深扫。稳态 = 变才刷：实时性不变，容器读大降。
- **KB 团队收敛**：「聚合团队」选中后，Agent 下拉只列**该团队成员**（不再 mixed 全量）；当前 Agent 超出范围自动收敛到该团队 Leader/首个。
- **控制台玻璃模糊安抚（calm 扩展）**：sidebar sticky 分组头/浮动侧栏/头部等 17 处 `backdrop-filter` 模糊层在 calm 下停用——实测 console 页 blur 元素 **17+ → 0**。
- **回归修复**： 重写 calm 块时丢了 `[class*="RunningGlow-module"] *` 的 `*` 后代选择器（动画实际挂在无 class 的 span 上）——已恢复并实测每页动画复归 **0**。
- 门：pytest **155/155** · tsc 0 · i18n 1423 键 0缺0重。

## 0.5.0-beta.14.10（2026-10-05 · 反馈批）

**五反馈修复：地址凭据记忆 / KB 秒开（SWR）/ 组件日志倒序 / Tab 卡顿（memo+过渡）/ calm 生效确认**

- **地址凭据记忆**：配置回填此前只恢复 URL——basic/bearer 选择与账号密码丢失（被要求"再选一次再重填"）；现用 `entryToAuthDraft` 全量回填（密码以 *** 掩码回显，保存=保持不变）。
- **KB 秒开（SWR）**：冷读容器 3-17s → 磁盘持久缓存 + stale-while-revalidate：实测 **8ms 秒回**（cached/age 标记）+ 后台单飞刷新 + 启动预热上次 agent；重启/换页同样秒开。
- **组件日志**：最新在最上。
- **Tab 卡顿**：全仓面板 `React.memo`（此前零 memo，任何更新全量 reconcile 36K 行）+ 切换 `startTransition`（实测基线帧断 183-200ms 的目标）。
- **控制台特效节能**：用户确认有效（保留）。

## 0.5.0-beta.14.9（2026-10-05 · 扇出收敛批）

**controller 请求扇出治理（T9/）：状态灯 25 路/30s → 1 路；项目工作流 36 路 → 1 路**

- **Worker 状态聚合（T9）**：连接器侧后台 30s 单点扫描（29 worker 聚合缓存 + 单飞 + 保旧值），前端状态灯改单端点 `/workers-status`（原来每 30s 对全部 worker 逐一打 /chats、每窗口各一份）。实测：浏览器端 chats 请求 **25→0**。
- **项目工作流取数聚合**：连接器侧聚合 `/projects-workflow`（36 项目 workflow + 项目列表，缓存/后台刷/闸门；装配逻辑仍在前端、旧路径兜底）。实测：浏览器端逐项目 workflow 请求 **36→0**（单端点 1 路）。
- **首页产物延迟微调**：4s + 隐藏页不拉。
- （14.8 内容并入：控制台特效安抚、3D 图谱休眠、扫描增量、Tab 优雅化、Higress 归位——见下节。）

## 0.5.0-beta.14.8（2026-10-05 · 性能深修批）

**实测驱动全链深修：控制台特效安抚（GPU）/ 3D 图谱休眠 / 扫描全面增量 / Tab 优雅化 / Higress 地址归位**

- **控制台特效安抚（新设置项，默认开）**：上游 RunningGlow 光环（437×744 conic-gradient、4s 无限旋转——采样到连续旋转矩阵）与呼吸层停为静态动画，保留静态光效；设置页可切换。实测：控制台页面常驻动画 **2 → 0**。
- **3D 知识图谱休眠**：切换/隐藏时暂停渲染（`pauseAnimation` 门控 + IntersectionObserver/可见性兜底），实测隐藏态绘制调用 **2340 → 0 /s**、复返自动恢复。
- **扫描全量 → 增量**：@我/审批/工作流/产物四类扫描改「sync 事件探针 + 无变化零重扫」（600s 兜底全扫）；产物深扫实测 冷 ~37s → **增量 3.9s（-95%）**；首页产物卡改惰性拉取（不再卡装载窗口）。
- **Tab 切换优雅化**：切页轻过渡（仅 transform/opacity，170ms）；回访不闪骨架；知识库切换 **~2.1s → ~1.2s**。
- **Higress 地址归位**：Console 双址输入并入「地址配置」区（与 Matrix/Controller/SGLang 同处、带「当前」徽标）；地址模式固定档（固定内网/固定外网）覆盖 Higress。
- 另含 14.7 线全部内容（地址/凭据落盘 600、初始 sync -65%、消息零回拉、房间名缓存等，见下节）。

## 0.5.0-beta.14.7（2026-10-04/05 · 夜班批）

**低带宽性能批 3 + 安全硬化 + Higress 双地址——消息零回拉 / sync 载荷 -65% / 逐路径 bytes 计量 / 凭证落盘收紧**

- **消息面零回拉（T3+T4b）**：①「最近动态」改零拉取派生（直接消费服务端房间摘要 last_body/last_sender/last_ts，删除逐房全量重拉 effect——实测曾 45s +466 拨号 ≈10/s）②SSE room_message 帧携带最小载荷——**普通文本消息直接合并（活跃房零回拉）**，复杂消息保留 600ms 事件合并兜底 ③发送乐观回声（既有，保持）
- **传输层带宽瘦身（T4）**：①sync 载荷：timeline 10→2 + types 白名单——**初始 sync 实测 1426KB → 505KB（-65%）** ②`/messages` 过滤：代理层系统注入 + 连接器内部位点——**每页 5.2KB → 1KB** ③KB tree/graph 服务端 TTL 缓存（30s/60s）——重复访问**零容器读**（单次图谱构建曾逐文件 381 次 archive 读）
- **观测（.1）**：拨号计数新增 **bytes 计量**（总量 + 每路径字节，Top 100）
- **安全（T5a）**：config.json 含明文凭据且为 644 → **落盘 600 + 目录 700**；地址模式/地址级凭据持久化回归测试入档
- **Higress 内外网双地址（T5b）**：`gateway_admin_urls` 双址（legacy 单值迁移+镜像兼容）；verify/透传按序 failover；设置页双输入
- **测试工程**：conftest 通用清缓存；夜测工具 `tools/plugin-selftest.py`

**Verification**: pytest 135/135 · tsc 0 · node 冒烟 15 断言 · 初始 sync 实测 505KB · 45s 增量对表（14.6 闲时: +127 → 14.7: 夜测回填）

## 0.5.0-beta.14.6（2026-10-04 · 子批）

**性能批 2（系统性修复）——请求面收敛 / 轮询调度 / 拨号闸门 / 失效策略分层，全链路防回退**

- ** 统一请求缓存层**（`frontend/src/requestCache.ts`）：TTL + 在飞去重（同键并发合并为一次）+ tag 失效 + LRU（300 上限）+ force 旁路；15 个只读慢变端点接线（teams/structure、admin、workflow、projects、gateway、skills、kb、sglang、artifacts、spawns）；写路径（CRD/网关/技能/生命周期）后按 tag 失效
- ** 轮询统一调度器**（`usePoller`/`createPoller` + `tabActivity` 单源）：**17 处轮询迁移**——仅「活跃 tab + 页面可见」时触发（切走即停）、失败指数退避、恢复即补跑、防同步抖动；含 ops 页 1s 集群负载与组件日志轮询（WorkerChannels 原有门控件保留）
- ** 全局拨号闸门**（`agentteams_connector/dial_gate.py`）：**27 个异步拨号点全走 `GatedAsyncClient`**（含 `_h.` 别名形态）+ 7 个同步拨号点过 `sync_dial_slot`——「点开全部 tab」的并发不再叠乘（上限可配：异步默认 24 / 同步默认 8）
- ** 地址失效策略分层**：仅地址相关/瞬时错误（401/403/408/429/5xx/传输）换下一地址；**确定性 4xx（404/409…）不再跨址重试**——消除 spawns 409 类白跑
- ** spawns 修复**：`fetchWorkerSpawns` 带 `?team=`（跨团队歧义消歧，不再 409）+ 60s 缓存去重（多处调用合并一次）
- ** 频度治理**：team tab 强制刷新改 stale-first（30s 内免 force）；集群负载 1s 轮询改「可见+活跃」门控 + 慢响应自适应降频
- ** 拨号计数**（`GET /debug/dial-stats`）：总次数/在飞/峰值/路径 Top-20——修复验收与排障对账
- **防回退**：2 条静态护栏测试（禁止裸 `httpx.AsyncClient(`、同步位点必须带闸门）

**Verification**: pytest 124/124 · tsc 0 · node 冒烟 7+5 全绿 · build 2,359.90kB（gzip 657.78kB） · setInterval 残留=1（既有门控件） · 敏感扫 0 · 代码提交 `a449c2c`（后端）+ `ee3d9f7`（前端）

## 0.5.0-beta.14.5（2026-10-04 · 子批）

**性能批（事件循环阻塞 +  串行往返 +  轮询退避 +  阻塞 DNS）——插件不再冻结宿主；慢端点提速 5–7 倍**

- ** 五处裸同步调用全部 to_thread 化**（"点 tab 整页冻结"根因）：`/teams/rooms` 的 `joined_rooms`、`/dm` 的 `create_dm`、`/login`、selfcheck `run_l2` 两处调用点、L3/L4 五处（含 **45s 长轮询**）——实测事件循环最大停顿 **695ms → 21–49ms**
- ** 串行往返改并发 + TTL 缓存**：`approval/list` 全量串行遍历 ~31 容器 → `asyncio.gather`（并发上限 12）+ 20s TTL 缓存（`approval_set` 三处写路径主动失效）；实测 **23.5s → 4.21s（冷扫）/ 秒回（缓存命中）**。`teams/rooms` 单房两往返（成员+房名）并发：**11.3s → 3.56s**
- ** docker-logs 轮询退避**：连续失败 ≥3 次退避到 120s（恢复自动回 15s）；静默失败不再清屏（保留上次成功内容 + "更新于"看陈旧度）
- ** selfcheck 阻塞 DNS 修复**：`_resolve_ip_hint` 60s TTL 缓存 + `_attach`/`diagnose_target` to_thread 化（DNS 慢不再冻结）
- ** 核查（无改动）**：user_id 反推 homeserver 陷阱=无违规（18 处全走 `_pick_address/_ordered_addresses`）

**Verification**: pytest 116/116（113 基线 + 3 新护栏：并发生效/缓存命中/容错）· tsc 0 · vite build 单文件 ~2,356kB（gzip ~656kB，0 import）· i18n 1,417 键 0 缺 0 重 0 空 · 敏感扫 0 · 独立 AST 全扫「async 内直调阻塞」=0 残留 · standalone 实测（真配置 WAN、31 容器）：approval/list 4.21s/缓存 0.00s、teams/rooms 3.56s、冻结探针 21–49ms

## 0.5.0-beta.14.4（2026-10-04 · 子批）

**配色跟随 QwenPaw 主题色（2.2.2+ 新特性）/ 模型配置编辑与删除（对齐 dashboard）/ Controller 5xx 优雅降级 / 设置页 UI 整理**

- **配色跟随 QwenPaw（QwenPaw ≥2.2.2）**：
  ① **主色不再硬编码橙色**——插件 antd 主色（按钮/链接/选中态等全部 token）改从宿主生效主题读取（`GET /config/theme` 经宿主桥，自动带认证）：宿主用默认主题时表现与旧版一致（默认主色即橙 `#FF7F16`）；宿主主题色被自定义后插件整体跟随（accent / accent_hover / accent_bg / 圆角 radius 全映射）
  ② **深色模式独立跟随**——宿主深色主题色（`dark.accent` / `dark.accent_bg`）在插件深色模式下优先生效；聊天「自己的气泡」底色 = 主色浅底派生（浅色 8% / 深色 18% 透明度），同样跟随
  ③ **旧宿主零变化**——无 `/config/theme` 端点的旧版本（<2.2.2）静默回退内置默认，行为与旧版逐像素一致
- **模型配置编辑/删除（模型网关配置页，对齐 dashboard 模型管理面）**：
  ① **AI 路由 / LLM Provider 行内「编辑」**——Console 数据源下每行新增编辑按钮，弹窗按 Console 原始记录全字段预填（上游+权重+模型映射 / 请求模型匹配 / 认证与授权 consumer / 类型协议地址映射等），保存走 Higress Console `PUT /v1/ai/{routes,providers}/{name}`（与 dashboard 模型管理面同款端点与语义）
  ② **行内「删除」**——Popconfirm 二次确认，走同款 `DELETE` 端点；删除/保存成功自动刷新
  ③ **凭据保护（与 dashboard 同款）**——编辑提供商时令牌留空 = 保持现有凭据（不预填，避免把脱敏回显值写回）；编辑模式名称锁定（名称在 URL 路径上，不支持改名）
  ④ **提示文案按数据源区分**——Console 源 = 「添加/编辑/删除经 Console 会话透传（与 dashboard 同款端点）」；Controller 只读目录源 = 黄色提示「当前为只读——编辑/删除需管理员账号密码验证（Console 会话）后开放」（替换旧版「请用 Higress Console 或 dashboard」的墙式文案）
- **Controller 5xx 优雅降级（外网「日志 501」的插件侧体验修）**：模型网关配置页与运维页网关目录卡，Controller 返回 5xx（501=网关后端未配置 / 502=Console 不可达等）时不再显示原始错误噪音，改为可操作提示（「请检查 Controller 的网关后端配置（Higress Console 可达性与凭据），稍后重试」）。服务端 501 根因排查另行跟进（见上游 issue）
- **设置页 UI 整理**：长单栏改**分节卡片**——「聊天页面」（分栏开关+事件流连接态）/「访问地址」（Matrix/Controller 双地址+凭据+地址模式+连通性测试）/「认证与登录」（Controller 认证双模式+启动偏好）/「集群负载」（SGLang 模块）/「配置迁移与诊断」/「Matrix 登录」各自成卡，卡片底色与边框跟随宿主主题；说明文案收编 i18n（双语）；保存按钮独立一行

**Verification**: tsc 0 · vite build 单文件 ~2,354kB（gzip ~656kB）· pytest 113/113 · i18n 1,417 键 0 缺 0 重 0 空 · 敏感扫 0（源码与 dist 双查）

## 0.5.0-beta.14.3（2026-10-04 · 子批）

**WAN 通用认证（外网公网入口 401 根因的插件侧修复）：地址级覆盖凭据（Basic 门 / API key 门）+ 诊断五档 + 错误四档 + SGLang 外网接线**

- **地址级覆盖凭据（通用设计，内网零配置零行为变化）**：
  ① **地址条目 = URL 或 {url, auth?}**——设置页每条地址（Matrix 内/外、Controller 内/外、SGLang 内/外）下方新增「公网凭据」选择器：不使用（默认，服务自身认证）/ Basic 认证（公网网关 Basic 门，如 Caddy）/ API Key（Bearer，公网网关 key 门，如 Higress）。内网地址不填=纯 URL 字符串，配置形态与旧版逐字节兼容
  ② **首拨即用，无重试环**——有覆盖凭据的地址第一次请求就带对应 Authorization（Basic base64 / Bearer），不依赖 401 质询触发（确定性）；凭据只落本机 config.json，脱敏回显（***）、不进日志、不进前端明文
  ③ **单一出处拨号解析**——全部 20 处拨号点（代理 /sync / workers 族 / 知识库容器族 / SGLang / L1·L2 自检 / 管理员验证 / 宿主桥 / Matrix 用户态 API）统一走「地址 → 覆盖凭据 → headers」helper，新增拨号点不可能漏（逐个修补防护）
  ④ **凭据合并语义**——保存时按位置合并：留空/脱敏 *** = 保持已存值（改 URL 不清凭据、改 URL 类型不误清）；纯字符串提交 = 显式清除；类型选了但凭据缺 = 降级纯 URL（诚实不装）
- **诊断五档 + 错误四档（外网断连一眼定位）**：连通性测试 / 自检逐地址探测时——① 带该地址覆盖凭据探测（WAN 门地址带凭据才可能 200，自动重排才选得上，旧版不带凭据探测 → WAN 地址恒 401 永远轮不上生效）② 401/403 三看分诊：`WWW-Authenticate: Basic` = 网关 Basic 门（提示「设置页该地址填公网凭据」）/ 无质询 + 空 body = 网关 API key 门（提示填 API Key）/ 无质询 + JSON body = 服务层 token 被拒（检查 token）/ 403 = 权限不足；已配凭据仍被拒 → 直接点破「凭据不符」
- **SGLang 外网接线（Q4 入批）**：SGLang 双地址外网入口可配 API Key 覆盖（如 `https://higress.sat...:7113` 带 key）——创建 Worker 的在服模型列表 / 首页集群负载卡外网同样可拉；内网地址无凭据裸拨不变
- **行为变化说明**：`config.json` 的 `matrix_homeservers` / `controller_urls` / `sglang.urls` 条目升级为 `str | {url, auth?}`（旧纯字符串配置自动兼容，零迁移成本）；`/config/test` 请求条目同形态（草稿凭据未保存也能当场验证公网门）

**Verification**: tsc 0 · vite build 单文件 ~2,343kB（gzip ~653kB）· pytest 113/113（含新增 23 例：条目解析/凭据匹配/合并语义/脱敏/质询分诊/PUT 全链路）· i18n 1,393 键 0 缺 0 重 0 空 · 敏感扫 0（源码与 dist 双查）

## 0.5.0-beta.14.2（2026-10-03 · 子批）

**14.1 反馈四件：外网断连根因修复（代理 4xx 语义 + 直拨族地址 failover）/ 分栏判定计入话题面板 / 底部跟随 DOM 增高不丢 / 陈旧审批通知不再弹**

- **外网「controller 401、知识图谱 500、连不上」三根因全修**：
  ① **代理 4xx 不再污染生效地址**——catch-all 代理此前对任何 HTTP 响应（含 401）都标记「生效地址」，一次 401 即把死地址钉在 failover 链首位，切回内网后恒 401；现仅成功（<400）才标记
  ② **代理 GET/HEAD 遇 4xx/5xx 换下一地址**——外网入口若是网关代理（401=要会话）、直连控制器健康时，旧版永不 failover；现自动换地址，全败时返回首个非 2xx 响应（上游 401 诊断 body 保留）；写请求（POST/PUT/DELETE）遇 4xx 不试下一地址（不在另一地址重放写操作）
  ③ **直拨族全改 ordered 地址 failover**——知识库容器通道 / Controller JSON 通用调用 / 团队结构 workers 查询：旧版只拨单一地址（生效缓存或列表首个），4xx 立即返回；切网窗口恒 401 或卡满超时；现 200 即止、4xx/5xx/传输错换下一地址
  ④ **知识库 500 潜伏 bug 修复**——`/kb/agents` 的 Docker 降级路径误调审批兜底函数（引用了不存在的变量 → NameError → 500，Docker 通道 401/403/502 即触发，切外网后 WAN 链路首现），且返回形状与前端契约不符；改为控制器 workers 权威源 + KB 契约形状
- **分栏判定计入话题面板**：单/双栏判定此前不含话题（线程）面板占宽——开着话题把窗口拖窄，聊天区早已局促但判定不触发，要继续收窄才切单栏；现话题面板打开时其占宽（280–560，随拖拽实时）计入判定，可用宽 <800 即切单栏，关话题恢复
- **底部跟随不再丢**：跟随此前只在消息数变化时执行；图片加载 / 卡片 / 产物渲染后撑高时不触发，贴底用户看着内容把视口顶离底部；现滚动内容尺寸变化（ResizeObserver 观察内容行）+ 处于贴底态即自动跟随，上翻回看历史不受影响
- **陈旧审批通知不再弹**：审批已批完 / 超时结束后，打开聊天页仍会弹浏览器审批通知（通知对应的审批已不存在）——根因是「已见审批」记录只活在组件实例里，重开插件 / 换房间时历史审批全被当新到达；双保险修复：① 打开房间的首批历史只登记不通知 ② 真正新到达的审批，弹前查待审批权威源（实时缓冲 + 历史扫描），event 在列才弹，查询失败宁漏弹不弹陈旧；页内审批卡与通知中心不受影响

**Verification**: tsc 0 · vite build 单文件 ~2,337kB（gzip ~651kB）· pytest 90/90 · i18n 0 新增 · 敏感扫 0

## 0.5.0-beta.14.1（2026-10-03 · 子批）

**S1 聊天实时性三件套（「断流不自愈 / 后台 tab 新消息不出现」根因修复）+ 地址手动固定档（address_mode）**

- **聊天实时性（S1）**：三个根因全修：① **SSE 重连状态机**——退避封顶 60s 后不再永停（宿主重启/换容器/网络恢复即自愈，持续断连时 60s 轮询兜底并行）；401/403 会话失效不再永停，60s 周期继续探（重登后宿主 token 刷新，下次 connect 自动恢复）② **流看门狗**——后端每 15s 发「: keepalive」注释帧，45s 无任何字节（含 keepalive）判定 TCP 半死挂（NAT 超时/代理 idle-kill 未发 FIN）→ abort 走重连路径 ③ **可见性追平**——后台 tab 的 setInterval 被浏览器节流至 ≥60s，回前台/窗口聚焦立即拉一次消息 + 房间列表（3s 防抖防事件风暴）④ **重连追平**——watcher /sync 不回放断连期事件，断连 >5s 恢复瞬间立即拉活动房间消息 + 房间列表全量 ⑤ **设置页事件流连接态可见**——绿「已连接」/黄「已断开——自动重连中（上次断开 HH:MM:SS）」，S1 类排障一眼定位
- **地址手动固定档（address_mode）**：设置页新增三选一（自动=默认 / 固定内网 / 固定外网；列表顺序约定=[内网, 外网]；保存后不重启即生效）。固定档下请求只用固定地址（failover 链退化为单元素），失败明确报错「地址模式=固定内网/外网：失败不自动切换——请检查该链路或切回自动」，不静默 failover；后台探测循环照跑（连通性测试仍显示另一条路径的延迟，固定地址带蓝色「固定」徽标）；auto 档语义零变化（存量行为回归护栏）
- **行为变化说明**：`GET /config` 的 `effective` 回报三类地址由「cache 空=空串」改为「cache 优先、miss 回退首个地址」（auto 档更诚实；固定档回报固定值）

## 0.5.0-beta.14（2026-09-25 · 正式号）

**13.2–13.24 批次合并 release（聊天 / 会话 / 团队 / Worker / 工作流 / 技能 / 知识库全面改造 + 构建瘦身 −5.3MB）**

- **聊天 Element 化**：@mention 双向 Element 格式（发送 body 短名 + formatted_body matrix.to + m.mentions；接收整 MXID 与短名统一 pill——`_require_mention` 下 Worker 不再漏消息）；「加载原消息」Element 式滚顶自动续拉（链式分页无硬上限 + 锚保持 + 终止四条件）；历史预取管线（开房即后台预取下一页、命中零等待、加载提示几乎不可见）；消息跨房间修复；置底 Element 式锁定；ToolBubble 状态色 + 分区展开 + 代码块 hover 复制
- **会话与状态灯**：会话列表卡片化（整卡点开、状态点恒显）；会话窗 /sync→SSE 事件驱动实时（4s 降兜底）；**状态灯三落点**（idle 灰 / running 蓝呼吸 / done 绿：群内每条消息 Worker 头像右下角 + 成员头像条 + 团队管理成员列表）
- **团队管理**：首屏一次性就绪 + **首刷三层冷窗口根治**（structure 多地址 per-request failover + 探针 3s + connect 超时 3s + 首帧拆分——结构先到先渲染，子任务异步补齐）；房间列表 Element 化（SSE 增量，不再全量刷新）；侧栏角色筛选 chips（Leader/Worker/Manager，列表不分割）；**配置团队弹窗完整化**：subagentModel（留空=继承 Worker 主模型）+ 内嵌团队技能节（搜索/上传/新建/下载 + 分配矩阵 + MCP 卡）+ **批量设置模型（Leader / Workers 两批，单团队 scope，复用逐行 diff 保存链路）**
- **Worker**：per-worker 技能一等公民（物化层全字段 + 预加载小开关，热加载）；**工具执行安全四档卡**（审批数据面统一到 #1216 Controller 主路径，旧 Controller 404 自动回退、502-unparsable 回退，OFF capability 显形）；**运行配置六 tab，系统 tab 审批级别可编辑**（同源四档卡）；资源管理集成拓扑（技能两层/MCP/频道/工具一站式，单 Worker 免选）；spawn 树工具/技能白名单显示（#7004 消费侧）；心跳态显形（#1247）
- **工作流与看板**：看板 8 列等高（宽 4×2 / 窄 2×4，全实测高度）；拓扑优化（统计条 + 缩放 0.4–2.0 + 节点 subagent 行 + 点节点→任务巡检 + 左栏拖宽 220–520 持久化）；**DAG 与 Mermaid 合并为单一 DAG 视图**（层行水平居中 + 节点 hover 高亮；mermaid 依赖整体退役，单文件构建 7,624→**2,332kB**）；删团队撤销（快照重建，6s 撤销窗）
- **技能中心**：L2 双模式（Matrix 身份 team-scoped 可写本团队技能矩阵，L1 零变化）；上传（zip multipart 透传）/ 自定义新建（SKILL.md 在线打包）/ 下载（版本门 + 上游端点）；技能两层显示（分配层 / 物化层，绿/黄/灰）
- **知识库**：413 根因修复（整 workspace tar 上传列取→双通道 exec find 主 + tarball 回退，180/176 文件工作区 0.16–0.22s 全 200）；符号链接跟随；两栏等高 + 树独立滚动；2D 知识图谱高亮稳定（点节点看连接不再闪断）；**项目群↔项目三源关联**（workflow 权威源 ∪ `Project:` 命名 ∪ `TASK：<projectId>` 任务房）
- **其他**：Loop 设置 QwenPaw 对齐（4 模板 + doom loop 参数 + 记忆后端可编辑）；AgentActivityTrack 任务轨（项目名 + 状态 + done/total + 等待人工介入）；未读气泡自绘（数字居中 + 99+ + 白描边环）；图标库 70 枚全 SVG 化（UI emoji 清零，6 类保留）；宽窄屏双基准（窗口 ∩ 容器实测，ResizeObserver 跟随）
- **技术面**：群消息加载逻辑收敛进 `roomHistory.ts` 纯 TS 状态机（I1–I6 不变量成文）；UI harness 五套 25+ 例回归锚点；i18n 1,376 键中英镜像；单文件构建约束（0 import 语句，宿主 blob 安全）

**Verification**: tsc 0 · vite build 单文件 2,332kB（gzip 650kB）· pytest 71/71 · i18n 1,376 键 0 缺 0 重 0 空 · ui-harness-1324 20/20 · 敏感扫 0（全包全部文本条目）

---

- **文档 emoji → 纯文本（发后修）**：README + docs/ 的界面图标 emoji（🏠💬🔔🔀📦👷📚🧩🎯🔍🛠⚙✉ 等）全部移除、改纯文本标签——13.13 起图标库已全量 SVG 化（icons.tsx 71 枚），文档 emoji 与实际 UI 不符；CHANGELOG 历史条目保留 emoji→SVG 替换记录原文（那是历史陈述，不是当前描述）

## 0.5.0-beta.13.24（2026-09-25）

**13.23 反馈 6 件：团队管理首刷/手动刷新慢（根因=双地址冷窗口，全链修）/ 工具执行安全 502（上游缺 /api 前缀，插件回退缓解 + 上游修复支）/ 审批级别改可编辑（运行配置「系统」tab 内嵌审批控制）/ 未读气泡数字居中且永不含住外 / DAG 与 Mermaid 合并（撤 mermaid 依赖 −5.3MB，DAG 居中+hover 优化）/ 配置团队窗口批量改模型（Leader/Workers 两批）**

- **团队管理首刷不出 + 手动刷新也不行，要等一会（第三次复发的根因）**：
  连接器双地址（LAN IP 优先 + 公网域名）冷启动窗口——进程内存 `_working_cache` 每次容器重启（即每次装新 beta）清零，前 15s 探针延迟内请求全按配置顺序拨 LAN IP；非 LAN 网络下 LAN IP 的 SYN 被丢弃 → 每请求 +12.3s（6s 超时×2 重试）才 failover 公网；`/teams/structure` 更是**无 per-request failover**（单地址 10s 超时）。
  全链修：① structure 端点 controller 拨号改多地址 failover 循环（同 catch-all 代理语义）+ 成功即标记 working 地址 ② structure 的 matrix 回退同样多地址 failover + 30s 上限 ③ 全部 connect 超时 6s→3s（坏地址快速识破）④ 探针延迟 15s→3s（会话启动即收敛）⑤ 前端 `refreshTree` 拆分——structure 先到先渲染树，spawns（多项目扇出）异步合并不拖累首帧 ⑥ `requestJson` 支持 AbortController 超时，structure/admin 取数 30s 封顶。
- **工具执行安全「HTTP 502: worker returned an unparsable running config」（上游 bug  + 双端修）**：
  上游 Controller `worker_approval.go`（#1216）拨 QwenPaw 上游配置**漏 `/api` 前缀** → 命中 SPA catch-all 返回 200 + index.html → JSON 解析失败 → 502 unparsable（GET/PUT 同中）。
  插件侧：读/写回退条件 404 → **404 ∪ 502-unparsable**（旧端点继续可用，不阻塞）；L2 回退 401 时给精确提示。
  上游侧：`SC/AgentTeams` 新支 `fix/worker-approval-api-prefix`（2 行修复 + 单测，go 门绿）——重建 Controller（官方镜像）后主路径转正。
- **运行配置「审批级别」不再只读**：
  运行配置卡新增「系统」tab，内嵌与 Worker 管理/房间成员卡**同源的审批控制**（四档卡选择器 + 读/写双路径回退 + L1/L2 权限语义 + OFF capability 提示，全复用零新链路）；approval_level 经 WRC PUT 会被服务端 400 拒绝，改走审批端点，无双写。
- **未读消息气泡：数字居中 + 永不含住外**：
  团队总览群卡/私聊卡的 antd Badge 替换为自绘 `UnreadBubble`——flex 双轴居中、min-width 16/height 16/内边距 0 4、`>99` 显示 `99+`、1.5px 白描边环（卡片底色上对比清晰）。任何位数数字都完整可见且居中。
- **工作流拓扑 DAG 与 Mermaid 合并（「是差不多的东西，没必要分两个」）**：
  两图同构（Mermaid 视图=上游 `?format=mermaid` 快照渲染，**无交互**；DAG=自绘分层 SVG，**可点节点巡检**）→ 撤 Mermaid 视图与其依赖（mermaid 库，构建 **−5.3MB**，单文件 7,624→2,332kB），保 DAG 并优化：层行**水平居中**（原左对齐）、节点 **hover 高亮**（描边加粗）、节点 190×40→200×44。
- **配置团队窗口批量改模型（「leader/workers 两批，按团队改不是全改」）**：
  配置团队弹窗新增「批量设置模型」区（成员行上方）：Leader 批（team_leader 行）+ Workers 批（其余行），各一个模型选择框——刷值即同步到对应角色每一行，走**既有逐行 diff 保存链路**（PUT /workers 合并语义，只发改动，provider 不动，留空=不改）；打开弹窗时重置。
- **i18n**：1,376 键 0 缺 0 重 0 空

**验证**：tsc 0 · vite 单文件 2,332kB（gzip 650kB；0 import 语句=宿主 blob 安全）· pytest 71/71 · ui-harness-1324 20/20（气泡居中/零溢出/99+ · 无 Mermaid 残留 · 层行居中 · 节点 hover 加粗 · 批量刷值行内同步+diff 标+Workers 批独立 · 系统 tab 四档卡可编辑）· i18n 1,376 键 · 敏感扫 0（源码+dist 解码）

---

## 0.5.0-beta.13.23（2026-09-25）

**审批数据面统一到上游 #1216：L2 账号开放团队内读写 / OFF 权限（#1273）显形 / 编辑入口指引**

- **「工具执行安全」读写主路径切换（#1216，上游 9/16 已合并）**：
  审批级别读/写此前只走旧端点（docker 直读 agent.json / PUT running-config，需 L1 管理员 token，L2 恒 401）；现优先走 **Controller 审批端点**（`GET/PUT /api/v1/workers/{name}/approval`，catch-all 透传：admin token 在 = L1，空 = Matrix 凭据 = **L2 team-scoped 可读写本团队 Worker**）；旧 Controller（无 #1216）404 → 自动回退旧端点（L1-only），行为兼容。
- **删除过期权限文案**：旧提示「L2 账号无权限读取（需 L1 管理员凭据；上游 L2 写路径 PR 合并后自动开放）」的前提已不成立（#1216 已合并）→ 改为凭据/范围问题的准确提示。
- **OFF 权限显形（上游 #1273：approval_level=OFF 门控 approval_policy capability）**：
  四档卡下方新增静态提示——OFF 需 approval_policy 权限（L1 管理员固有；L2 需显式授权，无权限提交返回 403，错误详情透传显示）。
- **运行配置「系统（只读）」tab 指引**：approval_level 悬停提示补「编辑入口：Worker 管理展开行 / 房间成员卡的『工具执行安全』卡」。
- **i18n**：1,373 键 0 缺 0 重 0 空（+3 新增、1 过期键替换）

**验证**：tsc 0 · vite 单文件 7,624kB（gzip ~2,151kB；0 import 语句=宿主 blob 安全）· pytest 71/71 · ui-harness-1323 14/14（主路径读/回退读/权限文案/主路径写/回退写/OFF 403 透传/旧文案回归防）· i18n 1,373 键 · 敏感扫 0（源码+dist 解码）· 版本载体 10 文件

---

## 0.5.0-beta.13.22（2026-09-24）

**13.21 反馈（7 件）：团队技能团队隔离（目录/分配矩阵/MCP 只管本团队）/ Mermaid 并入拓扑依赖图（第 5 视图退役）/ 团队配置弹窗收起动画 / 2D 知识图谱选点持久 / 未读徽章挂卡片头像右上角 / 子代理默认模型同款选择框 / 私聊角色改下方筛选 chips**

- **团队技能节团队隔离（「团队技能（目录/分配矩阵/MCP）就只管这个团队的」）**：
  团队配置弹窗内嵌技能节的**分配矩阵**此前误用全量 Worker 列表——跨团队 Worker 泄漏进本团队矩阵；改为只渲染 `onlyTeam` 的 Worker（目录/上传/MCP 卡 13.21 已按团队 scope，本轮补矩阵最后一处泄漏）。
- **Mermaid 并入拓扑依赖图（「不需要新开第 5 项，把拓扑的依赖图优化就好」）**：
  13.21 的第五视图「Mermaid」退役——拓扑依赖图内加**图样式切换**：DAG（交互，节点点看任务详情）/ Mermaid（上游 `?format=mermaid` 快照直渲染，观感更优）；选择本地持久化；已持久化 `wfView="mermaid"` 的旧用户自动迁移到「拓扑」（体验不丢）。
- **团队配置弹窗收起动画**：此前只有弹出动画、收起瞬间消失；现收起走 antd 退出过渡（`afterClose` 才卸载，动画期间内容保持不闪空）。
- **2D 知识图谱选点持久（「点节点看连接只闪一下箭头」）**：
  根因=聚合（merged）模式传给图谱的 graph 对象每次 render 新建引用 → 选中态 effect 每次重渲染即清除（高亮闪一帧）；改为**仅当选中节点在新图中不存在时才清除**（切 Agent/重拉才清）；聚合 graph/图例同步 memo 化（毛球布局不再反复重算）。
- **未读徽章挂卡片头像右上角（「改到卡片左上角，或者房间卡片加个头像，放在头像的右上角」）**：
  群卡片新增头像，徽章挂头像右上角（Element 同款）；私聊卡片徽章同移；红=@我/提及、灰=普通未读；名称行内旧灰色胶囊退役（不再挤名字）。
- **子代理默认模型=与 Worker 选模型同款选择框（「来源一样」）**：
  裸 Input → AutoComplete——同一数据源（SGLang 在服 ∪ 在用模型 ∪ 网关 alias）+ 同一写前校验（路径形态=error、未命中=warning + 悬停提示），与建 Worker/团队配置成员模型行为零分叉。
- **私聊角色分区改下方筛选 chips（「应该在下面加个按对象角色分区显示，而不是直接在列表分割」）**：
  13.21 的实现直接在列表里切成角色段+组头；改为私聊区顶部**筛选 chips**（全部 / Leader / Worker / Manager / 其他，带计数；空桶不显）——默认「全部」=单一扁平列表（原有时间/名称序），选某角色=只看该角色的私聊；所选角色桶消失（刷新后无数据）自动回「全部」。
- **i18n**：1,371 键 0 缺 0 重 0 空（+3）

**验证**：tsc 0 · vite 单文件 7,622kB（gzip ~2,150kB；0 import 语句=宿主 blob 安全）· pytest 71/71 · ui-harness-1322 22/22（矩阵隔离 /  图样式切换 /  选点跨重渲染持久 /  徽章挂头像 /  chips 筛选）· i18n 1,371 键 · 敏感扫 0（源码+dist 解码）· 版本载体 10 文件

---

## 0.5.0-beta.13.21（2026-09-24）

**13.20 反馈 + 残余盘点全批：团队管理首屏一次性就绪 / 房间列表 Element 化增量刷新 / 团队配置弹窗完整化（含团队技能节）/ Worker 配置集成拓扑 / 侧栏角色分组 / composer 上方活动轨 / Mermaid DAG 视图 / 删团队撤销 / 心跳态显形**

- **团队管理首屏数据一次性就绪（「一开始只能看见拓扑，要等一会点刷新才能看见其他」）**：
  五个结构性缺口全修——① mount effect 补 admin 拉取；② 管理 token `false→true` 翻转补重触发（此前 token 后到首屏恒空）；③ tab 切换 effect 首访早退修（持久化首开团队 tab 不刷新）；④ `fetchAdminData` 改分键容错（humans/managers 任一 404 不再拖垮 workers/teams）；⑤ 失败显形（连续失败计数 + 警示条，不再静默）。
- **房间列表 Element 化（「刷新是不是有点慢有点笨，看看 Element」）**：
  ① 后端 watcher 新增 `room_list_update` SSE 增量事件——房间 name/topic/unread/last_ts/member_count 的 delta + 新房间 summary + leave 事件（基于 /sync 事件流就地 diff，不再每次全量 `/teams/sync`）；
  ② 前端收到增量**就地合并重排**（不整表重拉）；mention/approval 类更新不再触发房间全量刷新（仅真·全量场景：首次同步/登录/显式刷新/接受邀请）；
  ③ +7 增量 diff 回归测试。
- **未读气泡 → 左上角**（侧栏图标角标从右上移到左上）。
- **团队配置弹窗完整化（「团队的技能等团队配置也要放在团队配置里面」）**：
  ① 补 **subagentModel**（团队级 spawn 子代理默认模型，留空=继承 Worker 主模型）字段 + 保存（PUT 同 heartbeatEvery 语义）；
  ② 弹窗内嵌**团队技能节**=技能中心同款组件 onlyTeam 模式（目录搜索/上传/自定义新建/下载 + 成员分配矩阵 + MCP 卡；保存走技能中心原端点，与弹窗「保存」按钮互不干扰；高度封顶 460 内滚动）；
  ③ **L1/L2 分权保留**：L1 可管理任意团队；L2 用户走「技能中心（我的团队）」入口，同能力、服务端限本团队。
- **Worker 配置集成拓扑（「worker 也是，都集成在拓扑里面」）**：Worker 拓扑「资源管理」技能页签补**目录节**（搜索/上传/自定义/下载，scope=该 Worker 所属团队）+ 原可编辑分配矩阵，一屏看全。
- **侧栏角色分组**：私聊视图按对象角色分区（Leader / Worker / Manager / 其他，组内仍按时间/名称序）；无 L1 管理数据时自动退回扁平列表（L2 无感）。
- **AgentActivityTrack 活动轨（composer 上方任务进度 + HITL）**：当前房间匹配项目活跃时，输入框上方显内联轨——项目名+状态+任务 done/total+迭代进度+「等待人工介入」琥珀 chip+在办任务 chip（≤5，状态色点+执行者）；点轨=打开该项目工作流；项目终态/无匹配自隐。数据=既有 workflow API（零新请求）。
- **Mermaid DAG 视图（，第五视图）**：工作流页新增「Mermaid」视图——上游 `GET /projects/{id}/workflow?format=mermaid`（已合 main）快照直渲染（节点色=任务状态，ready 高亮）；mermaid 12.0.0（MIT）随包单文件内联（宿主 blob 环境禁动态 import，`inlineDynamicImports` 全内联；主包 2,308→7,620kB，离线可用零网络依赖）；Controller 未含该端点（404）诚实占位，拓扑视图不受影响。
- **删团队撤销（undo）**：删团队前快照 → 删除成功 6s「撤销（按快照重建）」toast → 按快照 `createTeam` 回写（teamName/description/workerMembers/heartbeat/peerMentions/subagentModel）。诚实语义=**重建非恢复**（房间历史/容器状态不随 CRD 回来，toast 明示）。
- **#1247 心跳态显形**：Worker 详情面板补心跳任务运行态四字段（agentStatus / runningTaskCount / lastRunAt / lastFinishAt；旧版 Controller 无字段整行隐藏）。
- **MCP L2 写权限**：上游 capability-foundation 在途（仅地基：CRD capabilities + audit client）；消费支待其合并后排期——L2 的 MCP 写目前仍阻塞（非插件侧问题）。
- **i18n**：1368 键 0 缺 0 重 0 空（+25）

**验证**：tsc 0 · vite 单文件 7,620kB（gzip 2,150kB；0 import 语句=宿主 blob 安全）· pytest 71/71 · i18n 1368 键 · 敏感扫 0（源码+dist 解码）· 版本载体 25 处

---

## 0.5.0-beta.13.20（2026-09-24）

**13.19 反馈：per-worker 技能一等公民（物化层字段补全 + 预加载开关）/ 团队配置入口上移（拓扑「N人」右侧齿轮）/ 群消息加载逻辑收敛（roomHistory 单一权威 + 开房路径深历史修复）**

- **per-worker 技能（「技能好像不仅有团队技能，还有每 worker 技能」）**：
  ① 物化层（Worker 运行时实际装载）字段补全——`GET /workers/{name}/skills` 的 description / source / emoji / version / tags 此前未取，UI 上只剩光杆技能名；
  ② 技能矩阵展开区从光杆 Tag 升级为**逐技能行**：启用态点（绿/灰）/ 来源 Tag / 描述（省略+悬停全文）/ 分配态 Tag（已分配=蓝·仅物化=青）；
  ③ **预加载开关**（per-worker × per-skill）：`PUT /workers/{name}/skills/{skill}/preload`——技能全文常驻该 Worker 每个会话的 system prompt（QwenPaw ≥ 2.2.1；Worker 侧验证+持久化+**热加载**，无需重启）；权限= L1 任意 Worker / L2 本团队 / 团队 Leader 只读；失败三档诚实提示（403=只读身份 / 404=版本门或技能缺失 / 502=Worker 不可达）。
- **团队配置入口上移（「团队配置移动到拓扑的团队 x人 右边，加个齿轮图标」）**：
  拓扑树 TeamNode「N人」右侧新增 ⚙ 齿轮（仅 L1 且有管理数据时渲染）→ 打开「配置团队」弹窗（名称/描述/心跳间隔/成员模型）——**与团队表「配置」按钮同一入口**（注册式 handle，不复制第二套弹窗；L1 退出自动失效）。
- **群消息加载逻辑收敛（反馈：群消息加载逻辑需要系统性优化，不靠补丁堆叠）**：
  ① 五轮修复（13.10 合并 / 13.16 并发闸 / 13.17 驻顶接力 / 13.18 预取管线 / 13.19 游标单调）的窗口游标 / 预取槽 / 在飞闸 / 空页走查，收敛进新模块 `roomHistory.ts`——**编号不变量 I1–I6 成文**（游标单调 / 合并非替换 / 预取单槽双键控 / 空页走查 ≤8 / 在飞单发 / 落盘=全窗口+游标），配套 node 冒烟脚本 8 案全绿；
  ② **实存 bug 修（开房路径）**：切房后消息 ref 已归零，旧合并逻辑以空基底取最新页 → **浅页覆盖缓存里的深历史**（13.10「切页历史不蒸发」在开房路径上破洞）；现基底=在屏全量与缓存窗口的较长者，切房回来翻过的历史仍在；
  ③ 状态恢复内联块（第 4 条窗口建立路径：无合并 / 无窗口游标 / 浅页覆盖缓存）退役，窗口建立**单一权威**=刷新路径；4 个散落 ref 与 1 个死镜像退役；
  ④ 聊天显示侧（锚保持 / 0.6 视口预载余量 / 驻顶接力 / 「加载原消息」自动后翻）零改动，13.17–13.19 验收语义逐条保留。
- **i18n**：1343 键 0 缺 0 重 0 空（+16）

**验证**：tsc 0 · vite 2,308.18kB · pytest 64/64 · i18n 1343 键 · roomHistory 冒烟 8/8 · 敏感扫 0（含 dist 解码）· 版本载体 10 文件 25 处

---

## 0.5.0-beta.13.19（2026-09-23）

**13.18 反馈：「加载原消息」全链路修复（游标回退根因 + 空页走查 + 数据推进即解锁 + 点后自动后翻）/ 技能中心补齐「上传 / 自定义新建 / 下载（版本门）」**

- **「加载原消息加载不出来 / 可能太多请求」全链路修复（根因）**：
  ① **游标回退**（主根因）：刷新（开房恢复/动作后）每次把分页游标重置成「最新 50 的游标」，而窗口里已有更深历史 → 此后 `loadMore` 拉回的整页全是已加载内容：去重零新增 → 不落盘 → 无前插 → 接力锁 6s → **逐页空转**（每页一次多余请求）→ 30s 看门狗取消 = 看起来「加载不出来」。现=**游标只在首窗建立**，刷新只合并新消息不动游标（缓存写入与预取均用窗口游标，不回退）。
  ② **空页走查**：单页零新增且还有更早 → **立即续走下一页**（上限 8 页、游标不前进即停）——假死一次走完。
  ③ **数据推进即解锁**：接力防重从「仅前插检测解锁」改为「messages 变化即解锁」，6s 定时器降为失败路径兜底。
  ④ **点后自动后翻**（Element 同款）：点「加载原消息」后**不再依赖滚动位置**，自动逐页前翻直到原消息进窗口；新增「净增 >3000 条仍未命中」超量上限（原有 30s 停滞看门狗 / 触底 / 切房终止保留）。
  ⑤ 前插检测改用**原始** messages 首条 id（整页均为折叠/隐藏消息时锚恢复不再失效）。
- **技能中心：技能包上传 / 自定义新建 / 下载**（「自定义技能和技能上传和下载呢」）：
  ① **上传技能（zip）**：目录卡动作 → `POST /api/v1/skills`（multipart：scope=team + file）——**连接器新增 multipart 原样透传**（旧版一律按 JSON 解析 → 上游收空体、上传必 400）；扫描结果（pass/warn/skipped、422 拦截原因）随提示。
  ② **新建自定义技能**：名称/描述/正文 → 前端打包 `SKILL.md`（fflate）→ 同一上传端点；名称按服务端正则前置校验。
  ③ **下载**：目录行「下载」（team/shared 源，团队层自动带 `?team=`）→ `GET /api/v1/skills/{name}/download[?team=]`；**版本门**：当前 Controller 无该端点时 404 → 诚实提示「上游端点待合并」。**上游端点已实现并实测**（分支 `feat/skills-download`，`go test ./...` 全绿，PR 稿在 `PR/skills-download-endpoint/`）——Controller 升级即自动可用，插件侧零改动。
- **i18n**：1328 键 0 缺 0 重 0 空（+16）

**验证**：tsc 0 · vite 2,301.88kB · pytest 64/64 · i18n 1328 键 · 控制器 `go test ./...` 全绿 · 8 版本载体

---

## 0.5.0-beta.13.18（2026-09-23）

**13.17 反馈：聊天历史改「预取管线 + 提前余量」——加载跟着窗口走，触发即零等待（不再「被触发才追、慢」）**

- **预取管线（「现在应该有自动加载的了，但是慢，触发『加载更多』才加载，而不是跟着窗口预加载」真修）**：① **开房即后台预取下一页**——按（房间 + 游标）双键控，不匹配/切房即作废（绝不跨房取页）；预取失败静默不打扰 ② **每次落盘后立即预取再下一页**——管道常驻，用户滚到边界时通常**已备好（零网络等待）** ③ 顶部触发点提前：余量 0.25 → **0.6 视口（下限 400px）** ④ 触发→落盘同链路：命中预取 = 立即上屏 + 锚保持（不闪跳）；**预取若已失败 → 该页自动直拉兜底**（历史加载不搭在早先失败上）⑤ 载入中的「正在加载更早的消息…」保留（多数情况下你已看不到它——页面已备好）
- 效果：往上滚动时加载**跟着窗口进行**（在你到达之前就已加载好），不再出现「滚到边界 → 触发 → 等一次网络往返 → 才出内容」的节奏

**验证**：tsc 0 · vite build 2,286.90kB · pytest 64/64 · i18n 1312 键 0 缺 0 重 0 空 · 8 版本载体

---

## 0.5.0-beta.13.17（2026-09-23）

**13.16 反馈 3 组：项目看板高度全实测（消除整体滚动条）/ 聊天历史改「接近顶部即预载 + 驻顶接力分页 + 预载态显形 + 并发防重」/ 顶部版本号改构建期注入（恒等于实际安装版本）**

- **看板高度全实测（「还是有点高导致整体滚动条」）**：旧版用「视口高 − 240px（估页面头高）」估算可用高 → 系统性偏大 → 8 列总和超出容器 → 整页滚动。现 = 「看板**实测**顶边 → 最近可滚动祖先容器底（无则视口底）」计可用高，按行数均分并扣除列内固定开销（头部/内边距/行 gap）→ 精确贴合容器，不再出现整体滚动条；keep-alive 隐藏 tab（0 宽）不测量，再可见时 ResizeObserver 自动重算
- **聊天消息预加载（「不能滚到哪加载到哪、没有预加载」）**：① 触顶余量 40px → **列表视口高 25%（下限 160px）**——接近顶部就开始拉；② **驻顶接力**：每次渲染后（每页落地/加载态变化）重查顶部位置，仍在余量内就续拉下一页——普通聊天与「加载原消息」共用同一链路，滚离即停；③ **预载显形**：加载中顶部显「正在加载更早的消息…」；④ **并发防重**：父侧 in-flight 闸（滚动预载与手动按钮同窗口双触发会以同一游标重复前插）；⑤ 复位改双路：前插检测（快）+ 6s 兜底（失败路径），替代旧 4s 固定锁
- **顶部版本号（「版本号显示不对」）**：主显示改**构建期注入**（vite define `__PLUGIN_VERSION__`，来源 package.json，随 dist 打包）——**恒等于你实际安装的 dist 版本**；旧版取后端 `/health`：后端进程未随安装重启时显示旧版本、请求失败则恒显占位「…」。连接器运行版本仍查 /health，仅入 tooltip（不一致时显示「前端 x · 连接器 y」）
- **i18n**：1312 键 0 缺 0 空（+3）

**验证**：tsc 0 · vite build 2,286.39kB · pytest 64/64 · i18n 1312 键 0 缺 0 重 0 空 · 8 版本载体

---

## 0.5.0-beta.13.16（2026-09-23）

**13.15 反馈 4 组：项目群↔项目关联第三源（生产 76 房间 × 35 项目真值对表定位——新项目只有任务房 `TASK：<projectId>`（6 个此类房全漏配））/ 拓扑资源区 UX 重做（「资源治理」更名「资源管理」；技能与 MCP 改技能中心同款可编辑卡就地嵌入；单 Worker 不再重复选 Worker）/「运行配置」折叠头统一为资源管理同款卡片式 / 项目看板 8 列等高 + 宽屏 4×2 / 窄屏 2×4 + 高度随屏幕按比例**

- **项目群↔项目关联第三源（「依旧显示『当前房间无直接关联项目』」根因）**：13.15 双源（source_room_id ∪ `Project: <标题>`）对 15/22 项目房有效，但**新项目（按 create_task_room 约定建的）根本没有 `Project:` 房**——teamharness MCP `create_task_room` 建的**任务房命名 `TASK：<projectId>`**（上游 server.py 契约，房间名内嵌项目 ID）。现三源判定：① source_room_id 严格匹配 ② `Project: <标题>`（引号容错）③ **`TASK：<projectId>`（全/半角冒号容错）→ ev.runId 精确相等**。**验证方式=真源码函数 × 生产真值直跑**（本地插件代理拉真实 76 房间 + 35 项目/工作流，esbuild 编译后 node 执行）：21/28 命中（15 个 Project 房 + **6 个 TASK 房全部命中**）；余 7 个为孤儿房（项目已不在 Controller / 标题历史分叉，无可用关联源）。项目文件抽屉、房间卡项目名、团队管理房间卡三处同步受益
- **拓扑资源区 UX 重做（「资源治理的名字很奇怪 + 技能中心和 MCP 完全和 worker 拓扑合并 + 点开工具不应该再选 worker」）**：① 「资源治理」更名**「资源管理」**；② 技能页签从「只读概览 + 去技能中心编辑跳转」改为**技能中心同款可编辑矩阵就地嵌入**（`SkillCenter onlyWorker+sections` 复用同一组件/同一保存链路——分配层+物化层双层语义原样保留，就地勾选/保存）；③ MCP 页签从只读列表改为**MCP 卡嵌入**（L1 就地编辑 mcpServers，L2 只读=上游契约）；④ 撤「去技能中心编辑（全量矩阵）」跳转（编辑已就地；底部折叠区保留为跨 Worker 全量视图）；⑤ **单 Worker 不再重复选**：工具/频道面板单 Worker 自动选中且选择器隐去（以标签定显名字）
- **「运行配置」折叠头统一卡片式（「做好看一点，和资源管理的按钮做一样」）**：text link → 与「资源管理」同款卡片折叠头（▸/▾ + 齿轮图标 + 标题 + qwenpaw 标签 + 边框卡片）；展开态补「收起」抓手（此前展开后无法收起）
- **项目看板 8 列等高 + 响应式（「每个看板要等高，随着屏幕高度动态调整，按比例；宽屏 4×2，窄屏 2×4」）**：列数按容器宽判定——宽 ≥950px → 4 列 × 2 行；窄 → 2 列 × 4 行；卡区高度 = 视口可用高 ÷ 行数（200–460px 区间，按比例伸缩，`ResizeObserver`+`resize` 双源监听）→ **8 列恒等高**；内容超出列内滚动
- **i18n**：1309 键 0 缺 0 空（撤 1 死键）

**验证**：tsc 0 · vite build 2,285.52kB · pytest 64/64 · i18n 1309 键 0 缺 0 重复 0 空 · **关联第三源生产直跑 21/28**（真源码 × 真实 76 房间/35 项目）· 8 版本载体

---

## 0.5.0-beta.13.15（2026-09-23）

**13.14 反馈 8 件：对勾图标转正 / 「加载原消息」Element 式滚到哪自动加载 / 项目文件与房间卡片的项目关联双源修复（项目群↔项目）/ 房间列表卡片项目名（关联修好后可见）/ Worker 拓扑集成「资源治理」（技能+MCP+频道+工具一站式）/ 技能两层显示（分配层 vs 物化层——解释「没分配也能调」）/ 项目看板 4×2 每列 3 卡滚动 + 时间排序 / 群聊 sender 隔离开关（接入上游 #1235 接口，默认隔离）**

- **对勾图标转正（「√的SVG被你逆时针旋转90°了」）**：`CheckIcon` 旧路径渲染出的对勾逆时针偏了 90°——换 Material 标准实心对勾路径，聊天页/审批等所有引用点同步转正
- **「加载原消息」Element 式「滚动到哪里就自动加载」**：此前点了「加载原消息」后要手动反复点/回卷；现改为——加载原消息进行中，你**停在列表顶部它就自动续拉下一页**（锚定不闪跳），滚离顶部即停（40px 触顶触发与 13.6 锚机制共用防重入）。终止条件沿用 13.14 四条件（原消息进窗口自动定位高亮 / 触底 / 无新数据 / 切房作废），不再需要任何手动点击
- **项目群↔项目关联双源修复（「聊天页项目文件读取不正确 / 房间卡片没项目名」根因）**：此前房间→项目只按 `workflow.room_id` 单源建索引——标准项目群（`create-project.sh` 建、命名 `Project: <标题>`）的 workflow 事件 `room_id` 指向**发起房间**（QQ/DM），项目群卡片与项目文件抽屉恒空。现双源：① workflow 权威源 `room_id`/`source_room_id` 命中 ② 标准项目群命名 `Project: <项目标题>` 与项目标题匹配（两者都过 = 防误配）。聊天页项目文件抽屉、房间列表卡片项目名、团队管理房间卡同步受益
- **Worker 拓扑集成「资源治理」（技能 / MCP / 频道 / 工具一站式）**：团队拓扑里每个 Worker 行展开后新增「资源治理」区块——技能（两层显示，见下）、MCP Server 挂载、频道（复用频道编辑器，首次打开懒加载）、内置工具（复用工具面板，首次打开懒加载）四件同屏；「技能」区提供去技能中心编辑入口（全量矩阵）。原来要切到技能中心/频道/工具三个独立入口的操作，现在拓扑展开一次看全
- **技能两层显示——解释「为什么看见没分配、实际能正常调用」（「你查一下」结论）**：Worker 技能有**两层**——**分配层**（CRD `spec.skills`，显式分配，L2 可写）与**物化层**（运行时实际装载）。分配层为空而物化层非空 = 技能由**团队层自动物化 / 内置恢复 / 镜像自带**——没显式分配但可正常调用，属预期行为。技能中心矩阵与 Worker 拓扑资源治理现在分两层显示：「已分配 + 已物化」（绿）/「仅物化」（黄，未显式分配）/「运行时未装载」，行尾附解释；物化层取运行时 `GET /api/workers/{name}/skills`（Controller 无该端点或当前身份无权限时降级——分配层不受影响）
- **项目看板 4×2 + 每列 3 卡滚动 + 时间排序（「两行四列，每个看板显示三个卡片，再多滚动col，时间排序要做好」）**：看板从 8 列横排（挤）改 4 列 × 2 行；每列最多显 3 张卡片，超出列内滚动；列内任务按更新时间倒序（`ts` 降序，空时间垫底），跨列同任务不重复
- **群聊 sender 隔离开关（「上游我做了接口的」）**：接入上游 `share_session_in_group`（#1235 已合）——Worker 频道面板新增「群聊会话共享」开关：**关（默认）= sender 隔离**（群内每人独立会话，互不串上下文）；开 = 全群共享一个会话（协作模式，但所有人上下文混在一起）。走既有 L2 白名单写路径，改完即时生效（下次消息起）
- **i18n**：1310 键 0 缺 0 空 en（新键 24：滚动自动加载提示 / 资源治理四件套 / 技能两层语义全套 / sender 隔离说明等）

**验证**：tsc 0 · vite build 2,286.71kB · pytest 64/64 · i18n 1310 键 0 缺 0 空 · 图标库 70 0 悬空 · 敏感扫（源 diff + 全树 + dist 解码）0（192.168.x.x 占位形态为既有允许项）· 8 版本载体

---

## 0.5.0-beta.13.14（2026-09-23）

**13.13 反馈 7 件 + 技能中心 L2 双模式：「加载原消息」去 15 页上限 / 聊天项目文件只显本群 / 房间卡片带项目名 / 项目文件标题+弹窗内预览+下载 / 图标四件更正（产物=箱子、事件流=波形、技能=闪电、Worker=机器人）/ Worker 技能分配矩阵按 Worker 行重构 / 技能中心 L2 双模式（我的团队 scope · skills 可写 · MCP 只读）**

- **「加载原消息」去掉 15 页×50 条硬上限（「能不能多点」）**：此前最多回卷 15 页（750 条）找不到就报「不在可加载历史」。现由四个真实终止条件兜底——① 原消息进窗口 ② 触底（`!end`）③ 分页无新数据（防服务端异常死循环）④ 切房（代际号作废进行中的链）；500 页（2.5 万条）仅为理论回退护栏。正常房间永远走不到护栏
- **聊天页项目文件只显本群（「能不能只显示本群的？」）**：项目文件抽屉此前列全量项目——现只显**当前房间所属项目**（房间→项目映射由 workflow 权威源推导），别的房间项目不再混入
- **房间卡片带项目名（「房间名字下面要加上项目名字」）**：房间列表卡片在房间名下面加小字项目名（一个房间多个项目时全列）
- **项目文件弹窗：标题加文件夹图标 + 去重复副标题 + 弹窗内预览 + 下载按钮**：① 标题「项目文件」前加文件夹 SVG，标题下面重复的「项目文件」字样删除 ② 文件预览不再跳转外部应用——改与「产物」tab 同款**弹窗内预览**（文本/Markdown 直接看）③ 每个文件加**下载**按钮（与产物 tab 同源 downloadViaHost 单点 toast）
- **图标四件更正（「产物的图标应该换成箱子……技能和事件流和 worker 的图标也要换」）**：① 产物 = 立体纸箱（旧路径实为**购物袋**造型——非箱子，换真箱子）② 事件流 = 活动波形（旧雷达→波形，语义=事件脉冲）③ 技能 = 闪电（技能中心与首页技能入口，旧拼图→闪电）④ Worker = 机器人（旧组织树→机器人）
- **Worker 技能分配矩阵 UI 重构（「矩阵太占地方太不直观太不好用」）**：旧版 = 全 Worker × 全技能大网格（横竖双轴滚动、勾一格一状态、看不出"这个 Worker 改没改"）。新版**按 Worker 行**：一行 = 一个 Worker（行内显当前技能标签 + 计数），点行展开该 Worker 的技能编辑面板（一次只展开一个，面板恒紧凑）；**服务端基线脏检测**——只有相对基线有改动的行才显「保存」，保存成功后基线推进、脏标记消失；失败不推进可重试
- **技能中心 L2 双模式（L2 员工视角技能/MCP 自服务）**：按上游设计文档（`docs/design/l2-worker-scoped-write.md` #1274 已合 + `team-skills.md` + `skill-catalog-api.md` 已合 main）+ 9/11 调研 P0 ——Matrix 身份登录（无 admin token）的团队管理现出「**技能中心（我的团队）**」：① 技能目录 = `GET /skills?team=<本团队>`（accessibleTeams 单团队自动选中；多团队显选择器；cross-team 404 反探测）② Worker 技能分配 = L2 scoped workers（standalone 隐藏）+ `PUT {skills}` 可写（上游 L2 白名单唯一字段）③ MCP = **只读**（mcpServers 对默认 L2 关闭——网关 bearer key 注入每条条目，L2 可控 URL 会外泄它；写权限待上游 elevated capability 设计）。**铁律**：L2 路径不走 admin token（代理链 admin token 空 → Matrix access_token，router.py catch-all 已实现）；团队/用户/Manager/频道/工具等 L1 管理面 L2 不显示
- **i18n**：1286 键 0 缺 0 空 en（新键：L2 技能中心全套——我的团队/选择团队/团队目录不可用/L2 矩阵与 MCP 标题/无 Worker（L2 可见范围）等；矩阵行重构键——点行展开/暂无技能分配/未保存/编辑技能/重置为当前值等）

**Verification**: tsc 0 · vite build 2,271.85kB · pytest 64/64 · i18n 1286 键 0 缺 0 空 · 图标库 70 枚（71−拼图/雷达/组织树+波形/机器人）0 悬空引用 · 敏感扫描（源码 diff）0 · 版本载体 12 处

---

## 0.5.0-beta.13.13（2026-09-23）

**13.12 反馈 10 件：工作流 blocked 横幅带信息 / 工作流 tab 打开即刷新 / 聊天群项目文件读取修复 / 「已滚出历史」Element 式 / 下载去向明示（桌面版）/ 知识库等高+树独立滚动 / 全 emoji → SVG（全仓 27 文件，71 图标库）**

- **工作流 blocked 横幅带信息（「只显示 ⚠ blocked 有点突兀」）**：每个中断任务横幅（此前多条只显 "⚠ 阻塞" 纯词）现带任务短编号 + 任务状态 + 分配 Worker + 原因内联显形（任务中断描述 / 项目暂停原因），可直接定位到具体任务
- **工作流 tab 打开即刷新（「一点开应先自动刷新」）**：此前只有 15s 轮询 + 手动刷新——切到工作流 tab（或聊天出现工作流卡）立即拉一次权威源，2s 去抖防快速切 tab 连环拉取
- **聊天群项目文件读取修复（「读取不到」）**：三修——① 项目列表上限 20→100（此前项目超 20 个且当前项目不在字母序前 20 时文件恒不加载）② 匹配模型重构：按项目 ID 分组（此前按项目名，跨团队同名串档/漏档）+ 按项目懒加载（当前房间项目自动加载，其余展开才拉，逐项目错误显形+刷新）③ 下载 URL 补 &team= 限定防跨团队同名串档
- **「已滚出历史」Element 式（「Element 里信息都在」）**：原消息不在已加载窗口时不再标死「已滚出历史」——改 Element 口径「加载原消息」动作（自已加载窗口向前链式分页回卷，最多 15 页 × 50 条；命中即原位插入引用条，遍尽仍未见则明示「原消息不在可加载历史」+ 提供跳转定位），死文案消除
- **下载去向明示（桌面版还是不知道下到哪）**：downloadViaHost 单点 toast（6 个调用方全覆盖）——浏览器 =「默认下载目录 + 文件名」；Electron 桌面版明示操作系统「下载」文件夹（如 C:\Users\<用户名>\Downloads）并告知不提供下载列表
- **知识库等高 + 树列独立滚动**：知识文件列与预览列等高（stretch），文件树列独立滚动、滚轮不再冒泡成整页滚动
- **全 emoji → SVG（T7– + 全量清扫）**：新建 icons.tsx 图标库（71 枚：HarmonyOS ic_public_* fill 路径 43 枚直接内联 + 手写 stroke 28 枚——脑/雷达/盾牌/砖块等无系统对应件）；27 个文件全仓替换 UI emoji（顶部 4 tab 图标 + 各面板按钮/标签/空态/判定符号/菜单项/下载钮/状态标记）。**保留清单（文档化）**：消息协议正则（🔧✅❌ 解析与 Approval Required 探测）/ emoji 选择器与快捷反应（Matrix emoji 内容本身）/ 外发验收评语文本 / 浏览器通知标题（平台字符串）/ 宿主字符串 API 限制（侧栏 icon 回退 🏢）/ 单字符文本字形（✓✗○▶☰↻）/ 代码注释
- **i18n**：1277 键 0 缺 0 空 en（新键：Matrix 未配置提示 / 路径形态·未命中·期望 / SOUL 上传占位去 📎 等；「✗ 路径形态」「⚠ 未命中」旧键重构为纯文本键 + SVG 前缀）

**Verification**: tsc 0 · vite build 2,268.12kB · pytest 64/64 · i18n 1277 键 0 缺 0 空 · 全仓 emoji 终扫=仅剩文档化保留清单 · 版本载体 12 处（4 载体 + README×2 + docs×4 + CHANGELOG×2）

---

## 0.5.0-beta.13.12（2026-09-23）

**13.11 反馈 7 项：会话状态点恒显 / 会话窗置底 Element 式锁定 / 宽窄屏实测可见宽 / 房间列表提及区+排序 / 拓扑·团队图标 SVG 化 / 团队管理 tab 手动刷新即时完整（负缓存根因）/ 事件流空态文案 + cancelled 独立态**

- **会话列表状态点恒显（「状态点没看见」）**：卡片灯此前只在 running 渲染（idle/done 无点，盘上多为 idle 故恒不见）→ 改恒显 WorkerSessionDot（idle 灰常亮 / running 蓝呼吸，含 Tooltip，与详情头/成员头像角灯同一权威源）
- **会话窗置底 Element 式锁定（「点置底不灵，像滚动位置记忆问题」）**：根因 = 点 ↓ 触发 smooth 滚动途中，新消息 effect 现算 nearBottom=false → 按钮重弹 + 计数清零前又被加 1。改显式 atBottom 状态 + 点击 800ms pinned 锁（窗口内新消息持续贴底、不重弹按钮）+ instant 跟随（弃 smooth——目标随新消息 scrollHeight 漂移）；上翻看历史不打扰，换房贴底
- **宽窄屏实测可见宽（「聊天页自动单栏没做到」）**：cont 此前只量插件 `<main>` 的直接父级，宿主真实约束层（Desktop OS 窗口 frame）在更上层祖先 → 窗口拖窄 main 不跟。改从 main 沿父链到 body 逐层 clientWidth 取 min ∩ 视口宽，ResizeObserver 观察整链——OS 窗口/经典页/iframe 三宿主形态统一生效
- **房间列表排序优化**：① 新增「@ 提及」置顶分区（Element X 语义：@我/高亮未读独立置顶，无则隐藏）② 排序切换（时间↓默认 / 名称 A-Z，客户端本地持久化）③ 三区（提及/收藏/主列表）渲染收敛为单一 helper 消除重复
- **图标 emoji → SVG**：工作流「拓扑」钮 🌳 → DAG 拓扑图标（节点+连线）；团队管理 tab 👷 → 双人部分重叠图标（横排 tab + 顶部 Tabs 双处）。纯内联 SVG（无 icon 包依赖），随激活态变色
- **团队管理 tab 手动刷新即时完整（「刷不出完整信息，手动刷新不行，要等 30s」根因·双端）**：后端 /teams/structure 60s TTL 缓存此前把**首次失败/空树也缓存 60s（负缓存）**——token 未就绪首拉得空树后 60s 内手动刷新全命中空缓存，30s tick 恰在 TTL 过期后 miss 才"活"。修 = 失败/降级/空树只负缓存 5s、成功（controller-workers 非空）才 60s（ttl 随条目存）；前端手动刷新/切 tab/登录一律 force=true 绕缓存，仅 30s 后台 tick 走缓存；+4 条 TTL 回归测试
- **事件流空态文案（平台侧缺口）**：Controller 事件摄取未接通（端点只读 POST→405、存量项目 events 恒空、runtime 无上报—— 9/23 全链路调查）→ 空态明示"数据源未接通，此面板恒空，任务状态看拓扑/看板"，不再暗示"Agent 执行后会聚合"；文案剔除当前 runtime 不存在的 report_progress
- **cancelled 升独立态（「cancelled 显示成 blocked」状态映射缺陷·全量扫描）**：拓扑节点深红独立色（不再折入 blocked 橙）；看板新增「已取消」列（7→8 列）；卡片/任务巡检 Drawer 显「已取消」（深红 #cf1322，与 failed #ff4d4f 区分：失败=执行出错，取消=人为终止）；终态判定加 cancelled；已取消节点不再误画「就绪」青框
- **i18n**：+5 新键（中英镜像：已取消/时间↓/提及(n)/事件流空态长句）

**Verification**: tsc 0 · vite build 2,149.65kB · pytest 64/64（+4 负缓存 TTL 回归）· i18n 字典 0 缺 0 重复 · 包内版本核验 3 载体一致 · 13.12 比 13.11 文件集仅 +icons.tsx

---

## 0.5.0-beta.13.11（2026-09-22）

**13.10 反馈 12 件：会话列表卡片化（E1 真对象）/ 会话窗 Element 式事件驱动 / 消息历史跨房间根因 / 宽窄屏双基准+容器铺满 / 审批通知面板同步 / Tab 震动 / 话题旗 SVG / 工作流拓扑放大+执行者 / 会话窗 QwenPaw 头像复制**

- **会话列表卡片化（E1 真对象——是「会话列表做卡片」，13.10 误改产物行）**：Worker 会话列表 antd.Table → 卡片列表（参照 dashboard worker-chats-panel 口径）——整卡点击进详情、全名/全 session_id 换行不裁切、窄容器抗挤压；Table sorter 保留为排序下拉（最后活动↓/创建↓/名称A-Z）；Active/Archived 双 tab 与 Worker 选择不变
- **会话窗 Element 式事件驱动（「4s 一轮有点蠢」）**：主路 = 后端 /sync watcher 收到房间消息 → SSE → 打开的会话窗**立即**刷新（延迟≈网络 RTT）；4s 轮询降为 SSE 断连兜底（RoomChat P6 同构语义）。状态灯（running/idle）随事件同刷
- **消息跨房间根因（「消息滚出历史」仍未修的根因）**：换房间时 messages/messagesEnd/pagination token 残留**上一房间**数据 → 合并逻辑把两房消息混进同一窗口（「乱了」）+ 混合体写进新房缓存（切回「没了」）。修 = per-room timeline 状态整体归零（Element 口径：timeline 状态是 per-room 的）
- **宽窄屏双基准 + 容器横向铺满**：分栏判定 = **min(窗口宽, 插件容器实测宽) ≥ 800**——窗口满宽时容器随宿主铺满即分栏；宿主给窄容器（半窗面板/留白）或真窄窗口 = 聊天页自动单栏（不硬塞双栏）；容器宽 ResizeObserver 跟随（宿主布局变化不触发 window resize 也切换）
- **审批通知面板同步（「点了批准，通知面板还见未批准卡片」）**：根因 = 后端 /sync watcher 收到审批命令消息后才清未决缓冲（异步 1-2s）——乐观删除后的 30s 轮询若在 resolve 窗口前拉取，未清项被拉回=卡片复活。修 = 发送成功后立即重拉 + 3s 再拉，状态与后端缓冲强制对齐
- **QwenPaw 同款 Tab 震动（新审批）**：侧栏 logo 出现待审批 → 晃一次（bell shake 1.2s，reduced-motion 可关）+ 红点计数（15s 轮询 /room-approvals，与通知中心同源；未登录静默降级）
- **话题图标 → 消息旗气泡 SVG（替换 🧵 emoji）**：消息行「N 条回复」徽章 / 话题面板标题 / 窄屏 Drawer 标题三处统一
- **工作流拓扑优化（参照 dashboard + 改进）**：① 统计条（N 任务·M 依赖·K 外部依赖）② 缩放工具条（−/百分比/+，0.4–2.0）——宽图不裁、细节可读 ③ 节点补 **subagent 执行者行**（Controller nodes 自带字段，此前投影丢弃）④ 节点点击 → 任务巡检 Drawer（看板任务卡同款入口）
- **拓扑左侧项目列表可拖宽度**：220–520px（默认 320，持久化），卡片/拓扑双视图共享同一左栏宽
- **会话窗 QwenPaw 化（「还不够像」）**：user 右气泡 + 头像、assistant 左气泡 + 头像（HostBubbles 同款分侧）；气泡 hover 复制钮（ResponseActions 同款语义，复制全部文本部分）
- **@mention 全量复查**：主聊/引用/线程/审批命令四发送点全部 Element 三元组（body 短名 + formatted_body matrix.to + m.mentions.user_ids）确认无遗漏
- **i18n**：+11 新键（中英镜像），全量对账 0 缺 0 重复

**Verification**: tsc 0 · vite build 2,146.06kB · pytest 60/60 · i18n 字典 0 缺 0 重复 · 敏感扫 src 0 实名

---

## 0.5.0-beta.13.10（2026-09-22）

** 12 件全：@mention 双向 Element 格式 / 消息不再滚出历史 / 会话窗实时+底部跟随 / 过度折叠修 / L1 凭证两套指引 / 知识库符号链接+非文本全量列取 / 宽窄屏窗口基准 / 产物行卡片化**

- **@mention 双向 Element 格式（「单纯字符串」根因修）**：发送端——文本内 @成员（localpart/displayname 精确匹配，与 @ 弹层同口径）→ Element 三件套：body 保留可读短名、formatted_body 用 matrix.to 链接、`m.mentions.user_ids` 三元组负责通知（此前只发裸 body——群房间 `_require_mention` 下 Worker 根本收不到）；接收端——完整 MXID 与短 @名统一 Element 式 pill（此前短名仅橙色加粗）
- **消息不再滚出历史/乱序（根因修）**：messagesCache 从「最新 50 条页」升级为「全量已加载历史」（含 loadMore 前插的更早消息）；refreshMessages 从全量替换改 event_id 去重合并——切页/切房间回来翻过的历史不再蒸发，滚动锚不漂移
- **会话窗实时 + 底部跟随（QwenPaw 对话框口径）**：会话详情打开后 4s 轮询（「长度+末条」轻量判变，无变化零重渲染）+ 状态灯同步（running→idle 实时切）；底部跟随 = 近底 100px 内自动贴底、上翻看历史不打断阅读
- **过度折叠修（「太多消息被收进回复里」）**：每条带文本的 assistant 消息 = 独立气泡（QwenPaw 对话框口径），仅 tool/thinking/无文本步折叠成「N 步」pill（收起时不渲染子内容，点开懒渲染）
- **L1 凭证两套指引（B1 根因）**：根因 = l1 prop 在 TeamNode→WorkerRow 层丢失（运行配置面板恒只读，有 token 也无效）——全链透传修复；L1 只读 Alert 文案精确化（Console 会话 ≠ Controller token 两套凭证）+「去设置」跳转；L1 密码验证通过且 token 未配 → 设置页常驻指引（含取 token 命令）；「最大迭代」未显式配置时预填运行时默认 40（所见=生效值，保存才落库）
- **知识库全量列取（符号链接 + 非文本）**：顶层/ls 跟随符号链接分类展示（🔗 标注）；非文本文件也列出但灰显不可点开（「非文本」标注）；隐藏/敏感过滤与文件上限不变；+回归测试
- **宽窄屏窗口基准**：分栏判定基准 = 窗口宽（window.innerWidth + resize 跟随）——容器测量被宿主左右留空压窄误判竖屏消除；「强制分栏」开关与「收起列表」逃生口保留
- **产物行卡片化（「查看」被挤压裁切修）**：spec/结果产物/交付物行改卡片——路径完整换行无截断，查看/下载按钮独立一行恒不被裁（任务巡检 Drawer 与拓扑行共享组件双处生效）
- **会话列表凭证门明示**：401/502 → 明示「Controller token 未配置/不可达」+ 取法命令（此前笼统「加载失败」=「经常显示无 worker」的真实身份）；403 → 「无该 Worker 访问权」
- **i18n**：+8 新键（中英镜像），全量对账 0 缺 0 重复

**Verification**: tsc 0 · vite build 2,137.68kB · pytest 60/60 · 浏览器 harness 13.7 24/24 + 13.8 35/35 + window-shell 全过 · i18n 1249 字典键 0 缺 0 重复 · 敏感扫 dist 0 / src 0 实名

---

## 0.5.0-beta.13.9（2026-09-22）

**运行配置六 tab 补齐 + QwenPaw Loop 模板移植 + 状态灯 session 权威源 + 聊天气泡与 @mention 渲染 + 插件全宽自适应 + 知识库大工作区列取根因修**

- **运行配置六 tab 补齐 + L1/L2 门控**：页签 = ReAct 智能体 / 智能体 Loop 设置 / LLM 自动重试 / LLM 并发限流 / 上下文管理 / 长期记忆 / 系统（只读），每域独立 Card + 表单项行（label + 悬停 ⓘ 说明左 / 控件右）；按 Controller PUT 白名单门控——L1 可编辑（除 approval_level 全可写），L2 只读 + 警示（9 键白名单已验证）；上下文管理嵌套合并 light_context_config（12 字段：token divisor / 压缩阈值比例 / 工具结果修剪 8 键）；长期记忆 reme 5 键可编辑 + 完整 JSON 查看；保存走 buildDiff 只发改动键
- **Loop 设置 QwenPaw 模板移植（开源礼仪：出处署名）**：4 模板（安全运行 / 预算研究 / 质量优先 / 空管道）+ 7 gate 定义含默认值，逐值移植自 QwenPaw console AgentLoopCard（注释保留上游源文件 + 行号、模板区标注「模板设计：QwenPaw 上游」）；选模板 →「按模板创建自定义模式」弹窗（模式名 / slash 命令 / 描述 / 管道预览）→ 自定义 loop CRUD
- **会话列表自适应宽度**（13.7 「依旧拥挤」续修）：通道列 64→56（短名 + 悬停 Tooltip，容器 <640 整列隐藏）、会话列唯一弹性列（min 120）、查看列 44 nowrap——「查看」按钮恒可见；per-session running 蓝点；**React #300 真 bug 修**：两 hook 落在详情视图早退 return 之后 → 点「查看」即崩（Rendered fewer hooks），移至全部早退之前（harness 实证）
- **插件全局宽度自适应 + 横竖屏误判修**：主容器 maxWidth:1160 → 100% 全宽（16:9 全屏两侧大留空根因）；宽屏判定去掉宽高比项改纯宽度 ≥800（定高容器/面板下宽高比误判「竖屏单栏」根因——16:9 全屏必双栏、手机 390 单栏、强制开关保留）
- **会话窗折叠更像 QwenPaw**：「N 步」pill 升级整行头（图标 + 文案 + 计数 + 右对齐旋转 chevron，浅底圆角行；懒渲染语义保持——收起时子行不渲染）
- **聊天页气泡 + @mention 渲染**（对标 dashboard/QwenPaw/Element）：自己/对方主题气泡；@mention 整 MXID Element 式 pill chip（localpart 显示 + 悬停 Tooltip 整 MXID + 点击跳转），短 @name 保留旧高亮
- **状态灯信息源升级**（13.7 「显示不准确」续修）：新 workerChatStatus 模块轮询 /chats per-session status（idle|running——qwenpaw app 自维护的正确 session 状态，30s tick / 仅页面可见时 / 并发 4 / 失败静默保旧值降级消息级启发式）；状态机优先序 = 心跳（若有）> chat.running > typing；chat.updated_at 不用于 done（user 消息也刷新它 → 假绿）
- **i18n 术语修正**：「令牌预算」→「词元预算」（LLM token = 词元，4 处）、「每故事重试」→「每个 Story 最大重试次数」（= QwenPaw zh 原文 maxRetriesPerStory）；约 70 新键登记（中英），全量对账 0 缺 0 重复
- **知识库大工作区列取 HTTP 413 根因修**：旧通道把整个 workspace 打 tar 上传 Controller 列取（顶层超 20MB → 413；180MB 生产工作区恒报错）→ 双通道：容器内 `exec find` 为主（零下载、单请求返回全量文件列表）+ tarball 降为单文件读取/旧版本兼容回退；顶层与 memory/digest 子树同通道覆盖；+7 回归测试；生产端到端验证：180MB / 176MB / 21MB 三个真实工作区列取 0.16–0.22s 全 200（修复前 413）

**Verification**: tsc 0 · pytest 57/57 · vite build 2,128.77kB · 浏览器 harness 13.7 24/24 + 13.8 35/35（真实 React+antd 挂载：七 tab / L2 只读门 / L1 全值 / 模板 4 tag + 4 gate 勾选 + 弹窗预览 / 术语 / 无 pageerror）· i18n 1241 字典键 / 1137 用键 0 缺 0 重复 · antd 引用交叉 38 · dist 锚点 14/14 + 旧术语 0 + ant-slider=0 · 敏感扫 0 · 生产端到端（180MB 工作区 0.22s 200）

---

## 0.5.0-beta.13.7（2026-09-22）

**会话窗 QwenPaw 消息折叠 + 会话列表悬浮展开 + Loop 设置对齐 QwenPaw gate 管道 + 聊天渲染对标**

- **会话窗消息改 QwenPaw result-only 折叠**：每个回答轮只显示最后一条文本（assistant 气泡），中间的工具调用/思考步收进「N 步」pill（懒渲染——收起时子行完全不渲染，点开才渲染）；工具块退化成 RAW JSON 输出的根因修复（工具名读错层级——实际在 data 块嵌套层）；错误消息恒可见（QwenPaw 口径：result-only 下错误也不折叠）
- **会话列表悬浮 + 点击展开**：长会话名弹性列缩短省略；悬浮显示全名；点击行内展开（全名换行 + session ID 全值），再点收起；通道/最后活动/操作三列各收窄让位
- **Loop 设置对齐 QwenPaw（滑杆废弃）**：迭代上限从基本 tab 滑杆改为 Agent Loop → 迭代限制门（启用开关 + 数字输入 1..500——QwenPaw 配置面无滑杆），保存时自动同步 legacy 字段；补齐重复保护门（检测窗口/相似度阈值/干预规则增删改）与完成质量检查门（Rubric 提示词/最大干预次数）；补齐 Goal/Mission 内置参数（最大迭代/令牌预算/每故事重试/验证说明/验证命令）；重复检测窗口字段名修正（window_size）
- **运行配置面全量对账**：记忆后端改可编辑（L2 白名单键纠正误标只读）；系统 tab 补齐 LLM 并发/QPM/限速等待/限速抖动/槽位获取超时/最大输入长度/历史消息长度只读行（QwenPaw 限速器卡口径）
- **聊天页消息渲染对标**：工具消息状态着色（调用/成功/失败，失败名红色）+ 展开分区（参数/结果/错误，失败红色调）；markdown 代码块对齐 dashboard 口径（浅底卡片 + 边框 + 复制按钮悬停才出现）
- **i18n**：约 60 新键登记（中英）

**Verification**: tsc 0 · pytest 50/50 · vite build 绿 · 浏览器 harness 24/24（真实 React+antd 挂载：列表展开收起 / result-only 折叠与懒渲染 / 基本 tab 无滑杆 / gate 门值域 / window_size 权威源 / diff 点亮保存 / 失败状态色 / 悬停复制钮）

---

## 0.5.0-beta.13.6（2026-09-22）

**聊天页 Element 化重构 + 会话窗滚动根因修 + 运行配置面板对标 QwenPaw console**

- **聊天页消息时间线 Element 化**：纯文本消息去气泡框（扁平时间线 + 悬停行浅底圆角 pill）——旧版每条消息一个色块框，观感「消息框难看」；日期分隔改 Element 同款居中胶囊
- **历史消息滚动修复（根因）**：加载更早消息（前插 50 条）后视口被顶到最顶部、上翻历史「跳走」——现前插时保持滚动锚（useLayoutEffect paint 前恢复，不可见跳变）；滚到顶部 40px 内自动加载更早历史（Element 式无限滚动，保留显式按钮）；翻到头显示「已到最早的消息」标记；上翻加载历史不再被误计为「新消息」
- **会话窗滚动修复（根因·浏览器 harness 实证）**：13.5 详情视图的 grid + alignContent:end 在内容超容器时顶部溢出进入不可滚动区（scrollTop 恒 0）——上半截会话永远看不到；改普通块级流 + JS 滚底（harness 实测 scrollable=true）
- **会话列表去「用户」列**：五列改四列（会话 / 通道 / 最后活动 / 操作）——「用户」列信息不可读且对 Worker 视角会话无意义，删列后空间回归会话名列
- **运行配置面板对标 QwenPaw console 重构**：单行挤排改 Tabs 四域（基本 / Agent Loop / LLM 重试 / 系统只读）——每域独立 Card + 表单项行（label + 悬停 ⓘ 说明左 / 控件右）；最大迭代改滑杆 + 数值显示；LLM 重试开关关闭时重试参数自动禁用；数据范围不变（白名单键 + diff 只发改动键），只改呈现
- **会话级 loop 状态显示位置（权威源=QwenPaw console LoopModeSelector）**：从会话详情头迁至**聊天页输入区**（1:1 Worker 房间，轮询该房间激活 loop，running 蓝呼吸 / 等待输入琥珀 + 模式名 + 悬停描述；旧 runtime 404 恒不显）
- **「房间列表」按钮与返回键重叠修复**：宽屏收起列表后「☰ 房间列表」按钮经顶栏前置位注入（Element 汉堡位），不再 absolute 浮在聊天区左上角压住返回键
- **下载去向显形**：所有下载（产物预览 / 项目文件 / 工作流产物）成功时 toast 提示「已下载到浏览器默认下载目录：文件名」
- **i18n**：25 新键登记（中英）

**Verification**: tsc 0 · pytest 50/50 · vite build 绿 · 浏览器 harness 2 案实证（grid-alignEnd 不可滚 → block 流可滚）

---

## 0.5.0-beta.13.5（2026-09-22）

**会话窗布局两修 + 产物「查看」行为修 + 运行配置面板接口全量对账（#1231 端点族 7/7 接通）**

- **会话列表横向溢出修复**：会话列表表列此前为五列固定宽（合计 528px）+ 500px 最小滚动宽——抽屉宽度受窗口限制时表格出现横向滚动条，「查看」按钮被挤到最右（需拖到底部滚动条才可见）。现改为固定布局 + 容器相对列宽（不定宽列均分剩余空间、长值单元格内省略），任意抽屉宽度下无横向滚动、「查看」恒可见
- **会话上下文视图滚动修复**：会话详情（Agent 上下文视图）消息区此前为 420px 魔法数上限——窗口矮时内容被抽屉底裁切且不可滚。现改容器相对高度链（详情区 = 抽屉剩余全高，消息区 flex 自滚，零魔法数），任意窗口尺寸可滚
- **产物「查看」不再收起面板**：拓扑任务详情行的展开开关此前挂在整卡上——点「查看」的点击冒泡触发收起，预览 Modal 随组件卸载消失（「点击查看却收回了菜单」）。现开关只挂头部行，展开区内按钮点击不再触发收起
- **运行配置面板接口全量对账**：面板此前只消费了 #1231 端点族的 1/7（runtime-config）。本次按上游契约逐端点补齐——
  - **Loop 模式目录**（GET /loops）：内置/自定义/插件三源模式以彩色标签展示（名称 + slash 命令 + 悬停描述）
  - **自定义 Loop CRUD**（GET/POST/PUT/DELETE /loops/custom）：列表行 = 启用开关（整块替换回写）+ id/名称/slash 命令/门禁计数 + 删除（确认框）；新建 = 完整 JSON 表单（409 重名 / 422 管道校验失败原因透传）
  - **会话级 Loop 状态**（GET /loops/status）：接入会话详情头——该会话激活的 loop 模式以标签显示（running 蓝 / 其余默认色）；旧 runtime 404 自动隐藏
  - **记忆配置显形**：reme 轻量记忆 / adbpg 记忆两字段（契约 5-tab 字段）只读展示已配置/未配置 + 配置 JSON 折叠查看
- **UI 文案清理**：运行配置面板移除内部 PR 编号字样（面板/横幅不再出现 #1231）
- **i18n**：23 新键登记（中英双语）
- **质量门**：tsc 0 / build 2054.71 kB / pytest 50/50 / window-shell-harness 4/4 / i18n 0 缺 / dist 锚点 9/9

## 0.5.0-beta.13.4（2026-09-22）

**容器相对高度链（滚动根因修复）+ QwenPaw 式会话窗 + 结果产物统一显形 +  运行配置面板**

- **聊天主列表滚动根因修复（13.2/13.3 整页滚动的根因）**：壳高度此前用 `100vh − topBar` 魔法数推算——插件容器外层高度由宿主（QwenPaw 面板/浏览器窗口）定高，而 `100vh` 跟 OS 窗口走，两者错位：窗口拉大时壳撑出容器（实测窗口 1389px 时壳溢出 125px = 底部控制区被挤出视口高度）→ 整页被迫滚动、输入区被裁。整链重构为**容器相对高度**（Element 模型：flex 容器链 + `min-height: 0`，零魔法数，`100vh`/`100svh` 从插件代码彻底移除），壳高度跟随宿主容器、任意窗口尺寸成立。jsdom harness `window-shell-harness.mjs` 复现验证（旧链溢出 125px → 新链 0，列表内滚、输入区贴底完整可见）
- **会话窗重写为 QwenPaw Sessions 口径**：点开会话 → 会话详情右侧现为该 worker 的 QwenPaw 完整会话列表（会话状态/轮次/token 统计/最后活跃时间），点选会话看消息详情 + 会话内产出文件列表（点开预览或下载）；会话/消息/文件三层全版本门，端点缺失时降级提示
- **结果产物显形统一**：结果产物的「查看/下载」此前只有团队任务列表（dashboard 口径）有——现拓扑节点任务行与插件工作流卡片任务均有（`ArtifactLines` 共享组件，三处同口径）
- **Worker 管理第三面板「运行配置」（，消费上游 #1231 契约）**：`spec.runtime = qwenpaw` 的 Worker 显示并编辑与 QwenPaw 配置面板同名字段的运行时配置——`loop.max_iters`（表单编辑 + 整块 JSON 高级编辑 + 校验）、`approval_level`（审批级别）/`memory_manager_backend`（长期记忆）/`context_manager_backend`（上下文后端）/`shell_timeout`（Shell 超时）/模型段只读展示；loop 变更保存时提示将通知团队 Leader；409（Worker 运行中）/403（L2 范围）友好横幅；非 qwenpaw runtime 显示不支持说明
- **i18n**：25 新键登记（中英双语）
- **质量门**：tsc 0 / build 2046.26 kB / pytest 50/50 / window-shell-harness 4/4

## 0.5.0-beta.13.3（2026-09-22）

**聊天高度链回归修复 + 工作流任务级取消/结果产物对齐 dashboard**

- **聊天主列表滚动回归修复（beta.13.2 引入）**：一键置底引入的 relative wrapper 漏配 `min-height: 0`——overflow 可见的 flex 中间层自动最小高度 = 内容最小高度，列表的 `overflow: auto` 钳制无法穿透传递，wrapper 被全部消息撑高（实测 7500+px），列表失去独立滚动：滚轮冒泡成**整页滚动**、回看时旧消息滚出视野（Element/dashboard 均为定高内部滚动）。A/B 浏览器实测证实（13.2 列表高 7532px/不可滚 → 修复后 367px/内部可滚 7165px，与 13.1 逐项一致）
- **工作流：任务级取消进入任务巡检 Drawer**：此前取消只在看板卡上有入口，拓扑/卡片视图点开任务详情后取消「消失」（dashboard 任务行任何上下文都可取消）。现看板卡与 Drawer 共用同一取消 Modal（原因必填、非终态门控、409 幂等收敛），取消后自动刷新
- **工作流：结果产物（result_path）显形**：dashboard 任务行有结果产物链接，插件类型里有字段但 UI 不渲染——现 Drawer 补「结果产物」查看/下载（与 spec/交付物同款），拓扑任务详情行补 result_path 提示行
- **i18n**：1 新键登记（结果产物 / Result artifact）

**Verification**: tsc 0 · check-antd 38 · i18n 0 missing（934 用 / 1020 定）· vite build 绿 · pytest 50/50

## 0.5.0-beta.13.2（2026-09-21）

**聊天大改进：灯源修正（不再误绿）+ 话题头像灯 + 一键置底**

- **会话状态灯来源修正（「灯一直绿」根因修复）**：done 回退原用**房间级 last_ts**——用户自己在房间里发一条消息也会刷新 last_ts，把该房间所有 Worker 全部点绿（10 分钟内持续）。现改为 **per-sender**（与 dashboard 9a9cc8d 同源）：后端 `/teams/sync` 房间条目新增 `last_sender`（最后一条消息的发送者 MXID），前端 done 回退只认**该 Worker 自己**的最后一条消息（≤10min，过后衰减灰）。心跳字段在场时（Controller ≥ worker-agent-status 契约）done 只由 `lastFinishAt`（任务级完成）驱动，回退根本不触发；团队房间里人类消息不再点绿任何 Worker，Worker A 发言只点绿 A
- **话题（Thread）头像状态灯**：线程面板根消息头像、回复列表头像、主列表线程摘要「最后回复人」头像三处补齐同款角落灯（6px 圆点 + 白描边环 + Tooltip；Worker 才有映射，人类不显）
- **一键置底（Element JumpToLatestButton 同款交互）**：主消息列表 + 话题面板——上翻回看历史时右下角悬浮「↓」圆钮；非本人新消息到达且不在底部时累加「N 条新消息」徽章；点击平滑滚回底部并清零；120px 近底阈值与自动跟随共用（不抢用户的回看）；换房间重置状态并贴底；自己发送不受计数（发送路径已主动置底，防竞态误计）
- **done→idle 衰减 tick 60s → 15s**（对齐 dashboard `useSessionTick` 方向，纯派生零网络成本）
- **a11y**：状态灯 dot 补 `role="img"` + `aria-label`（屏幕阅读器读出状态；dashboard #127 合并时维护者 a11y 修复同款）
- **i18n**：2 新键登记（中英）

**Verification**: pytest 50/50（含 4 条 last_sender 回归）· tsc 0 · 派生逻辑实跑 11/11（含「用户消息不点绿」回归）· vite build 绿

---

## 0.5.0-beta.13.1（2026-09-19）

**Worker 内置工具设置 + 会话只读面板（给无头 QwenPaw Worker「补头」）**

- **内置工具 tab（团队管理）**：消费上游 #1255（已合 main）Controller 端点——逐 Worker「启用 / 异步执行」双开关（乐观更新 + 失败回滚）、`requiresConfig` 只做徽章（工具配置值在 Controller 代理边界已剔除，任何客户端永不可见）、404 版本门占位（旧 Controller / L2 跨团队隐藏，统一中性文案不暴露原因）、PATCH 403（团队 Leader 只读 / L2 越权写）整面板转只读
- **Worker 会话（入口=群内点头像，9/19）**：消费上游 #1295 会话端点（ready 等 review）——**入口不在团队管理**（原「会话」tab 已撤，9/19 ：会话属于聊天上下文，且目的是从 Worker 角度看完整 session，不是看最后活动列表）；群聊/DM 里点 Worker 头像 → 弹层/右键「💬 查看会话」→ 抽屉内会话列表（名称 / 通道 / 最后活动，置顶·已归档徽章）→ 详情视图恒显**「Agent 上下文」标注**（agent 工作上下文可能含压缩历史与未发送的工具调用/输出，与实发房间消息不同）、内容块保守渲染（文本直出、工具块压成标签、未知形态截断 JSON）、idle/running 状态灯（404 隐藏 = QwenPaw <2.2.1 版本无关门）、列表 404 = 占位横幅（旧 Controller / L2 房间边界外，设计上不可区分）
- **Worker 会话状态灯上头像角落（9/19）**：蓝（运行中·1.2s 呼吸）/ 绿（近 10 分钟完成）/ 灰（无任务），从「发送者名字旁」挪到**群内每条消息 Worker 头像右下角**（7px 圆点 + 白描边环 + Tooltip；心跳优先派生，人类发送者无映射不显）——与 dashboard 330257e 同款落点
- **成员头像条（9/19 ：模仿 dashboard 成员列表）**：房间标题栏右侧的成员头像条——Worker 头像右下角带同款会话状态灯；成员多时收成 **+N，点击展开全部/再点收起**（窄屏由标题栏换行自然落到标题栏下面）；点头像打开成员面板（既有 Drawer，全量成员 + @ 提及 + 详情，其头像行也带状态灯）——零新增请求（房间成员=既有 /sync，状态=既有派生）
- **数据面**：两者均复用既有通用 Controller 代理（`/api/agentteams/*` 透传），后端零新端点；只读端点无审计（上游一致先例）
- **i18n**：27 新键登记（中英）

**Verification**: pytest 46/46 · tsc 0 · i18n ui↔dict 对账 0 缺 · check-antd 38 引用全合法 · vite build 绿

---

## 0.5.0-beta.13（2026-09-19 · 正式号）

相对 beta.12（上一正式号）的新增与修复（按功能归类）：

**聊天**
- **左右分栏 + 左右独立滚动**（根因版）：分栏下房间列表与聊天框各自滚动；宽窄判定**长宽比优先**（横屏且 ≥600px 分栏、竖屏一律单列）；设置页「聊天页面强制左右分栏」开关；自检页「聊天布局诊断」一键读数（宽高/长宽比/左栏滚动数据）；适配 QwenPaw 宿主自研前缀（ant-/qwenpaw- 类名双写），宿主内嵌面板下分栏真实可用
- **Worker 会话状态灯**：蓝（运行中·呼吸）/ 绿（近 10 分钟完成）/ 灰（空闲），房间卡 / Worker 行 / 1:1 聊天头三处显示（心跳优先，typing 实时回退）
- 消息刷新改 **/sync 事件驱动**（替代粗轮询）
- 房间卡：最后消息预览 + 成员列表折叠（「N 人」展开/收起）

**知识图谱**
- **2D v4 簇块布局**；滚轮缩放（光标锚点 0.25×–8×）/拖拽平移/簇聚焦/簇分离/复位
- **簇重叠根因修复**（行堆叠累计 + CJK 字宽加权）+ 空白拖拽平移接线（此前拖拽无效）
- 3D 力参数与 dashboard 定值对齐；敏感文件规则扩展（credentials.yaml/yml 等直读 404）

**工作流**
- 卡片/拓扑视图 **master-detail 重构** + 自上而下分层 DAG（就绪高亮 / 外部依赖注记）
- tab 可见期 **15 秒自动刷新**（切走即停）；任务巡检抽屉（当前 Worker / 最新产物 / 状态时间线 / 耗时）
- **聊天内工作流卡 live 刷新**（权威源 15s overlay + LIVE 徽标；降级轨不显徽标）
- 拓扑/看板任务详情：产物**「查看」**（内联预览：md/图片/文本，与「下载」并列； 9/19 对齐 dashboard）

**模型网关**
- **「添加提供商 / 添加路由」写操作**（Console 会话透传；失败时 Console 错误信息直显）
- 只读模型网关配置 tab（Provider / AI Routes / 模型映射）+ 可请求模型 alias 全集聚合
- 模型网关只读路由目录（运维 tab，L1；Controller 版本门控 404 自动隐藏）

**团队管理与权限**
- L2 数据面兜底：本团队知识库只读（日记 / 知识库 / MEMORY.md）+ Worker 审批读写（OFF 档仍 L1）
- 新建 Worker：行情更新（移除 CoPaw、补 DeepSeek Harness、默认 QwenPaw）+ 从建队卡独立成卡
- CRD 管理：导出 JSON（四类全量）+ 卡片紧凑化 + 品牌 logo 替换 🏢
- 快捷操作三卡（员工入职 / 创建团队 / 新建 Worker）**同排一行 + 可折叠**（9/19）
- **spawn 工具/技能白名单显示**：spawn 树节点在数据具备时展示「工具白名单 / 技能白名单」标签——子 Agent 派发时的工具收窄会持久化，并经 Controller spawn 端点透传到工作台；无该数据的 Worker 不显示、零噪音

**验证**
tsc 0 · check-antd 交叉通过 · vite build 绿 · pytest 46/46 · 包内三处版本复核一致

**已知限制**（沿用 beta.12）
- 技能目录节 / 频道节依赖上游端点合并，未合并时 404 占位（预期行为）
- 3D 图谱在浏览器不支持 WebGL 时自动回退 2D

---

## 0.5.0-beta.12.16（2026-09-19）

**宽窄判定改「长宽比优先」（竖屏语义）**

- 宽窄判定不再只看宽度：**横屏（容器宽 ≥ 高）且 ≥600px 才用分栏；竖屏（高 > 宽）一律单列**——竖屏手机/竖窗语义，与 Element 等客户端一致。
- 强制分栏开关保留（覆盖上述判定）；自检「聊天布局诊断」新增**长宽比读数**（横屏/竖屏）。

**Verification**: tsc 0 · check-antd 38 · vite build 绿 · pytest 46/46

---

## 0.5.0-beta.12.15（2026-09-19）

**分栏根因（宿主前缀）：qwenpaw-tabs-* 高度链补齐**

- **真机复现台确认**（宿主实测）：宿主是 **自家前缀的 antd 分支**——`.ant-tabs-*` 类名在真宿主一个都不存在（实际为 `qwenpaw-tabs-content-holder/content/tabpane-active`）→ 12.10/12.11 的整条高度链 CSS 在真机从未命中：左栏被 74 个房间撑到 **8193px**、外层容器滚动（「整页滚动」）、左栏自身无滚动（「滚轮放上去不动」）——4 轮复报的确证根因。
- 修复：高度链 + 防撑链 + 575px 单列规则全部**双前缀双写**（ant- 与 qwenpaw-）；真机复测：左栏 300×488 有界、末卡 8208→504px 内部滚动、容器盒不动。
- 保留 12.14 的阈值/强制开关/自检诊断（宽度判定另有其功：宿主容器 990px）。

**Verification**: tsc 0 · check-antd 38 · vite build 绿 · pytest 46/46 · **本机真宿主实测（QwenPaw 2.2.1 console）**

---

## 0.5.0-beta.12.14（2026-09-19）

**聊天分栏三件套：阈值 600 + 强制开关 + 自检诊断**

- **分栏阈值 1024→600**（按容器实际宽度）：多轮「无分栏」= 宿主面板/窄窗下 1024 判定恒为窄屏；600 以下 = 手机竖屏语义，之上 = 左右分栏。
- **配置页新增「聊天页面强制左右分栏」**：忽略宽度判定，任何宽度都分栏（窄面板可拖宽/⟨ 收列表）。
- **自检页新增「聊天布局诊断（客户端）」**：window/容器宽高、模式+阈值+是否强制、左栏可视高/内容高/overflowY —— 分栏/滚动问题的数字，一键复测。
- 真机复现台实测：900px → 分栏；500px → 窄屏；强制开关 → 500px 也分栏；诊断数字准确。

**Verification**: tsc 0 · check-antd 38 · vite build 绿 · pytest 46/46

---

## 0.5.0-beta.12.13（2026-09-19）

**模型页写面（添加提供商/添加路由）+ 分栏判定容器化**

- **「添加提供商 / 添加路由」（P7b）**：模型页新增两个写操作，字段与 dashboard models-section 同款（provider = name/type/protocol/tokens/rawConfigs{openaiCustomUrl,pathPrefix,modelMapping}/tokenFailoverConfig；route = name/pathPredicate(PRE)/upstreams[]/modelPredicates[]/authConfig）；经连接器 `/gateway/*` POST 透传到 Higress Console（console_session），Console 错误信息（如 409 冲突）直接透到界面。
- **分栏判定改「容器实际宽度」**（复报排查）：宽屏/窄屏判定从 `window.innerWidth` 改为 ResizeObserver 监听容器——宿主内嵌面板窄于窗口时不再误判宽屏；另经真机复现台（真实前端 × fixture 数据）验证左栏独立滚动成立（末位房间 5210→542px，左栏盒不动）。
- 连接器写面新增 4 条回归测试（POST 透传/无会话守卫/name 守卫/Console 详情透出）。

**Verification**: tsc 0 · check-antd 38 · vite build 绿 · pytest 46/46 · 真机复现台 UI 冒烟（创建链路成功消息 + 列表刷新）

---

## 0.5.0-beta.12.12（2026-09-19）

**「簇重叠」根因修复（双端同款）+ 鼠标拖拽接线**

- **2D 图谱簇块行堆叠（根因）**：原 `yTop = ri *（本行最大高 + 间距）` 在行高不等时跨行重叠（数值复现：块重叠 588×104px；30 数据集 fuzz：旧公式 1027 对 chip 重叠 → 新公式 0）——改为累计行高，行行相扣。
- **鼠标拖拽平移接线**：`onSvgPanMove` 原定义未挂到 SVG（mousedown 后 move 空转，「空白处拖动画板」失效）——接线 + 拖拽中悬停停更。
- dashboard 侧同步修复（同款行堆叠 + CJK 字宽移植），双端 2D 观感一致。

**Verification**: tsc 0 · check-antd 38 · vite build 绿 · pytest 42/42 · 布局 fuzz 30 数据集零重叠

---

## 0.5.0-beta.12.11（2026-09-19）

**分栏独立滚动真修复（补 12.10 高度链最后一跳）**

- **聊天分栏左右独立滚动补强**：12.10 只锁了 antd Tabs 的 CSS 高度链；但内容区容器未 flex 化 → Tabs `flex:1` 空转、整链塌陷，左栏独立滚动仍失效（复报）。本版补齐：内容区容器 `display:flex` + 面板 `overflow-y:auto` 回退滚动，高度链真正接通。
- 其余内容与 12.10 一致。

**Verification**: tsc 0 · check-antd 交叉通过 · vite build 绿 · pytest 42/42

---

## 0.5.0-beta.12.10（2026-09-19）

**反馈批：聊天分栏独立滚动 + 拓扑详情三区 + 2D 图谱字宽修复 + 模型页全套展示**

- **聊天分栏左右独立滚动**：修复 antd Tabs content 高度链塌陷导致房间列表被裁剪/无法滚动——Tabs 容器 flex 占满 + content-holder/content/tabpane 高度锁定 + 左栏 overflow-y 独立滚动（overscroll-contain 防传播）
- **房间卡成员列表默认隐藏**：成员多的房间 chips 不再撑高卡片，点「N 人」tag 展开/收起（展开后点成员 DM 入口不变）
- **工作流拓扑详情三区**（与 dashboard 任务详情页对齐）：任务分布（状态计数）+ 任务详情(N)（可展开行：spec/摘要/产物/转换审计）+ 节点(N) 双列网格
- **工作流视图 tab 计数取消**：页头「项目 (N)」保留，看板/拓扑 tab 冗余计数移除
- **2D 图谱 CJK 字宽加权**：修复中文文件名 chip 宽度低估导致的横向压盖（「簇重叠」根因），标签截断同口径
- **模型网关页全套展示**：可请求模型 alias 全集聚合块；请求模型(alias) 与授权 Consumer 分列（修复目录源把 consumers 填进 alias 列的语义错位）；修复 alias 逐字拆开显示 bug（字符串 spread）
- **KB 敏感文件规则扩展**：credentials.yaml/yml 独立凭证文件纳入过滤（与 dashboard 侧 B1 修复对齐）
- **CRD 管理卡片紧凑化**：padding/gap/gutter 密度压缩
- **i18n**：新键登记（中英）

**Verification**: pytest 42/42 · tsc 0 · check-antd 交叉通过 · vite build 绿 · i18n ui↔dict 对账

---

## 0.5.0-beta.12.9（2026-09-19）

**2D 知识图谱 v4 簇块布局 + 工作流页/聊天 UX 一批（与 dashboard 对齐）**

- **2D 知识图谱 v4 簇块网格布局**：簇矩形块 + chip 节点恒显标签 + 跨簇边块级收敛（对齐 dashboard v4，替代分层径向的簇内混叠）
- **工作流 tab 接入事件流**：任务状态转换时间线（created→running→finished/failed，上游 task-transition 事件流对接，legacy 游标兼容零回填）+ i18n 存量缺键清零
- **工作流页头部项目计数**：页头只显「项目(num)」总数，各视图去掉冗余 per-view 计数（视图标签保留）
- **任务巡检抽屉**：看板/卡片任务点击 → 抽屉显示任务级巡检（当前 Worker/运行时、最新产物、状态迁移时间线、耗时）
- **Worker 会话状态灯（heartbeat-first）**：三态（蓝 running 呼吸/绿 done/灰 idle）显示在群聊消息发送者头像 + 宽屏分栏布局；数据源 = worker 心跳 agentStatus 权威（无 120s typing 上限）→ typing 实时回退 → 10 分钟 done→idle 衰减
- **聊天 /sync 事件驱动刷新**：消息刷新由 Matrix /sync 长轮询驱动（替代粗轮询），分栏宽度/折叠参数化
- **模型网关配置 tab（只读）**：与 dashboard 同源的 AI 网关模型配置视图（Provider/AI Routes/模型映射，只读）

**Verification**: union 四步门全绿（pytest 全过 · tsc 0 · check-antd 交叉 · vite build 绿 · i18n 对账）

---

## 0.5.0-beta.12.8（2026-09-18）

**2D 知识图谱缩放/聚焦/簇分离 + 聊天内工作流卡 live 刷新（与 dashboard 对齐）**

- **2D 知识图谱缩放/平移**：滚轮以光标为锚点缩放（0.25×–8× 钳制，越界以视野中心为锚回缩）+ 拖拽平移 + ＋/－/⟳ 复位按钮；高倍（>2.5×）自动标签薄化（只留簇根 + 悬停标签，SVG 文字等比放大防糊）
- **2D 知识图谱簇聚焦**：单击 virtual 簇根（分类根/Worker 根）→ 视野动画收敛到该簇 bbox（320ms easeOutCubic）+ 簇外元素淡出 0.1 +「🎯 退出聚焦」chip；双击文件节点 → 邻域聚焦（节点 + 一度邻接）；无根图谱中双击伪根（度数最高文件）→ 其扇区聚焦（伪根单击仍开文件预览，语义不变）；Esc / 点背景 / chip / ⟳ 退出
- **2D 知识图谱簇分离**：扇区间留 GAP 空白楔（扇区数 R≤6: 0.38rad / >6: 0.24rad，2×半角+GAP=整圆恒等——修旧公式 R≥8 时相邻扇区弧带重叠）+ 虚线扇区边界弧（hub 色 14% 透明）；R=1 单扇区=整圆均布（废旧 0.92 系数空楔）
- **聊天内工作流卡 live 刷新**：项目工作流卡是一次性发布的快照，任务推进只发生在 Controller 侧 → 卡片恒旧。现聊天 tab（活动房间消息含 workflow 卡时）复用工作流 tab 的 15s 权威源轮询（Controller projects/workflow 双轨）做 overlay：状态/步骤/参与 Worker 逐字段优先权威源、回退快照，LIVE 徽标（绿点脉冲 + 事件时间戳）仅权威源轨接通时显示；权威源降级（无 Controller token，走已加入房间扫描轨）时传空=不 overlay 不显徽标（不误导）；workerflow 卡（子代理 fan-out）消息本体靠 m.replace 已实时 → 零额外请求
- **i18n**：1 新键登记（中英）

**Verification**: pytest 42/42 · tsc 0 · check-antd 交叉通过 · vite build 绿（440 模块，双守卫）· i18n ui↔dict 对账（新键登记）

---

## 0.5.0-beta.12.7（2026-09-18）

**2D/3D 知识图谱大幅优化 + 工作流页重构（卡片/拓扑 → 项目列表+详情）**

- **2D 知识图谱换分层径向布局**：以分类根（Wiki/个人/SOP）或 Worker（聚合模式）为扇区、hub 置中心、文件按 BFS 深度环 + 名称排序分布，单环过密自动外溢同心环，标签加描边 halo、视图按内容自适应——替代旧纯力导向布局（不同分类节点混叠、稠密边成毛球、标签互相压盖），与 dashboard 知识库 2D 图谱同算法同值
- **3D 知识图谱再收紧**：电荷 -60→-50、连线距离 44→38、连线强度 0.5→0.52（散点再聚合一档，双端同值）；标签标准与 dashboard 对齐（全节点标注，旧 count≤42 条件废弃）
- **工作流卡片视图重构为 master-detail**：左侧项目列表（时间/状态/名称排序、独立滚动、状态色条高亮），右侧选中项目详情（事件卡 + 任务卡网格，复用看板任务卡含取消/重试）；左侧选择与卡片/拓扑两视图共用
- **工作流拓扑视图重构为分层 DAG**：移植 dashboard 任务看板同源算法（dependsOn 建边 + 自上而下分层 + bezier 边箭头 + 就绪青虚线框/圆点 + 外部依赖注记），替代旧「缩进树」；成环/无根仍给诚实提示
- **空态更具体**：选中 planning 项目在卡片/拓扑视图下显示「项目可能还在 planning（Coordinator 起草计划中）」而非笼统空态

**验证**：pytest 42/42 · tsc 0 · vite build 绿（440 模块，双守卫）· i18n ui↔dict 对账（6 新键登记、孤儿键清零）

---

## 0.5.0-beta.12.6（2026-09-18）

**知识库 3D 图谱间距与 dashboard 定值对齐**

- **知识库 3D 图谱力参数收紧**：电荷 -108→-60、连线距离 72→44、连线强度 0.46→0.5——与 dashboard 知识库 3D 图谱经的参数同款（原值下节点间距偏大、连线稀疏），2D/3D 图谱布局、点节点预览等交互不受影响

**Verification**: pytest 42/42 · tsc 0 · vite build 绿（dist/index.js 单文件）· check-antd 交叉通过

---

## 0.5.0-beta.12.5（2026-09-18）

**L2 权限面补全 + 模型网关可视 + 工作流自动刷新（对齐 dashboard 实时性）**

- **模型网关只读路由目录（运维 tab，L1）**：新增「模型网关路由」卡片——路由名（=网关 `/v1` 入口，非模型 ID）/ 上游 provider+权重 / 授权 consumer，数据来自 Controller 只读端点（token 鉴权，token 模式 L1 也可读）；Controller 低于该端点版本时 404 自动隐藏整卡，L2 调用显权限提示。token 模式下模型下拉仍只列内置 alias + 本地 SGLang（网关 alias 编辑需 Console 密码路径），本卡片提供网关路由配置的只读可视
- **知识库 L2 可读（Controller 数据面兜底）**：团队 scope 用户（L2）此前读 KB 恒 403（KB 走 Docker 代理，L1-only）。现 Docker 通道不可用时自动切 Controller workspace-files 端点：日记（memory/**）/ 知识库（digest/**）/ MEMORY.md（档案）三分类，本团队 scope；档案其它文件与「文件」分类仍 L1-only。L1 全四分类行为不变（Docker 优先）
- **审批 L2 可读写（Controller 数据面兜底）**：L2 此前读写 Worker 审批恒 403。现 Docker 不可用时切 Controller approval 端点：L2 可设 严格/智能/自动（关闭 OFF 需 L1）；team leader 只读；Manager 审批仍 L1-only（无对应端点）
- **工作流 tab 自动刷新**：tab 可见期 15 秒静默轮询（切走即停），对齐 dashboard 的 15s 轮询实时性——此前工作流看板只在挂载/手动刷新/登录时拉取，任务推进不自动更新
- **注释与文案精确化**：频道接入 / 技能目录两处的「上游未合并」措辞更新为「Controller 版本门控」（相关端点已合入上游主线，仅低于合并版本的 Controller 才 404 占位）

**验证**：pytest 42/42（+6 新：KB/审批 L2 兜底 ×6）· tsc 0 · vite build 绿（439 模块）· i18n ui↔dict 对账（新键全登记、孤儿键清零）

---

## 0.5.0-beta.12.4（2026-09-15）

**新功能：Worker session 运行指示（零后端改动）**
- 聊天列表房间卡 / Worker 管理行 / 1:1 聊天头部三处新增 8px 状态圆点：**蓝（呼吸动画）= 运行中 / 绿 = 运行完成（近 10 分钟有活动）/ 灰 = 无任务**，悬停显示状态文案
- 数据全部来自既有 Matrix `/sync` 载荷（typing 事件 + 房间最后消息时间 + 成员表），纯前端派生，无新端点、无新请求；60 秒自动老化（done→idle 边界翻转不依赖新消息）
- 呼吸动画对齐 QwenPaw 控制台 `AgentStatusIndicator` 实现（1.2s 周期，opacity + 光晕扩散），`prefers-reduced-motion` 系统设置下自动关动画
- 团队群卡片/头部：任一 Worker 正在处理时显蓝点（群内无「最后发言者」数据，不显示绿/灰，避免人类消息误触）
- 已知限制：typing 信号硬上限 2 分钟（Worker 端 25 秒续期、超时置 false），长任务超过 2 分钟会暂时显示为绿/灰而非持续蓝

## 0.5.0-beta.12.3（2026-09-13）

**安全 / 对齐**
- 知识库文件过滤补齐敏感清单（产物部分对齐 dashboard）：对齐 dashboard ChatRoom 文件面板的 `SENSITIVE_PATTERNS`——`credentials/`（目录）、`openclaw.json`（runtime 配置，含 provider 信息）、`*.lock` 从知识库树/目录列表剔除，直读命中返 404（不泄露存在性）。隐藏文件（`.ssh/`、`.hermes/config.yaml`）各列取点此前已过滤，本轮补齐非隐藏部分并加直读守卫。+7 回归测试（guard 在任何数据通道调用前拦截 / 普通路径放行 / 既有格式校验不变）

---

## 0.5.0-beta.12.2（2026-09-13）

**新增**
- CRD 管理页新增「导出 JSON」按钮（参考 dashboard 团队页同款）：一键导出 teams/workers/humans/managers 四类 CRD 全量，文件名 `agentteams-crd-YYYY-MM-DD.json`
- 品牌 logo 全面替换 🏢 emoji：应用标题栏 / 首页欢迎条 / 侧边栏菜单图标 / App Center 卡片（`icon_url` 内嵌 data URI，desktop 模式直接显示 AgentTeams logo，与 dashboard 同一 logo 文件）

**修复 / 对齐**
- 「新建 Worker」从建队卡内折叠区独立成卡：建队卡聚焦团队字段，Worker 卡始终可见；行为不变（创建成功仍自动加入建队表单成员行）
- 新建 Worker 运行时下拉修正：移除 CoPaw（已退役）、补上 DeepSeek Harness（上游近期新增运行时 `deepseek-harness`）、默认 QwenPaw（= 安装脚本默认值，此前默认 OpenClaw 有误）

---

## 0.5.0-beta.12.1（2026-09-13）

**新增**
- 新建 Worker 表单增加运行时选择（OpenClaw / CoPaw / Hermes / QwenPaw，默认 OpenClaw = 集群默认），随 Worker CR 的 `spec.runtime` 落库——与 dashboard 新建 Worker 对齐

---

## 0.5.0-beta.12（2026-09-10 · 正式号）

相对 beta.8 的新增与修复（按功能归类）：

**模型选择与网关**
- 模型下拉三层分组候选：Higress alias（路由可解析）/ Higress 内置 alias（需配路由映射）/ 在服 ∪ 在用并集；四个模型入口（建队卡 / 建 Worker 弹窗 / 配置团队行 / Manager 表）开屏即见 alias 组
- 建队表单 Worker 行模型选择器（在服候选 + 写前三重校验）+ 配置团队弹窗内联编辑现有 Worker 模型（`PUT /workers` 合并语义，diff 只发改动字段，provider 不动）
- L1 管理员凭据二选一：Higress Console admin 账号密码 / Controller admin token，各带「验证」按钮；验证即自检（按钮下常驻「N 条路由 / M 个可解析 alias」回报）
- Higress Console 原生 AI 路由（EQUAL 精确匹配写法）开箱即用
- Higress（Console）管理地址显式必填（固定端口盲探测移除；留空 = 可操作错误）
- Controller token 获取命令一键复制（`docker exec agentteams-controller cat /var/run/agentteams/cli-token`）+ 非 docker 部署 env 注入（`AGENTTEAMS_CONTROLLER_TOKEN`）
- Manager 表模型列可编辑（合并语义：只提交改动字段，provider 不动）

**团队管理与运行时**
- Worker 频道配置扩展：健康检查 / 重启 / 二维码扫码授权（凭据自动回填）/ 保存前冲突预检 / PUT 热加载 + 读回校验（等上游频道端点合并后自动点亮，未合并时 404 占位）
- 技能中心 3 节：技能目录（等上游技能端点合并后自动点亮）/ Worker × 技能分配矩阵（已分配反显 + 保存）/ MCP Servers 矩阵（name/url/transport 行内编辑）
- 宿主技能更名（= 本机 QwenPaw 实例的 SkillPool）+ 首页入口
- 逐 Worker 运行时彩色标签 + phase 状态点；Manager 详情面板（镜像 / 版本 / MXID / 个人房间 / 日志 / 私聊直跳）；Worker 私聊直跳个人房间
- 房间卡最后消息预览；工作流页 15s 自动刷新 + 视图 tab 记忆（事件/卡片/看板/拓扑 + 选中项目）
- 邀请 / 审批主动通知：新房间邀请桌面 toast + 通知中心入口（跳团队概览接受/拒绝）
- 邀请接受修复：`invite-accept` 改走 `/join` 路由——「邀请收不到 / 点接受没反应」修复
- QwenPaw 2.0 / 2.2 双版本兼容（`qwenpaw_version` 门 `[2.0.0, 3.0.0)`）

**审批**
- 宿主收件箱审批接入：Worker 工具审批请求进入宿主收件箱（导航自动抖动 + 红点 + 审批条目），一键批准/拒绝，决议自动发 Matrix 命令回房间（零轮询零 mock，三重 `@Worker`；宿主 <2.1 自动降级，插件内审批卡不受影响）
- 双路径审批闭环：插件卡批准后，宿主收件箱不再补发陈旧 deny
- 审批命令带 `@Worker`（两种形态均识别）；首轮 sync 补检离线期间审批

**知识图谱**
- 点文件节点直接开预览（2D/3D 双链路，请求竞态三层修复）；2D/3D 命中区放大（3D 自适应球 + 2D 命中圈）；3D「点不动」修复（自持点击层，拖拽/点击判定分离）
- 聚合图谱团队化（知识库聚合图谱按团队维度聚合）

**修复**
- 建团自检（CRD 回读 + 阶段轮询创建自检）
- 技能中心刷屏根因修 / 插件炸机修（裸 `import` 构建守卫六形态）/ 聊天「全部」单一时间序

**文档与术语**
- 中英产品文档 14 页（本仓库 `docs/`）
- Controller / Higress 术语全量分离（两个独立系统，各配各的地址）

**排版与可读性**
- 竖屏 / 手机排版系统（容器 = 视口宽、建队卡单列、模型列首屏可见度大幅提升）
- 表单字段标题全覆盖

**验证**
包内三处版本复核一致（plugin.json / 后端 / README）；tsc 0 / 构建绿 / 单测 29/29 / 包内敏感扫描清零

**已知限制**
- 技能目录节 / 频道节依赖上游端点（技能目录/频道）合并，未合并时为 404 占位卡（预期行为）
- 3D 图谱在浏览器不支持 WebGL 时自动回退 2D
- 宿主收件箱审批 tab 按 session 过滤时可能不显示 `agentteams` 合成会话记录（导航抖动 / 红点 / 插件页内审批卡不受影响）

---

## 0.5.0-beta.8（2026-08-30）

- 插件更名为 **agentteams-qwenpaw-workbench**（全量改名：插件 ID / entry_page / tool 前缀 / 显示名 / 路由 / localStorage 键，旧键自动迁移）
- **聊天页群 / DM 双 tab**（Element 式）：房间列表、DM 命名回退（`m.direct` → Worker 真名）、未读 / 蓝点
- **知识图谱 2D/3D 双引擎**：2D 力导向（自研 d3-free 物理模拟）+ 3D（three.js 渲染），节点 / 边 / 统计栏 / 文件预览联动
- **审批模式四档卡片选择器**（对齐官方安全级别）：STRICT / SMART / AUTO / OFF，Worker 级 + 团队级统一入口
- **Worker 通道配置**（团队管理 tab 内节）：QQ / 钉钉 / 企业微信 schema 驱动表单，启用 / 停用 / 重启 / 健康检查 / 凭据回填
- **消息全文搜索**：房间名三级模糊（子串 / 有序子序列 / Levenshtein）+ 消息关键字搜索
- **长 ID 截断组件**：>16 字符「前 8…后 4」+ 悬停完整值 + 一键复制
- **通知中心**：邀请 / 审批 / 系统事件聚合，toast + 桌面通知
- **自检 L0-L4**：宿主 / 凭据 / 网络 / 服务 / 行为五级分层诊断
- 构建硬守卫：裸 `import` 检查 + 敏感信息扫描入发版流程

---

## 安装

```
qwenpaw plugin install agentteams-qwenpaw-workbench-v0.5.0-beta.12.zip
```

（控制台「已安装」删除旧版后重装，或 CLI `--force` 覆盖；强刷 Ctrl+Shift+R）
