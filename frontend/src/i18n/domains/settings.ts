// settings 域 i18n 字典（自 i18n.ts 按域拆分）：设置与自检（WorkbenchPage 提示/备份恢复）。

export const settingsDict: Record<string, { en: string }> = {
  // ── 第五批：WorkbenchPage 提示 / 设置 / 自检 ──
  "导出失败": { en: "Export failed" },
  "诊断包导出失败": { en: "Failed to export diagnostics" },
  "先填写 Matrix 账号和密码": { en: "Fill in Matrix username and password first" },
  "当前": { en: "Active" },
  "内网：http://192.168.x.x:8090（可留空）": { en: "LAN: http://10.0.0.x:8090 (optional)" },
  "外网：https://你的域名:8090（可留空）": { en: "WAN: https://your-domain:8090 (optional)" },
  "自检失败": { en: "Self-check failed" },
  "获取房间列表失败": { en: "Failed to fetch rooms" },
  "获取团队结构失败": { en: "Failed to fetch team structure" },
  "获取消息失败": { en: "Failed to fetch messages" },
  "加载更早消息失败": { en: "Failed to load earlier messages" },
  "反应发送失败": { en: "Failed to send reaction" },
  "打开已有私聊": { en: "Open existing DM" },
  "已创建与 {target} 的私聊": { en: "Created DM with {target}" },
  "打开私聊失败": { en: "Failed to open DM" },
  "获取工作流失败": { en: "Failed to fetch workflows" },
  "获取管理视图失败": { en: "Failed to fetch admin view" },
  "点击进入配置页": { en: "Click to open settings" },
  "无回复": { en: "No reply" },
  "该房间历史暂时无法加载——可能是房间已失效，也可能是权限或服务端问题。可返回聊天页换其他房间。": {
    en: "This room's history cannot be loaded right now — the room may be gone, or it may be a permission/server issue. Go back to the chat page and try another room.",
  },
  "L1 管理员": { en: "L1 Admin" },
  "唤醒 {name}": { en: "Wake {name}" },
  "休眠 {name}（释放算力）": { en: "Sleep {name} (free resources)" },
  "{name} 已唤醒": { en: "{name} woken" },
  "{name} 已休眠": { en: "{name} slept" },
  "团队（{n}）": { en: "Teams ({n})" },
  "用户（{n}）": { en: "Users ({n})" },
  // ── 备份与恢复（含凭据完整配置导出/导入）──
  "备份与恢复": { en: "Backup & Restore" },
  "导出配置（含凭据）": { en: "Export config (with credentials)" },
  "导入配置（含凭据）": { en: "Import config (with credentials)" },
  "导出含密码/token 的完整配置 JSON，存到安全位置；换环境/重装插件后粘贴回来导入即快速还原，不必重填。导入前会先自动备份当前配置。注意：此导出含明文凭据，勿粘贴到公开渠道。": {
    en: "Exports the full config JSON including passwords/tokens — keep it in secure storage. After switching environments or reinstalling the plugin, paste it back and import to restore in seconds, no re-entry. Import auto-backs up the current config first. Note: this export contains plaintext credentials — never paste it into public channels.",
  },
  "以下为含明文凭据的完整配置——请只保存到可信位置。": {
    en: "The config below contains plaintext credentials — keep it in trusted storage only.",
  },
  "已复制到剪贴板": { en: "Copied to clipboard" },
  "请先粘贴配置 JSON": { en: "Paste the config JSON first" },
  "配置已导入（同步已自动重启）": {
    en: "Config imported (sync restarted automatically)",
  },
  "配置已导入（建议刷新页面确认生效）": {
    en: "Config imported (refresh the page to confirm it took effect)",
  },
  "粘贴「导出配置（含凭据）」得到的 JSON 全文。导入会校验并先自动备份当前配置，再覆盖。": {
    en: "Paste the full JSON from 'Export config (with credentials)'. Import validates it and auto-backs up the current config before overwriting.",
  },
  "导入": { en: "Import" },
  // 完整备份门密码（P0：宿主鉴权可关 + 8088 绑 0.0.0.0 → 防匿名局域网 dump 凭据）
  "完整备份密码": { en: "Backup password" },
  "已设置": { en: "Set" },
  "未设置（导出/导入暂不可用）": {
    en: "Not set (export/import unavailable)",
  },
  "设置密码": { en: "Set password" },
  "修改密码": { en: "Change password" },
  "清除密码": { en: "Clear password" },
  "设置完整备份密码": { en: "Set backup password" },
  "输入完整备份密码": { en: "Enter backup password" },
  "新密码（至少 8 位）": { en: "New password (at least 8 characters)" },
  "再次输入新密码": { en: "Re-enter new password" },
  "两次输入的密码不一致": {
    en: "The two passwords do not match",
  },
  "完整备份密码已设置": { en: "Backup password set" },
  "完整备份密码已清除（导出/导入将重新要求先设置）": {
    en: "Backup password cleared (export/import will require setting it again)",
  },
  "清除失败": { en: "Failed to clear" },
  "请先设置完整备份密码（见下方「备份与恢复」）": {
    en: "Please set a backup password first (see 'Backup & Restore' below)",
  },
  "读取备份密码状态失败": {
    en: "Failed to read backup password status",
  },
  "请输入完整备份密码": { en: "Please enter the backup password" },
  "备份密码保护「含凭据导出/导入」通道（本机 8088 若可被局域网访问，防匿名 dump 整集群凭据）。密码仅存哈希、不出现在备份文件里；设置一次即可，导出/导入时输入。": {
    en: "The backup password protects the 'export/import with credentials' channel (guards against anonymous LAN dumping of cluster credentials if this host's 8088 is reachable). Only a hash is stored — it never appears in the backup file. Set it once; enter it when exporting/importing.",
  },
  // 登录态/凭据失效横幅
  "Matrix 登录已失效": { en: "Matrix login expired" },
  "你的 Matrix 访问令牌已被服务器拒绝（通常是密码修改、设备被移除或管理员重置）。@提到我、通知与任务状态更新不可用——请重新登录后恢复。": {
    en: "Your Matrix access token was rejected by the server (usually after a password change, device removal, or admin reset). @-mentions, notifications and task status updates are unavailable until you log in again.",
  },
  "重新登录": { en: "Log in again" },
  "Higress 管理会话已过期": { en: "Higress admin session expired" },
  "模型 alias 层的 Console 管理会话已失效——设置页用管理员账号密码重新验证后恢复。": {
    en: "The Console admin session for the model alias layer has expired — re-verify with the admin account on the Settings page to restore it.",
  },
  "重新验证": { en: "Re-verify" },
  // 半连通横幅——Controller 通但 Matrix 未登录时，
  // 团队/工作流数据正常而聊天/通知/任务状态受限，此前首页静默零提示。
  "Matrix 未登录——部分功能受限": {
    en: "Matrix not signed in — some features limited",
  },
  "团队 / 工作流等数据来自 Controller，显示正常；但聊天、通知、@提醒与任务状态同步需要 Matrix 账号。在「配置」页完成 Matrix 登录后功能即补齐。": {
    en: "Team / workflow data from the Controller renders normally, but chat, notifications, @-mentions and task status sync require a Matrix account. Sign in on the Settings page to unlock the full feature set.",
  },
  // ── 15.36 D：控制台特效质量三档短 label（完整语义键在 creds.ts）──
  "轻量": { en: "Lightweight" },
  "关闭特效": { en: "Effects off" },
  "完整特效": { en: "Full effects" },
  // ── 模块更新（#1526 三平面；ModuleUpdatesPanel）──
  "模块更新": { en: "Module Updates" },
  "发布索引 vs 已装版本（团队 / manager / worker 三平面）——检查更新、允许降级，可指向自有 Fork。": {
    en: "Release index vs installed versions (team / manager / worker planes) — check updates, downgrades allowed, your own Fork supported.",
  },
  "载入": { en: "Load" },
  "未载入——未发任何请求。点「载入」获取发布索引与三平面已装状态。": {
    en: "Not loaded — no requests sent. Click “Load” to fetch the release index and installed state of all three planes.",
  },
  "源": { en: "Source" },
  "仓库（owner/repo，支持自有 Fork）": { en: "Repo (owner/repo, own Fork supported)" },
  "分支/标签（ref）": { en: "Branch/Tag (ref)" },
  "alpha": { en: "alpha" },
  "beta": { en: "beta" },
  "stable": { en: "stable" },
  "请填写仓库（owner/repo）": { en: "Fill in the repo (owner/repo)" },
  "索引获取失败": { en: "Failed to fetch index" },
  "索引：{source} {repo} @ {ref} · {channel} · {n} 个模块": {
    en: "Index: {source} {repo} @ {ref} · {channel} · {n} module(s)",
  },
  "拉取于 {time}": { en: "Fetched at {time}" },
  "该通道暂无发布（{repo} @ {ref}）": { en: "No releases in this channel ({repo} @ {ref})" },
  "索引加载中…": { en: "Loading index…" },
  "团队面": { en: "Team plane" },
  "manager 面": { en: "Manager plane" },
  "worker 面": { en: "Worker plane" },
  // 「选择团队」「暂无团队」复用 worker.ts / manage.ts 既有键。
  "选择 manager": { en: "Select manager" },
  "选择 worker": { en: "Select worker" },
  "手动输入 {name}": { en: "Enter {name} manually" },
  "管理列表不可用：{err}": { en: "Admin list unavailable: {err}" },
  "获取管理列表失败": { en: "Failed to fetch admin list" },
  "暂无 manager": { en: "No managers yet" },
  "暂无 worker": { en: "No workers yet" },
  "请选择或输入名称后查看": { en: "Select or enter a name to view" },
  "一致": { en: "Consistent" },
  "不一致": { en: "Inconsistent" },
  "控制器不支持该读端点（需 controller 版本支持）": {
    en: "Controller does not support this read endpoint (newer controller version required)",
  },
  "worker 只读端点未合（#1525）——控制器不支持": {
    en: "Worker read-only endpoint not merged (#1525) — not supported by the controller",
  },
  "成员版本明细": { en: "Member version details" },
  "已装 {v}": { en: "Installed {v}" },
  "未装": { en: "Not installed" },
  "索引外（本源无此模块，不可更新）": {
    en: "Not in index (no such module in this source — cannot update)",
  },
  "runner（不可安装）": { en: "runner (not installable)" },
  "可装": { en: "Installable" },
  "更新到 {v}": { en: "Update to {v}" },
  "降级到 {v}": { en: "Downgrade to {v}" },
  "安装 {v}": { en: "Install {v}" },
  // 模块更新：可更新状态 + 单版本下拉（逐版本按钮已废；「已是最新」复用 upgrade 域）
  "可更新": { en: "Update available" },
  "版本不一致": { en: "Versions differ" },
  "统一到此版本": { en: "Unify to this version" },
  "选择版本": { en: "Select version" },
  "降级": { en: "Downgrade" },
  "（当前）": { en: "(current)" },
  "（不可用）": { en: "(unavailable)" },
  "版本：{from} → {to}": { en: "Version: {from} → {to}" },
  "版本：{to}": { en: "Version: {to}" },
  "requires（目标 {v}）：": { en: "requires (target {v}):" },
  "降级提示：其他成员可能仍在高版本；降级后该团队版本将不一致。": {
    en: "Downgrade notice: other members may still run a higher version; the team will be inconsistent after the downgrade.",
  },
  "制品：{a}": { en: "Artifact: {a}" },
  "制品/校验字段缺失（索引条目不完整），暂不可安装": {
    en: "Artifact/checksum fields missing (incomplete index entry) — install disabled for now",
  },
  "确认": { en: "Confirm" },
  "更新 {module} 到 {v}": { en: "Update {module} to {v}" },
  "降级 {module} 到 {v}": { en: "Downgrade {module} to {v}" },
  "安装 {module} {v}": { en: "Install {module} {v}" },
  "正在安装 {module} {v}（逐成员分发中）…": {
    en: "Installing {module} {v} (distributing to members)…",
  },
  "完成：{n} 个成员已更新到 {v}": { en: "Done: {n} member(s) updated to {v}" },
  "部分成员失败：{worker} — {error}": { en: "Some members failed: {worker} — {error}" },
  "已安装 {module} {v}": { en: "Installed {module} {v}" },
  "（原版本 {prev}）": { en: "(previous version {prev})" },
  "已装载": { en: "loaded" },
  "版本校验失败（sha256 不匹配）——索引与制品不一致，请刷新索引后重试": {
    en: "Version check failed (sha256 mismatch) — index and artifact disagree, refresh the index and retry",
  },
  "目标离线或不可达，稍后重试": { en: "Target is offline or unreachable, retry later" },
  "版本在索引中不存在，请刷新索引": { en: "Version not found in the index, refresh the index" },
  "该模块不可安装（runner 类型或非 zip 制品）": {
    en: "This module is not installable (runner kind or non-zip artifact)",
  },
  "当前运行时形态（embedded）不支持安装该模块": {
    en: "Current runtime form (embedded) does not support installing this module",
  },
  // 「安装失败」复用 upgrade.ts 既有键。
  "索引中无版本条目": { en: "No version entries in the index" },
  "该团队上报了成员错误：": { en: "This team reported member errors:" },
  "{worker}：{error}": { en: "{worker}: {error}" },
  "索引外已装：{name} {v}": { en: "Installed outside index: {name} {v}" },
  "该团队尚未安装任何模块": { en: "This team has no modules installed" },
  "无索引模块或已装插件": { en: "No index modules or installed plugins" },

  // ── R3：Dashboard 地址（Worker 详情「打开 Tracing」跳转目标）──
  "Dashboard 地址（可选；Worker 详情「打开 Tracing」跳转目标）": {
    en: "Dashboard URL (optional; target for \"Open Tracing\" in worker details)",
  },
  "Dashboard 地址": { en: "Dashboard URL" },
  "Tracing 是 Dashboard 的能力，插件只做跳转；未配置 Dashboard 地址时「打开 Tracing」按钮隐藏。": {
    en: "Tracing lives in the Dashboard — this plugin only links to it. The \"Open Tracing\" button is hidden until a Dashboard URL is configured.",
  },
  // ── D41 单一入口（entry_url + 一个 Matrix 账号）──
  "AgentTeams 单一入口": { en: "AgentTeams single entry" },
  "一个地址 + 一个 Matrix 账号：内外网同一入口，Controller / Matrix / 模型地址由入口自动派生": {
    en: "One URL + one Matrix account: the same entry inside and outside, Controller / Matrix / model addresses are derived from it",
  },
  "AgentTeams 入口地址": { en: "AgentTeams entry URL" },
  "http://127.0.0.1:18080 或 https://agentteams.example.com（内外网同一入口）": {
    en: "http://127.0.0.1:18080 or https://agentteams.example.com (same entry for LAN/WAN)",
  },
  "Matrix 账号": { en: "Matrix account" },
  "Matrix 账号（通常 admin）": { en: "Matrix account (usually admin)" },
  "Matrix 密码": { en: "Matrix password" },
  "已保存 · 留空保持不变": { en: "Saved · leave blank to keep" },
  "保存并验证入口": { en: "Save and verify entry" },
  "测试连接": { en: "Test connection" },
  "当前身份：{uid}": { en: "Current identity: {uid}" },
  "尚未登录": { en: "Not signed in" },
  "入口连接成功（{state}）": { en: "Entry connected ({state})" },
  "入口连接成功：{base} · {state}（等级 {level}）": {
    en: "Entry connected: {base} · {state} (level {level})",
  },
  "入口连接失败": { en: "Entry connection failed" },
  "入口连接失败：{err}": { en: "Entry connection failed: {err}" },
  "Dashboard 可用：{url}（已自动填入，保存前可修改）": {
    en: "Dashboard available: {url} (auto-filled; adjust before saving)",
  },
  "该入口未启用 /dashboard（可手动填写 Dashboard 地址）": {
    en: "This entry does not expose /dashboard (set the Dashboard URL manually)",
  },
  "只读账号": { en: "Read-only account" },
  "Matrix L1": { en: "Matrix L1" },
  "检测到旧多地址配置（尚未迁移）。若你的部署已升级为单一入口，可填入建议地址并保存完成迁移：": {
    en: "Legacy multi-address config detected (not migrated). If the deployment now has a single entry, fill in the suggested URL and save to migrate:",
  },
  "填入": { en: "Fill in" },
  "高级 / 兼容配置（旧多地址、Controller token、Higress Console、SGLang、Matrix 手工登录）": {
    en: "Advanced / compatibility (legacy multi-address, Controller token, Higress Console, SGLang, manual Matrix login)",
  },
  "单入口连接成功（{state}）": { en: "Single entry connected ({state})" },
  "配置已保存，但入口登录失败：{err}": {
    en: "Config saved, but entry login failed: {err}",
  },
  "请填写 AgentTeams 入口地址": { en: "Enter the AgentTeams entry URL" },
  "请填写 Matrix 账号": { en: "Enter the Matrix account" },
  "请填写 Matrix 密码": { en: "Enter the Matrix password" },
  "入口地址不能包含空格（示例 http://agentteams.example.com）": {
    en: "The entry URL must not contain spaces (e.g. http://agentteams.example.com)",
  },
  "入口地址仅支持 http/https": { en: "The entry URL only supports http/https" },
  "AgentTeams 内网入口地址": { en: "AgentTeams LAN entry URL" },
  "http://127.0.0.1:18080 或 https://agentteams.example.com（内网入口，至少填一个）": {
    en: "http://127.0.0.1:18080 or https://agentteams.example.com (LAN entry; fill at least one)",
  },
  "AgentTeams 外网入口地址（可选）": { en: "AgentTeams WAN entry URL (optional)" },
  "AgentTeams 外网入口地址": { en: "AgentTeams WAN entry URL" },
  "https://agentteams.example.com（外网入口，可留空）": {
    en: "https://agentteams.example.com (WAN entry; optional)",
  },
  "内外网选择策略（入口双槽）": { en: "LAN/WAN selection policy (entry slots)" },
  "自动：优先可用/健康缓存地址，内外网双槽均尝试；固定内网/固定外网：只用对应槽，失败不自动切换。": {
    en: "Auto: prefer the known-healthy address and try both LAN and WAN slots; fixed LAN/WAN: use that slot only and fail without switching.",
  },
  "请填写 AgentTeams 入口地址（内网或外网至少一个）": {
    en: "Enter the AgentTeams entry URL (LAN or WAN, at least one)",
  },
  "账号与服务器": { en: "Accounts & servers" },
  "账号名称": { en: "Account label" },
  "与入口账号不一致": { en: "does not match the entry account" },
  "其他服务器": { en: "Another server" },
  "切换失败": { en: "Switch failed" },
  "切换账号": { en: "Switch account" },
  "同一入口（服务器）下可保存多个账号，切换即重新登录。": {
    en: "Save multiple accounts under the same entry (server); switching signs in again.",
  },
  "地址模式：{mode}": { en: "Address mode: {mode}" },
  "当前服务器": { en: "Current server" },
  "当前服务器：{host}（沿用现有入口地址/地址模式/每槽认证）": {
    en: "Current server: {host} (reuses the existing entry URLs / address mode / per-slot auth)",
  },
  "当前账号不能移除，请先切换到其他账号": {
    en: "The current account cannot be removed; switch to another account first",
  },
  "改名": { en: "Rename" },
  "服务器": { en: "Server" },
  "未命名服务器": { en: "Unnamed server" },
  "统一入口已启用：下面的旧多地址（Matrix/Controller/Higress）与旧凭据（Controller token、Higress Console）已忽略；登录与网关管理统一用入口 + 一个 Matrix 账号。清空入口地址保存后可回退旧多地址模式。": {
    en: "Unified entry is active: the legacy multi-address settings (Matrix/Controller/Higress) and legacy credentials (Controller token, Higress Console) below are ignored; login and gateway management use the entry plus one Matrix account. Clear the entry URL and save to return to legacy multi-address mode.",
  },
  "统一入口模式：登录 = 入口 + 一个 Matrix 账号/密码（上方「保存并验证入口」）。旧 Controller token、Higress Console 账号与地址已忽略。": {
    en: "Unified-entry mode: sign in with the entry plus one Matrix account/password (\"Save and verify entry\" above). Legacy Controller tokens and Higress Console accounts/URLs are ignored.",
  },
  "账号名称已更新": { en: "Account label updated" },
  "账号添加地址模式": { en: "Address mode for the added account" },
  "添加账号与服务器": { en: "Add account & server" },
  "在当前服务器或另一台服务器上添加一个 Matrix 账号；添加成功即切换过去（先验证登录，失败不改当前账号）。": {
    en: "Add a Matrix account on the current server or another server; a successful add switches to it right away (login is verified first, so failures leave the current account unchanged).",
  },
  "入口地址的认证覆盖了 Bearer（Controller 收到网关凭据，401）": {
    en: "The entry address auth replaced the Bearer header (Controller received the gateway credential, 401)",
  },
  "管理账号": { en: "Manage accounts" },
  "尚未保存账号": { en: "No saved account yet" },
  "暂无已保存账号（保存当前入口配置后会自动生成一条）": {
    en: "No saved accounts yet (saving the current entry config creates one)",
  },
  "切换": { en: "Switch" },
  "添加账号": { en: "Add account" },
  "名称（可选）": { en: "Label (optional)" },
  "内网入口地址": { en: "LAN entry URL" },
  "外网入口地址（可选）": { en: "WAN entry URL (optional)" },
  "添加并切换": { en: "Add and switch" },
  "已切换账号": { en: "Account switched" },
  "账号已移除": { en: "Account removed" },
  "账号已添加并切换": { en: "Account added and switched" },
  "请填写入口地址（内网或外网至少一个）": {
    en: "Enter an entry URL (LAN or WAN, at least one)",
  },
  "请填写管理员账号和密码": { en: "Enter the admin account and password" },
  "账号已切换，但入口登录失败：{err}": {
    en: "Account switched, but entry login failed: {err}",
  },
  "高级 / 兼容配置（旧多地址、Controller token、SGLang、Matrix 手工登录）": {
    en: "Advanced / compatibility (legacy multi-address, Controller token, SGLang, manual Matrix login)",
  },
  "统一入口模式：登录只需「入口地址 + 一个 Matrix 账号/密码」——入口登录后 Controller 管理面（/api/v1/me）与网关/模型管理（/api/v1/gateway）都直接用这个 Matrix 账号（L1 可管理，L2/L3 只读），无需再填 Higress Console 地址/账号密码。Controller token 仅为旧版 Controller（无 /me 或 /api/v1/gateway）回退保留。": {
    en: "Unified-entry mode: signing in only needs the entry URL plus one Matrix account/password — after entry login, both the Controller admin API (/api/v1/me) and gateway/model management (/api/v1/gateway) use that same Matrix account (L1 manages, L2/L3 read-only); no Higress Console URL/account/password is required. Controller token is kept only as a fallback for old Controllers (no /me or /api/v1/gateway).",
  },
};
