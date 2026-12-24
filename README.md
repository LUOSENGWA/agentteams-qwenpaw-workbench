# AgentTeams Workbench（AT工作台）

**版本 Version**：0.5.2-beta9.565 ｜ **作者 Author**：LUOSENGWA
**依赖要求 Requirements**：QwenPaw 2.0–2.x（`qwenpaw_version: >=2.0.0, <3.0.0`；已在 2.3.0.post1 实测，2.1+ 解锁宿主技能详情/知识图谱/重索引；2.0 下对应功能自动降级）+ AgentTeams Controller（HiClaw 集群）

> 英文版: [README-en.md](README-en.md) ｜ 更新日志: [CHANGELOG.md](CHANGELOG.md)（[en](CHANGELOG-en.md)）

## 简介

通过 QwenPaw 接入你的 AgentTeams（HiClaw）集群：查看与管理团队、工作流、项目、产物交付、Worker 成员与 3D 知识图谱，并支持在房间里直接 @成员、审批 Worker 工具执行安全级别。插件同时以控制台内联页面与桌面独立窗口（PawApp）两种形态自动生效，无需修改宿主代码。

A team workbench for AgentTeams (HiClaw) clusters through QwenPaw: manage teams, workflows, projects, deliverables, workers and a 3D knowledge graph. Works both as an in-console page and a desktop app window (PawApp) — no host code changes.

## 功能 Features

顶栏 4 个 tab：首页 / 项目 / 管理 / 通知（beta9.19 起；beta9.17 曾为 5 tab 含「看板」，任务看板移出顶层 = 首页快捷操作行「任务看板」按钮打开的**独立页**（beta9.20；beta9.19 的「卡片顶格替换 + 覆盖层」偏离文档口径已废弃）——工作流与任务看板是两个东西（beta9.21：项目页右栏「工作流」内的「打开全局看板」按钮移除 = 看板与工作流彻底分离，右栏零看板入口，唯一入口 = 首页按钮）；移动端底部快捷条同构四项）。

