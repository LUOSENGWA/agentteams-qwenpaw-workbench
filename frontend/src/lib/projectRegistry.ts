// Controller project registry <-> workflow row merge helpers.
// Projects without workflow events (fresh/empty projects) are absent from the
// workflow snapshot but still real projects: the /api/v1/projects registry is
// authoritative for which projects exist. Workflow rows win when both exist
// because they carry live DAG/status data.
import type { WorkflowEvent } from "../api";

/** Map a controller project summary onto the sidebar/main workflow row shape. */
export function workflowEventFromSummary(
  summary: Record<string, unknown>,
): WorkflowEvent | null {
  const runId = String(summary.project_id || summary.project_uid || "");
  if (!runId) return null;
  const teamId = typeof summary.team_id === "string" ? summary.team_id : undefined;
  return {
    runId,
    title: String(summary.title || summary.name || runId),
    status: String(summary.status || "active"),
    summary: "",
    room_id: String(summary.room_id || summary.source_room_id || ""),
    room_name: "",
    sender: "",
    ts: 0,
    ...(teamId ? { team_id: teamId } : {}),
    ...(typeof summary.source === "string" ? { source: summary.source } : {}),
  };
}

/** Merge registry projects into workflow rows; workflow rows win on id clash. */
export function mergeRegistryProjects(
  events: WorkflowEvent[],
  summaries: Record<string, unknown>[],
): WorkflowEvent[] {
  const seen = new Set(events.map((event) => event.runId));
  const merged = events.slice();
  for (const summary of summaries) {
    const row = workflowEventFromSummary(summary);
    if (!row || seen.has(row.runId)) continue;
    seen.add(row.runId);
    merged.push(row);
  }
  return merged;
}
