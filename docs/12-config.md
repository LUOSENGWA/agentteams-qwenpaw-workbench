# 配置参考

从 **0.5.1-beta1** 起，配置页默认形态是**单一入口**：一个 AgentTeams 入口地址 + 一个 L1 管理员账号。旧多地址/多凭据配置收进「高级 / 兼容配置」折叠区（默认收起），字段保留读取、可继续编辑，也可清空入口回退。

## 单一入口（默认，推荐）

| 字段 | 说明 |
|------|------|
| **AgentTeams 内网入口**（`entry_url`） | Higress 统一暴露的入口（内网槽）。同一 origin 上：`/api` → Controller、`/_matrix` → Matrix、`/v1` → 模型网关；Console 不对外。示例：`http://127.0.0.1:18080`（本地 d41 环境）、`https://agentteams.example.com`（生产域名）。 |
| **AgentTeams 外网入口**（`entry_url_wan`） | 可选（对齐鸿蒙 App A8）：同一部署的外网入口地址；为空=只有内网槽。派生 controller/matrix 列表 = `[内网, 外网]` 非空保序去重。 |
| **每槽认证方式**（`entry_auth_lan` / `entry_auth_wan`） | 对齐鸿蒙 App A8b：`none`=服务自身认证（默认）/ `basic`=用户名+密码 / `bearer`=API Key；该槽派生条目以 `{url, auth}` 输出，拨号时以该鉴权覆盖 Authorization；秘密只在本机 config（GET 脱敏 `***`）。 |
| **内外网选择策略**（`address_mode`） | `auto`=自动（健康缓存地址优先）/ `lan`=固定内网（第 0 槽）/ `wan`=固定外网（第 1 槽）；固定档只走对应槽、失败诚实报错不自动切换；槽空回退首个非空。单入口时代同样生效。 |
| **管理员账号** | L1 管理员账号（通常 `admin`）——**就是 Matrix 账号**（Controller 的 Human L1），不是另建的系统账号；L2/L3 账号也能登录（只读）。 |
| **管理员密码** | 上述账号的密码。密码从不回显：已保存时输入框留空 = 保持不变。 |

### 保存并验证入口（按钮）

1. 保存配置（入口地址 + 管理员账号/密码）；
2. 插件用该账密在入口执行 Matrix 登录（`POST {入口}/_matrix/client/v3/login`）换取访问 token，token 只落盘在本机插件后端（前端只见脱敏 `***`，永不进浏览器）；
3. 用 token 调 `GET {入口}/api/v1/me`，确认 `permissionLevel=1` = L1 管理员；
4. 成功后 Controller 管理面（CRD 管理 / 全量视图 / 日志）、网关/模型管理（`/api/v1/gateway`，同一 L1 Matrix token）、聊天、通知等直接可用——**无需再手工粘贴 Controller token，也无需建立 Higress Console 会话**（单入口部署 Console 不对外）。
5. 设置页在单入口模式下**不再显示**「Higress Console 地址」「② Higress Console 认证」及对应凭据行；`/config/verify-admin` 的 Higress 账密路径也会被拒绝（防止覆盖入口登录账号）。仅旧版 Controller（无 `/me` 或 `/api/v1/gateway`）才需要高级区里的 Controller token / Higress Console 回退凭据。

「测试连接」按钮可用**未保存的草稿值**做同样验证（不落盘），用于先验证再保存。

### 由入口自动派生（无需再填）

| 能力 | 实际地址 |
|------|----------|
| Controller API | `{入口}/api/v1/*` |
| Matrix homeserver | `{入口}/_matrix/*` |
| 模型网关 | `{入口}/v1/*` |

### 兼容与迁移

- **旧多地址配置**（Matrix/Controller 内外网双地址、Controller token、Higress Console、SGLang、地址模式等）升级后**保留读取**；设置页会提示「检测到旧多地址配置」，可一键填入建议入口并保存完成迁移。
- 迁移只写新字段（`entry_url` + `config_schema=single`）并派生 canonical 地址；**旧字段不硬删**（回退/老版本插件仍可读）。
- 清空入口地址后保存 = **回退旧多地址形态**，高级区字段继续生效。
- **官方版本 1.2.8（v1.2.8）/ Dashboard v1.4.3**：统一入口为新部署默认形态，Dashboard 位于 `<入口>/dashboard`（可选路由）；验证入口成功后插件自动探测并在 Dashboard 地址为空时预填建议值，自检 L1 附「Dashboard (/dashboard)」信息行（不参与门控）。
- **旧版 Controller 1.2.6** 没有 `/api/v1/me`：单入口下聊天/房间侧功能可用，但管理面需要在「高级 / 兼容配置」里填 Controller token（兼容路径）。新版 Controller（#1573+）的 L1 Matrix 账号直接可管理，不需要 token。

## 高级 / 兼容配置（默认收起）

单入口部署一般**不需要**改这些字段；仅老部署、旧 Controller 或特殊网络拓扑（未收敛单一入口）时才用。

| 字段组 | 用途 / 说明 |
|--------|-------------|
| Matrix 地址（内网/外网） | 旧多地址模式：同一 homeserver 的多条访问路径，自动测延迟切最快；每地址可配 Basic/Bearer 覆盖凭据 |
| Controller 地址（多地址） | 旧多地址模式：Controller API 地址列表（主备/内外网），保存时逐个测延迟 |
| Controller token | 旧版 Controller（1.2.6）管理面 token；新版 Controller 的 L1 Matrix 账号不需要 |
| Higress Console 地址/账密 | **仅旧版 Controller 回退**（无 `/api/v1/gateway`）：现代 Controller 的模型管理面（alias/提供商/路由）走 Controller `/api/v1/gateway/*`，同一 Matrix L1 账号即可；单入口模式下此段与凭据已隐藏 |
| SGLang 集群负载 | 可选模块（L1 专属，本地 SGLang 推理集群才需要） |
| 地址模式（auto/lan/wan） | 内外网固定档策略（自动/固定内网/固定外网）；单入口双槽与旧多地址列表同用（入口卡片里也有选择器） |
| Matrix 手工登录 | 按 Matrix 账号密码手工登录（L2 或非单入口场景）；单入口保存时自动完成 |

