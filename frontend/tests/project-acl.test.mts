// Project ACL helpers: defensive response mapping, capability gating, request
// body/path builders and source wiring (node --test; Node type stripping).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import {
  PROJECT_ACL_ASSIGNABLE_ROLES,
  buildProjectAclHumanInviteBody,
  buildProjectAclHumanPatchBody,
  buildProjectAclTeamInviteBody,
  buildProjectAclTeamPatchBody,
  buildProjectAclTransferOwnerBody,
  normalizeProjectAcl,
  normalizeProjectAclAccessMode,
  normalizeProjectAclRole,
  projectAclCanEditMemberRole,
  projectAclCapabilities,
  projectAclErrorKind,
  projectAclInviteRoles,
  projectAclIsSelf,
  projectAclOwnerId,
  projectAclOwnerMember,
  projectAclPath,
  projectAclPrincipalCandidates,
  projectAclPrincipalPath,
} from "../src/lib/projectAcl.ts";

const here = path.dirname(fileURLToPath(import.meta.url));
const src = (rel: string) => readFileSync(path.join(here, "..", "src", rel), "utf8");

test("normalizeProjectAcl maps fields, canonicalizes aliases, sorts and drops empties", () => {
  const acl = normalizeProjectAcl(
    {
      project_uid: "p1",
      owner_type: "human",
      owner_id: "alice",
      owner_team_id: "team-1",
      acl_version: 7,
      members: [
        { principal_uid: "bob", role: "member" },
        { principal_uid: "alice", role: "owner" },
        { principal_uid: "carol", role: "viewer" },
        { principal_uid: "dave", role: "unknown-role" },
        { principal_uid: "", role: "reader" },
        { principal_uid: "bob", role: "admin" },
      ],
      teams: [
        { team_uid: "t2", access_mode: "read", workspace_scope: "ws/" },
        { team_uid: "t1", access_mode: "write" },
        { team_uid: "", access_mode: "rw" },
        { team_uid: "t1", access_mode: "ro", workspace_scope: "dup/" },
      ],
    },
    "fallback",
  );
  assert.equal(acl.project_uid, "p1");
  assert.equal(acl.owner_type, "human");
  assert.equal(acl.owner_id, "alice");
  assert.equal(acl.owner_team_id, "team-1");
  assert.equal(acl.acl_version, 7);
  assert.deepEqual(acl.members, [
    { principal_uid: "alice", role: "owner" },
    { principal_uid: "bob", role: "contributor" },
    { principal_uid: "carol", role: "reader" },
    { principal_uid: "dave", role: "unknown-role" },
  ]);
  assert.deepEqual(acl.teams, [
    { team_uid: "t1", access_mode: "rw" },
    { team_uid: "t2", access_mode: "ro", workspace_scope: "ws/" },
  ]);

  const empty = normalizeProjectAcl({}, "project-fallback");
  assert.equal(empty.project_uid, "project-fallback");
  assert.equal(empty.acl_version, 0);
  assert.deepEqual(empty.members, []);
  assert.deepEqual(empty.teams, []);
  assert.equal(normalizeProjectAcl(null).project_uid, "");
});

test("role/access-mode aliases mirror the service vocabulary", () => {
  assert.equal(normalizeProjectAclRole("OWNER"), "owner");
  assert.equal(normalizeProjectAclRole("member"), "contributor");
  assert.equal(normalizeProjectAclRole("write"), "contributor");
  assert.equal(normalizeProjectAclRole("viewer"), "reader");
  assert.equal(normalizeProjectAclRole("Read"), "reader");
  assert.equal(normalizeProjectAclRole("custom"), "custom");
  assert.equal(normalizeProjectAclRole("  "), "");
  assert.equal(normalizeProjectAclAccessMode("write"), "rw");
  assert.equal(normalizeProjectAclAccessMode("read"), "ro");
  assert.equal(normalizeProjectAclAccessMode("RW"), "rw");
  assert.equal(normalizeProjectAclAccessMode("other"), "other");
  assert.deepEqual([...PROJECT_ACL_ASSIGNABLE_ROLES], [
    "admin",
    "reviewer",
    "contributor",
    "reader",
  ]);
});

test("owner helpers prefer the direct owner row and fall back to legacy owner_id", () => {
  const withMember = normalizeProjectAcl({
    owner_id: "legacy",
    members: [{ principal_uid: "alice", role: "owner" }],
  });
  assert.equal(projectAclOwnerMember(withMember)?.principal_uid, "alice");
  assert.equal(projectAclOwnerId(withMember), "alice");

  const legacyOnly = normalizeProjectAcl({ owner_id: "legacy" });
  assert.equal(projectAclOwnerMember(legacyOnly), null);
  assert.equal(projectAclOwnerId(legacyOnly), "legacy");
  assert.equal(projectAclOwnerId(null), "");
});

