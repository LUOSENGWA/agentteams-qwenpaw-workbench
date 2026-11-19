/**
 * harness/entry-kb.tsx — P0-B KB 降级（硬约束）浏览器验收入口。
 * KnowledgeBase 挂载即探测：?probe=503 → 「未接线」小标签（indexer 未接，
 * 真实上游 503 upstream_unavailable 场景）；?probe=404 → 「未部署」标签；
 * ?probe=200 → 无标签（available）。全程禁错误弹窗（断言 pageerror=0）。
 */
import type * as ReactNS from "react";
const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;

import KnowledgeBase from "../src/components/KnowledgeBase";
import { WbViewportProvider } from "../src/WbViewportContext";

function HarnessApp() {
  return (
    <div style={{ height: "100vh", overflow: "auto" }}>
      <WbViewportProvider value={{ width: 1200, height: 800, narrow: false }}>
        <KnowledgeBase />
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

