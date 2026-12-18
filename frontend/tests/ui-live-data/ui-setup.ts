// ui-setup.ts — jsdom 全局 + window.QwenPaw.host mock + host.fetch 路由
// （UI 级组件测试专用通道；不属于 vitest-gate 通道）。
// 载荷 = r182 LIVE 数据（2026-12-11 ≈15:2xZ 从 controller REST 原样抓取），
// available 字段 = workbench 后端 wrapper 注入形态（controller 原始响应不带）。
import { JSDOM } from "jsdom";
import * as React from "react";
import * as antdNs from "antd";

const dom = new JSDOM(
  '<!doctype html><html><head><meta charset="utf-8"></head><body><div id="root"></div></body></html>',
  { url: "http://localhost/", pretendToBeVisual: true },
);
const win = dom.window;
const g = globalThis as Record<string, unknown>;

// jsdom window 挂到 globalThis（React/antd 在 node 下经全局 document/window 工作）。
g.window = win;
g.document = win.document;
Object.defineProperty(globalThis, "navigator", { value: win.navigator, configurable: true });
const copyNames = [
  "HTMLElement", "HTMLInputElement", "HTMLTextAreaElement", "HTMLButtonElement",
  "Element", "Node", "Event", "CustomEvent", "KeyboardEvent", "MouseEvent", "InputEvent",
  "getComputedStyle", "localStorage", "sessionStorage", "MutationObserver",
  "ShadowRoot", "DocumentFragment", "HTMLDocument", "Text", "Comment", "DocumentType", "Range", "DOMParser", "XMLSerializer",
  "SVGElement", "SVGSVGElement", "HTMLIFrameElement", "HTMLAnchorElement", "HTMLImageElement",
  "requestAnimationFrame", "cancelAnimationFrame", "CSS", "FileReader", "Blob", "URL",
];
for (const n of copyNames) {
  if (win[n as keyof Window] !== undefined) g[n] = win[n as keyof Window];
}
// jsdom getComputedStyle 的第二参数（pseudoElt）未实现——安全包装（antd 滚动条测量会传）。
const rawGetCS = win.getComputedStyle.bind(win);
const safeGetCS = (elt: Element, pseudo?: string | null): CSSStyleDeclaration =>
  pseudo ? rawGetCS(elt) : rawGetCS(elt);
(win as unknown as Record<string, unknown>).getComputedStyle = safeGetCS;
g.getComputedStyle = safeGetCS;