| Tab | 能力 |
| --- | --- |
| 首页 | 团队/任务/Worker/产物/最近动态/集群负载概览 + 待审批卡片（房间审批源=Worker Tool Guard 真实队列，批准/拒绝发带 `@Worker` 的命令，v0.5.0-beta.12）+ 快捷操作（发起任务、打开群聊、工作流、**任务看板**、全局搜索、通知中心、知识库、技能中心、快速配置——「任务看板」按钮 = 全局任务板独立页入口，beta9.20） |
| 项目 | 三栏结构：左栏 col1=项目列表（项目行带「N 群」房间数徽标——仅权威 /rooms 数据已取且非空时显示，beta9.17），col2=选中项目的房间列表（项目主群/任务房/来源房分段；权威 `GET /api/v1/projects/{uid}/rooms` > 快照推导 fallback），未选中=全量会话列表；中栏=团队房间聊天（Matrix 直连、话题面板、成员详情卡、房间收藏/静音/退出/删除、消息搜索、@提及、聊天内工作流卡 live 刷新——Controller 正源 15s，v0.5.0-beta.12.9）；右栏 rail=「工作流/产物」两个子 tab——工作流子 tab=**当前项目**的工作流（项目头（标题+状态+任务数）+ 任务图 + 任务明细；**任务图数据面 = 服务域任务行双源合并（beta9.48）**：面板对所选项目单请求 `/api/v1/tasks?project_uid=P`（30s 缓存）拉服务域任务行，与 legacy 工作流数据合并（服务行优先 / legacy 专属字段保留 / 未匹配行追加）→ 图面任务节点（状态着色：完成绿边框 / 卡住红点）+ 边三型（依赖蓝实线 / 执行强调色实线 / 归属灰虚线）+ 图例行（依赖/执行/归属/卡住）+ main_task_id 执行边（孤儿过滤）+ 节点卡显示任务 ID / 执行者 + **任务房归属行（beta9.49）**（权威 /rooms 端点 kind=task 条目 join——服务域 tasks.origin_room_id 列的唯一透出读路径；任务节点卡「⌂ 房间名」行 + 节点详情「房间归属」行 / 「打开任务房」按钮自动点亮 + F4 房间作用域数据驱动自动复活；无房间数据 = 诚实空态，不渲染不造数）；0 任务项目 = 诚实空态「该项目还没有任务 / 服务域任务行 · DAG 节点登记后自动出现」（d41 旧代际 controller /workflow 端点 200-but-empty = 服务行才是真源，本合并在无 controller 变更下解锁图面）；**房间作用域自动跟随（beta9.19 F4）**：打开属于该项目的房间即只显示该房间的工作流部分（任务房=taskDetails[].room_id 命中子集 + DAG 按任务归属裁剪；项目群房/发起房=全项目；头部「房间作用域/全项目」标签行；该房间无任务=诚实空态）；未选中=空态 +「打开全局看板（所有项目和任务）」按钮 → 任务看板覆盖层），产物子 tab=项目产物文件树 + 在线预览 + 下载。右栏开合=顶部 tab 栏右侧显式按钮「展开/收起工作流/产物」（宽屏 ≥1280px 默认开、窄屏默认关走 Drawer；旧右下角悬浮开合胶囊已删除，beta9.17）。项目/任务面 401/403（如 L2 身份无项目/任务面权限）→ 页顶诚实失败横幅「项目列表获取失败（401/403 权限不足）」+ 出路说明（不再静默「暂无项目」，beta9.17） |
| 任务看板（首页入口） | 跨项目全局任务板 = **独立页**（beta9.20 起 = 首页快捷操作行「任务看板」按钮入口；首页 tab 内容区独占渲染、HomePage 卸载 = 全局看板单独；头部「关闭」按钮回首页概览；beta9.21 起 = **唯一入口**：项目页右栏不再提供看板按钮（看板与工作流彻底分离）；beta9.19 曾为「卡入口 + 覆盖层」、beta9.17-9.18 曾为顶层 tab）= 全局 WorkflowBoard 全宽渲染：所有项目和任务跨项目混排的任务看板 + 拓扑视图（Segmented 切换，视图选择跨刷新记忆）+ 项目轨；卡体富信息对齐 dashboard v1.4.3（验收结果角标 / 子任务进度 / 来源会话 / 相对时间 / runId 短码，beta9.19 F3）。拓扑 = 左侧项目列表（时间/状态/名称排序）+ 右侧详情双栏独立滚动，自上而下分层 DAG（就绪态高亮、外部依赖注记）+ 项目任务图（暂停/继续/重规划）；看板列映射与 dashboard 同源。切 tab 即静默刷新（SSE task_status 事件驱动为主路，断连期 60s 兜底）。全局视图（所有项目和任务），与「项目」tab 右栏的项目作用域工作流互不混同 |
| 管理 | 左栏域（行级门控）：团队管理 / 人员管理 / 文件管理 / 产物管理 / 集群管理 / 知识库 / 模型（仅 L1 管理员）/ 自检 / 配置（后四项=全页域）；创建团队/新建 Worker 在团队管理，新建用户在人员管理。产物管理=产物项目全局列表（L2 = controller /me accessibleTeams 团队 scope 过滤，fail-closed 诚实空态「暂无可见产物项目」，beta9.46）；团队管理=团队列表（含 Manager 行）+ 团队拓扑 + Worker/Manager 详情 + 团队设置（含团队技能「技能中心」节：技能目录 / Worker×技能矩阵 / MCP 矩阵）；集群管理=集群概览（状态/版本 + SGLang 负载）+ 容器日志 / 审计 / 运行时批量升级；模型=模型网关配置页（Higress Console 会话透传 / Controller 只读路由目录双源，只读 v1，L1 only，旧 Controller 404 隐藏，v0.5.0-beta.12.5）；知识库=远端 Worker KB 与本地记忆浏览/预览/下载 + 2D/3D 知识图谱（点节点直接预览对应文件，v0.5.0-beta.12）；自检=L0-L3 分层自检（L0 本地环境 / L1 连通性 / L2 认证与 API / L3 房间实测）；配置=**单一入口**（一个 AgentTeams 入口地址 + 一个 L1 管理员账号，Controller/Matrix/模型地址由入口派生；旧多地址配置收进高级兼容区）+ Matrix 登录 + 深色主题 + 启动页开关。L2 账号整行隐藏仅管理员域（人员 / 集群 / 模型；知识库 beta9.38 起 L2 可见、产物管理 beta9.46 起 L2 团队 scope 可见） |
| 通知 | 通知中心（@提及/任务进展聚合收件箱，点击跳房间并定位消息）+ 新房间邀请主动通知（桌面 toast + 通知中心入口，跳团队概览接受/拒绝）+ Worker 工具审批请求主动通知（桌面 toast + 通知中心一键批准/拒绝，v0.5.0-beta.12） |

