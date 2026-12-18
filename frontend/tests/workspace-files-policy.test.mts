// Workbench mirror of the dashboard's workspace-files policy tests.
// Run: node --test tests/workspace-files-policy.test.mts
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  isKnowledgeBaseWritablePath,
  validateKnowledgeBaseWritePath,
} from "../src/lib/workspaceFilesPolicy.ts";

test("knowledge base write allowlist accepts MEMORY.md, memory/** and digest/**", () => {
  for (const path of [
    "MEMORY.md",
    "memory",
    "memory/2026-09-15.md",
    "memory/2026-09-15/topic.md",
    "digest",
    "digest/wiki/index.md",
    "digest/wiki/sub/page.md",
    "memory/a..b.md",
  ]) {
    assert.equal(validateKnowledgeBaseWritePath(path), null, path);
    assert.equal(isKnowledgeBaseWritablePath(path), true, path);
  }
});

test("knowledge base write allowlist rejects paths with Controller error messages", () => {
  const cases: [string, string][] = [
    ["", "path is required (memory/ or digest/)"],
    ["/MEMORY.md", "path must be a relative POSIX path"],
    ["memory\\notes.md", "path must be a relative POSIX path"],
    ["memory/a\u0000b.md", "path must be a relative POSIX path"],
    ["MEMORY.md\\", "path must be a relative POSIX path"],
    ["memory/a/b/c/d.md", "path is too deep"],
    ["memory/a/b/c/d", "path is too deep"],
    ["memory//notes.md", "path contains an invalid segment"],
    ["memory/./notes.md", "path contains an invalid segment"],
    ["memory/../SOUL.md", "path contains an invalid segment"],
    ["../MEMORY.md", "path contains an invalid segment"],
    ["memory/../../SOUL.md", "path contains an invalid segment"],
    [".qwenpaw/agent.json", "hidden paths are not accessible"],
    [".copaw/agent.json", "hidden paths are not accessible"],
    [".git/config", "hidden paths are not accessible"],
    [".reme_store_v1/index.json", "hidden paths are not accessible"],
    [".skill.json.lock", "hidden paths are not accessible"],
    ["memory/.hidden", "hidden paths are not accessible"],
    ["memory/x/.hidden", "hidden paths are not accessible"],
    ["digest/.keep", "hidden paths are not accessible"],
    [
      "MEMORY.md/notes.md",
      "file roots are single top-level files (e.g. MEMORY.md); use memory/ or digest/ for nested paths",
    ],
    ["SOUL.md", "path is not in the knowledge base allowlist"],
    ["PROFILE.md", "path is not in the knowledge base allowlist"],
    ["AGENTS.md", "path is not in the knowledge base allowlist"],
    ["TODO.md", "path is not in the knowledge base allowlist"],
    ["MEMORY.MD", "path is not in the knowledge base allowlist"],
    ["memoryX/notes.md", "path is not in the knowledge base allowlist"],
    ["digestx", "path is not in the knowledge base allowlist"],
    ["memories/x.md", "path is not in the knowledge base allowlist"],
    ["checkpoints/shadow.git", "path is not in the knowledge base allowlist"],
    ["skills/some-skill.md", "path is not in the knowledge base allowlist"],
  ];
  for (const [path, reason] of cases) {
    assert.equal(validateKnowledgeBaseWritePath(path), reason, path);
    assert.equal(isKnowledgeBaseWritablePath(path), false, path);
  }
});

test("knowledge base write allowlist bounds each segment at 255 UTF-8 bytes", () => {
  const exact = `memory/${"é".repeat(126)}.md`; // 126*2 + 3 = 255 bytes
  assert.equal(validateKnowledgeBaseWritePath(exact), null);
  const tooLong = `memory/${"é".repeat(127)}.md`; // 127*2 + 3 = 257 bytes
  assert.equal(validateKnowledgeBaseWritePath(tooLong), "path segment is too long");
  assert.equal(
    validateKnowledgeBaseWritePath(`memory/${"a".repeat(256)}`),
    "path segment is too long",
  );
});
