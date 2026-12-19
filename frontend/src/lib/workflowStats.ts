import type { WorkflowEvent } from "../api";

/** 状态分组统计（与 WorkflowBoard STATUS_COLOR 口径一致）。
 * project/workflow API 的 active 就是进行中（旧事件源的 running/in_progress
 * 只是同一语义的别名）；不把它算进 running 会让 Home 在 40 个 active
 * 工作流时错误显示“进行中 0”。 */
export function workflowStats(events: WorkflowEvent[]): {
  running: number;
  blocked: number;
  done: number;
} {
  let running = 0;
  let blocked = 0;
  let done = 0;
  for (const ev of events) {
    const s = String(ev.status || "").toLowerCase();
    if (
      s === "running" ||
      s === "in_progress" ||
      s === "in-progress" ||
      s === "active"
    ) {
      running += 1;
    } else if (s === "blocked" || s === "paused" || s === "failed" || s === "error") {
      blocked += 1;
    } else if (s === "completed" || s === "done" || s === "success") {
      done += 1;
    }
  }
  return { running, blocked, done };
}
