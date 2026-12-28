// ControllerTokenGate 自动弹出时机（wb-i18n）：tokenRequired 首个 probe
// 结果落定即开窗会把 kick 清缓存→重探的中间态变成用户可见弹窗——
// 自动开窗须「稳定」一个 macrotask；tokenRequired 在 tick 前翻回 false
// 则不弹。manualOpen（Alert「输入 Controller token」手动打开）不受此限。
//
// 运行：cd frontend && node scripts/vitest-gate.mjs tests/controller-token-gate-timing.vitest.test.ts
import { beforeAll, describe, expect, it } from "vitest";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const FE = path.resolve(here, "..");
const req = createRequire(path.join(FE, "package.json"));
const { JSDOM } = req("jsdom") as typeof import("jsdom");
const React = req("react") as typeof import("react");
const E = React.createElement;

const dom = new JSDOM("<!doctype html><html><body></body></html>", {
  url: "http://localhost/",
  pretendToBeVisual: true,
});
const win = dom.window as unknown as Window & typeof globalThis;
const g = globalThis as Record<string, unknown>;
g.window = win;
g.document = win.document;
for (const key of [
  "HTMLElement",
  "Element",
  "Node",
  "Event",
  "MouseEvent",
  "KeyboardEvent",
  "getComputedStyle",
  "localStorage",
  "MutationObserver",
  "requestAnimationFrame",
  "cancelAnimationFrame",
  "Blob",
]) {
  const value = (win as unknown as Record<string, unknown>)[key];
  if (value !== undefined) g[key] = value;
}
g.IS_REACT_ACT_ENVIRONMENT = true;

type AnyProps = Record<string, unknown>;
let lastModalProps: AnyProps = {};
const Modal = (props: AnyProps) => {
  lastModalProps = props;
  return (props.open as boolean)
    ? E("div", { "data-testid": "gate-modal" }, props.children as React.ReactNode)
    : null;
};
const Alert = (props: AnyProps) =>
  E(
    "div",
    { "data-testid": "gate-alert" },
    E("span", null, props.message as React.ReactNode),
    props.description as React.ReactNode,
  );
const Button = (props: AnyProps) =>
  E(
    "button",
    { type: "button", onClick: props.onClick as (() => void) | undefined },
    props.children as React.ReactNode,
  );
const PasswordInput = (props: AnyProps) =>
  E("input", { type: "password", value: props.value as string, onChange: props.onChange });
const Input = { Password: PasswordInput };

(win as unknown as { QwenPaw: unknown }).QwenPaw = {
  host: {
    React,
    antd: {
      Modal,
      Alert,
      Button,
      Input,
      message: {
        warning: () => undefined,
        success: () => undefined,
        error: () => undefined,
      },
    },
    antdIcons: {},
    fetch: () => Promise.resolve(new Response("{}", { status: 200 })),
    getApiUrl: (p: string) => p,
    getApiToken: () => "",
    useLocale: () => "zh",
    useTheme: () => "light",
  },
};

let ControllerTokenGate: (props: Record<string, unknown>) => unknown;
let createRoot: (el: Element) => {
  render: (node: unknown) => void;
  unmount: () => void;
};
let act: (cb: () => void | Promise<void>) => Promise<void>;

beforeAll(async () => {
  ControllerTokenGate = (
    await import("../src/components/ControllerTokenGate")
  ).default as unknown as typeof ControllerTokenGate;
  createRoot = (
    req("react-dom/client") as typeof import("react-dom/client")
  ).createRoot as unknown as typeof createRoot;
  act = (req("react") as { act: typeof act }).act;
});

function baseAuth(over: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    state: "legacy",
    name: "",
    permissionLevel: 0,
    accessibleTeams: [],
    accessibleWorkers: [],
    capabilities: [],
    credentialSource: "none",
    controllerTokenConfigured: false,
    controllerTokenValid: false,
    tokenRequired: true,
    admin: false,
    legacy: true,
    reachable: true,
    ...over,
  };
}

function mount(auth: Record<string, unknown> | null) {
  const container = win.document.createElement("div");
  win.document.body.appendChild(container);
  const root = createRoot(container);
  const render = (a: Record<string, unknown> | null) =>
    root.render(
      E(ControllerTokenGate as never, {
        auth: a,
        config: null,
        onVerified: () => undefined,
        onRefresh: () => undefined,
      } as never),
    );
  return { container, root, render };
}

async function flushTimers() {
  await act(async () => {
    await new Promise((r) => setTimeout(r, 100));
  });
}

describe("ControllerTokenGate 自动弹出时机", () => {
  it("tokenRequired 首帧不弹，稳定一拍后才开窗", async () => {
    const { root, render } = mount(null);
    // 同步 act：只冲刷 effect，不冲刷 setTimeout(0)——断言首帧未开窗。
    await act(() => {
      render(baseAuth());
    });
    expect(lastModalProps.open).toBe(false);
    await flushTimers();
    expect(lastModalProps.open).toBe(true);
    root.unmount();
  });

  it("tokenRequired 在一拍内翻回 false → 不弹", async () => {
    const { root, render } = mount(null);
    await act(() => {
      render(baseAuth());
    });
    await act(() => {
      render(baseAuth({ tokenRequired: false }));
    });
    await flushTimers();
    expect(lastModalProps.open).toBe(false);
    root.unmount();
  });

  it("matrix_l1 / unreachable 不自动弹", async () => {
    const { root, render } = mount(null);
    await act(() => {
      render(baseAuth({ state: "matrix_l1", tokenRequired: false, admin: true }));
    });
    await flushTimers();
    expect(lastModalProps.open).toBe(false);
    await act(() => {
      render(baseAuth({ state: "unreachable", tokenRequired: false }));
    });
    await flushTimers();
    expect(lastModalProps.open).toBe(false);
    root.unmount();
  });
});
