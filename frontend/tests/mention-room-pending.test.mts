import assert from "node:assert/strict";
import { test } from "node:test";

import {
  mentionRoomPendingId,
  mentionRoomPendingItem,
} from "../src/pending/mentionRoom.ts";

test("a highlighted room produces one room-level mention pending item", () => {
  const item = mentionRoomPendingItem(
    { room_id: "!r:hs", name: "QA room", unread_highlight: 2, last_ts: 1700 },
    9,
  );
  assert.ok(item);
  assert.equal(item.id, mentionRoomPendingId("!r:hs", 1700));
  assert.equal(item.kind, "mention");
  assert.equal(item.roomId, "!r:hs");
  assert.equal(item.question, "QA room");
  assert.equal(item.createdAt, 1700);
  assert.equal(mentionRoomPendingItem({ room_id: "!r:hs", unread_highlight: 0 }), null);
});

test("a new room timestamp becomes a new mention cycle id", () => {
  assert.notEqual(
    mentionRoomPendingId("!r:hs", 1700),
    mentionRoomPendingId("!r:hs", 1800),
  );
});
