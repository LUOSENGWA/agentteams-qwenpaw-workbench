# AgentTeams Workbench（AT工作台）

**版本 Version**：0.5.2-beta9.592 ｜ **作者 Author**：LUOSENGWA
**依赖要求 Requirements**：QwenPaw 2.0–2.3（`qwenpaw_version: >=2.0.0, <3.0.0`，2.1+ 解锁宿主技能详情/知识图谱/重索引；2.0 下对应功能自动降级）+ AgentTeams Controller 1.3.2 目标线（含 1.3.1 对齐能力；1.3.1 正式交付见 v0.5.2-beta2；HiClaw 集群）

> 英文版: [README-en.md](README-en.md) ｜ 更新日志: [CHANGELOG.md](CHANGELOG.md)（[en](CHANGELOG-en.md)）

## 简介

通过 QwenPaw 接入你的 AgentTeams（HiClaw）集群：查看与管理团队、工作流、项目、产物交付、Worker 成员与 3D 知识图谱，并支持在房间里直接 @成员、审批 Worker 工具执行安全级别。插件同时以控制台内联页面与桌面独立窗口（PawApp）两种形态自动生效，无需修改宿主代码。

A team workbench for AgentTeams (HiClaw) clusters through QwenPaw: manage teams, workflows, projects, deliverables, workers and a 3D knowledge graph. Works both as an in-console page and a desktop app window (PawApp) — no host code changes.

## 功能 Features

顶栏 4 个 tab：首页 / 项目 / 管理 / 通知（beta9.19 起；beta9.17 曾为 5 tab 含「看板」，任务看板移出顶层 = 首页快捷操作行「任务看板」按钮打开的**独立页**（beta9.20；beta9.19 的「卡片顶格替换 + 覆盖层」偏离文档口径已废弃）——工作流与任务看板是两个东西（beta9.21：项目页右栏「工作流」内的「打开全局看板」按钮移除 = 看板与工作流彻底分离，右栏零看板入口，唯一入口 = 首页按钮）；移动端底部快捷条同构四项）。

| Tab | 能力 |
| --- | --- |
| 首页 | 团队/任务/Worker/产物/最近动态/集群负载概览 + 待审批卡片（房间审批源=Worker Tool Guard 真实队列，批准/拒绝发带 `@Worker` 的命令，v0.5.0-beta.12）+ 快捷操作 |
| 聊天 | 团队房间聊天（Matrix 直连）、话题面板、成员详情卡、房间收藏/静音/退出/删除（Element 同款）、消息搜索、@提及、聊天内工作流卡 live 刷新（Controller 正源 15s，v0.5.0-beta.12.9） |
| 通知 | 通知中心（@提及/任务进展聚合收件箱，点击跳房间并定位消息）+ 新房间邀请主动通知（桌面 toast + 通知中心入口，跳团队概览接受/拒绝）+ Worker 工具审批请求主动通知（桌面 toast + 通知中心一键批准/拒绝，v0.5.0-beta.12；批准/拒绝命令带 `@Worker`——群房间无 mention 的命令 Worker 不消费，首轮 sync 补检离线期间审批，v0.5.0-beta.12） |
| 工作流 | 看板 / 拓扑 两视图（事件列表/卡片视图已退役，v0.5.0-beta.16.16）；拓扑为左侧项目列表（时间/状态/名称排序）+ 右侧详情双栏独立滚动（v0.5.0-beta.16.16），自上而下分层 DAG（就绪态高亮、外部依赖注记）+ 项目任务图（暂停/继续/重规划）；看板列映射与 dashboard 同源；当前视图与选中项目记忆（与主 tab 同机制，v0.5.0-beta.12）；tab 可见期 15 秒自动刷新（切走即停，v0.5.0-beta.12.5） |
| 产物 | 项目产物文件树 + 在线预览 + 下载 |
| 团队管理 | Worker 层级树、审批模式（工具执行安全四档：严格/智能/自动/关闭）、团队/Worker/员工（Human CR）CRD 管理与团队访问矩阵（L1），建团队时可直接新建 Worker；建队表单 Worker 行支持模型（在服∪在用候选 + 写前三重校验：路径形态硬拒/在服列表命中/候选缺失警示）与 SOUL 富文本（多行/上传，行数预算告警），创建后自动跑创建自检（CRD 回读 + 阶段轮询，v0.5.0-beta.12）；「频道」子 tab（v0.5.0-beta.12）：Worker 频道配置卡片（schema 驱动表单/JSON 双模式）、启用/停用、健康检查、重启、二维码扫码授权（凭据自动回填）、保存前冲突预检、PUT 热加载+读回校验（Controller 版本门控：低于合并频道端点的版本时 404 占位，升级后自动点亮）；审批模式团队 scope 用户（L2）可读写本团队 Worker（Controller 数据面兜底，OFF 档需 L1，v0.5.0-beta.12.5） |
| 知识库 | 远端 Worker KB 与本地记忆浏览、预览、下载、2D/3D 知识图谱（点节点直接预览对应文件，v0.5.0-beta.12 ；2D/3D 命中区放大=好点，v0.5.0-beta.12）；团队 scope 用户（L2）可读本团队 Worker 知识库（Controller 数据面兜底：日记/知识库/MEMORY.md 三分类，v0.5.0-beta.12.5）；2D 图谱缩放/平移 + 簇聚焦 + 簇分离（v0.5.0-beta.12.9） |
| 技能中心 | 团队技能统一面（v0.5.0-beta.12）：技能目录（只读，等上游技能端点合并后自动点亮）+ Worker 技能分配矩阵（勾选保存，PUT 合并语义）+ MCP Servers 矩阵（name/url/transport 行内编辑）。L1 可写，L2/Leader 写被拒时明确提示；首页有快捷入口 |
| 宿主技能 | 宿主 Agent（本机助手）技能管理（SkillPool：清单/详情/启停/新建/ZIP 上传；宿主 2.0 下详情 404 自动降级） |
| 自检 | L0-L3 分层自检（L0 本地环境 / L1 连通性 / L2 认证与 API / L3 房间实测） |
| 运维 | 集群负载、容器日志（L1）；模型网关路由只读目录（路由名=网关 /v1 入口、上游 provider+权重、授权 consumer，L1 可查，Controller 版本门控 404 隐藏，v0.5.0-beta.12.5） |
| 配置 | **单一入口 + 内外网双地址**（内网入口 + 可选外网入口、地址模式 auto/lan/wan、每槽认证 none/basic/bearer；Controller/Matrix/模型地址由入口派生；旧多地址配置收进高级兼容区）、**多账号与服务器**（保存/切换，缓存会话时切换免重登）、Matrix 登录、深色主题、启动页开关 |

