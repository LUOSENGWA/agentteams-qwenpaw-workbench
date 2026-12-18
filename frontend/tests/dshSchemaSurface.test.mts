// Workbench-side DSH schema enrichment tests (node --test; Node type stripping).
// Run: cd frontend && node --test tests/dshSchemaSurface.test.mts
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  deriveDshSchemaEntryMeta,
  enrichDshEntrySurface,
} from "../src/lib/dshSchemaSurface.ts";
import {
  dshEntryFieldMeta,
  dshFieldControl,
  normalizeDshFieldMeta,
} from "../src/lib/dshFieldSchema.ts";

const loaderRef = { $ref: "#/$defs/loaderExpression" };
const rawSchema = {
  $defs: {
    loaderExpression: { anyOf: [{ type: "string" }, { type: "object" }] },
    configTest: {
      anyOf: [
        {
          type: ["object", "null"],
          required: ["policy", "maxDepth"],
          properties: {
            policy: {
              description: "Approval policy",
              anyOf: [
                {
                  anyOf: [
                    {
                      anyOf: [
                        { const: "ask", not: { type: "null" } },
                        { const: "never", not: { type: "null" } },
                      ],
                    },
                    { type: "null" },
                  ],
                },
                loaderRef,
              ],
              default: "ask",
            },
            maxDepth: {
              anyOf: [
                {
                  anyOf: [
                    {
                      anyOf: [
                        {
                          type: ["integer", "null"],
                          minimum: 0,
                          maximum: 9007199254740991,
                        },
                        {
                          anyOf: [
                            { const: "provider-managed" },
                            { type: "null" },
                          ],
                        },
                      ],
                    },
                    { type: "null" },
                  ],
                },
                loaderRef,
              ],
            },
            label: {
              anyOf: [
                { type: ["string", "null"], pattern: "^[a-z]+$" },
                loaderRef,
              ],
              description: "Label text",
              default: "x",
            },
            enabled: {
              anyOf: [{ type: ["boolean", "null"] }, loaderRef],
              default: true,
            },
            nested: {
              anyOf: [
                {
                  type: ["object", "null"],
                  properties: {
                    api: {
                      anyOf: [
                        {
                          anyOf: [
                            { const: "openai-completions" },
                            { const: "openai-responses" },
                          ],
                        },
                        { type: "null" },
                      ],
                    },
                    transport: {
                      anyOf: [{ type: ["string", "null"] }, loaderRef],
                    },
                  },
                },
                loaderRef,
              ],
            },
            apiKey: { type: "string" },
          },
        },
        loaderRef,
      ],
    },
  },
  "x-cordis": {
    entries: [
      {
        id: "test-entry",
        name: "@scope/test-plugin",
        status: "schema",
        configRef: "#/$defs/configTest",
      },
    ],
  },
};

const surfaceEntry = {
  id: "test-entry",
  name: "@scope/test-plugin",
  status: "schema",
  config_ref: "#/$defs/configTest",
  writable: true,
  fields: ["enabled", "label", "maxDepth", "nested", "policy"],
};

test("derived metadata recovers DSH enum/const/union/required/default from the raw dump", () => {
  const derived = deriveDshSchemaEntryMeta(rawSchema)["test-entry"];
  assert.ok(derived);
  assert.deepEqual(derived.fields, [
    "enabled",
    "label",
    "maxDepth",
    "nested",
    "policy",
  ]);
  assert.equal("apiKey" in derived.field_meta, false);
  assert.deepEqual(derived.required, ["maxDepth", "policy"]);
  assert.deepEqual(derived.field_meta.policy.enum, ["ask", "never"]);
  assert.equal(derived.field_meta.policy.nullable, true);
  assert.equal(derived.field_meta.policy.default, "ask");
  assert.equal(derived.field_meta.policy.description, "Approval policy");
  assert.equal(derived.field_meta.label.pattern, "^[a-z]+$");
  assert.equal(derived.field_meta.enabled.type, "boolean");

  const maxDepth = derived.field_meta.maxDepth;
  assert.ok(maxDepth.union);
  assert.equal(maxDepth.union.length, 2);
  assert.equal(dshFieldControl(maxDepth).kind, "union");
  const nestedApi = derived.field_meta.nested?.properties?.api;
  assert.ok(nestedApi);
  assert.deepEqual(nestedApi.enum, ["openai-completions", "openai-responses"]);
});

