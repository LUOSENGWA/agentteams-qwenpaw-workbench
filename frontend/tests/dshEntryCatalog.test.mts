// DSH entry catalog grouping/filter/count + refresh helper tests
// (node --test; Node type stripping).
// Run: cd frontend && node --test tests/dshEntryCatalog.test.mts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import {
  buildDshEntryCatalog,
  dshEntryCatalogCounts,
  dshEntryDisplayName,
  dshEntryIsModelManaged,
  dshEntryReadonlyReason,
  dshFieldDisplayName,
  dshPluginDisplayName,
} from "../src/lib/dshEntryCatalog.ts";
import { dshEntryHasPatch } from "../src/lib/dshEntryDraft.ts";
import {
  DSH_ENTRY_WRITE_TAGS,
  DSH_PLUGIN_OPERATION_TAGS,
  dshInventoryHashChanged,
  dshSurfaceIdentityChanged,
} from "../src/lib/dshSurfaceRefresh.ts";

const entries = [
  {
    id: "alpha",
    name: "@deepseek-ai/dsh-alpha",
    status: "schema",
    writable: true,
    fields: ["x", "mode"],
    enums: { mode: ["on", "off"] },
    descriptions: { mode: "Mode help" },
  },
  {
    id: "beta",
    name: "@deepseek-ai/dsh-alpha",
    status: "schema",
    writable: false,
  },
  {
    id: "gamma",
    name: "@deepseek-ai/dsh-gamma",
    status: "schema",
    writable: true,
    fields: ["y"],
  },
  {
    id: "delta",
    name: "@deepseek-ai/dsh-gamma",
    status: "absent",
    writable: false,
  },
  {
    id: "eps",
    name: "agentteams-teamharness-dsh/runner",
    status: "schema",
    writable: true,
    fields: ["z"],
  },
];
const patchLayer = [{ id: "alpha", config: { x: 1 } }];

test("counts are honest: writable / readonly-schemaful / no-schema / patched", () => {
  const counts = dshEntryCatalogCounts(entries, patchLayer);
  assert.deepEqual(counts, {
    total: 5,
    schemaful: 4,
    writable: 3,
    readonlySchemaful: 1,
    noSchema: 1,
    patched: 1,
  });
  assert.equal(dshEntryReadonlyReason(entries[0]), "writable");
  assert.equal(dshEntryReadonlyReason(entries[1]), "protected-or-untyped");
  assert.equal(dshEntryReadonlyReason(entries[3]), "no-schema");
  assert.equal(dshEntryHasPatch(entries[0], patchLayer), true);
  assert.equal(dshEntryHasPatch(entries[2], patchLayer), false);
});

test("groups by providing plugin, sorted with writable groups first", () => {
  const catalog = buildDshEntryCatalog(entries, { patchLayer });
  assert.equal(catalog.total, 5);
  assert.equal(catalog.matched, 5);
  assert.deepEqual(
    catalog.groups.map((group) => group.plugin),
    ["@deepseek-ai/dsh-alpha", "@deepseek-ai/dsh-gamma", "agentteams-teamharness-dsh/runner"],
  );
  const alpha = catalog.groups[0];
  assert.equal(alpha.total, 2);
  assert.equal(alpha.writable, 1);
  assert.equal(alpha.readonly, 1);
  assert.equal(alpha.patched, 1);
  assert.deepEqual(alpha.entries.map((entry) => entry.id), ["alpha", "beta"]);
});

test("filter separates writable and read-only entries; counts stay global", () => {
  const writable = buildDshEntryCatalog(entries, { filter: "writable" });
  assert.equal(writable.matched, 3);
  assert.deepEqual(writable.groups.map((group) => group.plugin), [
    "@deepseek-ai/dsh-alpha",
    "@deepseek-ai/dsh-gamma",
    "agentteams-teamharness-dsh/runner",
  ]);
  assert.equal(writable.counts.total, 5);

  const readonly = buildDshEntryCatalog(entries, { filter: "readonly" });
  assert.equal(readonly.matched, 2);
  assert.equal(readonly.groups.length, 2);
  assert.deepEqual(
    readonly.groups.flatMap((group) => group.entries.map((entry) => entry.id)),
    ["beta", "delta"],
  );
});