## 文档 Documentation

产品级功能文档（中英双版，每个功能一页）：[docs/](./docs/README.md) ｜ [English](./docs/README-en.md)

## 安装 Installation

> QwenPaw 2.x 支持**运行中热装**（CLI/控制台会自动走热装 API，无需停服；装完重启插件/强刷页面即可）。离线安装方式同样保留。
> QwenPaw 2.x supports **hot install while running** (CLI/console automatically use the hot-install API — no shutdown needed; reload the plugin / hard-refresh afterwards). Offline install remains supported.

**方式一：控制台界面（推荐）** / **Option 1: Console UI (recommended)**

1. 打开 QwenPaw 控制台 → **设置 → 插件管理**（Settings → Plugin Manager）
2. 点击 **安装**（Install），选择本 ZIP 文件（`agentteams-qwenpaw-workbench-v0.5.2-beta9.592.zip`）
3. 安装完成后刷新控制台，侧边栏出现 **AgentTeams**（AgentTeams logo 图标）

**方式二：CLI** / **Option 2: CLI**

```bash
# 从本地安装（先停 QwenPaw）/ install from local path (stop QwenPaw first)
qwenpaw plugin install /path/to/agentteams-qwenpaw-workbench-v0.5.2-beta9.592.zip

# 从 URL 安装（支持 ZIP）/ install from URL (ZIP supported)
qwenpaw plugin install https://example.com/agentteams-qwenpaw-workbench-v0.5.2-beta9.592.zip

# 强制重新安装（覆盖升级）/ force reinstall (upgrade in place)
qwenpaw plugin install /path/to/agentteams-qwenpaw-workbench-v0.5.2-beta9.592.zip --force
```

**方式三：GitHub Release 资产** / **Option 3: GitHub Release asset**

