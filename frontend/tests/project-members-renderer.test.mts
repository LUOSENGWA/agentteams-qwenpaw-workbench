// SSR rendering contract for the project members dialog: owner/member/team
// display, role/access-mode controls gated by identity, add forms with free
// text fallback, and honest read-only state. The component uses the host
// React/antd, so bundle it with esbuild and stub antd minimally.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildSync } from "esbuild";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { normalizeProjectAcl } from "../src/lib/projectAcl.ts";

const here = path.dirname(fileURLToPath(import.meta.url));
const E = React.createElement;

const Tag = (p: Record<string, unknown>) =>
  E("span", { "data-stub": "tag" }, p.children as never);

const Button = (p: Record<string, unknown>) =>
  E(
    "button",
    {
      "data-stub": "button",
      type: "button",
      disabled: p.disabled === true,
    },
    p.children as never,
  );

const Select = (p: Record<string, unknown>) =>
  E("span", {
    "data-stub": "select",
    "data-value": String(p.value ?? ""),
    "data-options": (
      (p.options as Array<{ value: unknown }> | undefined) ?? []
    )
      .map((option) => String(option.value))
      .join("|"),
  });

const AutoComplete = (p: Record<string, unknown>) =>
  E("input", {
    "data-stub": "autocomplete",
    "data-value": String(p.value ?? ""),
    placeholder: String(p.placeholder ?? ""),
    "data-options": (
      (p.options as Array<{ value: unknown }> | undefined) ?? []
    )
      .map((option) => String(option.value))
      .join("|"),
  });

const Alert = (p: Record<string, unknown>) =>
  E(
    "div",
    { "data-stub": "alert" },
    p.message as never,
    p.description as never,
  );

const Empty = Object.assign(
  (p: Record<string, unknown>) =>
    E("div", { "data-stub": "empty" }, p.description as never),
  { PRESENTED_IMAGE_SIMPLE: null },
);

const Spin = () => E("span", { "data-stub": "spin" });

const Modal = Object.assign(
  (p: Record<string, unknown>) =>
    p.open
      ? E(
          "div",
          { "data-stub": "modal" },
          p.title as never,
          p.children as never,
        )
      : null,
  { confirm: () => undefined },
);

function installHost(): void {
  const antd = {
    Tag,
    Button,
    Select,
    AutoComplete,
    Alert,
    Empty,
    Spin,
    Modal,
    message: { success() {}, error() {} },
  };
  (globalThis as Record<string, unknown>).window = {
    innerWidth: 1200,
    innerHeight: 900,
    QwenPaw: {
      host: {
        kind: "server",
        React,
        antd,
        antdIcons: {},
        useLocale: () => "zh",
        useTheme: () => "light",
        fetch: async () => ({
          ok: true,
          status: 200,
          json: async () => ({}),
          text: async () => "",
        }),
        getApiUrl: (p: string) => p,
        getApiToken: () => "",
      },
    },
  };
}

async function loadModal(tmp: string) {
  const entry = path.join(
    here,
    "..",
    "src",
    "components",
    "ProjectMembersModal.tsx",
  );
  const outfile = path.join(tmp, "project-members-modal.mjs");
  buildSync({
    entryPoints: [entry],
    bundle: true,
    format: "esm",
    platform: "node",
    outfile,
    jsx: "transform",
    logLevel: "silent",
  });
  const mod = (await import(pathToFileURL(outfile).href)) as {
    ProjectMembersModal: (props: Record<string, unknown>) => unknown;
  };
  return mod.ProjectMembersModal;
}

const acl = normalizeProjectAcl({
  project_uid: "p1",
  owner_type: "human",
  owner_id: "alice",
  owner_team_id: "owner-team",
  acl_version: 3,
  members: [
    { principal_uid: "alice", role: "owner" },
    { principal_uid: "bob", role: "admin" },
    { principal_uid: "carol", role: "reader" },
  ],
  teams: [
    {
      team_uid: "team-1",
      access_mode: "rw",
      workspace_scope: "workstreams/team-1/",
    },
  ],
});

function render(props: Record<string, unknown>): string {
  return renderToStaticMarkup(
    E(ProjectMembersModalRef, {
      open: true,
      projectId: "p1",
      projectTitle: "Alpha",
      onClose: () => undefined,
      isAdmin: false,
      principalCandidates: [],
      humans: [],
      teams: [],
      initialAcl: acl,
      ...props,
    }) as never,
  );
}

