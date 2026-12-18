/**
 * harness/entry-external.tsx — #1681 Phase-1 管理面「外部 Agent」域（ExternalSection）
 * 浏览器验收入口。
 * 左栏 = L1 管理员视角（isAdmin=true，全页域渲染：绑定态横幅 + 名册 +
 * 创建表单 + 接入码面板）；右栏 = L2 视角（isAdmin=false，L1-only 域
 * 只渲染身份提示行）。
 * 断言与截图 = 临时 runner（state/r1-2/tmp/ui-harness-external.mjs，
 * QW2 容器内 playwright-core + /usr/bin/chromium）。
 */
import type * as ReactNS from "react";
const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;

import ExternalSection from "../src/manage/ExternalSection";
import { WbViewportProvider } from "../src/WbViewportContext";

function HarnessApp() {
  return (
    <div style={{ display: "flex", gap: 24, padding: 16, height: "100vh", overflow: "auto" }}>
      <WbViewportProvider value={{ width: 1440, height: 900, narrow: false }}>
        <div style={{ width: 920 }} data-harness="external-admin">
          <div data-harness-label="admin-external" style={{ fontSize: 12, opacity: 0.65, marginBottom: 8 }}>
            L1 admin perspective (ExternalSection full page)
          </div>
          <div style={{ height: "820px", overflow: "auto", border: "1px solid #ccc", borderRadius: 8 }}>
            <ExternalSection isAdmin={true} />
          </div>
        </div>
        <div style={{ width: 320 }} data-harness="external-nonadmin">
          <div data-harness-label="nonadmin-external" style={{ fontSize: 12, opacity: 0.65, marginBottom: 8 }}>
            L2 perspective (L1-only domain)
          </div>
          <div style={{ height: "820px", overflow: "auto", border: "1px solid #ccc", borderRadius: 8 }}>
            <ExternalSection isAdmin={false} />
          </div>
        </div>
      </WbViewportProvider>
    </div>
  );
}

const ReactDOM = (
  window as unknown as {
    ReactDOM: { createRoot: (el: Element) => { render: (n: ReactNS.ReactNode) => void } };
  }
).ReactDOM;
ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(<HarnessApp />);

