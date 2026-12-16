// SSR component contract for the hierarchy selector:
// - project_node / human rows do not get an aggregate button;
// - team/project/agent rows get one, disabled when the node is unreadable or
//   unindexed;
// - PC/ReMe, 未索引, 不可读, 仅展示 labels are rendered.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "esbuild";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { parseKnowledgeHierarchy } from "../src/lib/knowledgeHierarchy.ts";
import type { KnowledgeScope } from "../src/lib/kbProbe.ts";

const here = path.dirname(fileURLToPath(import.meta.url));
const componentPath = path.join(
  here,
  "..",
  "src",
  "components",
  "KnowledgeHierarchySelector.tsx",
);

const Button = (p: Record<string, unknown>) =>
  React.createElement(
    "button",
    {
      "data-stub": "button",
      ...(typeof p["data-node-key"] === "string"
        ? { "data-node-key": p["data-node-key"] }
        : {}),
      disabled: p.disabled === true ? "disabled" : undefined,
    },
    p.children as React.ReactNode,
  );

const Tag = (p: Record<string, unknown>) =>
  React.createElement("span", { "data-tag": "1" }, p.children as React.ReactNode);

const antd = {
  Button,
  Tag,
  Typography: {
    Text: (p: Record<string, unknown>) =>
      React.createElement(
        "span",
        { "data-typography": "text" },
        p.children as React.ReactNode,
      ),
  },
};

(globalThis as Record<string, unknown>).window = {
  QwenPaw: {
    host: {
      React,
      antd,
      useLocale: () => "zh",
      useTheme: () => "light",
    },
  },
};

const stubs: Record<string, string> = {
  "../i18n": `
    export const useT = () => (text, vars) => {
      let out = text;
      if (vars) for (const [k, v] of Object.entries(vars)) out = out.split("{" + k + "}").join(String(v));
      return out;
    };
  `,
  "../theme": `
    export const useThemeColors = () => ({
      mode: "light", bg: "#fff", cardBg: "#fff", text: "#111",
      textSecondary: "#666", border: "#ddd", hoverBg: "#eee",
    });
  `,
};

const stubPlugin = {
  name: "knowledge-hierarchy-selector-stubs",
  setup(buildApi: {
    onResolve: (opts: { filter: RegExp }, cb: () => { path: string; namespace: string }) => void;
    onLoad: (
      opts: { filter: RegExp; namespace: string },
      cb: (args: { path: string }) => { contents: string; loader: "js" },
    ) => void;
  }) {
    for (const spec of Object.keys(stubs)) {
      const escaped = spec.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      buildApi.onResolve({ filter: new RegExp(`^${escaped}$`) }, () => ({
        path: spec,
        namespace: "hier-stub",
      }));
    }
    buildApi.onLoad(
      { filter: /.*/, namespace: "hier-stub" },
      (args) => ({ contents: stubs[args.path], loader: "js" }),
    );
  },
};

function scope(
  id: string,
  kind: string,
  indexedAt: string | undefined = "2026-12-16T00:00:00Z",
): KnowledgeScope {
  const s: KnowledgeScope = {
    id,
    kind,
    label: id.split(":")[1] || id,
    stale: false,
    capabilities: [],
  };
  if (indexedAt) s.indexedAt = indexedAt;
  return s;
}

function agent(id: string, scopeId: string = `agent:${id}`) {
  return {
    id,
    kind: "agent",
    label: id,
    scopeId,
    dataPlane: "reme",
    aggregatable: true,
    role: "worker",
    children: [],
  };
}

const raw = {
  humans: [
    {
      id: "alice",
      kind: "human",
      label: "Alice",
      scopeId: "human:alice",
      dataPlane: "pc",
      aggregatable: false,
      accessibleTeams: ["alpha"],
      children: [
        {
          id: "alpha",
          kind: "team",
          label: "Alpha",
          scopeId: "team:alpha",
          dataPlane: "pc",
          aggregatable: true,
          children: [
            {
              id: "p1",
              kind: "project",
              label: "Project One",
              scopeId: "project:p1",
              teamId: "alpha",
              dataPlane: "pc",
              aggregatable: true,
              children: [
                {
                  id: "n1",
                  kind: "project_node",
                  label: "Phase 1",
                  scopeId: null,
                  nodeType: "phase",
                  dataPlane: "pc",
                  aggregatable: false,
                  children: [],
                },
                agent("w1"),
                agent("w2"),
                agent("secret"),
              ],
            },
          ],
        },
      ],
    },
  ],
  teams: [
    {
      id: "alpha",
      kind: "team",
      label: "Alpha",
      scopeId: "team:alpha",
      dataPlane: "pc",
      aggregatable: true,
      children: [
        {
          id: "p1",
          kind: "project",
          label: "Project One",
          scopeId: "project:p1",
          teamId: "alpha",
          dataPlane: "pc",
          aggregatable: true,
          children: [
            {
              id: "n1",
              kind: "project_node",
              label: "Phase 1",
              scopeId: null,
              nodeType: "phase",
              dataPlane: "pc",
              aggregatable: false,
              children: [],
            },
            agent("w1"),
            agent("w2"),
            agent("secret"),
          ],
        },
      ],
    },
  ],
  projects: [
    {
      id: "p1",
      kind: "project",
      label: "Project One",
      scopeId: "project:p1",
      teamId: "alpha",
      dataPlane: "pc",
      aggregatable: true,
      children: [
        {
          id: "n1",
          kind: "project_node",
          label: "Phase 1",
          scopeId: null,
          nodeType: "phase",
          dataPlane: "pc",
          aggregatable: false,
          children: [],
        },
        agent("w1"),
        agent("w2"),
        agent("secret"),
      ],
    },
  ],
  projectNodesAvailable: true,
  warnings: [],
};

