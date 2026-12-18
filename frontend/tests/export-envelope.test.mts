// v4 导出信封（WebCrypto）单测：与后端 export_envelope.py / 鸿蒙 App 同格式。
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  buildExportEnvelope,
  decryptExportEnvelope,
} from "../src/lib/exportEnvelope.ts";

test("v4 envelope roundtrip", async () => {
  const env = await buildExportEnvelope("password-123", '{"a":1,"token":"secret"}');
  assert.equal(env.v, 4);
  assert.equal(env.alg, "AES-256-GCM");
  assert.equal(env.salt.length, 32);
  assert.equal(env.wrappedKey.length, 120);
  assert.equal(env.iv.length, 24);
  assert.ok(env.iter >= 100000);
  const plain = await decryptExportEnvelope("password-123", env);
  assert.equal(plain, '{"a":1,"token":"secret"}');
  // 明文凭据不出现在信封里
  assert.ok(!JSON.stringify(env).includes("secret"));
});

test("wrong password rejected; plaintext rejected; short password rejected", async () => {
  const env = await buildExportEnvelope("password-123", "{}");
  await assert.rejects(
    () => decryptExportEnvelope("wrong-password-9", env),
    /解密失败/,
  );
  await assert.rejects(
    () => decryptExportEnvelope("password-123", { controller_token: "x" }),
    /不是 v4 密文信封/,
  );
  await assert.rejects(() => buildExportEnvelope("short", "{}"), /至少 8 位/);
});
