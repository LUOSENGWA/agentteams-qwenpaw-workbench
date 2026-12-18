// runtimeLabels — 运行时 face 标题的中文映射（F-CFG-I18N）。
//
// 来源与限制（2026-11-07 核实）：
// - OpenClaw 的 `ui/src/i18n/locales/zh-CN.ts` 只是 `virtual:` 模块再导出，
//   仓库内没有实际中文串；Hermes 的 `locales/zh.yaml` 是 CLI/审批提示词，
//   不含配置分区标题。所以这里没有可原样搬用的上游词条。
// - 本表是我们自己的中文命名词典：覆盖两个运行时的全部**面向用户**的 face；
//   纯技术阈值类 face 保持英文原 id（翻译反而误导）。
// - 字段标题仍用 surface 下发的 `label`（上游英文），这里只处理 face 级。
// - 词典仅覆盖 openclaw/hermes 两个运行时；其余运行时的 face 走 fallback 链
//   回落上游下发的英文 label（或原 id）——诚实降级，不是翻译遗漏。

import { translate } from "../i18n.ts";
// 显式 .ts：node --experimental-strip-types 直跑通道（tests/runtime-labels.test.ts）
// 依赖扩展名解析；vite 两风格等价（repo 混用先例 = i18n.ts 自身 domains import）。

export type RuntimeName = "openclaw" | "hermes" | string;

const OPENCLAW: Record<string, string> = {
  gateway: "网关",
  models: "模型",
  agents: "Agent",
  tools: "工具",
  channels: "频道",
  messaging: "消息",
  voice: "语音",
  session: "会话",
  automation: "自动化",
  "skills-plugins": "技能与插件",
  mcp: "MCP",
  browser: "浏览器",
  security: "安全",
  observability: "可观测",
  ui: "界面",
  workspace: "工作区",
};

const HERMES: Record<string, string> = {
  model: "模型",
  providers: "提供方",
  fallback_providers: "备用提供方",
  fallback: "回退策略",
  credential_pool_strategies: "凭据池策略",
  toolsets: "工具集",
  database: "数据库",
  runtime: "运行时",
  session: "会话",
  sessions: "会话",
  attachments: "附件",
  agent: "Agent",
  terminal: "终端",
  web: "Web",
  browser: "浏览器",
  worktrees: "工作树",
  checkpoints: "检查点",
  context: "上下文",
  memory: "记忆",
  compression: "压缩",
  prompt_caching: "提示缓存",
  mcp: "MCP",
  mcp_servers: "MCP 服务",
  mcp_discovery_timeout: "MCP 发现超时",
  mcp_single_query_discovery_timeout: "MCP 单次查询超时",
  tool_output: "工具输出",
  tool_loop_guardrails: "工具循环护栏",
  tools: "工具",
  skills: "技能",
  plugins: "插件",
  hooks: "钩子",
  hooks_auto_accept: "钩子自动接受",
  approvals: "审批",
  command_allowlist: "命令白名单",
  quick_commands: "快捷命令",
  security: "安全",
  auth: "认证",
  vault: "密钥库",
  secrets: "密钥",
  privacy: "隐私",
  telemetry: "遥测",
  monitoring: "监控",
  logging: "日志",
  network: "网络",
  proxy: "代理",
  gateway: "网关",
  streaming: "流式",
  model_catalog: "模型目录",
  model_overrides: "模型覆盖",
  models_dev: "模型（开发）",
  auxiliary: "辅助模型",
  delegation: "委派",
  goals: "目标",
  loops: "循环",
  moa: "MoA",
  curator: "策展",
  honcho: "Honcho",
  timezone: "时区",
  slack: "Slack",
  discord: "Discord",
  whatsapp: "WhatsApp",
  telegram: "Telegram",
  mattermost: "Mattermost",
  matrix: "Matrix",
  platforms: "平台",
  display: "显示",
  dashboard: "仪表盘",
  voice: "语音",
  tts: "语音合成",
  stt: "语音识别",
  vision: "视觉",
  wake_word: "唤醒词",
  human_delay: "拟人延迟",
  bot_mode: "机器人模式",
  code_execution: "代码执行",
  computer_use: "电脑操作",
  desktop: "桌面",
  local_runtime: "本地运行时",
  updates: "更新",
  doctor: "诊断",
  onboarding: "引导",
  lsp: "语言服务",
  kanban: "看板",
  cron: "定时任务",
  personalities: "人格",
  platform_hints: "平台提示",
  x_search: "X 搜索",
  nous: "Nous",
  vertex: "Vertex",
  openrouter: "OpenRouter",
  bedrock: "Bedrock",
};

