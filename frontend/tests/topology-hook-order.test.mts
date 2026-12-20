import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const dir = dirname(fileURLToPath(import.meta.url));
const read = (name: string) => readFileSync(join(dir, "..", "src", "workflowboard", name), "utf8");

function assertHooksBeforeFirstEarlyReturn(
  source: string,
  marker: string,
  label: string,
): void {
  const at = source.indexOf(marker);
  assert.ok(at >= 0, `${label}: early-return marker not found`);
  const tail = source.slice(at);
  const hook = /\bReact\.use(?:State|Effect|Memo|Callback|Ref)\b|\buse(?:State|Effect|Memo|Callback|Ref|GraphViewport|TopologySelection|TopoWheelMode)\b/;
  assert.equal(
    hook.test(tail),
    false,
    `${label}: hook appears after early return (${marker}); keep all hooks above returns (React #310 guard)`,
  );
}

test("TopologyView hooks stay above its empty-state returns", () => {
  const src = read("TopologyView.tsx");
  assertHooksBeforeFirstEarlyReturn(src, "if (!graph.nodes.length) {", "TopologyView");
});

test("AggregateTopology hooks stay above its empty-state return", () => {
  const src = read("AggregateTopology.tsx");
  assertHooksBeforeFirstEarlyReturn(src, "if (nodes.size === 0) {", "AggregateTopology");
});