test("principal candidates include controller name, matching Human CR name and Matrix id", () => {
  const candidates = projectAclPrincipalCandidates({
    controllerAuthName: "alice",
    matrixUserId: "@alice:example.org",
    humans: [
      { name: "alice", matrixUserID: "@alice:example.org" },
      { name: "bob", matrixUserID: "@bob:example.org" },
    ],
  });
  assert.deepEqual(candidates, ["alice", "@alice:example.org"]);
  assert.deepEqual(
    projectAclPrincipalCandidates({
      controllerAuthName: "",
      matrixUserId: " @alice:example.org ",
      humans: [{ name: "alice", matrixUserID: "@alice:example.org" }],
    }),
    ["alice", "@alice:example.org"],
  );
  assert.equal(projectAclIsSelf("alice", candidates), true);
  assert.equal(projectAclIsSelf("@alice:example.org", candidates), true);
  assert.equal(projectAclIsSelf("bob", candidates), false);
});

test("capabilities: L1 admin, owner, direct admin and non-manager gating", () => {
  const acl = normalizeProjectAcl({
    owner_id: "alice",
    members: [
      { principal_uid: "alice", role: "owner" },
      { principal_uid: "bob", role: "admin" },
      { principal_uid: "carol", role: "reader" },
    ],
  });

  const l1 = projectAclCapabilities(acl, {
    isAdmin: true,
    principalCandidates: ["sysadmin"],
  });
  assert.equal(l1.canManage, true);
  assert.equal(l1.canManageAdmins, true);
  assert.equal(l1.canTransferOwner, false);
  assert.equal(l1.canLeave, false);

  const owner = projectAclCapabilities(acl, {
    isAdmin: false,
    principalCandidates: ["alice"],
  });
  assert.equal(owner.callerRole, "owner");
  assert.equal(owner.isOwner, true);
  assert.equal(owner.canManage, true);
  assert.equal(owner.canManageAdmins, true);
  assert.equal(owner.canTransferOwner, true);
  assert.equal(owner.canLeave, false);
  assert.equal(projectAclCanEditMemberRole("owner", owner), false);
  assert.equal(projectAclCanEditMemberRole("admin", owner), true);
  assert.equal(projectAclCanEditMemberRole("reader", owner), true);

  const admin = projectAclCapabilities(acl, {
    isAdmin: false,
    principalCandidates: ["bob"],
  });
  assert.equal(admin.callerRole, "admin");
  assert.equal(admin.canManage, true);
  assert.equal(admin.canManageAdmins, false);
  assert.equal(admin.canTransferOwner, false);
  assert.equal(admin.canLeave, true);
  assert.equal(projectAclCanEditMemberRole("admin", admin), false);
  assert.equal(projectAclCanEditMemberRole("owner", admin), false);
  assert.equal(projectAclCanEditMemberRole("reader", admin), true);

  const reader = projectAclCapabilities(acl, {
    isAdmin: false,
    principalCandidates: ["carol"],
  });
  assert.equal(reader.canManage, false);
  assert.equal(reader.canLeave, true);
  assert.equal(projectAclCanEditMemberRole("reader", reader), false);

  const stranger = projectAclCapabilities(acl, {
    isAdmin: false,
    principalCandidates: ["zoe"],
  });
  assert.equal(stranger.callerRole, "");
  assert.equal(stranger.canManage, false);
  assert.equal(stranger.canTransferOwner, false);
  assert.equal(stranger.canLeave, false);
});

test("invite roles: L1 admin can establish the first owner only when none exists", () => {
  const ownerless = normalizeProjectAcl({ members: [], teams: [] });
  const withOwner = normalizeProjectAcl({
    members: [{ principal_uid: "alice", role: "owner" }],
  });
  const l1 = projectAclCapabilities(ownerless, {
    isAdmin: true,
    principalCandidates: [],
  });
  assert.deepEqual(projectAclInviteRoles(ownerless, l1), [
    "admin",
    "reviewer",
    "contributor",
    "reader",
    "owner",
  ]);
  assert.deepEqual(
    projectAclInviteRoles(withOwner, l1),
    ["admin", "reviewer", "contributor", "reader"],
  );
  const directAdmin = projectAclCapabilities(withOwner, {
    isAdmin: false,
    principalCandidates: ["bob"],
  });
  assert.deepEqual(
    projectAclInviteRoles(ownerless, directAdmin),
    ["admin", "reviewer", "contributor", "reader"],
  );
});

