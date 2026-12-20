import test from "node:test";
import assert from "node:assert/strict";
import { newMessagesAfterTail } from "../src/lib/chatNewMessages.ts";

test("chat new messages: returns all messages appended after the old tail", () => {
  const rows = [
    { event_id: "$a", sender: "@a" },
    { event_id: "$b", sender: "@a" },
    { event_id: "$c", sender: "@me" },
  ];
  assert.deepEqual(newMessagesAfterTail(rows, "$a").map((m) => m.event_id), ["$b", "$c"]);
});

test("chat new messages: prepended history does not count as new", () => {
  const rows = [
    { event_id: "$old", sender: "@a" },
    { event_id: "$a", sender: "@a" },
    { event_id: "$tail", sender: "@a" },
  ];
  assert.deepEqual(newMessagesAfterTail(rows, "$tail"), []);
});

test("chat new messages: missing old tail is conservative", () => {
  const rows = [{ event_id: "$new", sender: "@a" }];
  assert.deepEqual(newMessagesAfterTail(rows, "$gone"), []);
});

test("chat new messages: no previous tail (first load) is empty", () => {
  const rows = [{ event_id: "$a", sender: "@a" }];
  assert.deepEqual(newMessagesAfterTail(rows, ""), []);
});
