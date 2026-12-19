// runtimeConfig.ts — DSH/Pi runtime-config surface labels, help texts and the
// plugin-entry catalog UI (all keys are Chinese source keys → English).

export const runtimeConfigDict: Record<string, { en: string }> = {
  "重试最大退避（Agent）": { en: "Retry max agent delay" },
  "Provider 重试最大延迟": { en: "Provider max retry delay" },
  "分支摘要预留 tokens": { en: "Branch summary reserve tokens" },
  "分支摘要跳过提示": { en: "Branch summary skip prompt" },
  "Codemode 模式": { en: "Codemode mode" },
  "Codemode 内联预算": { en: "Codemode inline budget" },
  "启用技能命令": { en: "Enable skill commands" },
  "插队消息模式": { en: "Steering mode" },
  "后续消息模式": { en: "Follow-up mode" },
  "单个 Agent 重试的最大退避毫秒数（默认 60000）。": { en: "Maximum backoff milliseconds for one agent retry (default 60000)." },
  "Provider 限流时允许的最大重试延迟（默认 60000）。": { en: "Maximum retry delay allowed when the provider rate-limits (default 60000)." },
  "生成分支摘要时预留的 tokens（默认 16384）。": { en: "Tokens reserved when generating a branch summary (default 16384)." },
  "生成分支摘要时跳过确认提示（默认 false）。": { en: "Skip the confirmation prompt when generating a branch summary (default false)." },
  "Pi codemode 扩展运行模式：on=常规可用，only=仅 codemode 工具入口（默认 on）。": { en: "Pi codemode extension mode: on=normal, only=codemode tool entry only (default on)." },
  "codemode 内联代码的 token 预算（默认 3000）。": { en: "Token budget for inline codemode scripts (default 3000)." },
  "允许 Pi 的 /skill 命令加载技能（默认 true）。": { en: "Allow Pi /skill commands to load skills (default true)." },
  "插队消息处理模式：all=全部插队，one-at-a-time=逐条（默认 one-at-a-time）。": { en: "Steering mode: all=all queued, one-at-a-time=one at a time (default one-at-a-time)." },
  "后续消息处理模式：all=全部，one-at-a-time=逐条（默认 one-at-a-time）。": { en: "Follow-up mode: all=all, one-at-a-time=one at a time (default one-at-a-time)." },
  "模型网关": { en: "Model gateway" },
  "运行时模型设置版本缺失，请关闭后重试": {
    en: "The runtime model settings revision is missing; close and reopen this dialog.",
  },
  "模型路由设置（运行时）": {
    en: "Model routing (runtime)",
  },
  "与模型选择器同一处保存；wire/baseUrl 属于模型配置": {
    en: "Saved together with the model selector; wire/baseUrl belong to model configuration",
  },
  "运行时模型设置暂不可用：{e}": {
    en: "Runtime model settings unavailable: {e}",
  },
  "此运行时没有额外的模型路由设置": {
    en: "This runtime has no additional model routing settings",
  },

  "运行时限制": { en: "Runtime limits" },
  "提示词": { en: "Prompt" },
  "MCP 服务": { en: "MCP" },
  "Pi 设置": { en: "Pi settings" },
  "网关 Base URL": { en: "Gateway base URL" },
  "网关 Base URL（可选覆盖）": { en: "Gateway base URL (optional override)" },
  "模型 API 协议": { en: "Model API wire" },
  "最大输出 tokens": { en: "Max output tokens" },
  "上下文窗口": { en: "Context window" },
  "模型支持推理": { en: "Model supports reasoning" },
  "默认工具": { en: "Default tools" },
  "默认思考级别": { en: "Default thinking level" },
  "启用自动压缩": { en: "Compaction enabled" },
  "压缩预留 tokens": { en: "Compaction reserve tokens" },
  "压缩保留最近 tokens": { en: "Compaction keep recent tokens" },
  "启用重试": { en: "Retry enabled" },
  "重试基础延迟": { en: "Retry base delay" },
  "MCP 服务器": { en: "MCP servers" },
  "最大房间进程数": { en: "Max room processes" },
  "空闲回收分钟": { en: "Idle reap minutes" },
  "单轮超时（秒）": { en: "Turn timeout (s)" },
  "镜像同步间隔（秒）": { en: "Mirror interval (s)" },
  "包操作超时（秒）": { en: "Package operation timeout (s)" },
  "身份提示词": { en: "Identity prompt" },
  "人格提示词": { en: "Soul prompt" },
  "AGENTS 指令": { en: "AGENTS instructions" },
  "启用自主检查": { en: "Autonomous checks enabled" },
  "启用的技能": { en: "Enabled skills" },
  "可选；留空跟随统一模型选择器解析的网关路由；非空必须是同源 http(s) 地址。": {
    en: "Optional; blank follows the gateway route resolved by the unified model picker; a non-empty value must be a same-origin http(s) URL.",
  },
  "openai-completions 或 openai-responses；写入 Pi models.json 的 provider api。": {
    en: "openai-completions or openai-responses; written to the Pi models.json provider api.",
  },
  "单次响应最大输出 tokens（默认 16384），写入 models.json。": {
    en: "Max output tokens per response (default 16384), written to models.json.",
  },
  "覆盖模型目录的上下文窗口；0 清除覆盖，回到目录默认值。": {
    en: "Overrides the model catalog context window; 0 clears the override back to the catalog default.",
  },
  "标记模型支持思考参数；网关/模型验证前保持默认 false。": {
    en: "Marks the model as reasoning-capable; keep the default false until the gateway/model is verified.",
  },
  "Pi 工具名列表，支持 +name / -name 语法；显式空数组 [] 会保留。": {
    en: "Pi tool name list with +name / -name syntax; an explicit [] is preserved.",
  },
  "off / minimal / low / medium / high / xhigh / max。": {
    en: "off / minimal / low / medium / high / xhigh / max.",
  },
  "会话接近上下文上限时启用自动压缩。": {
    en: "Enable automatic compaction when the session approaches the context limit.",
  },
  "压缩时为提示词与响应预留的 token 数（默认 16384）。": {
    en: "Tokens reserved for prompt and response during compaction (default 16384).",
  },
  "压缩后保留的最近上下文 token 数（默认 20000）。": {
    en: "Recent tokens kept after compaction (default 20000).",
  },
  "启用模型请求重试（默认 true）。": {
    en: "Enable model request retries (default true).",
  },
  "最大重试次数（默认 3）。": { en: "Max retry attempts (default 3)." },
  "重试基础退避毫秒数（默认 2000）。": {
    en: "Base retry backoff in milliseconds (default 2000).",
  },
  "name → {url, transport?} 映射；写入 Pi mcp.json，网关同源服务器注入 bearer 引用。": {
    en: "name → {url, transport?} map; written to Pi mcp.json, gateway-origin servers get a bearer reference.",
  },
  "Pi bridge 允许的最大房间进程数（默认 16）。": {
    en: "Max room processes allowed by the Pi bridge (default 16).",
  },
  "空闲房间进程回收分钟（默认 30）。": {
    en: "Idle room process reap minutes (default 30).",
  },
  "单轮任务超时秒数（默认 1800）。": {
    en: "Turn timeout in seconds (default 1800).",
  },
  "房间/会话镜像同步间隔秒数（默认 60）。": {
    en: "Room/session mirror interval in seconds (default 60).",
  },
  "Pi 包 install/remove/update 操作超时（默认 600 秒）。": {
    en: "Pi package install/remove/update timeout (default 600 s).",
  },
  "DSH worker 的模型网关 Base URL（DEEPSEEK_BASE_URL）。": {
    en: "DSH worker model gateway base URL (DEEPSEEK_BASE_URL).",
  },
  "写入模型 LLM 的最大输出 tokens（AGENTTEAMS_MODEL_MAX_TOKENS）。": {
    en: "Max output tokens written to the model LLM (AGENTTEAMS_MODEL_MAX_TOKENS).",
  },
  "openai-completions 或 openai-responses；写 adapter 的 DSH_MODEL_API。": {
    en: "openai-completions or openai-responses; written to the adapter's DSH_MODEL_API.",
  },
  "单轮任务超时（默认 1800 秒，范围 60–86400）；bridge 在对应 env 存在时启用。": {
    en: "Turn timeout (default 1800 s, range 60–86400); the bridge enables it when the env is present.",
  },
  "角色身份提示词覆盖（adapter inlineConfig）。": {
    en: "Identity prompt override (adapter inlineConfig).",
  },
  "人格/风格提示词覆盖（adapter inlineConfig）。": {
    en: "Soul/style prompt override (adapter inlineConfig).",
  },
  "AGENTS 操作指令覆盖（adapter inlineConfig）。": {
    en: "AGENTS operating-instruction override (adapter inlineConfig).",
  },
  "启用/停用自主检查；controller health loop 读取 Worker 字段。": {
    en: "Enable/disable autonomous checks; the controller health loop reads the Worker field.",
  },
  "name → {url, transport?} 映射；由 DSH adapter configured-mcp.js 注册。": {
    en: "name → {url, transport?} map; registered by the DSH adapter configured-mcp.js.",
  },
  "启用的技能名单；由 DSH adapter prepare-skills.js 投影。": {
    en: "Enabled skill list; projected by the DSH adapter prepare-skills.js.",
  },
  "热生效": { en: "Applies immediately" },
  "生效方式": { en: "Apply mode" },
  "Pi 运行限额仅在 bridge 启动时读取（maxRoomProcesses/idleReapMinutes/turnTimeout 等）；surface 声明为需重启，保存后需重启 Worker。模型/设置/MCP 已可下一轮生效。": {
    en: "Pi runtime limits (maxRoomProcesses/idleReapMinutes/turnTimeout etc.) are read only when the bridge starts; the surface declares restart, so restart the Worker after saving. Model/settings/MCP now apply next turn.",
  },
  "Pi bridge 刷新 runtime.yaml 后重渲染并回收 idle room 进程，下一轮生效；运行限额仍需重启。": {
    en: "The Pi bridge re-renders runtime.yaml and recycles idle room processes; applies next turn. Runtime limits still require a restart.",
  },
  "DSH 仅容器 env 绑定字段（model.maxTokens/wire、runtime.turnTimeoutSeconds）在启动时注入；surface 声明为需重启，保存后需重启 Worker。": {
    en: "Only DSH container-env fields (model.maxTokens/wire, runtime.turnTimeoutSeconds) are injected at start; the surface declares restart, so restart the Worker after saving.",
  },
  "Pi worker 仅在容器启动时由 entrypoint 把 runtime.yaml 物化为 models.json/settings.json/mcp.json；surface 声明为需重启，保存后需重启 Worker。": {
    en: "The Pi worker materialises runtime.yaml into models.json/settings.json/mcp.json only at container start via its entrypoint; the surface declares restart, so restart the Worker after saving.",
  },
  "DSH worker 的 runtime.yaml/env 由容器启动时物化（entrypoint/镜像）；surface 声明为需重启，保存后需重启 Worker。": {
    en: "The DSH worker materialises runtime.yaml/env at container start (entrypoint/image); the surface declares restart, so restart the Worker after saving.",
  },
  "DSH bridge 每轮启动新的 dsh 进程并重读 runtime.yaml/适配器配置；下一轮生效，无需重启 Worker。": {
    en: "The DSH bridge starts a new dsh process each turn and re-reads runtime.yaml/adapter config; applies next turn without restarting the Worker.",
  },
  "后端 surface 声明为热生效（消费端每轮/实时读取）。": {
    en: "The backend surface declares hot apply (the consumer reads it per turn/in real time).",
  },
  "+{n} 个字段": { en: "+{n} more fields" },
  "Pi 扩展 manifest 目前不声明配置 schema；本卡管理包/扩展清单与其安装、移除、启停、更新。模型与 Pi 设置/MCP/运行限额在上方「运行配置」与「模型配置」卡中。": {
    en: "Pi extension manifests do not declare a config schema yet; this card manages the package/extension inventory and install/remove/enable/disable/update. Model and Pi settings/MCP/runtime limits live in the Runtime config and Model cards above.",
  },
  "controller 未为该条目暴露可写字段（受保护的基础设施/凭据条目，或字段没有可校验的普通类型）。不提供编辑控件。": {
    en: "The controller exposes no writable fields for this entry (protected infrastructure/credential entry, or fields without a validatable plain type). No edit control is shown.",
  },
  "{n} 个条目": { en: "{n} entries" },
  "{n} 可写": { en: "{n} writable" },
  "{n} 已自定义": { en: "{n} customized" },
  "{n} 条目": { en: "{n} entries" },
  "全部 {n}": { en: "All {n}" },
  "全部插件配置（按提供插件分组）": {
    en: "All plugin config (grouped by providing plugin)",
  },
  "只读 {n}": { en: "Read-only {n}" },
  "只读（受保护或无可用字段）": {
    en: "Read-only (protected or no usable fields)",
  },
  "可写": { en: "Writable" },
  "可写 {n}": { en: "Writable {n}" },
  "尚未写入 profile patch；未填字段使用 schema 默认值。": {
    en: "Not written to the profile patch yet; unfilled fields use schema defaults.",
  },
  "已写入 patch {n}": { en: "Written to patch {n}" },
  "当前 profile patch 值": { en: "Current profile patch value" },
  "插件的装/卸会改变 inventory；条目按后端声明的生效方式标记。DSH bridge 每轮启动新的 dsh 进程并读取 profile patch，因此 next-turn 条目无需重启 Worker。": {
    en: "Installing/removing plugins changes the inventory; entries are tagged with the backend-declared apply mode. The DSH bridge starts a new dsh process each turn and reads the profile patch, so next-turn entries need no Worker restart.",
  },
  "搜索插件 / 条目 / 字段 / 说明…": {
    en: "Search plugin / entry / field / description…",
  },
  "无 schema {n}": { en: "No schema {n}" },
  "无 schema（{s}）": { en: "No schema ({s})" },
  "显示 {n} / {total}": { en: "Showing {n} / {total}" },
  "有 schema {n}": { en: "With schema {n}" },
  "未知插件": { en: "Unknown plugin" },
  "模型/Provider 条目由 Worker「模型配置」统一选择器管理；动态表单不重复展示 {n} 个模型条目。": {
    en: "Model/provider entries are managed by the Worker Model configuration (the single selector); the dynamic form does not duplicate {n} model entries.",
  },
  "模型与 Provider 统一在 Worker「模型配置」中设置；这里的常用项只是子集，全部可写/只读条目按提供插件分组列在下方「全部插件配置」。": {
    en: "Models and providers stay in the Worker Model card; the common items here are only a subset — all writable/read-only entries are grouped by providing plugin in All plugin config below.",
  },
  "没有匹配的条目": { en: "No matching entries" },
  "配置面已随插件集合刷新：inventory hash {prev} → {next}（条目与表单已重载）": {
    en: "Config surface refreshed with the plugin set: inventory hash {prev} → {next} (entries and forms reloaded)",
  },

  "MCP 部署目录（只读）": { en: "MCP deployment catalog (read-only)" },

  "从部署目录添加": { en: "Add from deployment catalog" },
  "加载部署目录…": { en: "Loading deployment catalog…" },
  "部署目录无可选服务": { en: "No selectable services in the deployment catalog" },
  "Controller 部署目录：服务、传输方式与接线 Worker；注册表增删改仍不在工作台。": {
    en: "Controller deployment catalog: servers, transports, and wired workers; registry create/edit/delete is not available in the workbench.",
  },
  "受信任": { en: "Trusted" },
  "接线 Worker": { en: "Wired workers" },
  "暂无 MCP 服务": { en: "No MCP servers" },
  "无法读取 MCP 部署目录": { en: "Unable to read the MCP deployment catalog" },

  "DSH 原生模型（高级）": { en: "DSH native models (advanced)" },
  "模型/Provider 默认由 Worker「模型配置」选择；这里提供 DSH 原生后端条目的 baseURL、模型表、推理/重试与 Pi provider 表。API key 仍由网关/环境注入，不在动态表单回显。": {
    en: "Model/provider selection stays in Worker Model Config; this group exposes DSH native backend entries for baseURL, model table, reasoning/retry, and Pi providers. API keys remain injected by the gateway/environment and are not shown in the dynamic form.",
  },
  "DeepSeek 模型后端": { en: "DeepSeek model backend" },
  "DSH 原生 llm-deepseek 的 baseURL、模型表、推理与重试设置；模型/Provider 仍由 Worker「模型配置」选择。": {
    en: "DSH native llm-deepseek baseURL, model table, reasoning, and retry settings; model/provider selection stays in Worker Model Config.",
  },
  "Base URL": { en: "Base URL" },
  "DSH 调用模型网关的 baseURL；留空使用运行时默认值。": {
    en: "baseURL used by DSH to call the model gateway; leave blank to use the runtime default.",
  },
  "模型表": { en: "Model table" },
  "DSH 原生模型表（按后端 schema 填写 JS 值）。": {
    en: "DSH native model table (JS value following the backend schema).",
  },
  "推理强度": { en: "Reasoning effort" },
  "推理强度（如 low/medium/high）；留空使用运行时默认。": {
    en: "Reasoning effort (such as low/medium/high); leave blank for the runtime default.",
  },
  "重试策略": { en: "Retry policy" },
  "DSH 原生重试策略对象；留空使用运行时默认。": {
    en: "DSH native retry-policy object; leave blank for the runtime default.",
  },
  "默认上下文窗口": { en: "Default context window" },
  "未命中模型表时的默认上下文窗口（token）。": {
    en: "Default context window (tokens) when the model table has no match.",
  },
  "流空闲超时（毫秒）": { en: "Stream idle timeout (ms)" },
  "流式响应空闲超时，0 表示禁用。": {
    en: "Idle timeout for streaming responses; 0 disables it.",
  },
  "Pi AI provider 表": { en: "Pi AI provider table" },
  "DSH 原生 llm-pi-ai providers；API key 由环境/网关注入，不在表单内保存。": {
    en: "DSH native llm-pi-ai providers; API keys are injected by the environment/gateway and are not stored in this form.",
  },
  "Pi providers（JSON）": { en: "Pi providers (JSON)" },
  "Pi AI provider 定义表（JSON object）；API key 请走环境变量/网关。": {
    en: "Pi AI provider definition table (JSON object); supply API keys through environment variables or the gateway.",
  },
  "模型/Provider 默认由 Worker「模型配置」选择；DSH 原生高级模型项见「DSH 原生模型（高级）」，其余可写/只读条目见下方「全部插件配置」。API key 由网关/环境注入。": {
    en: "Model/provider selection defaults to Worker Model Config; DSH native advanced model items are under “DSH native models (advanced)”, and all other entries are under “All plugin config” below. API keys are injected by the gateway/environment.",
  },
};