test("request builders never send invite_to_room and team grants never send a role", () => {
  const humanBody = buildProjectAclHumanInviteBody(" alice ", "reader");
  assert.deepEqual(humanBody, {
    principal_type: "human",
    principal_uid: "alice",
    role: "reader",
  });
  assert.equal("invite_to_room" in humanBody, false);
  assert.equal("access_mode" in humanBody, false);

  const teamBody = buildProjectAclTeamInviteBody(" team-1 ", "rw");
  assert.deepEqual(teamBody, {
    principal_type: "team",
    principal_uid: "team-1",
    access_mode: "rw",
  });
  assert.equal("role" in teamBody, false);
  assert.equal("invite_to_room" in teamBody, false);
  assert.equal("workspace_scope" in teamBody, false);

  const scopedTeamBody = buildProjectAclTeamInviteBody(
    "team-1",
    "ro",
    " workstreams/team-1/ ",
  );
  assert.equal(scopedTeamBody.workspace_scope, "workstreams/team-1/");

  assert.deepEqual(buildProjectAclHumanPatchBody("reviewer"), {
    role: "reviewer",
  });
  assert.deepEqual(buildProjectAclTeamPatchBody("ro"), { access_mode: "ro" });
  assert.deepEqual(
    buildProjectAclTeamPatchBody("rw", "workstreams/team-1/new/"),
    { access_mode: "rw", workspace_scope: "workstreams/team-1/new/" },
  );
  assert.deepEqual(buildProjectAclTransferOwnerBody(" alice "), {
    principal_type: "human",
    principal_uid: "alice",
  });
});

test("paths encode project and principal segments; error kinds classify honestly", () => {
  assert.equal(projectAclPath("p1"), "/projects/p1/acl");
  assert.equal(
    projectAclPath("p/1", "/transfer-owner"),
    "/projects/p%2F1/acl/transfer-owner",
  );
  assert.equal(
    projectAclPrincipalPath("p1", "human", "@alice:example.org"),
    "/projects/p1/acl/human/%40alice%3Aexample.org",
  );
  assert.equal(
    projectAclPrincipalPath("p1", "team", "team 1"),
    "/projects/p1/acl/team/team%201",
  );
  assert.equal(projectAclErrorKind(null), "network");
  assert.equal(projectAclErrorKind(401), "forbidden");
  assert.equal(projectAclErrorKind(403), "forbidden");
  assert.equal(projectAclErrorKind(404), "not_found");
  assert.equal(projectAclErrorKind(409), "conflict");
  assert.equal(projectAclErrorKind(412), "stale");
  assert.equal(projectAclErrorKind(400), "invalid");
  assert.equal(projectAclErrorKind(422), "invalid");
  assert.equal(projectAclErrorKind(503), "server");
  assert.equal(projectAclErrorKind(418), "unknown");
});

test("source wiring: ACL endpoints, no invite_to_room field, overview entry", () => {
  const api = src("api/domains/projectAcl.ts");
  const modal = src("components/ProjectMembersModal.tsx");
  const overview = src("components/ProjectOverview.tsx");
  const workspace = src("components/ProjectWorkspace.tsx");
  const page = src("WorkbenchPage.tsx");
  const barrel = src("api.ts");

  assert.match(barrel, /export \* from "\.\/api\/domains\/projectAcl"/);
  assert.match(api, /controllerRequest\("GET", projectAclPath\(projectId\)\)/);
  assert.match(api, /controllerRequest\(\s*"POST",\s*projectAclPath\(projectId\),\s*buildProjectAclHumanInviteBody/);
  assert.match(api, /controllerRequest\(\s*"PATCH",\s*projectAclPrincipalPath\(projectId, "human", principalUid\)/);
  assert.match(api, /controllerRequest\(\s*"DELETE",\s*projectAclPrincipalPath/);
  assert.match(api, /projectAclPath\(projectId, "\/transfer-owner"\)/);
  assert.match(api, /projectAclPath\(projectId, "\/leave"\)/);
  // The word may appear in a comment, but it must never be emitted as a field.
  assert.doesNotMatch(api, /invite_to_room\s*:/);
  assert.doesNotMatch(modal, /invite_to_room\s*:/);
  assert.doesNotMatch(modal, /updateProjectAclTeamAccess\([^)]*workspaceScope/);

  assert.match(overview, /onOpenMembers/);
  assert.match(overview, /tr\("项目成员"\)/);
  assert.match(workspace, /onOpenMembers\?: \(\) => void/);
  assert.match(workspace, /tr\("成员"\)/);
  assert.match(page, /import \{\s*ProjectMembersModal/);
  assert.match(page, /<ProjectMembersModal/);
  assert.match(page, /onOpenMembers=\{\(\) => setProjectMembersOpen\(true\)\}/);
  assert.match(page, /onOpenMembers=\{\s*selectedProjectEv/);
  assert.match(page, /projectAclPrincipalCandidates\(/);
});
