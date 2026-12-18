// 完整配置备份的 v4 自包含密文信封（与后端 export_envelope.py / 鸿蒙 App 同格式）。
//   {v:4, alg:"AES-256-GCM", salt, iter, wrappedKey, iv, ct}
// 每次导出单独设密码（≥8 位，不落盘）；导入须同一密码。WebCrypto 实现
// （PBKDF2-SHA256 → KEK；KEK 用 AES-GCM 包裹随机 CEK；CEK 加密配置 JSON）。

export interface ExportEnvelopeRecord {
  v: number;
  alg: string;
  salt: string;
  iter: number;
  wrappedKey: string;
  iv: string;
  ct: string;
}

const EXPORT_ENVELOPE_V = 4;
const EXPORT_ALG = "AES-256-GCM";
const EXPORT_AAD = "agentteams-export-v4";
const GATE_AAD = "agentteams-export-gate-v4";
const PBKDF2_ITER = 100000;
const MIN_ITER = 100000;
const MAX_ITER = 2000000;
const EXPORT_PW_MIN_LEN = 8;
const SALT_BYTES = 16;
const KEY_BYTES = 32;
const IV_BYTES = 12;
const TAG_BYTES = 16;
const encoder = new TextEncoder();
const decoder = new TextDecoder();

function buf(b: Uint8Array): BufferSource {
  return b as unknown as BufferSource;
}

function subtleCrypto(): SubtleCrypto {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) throw new Error("完整备份加解密不可用：当前环境缺少 WebCrypto");
  return subtle;
}

function hexOf(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, "0");
  }
  return out;
}

