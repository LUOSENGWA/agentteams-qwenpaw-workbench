// TaskReviewSection humanApproval states: pending/rejected hide the Leader
// review actions and point at the task-room approval card.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "esbuild";
import { JSDOM } from "jsdom";
import React from "react";

const here = path.dirname(fileURLToPath(import.meta.url));
const E = React.createElement;

function stubPlugin(stubs: Record<string, string>, namespace: string) {
  return {
    name: `${namespace}-stubs`,
    setup(buildApi: {
      onResolve: (
        opts: { filter: RegExp },
        cb: (args: { path: string }) => { path: string; namespace: string },
      ) => void;
      onLoad: (
        opts: { filter: RegExp; namespace: string },
        cb: (args: { path: string }) => { contents: string; loader: "js" },
      ) => void;
    }) {
      for (const spec of Object.keys(stubs)) {
        const escaped = spec.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        buildApi.onResolve({ filter: new RegExp(`^${escaped}$`) }, () => ({
          path: spec,
          namespace,
        }));
      }
      buildApi.onLoad(
        { filter: /.*/, namespace },
        (args) => ({ contents: stubs[args.path], loader: "js" }),
      );
    },
  };
}

async function installDom() {
  const dom = new JSDOM("<!doctype html><html><body></body></html>", {
    url: "http://localhost/",
    pretendToBeVisual: true,
  });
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

  const Button = (p: Record<string, unknown>) =>
    E(
      "button",
      {
        type: "button",
        disabled: p.disabled === true,
        onClick: p.onClick as never,
      },
      p.children as never,
    );
  const TextArea = (p: Record<string, unknown>) =>
    E("textarea", {
      value: String(p.value ?? ""),
      placeholder: String(p.placeholder ?? ""),
      "aria-label": String(p["aria-label"] ?? ""),
      onChange: p.onChange as never,
    });
  const Input = Object.assign(
    (p: Record<string, unknown>) => E("input", { onChange: p.onChange as never }),
    { TextArea },
  );
  (win as unknown as { QwenPaw: unknown }).QwenPaw = {
    host: {
      React,
      antd: { Button, Input },
      antdIcons: {},
      useLocale: () => "zh",
      useTheme: () => "light",
    },
  };
}

async function loadSection(tmp: string) {
  const entry = path.join(
    here,
    "..",
    "src",
    "workflowboard",
    "TaskReviewSection.tsx",
  );
  const outfile = path.join(tmp, "task-review-section.mjs");
  await build({
    entryPoints: [entry],
    bundle: true,
    format: "esm",
    platform: "node",
    jsx: "transform",
    outfile,
    logLevel: "silent",
    plugins: [
      stubPlugin(
        {
          "../api": `
            export const fetchTaskReviewContext = (...args) =>
              globalThis.__taskReviewUiTest.fetch(...args);
            export const submitTaskReview = (...args) =>
              globalThis.__taskReviewUiTest.submit(...args);
          `,
          "../i18n": `
            export const useT = () => (text) => text;
          `,
        },
        "task-review-ui-stub",
      ),
    ],
  });
  return (await import(pathToFileURL(outfile).href)).TaskReviewSection as (
    props: Record<string, unknown>,
  ) => unknown;
}

test("TaskReviewSection waits for human approval and hides the Leader review actions", async () => {
  await installDom();
  const fetches: unknown[][] = [];
  let next: Record<string, unknown> | null = null;
  (globalThis as Record<string, unknown>).__taskReviewUiTest = {
    fetch: async (...args: unknown[]) => {
      fetches.push(args);
      return next;
    },
    submit: async () => undefined,
  };
  const tmp = mkdtempSync(path.join(tmpdir(), "task-review-ui-"));
  try {
    const Section = await loadSection(tmp);
    const container = (
      window as unknown as { document: Document }
    ).document.createElement("div");
    (
      window as unknown as { document: Document }
    ).document.body.appendChild(container);
    const { createRoot } = await import("react-dom/client");
    const act = React.act as (cb: () => Promise<void> | void) => Promise<void>;
    const settle = async () =>
      act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
    const render = async (ctx: Record<string, unknown>) => {
      next = ctx;
      container.textContent = "";
      const root = createRoot(container);
      await act(async () => {
        root.render(
          E(Section, {
            taskId: "task-1",
            teamId: "team-a",
            enabled: true,
            onDone: () => undefined,
          }),
        );
      });
      await settle();
      await settle();
      return root;
    };
    const buttonTexts = () =>
      (
        Array.from(container.querySelectorAll("button")) as HTMLButtonElement[]
      ).map((b) => (b.textContent || "").trim());

    let root = await render({
      taskId: "task-1",
      status: "submitted",
      submissionId: "submission-1",
      humanApproval: "pending",
      candidateSummary: "候选摘要",
    });
    assert.deepEqual(fetches[0], ["task-1", "team-a"]);
    assert.match(
      container.textContent || "",
      /等待人工确认：请在任务房的审批卡上批准或拒绝该提交。/,
    );
    assert.match(container.textContent || "", /候选摘要/);
    assert.equal(container.querySelector("textarea"), null);
    assert.equal(buttonTexts().includes("接受"), false);
    assert.equal(buttonTexts().includes("退回修改"), false);
    root.unmount();

    root = await render({
      taskId: "task-1",
      status: "submitted",
      submissionId: "submission-1",
      humanApproval: "rejected",
    });
    assert.match(container.textContent || "", /人工确认已拒绝/);
    assert.equal(buttonTexts().includes("接受"), false);
    root.unmount();

    root = await render({
      taskId: "task-1",
      status: "submitted",
      submissionId: "submission-1",
      humanApproval: "approved",
    });
    assert.match(container.textContent || "", /人工确认已通过/);
    assert.ok(buttonTexts().includes("接受"));
    assert.ok(buttonTexts().includes("退回修改"));
    assert.ok(container.querySelector("textarea"));
    root.unmount();

    root = await render({
      taskId: "task-1",
      status: "submitted",
      submissionId: "submission-1",
    });
    assert.ok(buttonTexts().includes("接受"));
    assert.ok(container.querySelector("textarea"));
    root.unmount();
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});
