// DSH native runtime settings shown in the structured "Plugins & features"
// section. Model/provider selection stays with the shared Worker model picker
// (agent-default-model, session-title-llm). DSH's own advanced model backend
// entries (llm-deepseek, llm-pi-ai) are grouped here; API-key/account entries
// remain env/gateway-only and are never rendered as a credential form. Every
// other entry stays reachable through "Native entries (all)".

export interface DshFieldMeta {
  /** i18n key (zh) for the field label. */
  label?: string;
  /** i18n key (zh) for a short help line. */
  help?: string;
}

export interface DshFeatureEntryMeta {
  id: string;
  /** i18n key (zh) for the card title. */
  title: string;
  /** i18n key (zh) for the card help. */
  help: string;
  /** Fields shown inline first; remaining schema fields go under "Advanced fields". */
  primary?: string[];
  fields?: Record<string, DshFieldMeta>;
}

export interface DshFeatureGroupMeta {
  /** i18n key (zh) for the group heading. */
  title: string;
  /** i18n key (zh) for the group help. */
  help: string;
  entries: DshFeatureEntryMeta[];
}

export const DSH_FEATURE_GROUPS: DshFeatureGroupMeta[] = [
  {
    title: "Agent 循环",
    help: "控制单轮内工具调用的并发与调度。",
    entries: [
      {
        id: "agent-loop",
        title: "工具调用并发",
        help: "控制单轮内并行工具调用上限（DSH agent-loop）。",
        primary: ["maxParallelToolCalls"],
        fields: {
          maxParallelToolCalls: {
            label: "并行工具调用上限",
            help: "单轮内同时执行的工具调用数上限（默认 10）。",
          },
        },
      },
    ],
  },
  {
    title: "Agent 团队",
    help: "DSH 团队任务插件的默认行为。",
    entries: [
      {
        id: "agent-team",
        title: "团队任务开关",
        help: "DSH 团队任务插件的默认开关与任务上限。",
        primary: ["defaultEnabled", "maxTasks"],
        fields: {
          defaultEnabled: {
            label: "默认启用",
            help: "未显式配置时是否启用团队任务插件。",
          },
          maxTasks: {
            label: "最大任务数",
            help: "同时跟踪的团队任务上限（默认 256）。",
          },
        },
      },
    ],
  },
  {
    title: "子代理",
    help: "限制嵌套子代理的并发数与深度。",
    entries: [
      {
        id: "subagent",
        title: "子代理上限",
        help: "子代理并发上限与嵌套深度。",
        primary: ["maxActiveSubagents", "maxDepth"],
        fields: {
          maxActiveSubagents: {
            label: "并发子代理上限",
            help: "同时运行的子代理数量上限（默认 8）。",
          },
          maxDepth: {
            label: "最大嵌套深度",
            help: "子代理继续创建子代理的最大层数（默认 1）。",
          },
        },
      },
    ],
  },
  {
    title: "Shell",
    help: "Bash 命令的工作目录、超时与输出上限。",
    entries: [
      {
        id: "bash-sandbox",
        title: "Bash 沙箱",
        help: "Bash 命令的目录、超时和输出/溢出上限。",
        primary: [
          "cwd",
          "timeoutMs",
          "maxTimeoutMs",
          "maxOutputBytes",
          "maxSpillBytes",
          "graceMs",
        ],
        fields: {
          cwd: {
            label: "工作目录",
            help: "Bash 命令的默认工作目录；留空使用运行时默认值。",
          },
          graceMs: {
            label: "退出宽限（毫秒）",
            help: "超时后允许命令退出的时间（默认 3000）。",
          },
          timeoutMs: {
            label: "默认超时（毫秒）",
            help: "单条命令的默认超时（默认 120000）。",
          },
          maxTimeoutMs: {
            label: "最大超时（毫秒）",
            help: "命令可请求的超时上限（默认 600000）。",
          },
          maxOutputBytes: {
            label: "内联输出上限（字节）",
            help: "超过后输出截断/溢写（默认 64000）。",
          },
          maxSpillBytes: {
            label: "溢写上限（字节）",
            help: "溢出到文件的最大体积（默认 67108864）。",
          },
        },
      },
    ],
  },
  {
    title: "Web 搜索与抓取",
    help: "Web 搜索 / 抓取使用的 provider 与 HTTP 限制。",
    entries: [
      {
        id: "web",
        title: "Web Provider",
        help: "选择用于搜索与抓取的 provider 插件条目。",
        primary: ["fetchProvider", "searchProvider"],
        fields: {
          fetchProvider: {
            label: "抓取 Provider",
            help: "用于 web fetch 的 provider 插件 id（例如 web-fetch-http）。",
          },
          searchProvider: {
            label: "搜索 Provider",
            help: "用于 web search 的 provider 插件 id（例如 web-search-deepseek）。",
          },
        },
      },
      {
        id: "web-fetch-http",
        title: "HTTP 抓取",
        help: "HTTP 抓取的正文、响应大小、重定向与超时限制。",
        primary: [
          "timeoutMs",
          "maxRedirects",
          "maxResponseBytes",
          "maxBodyChars",
          "userAgent",
        ],
        fields: {
          maxBodyChars: {
            label: "正文最大字符数",
            help: "抓取正文的最大字符数（默认 100000）。",
          },
          maxRedirects: {
            label: "最大重定向次数",
            help: "跟随重定向的最大次数（默认 5）。",
          },
          maxResponseBytes: {
            label: "响应最大字节数",
            help: "单次响应的最大字节数（默认 5000000）。",
          },
          timeoutMs: {
            label: "抓取超时（毫秒）",
            help: "单次 HTTP 抓取超时（默认 30000）。",
          },
          userAgent: {
            label: "User-Agent",
            help: "抓取请求使用的 User-Agent。",
          },
        },
      },
    ],
  },
  {
    title: "上下文压缩",
    help: "会话过长时的自动压缩与摘要模型设置。",
    entries: [
      {
        id: "compaction-basic",
        title: "自动压缩",
        help: "会话接近上下文上限时自动压缩，并可指定摘要模型。",
        primary: [
          "auto",
          "thresholdRatio",
          "retainRatio",
          "maxTokens",
          "summarizationModel",
          "summarizationProvider",
        ],
        fields: {
          auto: {
            label: "自动压缩",
            help: "接近上下文上限时自动压缩（未设置使用 DSH 默认）。",
          },
          thresholdRatio: {
            label: "触发阈值比例",
            help: "上下文占用达到该比例时触发压缩（0–1）。",
          },
          retainRatio: {
            label: "保留比例",
            help: "压缩后保留的上下文比例（0–1）。",
          },
          maxTokens: {
            label: "压缩上限（tokens）",
            help: "压缩目标上限（token 数）。",
          },
          retainTokens: {
            label: "保留 tokens",
            help: "压缩后保留的最小 token 数。",
          },
          headroomTokens: {
            label: "预留 tokens",
            help: "为提示词与响应预留的 token 空间。",
          },
          maxOverflowRetries: {
            label: "溢出重试上限",
            help: "超过上下文上限时的最大重试次数。",
          },
          compactionRetries: {
            label: "压缩重试上限",
            help: "压缩失败时的最大重试次数。",
          },
          summarizationModel: {
            label: "摘要模型",
            help: "用于生成摘要的模型名；留空使用默认模型。",
          },
          summarizationProvider: {
            label: "摘要 Provider",
            help: "摘要模型所属的 Provider；留空使用默认 Provider。",
          },
          modelPolicies: {
            label: "按模型策略",
            help: "按模型覆盖压缩参数（JSON 数组）。",
          },
        },
      },
    ],
  },
  {
    title: "系统提示词",
    help: "系统提示词的组成与附加文本。",
    entries: [
      {
        id: "system-prompt",
        title: "提示词组成",
        help: "是否携带 Harness 身份 / 运行时上下文，以及附加的前后缀。",
        primary: [
          "includeHarnessIdentity",
          "includeRuntimeContext",
          "personaPrefix",
          "personaSuffix",
          "toolOrder",
        ],
        fields: {
          includeHarnessIdentity: {
            label: "包含 Harness 身份",
            help: "在系统提示词中写入 harness 身份。",
          },
          includeRuntimeContext: {
            label: "包含运行上下文",
            help: "在系统提示词中写入运行时上下文。",
          },
          personaPrefix: {
            label: "人设前缀",
            help: "追加在系统提示词开头的人设文本。",
          },
          personaSuffix: {
            label: "人设后缀",
            help: "追加在系统提示词末尾的人设文本。",
          },
          toolOrder: {
            label: "工具顺序",
            help: "系统提示词中工具列表的排序（JSON 字符串数组）。",
          },
        },
      },
    ],
  },

  {
    title: "DSH 原生模型（高级）",
    help: "模型/Provider 默认由 Worker「模型配置」选择；这里提供 DSH 原生后端条目的 baseURL、模型表、推理/重试与 Pi provider 表。API key 仍由网关/环境注入，不在动态表单回显。",
    entries: [
      {
        id: "llm-deepseek",
        title: "DeepSeek 模型后端",
        help: "DSH 原生 llm-deepseek 的 baseURL、模型表、推理与重试设置；模型/Provider 仍由 Worker「模型配置」选择。",
        primary: [
          "baseURL",
          "models",
          "maxTokens",
          "reasoningEffort",
          "retryPolicy",
          "defaultContextWindow",
          "streamIdleTimeoutMs",
        ],
        fields: {
          baseURL: {
            label: "Base URL",
            help: "DSH 调用模型网关的 baseURL；留空使用运行时默认值。",
          },
          models: {
            label: "模型表",
            help: "DSH 原生模型表（按后端 schema 填写 JS 值）。",
          },
          reasoningEffort: {
            label: "推理强度",
            help: "推理强度（如 low/medium/high）；留空使用运行时默认。",
          },
          retryPolicy: {
            label: "重试策略",
            help: "DSH 原生重试策略对象；留空使用运行时默认。",
          },
          defaultContextWindow: {
            label: "默认上下文窗口",
            help: "未命中模型表时的默认上下文窗口（token）。",
          },
          streamIdleTimeoutMs: {
            label: "流空闲超时（毫秒）",
            help: "流式响应空闲超时，0 表示禁用。",
          },
        },
      },
      {
        id: "llm-pi-ai",
        title: "Pi AI provider 表",
        help: "DSH 原生 llm-pi-ai providers；API key 由环境/网关注入，不在表单内保存。",
        primary: ["providers"],
        fields: {
          providers: {
            label: "Pi providers（JSON）",
            help: "Pi AI provider 定义表（JSON object）；API key 请走环境变量/网关。",
          },
        },
      },
    ],
  },
];

export function dshFeatureEntryMeta(
  id: string,
): DshFeatureEntryMeta | undefined {
  for (const group of DSH_FEATURE_GROUPS) {
    for (const entry of group.entries) {
      if (entry.id === id) return entry;
    }
  }
  return undefined;
}

export function dshFeatureFieldMeta(
  entryId: string,
  field: string,
): DshFieldMeta | undefined {
  return dshFeatureEntryMeta(entryId)?.fields?.[field];
}