function bytesOfHex(value: unknown, where: string): Uint8Array {
  if (typeof value !== "string" || value.length === 0 || value.length % 2 !== 0) {
    throw new Error(`导出文件格式损坏：${where}`);
  }
  const out = new Uint8Array(value.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(value.substring(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function randomBytes(n: number): Uint8Array {
  const out = new Uint8Array(n);
  globalThis.crypto.getRandomValues(out);
  return out;
}

function concatBytes(a: Uint8Array, b: Uint8Array): Uint8Array {
  const out = new Uint8Array(a.length + b.length);
  out.set(a);
  out.set(b, a.length);
  return out;
}

async function deriveKey(
  password: string,
  salt: Uint8Array,
  iterations: number,
): Promise<CryptoKey> {
  const subtle = subtleCrypto();
  const base = await subtle.importKey(
    "raw",
    buf(encoder.encode(password)),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return subtle.deriveKey(
    { name: "PBKDF2", salt: buf(salt), iterations, hash: "SHA-256" },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

/** 构建 v4 自包含信封（密码过短 → 抛错，不落盘）。 */
export async function buildExportEnvelope(
  password: string,
  plaintext: string,
): Promise<ExportEnvelopeRecord> {
  if (password.length < EXPORT_PW_MIN_LEN) {
    throw new Error("导出密码至少 8 位");
  }
  const subtle = subtleCrypto();
  const salt = randomBytes(SALT_BYTES);
  const cekBytes = randomBytes(KEY_BYTES);
  const kek = await deriveKey(password, salt, PBKDF2_ITER);
  const wIv = randomBytes(IV_BYTES);
  const wrapped = new Uint8Array(
    await subtle.encrypt(
      {
        name: "AES-GCM",
        iv: buf(wIv),
        additionalData: buf(encoder.encode(GATE_AAD)),
      },
      kek,
      buf(cekBytes),
    ),
  );
  const cek = await subtle.importKey("raw", buf(cekBytes), "AES-GCM", false, [
    "encrypt",
    "decrypt",
  ]);
  const iv = randomBytes(IV_BYTES);
  const ct = new Uint8Array(
    await subtle.encrypt(
      {
        name: "AES-GCM",
        iv: buf(iv),
        additionalData: buf(encoder.encode(EXPORT_AAD)),
      },
      cek,
      buf(encoder.encode(plaintext)),
    ),
  );
  return {
    v: EXPORT_ENVELOPE_V,
    alg: EXPORT_ALG,
    salt: hexOf(salt),
    iter: PBKDF2_ITER,
    wrappedKey: hexOf(concatBytes(wIv, wrapped)),
    iv: hexOf(iv),
    ct: hexOf(ct),
  };
}

function parseEnvelopeRecord(envelope: unknown): ExportEnvelopeRecord {
  let record: unknown = envelope;
  if (typeof envelope === "string") {
    try {
      const parsed = JSON.parse(envelope) as unknown;
      record = typeof parsed === "string" ? JSON.parse(parsed) : parsed;
    } catch {
      throw new Error("导出文件格式损坏：不是合法 JSON");
    }
  }
  if (
    !record ||
    typeof record !== "object" ||
    Array.isArray(record) ||
    (record as { v?: unknown }).v !== EXPORT_ENVELOPE_V
  ) {
    throw new Error(
      "导出文件不是 v4 密文信封（旧版明文导出不再支持；请用新版重新导出）",
    );
  }
  const rec = record as Record<string, unknown>;
  if (rec.alg !== EXPORT_ALG) {
    throw new Error("导出文件格式损坏：不支持的加密算法");
  }
  const iter = rec.iter;
  if (
    typeof iter !== "number" ||
    !Number.isFinite(iter) ||
    iter < MIN_ITER ||
    iter > MAX_ITER
  ) {
    throw new Error("导出文件格式损坏：iter");
  }
  const salt = bytesOfHex(rec.salt, "salt");
  if (salt.length !== SALT_BYTES) throw new Error("导出文件格式损坏：salt");
  const wrappedKey = bytesOfHex(rec.wrappedKey, "wrappedKey");
  if (wrappedKey.length !== IV_BYTES + KEY_BYTES + TAG_BYTES) {
    throw new Error("导出文件格式损坏：wrappedKey");
  }
  const iv = bytesOfHex(rec.iv, "iv");
  if (iv.length !== IV_BYTES) throw new Error("导出文件格式损坏：iv");
  const ct = bytesOfHex(rec.ct, "ct");
  if (ct.length < TAG_BYTES + 1) throw new Error("导出文件格式损坏：ct");
  return {
    v: EXPORT_ENVELOPE_V,
    alg: EXPORT_ALG,
    salt: String(rec.salt),
    iter,
    wrappedKey: String(rec.wrappedKey),
    iv: String(rec.iv),
    ct: String(rec.ct),
  };
}

/** 解密 v4 信封 → 配置 JSON 明文串；错密码/被篡改 → 抛可读错误。 */
export async function decryptExportEnvelope(
  password: string,
  envelope: unknown,
): Promise<string> {
  const rec = parseEnvelopeRecord(envelope);
  if (!password) throw new Error("请输入导出时设置的密码");
  const subtle = subtleCrypto();
  const salt = bytesOfHex(rec.salt, "salt");
  const wrapped = bytesOfHex(rec.wrappedKey, "wrappedKey");
  const iv = bytesOfHex(rec.iv, "iv");
  const ct = bytesOfHex(rec.ct, "ct");
  let plain: ArrayBuffer;
  try {
    const kek = await deriveKey(password, salt, rec.iter);
    const cek = await subtle.decrypt(
      {
        name: "AES-GCM",
        iv: buf(wrapped.slice(0, IV_BYTES)),
        additionalData: buf(encoder.encode(GATE_AAD)),
      },
      kek,
      buf(wrapped.slice(IV_BYTES)),
    );
    if (cek.byteLength !== KEY_BYTES) {
      throw new Error("bad key length");
    }
    const contentKey = await subtle.importKey("raw", buf(new Uint8Array(cek)), "AES-GCM", false, [
      "encrypt",
      "decrypt",
    ]);
    plain = await subtle.decrypt(
      {
        name: "AES-GCM",
        iv: buf(iv),
        additionalData: buf(encoder.encode(EXPORT_AAD)),
      },
      contentKey,
      buf(ct),
    );
  } catch {
    throw new Error("解密失败：密码错误或文件已损坏");
  }
  return decoder.decode(plain);
}
