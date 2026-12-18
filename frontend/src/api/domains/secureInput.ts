// secure-input（一次性凭据卡片）HTTP 域：只走固定 BFF 路径与 Matrix 身份。
// 规范同 Dashboard BFF：32 位小写 hex ID、submit/cancel、65s 超时、no-store。
import { requestJsonFull } from "../shared";

export type SecureInputStatus =
  | "pending"
  | "processing"
  | "saved"
  | "failed"
  | "conflict"
  | "cancelled";

export interface SecureInputDisplay {
  title?: string;
  description?: string;
  label?: string;
  placeholder?: string;
  submitLabel?: string;
}

export interface SecureInputRequest {
  id: string;
  recipient: string;
  name: string;
  target?: string;
  endpoint: string;
  publicKey?: string;
  provider?: string;
  credentialType?: "bearer" | "api-key" | "basic";
  display?: SecureInputDisplay;
  status: SecureInputStatus;
}

export interface SecureInputEnvelope {
  wrappedKey: string;
  iv: string;
  ciphertext: string;
}

const ID_RE = /^[a-f0-9]{32}$/;

function secureInputPath(id: string, action?: "submit" | "cancel"): string {
  if (!ID_RE.test(id)) throw new Error("invalid secure-input id");
  return `/agentteams-proxy/secure-inputs/${id}${action ? `/${action}` : ""}`;
}

async function callSecureInput(
  id: string,
  action?: "submit" | "cancel",
  envelope?: SecureInputEnvelope,
): Promise<SecureInputRequest> {
  const { payload } = await requestJsonFull(
    secureInputPath(id, action),
    {
      method: action ? "POST" : "GET",
      cache: "no-store",
      redirect: "error",
      ...(action
        ? {
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(envelope ?? {}),
          }
        : {}),
    },
    65000,
  );
  return payload as SecureInputRequest;
}

export function getSecureInput(id: string): Promise<SecureInputRequest> {
  return callSecureInput(id);
}

export function submitSecureInput(
  id: string,
  envelope: SecureInputEnvelope,
): Promise<SecureInputRequest> {
  return callSecureInput(id, "submit", envelope);
}

export function cancelSecureInput(id: string): Promise<SecureInputRequest> {
  return callSecureInput(id, "cancel");
}
