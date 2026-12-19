import assert from "node:assert/strict";
import { test } from "node:test";

import { buildModelSelectionOptions } from "../src/modelCatalog.ts";

test("qwen3.8-flash is exposed as a builtin model alias", () => {
  const options = buildModelSelectionOptions([], []);
  const qwen = options.find((option) => option.alias === "qwen3.8-flash");
  assert.ok(qwen);
  assert.equal(qwen.kind, "builtin");
  assert.ok(options.some((option) => option.alias === "qwen3.6-plus"));
});