// DSH / Pi headless runtime faces (surface v12 / v9). These are our own
// Chinese names for the face ids; upstream labels remain the fallback.
const DEEPSEEK_HARNESS: Record<string, string> = {
  model: "模型网关",
  runtime: "运行时限制",
  prompt: "提示词",
  heartbeat: "自主检查",
  mcp: "MCP 服务",
  skills: "技能",
};

const PI: Record<string, string> = {
  model: "模型网关",
  settings: "Pi 设置",
  mcp: "MCP 服务",
  runtime: "运行时限制",
};

// Field labels for runtime-native headless keys. Only UI text — controls and
// choices still come from the controller surface / schema.
const PI_FIELD_LABELS: Record<string, string> = {
  "model.baseUrl": "网关 Base URL（可选覆盖）",
  "model.wire": "模型 API 协议",
  "model.maxTokens": "最大输出 tokens",
  "model.contextWindow": "上下文窗口",
  "model.reasoning": "模型支持推理",
  "settings.defaultTools": "默认工具",
  "settings.defaultThinkingLevel": "默认思考级别",
  "settings.compaction.enabled": "启用自动压缩",
  "settings.compaction.reserveTokens": "压缩预留 tokens",
  "settings.compaction.keepRecentTokens": "压缩保留最近 tokens",
  "settings.retry.enabled": "启用重试",
  "settings.retry.maxRetries": "最大重试次数",
  "settings.retry.baseDelayMs": "重试基础延迟",
  "settings.retry.maxAgentDelayMs": "重试最大退避（Agent）",
  "settings.retry.provider.maxRetryDelayMs": "Provider 重试最大延迟",
  "settings.branchSummary.reserveTokens": "分支摘要预留 tokens",
  "settings.branchSummary.skipPrompt": "分支摘要跳过提示",
  "settings.codemode.mode": "Codemode 模式",
  "settings.codemode.inlineBudget": "Codemode 内联预算",
  "settings.enableSkillCommands": "启用技能命令",
  "settings.steeringMode": "插队消息模式",
  "settings.followUpMode": "后续消息模式",
  "mcp.servers": "MCP 服务器",
  "runtime.maxRoomProcesses": "最大房间进程数",
  "runtime.idleReapMinutes": "空闲回收分钟",
  "runtime.turnTimeoutSeconds": "单轮超时（秒）",
  "runtime.mirrorIntervalSeconds": "镜像同步间隔（秒）",
  "runtime.packageOpTimeoutSeconds": "包操作超时（秒）",
};

const DEEPSEEK_HARNESS_FIELD_LABELS: Record<string, string> = {
  "model.baseUrl": "网关 Base URL",
  "model.maxTokens": "最大输出 tokens",
  "model.wire": "模型 API 协议",
  "runtime.turnTimeoutSeconds": "单轮超时（秒）",
  "prompt.identity": "身份提示词",
  "prompt.soul": "人格提示词",
  "prompt.agents": "AGENTS 指令",
  "heartbeat.enabled": "启用自主检查",
  "mcp.servers": "MCP 服务器",
  skills: "启用的技能",
};

