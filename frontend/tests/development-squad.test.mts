import test from "node:test";
import assert from "node:assert/strict";
import {
  developmentSquadNameError,
  developmentSquadPrompt,
  developmentSquadRepositorySlug,
  parseSquadManifest,
} from "../src/lib/developmentSquadModel.ts";

const roles = ["leader", "developer", "reviewer", "tester"];
const manifest = {
  version: "1.3.0",
  team: { name: "dev-team" },
  agents: roles.map((role) => ({ role, runtime: "codex", title: role })),
  mcps: [{ name: "github", secureInput: { provider: "github" } }],
  skills: roles.map((role) => ({
    role,
    name: `dev-squad-${role}`,
    path: `v1/dev-squad-${role}/SKILL.md`,
  })),
  form: {
    title: "部署开发小队",
    description: "desc",
    submitLabel: "一键部署",
    fields: [
      { key: "name", label: "小队标识" },
      { key: "repository", label: "负责仓库" },
      { key: "model", label: "统一模型（选填）" },
    ],
  },
};

test("squad name and repository validators", () => {
  assert.equal(developmentSquadNameError("dev-team"), null);
  assert.notEqual(developmentSquadNameError("Dev"), null);
  assert.equal(
    developmentSquadRepositorySlug("https://github.com/owner/repo"),
    "owner/repo",
  );
  assert.equal(developmentSquadRepositorySlug("owner/repo"), "owner/repo");
  assert.equal(developmentSquadRepositorySlug("not-a-repo"), null);
});

test("official development manifest parses and prompt includes role skills", () => {
  const parsed = parseSquadManifest(manifest, "development-squad");
  assert.equal(parsed.provider, "github");
  assert.equal(parsed.agents.length, 4);
  assert.equal(parsed.agents[0].skillName, "dev-squad-leader");
  const prompt = developmentSquadPrompt({
    name: "demo",
    repository: "owner/repo",
    model: "qwen3.8-flash",
    manifest: parsed,
    requestId: "req-1",
  });
  assert.match(prompt, /请部署开发小队 \*\*demo\*\*/);
  assert.match(prompt, /dev-squad-leader/);
  assert.match(prompt, /owner\/repo/);
  assert.match(prompt, /先发布四份角色 Skill/);
  assert.match(prompt, /请求 req-1/);
});

test("manifest validation rejects missing leader and wrong skill names", () => {
  const missing = { ...manifest, agents: manifest.agents.filter((a) => a.role !== "leader") };
  assert.throws(() => parseSquadManifest(missing, "development-squad"));
  const badSkill = {
    ...manifest,
    skills: manifest.skills.map((s, i) => (i === 0 ? { ...s, name: "wrong-skill" } : s)),
  };
  assert.throws(() => parseSquadManifest(badSkill, "development-squad"));
});
