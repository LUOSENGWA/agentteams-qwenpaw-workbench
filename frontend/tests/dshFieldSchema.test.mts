// DSH field metadata/control/validator tests (node --test; Node type stripping).
// Covers enum/const selects, numeric bounds, unions, nullable/required,
// nested object/array validation, plugin-schema normalization, legacy fallback
// without field_meta, and apply-contract resolution.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import {
  dshEntryFieldMeta,
  dshEntryValidationErrors,
  dshFieldControl,
  dshFieldErrorMessage,
  dshFieldNestedHints,
  dshPluginConfigFields,
  dshPluginConfigValidationErrors,
  dshUnionDefaultMode,
  dshUnionModeIndex,
  dshUnionModeInitialValue,
  validateDshFieldValue,
} from "../src/lib/dshFieldSchema.ts";
import {
  dshApplyLabelKey,
  dshEntryApply,
  resolveDshEntryApply,
  resolveDshPluginConfigApply,
} from "../src/lib/dshApply.ts";

test("legacy entries without field_meta fall back to types/defaults/required", () => {
  const entry = {
    id: "legacy",
    fields: ["label", "enabled", "count", "payload"],
    types: { label: "string", enabled: "boolean", count: "integer", payload: "other" },
    defaults: { label: "x" },
    required: ["label"],
  };
  const label = dshEntryFieldMeta(entry, "label");
  assert.equal(label.type, "string");
  assert.equal(label.required, true);
  assert.equal(label.default, "x");
  assert.equal(dshFieldControl(label).kind, "string");
  assert.equal(dshFieldControl(dshEntryFieldMeta(entry, "enabled")).kind, "boolean");
  assert.equal(dshFieldControl(dshEntryFieldMeta(entry, "count")).kind, "number");
  assert.equal(dshFieldControl(dshEntryFieldMeta(entry, "payload")).kind, "json");
  // Missing type metadata falls back to a text input (not JSON).
  assert.equal(dshFieldControl({}).kind, "string");
});

test("enum and const fields render as selects with their schema values", () => {
  const enumControl = dshFieldControl({
    type: "string",
    enum: ["ask", "never"],
    default: "ask",
  });
  assert.equal(enumControl.kind, "select");
  if (enumControl.kind === "select") {
    assert.deepEqual(
      enumControl.options.map((o) => o.value),
      ["ask", "never"],
    );
    assert.deepEqual(
      enumControl.options.map((o) => o.label),
      ["ask", "never"],
    );
  }
  const constControl = dshFieldControl({ type: "string", const: "provider-managed" });
  assert.equal(constControl.kind, "select");
  if (constControl.kind === "select") {
    assert.deepEqual(constControl.options, [
      { value: "provider-managed", label: "provider-managed" },
    ]);
  }
});

test("integer/number controls carry bounds and the validator mirrors the server", () => {
  const meta = {
    type: "integer",
    minimum: 0,
    maximum: 10,
    exclusiveMaximum: 10,
    description: "max depth",
  };
  const control = dshFieldControl(meta);
  assert.equal(control.kind, "number");
  if (control.kind === "number") {
    assert.equal(control.integer, true);
    assert.equal(control.minimum, 0);
    assert.equal(control.maximum, 10);
    assert.equal(control.exclusiveMaximum, 10);
  }
  assert.equal(validateDshFieldValue(0, meta, "depth").ok, true);
  assert.equal(validateDshFieldValue(9, meta, "depth").ok, true);
  const exclusive = validateDshFieldValue(10, meta, "depth");
  assert.equal(exclusive.ok, false);
  if (!exclusive.ok) assert.equal(exclusive.reason, "value 10 must be < 10");
  const fractional = validateDshFieldValue(1.5, meta, "depth");
  assert.equal(fractional.ok, false);
  if (!fractional.ok) assert.equal(fractional.reason, "expected integer, got number");
  const negative = validateDshFieldValue(-1, { type: "integer", minimum: 0 }, "depth");
  assert.equal(negative.ok, false);
  if (!negative.ok) assert.equal(negative.reason, "value -1 must be >= 0");
});

