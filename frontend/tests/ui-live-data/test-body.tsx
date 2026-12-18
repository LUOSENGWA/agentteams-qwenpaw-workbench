// test-body.tsx — UI 级断言（jsdom DOM = 真实 React/antd 渲染 + r182 LIVE 载荷）
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import WorkerDshPluginsPanel from "../../src/components/WorkerDshPluginsPanel";
import WorkerPackagesPanel from "../../src/components/WorkerPackagesPanel";
import { fetchLog } from "./ui-setup";

let passed = 0;
let failed = 0;
function check(name: string, cond: boolean, detail?: string): void {
  if (cond) {
    passed++;
    console.log("PASS  " + name);
  } else {
    failed++;
    console.log("FAIL  " + name + (detail ? "  ::  " + detail : ""));
  }
}
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

async function main(): Promise<void> {
  // ══ 场景 1：DSH 面板 + LIVE 库存（dsh-lab-lead 真实载荷）══
  const c1 = document.createElement("div");
  document.body.appendChild(c1);
  const root1 = createRoot(c1);
  await act(async () => {
    root1.render(React.createElement(WorkerDshPluginsPanel, { worker: { name: "dsh-lab-lead" }, sheet: true }));
  });
  await act(async () => { await sleep(150); });
  let t1 = c1.textContent || "";
  // sheet 模式不渲染段标题（WorkerCollapseCard L95 = 设计：抽屉外壳已有标题）——卡片模式实例断言标题。
  const c1b = document.createElement("div");
  document.body.appendChild(c1b);
  const root1b = createRoot(c1b);
  await act(async () => {
    root1b.render(React.createElement(WorkerDshPluginsPanel, { worker: { name: "dsh-lab-lead" } }));
  });
  await act(async () => { await sleep(100); });
  check("S1 卡片模式标题渲染", (c1b.textContent || "").includes("Worker 插件（DSH）"));
  root1b.unmount();
  c1b.remove();
  const btnText = (el: Element): string => (el.textContent || "").replace(/\s+/g, "");
  check("S1 插件行名称", t1.includes("agentteams-teamharness-dsh"));
  check("S1 source spec 原文", t1.includes("file:/tmp/adapter-pack/agentteams-teamharness-dsh-0.0.0.tgz"));
  check("S1 激活 Tag", t1.includes("已激活"));
  check("S1 头部计数（共 1 个·激活 1 个）", t1.includes("共 1 个 · 激活 1 个"), t1.slice(0, 300));
  check("S1 激活 bundles 行", t1.includes("激活 bundles") && t1.includes("@deepseek-ai/dsh-headless"));
  check("S1 cordis.patch.yml 折叠", t1.includes("cordis.patch.yml"));
  check("S1 移除按钮", Array.from(c1.querySelectorAll("button")).some((b) => btnText(b) === "移除"));
  check("S1 spec 输入框", !!c1.querySelector("input"));

  // ══ 场景 2：安装流程 → 二次确认 Modal → 真实失败任务回执（LIVE failed task）══
  const input = c1.querySelector("input") as HTMLInputElement | null;
  // 直接调用 React 注册的 onChange prop（fiber __reactProps$ 键 = React 事件分发
  // 自身调用的同一处理器）——jsdom 合成 input 事件在 React18 根监听器下不可靠。
  await act(async () => {
    if (input) {
      const fk = Object.keys(input).find((k) => k.startsWith("__reactProps$"));
      const props = fk ? (input as unknown as Record<string, unknown>)[fk] as Record<string, unknown> | undefined : undefined;
      (props?.onChange as ((e: unknown) => void) | undefined)?.({ target: { value: "left-pad@1.3.0" } });
    }
  });
  await act(async () => { await sleep(50); });
  const installBtn = Array.from(c1.querySelectorAll("button")).find(
    (b) => btnText(b) === "安装",
  ) as HTMLButtonElement | undefined;
  check("S2 安装按钮存在且可用", !!installBtn && !installBtn.disabled);
  await act(async () => { installBtn?.click(); });
  await act(async () => { await sleep(400); });
  const modalShown = (document.body.textContent || "").includes("安装 DSH 插件？");
  check("S2 二次确认 Modal 弹出", modalShown);
  const okBtn = Array.from(document.querySelectorAll("button")).find(
    (b) => btnText(b) === "安装" && (b.closest(".ant-modal") || b.closest(".ant-modal-confirm")),
  ) as HTMLButtonElement | undefined;
  check("S2 Modal OK 按钮", !!okBtn);
  await act(async () => { okBtn?.click(); });
  await act(async () => { await sleep(400); });
  await act(async () => { await sleep(400); });
  const t2 = c1.textContent || "";
  check("S2 失败回执 Alert", t2.includes("操作失败（exitCode=1）"), t2.slice(-500));
  // 面板设计只展示 output 尾 240 字符（L131 slice(-240)）——断言尾段真实内容。
  check("S2 真实 pnpm 错误尾渲染（store-dir）", t2.includes("store-dir"));
  check("S2 stderr 尾渲染", t2.includes("dsh: pnpm failed in profile directory"));
  root1.unmount();
  c1.remove();

  // ══ 场景 3：诚实降级（controller_too_old）══
  const c3 = document.createElement("div");
  document.body.appendChild(c3);
  const root3 = createRoot(c3);
  await act(async () => {
    root3.render(React.createElement(WorkerDshPluginsPanel, { worker: { name: "dsh-old-worker" }, sheet: true }));
  });
  await act(async () => { await sleep(150); });
  const t3 = c3.textContent || "";
  check("S3 降级提示行", t3.includes("当前 controller 未提供 DSH 插件端点"), t3.slice(0, 300));
  check("S3 降级不渲染安装行", !c3.querySelector("input"));
  root3.unmount();
  c3.remove();

  // ══ 场景 4：Pi 包面板 + LIVE 库存（pi-lab-w1 真实载荷）══
  const c4 = document.createElement("div");
  document.body.appendChild(c4);
  const root4 = createRoot(c4);
  await act(async () => {
    root4.render(React.createElement(WorkerPackagesPanel, { worker: { name: "pi-lab-w1" }, sheet: true }));
  });
  await act(async () => { await sleep(150); });
  const t4 = c4.textContent || "";
  check("S4 Pi 包行渲染", t4.includes("agentteams-teamharness-pi"), t4.slice(0, 400));
  check("S4 baked-in origin Tag（镜像内置）", t4.includes("镜像内置"));
  check("S4 source 路径", t4.includes("extensions/teamharness-pi"));
  root4.unmount();
  c4.remove();

  console.log("");
  console.log("fetch 路由日志: " + JSON.stringify(fetchLog, null, 0).slice(0, 600));
  console.log("RESULT: " + passed + " passed, " + failed + " failed");
  process.exit(failed > 0 ? 1 : 0);
}

// win0 = jsdom window（供 HTMLInputElement.prototype 等）。
import setupDefault from "./ui-setup";
const win0 = setupDefault.win;

void main();