const PI_FIELD_HELP: Record<string, string> = {
  "model.baseUrl": "可选；留空跟随统一模型选择器解析的网关路由；非空必须是同源 http(s) 地址。",
  "model.wire": "openai-completions 或 openai-responses；写入 Pi models.json 的 provider api。",
  "model.maxTokens": "单次响应最大输出 tokens（默认 16384），写入 models.json。",
  "model.contextWindow": "覆盖模型目录的上下文窗口；0 清除覆盖，回到目录默认值。",
  "model.reasoning": "标记模型支持思考参数；网关/模型验证前保持默认 false。",
  "settings.defaultTools": "Pi 工具名列表，支持 +name / -name 语法；显式空数组 [] 会保留。",
  "settings.defaultThinkingLevel": "off / minimal / low / medium / high / xhigh / max。",
  "settings.compaction.enabled": "会话接近上下文上限时启用自动压缩。",
  "settings.compaction.reserveTokens": "压缩时为提示词与响应预留的 token 数（默认 16384）。",
  "settings.compaction.keepRecentTokens": "压缩后保留的最近上下文 token 数（默认 20000）。",
  "settings.retry.enabled": "启用模型请求重试（默认 true）。",
  "settings.retry.maxRetries": "最大重试次数（默认 3）。",
  "settings.retry.baseDelayMs": "重试基础退避毫秒数（默认 2000）。",
  "settings.retry.maxAgentDelayMs": "单个 Agent 重试的最大退避毫秒数（默认 60000）。",
  "settings.retry.provider.maxRetryDelayMs": "Provider 限流时允许的最大重试延迟（默认 60000）。",
  "settings.branchSummary.reserveTokens": "生成分支摘要时预留的 tokens（默认 16384）。",
  "settings.branchSummary.skipPrompt": "生成分支摘要时跳过确认提示（默认 false）。",
  "settings.codemode.mode": "Pi codemode 扩展运行模式：on=常规可用，only=仅 codemode 工具入口（默认 on）。",
  "settings.codemode.inlineBudget": "codemode 内联代码的 token 预算（默认 3000）。",
  "settings.enableSkillCommands": "允许 Pi 的 /skill 命令加载技能（默认 true）。",
  "settings.steeringMode": "插队消息处理模式：all=全部插队，one-at-a-time=逐条（默认 one-at-a-time）。",
  "settings.followUpMode": "后续消息处理模式：all=全部，one-at-a-time=逐条（默认 one-at-a-time）。",
  "mcp.servers": "name → {url, transport?} 映射；写入 Pi mcp.json，网关同源服务器注入 bearer 引用。",
  "runtime.maxRoomProcesses": "Pi bridge 允许的最大房间进程数（默认 16）。",
  "runtime.idleReapMinutes": "空闲房间进程回收分钟（默认 30）。",
  "runtime.turnTimeoutSeconds": "单轮任务超时秒数（默认 1800）。",
  "runtime.mirrorIntervalSeconds": "房间/会话镜像同步间隔秒数（默认 60）。",
  "runtime.packageOpTimeoutSeconds": "Pi 包 install/remove/update 操作超时（默认 600 秒）。",
};

const DEEPSEEK_HARNESS_FIELD_HELP: Record<string, string> = {
  "model.baseUrl": "DSH worker 的模型网关 Base URL（DEEPSEEK_BASE_URL）。",
  "model.maxTokens": "写入模型 LLM 的最大输出 tokens（AGENTTEAMS_MODEL_MAX_TOKENS）。",
  "model.wire": "openai-completions 或 openai-responses；写 adapter 的 DSH_MODEL_API。",
  "runtime.turnTimeoutSeconds": "单轮任务超时（默认 1800 秒，范围 60–86400）；bridge 在对应 env 存在时启用。",
  "prompt.identity": "角色身份提示词覆盖（adapter inlineConfig）。",
  "prompt.soul": "人格/风格提示词覆盖（adapter inlineConfig）。",
  "prompt.agents": "AGENTS 操作指令覆盖（adapter inlineConfig）。",
  "heartbeat.enabled": "启用/停用自主检查；controller health loop 读取 Worker 字段。",
  "mcp.servers": "name → {url, transport?} 映射；由 DSH adapter configured-mcp.js 注册。",
  skills: "启用的技能名单；由 DSH adapter prepare-skills.js 投影。",
};