在 [Releases](https://github.com/agentteams-group/agentteams-qwenpaw-workbench/releases) 下载对应版本的 ZIP，再按方式一/二安装。`0.5.2-beta9.592` 面向 AgentTeams 1.3.2，随 1.3.2 发布；当前已发布的是 `v0.5.2-beta2`（1.3.1 交付线）。控制台「安装」弹窗同样支持粘贴 URL 安装。

Download the matching ZIP from [Releases](https://github.com/agentteams-group/agentteams-qwenpaw-workbench/releases) and install it via Option 1/2. `0.5.2-beta9.592` targets AgentTeams 1.3.2 and ships with the 1.3.2 release; the latest published release is `v0.5.2-beta2` (the 1.3.1 delivery line). The Console install dialog also accepts a URL.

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
git clone https://github.com/agentteams-group/agentteams-qwenpaw-workbench.git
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

可选运行时精简包：`bash tools/pack-plugin-zip.sh --runtime` 只打运行时必需的 `plugin.json`、`plugin.py`、`dist/index.js`、`agentteams_connector/**` 与许可证/README/notices，产出 `agentteams-qwenpaw-workbench-v<版本>-runtime.zip`（约 1.6 MB；不含 tests、docs、前端源码与 CHANGELOG）。默认命令仍产出全量源码包，发布/审计口径不变。改动包清单前先跑 `bash tools/pack-plugin-zip.sh --check`：它只读 `git ls-files`，任何未显式归类的 tracked 文件都会报错，防止运行期文件被静默漏发。

（若 `npm ci` 报 EINTEGRITY：`package-lock.json` 个别 integrity 条目与 registry 官方值不符的已知问题——脚本会自动按报错里的 `wanted <脏值> but got <真值>` 修正 lock 对应条目后重试 `npm ci`，构建完成时还原 lock。手动等价操作：按报错把 `frontend/package-lock.json` 中对应的 wanted 值替换为 got 值，重跑 `npm ci`。/ If `npm ci` fails with EINTEGRITY: a known issue where some lockfile integrity entries disagree with the registry — the script repairs the matching lock entry using the `wanted <bad> but got <real>` pair from the error and retries `npm ci`, restoring the lock when done. Manually: replace the wanted value with the got value from the error in `frontend/package-lock.json` and re-run `npm ci`.)

**两个仓库** / **Two repositories**（都可构建 / both are buildable）：

- fork（含最新开发）/ contains the latest development：`git clone https://github.com/LUOSENGWA/agentteams-qwenpaw-workbench.git`
- 官方 / official：`git clone https://github.com/agentteams-group/agentteams-qwenpaw-workbench.git`

**安装** / **Install**：构建出的 ZIP 与 Release ZIP 等价，安装方式见上文「安装 Installation」章（控制台 / CLI / Release URL 三方式不变）。
The built ZIP is equivalent to a release ZIP — install per the Installation section above (console / CLI / Release URL, unchanged).

## 配置 Configuration

安装后打开工作台 → **配置**：

### 单一入口（默认，推荐）

AgentTeams 已收敛为单一入口（Higress 统一暴露一个地址：`/api` → Controller、`/_matrix` → Matrix、`/v1` → 模型网关；Console 不对外）。对齐鸿蒙 App A8/A8b/A2：入口支持**内网 + 外网双地址**、**内外网自动选择**（`auto`/`lan`/`wan`）与**每槽认证方式**（`none`/`basic`/`bearer`），并支持**多账号与服务器**（保存/切换）。

1. **AgentTeams 内网入口地址**（可选 **外网入口地址**）：如 `http://127.0.0.1:18080` 或 `https://agentteams.example.com`——Controller / Matrix / 模型地址由入口自动派生，无需再分别填写
2. **内外网选择策略**：`auto` 自动（健康缓存地址优先）/ `lan` 固定内网 / `wan` 固定外网；每槽可配认证方式
3. **管理员账号**：L1 管理员账号（通常 `admin`）
4. **管理员密码**（已保存时留空 = 保持不变）

点 **保存并验证入口**：插件用管理员账密在入口完成 Matrix 登录，并用 `GET /api/v1/me` 确认 L1（`permissionLevel=1`）——成功后 Controller 管理面 / 聊天 / 通知直接可用，不再需要手工粘贴 Controller token 或建立 Console 会话（单入口部署 Console 不对外，模型管理面相关功能自动降级）。登录失败会分类提示（网关认证 / 每槽认证覆盖 Bearer / Matrix 凭据错误 / 429 限流 + 重试时间）。

**账号与服务器**：设置页可保存多个账号与服务器，切换前先验证；每个账号缓存最近一次成功登录的 Matrix 会话，切换时若仍匹配用户名则**免密码登录**，否则只登录一次。切换成功后配置页自动回填当前账号与服务器信息。详见 [docs/12-config.md](docs/12-config.md)。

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

> **仓库 Repo**：[agentteams-group/agentteams-qwenpaw-workbench](https://github.com/agentteams-group/agentteams-qwenpaw-workbench)（源码 + Release 安装包；插件注册 ID 为 `agentteams-qwenpaw-workbench`）
