import assert from "node:assert/strict";
import { test } from "node:test";

import {
  entryTlsCovered,
  literalIP,
  rootCertificateInfo,
} from "../src/lib/entryTls.ts";

const generated = {
  available: true,
  generated: true,
  rootFingerprint: "AB".repeat(32),
  rootCertificate: "-----BEGIN CERTIFICATE-----\nTEST\n-----END CERTIFICATE-----",
};

test("根证书只在生成证书且安全上下文展示", () => {
  assert.equal(rootCertificateInfo(generated, false), null);
  assert.equal(rootCertificateInfo({ ...generated, generated: false }, true), null);
  assert.equal(rootCertificateInfo({ ...generated, rootFingerprint: undefined }, true), null);
  assert.equal(rootCertificateInfo(null, true), null);
});

test("根证书指纹和下载 data URL", () => {
  const view = rootCertificateInfo(generated, true);
  assert.ok(view);
  assert.equal(view.fingerprint, "AB".repeat(32));
  assert.ok(
    view.downloadHref?.startsWith(
      "data:application/x-pem-file;charset=utf-8,",
    ),
  );
  assert.ok(view.downloadHref?.includes("BEGIN%20CERTIFICATE"));
});

test("根证书缺失时仍展示指纹但不给下载链接", () => {
  const view = rootCertificateInfo(
    { ...generated, rootCertificate: undefined },
    true,
  );
  assert.ok(view);
  assert.equal(view.downloadHref, undefined);
});

test("literalIP accepts IPv4/IPv6 and rejects hostnames/ranges", () => {
  assert.equal(literalIP("192.168.1.20"), "192.168.1.20");
  assert.equal(literalIP("[fe80::1]"), "fe80::1");
  assert.equal(literalIP("192.168.1.999"), "");
  assert.equal(literalIP("192.168.1.0/24"), "");
  assert.equal(literalIP("agentteams.example.com"), "");
});

test("entryTlsCovered checks ips and legacy single ip", () => {
  assert.equal(entryTlsCovered({ available: true, ips: ["192.168.1.20"], ip: "192.168.1.20" }, "192.168.1.20"), true);
  assert.equal(entryTlsCovered({ available: true, ip: "192.168.1.20" }, "192.168.1.21"), false);
  assert.equal(entryTlsCovered({ available: false, ips: ["192.168.1.20"] }, "192.168.1.20"), false);
  assert.equal(entryTlsCovered({ available: true, ips: ["192.168.1.20"] }, "not-an-ip"), false);
});
