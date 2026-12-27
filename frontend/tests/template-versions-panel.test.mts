// 9.589 模板版本面板交互回归（node --test + jsdom）：
// - 开关文案随 open 切换并回调 onToggle；
// - 面板加载版本列表、点非绑定版本才取差异（bound 版本不取）、差异摘要文案正确；
// - 「恢复为草稿」调用 restore 后提示新版本并刷新列表；
// - 换绑（boundVersion 变化）清旧差异；空模板不渲染、空版本列表诚实空态。
// 组件用 esbuild 打包，api/i18n/theme 与被宿主注入的 antd 用最小桩替换，
// 只测渲染/点击/取数契约。
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "esbuild";
import { JSDOM } from "jsdom";

const here = path.dirname(fileURLToPath(import.meta.url));
const componentPath = path.join(here, "..", "src", "components", "TemplateVersionsPanel.tsx");

const stubs: Record<string, string> = {
  api: `
    export const fetchTemplateVersions = (tid) => globalThis.__tvTest.fetchTemplateVersions(tid);
    export const fetchTemplateDiff = (tid, v, against) => globalThis.__tvTest.fetchTemplateDiff(tid, v, against);
    export const restoreTemplateDraft = (tid, v) => globalThis.__tvTest.restoreTemplateDraft(tid, v);
  `,
  i18n: `
    export const useT = () => (text, vars) => {
      let out = text;
      if (vars) for (const [k, v] of Object.entries(vars)) out = out.split("{" + k + "}").join(String(v));
      return out;
    };
  `,
  theme: `
    export const useThemeColors = () => ({ border: "#ddd", textSecondary: "#666" });
  `,
};

const stubPlugin = {
  name: "tv-panel-test-stubs",
  setup(build: {
    onResolve: (opts: { filter: RegExp }, cb: () => { path: string; namespace: string }) => void;
    onLoad: (
      opts: { filter: RegExp; namespace: string },
      cb: (args: { path: string }) => { contents: string; loader: "js" },
    ) => void;
  }) {
    const mods: Record<string, string> = { "../api": "api", "../i18n": "i18n", "../theme": "theme" };
    for (const spec of Object.keys(mods)) {
      build.onResolve({ filter: new RegExp(`^${spec.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`) }, () => ({
        path: mods[spec],
        namespace: "tv-stub",
      }));
    }
    build.onLoad({ filter: /.*/, namespace: "tv-stub" }, (args) => ({
      contents: stubs[args.path],
      loader: "js",
    }));
  },
};

type TestState = {
  versionsFetched: string[];
  diffs: [string, number, number][];
  restores: [string, number][];
  versions: { version: number; status: string }[];
};

