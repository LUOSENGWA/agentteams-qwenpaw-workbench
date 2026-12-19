import test from "node:test";
import assert from "node:assert/strict";
import {
  buildModelCatalogMetaLookup,
  lookupModelCatalogMeta,
} from "../src/lib/modelCatalogMeta.ts";

const catalog = {
  templates: [
    {
      id: "openai/gpt-5",
      name: "gpt-5",
      aliases: ["gpt-5-alias"],
      providerFamily: "openai",
      contextWindow: 400000,
      maxTokens: 128000,
      toolCalling: true,
      reasoning: { supported: true },
      input: ["text", "image"],
    },
    {
      id: "qwen/qwen3.6-27b-fp8",
      name: "qwen3.6-27b-fp8",
      contextWindow: 131072,
      toolCalling: false,
      reasoning: { supported: false },
    },
  ],
  entries: [
    {
      provider: "openai",
      model: "gpt-5",
      templateId: "openai/gpt-5",
      contextWindow: 500000,
      reasoning: { supported: true },
    },
  ],
};

test("entry (provider, model) wins and template is the fallback", () => {
  const lookup = buildModelCatalogMetaLookup(catalog);
  const exact = lookupModelCatalogMeta(lookup, "openai", "gpt-5");
  assert.equal(exact?.contextWindow, 500000);
  assert.equal(exact?.templateId, "openai/gpt-5");

  const alias = lookupModelCatalogMeta(lookup, "", "gpt-5-alias");
  assert.equal(alias?.contextWindow, 400000);
  assert.equal(alias?.toolCalling, true);
  assert.equal(alias?.input?.join("/"), "text/image");

  const prefixed = lookupModelCatalogMeta(lookup, "unknown", "qwen/qwen3.6-27b-fp8");
  assert.equal(prefixed?.contextWindow, 131072);
  assert.equal(prefixed?.reasoningSupported, false);
});

test("unknown or empty selections have no metadata", () => {
  const lookup = buildModelCatalogMetaLookup(catalog);
  assert.equal(lookupModelCatalogMeta(lookup, "x", ""), null);
  assert.equal(lookupModelCatalogMeta(lookup, "x", "not-in-catalog"), null);
  assert.equal(lookupModelCatalogMeta(null, "x", "gpt-5"), null);
});
