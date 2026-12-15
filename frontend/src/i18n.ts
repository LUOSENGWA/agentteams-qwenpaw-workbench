import type * as ReactNS from "react";
import { adminDict } from "./i18n/domains/admin.ts";
import { attentionDict } from "./i18n/domains/attention.ts";
import { chatDict } from "./i18n/domains/chat.ts";
import { credsDict } from "./i18n/domains/creds.ts";
import { generalDict } from "./i18n/domains/general.ts";
import { kbDict } from "./i18n/domains/kb.ts";
import { manageDict } from "./i18n/domains/manage.ts";
import { millforgeDict } from "./i18n/domains/millforge.ts";
import { settingsDict } from "./i18n/domains/settings.ts";
import { teamDict } from "./i18n/domains/team.ts";
import { upgradeDict } from "./i18n/domains/upgrade.ts";
import { workerDict } from "./i18n/domains/worker.ts";
import { workflowDict } from "./i18n/domains/workflow.ts";
import { kanbanDict } from "./i18n/domains/kanban.ts";
import { runtimeConfigDict } from "./i18n/domains/runtimeConfig.ts";
import { missingDict } from "./i18n/domains/missing.ts";

/** 宿主实例（延迟读，函数调用点求值）：i18n 的 import 时机可能早于宿主注入
 * 与测试 window shim（chat-run-blocks SSR 测试 beforeAll 才建 window）——
 * 顶层求值 window 会让 api 层 import 本模块的 node 测试直接 ReferenceError。 */
function getHost() {
  return typeof window !== "undefined" ? window.QwenPaw.host : undefined;
}

/** 双语字典。key 用中文原文（zh 为源语言），en 为英文对照。
 * 由 i18n/domains/* 域字典合并（基线 1616 键 + 千锻域）。
 * 个别英文词键（Temperature/Phase 等）携带 zh 字段：zh 模式下 tr 回中。 */
const DICT: Record<string, { en: string; zh?: string }> = {
  ...adminDict,
  ...attentionDict,
  ...chatDict,
  ...credsDict,
  ...generalDict,
  ...kbDict,
  ...manageDict,
  ...millforgeDict,
  ...settingsDict,
  ...teamDict,
  ...upgradeDict,
  ...workerDict,
  ...workflowDict,
  ...kanbanDict,
  ...runtimeConfigDict,
  ...missingDict,
};


type Lang = "zh" | "en";

/** beta9.34：useLang() 每次 render pass 写入的语言镜像。
 * 宿主 useLocale() 是 React hook——render pass 外直接调用会抛 React #321
 * （Invalid hook call）；translate() 在事件回调等非 render 上下文调用，
 * 旧版 try/catch 吞掉该异常后恒回退 zh → EN 页面所有走模块级 translate()
 * 的路径（如房间加入失败提示）渲染出中文源文本。镜像零 hook 调用。 */
let lastLang: Lang = "zh";

export function useLang(): Lang {
  let locale = "";
  try {
    const h = getHost();
    if (h && typeof h.useLocale === "function") {
      locale = String(h.useLocale() || "");
    }
  } catch {
    locale = "";
  }
  const l: Lang =
    locale && !locale.toLowerCase().startsWith("zh") ? "en" : "zh";
  lastLang = l;
  return l;
}

/** 翻译函数（hooks 版）。t("发送") → "Send"（en 模式）。
 * 必须记忆化（useMemo）——原实现每次 render 返回新函数，
 * 组件里 `useCallback(fn, [tr])` + `useEffect([...load])` 会无限循环
 * fetch（用户报告：技能中心「一直刷 worker 名字」= 该循环 + 目录接口
 * 404 每轮重复；全库仅 SkillCenter 踩中此模式）。
 */
export function useT(): (text: string, vars?: Record<string, string | number>) => string {
  const lang = useLang();
  const h = getHost();
  // 无宿主（node 环境 / SSR 兜底）：返回与 translate 同语义的一次求值函数。
  if (!h)
    return (text: string, vars?: Record<string, string | number>) =>
      translate(text, vars);
  // 宿主 React 实例（blob-URL 执行环境禁裸 import——历史事故教训）。
  return h.React.useMemo(
    () =>
      (text: string, vars?: Record<string, string | number>) => {
        let out = text;
        if (lang === "en" && DICT[text]) {
          out = DICT[text].en;
        } else if (lang === "zh" && DICT[text]?.zh) {
          out = DICT[text].zh;
        }
        if (vars) {
          for (const [k, v] of Object.entries(vars)) {
            out = out.split(`{${k}}`).join(String(v));
          }
        }
        return out;
      },
    [lang],
  );
}

/** 非 hook 翻译入口（模块级注册场景：路由 label / 侧栏菜单 / 系统通知等
 * 无 React hook 的模块顶层代码）。读宿主当前 locale（host.useLocale()）一次求值，
 * 与 useT 同一 DICT/语义（en 缺省回退中文，zh 专名回 zh 字段）。
 * 已知限制：宿主菜单/路由没有 locale 变更事件——切换语言后已注册的字符串
 * 需页面重载才更新（与 audit §8 建议口径一致）。 */
/** Non-hook lang reader (reads the lastLang mirror written during useLang's render pass;
 * used for locale-aware formatting in module-level / non-hook contexts). */
export function getLang(): Lang {
  return lastLang;
}

export function translate(
  text: string,
  vars?: Record<string, string | number>,
): string {
  // beta9.34：读 useLang() 在 render pass 写入的镜像（宿主 useLocale() 是
  // React hook，render pass 外直接调用抛 #321，旧版 catch 后恒回退 zh）。
  const lang: Lang = lastLang;
  let out = text;
  if (lang === "en" && DICT[text]) out = DICT[text].en;
  else if (lang === "zh" && DICT[text]?.zh) out = DICT[text].zh;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      out = out.split(`{${k}}`).join(String(v));
    }
  }
  return out;
}

export type { ReactNS };