## L1 / L2 权限矩阵（完整）

| 能力 | L2（Matrix 普通成员） | L1（单入口管理员 / 旧 token） |
|------|:---:|:---:|
| 团队/Worker 列表（可访问范围） | ✅ | ✅（全量） |
| 聊天 / 审批 / 通知 / 知识库 | ✅ | ✅ |
| 项目操作（启动/暂停/恢复） | ✅ 可访问项目 | ✅ |
| 项目产物（含不在其房间内的项目） | ❌ | ✅ |
| CRD 管理（建队/入职/改配/删除） | ❌ | ✅ |
| Worker 模型内联编辑 | 限本团队 | ✅ |
| 频道配置写 / 技能与 MCP 矩阵写 | 限本团队 | ✅ |
| 集群负载（SGLang/GPU） | ❌ | ✅ |
| 模型下拉网关 alias（网关面） | ❌ | ✅（现代 Controller 走 `/api/v1/gateway`，同一 Matrix 账号；仅旧版 Controller 需 Higress Console 会话） |

## 自检与模型网关

- 装完先看 **自检 tab**：L0（后端存活）→ L1（连通性）→ L2（认证与 API）→ L3（房间实测）；单入口下 L1/L2 探测的就是派生后的地址。
- 模型网关页（providers/alias 浏览与写操作）：现代 Controller 走 `/api/v1/gateway`（L1 Matrix token，单入口下即用 Matrix 账号，无需 Higress Console 会话）；仅旧版 Controller（404/405/501 回退）才需要 Higress Console 地址/账密，单入口模式下设置页已隐藏该段。
- **模型授权探测（诚实降级）**：单 Worker 模型授权信息经 `GET /api/v1/model-access?worker=` 探测；404 时前端 by-design 降级为「无授权信息」（不抛错、UI 不炸）。**2026-12-18 实测**：`origin/main`（`bc66b6bd5`）与集成分支控制器（live r182 `extperm-20261227`）均已注册该端点；经工作台代理返回 200（live QP002/QP003 分别为 709 B / 754 B）。共享模型授权表清单 `GET /api/v1/model-access-tables` 为真实端点（两线控制器均有）。详见 [Controller 版本兼容](./15-controller-compatibility.md)「契约缺口探测」。

## 凭据安全

- **浏览器零凭据**：页面 JS 不直接持有 Matrix/Controller 凭据直连外部，一切经 QwenPaw 宿主进程内代理；入口自动登录得到的 Matrix token、旧 Controller token、Console 会话都只存本机插件后端。
- token 值**永不进前端**：前端只看到来源标记（如 `controllerTokenSource: config|env|invalid`）与脱敏 `***`。
- **完整备份（v4 自包含密文信封，对齐鸿蒙 App）**：`GET /config/export` 需带本次导出的 `X-AT-Export-Password` 头（≥8 位、不落盘），返回 `{v:4, alg:"AES-256-GCM", salt, iter, wrappedKey, iv, ct}` 密文信封（明文凭据不进响应）；`POST /config/import` 用同一密码解密 → schema 校验 → 自动备份当前配置 → 覆盖（错密码/篡改/旧明文格式 400 可读错误）。密码经 PBKDF2-SHA256（10 万轮）派生 KEK 包裹随机 CEK，不写任何文件。展示面 `GET /config` 一律脱敏、不需要密码。

## 部署形态与端口（旧多地址参考）

- 单入口部署（D41）：只需入口地址；插件不感知 Controller/Matrix 的宿主端口。
- 旧多地址部署常见端口（部署时自选，仅示意）：Controller API `6866`、Higress Console `6868`、数据面 `6867`、Element/console `6869`；embedded all-in-one 形态 Controller 可能不映射宿主端口（用容器桥网 IP:8090）。具体以部署安装脚本输出为准。

## 多账号与服务器（对齐鸿蒙 App A2）

- 「账号与服务器」卡保存当前入口与账号为一条档案；支持 **切换账号**、**添加账号与服务器**（独立对话框）、改名、改密（验证后生效）与移除（当前账号不可移除）。
- 每条档案保存：内网/外网入口地址、每槽认证方式、地址模式、Matrix 管理员账号与密码（`GET /accounts` 脱敏）。
- 切换前先验证目标账号（沿用缓存会话或登录）；失败不切换并回滚；成功后配置页自动预填当前账号与服务器信息（入口双槽、地址模式、每槽认证、Matrix 账号、密码占位符），「账号与服务器」卡头同步。
- 每个账号缓存最近一次成功登录的 Matrix 会话（`matrix_user_id` / `matrix_access_token` / `matrix_device_id`，GET 脱敏）：会话仍匹配用户名时切换**免密码登录**（`sessionReused:true`）；否则只登录一次；连续密码登录会触发 Matrix 429（约 2 分钟），错误会带 `retry_after`。
- 登录失败分类：网关认证失败（网关门 401/403）、每槽认证覆盖 Authorization（`/api/v1/me` 401）、Matrix 凭据错误、Matrix 限流（429）。单入口模式下旧的 Controller token / Higress Console 凭据被忽略；`verify-entry` 会复用仍有效的会话。
