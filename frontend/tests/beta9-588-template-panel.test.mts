// 9.588 模板版本面板接线守卫（静态）：版本列表/差异摘要/恢复草稿 UI。
// 运行：node --experimental-strip-types --test tests/beta9-588-template-panel.test.mts
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const read = (rel: string) =>
  readFileSync(path.join(here, "..", "src", rel), "utf8");

test("模板版本面板：开关、列表、差异与恢复", () => {
  const panel = read("components/ProjectWorkflowPanel.tsx");
  assert.match(panel, /fetchTemplateVersions,\s*\n\s*fetchTemplateDiff,\s*\n\s*restoreTemplateDraft,/);
  assert.match(panel, /const \[verOpen, setVerOpen\] = React\.useState\(false\)/);
  assert.match(panel, /void fetchTemplateVersions\(projectTplId\)\.then/);
  assert.match(panel, /const inspectVersion = React\.useCallback\(\(v: number\) => \{/);
  assert.match(panel, /fetchTemplateDiff\(projectTplId, v, projectTplVer\)/);
  assert.match(panel, /restoreTemplateDraft\(projectTplId, v\)/);
  assert.match(panel, /tr\("模板版本"\)/);
  assert.match(panel, /tr\("恢复为草稿"\)/);
});

test("模板版本面板：i18n 键存在（中英）", () => {
  const kanban = readFileSync(
    path.join(here, "..", "src", "i18n", "domains", "kanban.ts"),
    "utf8",
  );
  for (const key of ["模板版本", "收起模板版本", "加载模板版本中…", "恢复为草稿", "已生成草稿 v{n}"]) {
    assert.ok(kanban.includes(`"${key}"`), `missing i18n key ${key}`);
  }
});
