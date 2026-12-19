import type { EntryTlsInfo } from "../api/domains/settings";

export interface RootCertificateView {
  fingerprint: string;
  downloadHref?: string;
}

/** Dashboard #387：仅在安全上下文展示自签根证书的指纹/下载，避免被不安全入口伪造。 */
export function rootCertificateInfo(
  info: EntryTlsInfo | null | undefined,
  secureContext: boolean,
): RootCertificateView | null {
  if (!secureContext || !info?.generated || !info.rootFingerprint) return null;
  const rootCertificate = info.rootCertificate;
  return {
    fingerprint: info.rootFingerprint,
    ...(rootCertificate
      ? {
          downloadHref:
            "data:application/x-pem-file;charset=utf-8," +
            encodeURIComponent(rootCertificate),
        }
      : {}),
  };
}

/** Literal IPv4 or IPv6 host (brackets stripped); empty for hostnames/ranges. */
export function literalIP(value: string): string {
  const ip = String(value || "").trim().replace(/^\[(.*)\]$/, "$1");
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(ip) && ip.split(".").every((n) => String(Number(n)) === n && Number(n) < 256)) {
    return ip;
  }
  if (ip.includes(":") && /^[a-f\d:.]+$/i.test(ip)) {
    try {
      return new URL(`http://[${ip}]`).hostname.slice(1, -1);
    } catch {
      return "";
    }
  }
  return "";
}

/** Whether the currently served entry certificate covers a target LAN IP. */
export function entryTlsCovered(
  info: EntryTlsInfo | null | undefined,
  target: string,
): boolean {
  const ip = literalIP(target);
  if (!ip || !info || info.available === false) return false;
  if (Array.isArray(info.ips) && info.ips.map(literalIP).includes(ip)) return true;
  return literalIP(info.ip || "") === ip;
}
