import test from "node:test";
import assert from "node:assert/strict";
import {
  appendInboxPage,
  inboxCountsAfterDelete,
  inboxCountsAfterMarkRead,
  mergeInboxFirstPage,
} from "../src/lib/inboxPaging.ts";

const ev = (id: string, read = false) => ({ id, read }) as never;

test("first-page refresh preserves loaded tail and dedupes", () => {
  const prev = [ev("new"), ev("old"), ev("older")];
  const first = [{ id: "fresh", read: false }, { id: "new", read: true }] as never;
  const merged = mergeInboxFirstPage(prev, first, 10);
  assert.deepEqual(merged.map((e) => e.id), ["fresh", "new", "old", "older"]);
  assert.deepEqual(
    mergeInboxFirstPage(prev, first, 10, true).map((e) => e.id),
    ["fresh", "new"],
  );
  assert.deepEqual(
    mergeInboxFirstPage(prev, first, 2).map((e) => e.id),
    ["fresh", "new"],
  );
});

test("load-more appends without duplicates", () => {
  const merged = appendInboxPage([ev("a"), ev("b")], [ev("b"), ev("c"), ev("c")]);
  assert.deepEqual(merged.map((e) => e.id), ["a", "b", "c"]);
});

test("mark-read shifts unread and unread-filter totals only", () => {
  const unread = ev("u", false);
  assert.deepEqual(inboxCountsAfterMarkRead(10, 4, unread, false), { total: 10, unread: 3 });
  assert.deepEqual(inboxCountsAfterMarkRead(10, 4, unread, true), { total: 9, unread: 3 });
  assert.deepEqual(inboxCountsAfterMarkRead(10, 4, ev("r", true), true), { total: 10, unread: 4 });
});

test("delete shifts total always and unread only for unread rows", () => {
  assert.deepEqual(inboxCountsAfterDelete(10, 4, ev("u", false)), { total: 9, unread: 3 });
  assert.deepEqual(inboxCountsAfterDelete(10, 4, ev("r", true)), { total: 9, unread: 4 });
});
