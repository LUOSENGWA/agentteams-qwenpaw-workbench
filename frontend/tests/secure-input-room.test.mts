import test from "node:test";
import assert from "node:assert/strict";
import {
  isManagerCredentialRoom,
  managerCredentialSender,
} from "../src/lib/secureInputRoom.ts";

const manager = {
  matrixUserID: "@manager:hs",
  roomID: "!mgr:hs",
};
const room = {
  room_id: "!mgr:hs",
  member_count: 2,
  members: { "@me:hs": {}, "@manager:hs": {} },
};

test("Manager credential room requires the 2-person manager room and current user", () => {
  assert.equal(managerCredentialSender(room, [manager], "@me:hs"), "@manager:hs");
  assert.equal(isManagerCredentialRoom(room, [manager], "@me:hs"), true);
  assert.equal(managerCredentialSender(room, [manager], "@other:hs"), undefined);
  assert.equal(managerCredentialSender(room, [manager], undefined), undefined);
  assert.equal(managerCredentialSender(room, [manager], "@manager:hs"), undefined);
});

test("Manager credential room rejects group rooms, other rooms and malformed rosters", () => {
  assert.equal(
    managerCredentialSender(
      { ...room, member_count: 3, members: { ...room.members, "@third:hs": {} } },
      [manager],
      "@me:hs",
    ),
    undefined,
  );
  assert.equal(
    managerCredentialSender({ ...room, room_id: "!team:hs" }, [manager], "@me:hs"),
    undefined,
  );
  assert.equal(
    managerCredentialSender(
      { ...room, members: { "@me:hs": {}, "@other:hs": {} } },
      [manager],
      "@me:hs",
    ),
    undefined,
  );
  assert.equal(managerCredentialSender(room, [], "@me:hs"), undefined);
  assert.equal(
    managerCredentialSender(room, [manager, { ...manager, matrixUserID: "@m2:hs" }], "@me:hs"),
    undefined,
  );
});