test("surface enrichment fills field_meta/enums/descriptions without expanding fields", () => {
  const enriched = enrichDshEntrySurface([surfaceEntry], rawSchema);
  assert.equal(enriched.length, 1);
  const entry = enriched[0];
  assert.deepEqual(entry.fields, ["enabled", "label", "maxDepth", "nested", "policy"]);
  assert.equal(entry.required?.includes("policy"), true);
  assert.deepEqual(entry.enums?.policy, ["ask", "never"]);
  assert.equal(entry.descriptions?.policy, "Approval policy");
  assert.equal(entry.types?.enabled, "boolean");
  assert.equal(entry.defaults?.policy, "ask");

  assert.equal(dshFieldControl(dshEntryFieldMeta(entry, "policy")).kind, "select");
  assert.equal(dshFieldControl(dshEntryFieldMeta(entry, "enabled")).kind, "boolean");
  assert.equal(dshFieldControl(dshEntryFieldMeta(entry, "label")).kind, "string");
  assert.equal(dshFieldControl(dshEntryFieldMeta(entry, "maxDepth")).kind, "union");
  assert.equal(dshFieldControl(dshEntryFieldMeta(entry, "nested")).kind, "json");

  const policyControl = dshFieldControl(dshEntryFieldMeta(entry, "policy"));
  assert.equal(policyControl.kind, "select");
  if (policyControl.kind === "select") {
    assert.deepEqual(
      policyControl.options.map((option) => option.value),
      ["ask", "never"],
    );
  }
});

test("controller enums/descriptions are consumed and win over derived metadata", () => {
  const entry = {
    id: "test-entry",
    config_ref: "#/$defs/configTest",
    writable: true,
    fields: ["policy"],
    field_meta: {
      policy: {
        type: "string",
        enum: ["controller-a", "controller-b"],
        description: "controller description",
      },
    },
    enums: { policy: ["entry-a", "entry-b"] },
    descriptions: { policy: "entry description" },
  };
  const meta = dshEntryFieldMeta(entry, "policy");
  assert.deepEqual(meta.enum, ["controller-a", "controller-b"]);
  assert.equal(meta.description, "controller description");

  const legacy = dshEntryFieldMeta(
    {
      id: "legacy",
      fields: ["policy"],
      types: { policy: "string" },
      enums: { policy: ["ask", "never", null] },
      descriptions: { policy: "entry description" },
    },
    "policy",
  );
  assert.deepEqual(legacy.enum, ["ask", "never"]);
  assert.equal(legacy.nullable, true);
  assert.equal(legacy.description, "entry description");
});

test("non-writable entries and missing raw schema stay untouched", () => {
  const readonlyEntry = {
    id: "protected",
    name: "@deepseek-ai/dsh-hmr",
    status: "schema",
    writable: false,
  };
  const same = enrichDshEntrySurface([readonlyEntry], rawSchema);
  assert.equal(same[0], readonlyEntry);
  const untouched = enrichDshEntrySurface([surfaceEntry], undefined);
  assert.equal(untouched[0], surfaceEntry);
});

test("$ref-only schema nodes are ignored instead of becoming empty controls", () => {
  assert.equal(normalizeDshFieldMeta(loaderRef), undefined);
  const meta = normalizeDshFieldMeta({
    anyOf: [{ type: "integer", minimum: 1 }, loaderRef],
  });
  assert.equal(meta?.type, "integer");
  assert.equal(meta?.minimum, 1);
});
