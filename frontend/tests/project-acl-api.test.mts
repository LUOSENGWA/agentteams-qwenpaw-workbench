// HTTP wiring for the project ACL API domain: proxy prefix, methods, encoded
// paths and request bodies (node --test; esbuild bundle + mocked host fetch).
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildSync } from "esbuild";
import React from "react";

const here = path.dirname(fileURLToPath(import.meta.url));

interface RecordedCall {
  path: string;
  method: string;
  body: Record<string, unknown> | null;
}

let calls: RecordedCall[] = [];
let nextStatus = 200;
let nextPayload: unknown = {};

function installHost(): void {
  (globalThis as Record<string, unknown>).window = {
    innerWidth: 1200,
    innerHeight: 900,
    QwenPaw: {
      host: {
        kind: "server",
        React,
        antd: {},
        antdIcons: {},
        useLocale: () => "zh",
        useTheme: () => "light",
        fetch: async (requestPath: string, init?: RequestInit) => {
          calls.push({
            path: requestPath,
            method: init?.method || "GET",
            body:
              typeof init?.body === "string" && init.body
                ? (JSON.parse(init.body) as Record<string, unknown>)
                : null,
          });
          return {
            ok: nextStatus >= 200 && nextStatus < 300,
            status: nextStatus,
            headers: new Headers(),
            text: async () => JSON.stringify(nextPayload ?? null),
          };
        },
        getApiUrl: (p: string) => p,
        getApiToken: () => "",
      },
    },
  };
}

async function loadApi(tmp: string) {
  const entry = path.join(
    here,
    "..",
    "src",
    "api",
    "domains",
    "projectAcl.ts",
  );
  const outfile = path.join(tmp, "project-acl-api.mjs");
  buildSync({
    entryPoints: [entry],
    bundle: true,
    format: "esm",
    platform: "node",
    outfile,
    logLevel: "silent",
  });
  return (await import(pathToFileURL(outfile).href)) as {
    fetchProjectAcl: (projectId: string) => Promise<unknown>;
    inviteProjectAclHuman: (
      projectId: string,
      principalUid: string,
      role: string,
    ) => Promise<void>;
    inviteProjectAclTeam: (
      projectId: string,
      teamUid: string,
      accessMode: string,
    ) => Promise<void>;
    updateProjectAclHumanRole: (
      projectId: string,
      principalUid: string,
      role: string,
    ) => Promise<void>;
    updateProjectAclTeamAccess: (
      projectId: string,
      teamUid: string,
      accessMode: string,
    ) => Promise<void>;
    removeProjectAclPrincipal: (
      projectId: string,
      principalType: "human" | "team",
      principalUid: string,
    ) => Promise<void>;
    transferProjectAclOwner: (
      projectId: string,
      principalUid: string,
    ) => Promise<void>;
    leaveProjectAcl: (projectId: string) => Promise<void>;
  };
}

function reset(status: number, payload: unknown): void {
  calls = [];
  nextStatus = status;
  nextPayload = payload;
}

test("project ACL API: GET mapping, 404 null, and error propagation", async () => {
  installHost();
  const tmp = mkdtempSync(path.join(tmpdir(), "project-acl-api-"));
  try {
    const api = await loadApi(tmp);
    reset(200, {
      project_uid: "p1",
      owner_id: "alice",
      acl_version: 2,
      members: [{ principal_uid: "alice", role: "owner" }],
      teams: [{ team_uid: "team-1", access_mode: "rw" }],
    });
    const acl = (await api.fetchProjectAcl("p/1")) as {
      project_uid: string;
      members: Array<{ principal_uid: string; role: string }>;
    };
    assert.equal(calls.length, 1);
    assert.equal(calls[0].method, "GET");
    assert.equal(
      calls[0].path,
      "/agentteams-proxy/controller/api/v1/projects/p%2F1/acl",
    );
    assert.equal(calls[0].body, null);
    assert.equal(acl.project_uid, "p1");
    assert.deepEqual(acl.members, [{ principal_uid: "alice", role: "owner" }]);

    reset(404, { code: "not_found", message: "project not found" });
    assert.equal(await api.fetchProjectAcl("p1"), null);

    reset(403, { code: "forbidden", message: "not project admin" });
    await assert.rejects(
      () => api.fetchProjectAcl("p1"),
      /HTTP 403: forbidden: not project admin/,
    );
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("project ACL API: mutations use the expected methods, paths and bodies", async () => {
  installHost();
  const tmp = mkdtempSync(path.join(tmpdir(), "project-acl-api-"));
  try {
    const api = await loadApi(tmp);
    const ok = { project_uid: "p1", members: [], teams: [] };

    reset(200, ok);
    await api.inviteProjectAclHuman("p1", "alice", "reader");
    assert.deepEqual(calls[0], {
      path: "/agentteams-proxy/controller/api/v1/projects/p1/acl",
      method: "POST",
      body: { principal_type: "human", principal_uid: "alice", role: "reader" },
    });
    assert.equal("invite_to_room" in (calls[0].body ?? {}), false);

    reset(200, ok);
    await api.inviteProjectAclTeam("p1", "team-1", "rw");
    assert.deepEqual(calls[0], {
      path: "/agentteams-proxy/controller/api/v1/projects/p1/acl",
      method: "POST",
      body: {
        principal_type: "team",
        principal_uid: "team-1",
        access_mode: "rw",
      },
    });

    reset(200, ok);
    await api.updateProjectAclHumanRole("p1", "@alice:example.org", "admin");
    assert.deepEqual(calls[0], {
      path:
        "/agentteams-proxy/controller/api/v1/projects/p1/acl/human/%40alice%3Aexample.org",
      method: "PATCH",
      body: { role: "admin" },
    });

    reset(200, ok);
    await api.updateProjectAclTeamAccess("p1", "team 1", "ro");
    assert.deepEqual(calls[0], {
      path:
        "/agentteams-proxy/controller/api/v1/projects/p1/acl/team/team%201",
      method: "PATCH",
      body: { access_mode: "ro" },
    });

    reset(200, ok);
    await api.removeProjectAclPrincipal("p1", "human", "alice");
    assert.deepEqual(calls[0], {
      path: "/agentteams-proxy/controller/api/v1/projects/p1/acl/human/alice",
      method: "DELETE",
      body: null,
    });

    reset(200, ok);
    await api.removeProjectAclPrincipal("p1", "team", "team-1");
    assert.equal(calls[0].method, "DELETE");
    assert.equal(
      calls[0].path,
      "/agentteams-proxy/controller/api/v1/projects/p1/acl/team/team-1",
    );

    reset(200, ok);
    await api.transferProjectAclOwner("p1", "bob");
    assert.deepEqual(calls[0], {
      path:
        "/agentteams-proxy/controller/api/v1/projects/p1/acl/transfer-owner",
      method: "POST",
      body: { principal_type: "human", principal_uid: "bob" },
    });

    reset(200, ok);
    await api.leaveProjectAcl("p1");
    assert.deepEqual(calls[0], {
      path: "/agentteams-proxy/controller/api/v1/projects/p1/acl/leave",
      method: "POST",
      body: null,
    });
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});
