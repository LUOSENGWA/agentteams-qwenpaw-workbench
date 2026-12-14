/** 共享工具（无 DOM 依赖的纯函数）。 */

/** 聊天时间格式化：0/空 → ""，今天 → HH:mm，跨天 → MM-DD HH:mm（本地时间）。
 * 聊天 tab 房间列表「最后消息时间」列。
 * 单位自动归一（联合回归 OBS-1 = 缺陷）：qwenpaw console inbox 事件
 * created_at = Unix 秒（浮点），Matrix last_ts/origin_server_ts = 毫秒；
 * 1e12（≈2001-09-09）以下按毫秒是不合理日期，必为秒 → ×1000。
 * 旧版把秒当毫秒 → host notifications 渲染成 1970-01-21「01-21 19:49」。 */
export function formatChatTime(ts?: number): string {
  if (!ts) return "";
  const ms = ts < 1e12 ? ts * 1000 : ts;
  const d = new Date(ms);
  const now = new Date();
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  if (sameDay) return `${hh}:${mm}`;
  return `${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")} ${hh}:${mm}`;
}

/** 时刻（B-1 收敛）：逐字等价 new Date(ms).toLocaleTimeString(locale)。
 * locale 省略 → 默认 locale，与原裸 toLocaleTimeString() 调用同输出。 */
export function formatTimeOfDay(ms: number, locale?: string): string {
  return new Date(ms).toLocaleTimeString(locale);
}

/** 完整日期+时间（B-1 收敛）：逐字等价 new Date(ms).toLocaleString(locale)。 */
export function formatDateTime(ms: number, locale?: string): string {
  return new Date(ms).toLocaleString(locale);
}

/** 时刻不带 AM/PM（B-1 收敛）：逐字等价 toLocaleTimeString("zh-CN", { hour12: false })。 */
export function formatTimeOfDayNo12(ms: number): string {
  return new Date(ms).toLocaleTimeString("zh-CN", { hour12: false });
}

/** 短日期（B-1 收敛）：逐字等价 toLocaleDateString("zh-CN", { month: "2-digit", day: "2-digit" })。 */
export function formatDateShort(ms: number): string {
  return new Date(ms).toLocaleDateString("zh-CN", {
    month: "2-digit",
    day: "2-digit",
  });
}