（IA 对齐至 0.5.2-beta9.49，2026-11-27）

## 文档 Documentation

产品级功能文档（中英双版，每个功能一页）：[docs/](./docs/README.md) ｜ [English](./docs/README-en.md)

## 安装 Installation

> QwenPaw 2.x 支持**运行中热装**（CLI/控制台会自动走热装 API，无需停服；装完重启插件/强刷页面即可）。离线安装方式同样保留。
> QwenPaw 2.x supports **hot install while running** (CLI/console automatically use the hot-install API — no shutdown needed; reload the plugin / hard-refresh afterwards). Offline install remains supported.

**方式一：控制台界面（推荐）** / **Option 1: Console UI (recommended)**

1. 打开 QwenPaw 控制台 → **设置 → 插件管理**（Settings → Plugin Manager）
2. 点击 **安装**（Install），选择本 ZIP 文件（`agentteams-qwenpaw-workbench-v0.5.2-beta9.565.zip`）
3. 安装完成后刷新控制台，侧边栏出现 **AgentTeams**（AgentTeams logo 图标）

**方式二：CLI** / **Option 2: CLI**

```bash
# 从本地安装（先停 QwenPaw）/ install from local path (stop QwenPaw first)
qwenpaw plugin install /path/to/agentteams-qwenpaw-workbench-v0.5.2-beta9.565.zip

# 从 URL 安装（支持 ZIP）/ install from URL (ZIP supported)
qwenpaw plugin install https://example.com/agentteams-qwenpaw-workbench-v0.5.2-beta9.565.zip

# 强制重新安装（覆盖升级）/ force reinstall (upgrade in place)
qwenpaw plugin install /path/to/agentteams-qwenpaw-workbench-v0.5.2-beta9.565.zip --force
```

**方式三：GitHub Release URL** / **Option 3: GitHub Release URL**

```bash
qwenpaw plugin install https://github.com/LUOSENGWA/agentteams-qwenpaw-workbench/releases/download/v0.5.1/agentteams-qwenpaw-workbench-v0.5.1.zip
```

（GitHub Release 资产可能滞后于本仓本地 beta；如该版本尚未发布，请使用方式一/二的本地或 URL ZIP。控制台「安装」弹窗同样支持粘贴 URL 安装。/ GitHub release assets may lag behind local beta builds; use Option 1/2 with the matching ZIP when the release is not yet published. The Console install dialog also accepts a URL.）

**升级提示 Upgrade**：
- 控制台：先在「已安装」列表**删除旧版**，再安装新版 ZIP（宿主对已安装插件的直接重复上传返回 409「Uninstall it first before reinstalling」，不支持 UI 原位覆盖）
- CLI：`--force` 可原位覆盖（见上）

