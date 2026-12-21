// Task-review attention records are not free-form text decisions: the shared
// helper, room card, and decision modal all point to the task-room card.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "esbuild";
import { JSDOM } from "jsdom";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import {
  attentionPendingKind,
  isTaskReviewAttention,
  resolveRoomReplyTarget,
} from "../src/pending/parse.ts";
import type { PendingItem } from "../src/pending/types.ts";

const here = path.dirname(fileURLToPath(import.meta.url));
const E = React.createElement;
const TASK_REVIEW_QUESTION = "请确认是否允许队长验收这次提交并继续后续步骤。";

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

function installDom() {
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
  const Input = Object.assign((p: Record<string, unknown>) => E("input", p), {
    TextArea: (p: Record<string, unknown>) => E("textarea", p),
  });
  const Empty = Object.assign((p: Record<string, unknown>) => E("div", p), {
    PRESENTED_IMAGE_SIMPLE: null,
  });
  const Modal = Object.assign(
    (p: Record<string, unknown>) =>
      p.open
        ? E("div", { "data-modal": "1" }, p.title as never, p.children as never)
        : null,
    { confirm: () => undefined },
  );
  const antd = {
    Button: (p: Record<string, unknown>) =>
      E("button", { type: "button", disabled: p.disabled === true }, p.children as never),
    Tag: (p: Record<string, unknown>) => E("span", null, p.children as never),
    Input,
    Empty,
    Modal,
  };
  (win as unknown as { QwenPaw: unknown }).QwenPaw = {
    host: {
      React,
      antd,
      antdIcons: {},
      useLocale: () => "zh",
      useTheme: () => "light",
    },
  };
}

const themeStub = `
  export const useThemeColors = () => ({
    mode: "light", bg: "#fff", cardBg: "#fff", text: "#111",
    textSecondary: "#666", border: "#ddd", hoverBg: "#eee",
    bubbleOther: "#fff", bubbleMine: "#eef", popoverBg: "#fff", toolBg: "#fafafa",
    accentBg: "#eef", ok: "#389e0d", fail: "#cf1322",
  });
`;
const i18nStub = "export const useT = () => (text) => text;";

async function loadRoomCard(tmp: string) {
  const entry = path.join(
    here,
    "..",
    "src",
    "components",
    "AttentionDecisionCard.tsx",
  );
  const outfile = path.join(tmp, "attention-card.mjs");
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
            export const sendRoomMessage = async () => ({});
          `,
          "../theme": themeStub,
          "../i18n": i18nStub,
          "../pending/store": `
            export const usePendingStore = () => globalThis.__taskReviewAttentionTest.store;
          `,
        },
        "task-review-attention-card-stub",
      ),
    ],
  });
  return (await import(pathToFileURL(outfile).href))
    .AttentionDecisionCard as (props: Record<string, unknown>) => unknown;
}

async function loadModal(tmp: string) {
  const entry = path.join(
    here,
    "..",
    "src",
    "components",
    "AttentionDecisionModal.tsx",
  );
  const outfile = path.join(tmp, "attention-modal.mjs");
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
            export const answerAttention = async () => ({});
            export const resolveAttention = async () => ({ ok: true, result: {} });
            export const resolveAttentionRoom = () => "";
          `,
          "../theme": themeStub,
          "../i18n": i18nStub,
          "./CodingRunsPanel": "export const statusVariant = () => 'blue';",
        },
        "task-review-attention-modal-stub",
      ),
    ],
  });
  return (await import(pathToFileURL(outfile).href))
    .AttentionDecisionModal as (props: Record<string, unknown>) => unknown;
}

