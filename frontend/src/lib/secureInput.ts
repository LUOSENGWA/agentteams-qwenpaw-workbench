// 浏览器端 secure-input 信封：AES-256-GCM 加密凭据，RSA-OAEP 包裹 CEK。
// 明文/密钥只存在当前 WebView 内存；不写入聊天、日志或磁盘。

function base64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

/** 与 Controller secure-input（RSA-OAEP-SHA256 + AES-GCM, AAD=id）对应。 */
export async function sealSecureInput(
  id: string,
  publicKey: string,
  secret: string,
): Promise<{ wrappedKey: string; iv: string; ciphertext: string }> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) throw new Error("crypto.subtle unavailable");
  const rsa = await subtle.importKey(
    "spki",
    Uint8Array.from(atob(publicKey), (c) => c.charCodeAt(0)),
    { name: "RSA-OAEP", hash: "SHA-256" },
    false,
    ["wrapKey"],
  );
  const aes = await subtle.generateKey(
    { name: "AES-GCM", length: 256 },
    true,
    ["encrypt"],
  );
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const encoder = new TextEncoder();
  const ciphertext = await subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: encoder.encode(id) },
    aes,
    encoder.encode(secret),
  );
  const wrappedKey = await subtle.wrapKey("raw", aes, rsa, "RSA-OAEP");
  return {
    wrappedKey: base64(new Uint8Array(wrappedKey)),
    iv: base64(iv),
    ciphertext: base64(new Uint8Array(ciphertext)),
  };
}
