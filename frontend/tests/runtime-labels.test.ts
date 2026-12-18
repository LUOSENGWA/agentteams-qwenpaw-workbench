// runtimeLabels：face 标题词典 + 字段兜底（F-CFG-I18N）。
import assert from "node:assert/strict";

import {
  applyModeReason,
  fieldHelp,
  fieldLabel,
  labelFor,
} from "../src/lib/runtimeLabels.ts";

let n = 0;
const ok = (name: string, fn: () => void): void => {
  fn();
  n += 1;
  console.log(`  PASS ${n} ${name}`);
};

ok("OpenClaw face → 中文（gateway/工具/MCP）", () => {
  assert.equal(labelFor("openclaw", "gateway"), "网关");
  assert.equal(labelFor("openclaw", "tools"), "工具");
  assert.equal(labelFor("openclaw", "mcp"), "MCP");
});

ok("Hermes face → 中文（approvals/embedding 类不误翻）", () => {
  assert.equal(labelFor("hermes", "approvals"), "审批");
  assert.equal(labelFor("hermes", "mcp_servers"), "MCP 服务");
});

ok("未知 face：有上游 label 用 label", () => {
  assert.equal(labelFor("hermes", "no_such_face", "Custom Label"), "Custom Label");
});

ok("未知 face：无 label 回原 id", () => {
  assert.equal(labelFor("hermes", "no_such_face"), "no_such_face");
});

ok("两个运行时互不串味", () => {
  // openclaw 没有 approvals 词条 → 不是「审批」而是回 id
  assert.equal(labelFor("openclaw", "approvals"), "approvals");
  assert.equal(labelFor("hermes", "skills-plugins"), "skills-plugins");
});

ok("字段标题：surface label 优先", () => {
  assert.equal(fieldLabel("hermes", "gateway.auth.token", "Token"), "Token");
});

ok("字段标题：无 label 用尾段且去分隔符", () => {
  assert.equal(fieldLabel("hermes", "gateway.max_retry_count", ""), "max retry count");
});

ok("Pi v8 face / field labels and help", () => {
  assert.equal(labelFor("pi", "model"), "模型网关");
  assert.equal(labelFor("pi", "settings"), "Pi 设置");
  assert.equal(labelFor("pi", "mcp"), "MCP 服务");
  assert.equal(labelFor("pi", "runtime"), "运行时限制");
  assert.equal(fieldLabel("pi", "model.wire", "Model API wire"), "模型 API 协议");
  assert.equal(fieldLabel("pi", "model.contextWindow", ""), "上下文窗口");
  assert.equal(fieldLabel("pi", "runtime.packageOpTimeoutSeconds", ""), "包操作超时（秒）");
  assert.match(fieldHelp("pi", "model.wire") ?? "", /openai-completions/);
  assert.match(fieldHelp("pi", "mcp.servers") ?? "", /mcp\.json/);
});

ok("DSH runtime labels and restart explanation", () => {
  assert.equal(labelFor("deepseek-harness", "prompt"), "提示词");
  assert.equal(labelFor("deepseek-harness", "heartbeat"), "自主检查");
  assert.equal(fieldLabel("deepseek-harness", "prompt.identity", ""), "身份提示词");
  assert.match(fieldHelp("deepseek-harness", "model.baseUrl") ?? "", /DEEPSEEK_BASE_URL/);
  assert.match(
    applyModeReason("pi", "restart"),
    /运行限额仅在 bridge 启动时读取|runtime limits.*bridge starts/,
  );
  assert.match(applyModeReason("pi", "next-turn"), /重渲染并回收 idle room/);
  assert.match(applyModeReason("deepseek-harness", "next-turn"), /新的 dsh 进程/);
});

console.log(`runtime-labels: ${n} tests passed`);