/** 短时刻（B-1 收敛）：逐字等价 toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" })。 */
export function formatTimeShort(ms: number): string {
  return new Date(ms).toLocaleTimeString("zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** 文件大小 humanize：0/空/非数值 → ""，<1KB → B，<1MB → KB，否则 MB（无空格形态）。 */
export function formatSize(bytes?: unknown): string {
  const n = Number(bytes || 0);
  if (!n) return "";
  if (n < 1024) return `${n}B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)}KB`;
  return `${(n / 1024 / 1024).toFixed(1)}MB`;
}

/** （F3：工具开关成功横幅与终态不一致——旧版只按
 * field 分支不看 value，关工具仍显示「已启用」）：工具开关成功文案
 * 四分支纯函数（smoke 可测，scripts/toolToggle.smoke.mjs）——横幅
 * 必须与开关终态（enabled/asyncExecution × true/false）严格一致。 */
export function toolToggleMessage(
  tr: (key: string, vars?: Record<string, string>) => string,
  field: "enabled" | "asyncExecution",
  tool: string,
  enabled: boolean,
): string {
  if (field === "enabled") {
    return tr(enabled ? "{w} 已启用" : "{w} 已停用", { w: tool });
  }
  return tr(
    enabled ? "{w} 异步执行已启用" : "{w} 异步执行已停用",
    { w: tool },
  );
}

/** 复制到剪贴板（五处重复片段收敛）：clipboard 不可用 → 直接 onResult(false)，
 * 不静默吞掉。成败 toast 由调用点传入（各点文案/级别原样保留，i18n 零新条目）——
 * tr 只有 i18n hooks（useT）可达，util 纯模块不复制 DICT 查找逻辑。 */
export function copyText(x: string, onResult: (ok: boolean) => void): void {
  // typeof 守卫（与真值判断语义一致）：TS 5.9 对「函数引用真值判断 + 分支内
  // 普通函数调用」误报 TS2774，真值写法在分支体含函数调用时不可用。
  if (typeof navigator.clipboard?.writeText === "function") {
    navigator.clipboard.writeText(x).then(
      () => onResult(true),
      () => onResult(false),
    );
  } else {
    onResult(false);
  }
}

/** D8（beta9.13）：Inbox 正文人性化（渲染层修复；写入侧已由
 * sync_watcher._is_agent_mechanism 根治不再产新垃圾）：
 * ① agent 工具调用转录块（🔧 **tool** ```json``` 形态）→ 紧凑
 * 标记「🔧 工具调用：toolname」；② 无闭合围栏的转录残段（截断
 * body）→ 截到标记前保留前文；③ 纯裸 JSON 正文 → 提取人面字段
 * （message/text/body/title）；④（.275）Worker tool-guard 审批消息
 * （🛡️ **Approval Required** 固定模板：Tool/Severity/Findings 项目符号
 * + Risk Details + Parameters ```json``` 块）→ 紧凑单行
 * 「🛡️ 审批请求：Tool · Severity — 首条风险发现」。渲染层修复先例
 * = D8（beta9.13）①②③；④同源：审批卡此前裸渲染 {a.body}，
 * 用户可见字面 `**` 星号与 ``` 围栏（Inbox L517）。 */
export function humanizeInboxBody(body: string): string {
  if (!body) return "";
  let b = String(body);
  // ④ .275：审批消息模板紧凑化（gate = 🛡️ 标记 + Approval Required；
  // 宿主通知事件 body 带「sender：」前缀（「manager：🛡️ **Approval Required**…」）
  // ⇒ startsWith 不命中 = 原始缺陷，改 includes；旧版「⏳ Waiting for
  // approval」形态不命中 = 原样保留）。
  if (b.includes("🛡️") && b.includes("Approval Required")) {
    const tool = /•\s*\*\*Tool\*\*:\s*`([^`\n]+)`/.exec(b)?.[1]
      ?? /•\s*\*\*Tool\*\*:\s*([^\n]+)/.exec(b)?.[1]?.trim()
      ?? "";
    const sev = /•\s*\*\*Severity\*\*:\s*([^\n]+)/.exec(b)?.[1]?.trim() ?? "";
    const risk = /-\s*\[[A-Z]+\]\s*([^\n]+)/.exec(b)?.[1]?.trim() ?? "";
    const parts = [tool, sev].filter(Boolean).join(" · ");
    b = "🛡️ 审批请求" + (parts ? "：" + parts : "") +
      (risk ? " — " + risk : "");
    return b;
  }
  b = b.replace(
    /🔧\s*\*\*([^*]+)\*\*\s*```[\s\S]*?```/g,
    "🔧 工具调用：$1",
  );
  const i = b.indexOf("🔧 **");
  if (i >= 0) {
    const tail = b.slice(i);
    const fenceIdx = tail.indexOf("```");
    // 有开围栏但无闭合围栏（截断残段）→ 保留标记前部分
    if (fenceIdx >= 0 && tail.indexOf("```", fenceIdx + 3) < 0) {
      const head = b.slice(0, i).trim();
      b = head ? head + " …" : "🔧 工具调用转录";
    }
  }
  const t = b.trim();
  if (t.startsWith("{") || t.startsWith("[")) {
    try {
      const o: unknown = JSON.parse(t);
      if (o && typeof o === "object") {
        const rec = o as Record<string, unknown>;
        const inner = rec.message ?? rec.text ?? rec.body ?? rec.title;
        if (typeof inner === "string" && inner.trim()) return inner.trim();
      }
    } catch {
      /* 非 JSON → 原样 */
    }
  }
  return b;
}

// 审批 severity → 颜色（单源，P1-6 色值漂移收敛）：CRITICAL/HIGH = antd error
// 红 #f5222d（antd 5 error），MEDIUM = 橙，LOW = 绿。此前 SEV_COLOR 在
// NotificationCenter / ApprovalCard 各持一份、HomePage 又内联 #ff4d4f 漂移 →
// 统一到此。未知 severity 的回退色由调用方定（sevColor 第二参，默认橙 #fa8c16）。
const SEV_COLOR: Record<string, string> = {
  CRITICAL: "#f5222d",
  HIGH: "#f5222d",
  MEDIUM: "#fa8c16",
  LOW: "#52c41a",
};
export function sevColor(sev: string, fallback = "#fa8c16"): string {
  return SEV_COLOR[String(sev || "").toUpperCase()] || fallback;
}
