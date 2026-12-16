// Cascade selector interaction contract (jsdom + native <select> antd stub):
// - one Select per relationship level: entry kind → object → next level(s);
// - changing an upper level resets lower selections;
// - mixed-kind children are grouped with kind labels;
// - unreadable/unindexed/project_node options are disabled;
// - aggregate is a single action for the deepest selected node (team/project/
//   agent only; human and project_node never).
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "esbuild";
import { JSDOM } from "jsdom";

import {
  firstUsableHierarchyRootNode,
  hierarchyPathForScope,
  parseKnowledgeHierarchy,
  scopeById,
  truncateHierarchyChainForPlane,
} from "../src/lib/knowledgeHierarchy.ts";
import type { KnowledgeScope } from "../src/lib/kbProbe.ts";

const here = path.dirname(fileURLToPath(import.meta.url));
const componentPath = path.join(
  here,
  "..",
  "src",
  "components",
  "KnowledgeHierarchySelector.tsx",
);

const stubs: Record<string, string> = {
  "../i18n": `
    export const useT = () => (text, vars) => {
      let out = text;
      if (vars) for (const [k, v] of Object.entries(vars)) out = out.split("{" + k + "}").join(String(v));
      return out;
    };
  `,
};

const stubPlugin = {
  name: "kb-hierarchy-selector-stubs",
  setup(buildApi: {
    onResolve: (opts: { filter: RegExp }, cb: () => { path: string; namespace: string }) => void;
    onLoad: (
      opts: { filter: RegExp; namespace: string },
      cb: (args: { path: string }) => { contents: string; loader: "js" },
    ) => void;
  }) {
    buildApi.onResolve({ filter: /^\.\.\/i18n$/ }, () => ({
      path: "../i18n",
      namespace: "hier-stub",
    }));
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

function fixture() {
  const project = {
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
  };
  const alpha = {
    id: "alpha",
    kind: "team",
    label: "Alpha",
    scopeId: "team:alpha",
    dataPlane: "pc",
    aggregatable: true,
    children: [project],
  };
  const beta = {
    id: "beta",
    kind: "team",
    label: "Beta",
    scopeId: "team:beta",
    dataPlane: "pc",
    aggregatable: true,
    children: [],
  };
  const atp2 = {
    id: "atp2-133850-team",
    kind: "team",
    label: "atp2-133850-team",
    scopeId: "team:atp2-133850-team",
    dataPlane: "pc",
    aggregatable: true,
    children: [agent("atp2-133850-lead")],
  };
  const alice = {
    id: "alice",
    kind: "human",
    label: "Alice",
    scopeId: "human:alice",
    dataPlane: "pc",
    aggregatable: false,
    accessibleTeams: ["alpha"],
    children: [alpha],
  };
  return parseKnowledgeHierarchy({
    humans: [alice],
    teams: [alpha, beta, atp2],
    projects: [project],
    projectNodesAvailable: true,
    warnings: [],
  });
}

const scopes: KnowledgeScope[] = [
  // human:alice intentionally absent: a human container without its own
  // readable scope must still expose its teams/agents.
  scope("team:alpha", "team"),
  scope("team:beta", "team"),
  scope("project:p1", "project"),
  scope("agent:w1", "agent"),
  scope("agent:w2", "agent", ""),
  scope("agent:atp2-133850-lead", "agent"),
];

test("knowledge hierarchy cascade: level-by-level selects, reset, grouping, disabled, aggregate current node", async () => {
  // ── jsdom + host shims ───────────────────────────────────────────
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

  const React = (await import("react")).default;
  const Select = (p: Record<string, unknown>) => {
    const options = Array.isArray(p.options)
      ? (p.options as Array<Record<string, unknown>>)
      : [];
    const flat: Array<Record<string, unknown>> = [];
    const children: React.ReactNode[] = [];
    if (typeof p.placeholder === "string" && p.placeholder) {
      children.push(
        React.createElement("option", { key: "__placeholder", value: "" }, p.placeholder),
      );
    }
    for (const opt of options) {
      if (Array.isArray(opt.options)) {
        const groupOptions = (opt.options as Array<Record<string, unknown>>).map((child) => {
          flat.push(child);
          return React.createElement(
            "option",
            {
              key: `g-${String(child.value)}`,
              value: String(child.value),
              disabled: child.disabled === true || undefined,
            },
            String(child.label ?? ""),
          );
        });
        children.push(
          React.createElement(
            "optgroup",
            { key: `g-${String(opt.label)}`, label: String(opt.label ?? "") },
            groupOptions,
          ),
        );
      } else {
        flat.push(opt);
        children.push(
          React.createElement(
            "option",
            {
              key: `o-${String(opt.value)}`,
              value: String(opt.value),
              disabled: opt.disabled === true || undefined,
            },
            String(opt.label ?? ""),
          ),
        );
      }
    }
    const value = p.value === undefined || p.value === null ? "" : String(p.value);
    return React.createElement(
      "select",
      {
        "data-show-search": p.showSearch === true ? "1" : "0",
        "data-option-filter": String(p.optionFilterProp || ""),
        "data-placeholder": String(p.placeholder || ""),
        disabled: p.disabled === true || undefined,
        value,
        onChange: (event: { target: { value: string } }) => {
          const raw = event.target.value;
          if (raw === "") {
            (p.onChange as ((v: unknown) => void) | undefined)?.(undefined);
            return;
          }
          const found = flat.find((item) => String(item.value) === raw);
          (p.onChange as ((v: unknown) => void) | undefined)?.(
            found ? found.value : raw,
          );
        },
      },
      children,
    );
  };
  const Button = (p: Record<string, unknown>) =>
    React.createElement(
      "button",
      {
        "data-stub": "button",
        type: "button",
        disabled: p.disabled === true || undefined,
        onClick: p.onClick as (() => void) | undefined,
      },
      p.children as React.ReactNode,
    );
  const Tag = (p: Record<string, unknown>) =>
    React.createElement("span", { "data-tag": "1" }, p.children as React.ReactNode);
  const antd = {
    Select,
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
  (win as unknown as { QwenPaw: unknown }).QwenPaw = {
    host: {
      React,
      antd,
      useLocale: () => "zh",
      useTheme: () => "light",
    },
  };
  const { createRoot } = await import("react-dom/client");
  const act = React.act as (cb: () => Promise<void> | void) => Promise<void>;

  const tmp = mkdtempSync(path.join(tmpdir(), "kb-hierarchy-cascade-"));
  const container = win.document.createElement("div");
  win.document.body.appendChild(container);
  let root: { render: (node: unknown) => void; unmount: () => void } | null = null;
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
    const hierarchy = fixture();
    const scopesMap = scopeById(scopes);
    const noop = () => undefined;

    function Harness() {
      const [rootKind, setRootKind] = React.useState("teams");
      const [plane, setPlane] = React.useState("all");
      const [selected, setSelected] = React.useState("agent:w1");
      const onRootChange = (next: "teams" | "humans" | "projects") => {
        setRootKind(next);
        const node = firstUsableHierarchyRootNode(
          hierarchy[next],
          scopesMap,
          plane,
        );
        setSelected(node?.scopeId || "");
      };
      const onPlaneChange = (next: "all" | "pc" | "reme") => setPlane(next);
      return React.createElement(Selector, {
        hierarchy,
        scopes,
        root: rootKind,
        onRootChange,
        plane,
        onPlaneChange,
        selectedNodeScope: selected,
        onSelectNode: (node: { scopeId?: string | null }) =>
          setSelected(node.scopeId || ""),
        aggregateActive: false,
        onAggregate: noop,
        onClearAggregate: noop,
      });
    }

    root = createRoot(container);
    await act(async () => {
      root!.render(React.createElement(Harness));
    });

    const selects = () =>
      Array.from(container.querySelectorAll("select")) as HTMLSelectElement[];
    const options = (select: HTMLSelectElement) =>
      Array.from(select.querySelectorAll("option"));
    const opt = (select: HTMLSelectElement, includes: string) =>
      options(select).find((o) => (o.textContent || "").includes(includes));
    const button = (text: string) =>
      (Array.from(container.querySelectorAll("button")) as HTMLButtonElement[]).find(
        (b) => (b.textContent || "").trim() === text,
      );
    const change = async (index: number, value: string) => {
      await act(async () => {
        const select = selects()[index];
        assert.ok(select, `select #${index} exists`);
        select.value = value;
        select.dispatchEvent(new win.Event("change", { bubbles: true }));
      });
    };

    // Initial chain: teams → Alpha → Project One → w1.
    // Selects: data plane, affiliation, team, project, agent = 5.
    assert.equal(selects().length, 5);
    assert.deepEqual(
      options(selects()[0]).map((o) => o.textContent),
      ["全部", "PC", "ReMe"],
    );
    assert.ok(selects().every((s) => s.getAttribute("data-show-search") === "1"));
    assert.ok(selects().every((s) => s.getAttribute("data-option-filter") === "label"));
    assert.match(container.textContent || "", /Alpha \/ Project One \/ w1/);
    assert.equal(selects()[0].value, "all");
    assert.equal(selects()[2].value, "0", "Alpha selected at object level");
    assert.equal(selects()[3].value, "0", "Project One selected at next level");
    assert.equal(selects()[4].value, "1", "w1 selected at agent level");

    const groups = Array.from(
      selects()[4].querySelectorAll("optgroup"),
    ).map((g) => g.getAttribute("label"));
    assert.deepEqual(groups, ["项目节点", "智能体"]);
    const phase = opt(selects()[4], "Phase 1");
    assert.ok(phase && phase.textContent?.includes("PC") && phase.textContent?.includes("仅展示"));
    assert.equal(phase?.disabled, true);
    const w2 = opt(selects()[4], "w2");
    assert.ok(w2 && w2.textContent?.includes("未索引"));
    assert.equal(w2?.disabled, true);
    const secret = opt(selects()[4], "secret");
    assert.ok(secret && secret.textContent?.includes("不可读"));
    assert.equal(secret?.disabled, true);
    assert.ok(button("聚合"), "aggregate button for current agent w1");
    assert.equal(button("聚合")?.disabled, false);

    // Change level-2 object to Beta (no children): lower levels vanish.
    await change(2, "1");
    assert.equal(selects().length, 3);
    assert.equal(selects()[2].value, "1");
    assert.ok(button("聚合"), "team Beta can still aggregate");
    assert.equal(button("聚合")?.disabled, false);

    // Go back to Alpha: the lower selects reappear empty (reset).
    await change(2, "0");
    assert.equal(selects().length, 4);
    assert.equal(selects()[2].value, "0");
    assert.equal(selects()[3].value, "", "project level reset after changing team");

    await change(3, "0");
    assert.equal(selects().length, 5);
    assert.equal(selects()[3].value, "0");
    assert.equal(selects()[4].value, "", "agent level reset after changing project");

    await change(4, "1");
    assert.equal(selects().length, 5);
    assert.equal(selects()[4].value, "1");
    assert.ok(button("聚合"));

    // Root change to humans: Alice selected, no aggregate button (human).
    await change(1, "humans");
    assert.equal(selects().length, 4);
    assert.equal(selects()[2].value, "0");
    assert.equal(selects()[3].value, "", "team level reset after changing root");
    assert.match(container.textContent || "", /Alice/);
    assert.equal(button("聚合"), undefined, "human node itself is not aggregatable");

    // Human's child team is aggregatable.
    await change(3, "0");
    assert.equal(selects().length, 5);
    assert.ok(button("聚合"));
    assert.equal(button("聚合")?.disabled, false);

    // Root change to projects: auto-select first project; aggregate available.
    await change(1, "projects");
    assert.equal(selects().length, 4);
    assert.equal(selects()[2].value, "0");
    assert.ok(button("聚合"));

    // ReMe data plane + a team whose own scope is absent: container navigates
    // to its readable agent and can aggregate that ReMe descendant.
    const aggregated: string[] = [];
    function DataPlaneHarness() {
      const [rootKind, setRootKind] = React.useState("teams");
      const [plane, setPlane] = React.useState("reme");
      const [selected, setSelected] = React.useState("team:atp2-133850-team");
      const onRootChange = (next: "teams" | "humans" | "projects") => {
        setRootKind(next);
        const node = firstUsableHierarchyRootNode(hierarchy[next], scopesMap, plane);
        setSelected(node?.scopeId || "");
      };
      const onPlaneChange = (next: "all" | "pc" | "reme") => {
        setPlane(next);
        const path = hierarchyPathForScope(
          hierarchy,
          rootKind,
          selected,
        );
        const kept = truncateHierarchyChainForPlane(path, scopesMap, next);
        if (kept.length > 0) {
          setSelected(kept[kept.length - 1].scopeId || "");
        } else {
          const node = firstUsableHierarchyRootNode(hierarchy[rootKind], scopesMap, next);
          setSelected(node?.scopeId || "");
        }
      };
      return React.createElement(Selector, {
        hierarchy,
        scopes,
        root: rootKind,
        onRootChange,
        plane,
        onPlaneChange,
        selectedNodeScope: selected,
        onSelectNode: (node: { scopeId?: string | null }) =>
          setSelected(node.scopeId || ""),
        aggregateActive: false,
        onAggregate: (node: { id: string }) => aggregated.push(node.id),
        onClearAggregate: noop,
      });
    }
    await act(async () => {
      root!.render(React.createElement(DataPlaneHarness));
    });
    assert.equal(selects()[0].value, "reme");
    assert.equal(selects()[2].value, "2", "atp2 team selected at object level");
    const leadOption = opt(selects()[3], "atp2-133850-lead");
    assert.ok(leadOption && leadOption.textContent?.includes("ReMe"));
    assert.equal(leadOption?.disabled, false);
    assert.ok(button("聚合"));
    assert.equal(button("聚合")?.disabled, false);
    await act(async () => {
      button("聚合")?.click();
    });
    assert.deepEqual(aggregated, ["atp2-133850-team"]);

    // Select the readable agent, then switch to PC: the leaf is filtered out
    // and the team container remains; its PC aggregate set is empty.
    await change(3, "0");
    assert.match(container.textContent || "", /atp2-133850-team \/ atp2-133850-lead/);
    await change(0, "pc");
    assert.equal(selects()[0].value, "pc");
    assert.equal(selects().length, 4);
    const leadPc = opt(selects()[3], "atp2-133850-lead");
    assert.ok(leadPc);
    assert.equal(leadPc?.disabled, true);
    assert.match(leadPc?.textContent || "", /当前数据面不可选/);
    assert.ok(button("聚合"));
    assert.equal(button("聚合")?.disabled, true);

    // Empty entry: projects empty → empty hint, no object select.
    const emptyHierarchy = parseKnowledgeHierarchy({
      humans: hierarchy.humans,
      teams: hierarchy.teams,
      projects: [],
      projectNodesAvailable: true,
      warnings: [],
    });
    function EmptyHarness() {
      const [rootKind, setRootKind] = React.useState("projects");
      const [selected, setSelected] = React.useState("");
      return React.createElement(Selector, {
        hierarchy: emptyHierarchy,
        scopes,
        root: rootKind,
        onRootChange: (next: "teams" | "humans" | "projects") => {
          setRootKind(next);
          setSelected("");
        },
        plane: "all",
        onPlaneChange: noop,
        selectedNodeScope: selected,
        onSelectNode: (node: { scopeId?: string | null }) =>
          setSelected(node.scopeId || ""),
        aggregateActive: false,
        onAggregate: noop,
        onClearAggregate: noop,
      });
    }
    await act(async () => {
      root!.render(React.createElement(EmptyHarness));
    });
    assert.equal(selects().length, 2);
    assert.match(container.textContent || "", /该入口下没有可见资源/);
    assert.equal(button("聚合"), undefined);
  } finally {
    if (root) {
      await act(async () => root!.unmount());
    }
    win.document.body.innerHTML = "";
    dom.window.close();
    rmSync(tmp, { recursive: true, force: true });
  }
});