test("union integer | provider-managed renders a mode selector and validates both branches", () => {
  const meta = {
    type: "integer",
    nullable: true,
    minimum: 0,
    maximum: 9007199254740991,
    union: [
      { type: "integer", minimum: 0, maximum: 9007199254740991 },
      { type: "string", const: "provider-managed" },
    ],
  };
  const control = dshFieldControl(meta);
  assert.equal(control.kind, "union");
  if (control.kind !== "union") return;
  assert.deepEqual(
    control.modes.map((m) => m.label),
    ["integer", "provider-managed"],
  );
  assert.equal(control.nullable, true);
  assert.equal(dshUnionModeIndex(control.modes, "provider-managed"), 1);
  assert.equal(dshUnionModeIndex(control.modes, 4), 0);
  assert.equal(dshUnionModeIndex(control.modes, undefined), -1);
  assert.equal(dshUnionDefaultMode(control.modes, "integer"), 0);
  assert.equal(dshUnionModeInitialValue(control.modes[0], "provider-managed"), 0);
  assert.equal(dshUnionModeInitialValue(control.modes[1], 4), "provider-managed");
  assert.equal(validateDshFieldValue("provider-managed", meta, "maxDepth").ok, true);
  assert.equal(validateDshFieldValue(4, meta, "maxDepth").ok, true);
  assert.equal(validateDshFieldValue(null, meta, "maxDepth").ok, true);
  const badString = validateDshFieldValue("other", meta, "maxDepth");
  assert.equal(badString.ok, false);
  if (!badString.ok) assert.match(badString.reason, /does not match any allowed form/);
  const badNumber = validateDshFieldValue(-1, meta, "maxDepth");
  assert.equal(badNumber.ok, false);
  if (!badNumber.ok) assert.match(badNumber.reason, /does not match any allowed form/);
});

test("nullable handling: null accepted only when nullable", () => {
  assert.equal(validateDshFieldValue(null, { type: "string" }, "x").ok, false);
  const notNullable = validateDshFieldValue(null, { type: "string" }, "x");
  if (!notNullable.ok) {
    assert.equal(notNullable.reason, "null is not allowed (field is not nullable)");
  }
  assert.equal(validateDshFieldValue(null, { type: "string", nullable: true }, "x").ok, true);
});

test("required markers and nested path errors come from field metadata", () => {
  const entry = {
    id: "nested",
    fields: ["approval", "providers"],
    required: ["approval"],
    field_meta: {
      approval: {
        type: "string",
        enum: ["ask", "never"],
        required: true,
        description: "approval policy",
      },
      providers: {
        type: "object",
        properties: {
          openai: {
            type: "object",
            required: true,
            properties: {
              api: {
                type: "string",
                enum: ["openai-completions", "openai-responses"],
                required: true,
                description: "wire protocol",
              },
            },
          },
        },
        additionalProperties: { type: "object" },
      },
    },
  };
  const missing = dshEntryValidationErrors(entry, {});
  assert.equal(missing[0].path, "approval");
  assert.equal(missing[0].message, "field approval: required field is missing");
  const badEnum = dshEntryValidationErrors(entry, { approval: "banana" });
  assert.equal(badEnum[0].field, "approval");
  assert.match(badEnum[0].message, /^field approval: value "banana" must be one of/);
  const nested = dshEntryValidationErrors(entry, {
    approval: "ask",
    providers: { openai: { api: "bad" } },
  });
  assert.equal(nested[0].path, "providers.openai.api");
  assert.equal(nested[0].field, "providers");
  assert.match(nested[0].message, /^field providers\.openai\.api: value "bad" must be one of/);
  const nestedRequired = dshEntryValidationErrors(entry, {
    approval: "ask",
    providers: { openai: {} },
  });
  assert.equal(nestedRequired[0].path, "providers.openai.api");
  assert.equal(nestedRequired[0].reason, "required field is missing");
  const unknown = dshEntryValidationErrors(entry, { approval: "ask", extra: 1 });
  assert.match(unknown[0].message, /unknown field for entry nested/);
  assert.equal(
    dshFieldErrorMessage({ path: "approval", reason: "required field is missing" }),
    "field approval: required field is missing",
  );
});

test("object/array JSON metadata exposes nested enum/description hints", () => {
  const objectMeta = {
    type: "object",
    properties: {
      api: {
        type: "string",
        enum: ["openai-completions", "openai-responses"],
        required: true,
        description: "wire protocol",
      },
      transport: { type: "string", enum: ["sse", "websocket"] },
    },
  };
  assert.equal(dshFieldControl(objectMeta).kind, "json");
  const hints = dshFieldNestedHints(objectMeta);
  assert.ok(hints.some((line) => line.includes("api:") && line.includes("required") && line.includes("wire protocol")));
  assert.ok(hints.some((line) => line.includes("transport:")));
  const arrayMeta = {
    type: "array",
    items: { type: "string", enum: ["text", "image"], description: "input kind" },
  };
  assert.equal(dshFieldControl(arrayMeta).kind, "json");
  assert.ok(dshFieldNestedHints(arrayMeta).some((line) => line.includes("items:") && line.includes("input kind")));
  // Nested array item validation reports the indexed path.
  const bad = validateDshFieldValue(["text", "audio"], arrayMeta, "inputs");
  assert.equal(bad.ok, false);
  if (!bad.ok) assert.equal(bad.path, "inputs[1]");
});

