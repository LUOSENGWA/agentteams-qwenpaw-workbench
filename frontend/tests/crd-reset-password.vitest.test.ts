/**
 * crd.ts validateResetPassword 纯函数单测（0.5.2-beta5 重置密码前端预检，
 * 镜像服务端 human_password_reset.go 规则：UTF-8 rune 计数 8–128 + 去空白非空；
 * CJK 按 1 计）。
 *
 * 被测模块为纯函数（无 window、无拨号），直接 import（tests/ 相对路径惯例，
 * 同 cluster-meta-api.vitest.test.ts 的 ../src/api/domains/* 形态）。
 *
 * 运行：cd frontend && npx --no-install vitest run tests/crd-reset-password.vitest.test.ts
 */
import { describe, expect, it } from "vitest";

import { validateResetPassword } from "../src/api/domains/crd";

describe("validateResetPassword", () => {
  it("8 字符（下界）→ null", () => {
    expect(validateResetPassword("abcdefgh")).toBeNull();
  });

  it("7 字符 → too_short", () => {
    expect(validateResetPassword("abcdefg")).toBe("too_short");
  });

  it("128 字符（上界）→ null", () => {
    expect(validateResetPassword("a".repeat(128))).toBeNull();
  });

  it("129 字符 → too_long", () => {
    expect(validateResetPassword("a".repeat(129))).toBe("too_long");
  });

  it("CJK 按 rune 计：8 个 CJK 字符 → null", () => {
    expect(validateResetPassword("技能心跳测试密码")).toBeNull();
  });

  it("CJK 按 rune 计：7 个 CJK 字符 → too_short", () => {
    expect(validateResetPassword("技能心跳测试密")).toBe("too_short");
  });

  it("空串 → blank", () => {
    expect(validateResetPassword("")).toBe("blank");
  });

  it("8 个空格（全空白）→ blank", () => {
    expect(validateResetPassword("        ")).toBe("blank");
  });

  it("trim 非空但长度 <8（两侧空格包裹短串）→ too_short", () => {
    expect(validateResetPassword(" ab ")).toBe("too_short");
  });
});
