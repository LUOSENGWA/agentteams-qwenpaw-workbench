import assert from "node:assert/strict";
import { test } from "node:test";

import {
  entryTlsCovered,
  entryTlsQrUrl,
  entryTlsUrl,
  literalIP,
  rootCertificateInfo,
} from "../src/lib/entryTls.ts";
import { qrGeometry } from "../src/lib/qrSvg.ts";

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

test("entryTlsUrl formats IPv4/IPv6 and default port", () => {
  assert.equal(entryTlsUrl({ available: true, ip: "192.168.1.20", port: "8443" }), "https://192.168.1.20:8443");
  assert.equal(entryTlsUrl({ available: true, ip: "fe80::1", port: "443" }), "https://[fe80::1]");
  assert.equal(entryTlsUrl({ available: false, ip: "192.168.1.20", port: "8443" }), "");
});

test("entryTlsQrUrl hides expired or missing-expiry certificates", () => {
  assert.equal(entryTlsQrUrl({ available: true, ip: "192.168.1.20", port: "8443", expires: "2027-01-01T00:00:00Z" }, Date.parse("2026-12-19T00:00:00Z")), "https://192.168.1.20:8443");
  assert.equal(entryTlsQrUrl({ available: true, ip: "192.168.1.20", port: "8443", expires: "2026-01-01T00:00:00Z" }, Date.parse("2026-12-19T00:00:00Z")), "");
  assert.equal(entryTlsQrUrl({ available: true, ip: "192.168.1.20", port: "8443" }, Date.parse("2026-12-19T00:00:00Z")), "");
});

test("qrGeometry returns deterministic non-empty modules", () => {
  const a = qrGeometry("https://192.168.1.20:8443");
  const b = qrGeometry("https://192.168.1.20:8443");
  assert.ok(a);
  assert.equal(a?.count, b?.count);
  assert.equal(a?.path, b?.path);
  assert.ok((a?.path || "").length > 0);
  assert.equal(qrGeometry(""), null);
});
