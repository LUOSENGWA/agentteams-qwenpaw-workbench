// 9.588/9.589 模板版本面板接线守卫（静态）：开关组件 + 版本面板挂载。
// 运行：node --experimental-strip-types --test tests/beta9-588-template-panel.test.mts
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const read = (rel: string) =>
  readFileSync(path.join(here, "..", "src", rel), "utf8");

test("模板版本面板：主面板只接线，逻辑在 TemplateVersionsPanel", () => {
  const panel = read("components/ProjectWorkflowPanel.tsx");
  assert.match(panel, /import \{ TemplateVersionsPanel, TemplateVersionsToggle \} from "\.\/TemplateVersionsPanel";/);
  assert.match(panel, /const \[verOpen, setVerOpen\] = React\.useState\(false\)/);
  assert.match(panel, /<TemplateVersionsToggle open=\{verOpen\} onToggle=\{\(\) => setVerOpen\(\(x\) => !x\)\} \/>/);
  assert.match(panel, /<TemplateVersionsPanel templateId=\{projectTplId\} boundVersion=\{projectTplVer\} \/>/);
  // 逻辑已抽离：主面板不再直接调模板 API。
  assert.doesNotMatch(panel, /fetchTemplateVersions\(/);
  assert.doesNotMatch(panel, /restoreTemplateDraft\(/);
});

test("TemplateVersionsPanel：版本列表/差异/恢复与 i18n 键", () => {
  const tv = read("components/TemplateVersionsPanel.tsx");
  assert.match(tv, /export function TemplateVersionsToggle/);
  assert.match(tv, /export function TemplateVersionsPanel/);
  assert.match(tv, /fetchTemplateVersions\(templateId\)/);
  assert.match(tv, /fetchTemplateDiff\(templateId, v, boundVersion\)/);
  assert.match(tv, /restoreTemplateDraft\(templateId, v\)/);
  assert.match(tv, /tr\("模板版本"\)/);
  assert.match(tv, /tr\("恢复为草稿"\)/);
  const kanban = readFileSync(
    path.join(here, "..", "src", "i18n", "domains", "kanban.ts"),
    "utf8",
  );
  for (const key of ["模板版本", "收起模板版本", "加载模板版本中…", "暂无模板版本记录", "恢复为草稿", "已生成草稿 v{n}"]) {
    assert.ok(kanban.includes(`"${key}"`), `missing i18n key ${key}`);
  }
});
