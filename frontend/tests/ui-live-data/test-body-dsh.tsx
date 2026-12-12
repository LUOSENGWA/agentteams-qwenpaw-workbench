// test-body-dsh.tsx — DSH worker 面板崩溃复现（LIVE r182 行为：/chats = 400 + qwenpaw-only message）
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import WorkerChats from "../../src/components/WorkerChats";
import WorkerDetailPane from "../../src/manage/WorkerDetailPane";
import WorkerChatsModal from "../../src/manage/WorkerChatsModal";
import { WbViewportProvider } from "../../src/WbViewportContext";
import { DSH_LIVE_WORKER } from "./ui-setup";

let passed = 0;
let failed = 0;
const crashes: string[] = [];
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

process.on("unhandledRejection", (reason: unknown) => {
  console.log("UNHANDLED-REJECTION :: " + String((reason as Error)?.message || reason));
});
process.on("uncaughtException", (e: Error) => {
  console.log("UNCAUGHT :: " + String(e?.message || e));
});

(globalThis as Record<string, unknown>).addEventListener?.("error", ((e: ErrorEvent) => {
  crashes.push("global-error: " + String(e?.error?.message || e?.message || "unknown"));
}) as EventListener);

async function main(): Promise<void> {
  const worker = DSH_LIVE_WORKER as unknown as import("../../src/api").WorkerInfo;

  // ══ S-A：WorkerChats（worker 详情「会话」内容体）+ LIVE 400 ══
  {
    const c = document.createElement("div");
    document.body.appendChild(c);
    const root = createRoot(c);
    let threw = "";
    try {
      await act(async () => {
        root.render(React.createElement(WorkerChats, { workers: [worker], fixedWorker: "dsh-lab-lead", showKindTabs: true }));
      });
      await act(async () => { await sleep(300); });
    } catch (e) {
      threw = String((e as Error).message || e);
    }
    check("S-A WorkerChats 渲染无抛错", !threw, threw);
    const txt = c.textContent || "";
    check("S-A gate 展示 controller 原话", txt.includes("worker chats are only supported for qwenpaw workers"), txt.slice(0, 300));
    // antd Button 对两字 CJK 文案自动插空格（"重 试"）→ 归一空白再判。
    const norm = txt.replace(/\s+/g, "");
    check("S-A gate 有重试按钮", norm.includes("重试"), txt.slice(0, 300));
    check("S-A 无 React hooks 错误文本", !txt.includes("Rendered fewer hooks"));
    root.unmount();
    c.remove();
  }

  // ══ S-B：WorkerDetailPane（用户点 worker 的整页）+ LIVE 载荷 ══
  {
    const c = document.createElement("div");
    document.body.appendChild(c);
    const root = createRoot(c);
    let threw = "";
    try {
      await act(async () => {
        root.render(React.createElement(WorkerDetailPane, { worker, hasToken: true }));
      });
      await act(async () => { await sleep(400); });
    } catch (e) {
      threw = String((e as Error).message || e);
    }
    check("S-B WorkerDetailPane 渲染无抛错", !threw, threw.slice(0, 500));
    const txt = c.textContent || "";
    check("S-B 页面含 worker 名", txt.includes("dsh-lab-lead"));
    check("S-B 有 QwenPaw-only 提示（8面板矩阵 banner）", txt.includes("QwenPaw"), txt.slice(0, 400));
    // DSH：「会话」入口不再禁用——Controller /chats 仅支持 qwenpaw worker，但 DSH
    // 会话 = Matrix 房间历史（适配器按房间持久化）→ 入口启用并改开房间时间线弹窗。
    const chatBtn = c.querySelector("button[aria-label='会话']");
    check("S-B 「会话」卡启用（DSH = Matrix 房间会话）", chatBtn !== null && (chatBtn as HTMLButtonElement).disabled === false);
    check("S-B 「会话」卡说明文案", txt.includes("Matrix 房间会话"), txt.slice(0, 400));
    // 能力卡按 surface 过滤：DSH surface v3 只声明 model 面 → 无 MCP/工具/技能/频道卡。
    check("S-B 无 MCP 能力卡（surface 未声明）", !txt.includes("该运行时的 MCP 配置面"));
    check("S-B 有 DSH 审批模式卡（env 真控制面）", txt.includes("DSH 权限预设"));
    root.unmount();
    c.remove();
  }

  // ══ S-C：WorkerChatsModal（宽屏 Modal 形态）+ WbViewportProvider ══
  {
    const c = document.createElement("div");
    document.body.appendChild(c);
    const root = createRoot(c);
    let threw = "";
    try {
      await act(async () => {
        root.render(React.createElement(WbViewportProvider, { value: { width: 1280, height: 800, narrow: false } },
          React.createElement(WorkerChatsModal, { worker, open: true, onClose: () => {} })));
      });
      await act(async () => { await sleep(300); });
    } catch (e) {
      threw = String((e as Error).message || e);
    }
    check("S-C WorkerChatsModal 渲染无抛错", !threw, threw.slice(0, 500));
    const txt = (document.body.textContent || "");
    check("S-C modal 标题「会话」", txt.includes("会话") && txt.includes("dsh-lab-lead"));
    check("S-C modal 内 gate 提示", txt.includes("worker chats are only supported for qwenpaw workers"), txt.slice(0, 400));
    root.unmount();
    c.remove();
    // antd Modal destroy 动画 timer（rc-motion setTimeout）在 main 收尾后触发 =
    // act 外更新 → node 进程非零退出（纯 harness 拆除噪声，与产品行为无关）。
    // act 内等一拍吃掉 pending 更新 → 干净退出。
    await act(async () => { await sleep(120); });
  }

  console.log("EXITCODE-AT-RESULT = " + process.exitCode);
  console.log("=== DSH-CRASH-REPRO RESULT: passed=" + passed + " failed=" + failed + " globalCrashes=" + crashes.length + " ===");
  crashes.forEach((x) => console.log("GLOBAL-CRASH :: " + x));
  if (failed > 0 || crashes.length > 0) process.exitCode = 1;
  // antd Modal/message 的 rc-motion timer + jsdom pretendToBeVisual rAF 会让
  // 事件循环常驻 → node 进程不自然退出（runner 120s 超时强杀 = 假 RC=1）。
  // 断言已全出 → 显式退出。
  process.exit(process.exitCode ?? 0);
}

void main();