const BY_RUNTIME: Record<string, Record<string, string>> = {
  openclaw: OPENCLAW,
  hermes: HERMES,
  "deepseek-harness": DEEPSEEK_HARNESS,
  pi: PI,
};

const FIELD_LABELS: Record<string, Record<string, string>> = {
  pi: PI_FIELD_LABELS,
  "deepseek-harness": DEEPSEEK_HARNESS_FIELD_LABELS,
};

const FIELD_HELP: Record<string, Record<string, string>> = {
  pi: PI_FIELD_HELP,
  "deepseek-harness": DEEPSEEK_HARNESS_FIELD_HELP,
};

/** face 标题：我们的词典优先（tr 化），其次上游 label，最后原 id。 */
export function labelFor(runtime: RuntimeName, faceId: string, fallback?: string): string {
  const table = BY_RUNTIME[runtime || ""] ?? {};
  const hit = table[faceId];
  if (hit) return translate(hit);
  return fallback && fallback.trim() ? fallback : faceId;
}

/** 字段标题：surface 的 label 优先（上游英文），否则 key 尾段。 */
export function fieldLabel(runtime: RuntimeName, key: string, fallback?: string): string {
  const hit = FIELD_LABELS[runtime || ""]?.[key];
  if (hit) return hit;
  if (fallback && fallback.trim()) return fallback;
  const tail = key.split(".").pop() ?? key;
  return tail.replace(/[_-]+/g, " ");
}

/** 字段说明：我们为 DSH/Pi 运行配置补充的中文帮助；surface 未带
 * description 时由面板作为 ⓘ tooltip 展示。 */
export function fieldHelp(runtime: RuntimeName, key: string): string | undefined {
  return FIELD_HELP[runtime || ""]?.[key];
}

/** 生效方式的中文标签（与 SchemaField 的徽标一致）。 */
export function applyModeLabel(applies: string): string {
  if (applies === "restart") return "需重启";
  if (applies === "next-turn") return "下一轮生效";
  if (applies === "hot") return "热生效";
  return applies;
}

/** 该运行时下某个生效方式的 honest 说明（证据只来自后端 surface 声明与
 * 对应 worker entrypoint/bridge 的实现路径）。未知运行时只陈述后端声明。 */
export function applyModeReason(runtime: RuntimeName, applies: string): string {
  const rt = (runtime || "").toLowerCase();
  if (rt === "pi") {
    if (applies === "restart") {
      return "Pi 运行限额仅在 bridge 启动时读取（maxRoomProcesses/idleReapMinutes/turnTimeout 等）；surface 声明为需重启，保存后需重启 Worker。模型/设置/MCP 已可下一轮生效。";
    }
    if (applies === "hot" || applies === "next-turn") {
      return "Pi bridge 刷新 runtime.yaml 后重渲染并回收 idle room 进程，下一轮生效；运行限额仍需重启。";
    }
  }
  if (rt === "deepseek-harness") {
    if (applies === "restart") {
      return "DSH 仅容器 env 绑定字段（model.maxTokens/wire、runtime.turnTimeoutSeconds）在启动时注入；surface 声明为需重启，保存后需重启 Worker。";
    }
    if (applies === "next-turn") {
      return "DSH bridge 每轮启动新的 dsh 进程并重读 runtime.yaml/适配器配置；下一轮生效，无需重启 Worker。";
    }
    if (applies === "hot") {
      return "后端 surface 声明为热生效（消费端每轮/实时读取）。";
    }
  }
  return `后端 surface 声明为${applyModeLabel(applies)}。`;
}
