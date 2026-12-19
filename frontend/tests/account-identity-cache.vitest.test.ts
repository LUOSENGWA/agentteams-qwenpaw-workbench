import { describe, expect, it } from "vitest";

import { __clearCacheForTest, cachedRequest } from "../src/requestCache";
import { lruReadThrough, lruStats } from "../src/cache/memoryLru";
import { resetClientIdentityCaches } from "../src/api/domains/settings";

describe("account identity cache reset", () => {
  it("clears requestCache and memory LRU so a new identity starts fresh", async () => {
    __clearCacheForTest();
    let loads = 0;
    await cachedRequest("identity-cache-test", 60_000, async () => {
      loads += 1;
      return "old-account";
    });
    await cachedRequest("identity-cache-test", 60_000, async () => {
      loads += 1;
      return "old-account";
    });
    expect(loads).toBe(1);
    await lruReadThrough("identity-lru-test", 60_000, async () => ({ id: "old" }));
    expect(lruStats().size).toBeGreaterThan(0);

    resetClientIdentityCaches();

    expect(lruStats().size).toBe(0);
    let freshLoads = 0;
    const value = await cachedRequest("identity-cache-test", 60_000, async () => {
      freshLoads += 1;
      return "new-account";
    });
    expect(value).toBe("new-account");
    expect(freshLoads).toBe(1);
  });
});
