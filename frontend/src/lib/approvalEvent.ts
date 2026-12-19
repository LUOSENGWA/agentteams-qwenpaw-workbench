// Matrix approval event helpers shared by room chat and the unified pending
// action UI. Original events are fetched on demand and kept transient; no
// approval parameters are persisted into the pending store/localStorage.

export interface ApprovalEventSnapshot {
  /** Root request event id (replies must target this, not an m.replace carrier). */
  eventId: string;
  sender: string;
  ts: number;
  body: string;
  content: Record<string, unknown>;
}

export function normalizeApprovalEvent(
  raw: unknown,
  fallbackEventId = "",
): ApprovalEventSnapshot | null {
  if (!raw || typeof raw !== "object") return null;
  const e = raw as Record<string, unknown>;
  let content: Record<string, unknown> =
    e.content && typeof e.content === "object" && !Array.isArray(e.content)
      ? (e.content as Record<string, unknown>)
      : {};
  let eventId = typeof e.event_id === "string" && e.event_id ? e.event_id : fallbackEventId;
  const rel = content["m.relates_to"];
  if (
    rel &&
    typeof rel === "object" &&
    !Array.isArray(rel) &&
    (rel as { rel_type?: unknown }).rel_type === "m.replace" &&
    typeof (rel as { event_id?: unknown }).event_id === "string" &&
    (rel as { event_id?: string }).event_id
  ) {
    eventId = (rel as { event_id: string }).event_id;
    const nc = content["m.new_content"];
    if (nc && typeof nc === "object" && !Array.isArray(nc)) {
      content = nc as Record<string, unknown>;
    }
  }
  return {
    eventId,
    sender: typeof e.sender === "string" ? e.sender : "",
    ts: typeof e.origin_server_ts === "number" ? e.origin_server_ts : 0,
    body: typeof content.body === "string" ? content.body : "",
    content,
  };
}

/** Legacy QwenPaw approval template → canonical approve/deny commands. */
export function parseApprovalCommands(
  body: string,
): { approveCmd: string; denyCmd: string } | null {
  if (body.includes("🛡️") && body.includes("Approval Required")) {
    return { approveCmd: "/approval approve", denyCmd: "/approval deny" };
  }
  if (body.includes("⏳") && body.includes("Waiting for approval")) {
    // Legacy semantics: /approve approves; any reply rejects.
    return { approveCmd: "/approve", denyCmd: "拒绝" };
  }
  return null;
}
