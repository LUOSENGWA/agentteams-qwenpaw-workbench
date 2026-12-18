// D41 单一入口草稿校验单测（node --test；Node 24 原生类型擦除）。
// 运行：cd frontend && node --test tests/entryDraft.test.mts
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  normalizeEntryDraftUrl,
  validateEntryDraft,
} from "../src/lib/entryDraft.ts";

const ok = {
  entry: "http://127.0.0.1:18080/",
  username: "admin",
  password: "pw",
  hasSavedPassword: false,
};

test("归一去尾斜杠，保留无协议地址", () => {
  assert.equal(normalizeEntryDraftUrl("http://h:18080/"), "http://h:18080");
  assert.equal(normalizeEntryDraftUrl("  h:18080  "), "h:18080");
});

test("完整草稿通过", () => {
  assert.equal(validateEntryDraft(ok), null);
});

test("缺地址/账号/密码分别报可读错误", () => {
  assert.match(validateEntryDraft({ ...ok, entry: " " }) || "", /入口地址/);
  assert.match(validateEntryDraft({ ...ok, username: "" }) || "", /Matrix 账号/);
  assert.match(
    validateEntryDraft({ ...ok, password: "", hasSavedPassword: false }) || "",
    /Matrix 密码/,
  );
});

test("密码已保存时留空通过", () => {
  assert.equal(
    validateEntryDraft({ ...ok, password: "", hasSavedPassword: true }),
    null,
  );
});

test("地址含空格/非 http 协议拒绝", () => {
  assert.match(validateEntryDraft({ ...ok, entry: "http://a b:1" }) || "", /空格/);
  assert.match(validateEntryDraft({ ...ok, entry: "ftp://h:21" }) || "", /http/);
});

test("无协议 host:port 允许（由后端探测）", () => {
  assert.equal(validateEntryDraft({ ...ok, entry: "127.0.0.1:18080" }), null);
});

test("统一入口双槽（对齐鸿蒙 A8）：仅外网入口也可通过", () => {
  assert.equal(
    validateEntryDraft({ ...ok, entry: "", entryWan: "https://wan.example.com" }),
    null,
  );
  assert.match(
    validateEntryDraft({ ...ok, entry: "", entryWan: "" }) || "",
    /内网或外网至少一个/,
  );
});

test("外网入口格式非法同样拒绝", () => {
  assert.match(
    validateEntryDraft({ ...ok, entry: "", entryWan: "http://a b:1" }) || "",
    /空格/,
  );
  assert.match(
    validateEntryDraft({ ...ok, entry: "", entryWan: "ftp://h:21" }) || "",
    /http/,
  );
});