配置（Controller 地址/凭据）保留在插件配置中、收藏等偏好保留在浏览器 localStorage 中，升级不丢失。
To upgrade: in the Console, **remove the old version first**, then install the new ZIP (the host rejects re-uploading an installed plugin with 409 "Uninstall it first"); the CLI supports in-place overwrite via `--force`. Your configuration and favorites survive the upgrade.

## 源码构建 Build from Source

本插件不保证每个版本都有 Release 发布；当你想用最新开发代码、或想基于源码二次开发时，可以从公开源码自行构建出可安装 ZIP。
This plugin does not guarantee a Release for every version; if you want the latest development code or to build your own derivative, you can build the installable ZIP from the public source.

**前置 Prerequisites**：

- git
- Node.js ≥ 20（LTS；vite 等构建依赖是 devDependencies，安装时勿省略）
- 可访问 npm registry（安装依赖需联网）

**快速（推荐）** / **Quick (recommended)**：

```bash
git clone https://github.com/LUOSENGWA/agentteams-qwenpaw-workbench.git
cd agentteams-qwenpaw-workbench
bash tools/build-from-source.sh
```

脚本一键完成：`npm ci`（失败自动回退 `npm install`）→ `npm run build`（vite 产出仓库根 `dist/index.js`）→ `tools/pack-plugin-zip.sh` 打安装 ZIP；结束时打印 ZIP 路径、字节数、sha256 与版本号。
产物 = 仓库根目录 `agentteams-qwenpaw-workbench-v<版本>.zip`（`<版本>` 取 `plugin.json` 的 version 字段）。
The script runs it all: `npm ci` (auto-fallback to `npm install` on failure) → `npm run build` (vite emits `dist/index.js` at the repo root) → `tools/pack-plugin-zip.sh` packs the install ZIP; it prints the ZIP path, byte size, sha256 and version at the end.
Artifact = `agentteams-qwenpaw-workbench-v<version>.zip` in the repo root (`<version>` is the `version` field of `plugin.json`).

**手动步骤（等价于脚本，供排错/定制）** / **Manual steps (equivalent to the script, for troubleshooting / customization)**：

```bash
cd frontend && npm ci && npm run build
cd .. && bash tools/pack-plugin-zip.sh
```

（若 `npm ci` 报 EINTEGRITY：`package-lock.json` 个别 integrity 条目与 registry 官方值不符的已知问题——脚本会自动按报错里的 `wanted <脏值> but got <真值>` 修正 lock 对应条目后重试 `npm ci`，构建完成时还原 lock。手动等价操作：按报错把 `frontend/package-lock.json` 中对应的 wanted 值替换为 got 值，重跑 `npm ci`。/ If `npm ci` fails with EINTEGRITY: a known issue where some lockfile integrity entries disagree with the registry — the script repairs the matching lock entry using the `wanted <bad> but got <real>` pair from the error and retries `npm ci`, restoring the lock when done. Manually: replace the wanted value with the got value from the error in `frontend/package-lock.json` and re-run `npm ci`.)

**两个仓库** / **Two repositories**（都可构建 / both are buildable）：

- fork（含最新开发）/ contains the latest development：`git clone https://github.com/LUOSENGWA/agentteams-qwenpaw-workbench.git`
- 官方 / official：`git clone https://github.com/agentteams-group/agentteams-qwenpaw-workbench.git`

**安装** / **Install**：构建出的 ZIP 与 Release ZIP 等价，安装方式见上文「安装 Installation」章（控制台 / CLI / Release URL 三方式不变）。
The built ZIP is equivalent to a release ZIP — install per the Installation section above (console / CLI / Release URL, unchanged).

## 配置 Configuration

安装后打开工作台 → **配置**：

### 单一入口（默认，推荐）

AgentTeams 已收敛为单一入口（Higress 统一暴露一个地址：`/api` → Controller、`/_matrix` → Matrix、`/v1` → 模型网关；Console 不对外）。设置页只需 3 个字段：

1. **AgentTeams 入口地址**：内外网同一个入口（如 `http://127.0.0.1:18080` 或 `https://agentteams.example.com`）——Controller / Matrix / 模型地址由入口自动派生，无需再分别填写
2. **管理员账号**：L1 管理员账号（通常 `admin`）
3. **管理员密码**

