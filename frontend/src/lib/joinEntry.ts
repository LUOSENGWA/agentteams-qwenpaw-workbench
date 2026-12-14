// Join/Onboarding entry helpers — pure, zero host/React dependencies so the
// state mapping and secret whitelist can be tested with node type-stripping.
//
// The local QwenPaw assistant binds through /agentteams-proxy/join/*; its
// identity is separate from the human L1/L2 workbench login. These helpers
// deliberately copy only display-safe fields and never echo binding tokens,
// Matrix access tokens or passwords back into UI state/markup.
import type { JoinStatus } from "../api/domains/externalAgent";

export type JoinBindingState = "bound" | "unbound" | "revoked";

export interface JoinSafeIdentity {
  agentId: string;
  agentName: string;
  team: string;
  role: string;
  matrixUserId: string;
  homeserverUrl: string;
  rooms: string[];
  channelAgentId: string;
  expiresAt: string;
  localBoundAt: string;
  revokedAt: string;
}

/** Resolve the three badge states from /join/status. */
export function joinBindingState(
  status: JoinStatus | null | undefined,
): JoinBindingState {
  if (!status) return "unbound";
  if (status.bound) return "bound";
  const state = typeof status.state === "string" ? status.state.toLowerCase() : "";
  if (state === "revoked") return "revoked";
  if (status.reason === "binding_token_invalid") return "revoked";
  return "unbound";
}

/** Whitelist identity fields for display; secrets are dropped explicitly. */
export function safeJoinIdentity(
  status: JoinStatus | null | undefined,
): JoinSafeIdentity {
  const agent: {
    id?: string;
    name?: string;
    displayName?: string;
    team?: string;
    role?: string;
  } = (status && status.agent) || {};
  const matrix: { userId?: string; homeserverUrl?: string } =
    (status && status.matrix) || {};
  const rooms: string[] =
    status && Array.isArray(status.rooms) ? status.rooms : [];
  return {
    agentId: String(agent.id || ""),
    agentName: String(agent.name || agent.displayName || ""),
    team: String((status && status.team) || agent.team || ""),
    role: String((status && status.role) || agent.role || ""),
    matrixUserId: String(matrix.userId || ""),
    homeserverUrl: String(matrix.homeserverUrl || ""),
    rooms: rooms.map((room) => String(room)).filter((room) => room !== ""),
    channelAgentId: String((status && status.channelAgentId) || ""),
    expiresAt: String((status && status.expiresAt) || ""),
    localBoundAt: String((status && status.localBoundAt) || ""),
    revokedAt: String((status && status.revokedAt) || ""),
  };
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object"
    ? (value as Record<string, unknown>)
    : {};
}

/**
 * Convert the exchange response into the same safe status shape. The exchange
 * response intentionally carries the one-time Matrix credentials (and binding
 * token); this function copies only the non-secret display fields.
 */
export function joinStatusFromExchange(result: unknown): JoinStatus {
  const data = asRecord(result);
  const agentRaw = asRecord(data.agent);
  const matrixRaw = asRecord(data.matrix);
  const localChannelRaw = asRecord(data.localChannel);
  const roomsRaw = Array.isArray(data.rooms) ? data.rooms : [];
  const safeMatrix: { userId?: string; homeserverUrl?: string } = {};
  const userId = String(matrixRaw.userId || matrixRaw.user_id || "").trim();
  const homeserver = String(
    matrixRaw.homeserverUrl || matrixRaw.homeserver || "",
  ).trim();
  if (userId) safeMatrix.userId = userId;
  if (homeserver) safeMatrix.homeserverUrl = homeserver;
  const localChannel: { applied?: boolean; agentId?: string; reason?: string } =
    {};
  if (typeof localChannelRaw.applied === "boolean") {
    localChannel.applied = localChannelRaw.applied;
  }
  if (localChannelRaw.agentId) {
    localChannel.agentId = String(localChannelRaw.agentId);
  }
  if (localChannelRaw.reason) {
    localChannel.reason = String(localChannelRaw.reason);
  }
  const agent: JoinStatus["agent"] = {
    id: String(agentRaw.id || ""),
    name: String(agentRaw.name || ""),
    team: String(agentRaw.team || ""),
    role: String(agentRaw.role || ""),
  };
  if (agentRaw.displayName) agent.displayName = String(agentRaw.displayName);
  return {
    bound: true,
    state: "bound",
    agent,
    team: String(data.team || agent.team || ""),
    role: String(data.role || agent.role || ""),
    matrix: safeMatrix,
    rooms: roomsRaw.map((room) => String(room)).filter((room) => room !== ""),
    expiresAt: String(data.expiresAt || ""),
    localBoundAt: String(data.boundAt || ""),
    channelAgentId: String(localChannel.agentId || ""),
    localChannel,
  };
}
