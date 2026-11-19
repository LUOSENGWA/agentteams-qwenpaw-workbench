// P0-B 硬约束 — Knowledge API 探测分类纯函数单测（node --test；Node 24 原生类型擦除）。
// 运行：cd frontend && node --test tests/kb-probe.test.mts
// 契约：GET /api/v1/knowledge/scopes（1412-02 §4.2）；
// indexer 未接线（UnwiredSource）→ 503 upstream_unavailable = not-wired（预期态，禁弹窗）。
import assert from "node:assert/strict";
import { test } from "node:test";

import { classifyKnowledgeProbe } from "../src/lib/kbProbe.ts";

test("200 = available", () => {
  assert.equal(classifyKnowledgeProbe(200, ""), "available");
  assert.equal(classifyKnowledgeProbe(200, '{"scopes":[]}'), "available");
});

test("503 upstream_unavailable = not-wired（indexer 未接线，预期态，不弹窗）", () => {
  assert.equal(
    classifyKnowledgeProbe(503, "upstream_unavailable: PC/ReMe knowledge indexer is not wired yet"),
    "not-wired",
  );
  assert.equal(classifyKnowledgeProbe(503, "boom"), "error");
});

test("404/405 = not-deployed（路由未部署 / 未接入）", () => {
  assert.equal(classifyKnowledgeProbe(404, "404 page not found"), "not-deployed");
  assert.equal(classifyKnowledgeProbe(405, ""), "not-deployed");
});

test("其他状态码与网络层失败 = error（不弹窗）", () => {
  assert.equal(classifyKnowledgeProbe(500, "oops"), "error");
  assert.equal(classifyKnowledgeProbe(401, "unauthorized"), "error");
  assert.equal(classifyKnowledgeProbe(null, "fetch failed"), "error");
});