// jsdom 无 matchMedia / ResizeObserver（antd 依赖面）——最小 stub。
(win as unknown as Record<string, unknown>).matchMedia = (q: string) => ({
  matches: false, media: q, onchange: null,
  addListener: () => {}, removeListener: () => {},
  addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false,
});
g.matchMedia = (win as unknown as Record<string, unknown>).matchMedia;
class ROStub {
  observe() {} unobserve() {} disconnect() {}
}
(win as unknown as Record<string, unknown>).ResizeObserver = ROStub;
g.ResizeObserver = ROStub;
(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

// ── LIVE 载荷（r182 原样 + wrapper available 注入）──
export const DSH_INVENTORY = {
  available: true,
  bundles: ["@deepseek-ai/dsh-base", "@deepseek-ai/dsh-headless", "agentteams-teamharness-dsh"],
  initialized: true,
  patchLayer: [],
  patchLayerRaw: "# Your patch layer for this dsh profile, applied after every bundle layer:\n# a top-level YAML array of loader patch entries (id-targeted config\n# overrides, disables, and insert lists; `!!js` expressions allowed).\n[]",
  plugins: [{ active: true, name: "agentteams-teamharness-dsh", source: "file:/tmp/adapter-pack/agentteams-teamharness-dsh-0.0.0.tgz" }],
  profile: "headless",
  worker: "dsh-lab-lead",
};
export const PI_PACKAGES = {
  available: true,
  ok: true,
  runtime: "pi",
  packages: [{ id: "agentteams-teamharness-pi", name: "agentteams-teamharness-pi", origin: "baked-in", source: "extensions/teamharness-pi", enabled: true }],
};
export const FAILED_TASK = {
  action: "install",
  arg: "left-pad@1.3.0",
  exitCode: 1,
  finishedAt: "2026-12-11T14:18:24Z",
  output: "[ERR_PNPM_UNEXPECTED_STORE] Unexpected store location\n\nThe dependencies at \"/root/agentteams-fs/agents/dsh-lab-lead/.dsh/profiles/headless/node_modules\" are currently linked from the store at \"/root/.local/share/pnpm/store/v11\".\n\npnpm now wants to use the store at \"/root/agentteams-fs/agents/dsh-lab-lead/.local/share/pnpm/store/v11\" to link dependencies.\n\nIf you want to use the new store location, reinstall your dependencies with \"pnpm install\".\n\nYou may change the global store location by running \"pnpm config set store-dir <dir> --global\".\n(This error may happen if the node_modules was installed with a different major version of pnpm)\n\n[stderr]\ndsh: pnpm failed in profile directory /root/agentteams-fs/agents/dsh-lab-lead/.dsh/profiles/headless\n",
  restarted: false,
  state: "failed",
  task_id: "U5CTM6PLCIL5S",
  worker: "dsh-lab-lead",
};

// DSH worker LIVE payload（r182 controller GET /api/v1/workers/dsh-lab-lead 原样）。
export const DSH_LIVE_WORKER = {
  name: "dsh-lab-lead",
  phase: "Running",
  state: "Running",
  model: "qwen3.6-27b-fp8",
  runtime: "deepseek-harness",
  containerState: "running",
  matrixUserID: "@dsh-lab-lead:matrix-local.agentteams.io:20080",
  roomID: "!lINEuAiXpQEvlnhA5y:matrix-local.agentteams.io:20080",
  team: "dsh-lab",
  role: "team_leader",
  envEditable: true,
  containerManaged: true,
  autonomousChecksAvailable: false,
  autonomousChecksEvery: "0m",
  autonomousChecksEnabled: false,
  llmHeartbeatEnabled: false,
};

export const fetchLog: string[] = [];
async function jsonResponse(status: number, body: unknown): Promise<Response> {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export async function hostFetch(path: string, init?: RequestInit): Promise<Response> {
  const method = (init?.method || "GET").toUpperCase();
  fetchLog.push(method + " " + path);
  if (path === "/agentteams-proxy/workers/dsh-lab-lead/dsh-plugins" && method === "GET") {
    return jsonResponse(200, DSH_INVENTORY);
  }
  if (path === "/agentteams-proxy/workers/dsh-old-worker/dsh-plugins" && method === "GET") {
    return jsonResponse(200, { available: false, reason: "controller_too_old" });
  }
  if (path === "/agentteams-proxy/workers/dsh-lab-lead/dsh-plugins/operations" && method === "POST") {
    const body = init?.body ? JSON.parse(String(init.body)) : {}
    return jsonResponse(202, { task_id: "UITESTTASK01", worker: "dsh-lab-lead", action: body.action, arg: (body.spec || body.package || ""), state: "running" });
  }
  if (path === "/agentteams-proxy/workers/dsh-lab-lead/dsh-plugins/operations/UITESTTASK01" && method === "GET") {
    // 立即返回真实失败终态（跳过 running 阶段——真实任务同 payload）。
    return jsonResponse(200, FAILED_TASK);
  }
  if (path === "/agentteams-proxy/workers/pi-lab-w1/packages" && method === "GET") {
    return jsonResponse(200, PI_PACKAGES);
  }
  // ── DSH 崩溃复现路由（LIVE r182 controller 行为原样）──
  if (path === "/agentteams-proxy/controller/api/v1/workers/dsh-lab-lead/chats" && method === "GET") {
    // LIVE controller 对 deepseek-harness worker 的 /chats = 400 + 原文 message
    // （"worker chats are only supported for qwenpaw workers"）。
    return jsonResponse(400, { message: "worker chats are only supported for qwenpaw workers" });
  }
  if (path === "/agentteams-proxy/controller/api/v1/workers/dsh-lab-lead" && method === "GET") {
    return jsonResponse(200, DSH_LIVE_WORKER);
  }
  if (path === "/agentteams-proxy/workers-status" && method === "GET") {
    return jsonResponse(200, {
      workers: { "dsh-lab-lead": { running: true, lastUpdated: 1765500000 } },
      scanAt: 1765500000,
      scanning: false,
    });
  }
  return jsonResponse(404, { detail: "not routed: " + method + " " + path });
}

// host 必须在任何面板模块求值前就位（面板顶层 const host = window.QwenPaw.host）。
const antd = antdNs as unknown as Record<string, unknown>;
(win as unknown as Record<string, unknown>).QwenPaw = {
  host: {
    React,
    antd,
    fetch: hostFetch,
    getApiUrl: (p: string) => "http://test.local" + p,
    getApiToken: () => "test-token",
    useTheme: () => "dark",
  },
};

export default { win, React, antd };