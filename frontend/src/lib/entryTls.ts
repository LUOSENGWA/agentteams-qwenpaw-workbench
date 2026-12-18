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