const scopes = [
  scope("human:alice", "human"),
  scope("team:alpha", "team"),
  scope("project:p1", "project"),
  scope("agent:w1", "agent"),
  scope("agent:w2", "agent", ""),
];

function aggButton(html: string, key: string): string {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(
    `<button[^>]*data-stub="button"[^>]*data-node-key="${escaped}"[^>]*>[\\s\\S]*?</button>`,
  );
  return html.match(re)?.[0] || "";
}

test("KnowledgeHierarchySelector: aggregate buttons only on aggregatable nodes and disabled when unavailable", async () => {
  const tmp = mkdtempSync(path.join(tmpdir(), "kb-hierarchy-selector-"));
  try {
    const outfile = path.join(tmp, "selector.mjs");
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
    const Selector = (await import(pathToFileURL(outfile).href)).default as (
      props: Record<string, unknown>,
    ) => React.ReactElement;
    const hierarchy = parseKnowledgeHierarchy(raw);
    const noop = () => undefined;
    const baseProps = {
      hierarchy,
      scopes,
      selectedScope: "",
      onSelectScope: noop,
      aggregateActive: false,
      aggregateKey: "",
      onAggregate: noop,
      onClearAggregate: noop,
    };

    const teamsHtml = renderToStaticMarkup(
      React.createElement(Selector, {
        ...baseProps,
        root: "teams",
        onRootChange: noop,
      }) as never,
    );
    assert.match(teamsHtml, /Alpha/);
    assert.match(teamsHtml, /Project One/);
    assert.match(teamsHtml, /Phase 1/);
    assert.match(teamsHtml, /ReMe/);
    assert.match(teamsHtml, /PC/);
    assert.match(teamsHtml, /未索引/);
    assert.match(teamsHtml, /不可读/);
    assert.match(teamsHtml, /仅展示/);
    // team / project / indexed agent aggregate buttons are enabled.
    for (const key of [
      "team:alpha",
      "team:alpha/project:p1",
      "team:alpha/project:p1/agent:w1",
    ]) {
      const btn = aggButton(teamsHtml, key);
      assert.ok(btn, `aggregate button for ${key}`);
      assert.match(btn, /聚合/);
      assert.doesNotMatch(btn, /disabled/, key);
    }
    // Unindexed / unreadable agents still have the button, but disabled.
    for (const key of [
      "team:alpha/project:p1/agent:w2",
      "team:alpha/project:p1/agent:secret",
    ]) {
      const btn = aggButton(teamsHtml, key);
      assert.ok(btn, `aggregate button for ${key}`);
      assert.match(btn, /disabled/, key);
    }
    // Project node contributes no KB scope; never gets an aggregate button.
    assert.equal(
      aggButton(teamsHtml, "team:alpha/project:p1/project_node:n1"),
      "",
    );

    const humansHtml = renderToStaticMarkup(
      React.createElement(Selector, {
        ...baseProps,
        root: "humans",
        onRootChange: noop,
      }) as never,
    );
    // Human row itself has no aggregate affordance; its child team does.
    assert.equal(aggButton(humansHtml, "human:alice"), "");
    assert.ok(aggButton(humansHtml, "human:alice/team:alpha"));
    assert.match(humansHtml, /个人（human）/);

    const projectsHtml = renderToStaticMarkup(
      React.createElement(Selector, {
        ...baseProps,
        root: "projects",
        onRootChange: noop,
      }) as never,
    );
    assert.ok(aggButton(projectsHtml, "project:p1"));
    assert.equal(aggButton(projectsHtml, "project:p1/project_node:n1"), "");
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});
