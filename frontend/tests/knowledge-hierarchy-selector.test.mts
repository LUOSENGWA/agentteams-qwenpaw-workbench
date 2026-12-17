// Cascade selector interaction contract (jsdom + native <select> antd stub):
// - one Select per relationship level: plane → affiliation → object → children;
// - changing an upper level resets lower selections;
// - mixed-kind children are grouped with kind labels;
// - unreadable/unindexed leaf options are disabled; containers without their
//   own scope remain navigable and are labelled as grouping levels;
// - every selected hierarchy row toggles aggregation of its full subtree for
//   the active plane, including human/project_node/leaf scopes; the next and
//   deeper selects are disabled while on; labels follow the active plane;
// - at most one row aggregates.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "esbuild";
import { JSDOM } from "jsdom";

import {
  defaultHierarchyChainForNodes,
  firstOpenableHierarchyPath,
  hierarchyChainKey,
  hierarchyPathForKey,
  hierarchyPathForScope,
  hierarchyScopeForChain,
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
        children: [agent("n1a")],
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
  scope("agent:n1a", "agent", ""),
  scope("agent:atp2-133850-lead", "agent"),
];

test("knowledge hierarchy cascade: level-by-level selects, reset, grouping, labels, row-level subtree aggregation", async () => {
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
        style: p.style,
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
        "data-aggregate-node": p["data-aggregate-node"] as string | undefined,
        "data-aggregate-count": p["data-aggregate-count"] as
          | string
          | undefined,
        "aria-pressed": p["aria-pressed"] as boolean | undefined,
        style: p.style,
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
      const [selected, setSelected] = React.useState(
        hierarchyChainKey(hierarchyPathForScope(hierarchy, "teams", "agent:w1")),
      );
      const [aggregateNode, setAggregateNode] = React.useState<unknown>(null);
      const onRootChange = (next: "teams" | "humans" | "projects") => {
        setRootKind(next);
        setAggregateNode(null);
        const chain = defaultHierarchyChainForNodes(
          hierarchy[next],
          scopesMap,
          plane,
        );
        setSelected(hierarchyChainKey(chain));
      };
      const onPlaneChange = (next: "all" | "pc" | "reme") => {
        setPlane(next);
        setAggregateNode(null);
      };
      const onSelectNode = (node: { scopeId?: string | null }, key: string) => {
        setSelected(key);
        setAggregateNode(null);
      };
      return React.createElement(Selector, {
        hierarchy,
        scopes,
        root: rootKind,
        onRootChange,
        plane,
        onPlaneChange,
        selectedNodeKey: selected,
        onSelectNode,
        aggregateNode,
        onAggregate: (node: unknown) => setAggregateNode(node),
        onClearAggregate: () => setAggregateNode(null),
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
    const aggregateButton = (nodeId: string) =>
      (Array.from(container.querySelectorAll("button")) as HTMLButtonElement[]).find(
        (b) => b.getAttribute("data-aggregate-node") === nodeId,
      );
    const activeAggregates = () =>
      Array.from(
        container.querySelectorAll('button[aria-pressed="true"]'),
      ) as HTMLButtonElement[];
    const change = async (index: number, value: string) => {
      await act(async () => {
        const select = selects()[index];
        assert.ok(select, `select #${index} exists`);
        select.value = value;
        select.dispatchEvent(new win.Event("change", { bubbles: true }));
      });
    };
    const clickAggregate = async (nodeId: string) => {
      const btn = aggregateButton(nodeId);
      assert.ok(btn, `aggregate toggle for ${nodeId}`);
      await act(async () => {
        btn!.click();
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

    // Responsive structure: flexible selects inside wrapping rows, no fixed
    // width/minWidth on the long select.
    assert.match(selects()[2].style.flex, /1 1 260px/);
    assert.equal(selects()[2].style.width, "");
    assert.equal(selects()[2].parentElement?.style.flexWrap, "wrap");

    const groups = Array.from(
      selects()[4].querySelectorAll("optgroup"),
    ).map((g) => g.getAttribute("label"));
    assert.deepEqual(groups, ["项目节点", "智能体"]);
    const phase = opt(selects()[4], "Phase 1");
    // project_node is now navigable/aggregatable when it has descendant scopes.
    // Grouping-only container whose descendant scopes are all ReMe is
    // labelled ReMe (not the container plane PC).
    assert.ok(
      phase &&
        phase.textContent?.includes("ReMe") &&
        phase.textContent?.includes("仅分组") &&
        phase.textContent?.includes("可聚合 1 个 scope"),
    );
    assert.doesNotMatch(phase?.textContent || "", /PC/);
    assert.equal(phase?.disabled, false);
    const w2 = opt(selects()[4], "w2");
    assert.ok(w2 && w2.textContent?.includes("未索引"));
    assert.equal(w2?.disabled, true);
    const secret = opt(selects()[4], "secret");
    assert.ok(secret && secret.textContent?.includes("不可读"));
    assert.equal(secret?.disabled, true);
    // Container labels without an own openable scope say "仅分组", not
    // "不可读"; teammate groups and leaf agents keep their leaf status.
    const atp2Label = opt(selects()[2], "atp2-133850-team");
    assert.ok(atp2Label && atp2Label.textContent?.includes("仅分组"));
    assert.doesNotMatch(atp2Label?.textContent || "", /不可读/);

    // Every selected level can aggregate its full subtree, including the leaf
    // agent's own scope; Beta is not selected yet.
    assert.ok(aggregateButton("alpha"));
    assert.equal(aggregateButton("alpha")?.disabled, false);
    assert.equal(aggregateButton("alpha")?.getAttribute("data-aggregate-count"), "5");
    assert.equal(aggregateButton("beta"), undefined);
    assert.ok(aggregateButton("p1"));
    assert.equal(aggregateButton("p1")?.disabled, false);
    assert.equal(aggregateButton("p1")?.getAttribute("data-aggregate-count"), "4");
    assert.ok(aggregateButton("w1"));
    assert.equal(aggregateButton("w1")?.getAttribute("data-aggregate-count"), "1");
    assert.equal(aggregateButton("w1")?.textContent?.trim(), "聚合 (1)");
    assert.equal(activeAggregates().length, 0);

    // p1 aggregates its whole subtree (own project scope + agents); the
    // next-level selector is disabled, while the row above stays usable.
    await clickAggregate("p1");
    assert.equal(activeAggregates().length, 1);
    assert.equal(aggregateButton("p1")?.textContent?.trim(), "聚合中 (4)");
    assert.equal(aggregateButton("p1")?.getAttribute("aria-pressed"), "true");
    assert.equal(selects()[2].disabled, false);
    assert.equal(selects()[3].disabled, false);
    assert.equal(selects()[4].disabled, true);
    // Turn it off: the cascade recovers.
    await clickAggregate("p1");
    assert.equal(activeAggregates().length, 0);
    assert.equal(selects()[4].disabled, false);

    // Switching to an upper row's toggle cannot leave two active.
    await clickAggregate("p1");
    await clickAggregate("alpha");
    assert.equal(activeAggregates().length, 1);
    assert.equal(aggregateButton("alpha")?.textContent?.trim(), "聚合中 (5)");
    assert.equal(aggregateButton("p1")?.textContent?.trim(), "聚合 (4)");
    assert.equal(aggregateButton("p1")?.disabled, true);
    assert.equal(selects()[3].disabled, true);
    assert.equal(selects()[4].disabled, true);

    // Changing an upper scope selection closes aggregation automatically.
    await change(2, "1");
    assert.equal(aggregateButton("alpha"), undefined);
    assert.ok(aggregateButton("beta"));
    assert.equal(aggregateButton("beta")?.getAttribute("data-aggregate-count"), "1");
    assert.equal(activeAggregates().length, 0);
    assert.equal(selects().length, 3);
    assert.equal(selects()[2].value, "1");

    // Re-select Alpha; activating then switching affiliation closes it.
    await change(2, "0");
    assert.equal(selects().length, 4);
    await clickAggregate("alpha");
    await change(1, "humans");
    assert.equal(activeAggregates().length, 0);
    assert.equal(selects().length, 5);
    const aliceLabel = opt(selects()[2], "Alice");
    assert.ok(aliceLabel && aliceLabel.textContent?.includes("仅分组"));
    assert.doesNotMatch(aliceLabel?.textContent || "", /不可读/);
    // A single human row aggregates its own full PC subtree; the child team
    // row does too.
    assert.ok(aggregateButton("alice"));
    assert.equal(aggregateButton("alice")?.getAttribute("data-aggregate-count"), "5");
    assert.ok(aggregateButton("alpha"));
    assert.equal(aggregateButton("alpha")?.disabled, false);
    assert.match(container.textContent || "", /Alice \/ Alpha/);

    // Root projects: auto-select the own-openable project; its next-level
    // agent row toggle is available.
    await change(1, "projects");
    assert.equal(selects().length, 4);
    assert.equal(selects()[2].value, "0");
    assert.ok(aggregateButton("p1"));
    assert.equal(aggregateButton("p1")?.disabled, false);

    // ReMe: root humans auto-drills to the readable ReMe agent.  Every
    // selected level (human/team/project/agent) is labelled ReMe rather than
    // PC and exposes its subtree aggregate count.
    await change(0, "reme");
    await change(1, "humans");
    assert.equal(selects()[0].value, "reme");
    assert.equal(selects().length, 6);
    const aliceReme = opt(selects()[2], "Alice");
    assert.ok(
      aliceReme &&
        aliceReme.textContent?.includes("ReMe") &&
        aliceReme.textContent?.includes("仅分组") &&
        aliceReme.textContent?.includes("可聚合 3 个 scope"),
    );
    assert.doesNotMatch(aliceReme?.textContent || "", /PC/);
    const alphaReme = opt(selects()[3], "Alpha");
    assert.ok(alphaReme && alphaReme.textContent?.includes("ReMe"));
    assert.doesNotMatch(alphaReme?.textContent || "", /PC/);
    const projectReme = opt(selects()[4], "Project One");
    assert.ok(projectReme && projectReme.textContent?.includes("ReMe"));
    assert.doesNotMatch(projectReme?.textContent || "", /PC/);
    const agentReme = opt(selects()[5], "w1");
    assert.ok(agentReme && agentReme.textContent?.includes("ReMe"));
    assert.doesNotMatch(agentReme?.textContent || "", /PC/);
    assert.equal(aggregateButton("alice")?.getAttribute("data-aggregate-count"), "3");
    assert.equal(aggregateButton("alpha")?.getAttribute("data-aggregate-count"), "3");
    assert.equal(aggregateButton("p1")?.getAttribute("data-aggregate-count"), "3");
    assert.equal(aggregateButton("w1")?.getAttribute("data-aggregate-count"), "1");

    // project_node under ReMe is a selectable, aggregatable grouping level.
    const phaseReme = opt(selects()[5], "Phase 1");
    assert.ok(
      phaseReme &&
        phaseReme.textContent?.includes("ReMe") &&
        phaseReme.textContent?.includes("仅分组") &&
        phaseReme.textContent?.includes("可聚合 1 个 scope"),
    );
    assert.equal(phaseReme?.disabled, false);
    await change(5, "0");
    assert.match(container.textContent || "", /Alice \/ Alpha \/ Project One \/ Phase 1/);
    assert.equal(selects().length, 7);
    assert.equal(aggregateButton("n1")?.getAttribute("data-aggregate-count"), "1");
    assert.equal(aggregateButton("alice")?.getAttribute("data-aggregate-count"), "3");

    // PC path still works: the PC team/project chain opens its own scopes while
    // ReMe-only descendants are disabled as having no PC data.
    await change(0, "pc");
    await change(1, "teams");
    assert.equal(selects()[0].value, "pc");
    assert.equal(selects().length, 4);
    const alphaPc = opt(selects()[2], "Alpha");
    assert.ok(alphaPc && alphaPc.textContent?.includes("PC"));
    const fallbackAtp2Pc = opt(selects()[2], "atp2-133850-team");
    assert.ok(
      fallbackAtp2Pc &&
        fallbackAtp2Pc.textContent?.includes("当前数据面无数据"),
    );
    assert.equal(fallbackAtp2Pc?.disabled, true);
    const fallbackProjectPc = opt(selects()[3], "Project One");
    assert.ok(
      fallbackProjectPc && fallbackProjectPc.textContent?.includes("PC"),
    );
    assert.equal(fallbackProjectPc?.disabled, false);
    await change(3, "0");
    assert.equal(selects().length, 5);
    assert.ok(aggregateButton("alpha"));
    assert.equal(aggregateButton("alpha")?.getAttribute("data-aggregate-count"), "2");
    assert.ok(aggregateButton("p1"));
    assert.equal(aggregateButton("p1")?.getAttribute("data-aggregate-count"), "1");
    const phasePc = opt(selects()[4], "Phase 1");
    assert.ok(phasePc && phasePc.textContent?.includes("当前数据面无数据"));
    assert.equal(phasePc?.disabled, true);
    const w1Pc = opt(selects()[4], "w1");
    assert.ok(
      w1Pc &&
        w1Pc.textContent?.includes("ReMe") &&
        w1Pc.textContent?.includes("当前数据面无数据"),
    );
    assert.equal(w1Pc?.disabled, true);

    // ReMe data plane + a team whose own scope is absent: select the team,
    // drill to its readable agent, then turn on the team row's aggregate.
    const atp2Aggregated: string[] = [];
    function DataPlaneHarness() {
      const [rootKind, setRootKind] = React.useState("teams");
      const [plane, setPlane] = React.useState("reme");
      const [selected, setSelected] = React.useState(
        hierarchyChainKey(
          hierarchyPathForKey(hierarchy, "teams", "team:atp2-133850-team"),
        ),
      );
      const [aggregateNode, setAggregateNode] = React.useState<unknown>(null);
      const onRootChange = (next: "teams" | "humans" | "projects") => {
        setRootKind(next);
        setAggregateNode(null);
        const chain = defaultHierarchyChainForNodes(hierarchy[next], scopesMap, plane);
        setSelected(hierarchyChainKey(chain));
      };
      const onPlaneChange = (next: "all" | "pc" | "reme") => {
        setPlane(next);
        setAggregateNode(null);
        const path = hierarchyPathForKey(hierarchy, rootKind, selected);
        let kept = truncateHierarchyChainForPlane(path, scopesMap, next);
        if (
          kept.length > 0 &&
          !hierarchyScopeForChain(kept, scopesMap, next)
        ) {
          const last = kept[kept.length - 1];
          const desc = firstOpenableHierarchyPath(last.children, scopesMap, next);
          if (desc.length > 0) kept = [...kept, ...desc];
        }
        if (kept.length > 0) {
          setSelected(hierarchyChainKey(kept));
        } else {
          const chain = defaultHierarchyChainForNodes(
            hierarchy[rootKind],
            scopesMap,
            next,
          );
          setSelected(hierarchyChainKey(chain));
        }
      };
      const onSelectNode = (node: { scopeId?: string | null }, key: string) => {
        setSelected(key);
        setAggregateNode(null);
      };
      return React.createElement(Selector, {
        hierarchy,
        scopes,
        root: rootKind,
        onRootChange,
        plane,
        onPlaneChange,
        selectedNodeKey: selected,
        onSelectNode,
        aggregateNode,
        onAggregate: (node: { id: string }) => {
          atp2Aggregated.push(node.id);
          setAggregateNode(node);
        },
        onClearAggregate: () => setAggregateNode(null),
      });
    }
    await act(async () => {
      root!.render(React.createElement(DataPlaneHarness));
    });
    assert.equal(selects()[0].value, "reme");
    assert.equal(selects()[2].value, "2", "atp2 team selected at object level");
    const atp2LabelReme = opt(selects()[2], "atp2-133850-team");
    assert.ok(
      atp2LabelReme &&
        atp2LabelReme.textContent?.includes("ReMe") &&
        atp2LabelReme.textContent?.includes("仅分组") &&
        atp2LabelReme.textContent?.includes("可聚合 1 个 scope"),
    );
    assert.doesNotMatch(atp2LabelReme?.textContent || "", /PC/);
    const leadOption = opt(selects()[3], "atp2-133850-lead");
    assert.ok(leadOption && leadOption.textContent?.includes("ReMe"));
    assert.equal(leadOption?.disabled, false);

    // team atp2 (own scope absent) → agent atp2-133850-lead → the team row's
    // aggregate toggle aggregates its subtree agent scopes.
    await change(3, "0");
    assert.match(container.textContent || "", /atp2-133850-team \/ atp2-133850-lead/);
    assert.ok(aggregateButton("atp2-133850-team"));
    await clickAggregate("atp2-133850-team");
    assert.deepEqual(atp2Aggregated, ["atp2-133850-team"]);
    assert.equal(activeAggregates().length, 1);
    assert.equal(selects()[3].disabled, true);
    assert.equal(selects()[0].disabled, false);

    // Switch to PC while aggregating: aggregate closes; the ReMe-only team is
    // disabled/no-data under PC and the cascade falls back to the first PC
    // openable top-level scope.
    await change(0, "pc");
    assert.equal(activeAggregates().length, 0);
    assert.equal(selects()[0].value, "pc");
    assert.equal(selects().length, 4);
    assert.equal(selects()[2].value, "0", "PC fallback selects the PC team");
    const atp2Pc = opt(selects()[2], "atp2-133850-team");
    assert.ok(atp2Pc && atp2Pc.textContent?.includes("当前数据面无数据"));
    assert.equal(atp2Pc?.disabled, true);
    assert.equal(aggregateButton("atp2-133850-team"), undefined);
    assert.ok(aggregateButton("alpha"));
    assert.equal(aggregateButton("alpha")?.getAttribute("data-aggregate-count"), "2");
    const projectPc = opt(selects()[3], "Project One");
    assert.ok(projectPc && projectPc.textContent?.includes("PC"));
    assert.equal(projectPc?.disabled, false);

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
        selectedNodeKey: selected,
        onSelectNode: (node: { scopeId?: string | null }, key: string) =>
          setSelected(key),
        aggregateNode: null,
        onAggregate: noop,
        onClearAggregate: noop,
      });
    }
    await act(async () => {
      root!.render(React.createElement(EmptyHarness));
    });
    assert.equal(selects().length, 2);
    assert.match(container.textContent || "", /该入口下没有可见资源/);
    assert.equal(container.querySelectorAll("button").length, 0);
  } finally {
    if (root) {
      await act(async () => root!.unmount());
    }
    win.document.body.innerHTML = "";
    dom.window.close();
    rmSync(tmp, { recursive: true, force: true });
  }
});
