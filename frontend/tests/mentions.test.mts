import test from "node:test";
import assert from "node:assert/strict";
import { detectMentions } from "../src/lib/mentions.ts";

const members = {
  "@alice:hs": { display_name: "Alice" },
  "@sys:hs": {},
  "@sys-dev:hs": {},
  "@bot:matrix-local.agentteams.io:20080": {},
};

test("detectMentions matches localpart and display name", () => {
  assert.deepEqual(detectMentions("@alice hi @Alice", members), ["@alice:hs"]);
});

test("detectMentions matches full Matrix ID with port-containing domain", () => {
  assert.deepEqual(
    detectMentions("@bot:matrix-local.agentteams.io:20080 please", members),
    ["@bot:matrix-local.agentteams.io:20080"],
  );
});

test("word boundaries keep @sys from matching @sys-dev", () => {
  assert.deepEqual(detectMentions("@sys-dev", members), ["@sys-dev:hs"]);
  assert.deepEqual(detectMentions("@sys update", members), ["@sys:hs"]);
});
