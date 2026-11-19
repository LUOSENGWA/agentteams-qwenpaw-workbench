/**
 * harness/entry-wiz.tsx — P0-B item3 新建任务向导浏览器验收入口（离线 fixture）。
 * NewTaskWizard open=true：三步（项目/房间 → 需求描述 → 确认），
 * 既有项目列表走 fetch 桩 fixture（2 条）；步骤推进由
 * scripts/ui-harness-nmh.mjs 的驱动脚本点击完成。
 */
import type * as ReactNS from "react";
const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;

import { NewTaskWizard } from "../src/components/HomePageNewTask";
import { WbViewportProvider } from "../src/WbViewportContext";
import type { WorkbenchConfig } from "../src/api";

const TARGETS = [
  { key: "alpha-leader", label: "Alpha · Alice (Leader)", team: "Alpha", mxid: "@alice:hs" },
  { key: "beta-leader", label: "Beta · Bob (Leader)", team: "Beta", mxid: "@bob:hs" },
  { key: "ops-manager", label: "Ops Manager", mxid: "@mgr:hs", crossTeam: true },
];

const CONFIG = { matrix: { user_id: "@me:hs" } } as unknown as WorkbenchConfig;

function HarnessApp() {
  return (
    <div style={{ padding: 24 }}>
      <WbViewportProvider value={{ width: 1200, height: 800, narrow: false }}>
        <NewTaskWizard
          open
          targets={TARGETS}
          config={CONFIG}
          onDm={async () => {}}
          onOpenRoom={() => {}}
          onClose={() => {}}
        />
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