let ProjectMembersModalRef: (props: Record<string, unknown>) => unknown;

test("project members SSR: owner view shows grants and owner-only controls", async () => {
  installHost();
  const tmp = mkdtempSync(path.join(tmpdir(), "project-members-renderer-"));
  try {
    ProjectMembersModalRef = await loadModal(tmp);
    const html = render({ principalCandidates: ["alice"] });
    assert.match(html, /data-project-members="1"/);
    assert.match(html, /data-member="alice"/);
    assert.match(html, /data-member="bob"/);
    assert.match(html, /data-member="carol"/);
    assert.match(html, /data-team="team-1"/);
    assert.match(html, /直接成员（3）/);
    assert.match(html, /团队授权（1）/);
    assert.match(html, /所有者团队：owner-team/);
    assert.match(html, /工作区范围：workstreams\/team-1\//);
    assert.match(html, /添加授权/);
    assert.match(html, /人员列表不可用/);
    assert.match(html, /转让所有权/);
    assert.match(html, /移除/);
    assert.match(html, /data-value="admin"/);
    assert.match(html, /data-value="rw"/);
    assert.match(html, /data-options="admin\|reviewer\|contributor\|reader"/);
    // Owner must transfer before leaving; leave button is not shown.
    assert.match(html, /项目所有者需先转让所有权才能退出。/);
    assert.doesNotMatch(html, /退出项目/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("project members SSR: L1 admin without owner gets add forms and candidates", async () => {
  installHost();
  const tmp = mkdtempSync(path.join(tmpdir(), "project-members-renderer-"));
  try {
    ProjectMembersModalRef = await loadModal(tmp);
    const html = render({
      isAdmin: true,
      principalCandidates: [],
      humans: [{ name: "alice", displayName: "Alice" }],
      teams: [{ name: "team-1", displayName: "Team One" }],
      initialAcl: normalizeProjectAcl({
        project_uid: "p1",
        acl_version: 1,
        members: [],
        teams: [],
      }),
    });
    assert.match(html, /该项目尚未设置所有者。/);
    assert.match(html, /添加授权/);
    assert.match(html, /尚无直接成员/);
    assert.match(html, /尚无团队授权/);
    assert.match(html, /data-options="[^"]*alice/);
    assert.match(html, /data-options="[^"]*team-1/);
    assert.match(
      html,
      /data-options="admin\|reviewer\|contributor\|reader\|owner"/,
    );
    assert.match(
      html,
      /该项目尚无所有者；L1 管理员可添加一名人类成员并选择「所有者」补齐/,
    );
    assert.doesNotMatch(html, /人员列表不可用/);
    assert.doesNotMatch(html, /团队列表不可用/);
    assert.doesNotMatch(html, /当前仅可查看项目成员/);
    assert.doesNotMatch(html, /退出项目/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("project members SSR: non-manager is read-only; reader may leave", async () => {
  installHost();
  const tmp = mkdtempSync(path.join(tmpdir(), "project-members-renderer-"));
  try {
    ProjectMembersModalRef = await loadModal(tmp);
    const reader = render({ principalCandidates: ["carol"] });
    assert.match(reader, /当前仅可查看项目成员/);
    assert.doesNotMatch(reader, /添加授权/);
    assert.doesNotMatch(reader, /转让所有权/);
    assert.doesNotMatch(reader, /移除/);
    assert.match(reader, /退出项目/);

    const stranger = render({ principalCandidates: ["zoe"] });
    assert.match(stranger, /当前仅可查看项目成员/);
    assert.doesNotMatch(stranger, /退出项目/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("project members SSR: direct admin can manage peers' roles but not transfer", async () => {
  installHost();
  const tmp = mkdtempSync(path.join(tmpdir(), "project-members-renderer-"));
  try {
    ProjectMembersModalRef = await loadModal(tmp);
    const html = render({ principalCandidates: ["bob"] });
    assert.match(html, /添加授权/);
    assert.match(html, /退出项目/);
    assert.doesNotMatch(html, /转让所有权/);
    // bob (admin, self) is not editable for a direct admin; owner row is a tag.
    assert.match(html, /data-value="reader"/);
    assert.match(html, /管理员/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});