test("task review attention is not a free-form text-resolvable pending item", () => {
  assert.equal(
    isTaskReviewAttention({ question: TASK_REVIEW_QUESTION }),
    true,
  );
  assert.equal(
    isTaskReviewAttention({ question: "任意问题", submissionId: "submission-1" }),
    true,
  );
  assert.equal(
    isTaskReviewAttention({ kind: "approval", question: "是否允许执行迁移？" }),
    false,
  );
  assert.equal(attentionPendingKind(TASK_REVIEW_QUESTION), "approval");
  assert.equal(attentionPendingKind("怎么做？"), "intervention");

  const review: PendingItem = {
    id: "task-1:approval:1",
    source: "attention",
    kind: "approval",
    roomId: "!room:hs",
    eventId: "$attention",
    taskId: "task-1",
    question: TASK_REVIEW_QUESTION,
    submissionId: "submission-1",
    createdAt: 1,
  };
  assert.equal(
    resolveRoomReplyTarget([review], "!room:hs", "【干预答复】同意"),
    null,
  );
  assert.equal(
    resolveRoomReplyTarget([review], "!room:hs", "【干预答复】同意", "$attention"),
    null,
  );

  const generic: PendingItem = {
    id: "task-2:intervention:1",
    source: "attention",
    kind: "intervention",
    roomId: "!room:hs",
    eventId: "$generic",
    taskId: "task-2",
    question: "选哪个？",
    createdAt: 2,
  };
  assert.equal(
    resolveRoomReplyTarget([review, generic], "!room:hs", "【干预答复】A"),
    generic.id,
  );
  const legacyApproval: PendingItem = {
    id: "legacy:!room:hs:$evt",
    source: "room_message",
    kind: "approval",
    roomId: "!room:hs",
    eventId: "$evt",
    createdAt: 3,
  };
  assert.equal(
    resolveRoomReplyTarget([legacyApproval], "!room:hs", "/approve"),
    legacyApproval.id,
  );
});

test("room attention card and decision modal guide task-review approval to the task room", async () => {
  installDom();
  (globalThis as Record<string, unknown>).__taskReviewAttentionTest = {
    store: { items: [], resolutions: [], resolve: () => undefined },
  };
  const tmp = mkdtempSync(path.join(tmpdir(), "task-review-attention-"));
  try {
    const Card = await loadRoomCard(tmp);
    const Modal = await loadModal(tmp);
    const room = { room_id: "!room:hs" };
    const reviewMsg = {
      event_id: "$review",
      sender: "@leader:hs",
      body: ` @leader:hs ATTENTION_APPROVAL: task-1 - ${TASK_REVIEW_QUESTION}`,
      msgtype: "m.text",
    };
    const reviewHtml = renderToStaticMarkup(
      E(Card, { msg: reviewMsg, room }) as never,
    );
    assert.match(
      reviewHtml,
      /该提交需在任务房的审批卡上批准或拒绝；文本答复不会生效。/,
    );
    assert.doesNotMatch(reviewHtml, /填写你的答复/);
    assert.doesNotMatch(reviewHtml, /<input/);

    const genericHtml = renderToStaticMarkup(
      E(Card, {
        msg: {
          event_id: "$generic",
          sender: "@leader:hs",
          body: " @leader:hs ATTENTION_APPROVAL: task-2 - 是否允许执行迁移？",
          msgtype: "m.text",
        },
        room,
      }) as never,
    );
    assert.match(genericHtml, /填写你的答复/);
    assert.match(genericHtml, /<input/);

    const reviewItem = {
      task_id: "task-1",
      kind: "approval",
      question: TASK_REVIEW_QUESTION,
      attempt: 1,
      requested_at: "2026-12-21T00:00:00Z",
      resolved: false,
      submissionId: "submission-1",
    };
    const reviewModal = renderToStaticMarkup(
      E(Modal, {
        open: true,
        items: [reviewItem],
        index: 0,
        onIndexChange: () => undefined,
        onClose: () => undefined,
        onAnswered: () => undefined,
      }) as never,
    );
    assert.match(
      reviewModal,
      /该提交需在任务房的审批卡上批准或拒绝；文本答复不会生效。/,
    );
    assert.doesNotMatch(reviewModal, /自定义回答/);
    assert.doesNotMatch(reviewModal, /<textarea/);

    const genericModal = renderToStaticMarkup(
      E(Modal, {
        open: true,
        items: [
          {
            ...reviewItem,
            task_id: "task-2",
            question: "是否允许执行迁移？",
            submissionId: undefined,
          },
        ],
        index: 0,
        onIndexChange: () => undefined,
        onClose: () => undefined,
        onAnswered: () => undefined,
      }) as never,
    );
    assert.match(genericModal, /自定义回答/);
    assert.match(genericModal, /<textarea/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});
