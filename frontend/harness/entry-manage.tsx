/**
 * harness/entry-manage.tsx — P0-B item4 管理导航栏（9 域）浏览器验收入口。
 * 左栏 = L1 管理员视角（isAdmin=true，9 域全显，9 行）；
 * 右栏 = L2 视角（isAdmin=false，L1 域整行隐藏：CRD/人员/集群/知识库/模型，
 * 0.5.1-beta1.3，4 行）。
 * 断言（行数 9/4 + L1 域标签缺席）与截图见 scripts/ui-harness-nmh.mjs。
 */
import type * as ReactNS from "react";
const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;

import ManageRail from "../src/manage/ManageRail";
import { WbViewportProvider } from "../src/WbViewportContext";
import type { ManageSection } from "../src/manage/useManageNav";

function HarnessApp() {
  const [section, setSection] = React.useState<ManageSection>("knowledge");
  return (
    <div style={{ display: "flex", gap: 32, padding: 16, height: "100vh", overflow: "auto" }}>
      <WbViewportProvider value={{ width: 1200, height: 800, narrow: false }}>
        <div style={{ width: 230 }} data-harness="rail-admin">
          <div data-harness-label="admin-rail" style={{ fontSize: 12, opacity: 0.65, marginBottom: 8 }}>
            管理员视角（9 域）
          </div>
          <ManageRail section={section} onSelect={setSection} isAdmin />
        </div>
        <div style={{ width: 230 }} data-harness="rail-nonadmin">
          <div data-harness-label="nonadmin-rail" style={{ fontSize: 12, opacity: 0.65, marginBottom: 8 }}>
            L2 视角（L1 域整行隐藏，0.5.1-beta1.3）
          </div>
          <ManageRail section="knowledge" onSelect={() => {}} isAdmin={false} />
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

