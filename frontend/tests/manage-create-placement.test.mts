// CRD management entry migration: team/worker creation lives under Team
// management, human creation under People management; the old CRD rail/section
// is retired. Old persisted "crd" sections fall back to Team management.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { normalizeManageSection } from "../src/lib/tabRoute.ts";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "..");
const src = (rel: string) => readFileSync(path.join(root, "src", rel), "utf8");

test("CRD management is removed from the Manage rail and page", () => {
  const rail = src("manage/ManageRail.tsx");
  assert.ok(!rail.includes('key: "crd"'));
  assert.ok(!rail.includes("CRD 管理"));
  const page = src("manage/ManagePage.tsx");
  assert.ok(!page.includes("CrdSection"));
  assert.ok(!page.includes("crdView"));
  const nav = src("manage/useManageNav.ts");
  assert.ok(!nav.includes('"crd"'));
});

test("old persisted crd manage section falls back to team", () => {
  assert.equal(normalizeManageSection("crd"), undefined);
  assert.equal(normalizeManageSection("team"), "team");
  assert.equal(normalizeManageSection("people"), "people");
});

test("team management owns create team / create worker", () => {
  const team = src("manage/TeamSection.tsx");
  assert.match(team, /ResourceCreateModal/);
  assert.match(team, /创建团队/);
  assert.match(team, /新建 Worker/);
  assert.ok(!team.includes("setCrdView"));
});

test("people management owns new user", () => {
  const people = src("manage/PeopleSection.tsx");
  assert.match(people, /ResourceCreateModal/);
  assert.match(people, /新建用户/);
  assert.ok(!people.includes("CrdSection"));
});

test("retired CrdSection component is physically removed", () => {
  assert.equal(existsSync(path.join(root, "src", "manage", "CrdSection.tsx")), false);
});
