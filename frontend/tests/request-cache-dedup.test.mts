import assert from "node:assert/strict";
import { test } from "node:test";

import {
  __clearCacheForTest,
  cacheStats,
  cachedRequest,
} from "../src/requestCache.ts";

test("dedup:false 绕过旧在飞请求，且旧 finally 不删除新请求", async () => {
  __clearCacheForTest();
  const resolvers: Array<(value: string) => void> = [];
  let calls = 0;
  const fetcher = () => {
    calls += 1;
    return new Promise<string>((resolve) => resolvers.push(resolve));
  };

  const first = cachedRequest("dedup-probe", 1000, fetcher, { force: true });
  const second = cachedRequest("dedup-probe", 1000, fetcher, {
    force: true,
    dedup: false,
  });
  assert.equal(calls, 2);

  resolvers[0]("old");
  assert.equal(await first, "old");

  const third = cachedRequest("dedup-probe", 1000, fetcher, { force: true });
  assert.equal(calls, 2);
  assert.equal(third, second);

  resolvers[1]("fresh");
  assert.equal(await second, "fresh");
  assert.equal(cacheStats().deduped, 1);
  __clearCacheForTest();
});
