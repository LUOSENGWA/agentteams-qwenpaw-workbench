// Panel interaction contract for the KB allowlist gate (node --test + jsdom):
// - a non-KB text entry (AGENTS.md) is previewed/downloadable, read-only, with
//   no edit/save affordance;
// - a KB path (memory/ok.md) still offers edit → save.
// The component is bundled with esbuild and its API/i18n/theme imports are
// stubbed so the test exercises only the render/click logic.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "esbuild";
import { JSDOM } from "jsdom";

const here = path.dirname(fileURLToPath(import.meta.url));
const panelPath = path.join(here, "..", "src", "components", "WorkerWorkspaceFilesPanel.tsx");

interface ApiCalls {
  read: string[];
  readOnly: string[];
  writes: string[];
}

const calls: ApiCalls = { read: [], readOnly: [], writes: [] };

const stubs: Record<string, string> = {
  api: `
    const api = () => globalThis.__wfPanelTest;
    export const listWorkspaceFiles = (...args) => api().listWorkspaceFiles(...args);
    export const readWorkspaceFile = (...args) => api().readWorkspaceFile(...args);
    export const readWorkspaceReadOnlyFile = (...args) => api().readWorkspaceReadOnlyFile(...args);
    export const writeWorkspaceFile = (...args) => api().writeWorkspaceFile(...args);
    export const fetchWorkspaceFileBlob = (...args) => api().fetchWorkspaceFileBlob(...args);
    export const httpErrorStatus = (...args) => api().httpErrorStatus(...args);
    export const httpErrorDetail = (...args) => api().httpErrorDetail(...args);
  `,
  i18n: `
    export const useT = () => (text, vars) => {
      let out = text;
      if (vars) for (const [k, v] of Object.entries(vars)) out = out.split("{" + k + "}").join(String(v));
      return out;
    };
  `,
  theme: `
    export const useThemeColors = () => ({
      mode: "light", bg: "#fff", cardBg: "#fff", text: "#111",
      textSecondary: "#666", border: "#ddd", hoverBg: "#eee",
    });
  `,
  icons: `
    export const TreeIcon = () => null;
    export const BoxIcon = () => null;
  `,
};

const stubPlugin = {
  name: "wf-panel-test-stubs",
  setup(build: {
    onResolve: (opts: { filter: RegExp }, cb: () => { path: string; namespace: string }) => void;
    onLoad: (
      opts: { filter: RegExp; namespace: string },
      cb: (args: { path: string }) => { contents: string; loader: "js" },
    ) => void;
  }) {
    const mods: Record<string, string> = {
      "../api": "api",
      "../i18n": "i18n",
      "../theme": "theme",
      "./icons": "icons",
    };
    for (const spec of Object.keys(mods)) {
      build.onResolve({ filter: new RegExp(`^${spec.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`) }, () => ({
        path: mods[spec],
        namespace: "wf-stub",
      }));
    }
    build.onLoad({ filter: /.*/, namespace: "wf-stub" }, (args) => ({
      contents: stubs[args.path],
      loader: "js",
    }));
  },
};

