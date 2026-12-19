// Assistant reminder marker (org.agentteams.assistant_reminder) parsing.
// The marker identifies a reminder addressed to a human; the choice text lives
// in the message body and is parsed by pending/parse.parseOptions.

export const ASSISTANT_REMINDER_KEY = "org.agentteams.assistant_reminder";

export interface AssistantReminderMarker {
  kind?: string;
  recipient?: string;
  requestId?: string;
  title?: string;
}

export function parseAssistantReminder(
  value: unknown,
): AssistantReminderMarker | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const v = value as Record<string, unknown>;
  const out: AssistantReminderMarker = {
    ...(typeof v.kind === "string" && v.kind ? { kind: v.kind } : {}),
    ...(typeof v.recipient === "string" && v.recipient ? { recipient: v.recipient } : {}),
    ...(typeof v.requestId === "string" && v.requestId ? { requestId: v.requestId } : {}),
    ...(typeof v.title === "string" && v.title ? { title: v.title } : {}),
  };
  return Object.keys(out).length > 0 ? out : undefined;
}

export function isAssistantReminderForUser(
  marker: AssistantReminderMarker | undefined,
  myUserId: string | undefined,
): boolean {
  return Boolean(marker?.recipient && myUserId && marker.recipient === myUserId);
}

/** Compact button label for long reminder choices; full text remains in title. */
export function compactReminderOptionLabel(label: string): string {
  const text = String(label || "").trim();
  if (text.length <= 36) return text;
  const lead = text.split(/[：:。；;\n]/, 1)[0].trim();
  if (lead.length >= 2 && lead.length <= 28) return lead;
  return text.length > 68 ? `${text.slice(0, 66)}…` : text;
}
