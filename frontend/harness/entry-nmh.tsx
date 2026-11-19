/**
 * harness/entry-nmh.tsx — P0-B item1/2 浏览器验收入口（离线 fixture，不进 dist）。
 * A1 单题卡非终局（第 i/N 题 + 选项 + suggested 徽章）
 * A2 单题卡终局（phase=lock → 最后一题徽章）
 * A3 fail-closed（nmh 缺席 → 卡不渲染）
 * A4 lock 决议卡（locked_at + nodes + spec 四字段 + extras）
 * 断言与截图见 scripts/ui-harness-nmh.mjs。
 */
import type * as ReactNS from "react";
const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;

import { NmhQuestionCard } from "../src/components/NmhQuestionCard";
import { LockPlanCard } from "../src/components/LockPlanCard";
import { WbViewportProvider } from "../src/WbViewportContext";
import type { AttentionItem } from "../src/api";

const NOW = "2026-11-18T03:00:00Z";

function item(over: Partial<AttentionItem>): AttentionItem {
  return {
    task_id: "t-1001",
    task_title: "列表页分页优化",
    kind: "decision",
    question: "列表页分页采用哪种方案？",
    attempt: 1,
    requested_at: NOW,
    resolved: false,
    project_id: "p-77",
    ...over,
  };
}

const OPTS = [
  { id: "cache", label: "缓存首屏 30s" },
  { id: "plain", label: "直连查询（不缓存）" },
];

// A1：非终局（index 2/5）+ 选项 + suggested（仅徽章，绝不自动选中）。
const A1 = item({
  options: OPTS,
  suggested: "cache",
  expires_at: "2026-11-18T12:00:00Z",
  nmh: {
    kind: "nmh_question",
    node: "D2",
    index: 2,
    total: 5,
    phase: "explore",
    question: "列表页分页采用哪种方案？",
    options: OPTS,
    suggested: "cache",
    expires_at: "2026-11-18T12:00:00Z",
  },
});

// A2：终局（phase=lock，第 5/5 题）→ 「最后一题」徽章；无选项 → 自由文本面。
const A2 = item({
  task_id: "t-1002",
  question: "最终方案确认（lock）",
  nmh: {
    kind: "nmh_question",
    node: "D5",
    index: 5,
    total: 5,
    phase: "lock",
    question: "最终方案确认（lock）",
  },
});

// A3：nmh 缺席（旧形态记录）→ fail-closed，卡不渲染。
const A3 = item({ task_id: "t-1003", nmh: null });

// A4：lock 决议（nodes 三节点两答一悬 + spec 四字段 + extras 约束）。
const LOCK = {
  locked_at: "2026-11-18T02:41:07Z",
  nodes: [
    { id: "D1", status: "answered", answer: "缓存首屏 30s" },
    { id: "D2", status: "answered", answer: "直连查询（不缓存）" },
    { id: "D3", status: "pending" },
  ],
  spec_ref: {
    goal: "分页接口 P95 < 200ms",
    acceptance: ["P95 < 200ms", "缓存命中率 > 80%"],
    out_of_scope: ["列表组件重构"],
    decision_class: "reversible",
  },
  constraints: "缓存 TTL 不超过 60s",
};

function Box(props: { label: string; children: ReactNS.ReactNode }) {
  return (
    <section
      data-harness={props.label}
      style={{ border: "1px solid #d9d9d9", borderRadius: 8, padding: 12, minHeight: 90 }}
    >
      <div data-harness-label={props.label} style={{ fontSize: 12, opacity: 0.65, marginBottom: 8 }}>
        {props.label}
      </div>
      {props.children}
    </section>
  );
}

function HarnessApp() {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, padding: 16, height: "100vh", overflow: "auto" }}>
      <WbViewportProvider value={{ width: 1200, height: 800, narrow: false }}>
        <Box label="A1 单题卡（第 2/5 题，选项 + suggested 徽章）">
          <NmhQuestionCard item={A1} />
        </Box>
        <Box label="A2 单题卡（最后一题 phase=lock）">
          <NmhQuestionCard item={A2} />
        </Box>
        <Box label="A3 fail-closed（无 nmh 源 → 卡不渲染）">
          <div data-harness-a3>
            <NmhQuestionCard item={A3} />
          </div>
        </Box>
        <Box label="A4 lock 决议卡（nodes + spec 四字段 + extras）">
          <LockPlanCard lock={LOCK} />
        </Box>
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