test("WORKSPACE-FILES panel: save/edit only for KB allowlist paths", async () => {
  // ── DOM + host shim ────────────────────────────────────────────────
  const dom = new JSDOM(
    '<!doctype html><html><head><meta charset="utf-8"></head><body></body></html>',
    { url: "http://localhost/", pretendToBeVisual: true },
  );
  const win = dom.window;
  const g = globalThis as Record<string, unknown>;
  g.window = win;
  g.document = win.document;
  Object.defineProperty(globalThis, "navigator", {
    value: win.navigator,
    configurable: true,
  });
  for (const key of [
    "HTMLElement",
    "HTMLInputElement",
    "HTMLTextAreaElement",
    "HTMLButtonElement",
    "Element",
    "Node",
    "Event",
    "MouseEvent",
    "KeyboardEvent",
    "InputEvent",
    "getComputedStyle",
    "localStorage",
    "sessionStorage",
    "MutationObserver",
    "requestAnimationFrame",
    "cancelAnimationFrame",
    "Blob",
  ]) {
    const value = (win as unknown as Record<string, unknown>)[key];
    if (value !== undefined) g[key] = value;
  }
  g.IS_REACT_ACT_ENVIRONMENT = true;

  const React = (await import("react")).default;
  (win as unknown as { QwenPaw: unknown }).QwenPaw = {
    host: {
      React,
      antd: {},
      antdIcons: {},
      useLocale: () => "zh",
      useTheme: () => "light",
      getApiUrl: (p: string) => p,
      getApiToken: () => "",
      fetch: async () => ({
        ok: true,
        status: 200,
        text: async () => "{}",
        blob: async () => new Blob(),
      }),
    },
  };
  const { createRoot } = await import("react-dom/client");
  const act = React.act as (cb: () => Promise<void> | void) => Promise<void>;

  (globalThis as Record<string, unknown>).__wfPanelTest = {
    listWorkspaceFiles: async (_name: string, dir: string) => {
      assert.equal(dir, "memory");
      return {
        directory: "memory",
        entries: [
          {
            kind: "file",
            name: "AGENTS.md",
            path: "AGENTS.md",
            size: 4,
            preview_kind: "text",
          },
          {
            kind: "file",
            name: "memory-ok.md",
            path: "memory/ok.md",
            size: 10,
            preview_kind: "text",
          },
        ],
        has_more: false,
        next_cursor: null,
      };
    },
    readWorkspaceFile: async (_name: string, p: string) => {
      calls.read.push(p);
      return { content: "editable body", etag: "e1" };
    },
    readWorkspaceReadOnlyFile: async (_name: string, p: string) => {
      calls.readOnly.push(p);
      return { content: "soul body" };
    },
    writeWorkspaceFile: async (_name: string, p: string) => {
      calls.writes.push(p);
      return { etag: "e2", path: p, size: 1 };
    },
    fetchWorkspaceFileBlob: async () => ({
      blob: new Blob(["body"]),
      filename: "file",
    }),
    httpErrorStatus: () => 0,
    httpErrorDetail: () => "",
  };

  const tmp = mkdtempSync(path.join(tmpdir(), "wf-panel-test-"));
  let root: { render: (node: unknown) => void; unmount: () => void } | null = null;
  const container = win.document.createElement("div");
  win.document.body.appendChild(container);
  try {
    const outfile = path.join(tmp, "panel.mjs");
    await build({
      entryPoints: [panelPath],
      bundle: true,
      format: "esm",
      platform: "node",
      jsx: "transform",
      outfile,
      plugins: [stubPlugin],
      logLevel: "silent",
    });
    const Panel = (await import(pathToFileURL(outfile).href)).default as (
      props: { worker: { name: string } },
    ) => unknown;

    root = createRoot(container);
    const settle = async () => {
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
    };
    await act(async () => {
      root!.render(React.createElement(Panel, { worker: { name: "w1" } }));
    });
    await settle();
    await settle();

    const buttons = () =>
      Array.from(container.querySelectorAll("button")) as HTMLButtonElement[];
    const buttonByText = (text: string): HTMLButtonElement | undefined =>
      buttons().find((b) => (b.textContent || "").trim() === text);

    const agents = buttons().find((b) => (b.textContent || "").includes("AGENTS.md"));
    assert.ok(agents, "AGENTS.md should be listed");
    await act(async () => {
      agents!.click();
    });
    await settle();
    await settle();

    assert.deepEqual(calls.readOnly, ["AGENTS.md"]);
    assert.deepEqual(calls.read, []);
    assert.ok(container.textContent?.includes("soul body"), "read-only preview rendered");
    assert.ok(
      container.textContent?.includes("只读预览与下载"),
      "non-KB path explains it is read-only",
    );
    assert.equal(buttonByText("编辑"), undefined, "no edit button for non-KB path");
    assert.equal(buttonByText("保存"), undefined, "no save button for non-KB path");
    assert.ok(buttonByText("下载"), "download remains available");
    assert.deepEqual(calls.writes, []);

    const okFile = buttons().find((b) => (b.textContent || "").includes("memory-ok.md"));
    assert.ok(okFile, "memory/ok.md should be listed");
    await act(async () => {
      okFile!.click();
    });
    await settle();
    await settle();
    assert.deepEqual(calls.read, ["memory/ok.md"]);
    assert.ok(buttonByText("编辑"), "KB path still offers edit");
    await act(async () => {
      buttonByText("编辑")!.click();
    });
    await settle();
    assert.ok(buttonByText("保存"), "KB path shows save while editing");
    assert.ok(
      !container.textContent?.includes("只读预览与下载"),
      "KB path has no read-only warning",
    );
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
