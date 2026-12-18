// Failed first task handoff recovery (AgentTeams controller #1958 /
// Dashboard #402). Only the task resource endpoint exposes
// `task.notifications.handoff`; `/tasks/{id}/meta` is unchanged.
import { httpErrorStatus, requestJson } from "../shared";

export interface TaskHandoffNotice {
  status: string;
  error?: string;
  retryNativeId?: string;
  recipient?: string;
  eventId?: string;
}

interface TaskResourcePayload {
  task?: {
    notifications?: {
      handoff?: unknown;
    };
  };
  /** TaskForge's R1 task resource returns the task at top level. */
  notifications?: {
    handoff?: unknown;
  };
}

const TASK_HANDOFF_TIMEOUT_MS = 15000;

function taskHandoffPath(
  taskId: string,
  teamId?: string,
  suffix = "",
): string {
  const team = teamId ? `?team=${encodeURIComponent(teamId)}` : "";
  return `/agentteams-proxy/controller/api/v1/tasks/${encodeURIComponent(taskId)}${suffix}${team}`;
}

function parseHandoffNotice(value: unknown): TaskHandoffNotice | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  if (typeof raw.status !== "string" || !raw.status) return null;
  const notice: TaskHandoffNotice = { status: raw.status };
  if (typeof raw.error === "string") notice.error = raw.error;
  if (typeof raw.recipient === "string") notice.recipient = raw.recipient;
  if (typeof raw.eventId === "string") notice.eventId = raw.eventId;
  // The retry action only accepts the failed native delivery id emitted by
  // the controller. Reject anything else before it can reach the POST body.
  if (
    typeof raw.retryNativeId === "string" &&
    raw.retryNativeId.startsWith("matrix:$")
  ) {
    notice.retryNativeId = raw.retryNativeId;
  }
  return notice;
}

export async function fetchTaskHandoff(
  taskId: string,
  teamId?: string,
): Promise<TaskHandoffNotice | null> {
  try {
    const payload = (await requestJson(
      taskHandoffPath(taskId, teamId),
      undefined,
      TASK_HANDOFF_TIMEOUT_MS,
    )) as TaskResourcePayload | null;
    const notifications = payload?.task?.notifications ?? payload?.notifications;
    return parseHandoffNotice(notifications?.handoff);
  } catch (error) {
    if (httpErrorStatus(error) === 404) return null;
    throw error;
  }
}

export async function retryTaskHandoff(
  taskId: string,
  nativeId: string,
  teamId?: string,
): Promise<void> {
  if (!nativeId.startsWith("matrix:$")) {
    throw new Error("invalid failed handoff attempt");
  }
  await requestJson(
    taskHandoffPath(taskId, teamId, "/retry-handoff"),
    {
      method: "POST",
      body: JSON.stringify({ nativeId }),
    },
    TASK_HANDOFF_TIMEOUT_MS,
  );
}
