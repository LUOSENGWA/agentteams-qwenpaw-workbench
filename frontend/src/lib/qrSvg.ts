// Pure QR geometry for the LAN entry QR (no React imports; the host executes
// the plugin bundle from a blob URL and cannot resolve module imports).
import qrcode from "qrcode-generator";

export interface QrGeometry {
  count: number;
  path: string;
}

export function qrGeometry(text: string): QrGeometry | null {
  if (!text) return null;
  try {
    const qr = qrcode(0, "M");
    qr.addData(text);
    qr.make();
    const count = qr.getModuleCount();
    let path = "";
    for (let row = 0; row < count; row += 1) {
      for (let col = 0; col < count; col += 1) {
        if (qr.isDark(row, col)) path += `M${col} ${row}h1v1h-1z`;
      }
    }
    return { count, path };
  } catch {
    return null;
  }
}
