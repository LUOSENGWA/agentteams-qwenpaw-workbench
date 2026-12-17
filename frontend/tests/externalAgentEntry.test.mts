// Join/Onboarding entry contract tests (node --test; Node type stripping).
// Covers state mapping, the display whitelist that drops secrets, exchange
// response sanitization, and source wiring for the user tab + admin section.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import {
  joinBindingState,
  joinStatusFromExchange,
  safeJoinIdentity,
} from "../src/lib/joinEntry.ts";

const here = path.dirname(fileURLToPath(import.meta.url));
const src = (rel: string) => readFileSync(path.join(here, "..", "src", rel), "utf8");

test("binding state maps bound / unbound / revoked", () => {
  assert.equal(joinBindingState(null), "unbound");
  assert.equal(joinBindingState({ bound: false, reason: "no_local_binding" }), "unbound");
  assert.equal(
    joinBindingState({ bound: false, reason: "no_local_binding", state: "revoked" }),
    "revoked",
  );
  assert.equal(
    joinBindingState({ bound: false, reason: "binding_token_invalid" }),
    "revoked",
  );
  assert.equal(
    joinBindingState({ bound: true, state: "bound", team: "t", role: "assistant" }),
    "bound",
  );
});

test("safeJoinIdentity whitelists display fields and drops every secret", () => {
  const status = {
    bound: true,
    state: "bound",
    agent: { id: "ext-alpha", name: "ext-alpha", team: "team-alpha", role: "assistant" },
    team: "team-alpha",
    role: "assistant",
    matrix: {
      userId: "@ext-alpha:matrix.local",
      homeserverUrl: "https://matrix.local",
      accessToken: "MATRIX-ACCESS-TOKEN-SECRET",
      password: "MATRIX-PASSWORD-SECRET",
    },
    bindingToken: "BINDING-TOKEN-SECRET",
    joinCode: "JN-JOIN-CODE-SECRET",
    rooms: ["!team-alpha:matrix.local"],
    channelAgentId: "default",
    expiresAt: "2027-01-01T00:00:00Z",
  };
  const identity = safeJoinIdentity(status as never);
  assert.equal(identity.agentName, "ext-alpha");
  assert.equal(identity.team, "team-alpha");
  assert.equal(identity.role, "assistant");
  assert.equal(identity.matrixUserId, "@ext-alpha:matrix.local");
  assert.equal(identity.homeserverUrl, "https://matrix.local");
  assert.equal(identity.expiresAt, "2027-01-01T00:00:00Z");
  assert.equal(identity.rooms.length, 1);
  const serialized = JSON.stringify(identity);
  for (const secret of [
    "MATRIX-ACCESS-TOKEN-SECRET",
    "MATRIX-PASSWORD-SECRET",
    "BINDING-TOKEN-SECRET",
    "JN-JOIN-CODE-SECRET",
  ]) {
    assert.equal(serialized.includes(secret), false, secret);
  }
});

test("joinStatusFromExchange keeps only safe identity and never returns secrets", () => {
  const exchange = {
    bindingToken: "BINDING-TOKEN-SECRET",
    agent: { id: "ext-beta", name: "ext-beta", team: "team-beta", role: "assistant" },
    team: "team-beta",
    role: "assistant",
    matrix: {
      userId: "@ext-beta:matrix.local",
      homeserverUrl: "https://matrix.local/",
      accessToken: "MATRIX-ACCESS-TOKEN-SECRET",
      password: "MATRIX-PASSWORD-SECRET",
    },
    rooms: ["!team-beta:matrix.local"],
    expiresAt: "2027-01-01T00:00:00Z",
    localChannel: { applied: true, agentId: "default" },
  };
  const status = joinStatusFromExchange(exchange);
  assert.equal(status.bound, true);
  assert.equal(status.state, "bound");
  assert.equal(status.agent?.name, "ext-beta");
  assert.equal(status.team, "team-beta");
  assert.equal(status.role, "assistant");
  assert.equal(status.matrix?.userId, "@ext-beta:matrix.local");
  assert.equal(status.channelAgentId, "default");
  assert.equal(status.localChannel?.applied, true);
  const serialized = JSON.stringify(status);
  for (const secret of [
    "MATRIX-ACCESS-TOKEN-SECRET",
    "MATRIX-PASSWORD-SECRET",
    "BINDING-TOKEN-SECRET",
  ]) {
    assert.equal(serialized.includes(secret), false, secret);
  }
  assert.equal(serialized.includes("accessToken"), false);
  assert.equal(serialized.includes("password"), false);
});

test("user Join tab source: password token input + existing join endpoints, no local secret storage", () => {
  const joinSection = src("components/JoinSection.tsx");
  assert.match(joinSection, /type="password"/);
  assert.match(joinSection, /exchangeJoinCode\(/);
  assert.match(joinSection, /fetchJoinStatus\(/);
  assert.match(joinSection, /revokeJoinBinding\(/);
  assert.match(joinSection, /data-join-token="1"/);
  assert.match(joinSection, /data-join-state=\{state\}/);
  assert.match(joinSection, /data-join-identity="1"/);
  assert.match(joinSection, /助手任务\/进度接口尚未就绪/);
  assert.doesNotMatch(joinSection, /\blocalStorage\s*\.|\bsessionStorage\s*\./);
  assert.doesNotMatch(joinSection, /console\.(log|info|warn|error)/);
  // The exchange result must go through the whitelist helper, not directly
  // into rendered state.
  assert.match(joinSection, /joinStatusFromExchange\(result\)/);

  const api = src("api/domains/externalAgent.ts");
  assert.match(api, /\/agentteams-proxy\/join\/exchange/);
  assert.match(api, /\/agentteams-proxy\/join\/revoke/);
  assert.match(api, /\/agentteams-proxy\/join\/status/);
  assert.match(api, /export async function revokeJoinCode/);
  assert.match(api, /export async function listExternalAgents/);
  assert.match(api, /status === 404 \|\| status === 405/);
});

test("top-level Join tab is wired into tab routes, WorkbenchPage and mobile quick bar", () => {
  const routes = src("lib/tabRoute.ts");
  assert.match(routes, /"home" \| "projects" \| "team" \| "join" \| "inbox"/);
  assert.match(routes, /case "join":/);
  const page = src("WorkbenchPage.tsx");
  assert.match(page, /import JoinSection from "\.\/components\/JoinSection"/);
  assert.match(page, /key: "join", label: tabLabel\(DoorIcon, tr\("接入\/纳管"\)\)/);
  assert.match(page, /children: <JoinSection \/>/);
  const quick = src("lib/mobileQuickBar.ts");
  assert.match(quick, /key: "join", label: "接入\/纳管"/);
});

test("admin External section: no d41 default, explicit team selection, join-code revoke, assistant labels", () => {
  const section = src("manage/ExternalSection.tsx");
  assert.doesNotMatch(section, /"d41"/);
  assert.doesNotMatch(section, /useState\("d41"\)/);
  assert.match(section, /useState\(""\)/);
  assert.match(section, /fetchTeamsForAccess/);
  assert.match(section, /请选择团队/);
  assert.match(section, /listExternalAgents/);
  assert.match(section, /revokeJoinCode/);
  assert.match(section, /owner=human，runtime=qwenpaw/);
  assert.doesNotMatch(section, /useState<"worker" \| "assistant">\("assistant"\)/);
  assert.match(section, /useState<"" \| "worker" \| "assistant">\(""\)/);
  assert.match(section, /请选择角色/);
  assert.match(section, /if \(!fRole\)/);
});