test("search covers plugin, entry id, field names, enum values and descriptions", () => {
  assert.deepEqual(
    buildDshEntryCatalog(entries, { query: "mode" }).groups.flatMap((g) =>
      g.entries.map((e) => e.id),
    ),
    ["alpha"],
  );
  assert.deepEqual(
    buildDshEntryCatalog(entries, { query: "Mode help" }).groups.flatMap((g) =>
      g.entries.map((e) => e.id),
    ),
    ["alpha"],
  );
  assert.deepEqual(
    buildDshEntryCatalog(entries, { query: "off" }).groups.flatMap((g) =>
      g.entries.map((e) => e.id),
    ),
    ["alpha"],
  );
  assert.deepEqual(
    buildDshEntryCatalog(entries, { query: "gamma" }).groups.flatMap((g) =>
      g.entries.map((e) => e.id),
    ),
    ["delta", "gamma"],
  );
  assert.equal(buildDshEntryCatalog(entries, { query: "no-such-thing" }).matched, 0);
});

test("display helpers humanize plugin/entry/field names without inventing metadata", () => {
  assert.equal(dshPluginDisplayName("@deepseek-ai/dsh-agent-loop"), "Agent loop");
  assert.equal(dshPluginDisplayName("agentteams-teamharness-dsh/runner"), "Agentteams teamharness dsh");
  assert.equal(dshFieldDisplayName("maxParallelToolCalls"), "Max parallel tool calls");
  assert.equal(dshEntryDisplayName({ id: "tool-result-pruner" }), "Tool result pruner");
});

test("refresh helpers invalidate the whole dynamic surface after plugin operations", () => {
  assert.deepEqual([...DSH_PLUGIN_OPERATION_TAGS], [
    "worker-dsh-plugins",
    "worker-dsh-schema",
    "worker-dsh-entry-surface",
  ]);
  assert.deepEqual([...DSH_ENTRY_WRITE_TAGS], [
    "worker-dsh-plugins",
    "worker-dsh-entry-surface",
  ]);
  assert.equal(dshInventoryHashChanged("abc", "def"), true);
  assert.equal(dshInventoryHashChanged("abc", "abc"), false);
  assert.equal(dshInventoryHashChanged("", "abc"), false);
  assert.equal(dshSurfaceIdentityChanged({ inventoryHash: "a" }, { inventoryHash: "b" }), true);
  assert.equal(dshSurfaceIdentityChanged({ inventoryHash: "a" }, { inventoryHash: "a" }), false);
  assert.equal(dshSurfaceIdentityChanged({ schemaSha: "s1" }, { schemaSha: "s2" }), true);
  assert.equal(dshSurfaceIdentityChanged(null, { inventoryHash: "b" }), false);
});

test("unified ModelPicker owns model/provider entries; the catalog filters them out", () => {
  const e = (id: string, name = "@deepseek-ai/dsh-x") => ({ id, name, status: "schema" });
  for (const id of ["llm-deepseek", "llm-pi-ai", "agent-default-model", "session-title-llm"])
    assert.equal(dshEntryIsModelManaged(e(id)), true, id);
  for (const id of ["agent-loop", "tool-subagent", "web-deepseek-api"])
    assert.equal(dshEntryIsModelManaged(e(id)), false, id);
});

test("panel/API wiring uses the catalog, enrichment and full-surface invalidation", () => {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const read = (rel: string): string =>
    readFileSync(path.join(here, "..", rel), "utf8");
  const panel = read("src/components/WorkerDshPluginsPanel.tsx");
  assert.match(panel, /WorkerDshEntryCatalog/);
  assert.match(panel, /enrichDshEntrySurface/);
  assert.match(panel, /invalidateTags\(\[\.\.\.DSH_PLUGIN_OPERATION_TAGS\]\)/);
  assert.match(panel, /const surfaceEntries = React\.useMemo/);
  assert.match(panel, /dshEntryIsModelManaged/);
  assert.match(panel, /modelManagedEntries/);
  const api = read("src/api/domains/worker.ts");
  assert.match(api, /DSH_PLUGIN_OPERATION_TAGS/);
  assert.match(api, /DSH_ENTRY_WRITE_TAGS/);
  const catalog = read("src/components/WorkerDshEntryCatalog.tsx");
  assert.match(catalog, /buildDshEntryCatalog/);
});