点 **保存并验证入口**：插件用管理员账密在入口完成 Matrix 登录，并用 `GET /api/v1/me` 确认 L1（`permissionLevel=1`）——成功后 Controller 管理面 / 聊天 / 通知直接可用，不再需要手工粘贴 Controller token 或建立 Console 会话（单入口部署 Console 不对外，模型管理面相关功能自动降级）。

### 高级 / 兼容配置（旧多地址）

旧版多地址配置（Matrix/Controller 内外网双地址、Controller token、Higress Console、SGLang、地址模式、Matrix 手工登录）原样保留，收进 **高级 / 兼容配置** 折叠区（默认收起），字段可继续编辑保存——回退/老版本插件仍能读取。旧配置迁移到单入口：填入入口地址 + 管理员账号密码后保存即可（旧字段不硬删；清空入口地址保存 = 回退旧多地址形态）。

**注意**：旧版 Controller 1.2.6 没有 `/api/v1/me`，单入口下管理面需要高级区里的 Controller token（新版 Controller 的 L1 Matrix 账号不需要）。

配置保存后，再到 **自检 tab** 逐项验证 L0-L3（本地环境/连通性/认证与 API/房间实测）。完整字段说明见 [配置参考](docs/12-config.md)。

## 卸载 Uninstall

- 控制台：设置 → 插件管理 → 已安装 → 删除
- CLI：

```bash
qwenpaw plugin uninstall agentteams-qwenpaw-workbench
```

## 常见问题 FAQ

| 现象 | 处理 |
| --- | --- |
| 控制台重复上传 ZIP 报 409 | 先在「已安装」删除旧版再装（或 CLI `--force` 覆盖） |
| 自检 L1 失败（入口不可达） | 单入口：核对入口地址与网络；旧多地址部署：核对 Controller/Matrix 地址，多节点填全部地址 |
| L2 提示「无权限」 | 正常——L2 只能访问自己团队的数据；Worker 配置修改等管理操作需 L1 |
| 3D 图谱不可用 | 浏览器不支持 WebGL 时自动回退 2D 图谱 |
| 房间看不到/进不去 | 需先被邀请（团队 scope 房间由平台自动邀请；被邀请后在「邀请」区接受） |

## 开源致谢 Open-Source Acknowledgments

- **包内第三方组件**（three.js / 3d-force-graph / three-spritetext / fflate / lucide，含完整许可文本）：[THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md) / [THIRD-PARTY-NOTICES-en.md](THIRD-PARTY-NOTICES-en.md)
- **移植代码 / 协议对接 / 设计参考**（QwenPaw、agentteams-dashboard、AgentTeams、Element 等，逐一标注来源）：[ACKNOWLEDGMENTS.md](ACKNOWLEDGMENTS.md) / [ACKNOWLEDGMENTS-en.md](ACKNOWLEDGMENTS-en.md)

## 许可 License

本插件以 **Apache License 2.0** 开源（见仓库根目录 `LICENSE`，与上游 AgentTeams 一致）。包内第三方组件（three.js / 3d-force-graph / three-spritetext / fflate / lucide）各自携带独立许可，完整文本见 [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md)。

This plugin is open-sourced under the **Apache License 2.0** (see `LICENSE` in the repository root), consistent with the upstream AgentTeams project. Bundled third-party components carry their own licenses, with full texts in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

## 更新日志 Changelog

版本历史：[CHANGELOG.md](CHANGELOG.md)（中文）/ [CHANGELOG-en.md](CHANGELOG-en.md)

---

> **仓库 Repo**：[LUOSENGWA/agentteams-qwenpaw-workbench](https://github.com/LUOSENGWA/agentteams-qwenpaw-workbench)（源码 + Release 安装包；插件注册 ID 为 `agentteams-qwenpaw-workbench`）
