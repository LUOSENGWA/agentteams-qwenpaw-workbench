import test from "node:test";
import assert from "node:assert/strict";
import {
  computeProjectWorkspaceLayout,
  PROJECT_WORKSPACE_MIN_CHAT,
} from "../src/lib/projectWorkspaceLayout.ts";

test("project workspace: below 1024 becomes single-window", () => {
  const l = computeProjectWorkspaceLayout({ winW: 768, leftWidth: 460, railWidth: 320 });
  assert.equal(l.tier, "narrow");
  assert.equal(l.sideRail, false);
  assert.equal(l.contentW, 728);
});

test("project workspace: 1024 keeps the 560px chat minimum", () => {
  const l = computeProjectWorkspaceLayout({ winW: 1024, leftWidth: 460, railWidth: 320 });
  assert.equal(l.tier, "mid");
  assert.equal(l.contentW, 984);
  assert.equal(l.leftW, 424);
  assert.ok(l.contentW - l.leftW >= PROJECT_WORKSPACE_MIN_CHAT);
  assert.equal(l.sideRail, false);
});

test("project workspace: 1280 uses content width for the right rail", () => {
  const l = computeProjectWorkspaceLayout({ winW: 1280, leftWidth: 460, railWidth: 320 });
  assert.equal(l.tier, "mid");
  assert.equal(l.contentW - l.leftW, 780);
  assert.equal(l.sideRail, false);
});

test("project workspace: 1440 with default widths is four-pane", () => {
  const l = computeProjectWorkspaceLayout({ winW: 1440, leftWidth: 460, railWidth: 320 });
  assert.equal(l.tier, "wide");
  assert.equal(l.sideRail, true);
  assert.equal(l.leftW, 460);
  assert.equal(l.contentW - l.leftW - 320, 620);
});

test("project workspace: an oversized rail yields to the chat minimum", () => {
  const l = computeProjectWorkspaceLayout({ winW: 1440, leftWidth: 680, railWidth: 640 });
  assert.equal(l.tier, "mid");
  assert.equal(l.sideRail, false);
  assert.equal(l.leftW, 680);
  assert.ok(l.contentW - l.leftW >= PROJECT_WORKSPACE_MIN_CHAT);
});
