import assert from "node:assert/strict";
import { test } from "node:test";

import {
  membersFromRoomInfo,
  mergeRoomMembers,
  roomIdsWithMemberCountChange,
} from "../src/lib/roomMembership.ts";
import type { TeamRoom } from "../src/api/domains/teams.ts";

const room = (room_id: string, member_count: number): TeamRoom => ({
  room_id,
  name: room_id,
  member_count,
  members: {},
});

test("member-count updates select only changed or new rooms, once each", () => {
  const rooms = [
    room("!same:hs", 2),
    room("!grow:hs", 2),
    room("!leave:hs", 3),
  ];
  assert.deepEqual(
    roomIdsWithMemberCountChange(rooms, [
      { room_id: "!same:hs", member_count: 2 },
      { room_id: "!grow:hs", member_count: 3 },
      { room_id: "!grow:hs", member_count: 3 },
      { room_id: "!new:hs", member_count: 1, new: true },
      { room_id: "!leave:hs" },
      { member_count: 9 },
    ]),
    ["!grow:hs", "!new:hs"],
  );
});

test("room info members map into the workbench member shape", () => {
  assert.deepEqual(
    membersFromRoomInfo({
      members: [
        {
          user_id: "@worker:hs",
          display_name: "Worker",
          avatar_url: "mxc://hs/avatar",
          power_level: 0,
          role: "member",
        },
        {
          user_id: "@nameless:hs",
          display_name: "",
          avatar_url: "",
          power_level: 0,
          role: "member",
        },
      ],
    }),
    {
      "@worker:hs": { display_name: "Worker", avatar_url: "mxc://hs/avatar" },
      "@nameless:hs": { display_name: "@nameless:hs" },
    },
  );
});

test("mergeRoomMembers updates members and count without losing room fields", () => {
  const merged = mergeRoomMembers(
    { ...room("!t:hs", 2), name: "任务房", unread: 4 },
    {
      member_count: 3,
      members: [
        {
          user_id: "@a:hs",
          display_name: "A",
          avatar_url: "",
          power_level: 0,
          role: "member",
        },
        {
          user_id: "@b:hs",
          display_name: "B",
          avatar_url: "",
          power_level: 0,
          role: "member",
        },
        {
          user_id: "@c:hs",
          display_name: "C",
          avatar_url: "",
          power_level: 0,
          role: "member",
        },
      ],
    },
  );
  assert.equal(merged.name, "任务房");
  assert.equal(merged.unread, 4);
  assert.equal(merged.member_count, 3);
  assert.deepEqual(Object.keys(merged.members), ["@a:hs", "@b:hs", "@c:hs"]);
});