test("plugin configSchema uses the same field shapes and validator", () => {
  const schema = {
    type: "object",
    required: ["api"],
    properties: {
      api: {
        type: "string",
        enum: ["openai-completions", "openai-responses"],
        description: "wire protocol",
      },
      port: { type: "integer", minimum: 1, maximum: 65535, default: 8080 },
      enabled: { type: "boolean" },
    },
  };
  const fields = dshPluginConfigFields(schema);
  assert.ok(fields);
  if (!fields) return;
  const byName = new Map(fields.map((field) => [field.name, field.meta]));
  assert.equal(byName.get("api")?.required, true);
  assert.equal(dshFieldControl(byName.get("api")!).kind, "select");
  const portControl = dshFieldControl(byName.get("port")!);
  assert.equal(portControl.kind, "number");
  if (portControl.kind === "number") {
    assert.equal(portControl.minimum, 1);
    assert.equal(portControl.maximum, 65535);
  }
  assert.equal(dshFieldControl(byName.get("enabled")!).kind, "boolean");
  assert.equal(dshPluginConfigValidationErrors(schema, { api: "openai-completions" }).length, 0);
  const missing = dshPluginConfigValidationErrors(schema, {});
  assert.equal(missing[0].path, "api");
  assert.equal(missing[0].reason, "required field is missing");
  const badPort = dshPluginConfigValidationErrors(schema, {
    api: "openai-completions",
    port: 0,
  });
  assert.equal(badPort[0].path, "port");
  assert.equal(badPort[0].reason, "value 0 must be >= 1");
  assert.equal(dshPluginConfigFields({ type: "string" }), null);
});

test("apply contract: explicit applies wins; legacy hardcoded restartRequired is not trusted", () => {
  assert.equal(dshEntryApply({ applies: "next-turn" }), "next-turn");
  assert.equal(dshEntryApply({}), "next-turn");
  assert.equal(dshEntryApply({ applies: "restart" }), "restart");
  assert.equal(resolveDshEntryApply({}, { restartRequired: true }), "next-turn");
  assert.equal(resolveDshEntryApply({}, { applies: "next-turn", restartRequired: false }), "next-turn");
  assert.equal(resolveDshEntryApply({ applies: "restart" }, { applies: "next-turn" }), "next-turn");
  assert.equal(resolveDshEntryApply({ applies: "next-turn" }, { applies: "restart" }), "restart");
  assert.equal(resolveDshPluginConfigApply({ restartRequired: true }), "next-turn");
  assert.equal(resolveDshPluginConfigApply({ applies: "next-turn", restartRequired: false }), "next-turn");
  assert.equal(resolveDshPluginConfigApply({ applies: "restart" }), "restart");
  assert.equal(dshApplyLabelKey("next-turn"), "下一轮生效");
  assert.equal(dshApplyLabelKey("restart"), "需重启");
});

test("entry/plugin writes use the apply response + shared validator (source wiring)", () => {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const panel = readFileSync(
    path.join(here, "..", "src/components/WorkerDshPluginsPanel.tsx"),
    "utf8",
  );
  const features = readFileSync(
    path.join(here, "..", "src/components/WorkerDshFeaturesSection.tsx"),
    "utf8",
  );
  const lifecycle = readFileSync(
    path.join(here, "..", "src/api/domains/lifecycle.ts"),
    "utf8",
  );
  assert.match(panel, /resolveDshEntryApply/);
  assert.match(panel, /resolveDshPluginConfigApply/);
  assert.match(panel, /dshEntryValidationErrors/);
  assert.match(panel, /dshPluginConfigValidationErrors/);
  assert.doesNotMatch(panel, /重启 worker 后生效/);
  assert.match(panel, /\{id\} 已保存（下一轮生效）/);
  assert.match(panel, /已保存（下一轮生效）/);
  assert.match(features, /dshEntryValidationErrors/);
  assert.match(features, /errors=\{fieldErrors\}/);
  assert.match(lifecycle, /modelApplyKind/);
  assert.match(lifecycle, /模型已保存（下一轮生效）/);
});