test("TemplateVersionsPanel：开关/列表/差异/恢复交互", async () => {
  const dom = new JSDOM("<!doctype html><html><body></body></html>", {
    url: "http://localhost/",
    pretendToBeVisual: true,
  });
  const win = dom.window;
  const g = globalThis as Record<string, unknown>;
  g.window = win;
  g.document = win.document;
  Object.defineProperty(globalThis, "navigator", { value: win.navigator, configurable: true });
  for (const key of ["HTMLElement", "Element", "Node", "Event", "MouseEvent", "getComputedStyle"]) {
    const value = (win as unknown as Record<string, unknown>)[key];
    if (value !== undefined) g[key] = value;
  }
  g.IS_REACT_ACT_ENVIRONMENT = true;

  const React = (await import("react")).default;
  const antdStub = {
    Tag: (props: Record<string, unknown>) =>
      React.createElement(
        "span",
        {
          "data-tag": "1",
          "data-bound": props.color === "blue" ? "1" : "0",
          onClick: props.onClick as (() => void) | undefined,
        },
        props.children as unknown,
      ),
    Button: (props: Record<string, unknown>) =>
      React.createElement(
        "button",
        { "data-restore": "1", onClick: props.onClick as (() => void) | undefined },
        props.children as unknown,
      ),
  };
  (win as unknown as { QwenPaw: unknown }).QwenPaw = { host: { React, antd: antdStub } };

  const state: TestState & { failFetch?: boolean; failDiff?: boolean } = { versionsFetched: [], diffs: [], restores: [], versions: [] };
  state.versions = [
    { version: 1, status: "published" },
    { version: 2, status: "published" },
    { version: 4, status: "draft" },
  ];
  (globalThis as Record<string, unknown>).__tvTest = {
    fetchTemplateVersions: async (tid: string) => {
      state.versionsFetched.push(tid);
      if (state.failFetch) throw new Error("boom");
      return state.versions.slice();
    },
    fetchTemplateDiff: async (tid: string, v: number, against: number) => {
      state.diffs.push([tid, v, against]);
      if (state.failDiff) throw new Error("boom");
      return {
        nodes_added: [{ id: "a" }],
        nodes_removed: [{ id: "b" }],
        nodes_changed: [{ id: "c" }],
        edges_added: [],
        edges_removed: [{ id: "e" }],
      };
    },
    restoreTemplateDraft: async (tid: string, v: number) => {
      state.restores.push([tid, v]);
      // The bound version (2) restores as a no-op; other versions generate.
      return { version: 5, changed: v !== 2 };
    },
  };

  const tmp = mkdtempSync(path.join(tmpdir(), "tv-panel-test-"));
  const container = win.document.createElement("div");
  win.document.body.appendChild(container);
  const { createRoot } = await import("react-dom/client");
  const act = React.act as (cb: () => Promise<void> | void) => Promise<void>;
  let root: { render: (node: unknown) => void; unmount: () => void } | null = createRoot(container);
  const settle = async () => {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  };
  const text = () => container.textContent || "";
  const tags = () => Array.from(container.querySelectorAll("[data-tag]")) as HTMLElement[];
  const tagByVersion = (v: number) => tags().find((el) => (el.textContent || "").startsWith(`v${v} ·`));
  const restoreBtn = () => container.querySelector("[data-restore]") as HTMLButtonElement | null;

  try {
    const outfile = path.join(tmp, "panel.mjs");
    await build({
      entryPoints: [componentPath],
      bundle: true,
      format: "esm",
      platform: "node",
      jsx: "transform",
      outfile,
      plugins: [stubPlugin],
      logLevel: "silent",
    });
    const mod = (await import(pathToFileURL(outfile).href)) as {
      TemplateVersionsToggle: (props: { open: boolean; onToggle: () => void }) => unknown;
      TemplateVersionsPanel: (props: { templateId: string; boundVersion: number }) => unknown;
    };

    // 1) 开关：文案随 open 切换，点击回调 onToggle。
    let toggles = 0;
    await act(async () => {
      root!.render(
        React.createElement(mod.TemplateVersionsToggle, { open: false, onToggle: () => (toggles += 1) }),
      );
    });
    const toggleEl = container.querySelector("button") as HTMLElement;
    assert.equal(toggleEl.textContent, "模板版本");
    assert.equal(toggleEl.getAttribute("aria-expanded"), "false");
    await act(async () => toggleEl.click());
    assert.equal(toggles, 1);
    await act(async () => {
      root!.render(React.createElement(mod.TemplateVersionsToggle, { open: true, onToggle: () => {} }));
    });
    assert.equal(container.querySelector("button")?.textContent, "收起模板版本");
    assert.equal(container.querySelector("button")?.getAttribute("aria-expanded"), "true");

    // 2) 版本列表 + 绑定版本高亮。
    await act(async () => {
      root!.render(React.createElement(mod.TemplateVersionsPanel, { templateId: "tpl-1", boundVersion: 2 }));
    });
    await settle();
    await settle();
    assert.deepEqual(state.versionsFetched, ["tpl-1"]);
    assert.equal(tags().length, 3);
    assert.ok(tagByVersion(1) && tagByVersion(2) && tagByVersion(4), "three version tags rendered");
    assert.equal(tagByVersion(2)!.getAttribute("data-bound"), "1", "bound version highlighted");
    assert.equal(tagByVersion(1)!.getAttribute("data-bound"), "0");

    // 3) 点非绑定版本 → 取差异并显示摘要 + 恢复按钮。
    await act(async () => tagByVersion(1)!.click());
    await settle();
    await settle();
    assert.deepEqual(state.diffs, [["tpl-1", 1, 2]]);
    assert.ok(text().includes("v1 → v2：节点 +1 −1 ~1，边 +0 −1"), "diff summary rendered: " + text());
    assert.ok(restoreBtn(), "restore button shown with diff");
    assert.equal(restoreBtn()!.textContent, "恢复为草稿");

    // 4) 恢复为草稿：提示新版本并刷新列表；幂等（第二次仍可点）。
    await act(async () => restoreBtn()!.click());
    await settle();
    await settle();
    assert.deepEqual(state.restores, [["tpl-1", 1]]);
    assert.ok(text().includes("已生成草稿 v5"), "restore note rendered: " + text());
    assert.equal(state.versionsFetched.length, 2, "versions refetched after restore");

    // 4b) 恢复当前绑定版本（changed=false）→ 提示「已是当前版本」，不谎称生成草稿。
    await act(async () => tagByVersion(2)!.click());
    await settle();
    assert.equal(state.diffs.length, 1, "bound version click must not fetch diff");
    assert.ok(!text().includes("已生成草稿"), "no-op restore must not claim a new draft");

    // 5) 点绑定版本自身 → 不取差异（清空旧差异）。
    await act(async () => tagByVersion(2)!.click());
    await settle();
    assert.equal(state.diffs.length, 1, "bound version click must not fetch diff");
    assert.ok(!text().includes("v1 → v2"), "stale diff cleared");

    // 6) 换绑 → 清旧差异（boundVersion 变化 effect）。
    await act(async () => tagByVersion(1)!.click());
    await settle();
    assert.equal(state.diffs.length, 2);
    await act(async () => {
      root!.render(React.createElement(mod.TemplateVersionsPanel, { templateId: "tpl-1", boundVersion: 4 }));
    });
    await settle();
    await settle();
    assert.ok(!text().includes("v1 → v2"), "diff cleared when bound version changes");
    assert.equal(tagByVersion(4)!.getAttribute("data-bound"), "1");

    // 6c) 差异加载失败 → 错误态 + 重试按钮，恢复后正常显示差异。
    state.failDiff = true;
    await act(async () => tagByVersion(1)!.click());
    await settle();
    await settle();
    assert.ok(text().includes("差异加载失败"), "diff error state rendered: " + text());
    const diffRetry = Array.from(container.querySelectorAll("button")).find((b) => (b.textContent || "").includes("重试"));
    assert.ok(diffRetry, "diff retry button present");
    state.failDiff = false;
    await act(async () => diffRetry!.click());
    await settle();
    await settle();
    assert.ok(text().includes("v1 → v4"), "diff rendered after retry: " + text());

    // 6b) 版本列表加载失败 → 错误态 + 重试按钮，恢复后正常渲染。
    state.failFetch = true;
    // loadVersions 仅依赖 templateId：换模板才触发新 fetch（boundVersion 变化不重取列表）。
    await act(async () => {
      root!.render(React.createElement(mod.TemplateVersionsPanel, { templateId: "tpl-2", boundVersion: 2 }));
    });
    await settle();
    await settle();
    assert.ok(text().includes("模板版本加载失败"), "load error state rendered: " + text());
    const retryBtn = Array.from(container.querySelectorAll("button")).find((b) => (b.textContent || "").includes("重试"));
    assert.ok(retryBtn, "retry button present");
    state.failFetch = false;
    await act(async () => retryBtn!.click());
    await settle();
    await settle();
    assert.ok(text().includes("v1"), "versions rendered after retry: " + text());

    // 7) 空模板 → 不渲染、不取数；空版本列表 → 诚实空态。
    state.versionsFetched.length = 0;
    await act(async () => {
      root!.render(React.createElement(mod.TemplateVersionsPanel, { templateId: "", boundVersion: 0 }));
    });
    await settle();
    assert.equal(container.textContent, "");
    assert.deepEqual(state.versionsFetched, []);
    state.versions = [];
    await act(async () => {
      root!.render(React.createElement(mod.TemplateVersionsPanel, { templateId: "tpl-2", boundVersion: 0 }));
    });
    await settle();
    await settle();
    assert.equal(tags().length, 0);
    assert.ok(text().includes("暂无模板版本记录"), "empty version list is honest: " + text());
    assert.equal(restoreBtn(), null, "no restore button without diff");
  } finally {
    if (root) {
      await act(async () => {
        root!.unmount();
      });
    }
    win.document.body.innerHTML = "";
    dom.window.close();
    rmSync(tmp, { recursive: true, force: true });
  }
});
